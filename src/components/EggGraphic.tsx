import { useMemo } from 'react';
import type { PokemonType } from '../types';

interface EggPalette {
  light: string;
  base: string;
  dark: string;
  outline: string;
  accent: string;
  accentDark: string;
}

const TYPE_EGG_PALETTE: Readonly<Record<PokemonType, EggPalette>> = {
  Normal: {
    light: '#f5f2e6',
    base: '#ded8c5',
    dark: '#b0a890',
    outline: '#3e3a32',
    accent: '#9ca3af',
    accentDark: '#6b7280',
  },
  Fuego: {
    light: '#fdba74',
    base: '#f97316',
    dark: '#c2410c',
    outline: '#431407',
    accent: '#fde047',
    accentDark: '#eab308',
  },
  Agua: {
    light: '#7dd3fc',
    base: '#38bdf8',
    dark: '#0284c7',
    outline: '#0c2d48',
    accent: '#1d4ed8',
    accentDark: '#1e3a8a',
  },
  Planta: {
    light: '#86efac',
    base: '#4ade80',
    dark: '#16a34a',
    outline: '#052e16',
    accent: '#bef264',
    accentDark: '#4d7c0f',
  },
  Eléctrico: {
    light: '#fef08a',
    base: '#facc15',
    dark: '#ca8a04',
    outline: '#422006',
    accent: '#f97316',
    accentDark: '#9a3412',
  },
  Hielo: {
    light: '#e0f2fe',
    base: '#bae6fd',
    dark: '#38bdf8',
    outline: '#082f49',
    accent: '#0284c7',
    accentDark: '#075985',
  },
  Lucha: {
    light: '#fca5a5',
    base: '#dc2626',
    dark: '#991b1b',
    outline: '#450a0a',
    accent: '#fbbf24',
    accentDark: '#b45309',
  },
  Veneno: {
    light: '#d8b4fe',
    base: '#a855f7',
    dark: '#7e22ce',
    outline: '#2e1065',
    accent: '#ec4899',
    accentDark: '#9d174d',
  },
  Tierra: {
    light: '#fcd34d',
    base: '#d97706',
    dark: '#92400e',
    outline: '#451a03',
    accent: '#a16207',
    accentDark: '#713f12',
  },
  Volador: {
    light: '#dbeafe',
    base: '#93c5fd',
    dark: '#6366f1',
    outline: '#1e1b4b',
    accent: '#e0e7ff',
    accentDark: '#4338ca',
  },
  Psíquico: {
    light: '#fbcfe8',
    base: '#f472b6',
    dark: '#db2777',
    outline: '#500724',
    accent: '#c084fc',
    accentDark: '#7e22ce',
  },
  Bicho: {
    light: '#d9f99d',
    base: '#a3e635',
    dark: '#65a30d',
    outline: '#1a2e05',
    accent: '#4d7c0f',
    accentDark: '#365314',
  },
  Roca: {
    light: '#d6d3d1',
    base: '#a8a29e',
    dark: '#78716c',
    outline: '#292524',
    accent: '#b45309',
    accentDark: '#78350f',
  },
  Fantasma: {
    light: '#a5b4fc',
    base: '#6366f1',
    dark: '#4338ca',
    outline: '#1e1b4b',
    accent: '#c084fc',
    accentDark: '#581c87',
  },
  Dragón: {
    light: '#818cf8',
    base: '#4f46e5',
    dark: '#312e81',
    outline: '#17153b',
    accent: '#22d3ee',
    accentDark: '#0e7490',
  },
  Siniestro: {
    light: '#94a3b8',
    base: '#475569',
    dark: '#1e293b',
    outline: '#090d16',
    accent: '#f43f5e',
    accentDark: '#9f1239',
  },
  Acero: {
    light: '#f1f5f9',
    base: '#cbd5e1',
    dark: '#64748b',
    outline: '#1e293b',
    accent: '#94a3b8',
    accentDark: '#475569',
  },
  Hada: {
    light: '#fce7f3',
    base: '#f9a8d4',
    dark: '#ec4899',
    outline: '#500724',
    accent: '#fde68a',
    accentDark: '#d97706',
  },
};

/**
 * Silueta pixel-art 24x24 clásica de huevo Pokémon NDS:
 * Cada fila indica [xInicio, xFin] inclusive del cascarón (incluyendo borde).
 */
