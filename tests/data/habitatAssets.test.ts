import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BREEDING_BIOME_THEMES,
  BREEDING_CANVAS_HEIGHT,
  BREEDING_CANVAS_WIDTH,
  DEDICATED_BREEDING_ZONES,
  getBreedingPenBounds,
  getOptimalBackdropCrop,
  hasDedicatedBreedingBackdrop,
  renderBreedingZoneStaticBackdrop,
} from '../../src/components/breedingZoneBackdrop';
import {
  COLLISION_COLS,
  COLLISION_ROWS,
  getAvailableHabitatVisualVariants,
  getHabitatCanvasDimensions,
  getIllustratedCollisionMask,
  hasIllustratedHabitatMap,
  resolveHabitatVisualVariant,
} from '../../src/data/habitatCollisions';
import { getHabitatDisplayName, HABITATS } from '../../src/data/habitats';
import {
  BREEDING_BACKDROP_VERSION,
  getBreedingBackdropUrl,
  getHabitatBackdropUrl,
  HABITAT_BACKDROP_VERSION,
} from '../../src/utils/sprites';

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

  it('versiona la URL de fondos de hábitat y zona de cría para invalidar CacheFirst en iOS PWA', () => {
    const url = getHabitatBackdropUrl('dragon');
    expect(url).toContain(`/habitats/dragon.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(url)).toBe(true);

    const fuegoLv1Url = getHabitatBackdropUrl('fuego', 'lv1');
    const fuegoT1Url = getHabitatBackdropUrl('fuego', 't1');
    const fuegoLv6Url = getHabitatBackdropUrl('fuego', 'lv6');
    const fuegoBaseUrl = getHabitatBackdropUrl('fuego', null);
    expect(fuegoLv1Url).toContain(`/habitats/fuego_lv1.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(fuegoT1Url).toContain(`/habitats/fuego_t1.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(fuegoLv6Url).toContain(`/habitats/fuego_lv6.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(fuegoBaseUrl).toContain(`/habitats/fuego.webp?v=${HABITAT_BACKDROP_VERSION}`);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(fuegoLv1Url)).toBe(true);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(fuegoT1Url)).toBe(true);
    expect(/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(fuegoLv6Url)).toBe(true);

    const breedingUrl = getBreedingBackdropUrl('fuego');
    expect(breedingUrl).toContain(`/breeding/fuego.webp?v=${BREEDING_BACKDROP_VERSION}`);
    expect(/\/breeding\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(breedingUrl)).toBe(true);
  });

  it('valida variantes progresivas por nivel (1..10) en 768×384 WebP, escala de canvas y máscaras conexas 24×12', () => {
    expect(resolveHabitatVisualVariant('fuego', 1)?.fileSuffix).toBe('lv1');
    expect(getHabitatCanvasDimensions('fuego', 1)).toEqual({ width: 384, height: 192 });
    expect(resolveHabitatVisualVariant('fuego', 2)?.fileSuffix).toBe('lv2');
    expect(getHabitatCanvasDimensions('fuego', 2)).toEqual({ width: 416, height: 208 });
    expect(resolveHabitatVisualVariant('fuego', 3)?.fileSuffix).toBe('lv3');
    expect(getHabitatCanvasDimensions('fuego', 3)).toEqual({ width: 448, height: 224 });
    expect(resolveHabitatVisualVariant('fuego', 4)?.fileSuffix).toBe('t1');
    expect(resolveHabitatVisualVariant('fuego', 5)?.fileSuffix).toBe('lv5');
    expect(getHabitatCanvasDimensions('fuego', 5)).toEqual({ width: 544, height: 272 });
    expect(resolveHabitatVisualVariant('fuego', 6)?.fileSuffix).toBe('lv6');
    expect(getHabitatCanvasDimensions('fuego', 6)).toEqual({ width: 576, height: 288 });
    expect(resolveHabitatVisualVariant('fuego', 7)).toBeNull();
    expect(resolveHabitatVisualVariant('fuego', 8)?.fileSuffix).toBe('lv8');
    expect(getHabitatCanvasDimensions('fuego', 8)).toEqual({ width: 672, height: 336 });
    expect(resolveHabitatVisualVariant('fuego', 9)?.fileSuffix).toBe('lv9');
    expect(getHabitatCanvasDimensions('fuego', 9)).toEqual({ width: 704, height: 352 });
    expect(resolveHabitatVisualVariant('fuego', 10)?.fileSuffix).toBe('lv10');
    expect(getHabitatCanvasDimensions('fuego', 10)).toEqual({ width: 768, height: 384 });
    expect(resolveHabitatVisualVariant('fuego')).toBeNull();
    expect(resolveHabitatVisualVariant('bicho', 1)?.fileSuffix).toBe('lv1');
    expect(getHabitatCanvasDimensions('bicho', 1)).toEqual({ width: 384, height: 192 });
    expect(resolveHabitatVisualVariant('bicho', 2)?.fileSuffix).toBe('lv2');
    expect(getHabitatCanvasDimensions('bicho', 2)).toEqual({ width: 416, height: 208 });
    expect(resolveHabitatVisualVariant('bicho', 3)).toBeNull();
    expect(resolveHabitatVisualVariant('planta', 1)?.fileSuffix).toBe('lv1');
    expect(getHabitatCanvasDimensions('planta', 1)).toEqual({ width: 384, height: 192 });
    expect(resolveHabitatVisualVariant('planta', 2)?.fileSuffix).toBe('lv2');
    expect(getHabitatCanvasDimensions('planta', 2)).toEqual({ width: 416, height: 208 });
    expect(resolveHabitatVisualVariant('planta', 3)).toBeNull();
    expect(resolveHabitatVisualVariant('planta', 4)?.fileSuffix).toBe('t1');
    expect(getHabitatCanvasDimensions('planta', 4)).toEqual({ width: 512, height: 256 });
    expect(resolveHabitatVisualVariant('planta', 5)).toBeNull();

    // 18/18 hábitats tienen Nv. 1 (384×192) y Nv. 2 (416×208) ilustrados
    for (const habitat of HABITATS) {
      expect(resolveHabitatVisualVariant(habitat.id, 1)?.fileSuffix, `${habitat.id} lv1`).toBe('lv1');
      expect(getHabitatCanvasDimensions(habitat.id, 1), `${habitat.id} lv1 dims`).toEqual({
        width: 384,
        height: 192,
      });
      expect(resolveHabitatVisualVariant(habitat.id, 2)?.fileSuffix, `${habitat.id} lv2`).toBe('lv2');
      expect(getHabitatCanvasDimensions(habitat.id, 2), `${habitat.id} lv2 dims`).toEqual({
        width: 416,
        height: 208,
      });
    }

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
      const variants = getAvailableHabitatVisualVariants(habitat.id);
      for (const variant of variants) {
        const filePath = path.join(habitatsDir, `${habitat.id}_${variant.fileSuffix}.webp`);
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

        const mask = getIllustratedCollisionMask(habitat.id, variant.fileSuffix);
        expect(mask).not.toBeNull();
        if (!mask) continue;

        expect(
          mask.walkable.length,
          `${habitat.id}_${variant.fileSuffix} tiene muy pocas casillas caminables`,
        ).toBeGreaterThanOrEqual(40);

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
          `${habitat.id}_${variant.fileSuffix} tiene casillas aisladas (${visited.size}/${mask.walkable.length})`,
        ).toBe(mask.walkable.length);
      }
    }

    // Progresión estricta de área caminable: lv1 < lv2 < lv3 < t1 < lv5 < lv6 < base < lv8 < lv9 < lv10 en Fuego y t1 < base en Planta
    const lv1 = getIllustratedCollisionMask('fuego', 'lv1')!;
    const lv2 = getIllustratedCollisionMask('fuego', 'lv2')!;
    const lv3 = getIllustratedCollisionMask('fuego', 'lv3')!;
    const t1 = getIllustratedCollisionMask('fuego', 't1')!;
    const lv5 = getIllustratedCollisionMask('fuego', 'lv5')!;
    const lv6 = getIllustratedCollisionMask('fuego', 'lv6')!;
    const base = getIllustratedCollisionMask('fuego')!;
    const lv8 = getIllustratedCollisionMask('fuego', 'lv8')!;
    const lv9 = getIllustratedCollisionMask('fuego', 'lv9')!;
    const lv10 = getIllustratedCollisionMask('fuego', 'lv10')!;
    expect(lv1.walkable.length).toBeLessThan(lv2.walkable.length);
    expect(lv2.walkable.length).toBeLessThan(lv3.walkable.length);
    expect(lv3.walkable.length).toBeLessThan(t1.walkable.length);
    expect(t1.walkable.length).toBeLessThan(lv5.walkable.length);
    expect(lv5.walkable.length).toBeLessThan(lv6.walkable.length);
    expect(lv6.walkable.length).toBeLessThan(base.walkable.length);
    expect(base.walkable.length).toBeLessThan(lv8.walkable.length);
    expect(lv8.walkable.length).toBeLessThan(lv9.walkable.length);
    expect(lv9.walkable.length).toBeLessThan(lv10.walkable.length);

    for (const habitat of HABITATS) {
      if (habitat.id === 'fuego' || habitat.id === 'planta') continue;
      const mLv1 = getIllustratedCollisionMask(habitat.id, 'lv1')!;
      const mLv2 = getIllustratedCollisionMask(habitat.id, 'lv2')!;
      const mBase = getIllustratedCollisionMask(habitat.id)!;
      expect(mLv1.walkable.length, `${habitat.id}: lv1 < lv2`).toBeLessThan(mLv2.walkable.length);
      expect(mLv2.walkable.length, `${habitat.id}: lv2 < base`).toBeLessThan(mBase.walkable.length);
    }

    const plantaLv1 = getIllustratedCollisionMask('planta', 'lv1')!;
    const plantaLv2 = getIllustratedCollisionMask('planta', 'lv2')!;
    const plantaT1 = getIllustratedCollisionMask('planta', 't1')!;
    const plantaBase = getIllustratedCollisionMask('planta')!;
    expect(plantaLv1.walkable.length).toBeLessThan(plantaLv2.walkable.length);
    expect(plantaLv2.walkable.length).toBeLessThan(plantaT1.walkable.length);
    expect(plantaT1.walkable.length).toBeLessThan(plantaBase.walkable.length);
  });

  it('valida los 18/18 fondos dedicados SoulSilver de Zona de Cría (480×160 WebP) y límites seguros de corral', () => {
    const breedingDir = path.resolve(process.cwd(), 'public', 'breeding');
    const dedicatedIds = Object.keys(DEDICATED_BREEDING_ZONES) as Array<keyof typeof DEDICATED_BREEDING_ZONES>;
    expect(dedicatedIds.length).toBe(HABITATS.length);
    for (const habitat of HABITATS) {
      expect(dedicatedIds).toContain(habitat.id);
    }

    for (const habitatId of dedicatedIds) {
      expect(hasDedicatedBreedingBackdrop(habitatId)).toBe(true);
      const filePath = path.join(breedingDir, `${habitatId}.webp`);
      expect(fs.existsSync(filePath), `Falta ${filePath}`).toBe(true);

      const buffer = fs.readFileSync(filePath);
      expect(buffer.length).toBeGreaterThan(5_000);
      expect(buffer.length).toBeLessThan(120_000);
      expect(readWebpDimensions(buffer)).toEqual({
        width: BREEDING_CANVAS_WIDTH,
        height: BREEDING_CANVAS_HEIGHT,
      });

      const breederBounds = getBreedingPenBounds(habitatId, 'breeder');
      const queueBounds = getBreedingPenBounds(habitatId, 'queue');
      expect(breederBounds.minX).toBeGreaterThanOrEqual(16);
      expect(breederBounds.maxX).toBeLessThan(queueBounds.minX);
      expect(queueBounds.maxX).toBeLessThanOrEqual(BREEDING_CANVAS_WIDTH - 16);
    }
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

  it('resuelve los 10 nombres propios de mapa de Fuego (Nv. 1..10) y hace fallback al nombre base en el resto', () => {
    const expectedFuegoNames: readonly string[] = [
      'Rincón Volcánico',
      'Claro de Brasas',
      'Terraza Volcánica',
      'Explanada Volcánica',
      'Paso de Adoquín',
      'Plaza Volcánica',
      'Caldera Volcánica',
      'Cruce de Magma',
      'Puentes del Cráter',
      'Santuario del Volcán',
    ];

    for (let lv = 1; lv <= 10; lv += 1) {
      expect(getHabitatDisplayName('fuego', lv)).toBe(expectedFuegoNames[lv - 1]);
    }

    // Sin nivel o en biomas sin nombre por nivel, usa el nombre base
    expect(getHabitatDisplayName('fuego')).toBe('Caldera Volcánica');
    expect(getHabitatDisplayName('bicho', 1)).toBe('Rincón de los Insectos');
    expect(getHabitatDisplayName('bicho', 2)).toBe('Senda de los Insectos');
    expect(getHabitatDisplayName('bicho', 3)).toBe('Claro de los Insectos');
    expect(getHabitatDisplayName('planta', 1)).toBe('Claro Esmeralda');
    expect(getHabitatDisplayName('planta', 2)).toBe('Arboleda Esmeralda');
    expect(getHabitatDisplayName('planta', 4)).toBe('Senda Esmeralda');
    expect(getHabitatDisplayName('planta', 7)).toBe('Bosque Esmeralda');
    expect(getHabitatDisplayName('agua', 1)).toBe('Orilla Cristalina');
    expect(getHabitatDisplayName('agua', 2)).toBe('Cala Cristalina');
    expect(getHabitatDisplayName('agua', 10)).toBe('Lago Cristalino');
    expect(getHabitatDisplayName('normal', 1)).toBe('Claro Sereno');
    expect(getHabitatDisplayName('normal', 2)).toBe('Pradera Serena');
    expect(getHabitatDisplayName('volador', 1)).toBe('Risco de la Brisa');
    expect(getHabitatDisplayName('volador', 2)).toBe('Mirador de la Brisa');
    expect(getHabitatDisplayName('veneno', 1)).toBe('Charco Carmesí');
    expect(getHabitatDisplayName('veneno', 2)).toBe('Ciénaga Carmesí');
    expect(getHabitatDisplayName('tierra', 1)).toBe('Hoyo Ocre');
    expect(getHabitatDisplayName('tierra', 2)).toBe('Cañón Ocre');
    expect(getHabitatDisplayName('roca', 1)).toBe('Pedregal Fósil');
    expect(getHabitatDisplayName('roca', 2)).toBe('Cantera Pedregosa');
    expect(getHabitatDisplayName('electrico', 1)).toBe('Rincón Voltio');
    expect(getHabitatDisplayName('electrico', 2)).toBe('Subestación Voltio');
    expect(getHabitatDisplayName('lucha', 1)).toBe('Patio del Dojo');
    expect(getHabitatDisplayName('lucha', 2)).toBe('Tatami del Dojo');
    expect(getHabitatDisplayName('psiquico', 1)).toBe('Atrio Astral');
    expect(getHabitatDisplayName('psiquico', 2)).toBe('Ruinas Astrales');
    expect(getHabitatDisplayName('hielo', 1)).toBe('Claro Glacial');
    expect(getHabitatDisplayName('hielo', 2)).toBe('Senda Glacial');
    expect(getHabitatDisplayName('fantasma', 1)).toBe('Rincón Espectral');
    expect(getHabitatDisplayName('fantasma', 2)).toBe('Senda Espectral');
    expect(getHabitatDisplayName('siniestro', 1)).toBe('Claro Sombrío');
    expect(getHabitatDisplayName('siniestro', 2)).toBe('Senda Sombría');
    expect(getHabitatDisplayName('acero', 1)).toBe('Pozo Férreo');
    expect(getHabitatDisplayName('acero', 2)).toBe('Galería Férrea');
    expect(getHabitatDisplayName('hada', 1)).toBe('Claro Encantado');
    expect(getHabitatDisplayName('hada', 2)).toBe('Jardín Encantado');
    expect(getHabitatDisplayName('dragon', 1)).toBe('Atrio del Dragón');
    expect(getHabitatDisplayName('dragon', 2)).toBe('Terraza del Dragón');
  });
});
