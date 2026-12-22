import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BREEDING_BIOME_THEMES,
  BREEDING_CANVAS_HEIGHT,
  BREEDING_CANVAS_WIDTH,
  getOptimalBackdropCrop,
  renderBreedingZoneStaticBackdrop,
} from '../../src/components/breedingZoneBackdrop';
import {
  COLLISION_COLS,
  COLLISION_ROWS,
  getAvailableHabitatVisualTiers,
  getHabitatVisualTier,
  getIllustratedCollisionMask,
  hasIllustratedHabitatMap,
  resolveHabitatVisualTier,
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
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(url)).toBe(true);

    const fuegoTier1Url = getHabitatBackdropUrl('fuego', 1);
    const fuegoTier2Url = getHabitatBackdropUrl('fuego', 2);
    const fuegoTier3Url = getHabitatBackdropUrl('fuego', 3);
    expect(fuegoTier1Url).toContain(`/habitats/fuego_t1.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(fuegoTier2Url).toContain(`/habitats/fuego_t2.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(fuegoTier3Url).toContain(`/habitats/fuego.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(fuegoTier1Url)).toBe(true);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(fuegoTier2Url)).toBe(true);
  });

  it('valida variantes progresivas por nivel (Fuego Nv. 1–3 y Nv. 4–7) en 768×384 WebP y máscaras conexas 24×12', () => {
    expect(getHabitatVisualTier(1)).toBe(1);
    expect(getHabitatVisualTier(3)).toBe(1);
    expect(getHabitatVisualTier(4)).toBe(2);
    expect(getHabitatVisualTier(7)).toBe(2);
    expect(getHabitatVisualTier(8)).toBe(3);
    expect(getHabitatVisualTier(10)).toBe(3);

    expect(getAvailableHabitatVisualTiers('fuego')).toEqual([1, 2]);
    expect(getAvailableHabitatVisualTiers('planta')).toEqual([1]);
    expect(resolveHabitatVisualTier('fuego', 1)).toBe(1);
    expect(resolveHabitatVisualTier('fuego', 5)).toBe(2);
    expect(resolveHabitatVisualTier('fuego', 8)).toBeNull();
    expect(resolveHabitatVisualTier('fuego')).toBeNull();
    expect(resolveHabitatVisualTier('planta', 1)).toBe(1);
    expect(resolveHabitatVisualTier('planta', 4)).toBeNull();
    expect(resolveHabitatVisualTier('agua', 1)).toBeNull();

    const baseHashes = new Set<string>();
    for (const habitat of HABITATS) {
      const buf = fs.readFileSync(path.join(habitatsDir, `${habitat.id}.webp`));
      baseHashes.add(createHash('sha256').update(buf).digest('hex'));
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    for (const habitat of HABITATS) {
      const tiers = getAvailableHabitatVisualTiers(habitat.id);
      for (const tier of tiers) {
        const filePath = path.join(habitatsDir, `${habitat.id}_t${tier}.webp`);
        expect(fs.existsSync(filePath), `Falta ${filePath}`).toBe(true);

        const buffer = fs.readFileSync(filePath);
        expect(buffer.length, `${filePath} demasiado pequeño`).toBeGreaterThan(10_000);
        expect(buffer.length, `${filePath} supera 180 KB`).toBeLessThan(180_000);
        expect(readWebpDimensions(buffer), `Dimensiones inesperadas en ${filePath}`).toEqual({
          width: 768,
          height: 384,
        });

        const hash = createHash('sha256').update(buffer).digest('hex');
        expect(baseHashes.has(hash), `Variante duplicada en ${filePath}`).toBe(false);
        baseHashes.add(hash);

        const mask = getIllustratedCollisionMask(habitat.id, tier);
        expect(mask).not.toBeNull();
        if (!mask) continue;

        const minWalkable = tier === 1 ? 60 : 90;
        expect(
          mask.walkable.length,
          `${habitat.id} t${tier} tiene muy pocas casillas caminables`,
        ).toBeGreaterThanOrEqual(minWalkable);

        const visited = new Set<string>();
        const start = mask.walkable[0];
        const queue: Array<{ col: number; row: number }> = [start];
        visited.add(`${start.col},${start.row}`);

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
          `${habitat.id} t${tier} tiene casillas aisladas (${visited.size}/${mask.walkable.length})`,
        ).toBe(mask.walkable.length);
      }
    }

    // Progresión coherente de área caminable: T1 < T2 < T3 en Fuego y T1 < base en Planta
    const t1 = getIllustratedCollisionMask('fuego', 1)!;
    const t2 = getIllustratedCollisionMask('fuego', 2)!;
    const t3 = getIllustratedCollisionMask('fuego')!;
    expect(t1.walkable.length).toBeLessThan(t2.walkable.length);
    expect(t2.walkable.length).toBeLessThan(t3.walkable.length);

    const plantaT1 = getIllustratedCollisionMask('planta', 1)!;
    const plantaBase = getIllustratedCollisionMask('planta')!;
    expect(plantaT1.walkable.length).toBeLessThan(plantaBase.walkable.length);
  });
});

describe('Recorte SoulSilver 1:1 y temas diegéticos de Zona de Cría (18/18)', () => {
  it('calcula recortes exactos 480×160 dentro de 768×384 con alta densidad despejada para los 18 hábitats', () => {
    for (const habitat of HABITATS) {
      expect(BREEDING_BIOME_THEMES[habitat.id], `Falta tema en ${habitat.id}`).toBeDefined();

      const crop = getOptimalBackdropCrop(habitat.id);
      expect(crop.sw).toBe(BREEDING_CANVAS_WIDTH);
      expect(crop.sh).toBe(BREEDING_CANVAS_HEIGHT);
      expect(crop.sx % 32).toBe(0);
      expect(crop.sy % 32).toBe(0);
      expect(crop.sx).toBeGreaterThanOrEqual(0);
      expect(crop.sy).toBeGreaterThanOrEqual(0);
      expect(crop.sx + crop.sw).toBeLessThanOrEqual(768);
      expect(crop.sy + crop.sh).toBeLessThanOrEqual(384);
      expect(crop.walkableCount, `${habitat.id} tiene recorte poco despejado`).toBeGreaterThanOrEqual(50);
    }
  });

  it('pre-renderiza el fondo estático de los 18 biomas sin dibujar ningún texto en el canvas', () => {
    let fillRectCalls = 0;
    let textCalls = 0;
    const mockCtx = {
      imageSmoothingEnabled: true,
      fillStyle: '',
      fillRect: () => {
        fillRectCalls += 1;
      },
      drawImage: () => undefined,
      fillText: () => {
        textCalls += 1;
      },
      strokeText: () => {
        textCalls += 1;
      },
    } as unknown as CanvasRenderingContext2D;

    for (const habitat of HABITATS) {
      renderBreedingZoneStaticBackdrop(mockCtx, habitat.id, null);
    }

    expect(fillRectCalls).toBeGreaterThan(100);
    expect(textCalls).toBe(0);
  });
});