const EGG_ROWS: ReadonlyArray<{ y: number; minX: number; maxX: number }> = [
  { y: 3, minX: 10, maxX: 13 },
  { y: 4, minX: 8, maxX: 15 },
  { y: 5, minX: 7, maxX: 16 },
  { y: 6, minX: 6, maxX: 17 },
  { y: 7, minX: 6, maxX: 17 },
  { y: 8, minX: 5, maxX: 18 },
  { y: 9, minX: 5, maxX: 18 },
  { y: 10, minX: 4, maxX: 19 },
  { y: 11, minX: 4, maxX: 19 },
  { y: 12, minX: 4, maxX: 19 },
  { y: 13, minX: 4, maxX: 19 },
  { y: 14, minX: 4, maxX: 19 },
  { y: 15, minX: 4, maxX: 19 },
  { y: 16, minX: 5, maxX: 18 },
  { y: 17, minX: 5, maxX: 18 },
  { y: 18, minX: 6, maxX: 17 },
  { y: 19, minX: 7, maxX: 16 },
  { y: 20, minX: 9, maxX: 14 },
];

type EggPatternId =
  | 'spots'
  | 'stripes'
  | 'zigzag'
  | 'flames'
  | 'waves'
  | 'diamonds'
  | 'scales'
  | 'cracks'
  | 'chevron';

const ALL_PATTERNS: readonly EggPatternId[] = [
  'spots',
  'stripes',
  'zigzag',
  'flames',
  'waves',
  'diamonds',
  'scales',
  'cracks',
  'chevron',
];

const DEFAULT_PATTERN_BY_TYPE: Readonly<Record<PokemonType, EggPatternId>> = {
  Normal: 'spots',
  Fuego: 'flames',
  Agua: 'waves',
  Planta: 'spots',
  Eléctrico: 'zigzag',
  Hielo: 'diamonds',
  Lucha: 'chevron',
  Veneno: 'spots',
  Tierra: 'cracks',
  Volador: 'chevron',
  Psíquico: 'diamonds',
  Bicho: 'stripes',
  Roca: 'cracks',
  Fantasma: 'waves',
  Dragón: 'scales',
  Siniestro: 'zigzag',
  Acero: 'stripes',
  Hada: 'diamonds',
};

function resolvePattern(primaryType: PokemonType, speciesId?: number): EggPatternId {
  if (speciesId === undefined) {
    return DEFAULT_PATTERN_BY_TYPE[primaryType] ?? 'spots';
  }
  // 50 % usa el patrón temático del tipo, 50 % varía por especie para dar identidad única
  if (speciesId % 2 === 0) {
    return DEFAULT_PATTERN_BY_TYPE[primaryType] ?? 'spots';
  }
  return ALL_PATTERNS[(speciesId * 7 + 3) % ALL_PATTERNS.length];
}

function isPatternPixel(pattern: EggPatternId, x: number, y: number): boolean {
  switch (pattern) {
    case 'spots':
      return (
        ((x === 7 || x === 8) && (y === 9 || y === 10)) ||
        ((x === 14 || x === 15 || x === 16) && (y === 12 || y === 13 || y === 14) && !(x === 16 && y === 14)) ||
        ((x === 8 || x === 9 || x === 10) && (y === 15 || y === 16)) ||
        ((x === 12 || x === 13) && (y === 6 || y === 7))
      );
    case 'stripes':
      return y === 8 || y === 9 || y === 14 || y === 15;
    case 'zigzag':
      return (
        (y === 10 && (x % 4 === 0 || x % 4 === 1)) ||
        (y === 11 && (x % 4 === 1 || x % 4 === 2)) ||
        (y === 12 && (x % 4 === 2 || x % 4 === 3)) ||
        (y === 13 && (x % 4 === 3 || x % 4 === 0))
      );
    case 'flames':
      return (
        y >= 16 ||
        (y === 15 && x % 3 !== 0) ||
        (y === 14 && (x === 7 || x === 11 || x === 12 || x === 16)) ||
        (y === 13 && (x === 11 || x === 12))
      );
    case 'waves':
      return (
        (y === 12 && (x === 6 || x === 7 || x === 11 || x === 12 || x === 16 || x === 17)) ||
        (y === 13 && x >= 5 && x <= 18) ||
        (y === 16 && (x === 7 || x === 8 || x === 12 || x === 13 || x === 16)) ||
        (y === 17 && x >= 6 && x <= 17)
      );
    case 'diamonds': {
      const d1 = Math.abs(x - 11.5) + Math.abs(y - 11.5);
      const d2 = Math.abs(x - 8) + Math.abs(y - 16);
      const d3 = Math.abs(x - 15) + Math.abs(y - 16);
      return d1 <= 2.5 || d2 <= 1.2 || d3 <= 1.2;
    }
    case 'scales':
      return (
        ((y === 9 || y === 13 || y === 17) && x % 4 === 2) ||
        ((y === 10 || y === 14) && (x % 4 === 1 || x % 4 === 3)) ||
        ((y === 11 || y === 15) && x % 4 === 0)
      );
    case 'cracks':
      return (
        (y === 7 && x === 10) ||
        (y === 8 && (x === 10 || x === 11)) ||
        (y === 9 && x === 11) ||
        (y === 10 && (x === 11 || x === 12 || x === 13)) ||
        (y === 11 && (x === 9 || x === 10 || x === 13)) ||
        (y === 12 && (x === 8 || x === 13 || x === 14)) ||
        (y === 13 && (x === 8 || x === 14)) ||
        (y === 14 && (x === 7 || x === 14 || x === 15))
      );
    case 'chevron': {
      const dist = Math.abs(x - 11.5);
      const targetY1 = 8 + Math.floor(dist * 0.7);
      const targetY2 = 13 + Math.floor(dist * 0.7);
      return y === targetY1 || y === targetY1 + 1 || y === targetY2;
    }
  }
}

