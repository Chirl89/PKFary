import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COLLISION_COLS,
  COLLISION_ROWS,
  getIllustratedCollisionMask,
  hasIllustratedHabitatMap,
} from '../../src/data/habitatCollisions';
import { HABITATS } from '../../src/data/habitats';
import { getHabitatBackdropUrl, HABITAT_BACKDROP_VERSION } from '../../src/utils/sprites';

/**
 * Lee ancho y alto desde la cabecera binaria WebP (soportando VP8X, VP8 y VP8L).
 */
function readWebpDimensions(buffer: Buffer): { width: number; height: number } {
  if (
    buffer.length < 30 ||
    buffer.toString('ascii', 0, 4) !== 'RIFF' ||
    buffer.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw new Error('Cabecera WebP inválida');
  }

  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    const width = 1 + buffer.readUIntLE(24, 3);
    const height = 1 + buffer.readUIntLE(27, 3);
    return { width, height };
  }
  if (chunk === 'VP8 ') {
    // Frame header empieza en byte 20; bytes 26..29 contienen dimensiones little-endian (14 bits)
    const width = buffer.readUInt16LE(26) & 0x3fff;
    const height = buffer.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunk === 'VP8L') {
    // Byte 20 = 0x2f, bytes 21..24 contienen 14 bits ancho-1 y 14 bits alto-1
    const bits = buffer.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }

  throw new Error(`Chunk WebP no soportado: ${chunk}`);
}

describe('Integridad de mapas SoulSilver (18/18) y máscaras de colisión 24×12', () => {
  const habitatsDir = path.resolve(process.cwd(), 'public', 'habitats');

  it('dispone de los 18 archivos .webp únicos con resolución exacta 768×384', () => {
    expect(HABITATS.length).toBe(18);
    const hashes = new Set<string>();

    for (const habitat of HABITATS) {
      const filePath = path.join(habitatsDir, `${habitat.id}.webp`);
      expect(fs.existsSync(filePath), `Falta ${filePath}`).toBe(true);

      const buffer = fs.readFileSync(filePath);
      expect(buffer.length, `${habitat.id}.webp demasiado pequeño`).toBeGreaterThan(10_000);
      expect(buffer.length, `${habitat.id}.webp supera 180 KB`).toBeLessThan(180_000);

      const dims = readWebpDimensions(buffer);
      expect(dims, `Dimensiones inesperadas en ${habitat.id}.webp`).toEqual({
        width: 768,
        height: 384,
      });

      const hash = createHash('sha256').update(buffer).digest('hex');
      expect(hashes.has(hash), `Mapa duplicado detectado en ${habitat.id}.webp`).toBe(false);
      hashes.add(hash);
    }
  });

  it('todas las máscaras de colisión 24×12 tienen área caminable amplia y una única componente conexa', () => {
    for (const habitat of HABITATS) {
      expect(hasIllustratedHabitatMap(habitat.id)).toBe(true);
      const mask = getIllustratedCollisionMask(habitat.id);
      expect(mask).not.toBeNull();
      if (!mask) continue;

      expect(mask.walkable.length, `${habitat.id} tiene muy pocas casillas caminables`).toBeGreaterThanOrEqual(90);

      // Comprobación BFS: todas las casillas caminables deben formar 1 sola componente conexa
      const visited = new Set<string>();
      const start = mask.walkable[0];
      const queue: Array<{ col: number; row: number }> = [start];
      visited.add(`${start.col},${start.row}`);

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const;

      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const [dc, dr] of dirs) {
          const nc = cur.col + dc;
          const nr = cur.row + dr;
          if (nc < 0 || nc >= COLLISION_COLS || nr < 0 || nr >= COLLISION_ROWS) continue;
          const key = `${nc},${nr}`;
          if (!visited.has(key) && mask.isWalkable(nc, nr)) {
            visited.add(key);
            queue.push({ col: nc, row: nr });
          }
        }
      }

      expect(
        visited.size,
        `${habitat.id} tiene casillas caminables aisladas (${visited.size}/${mask.walkable.length})`,
      ).toBe(mask.walkable.length);
    }
  });

  it('versiona la URL de fondos de hábitat para invalidar CacheFirst en iOS PWA', () => {
    const url = getHabitatBackdropUrl('dragon');
    expect(url).toContain(`/habitats/dragon.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(/\/habitats\/[a-z]+\.(?:webp|png)(?:\?.*)?$/i.test(url)).toBe(true);
  });
});
