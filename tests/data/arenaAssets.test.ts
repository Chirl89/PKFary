import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARENA_BACKDROP_HEIGHT,
  ARENA_BACKDROP_WIDTH,
  AVAILABLE_ARENA_BACKDROPS,
  resolveArenaBackdropId,
  resolveAvailableArenaBackdropId,
} from '../../src/data/arenaBackdrops';
import type { PokemonType } from '../../src/types';
import { ARENA_BACKDROP_VERSION, getArenaBackdropUrl } from '../../src/utils/sprites';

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
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    };
  }
  if (chunk === 'VP8 ') {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }

  throw new Error(`Chunk WebP no soportado: ${chunk}`);
}

describe('Arenas temáticas SoulSilver de combate (19/20 integradas + fallback procedural en Liga)', () => {
  const arenasDir = path.resolve(process.cwd(), 'public', 'arenas');

  it('valida los 19 archivos .webp únicos con resolución exacta 560×420 y peso óptimo', () => {
    expect(AVAILABLE_ARENA_BACKDROPS.size).toBe(19);
    const hashes = new Set<string>();

    for (const arenaId of AVAILABLE_ARENA_BACKDROPS) {
      const filePath = path.join(arenasDir, `${arenaId}.webp`);
      expect(fs.existsSync(filePath), `Falta ${filePath}`).toBe(true);

      const buffer = fs.readFileSync(filePath);
      expect(buffer.length, `${arenaId}.webp demasiado pequeño`).toBeGreaterThan(15_000);
      expect(buffer.length, `${arenaId}.webp supera 140 KB`).toBeLessThan(140_000);
      expect(readWebpDimensions(buffer), `Dimensiones inesperadas en ${arenaId}.webp`).toEqual({
        width: ARENA_BACKDROP_WIDTH,
        height: ARENA_BACKDROP_HEIGHT,
      });

      const hash = createHash('sha256').update(buffer).digest('hex');
      expect(hashes.has(hash), `Arena duplicada detectada en ${arenaId}.webp`).toBe(false);
      hashes.add(hash);
    }
  });

  it('resuelve los 18 tipos de Gimnasio, Rutas/Intro y mantiene fallback procedural en Alto Mando/Revanchas', () => {
    const allTypes: readonly PokemonType[] = [
      'Roca',
      'Agua',
      'Eléctrico',
      'Planta',
      'Veneno',
      'Psíquico',
      'Fuego',
      'Tierra',
      'Bicho',
      'Volador',
      'Normal',
      'Lucha',
      'Hielo',
      'Fantasma',
      'Siniestro',
      'Acero',
      'Hada',
      'Dragón',
    ];

    for (const type of allTypes) {
      const resolved = resolveAvailableArenaBackdropId({
        arenaTheme: type,
        challengeKind: 'gym',
      });
      expect(resolved, `Falta arena para tipo ${type}`).not.toBeNull();
    }

    expect(
      resolveAvailableArenaBackdropId({ arenaTheme: 'Variado', challengeKind: 'intro' }),
    ).toBe('ruta');
    expect(
      resolveAvailableArenaBackdropId({ arenaTheme: 'Normal', challengeKind: 'route' }),
    ).toBe('ruta');

    // Liga (Alto Mando / Campeón / Revanchas) apunta a 'liga' pero cae a procedural (null) hasta añadir #20
    expect(resolveArenaBackdropId({ arenaTheme: 'Variado', challengeKind: 'elite' })).toBe('liga');
    expect(
      resolveAvailableArenaBackdropId({ arenaTheme: 'Variado', challengeKind: 'elite' }),
    ).toBeNull();
    expect(
      resolveAvailableArenaBackdropId({ arenaTheme: 'Variado', challengeKind: 'rematch' }),
    ).toBeNull();
  });

  it('versiona la URL de arenas para caché PWA CacheFirst', () => {
    const url = getArenaBackdropUrl('roca');
    expect(url).toContain(`/arenas/roca.webp?v=${ARENA_BACKDROP_VERSION}`);
    expect(/\/arenas\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i.test(url)).toBe(true);
  });
});