interface EggGraphicProps {
  primaryType: PokemonType;
  secondaryType?: PokemonType | null;
  speciesId?: number;
  isLegendary?: boolean;
  size?: number;
  className?: string;
}

interface PixelCell {
  x: number;
  y: number;
  fill: string;
}

/**
 * Huevo pixel-art Gen 5 (cuadrícula 24x24 nítida) con sombreado de 3 tonos
 * por tipo y patrones deterministas por especie/tipo.
 * Nunca revela si el huevo es shiny antes de eclosionar.
 */
export function EggGraphic({
  primaryType,
  secondaryType = null,
  speciesId,
  isLegendary = false,
  size = 48,
  className = '',
}: EggGraphicProps) {
  const pixels = useMemo<PixelCell[]>(() => {
    const primary = TYPE_EGG_PALETTE[primaryType] ?? TYPE_EGG_PALETTE.Normal;
    const secondary = secondaryType ? TYPE_EGG_PALETTE[secondaryType] : null;
    const spotBase = secondary ? secondary.base : primary.accent;
    const spotDark = secondary ? secondary.dark : primary.accentDark;
    const pattern = resolvePattern(primaryType, speciesId);

    const rowMap = new Map(EGG_ROWS.map((r) => [r.y, r]));
    const cells: PixelCell[] = [];

    for (const row of EGG_ROWS) {
      const prev = rowMap.get(row.y - 1);
      const next = rowMap.get(row.y + 1);

      for (let x = row.minX; x <= row.maxX; x += 1) {
        const isTopOrBottom = row.y === 3 || row.y === 20;
        const isEdgeX = x === row.minX || x === row.maxX;
        const exposedTop = !prev || x < prev.minX || x > prev.maxX;
        const exposedBottom = !next || x < next.minX || x > next.maxX;

        if (isTopOrBottom || isEdgeX || exposedTop || exposedBottom) {
          cells.push({ x, y: row.y, fill: primary.outline });
          continue;
        }

        // Zona de sombra (borde derecho + parte inferior) con dithering sutil
        const isShadow =
          x >= row.maxX - 2 ||
          row.y >= 18 ||
          (x === row.maxX - 3 && (x + row.y) % 2 === 0) ||
          (row.y === 17 && (x + row.y) % 2 === 0);

        // Zona de luz superior izquierda
        const isLight =
          !isShadow &&
          x <= row.minX + 3 &&
          row.y <= 12 &&
          row.y >= 5;

        // Brillo especular pixelado clásico NDS
        const isSpecular =
          (x === 8 && (row.y === 7 || row.y === 8)) ||
          (x === 7 && row.y === 9);

        if (isSpecular) {
          cells.push({ x, y: row.y, fill: '#ffffff' });
          continue;
        }

        if (isPatternPixel(pattern, x, row.y)) {
          cells.push({ x, y: row.y, fill: isShadow ? spotDark : spotBase });
          continue;
        }

        const fill = isShadow ? primary.dark : isLight ? primary.light : primary.base;
        cells.push({ x, y: row.y, fill });
      }
    }

    // Destellos dorados sutiles en huevos Legendarios
    if (isLegendary) {
      cells.push(
        { x: 4, y: 4, fill: '#fde047' },
        { x: 19, y: 5, fill: '#fde047' },
        { x: 19, y: 4, fill: '#fef9c3' },
        { x: 3, y: 15, fill: '#facc15' },
      );
    }

    return cells;
  }, [primaryType, secondaryType, speciesId, isLegendary]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      style={{ imageRendering: 'pixelated' }}
      className={className}
      aria-hidden="true"
    >
      {/* Sombra pixelada inferior */}
      <rect x="7" y="21" width="10" height="1" fill="rgba(0,0,0,0.38)" />
      <rect x="8" y="22" width="8" height="1" fill="rgba(0,0,0,0.22)" />
      {pixels.map((p) => (
        <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width="1" height="1" fill={p.fill} />
      ))}
    </svg>
  );
}
