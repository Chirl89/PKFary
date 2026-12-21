import { useMemo } from 'react';
import type { PokemonType } from '../types';

interface EggPalette {
  specular: string;
  light: string;
  base: string;
  dark: string;
  deep: string;
  outline: string;
  accentLight: string;
  accent: string;
  accentDark: string;
}

const TYPE_EGG_PALETTE: Readonly<Record<PokemonType, EggPalette>> = {
  Normal: {
    specular: '#ffffff',
    light: '#fbf8f0',
    base: '#e5dfc9',
    dark: '#bfb69b',
    deep: '#968d73',
    outline: '#322e27',
    accentLight: '#d1d5db',
    accent: '#9ca3af',
    accentDark: '#6b7280',
  },
  Fuego: {
    specular: '#fffbeb',
    light: '#fed7aa',
    base: '#f97316',
    dark: '#c2410c',
    deep: '#882707',
    outline: '#3b1106',
    accentLight: '#fef08a',
    accent: '#facc15',
    accentDark: '#ca8a04',
  },
  Agua: {
    specular: '#f0f9ff',
    light: '#bae6fd',
    base: '#38bdf8',
    dark: '#0284c7',
    deep: '#0369a1',
    outline: '#082036',
    accentLight: '#93c5fd',
    accent: '#2563eb',
    accentDark: '#1e3a8a',
  },
  Planta: {
    specular: '#f0fdf4',
    light: '#bbf7d0',
    base: '#4ade80',
    dark: '#16a34a',
    deep: '#15803d',
    outline: '#052913',
    accentLight: '#ecfccb',
    accent: '#a3e635',
    accentDark: '#4d7c0f',
  },
  Eléctrico: {
    specular: '#ffffff',
    light: '#fef9c3',
    base: '#facc15',
    dark: '#ca8a04',
    deep: '#a16207',
    outline: '#3a1c05',
    accentLight: '#fdba74',
    accent: '#f97316',
    accentDark: '#9a3412',
  },
  Hielo: {
    specular: '#ffffff',
    light: '#f0f9ff',
    base: '#bae6fd',
    dark: '#38bdf8',
    deep: '#0284c7',
    outline: '#082f49',
    accentLight: '#e0f2fe',
    accent: '#0ea5e9',
    accentDark: '#075985',
  },
  Lucha: {
    specular: '#fef2f2',
    light: '#fca5a5',
    base: '#dc2626',
    dark: '#991b1b',
    deep: '#7f1d1d',
    outline: '#3b0909',
    accentLight: '#fde68a',
    accent: '#f59e0b',
    accentDark: '#b45309',
  },
  Veneno: {
    specular: '#faf5ff',
    light: '#e9d5ff',
    base: '#a855f7',
    dark: '#7e22ce',
    deep: '#581c87',
    outline: '#240b4d',
    accentLight: '#f9a8d4',
    accent: '#ec4899',
    accentDark: '#9d174d',
  },
  Tierra: {
    specular: '#fffbeb',
    light: '#fde68a',
    base: '#d97706',
    dark: '#92400e',
    deep: '#78350f',
    outline: '#3b1504',
    accentLight: '#fcd34d',
    accent: '#a16207',
    accentDark: '#713f12',
  },
  Volador: {
    specular: '#ffffff',
    light: '#eff6ff',
    base: '#93c5fd',
    dark: '#6366f1',
    deep: '#4338ca',
    outline: '#1a1742',
    accentLight: '#f8fafc',
    accent: '#e0e7ff',
    accentDark: '#4f46e5',
  },
  Psíquico: {
    specular: '#fdf2f8',
    light: '#fbcfe8',
    base: '#f472b6',
    dark: '#db2777',
    deep: '#9d174d',
    outline: '#420620',
    accentLight: '#e9d5ff',
    accent: '#c084fc',
    accentDark: '#7e22ce',
  },
  Bicho: {
    specular: '#f7fee7',
    light: '#ecfccb',
    base: '#a3e635',
    dark: '#65a30d',
    deep: '#4d7c0f',
    outline: '#172905',
    accentLight: '#bef264',
    accent: '#4d7c0f',
    accentDark: '#365314',
  },
  Roca: {
    specular: '#fafaf9',
    light: '#e7e5e4',
    base: '#a8a29e',
    dark: '#78716c',
    deep: '#57534e',
    outline: '#23201e',
    accentLight: '#fcd34d',
    accent: '#b45309',
    accentDark: '#78350f',
  },
  Fantasma: {
    specular: '#eef2ff',
    light: '#c7d2fe',
    base: '#6366f1',
    dark: '#4338ca',
    deep: '#312e81',
    outline: '#17143b',
    accentLight: '#e9d5ff',
    accent: '#c084fc',
    accentDark: '#581c87',
  },
  Dragón: {
    specular: '#eef2ff',
    light: '#a5b4fc',
    base: '#4f46e5',
    dark: '#312e81',
    deep: '#1e1b4b',
    outline: '#121030',
    accentLight: '#a5f3fc',
    accent: '#22d3ee',
    accentDark: '#0e7490',
  },
  Siniestro: {
    specular: '#f1f5f9',
    light: '#94a3b8',
    base: '#475569',
    dark: '#1e293b',
    deep: '#0f172a',
    outline: '#060911',
    accentLight: '#fda4af',
    accent: '#f43f5e',
    accentDark: '#9f1239',
  },
  Acero: {
    specular: '#ffffff',
    light: '#f8fafc',
    base: '#cbd5e1',
    dark: '#64748b',
    deep: '#475569',
    outline: '#182230',
    accentLight: '#e2e8f0',
    accent: '#94a3b8',
    accentDark: '#334155',
  },
  Hada: {
    specular: '#ffffff',
    light: '#fce7f3',
    base: '#f9a8d4',
    dark: '#ec4899',
    deep: '#be185d',
    outline: '#420620',
    accentLight: '#fef3c7',
    accent: '#fde68a',
    accentDark: '#d97706',
  },
};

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

const GRID = 64;
const EGG_TOP = 6;
const EGG_BOTTOM = 56;
const EGG_CENTER_X = 31.5;

/**
 * Calcula el semiancho exacto de la silueta ovoide 64x64 para cada fila `y`.
 * Más estilizado en la cúspide y redondeado en la base, estilo sprite NDS/PokéFarm Q.
 */
function eggHalfWidthAt(y: number): number {
  if (y < EGG_TOP || y > EGG_BOTTOM) return -1;
  // t en [-1, 1] desde arriba hacia abajo
  const t = ((y - EGG_TOP) / (EGG_BOTTOM - EGG_TOP)) * 2 - 1;
  const circle = Math.sqrt(Math.max(0, 1 - t * t));
  // Asimetría ovoide clásica: más estrecho arriba, más ancho en el tercio inferior
  const taper = 1 + 0.16 * t - 0.06 * t * t;
  return circle * 21.5 * taper;
}

const EGG_BOUNDS: ReadonlyMap<number, { minX: number; maxX: number }> = (() => {
  const map = new Map<number, { minX: number; maxX: number }>();
  for (let y = EGG_TOP; y <= EGG_BOTTOM; y += 1) {
    const hw = eggHalfWidthAt(y);
    if (hw >= 1) {
      map.set(y, {
        minX: Math.round(EGG_CENTER_X - hw),
        maxX: Math.round(EGG_CENTER_X + hw),
      });
    }
  }
  return map;
})();

function resolvePattern(primaryType: PokemonType, speciesId?: number): EggPatternId {
  if (speciesId === undefined) {
    return DEFAULT_PATTERN_BY_TYPE[primaryType] ?? 'spots';
  }
  if (speciesId % 2 === 0) {
    return DEFAULT_PATTERN_BY_TYPE[primaryType] ?? 'spots';
  }
  return ALL_PATTERNS[(speciesId * 7 + 3) % ALL_PATTERNS.length];
}

/**
 * Devuelve:
 * - 0: fondo del cascarón
 * - 1: interior del patrón
 * - 2: borde sutil del patrón (para darle volumen pixel-art)
 */
function samplePattern(pattern: EggPatternId, x: number, y: number): 0 | 1 | 2 {
  const dx = x - EGG_CENTER_X;

  switch (pattern) {
    case 'spots': {
      const ellipses: ReadonlyArray<[number, number, number, number]> = [
        [21, 24, 5.2, 4.4],
        [41, 31, 6.2, 5.2],
        [24, 42, 5.6, 4.5],
        [35, 16, 3.6, 3.0],
        [40, 46, 3.8, 3.2],
      ];
      for (const [cx, cy, rx, ry] of ellipses) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 0.72) return 1;
        if (d <= 1.0) return 2;
      }
      return 0;
    }

    case 'stripes': {
      // Franjas curvadas siguiendo la esfericidad del huevo
      const curve = (dx * dx) / 220;
      const yCurved = y - curve;
      const inBand1 = yCurved >= 19 && yCurved <= 24.5;
      const inBand2 = yCurved >= 34 && yCurved <= 40.5;
      if (inBand1 || inBand2) {
        const edge =
          Math.abs(yCurved - 19) < 1.1 ||
          Math.abs(yCurved - 24.5) < 1.1 ||
          Math.abs(yCurved - 34) < 1.1 ||
          Math.abs(yCurved - 40.5) < 1.1;
        return edge ? 2 : 1;
      }
      return 0;
    }

    case 'zigzag': {
      const period = 10;
      const phase = ((x % period) + period) % period;
      const tri = phase < period / 2 ? phase : period - phase;
      const z1 = 24 + tri * 1.4;
      const z2 = 38 + tri * 1.3;
      const d1 = Math.abs(y - z1);
      const d2 = Math.abs(y - z2);
      if (d1 <= 2.1 || d2 <= 1.9) return 1;
      if (d1 <= 3.1 || d2 <= 2.9) return 2;
      return 0;
    }

    case 'flames': {
      // Lenguas de fuego ascendiendo desde la base
      const flameRidge =
        41 -
        Math.abs(Math.sin((x - 10) * 0.27)) * 10 -
        Math.max(0, 7 - Math.abs(dx) * 0.45);
      if (y >= flameRidge + 1.5) return 1;
      if (y >= flameRidge) return 2;
      return 0;
    }

    case 'waves': {
      const w1 = 29 + Math.sin(x * 0.34) * 3.0;
      const w2 = 42 + Math.sin(x * 0.34 + 1.6) * 2.8;
      if (y >= w1 && y <= w1 + 4.5) {
        return y <= w1 + 1.2 ? 2 : 1;
      }
      if (y >= w2 && y <= w2 + 4.8) {
        return y <= w2 + 1.2 ? 2 : 1;
      }
      return 0;
    }

    case 'diamonds': {
      const centers: ReadonlyArray<[number, number, number]> = [
        [31.5, 29, 7.2],
        [20, 41, 4.4],
        [43, 41, 4.4],
        [31.5, 16, 3.6],
      ];
      for (const [cx, cy, r] of centers) {
        const d = Math.abs(x - cx) + Math.abs(y - cy) * 0.9;
        if (d <= r - 1.2) return 1;
        if (d <= r) return 2;
      }
      return 0;
    }

    case 'scales': {
      if (y < 20 || y > 51) return 0;
      const row = Math.floor((y - 20) / 7);
      const shift = (row % 2) * 5;
      const localX = (((x + shift) % 10) + 10) % 10 - 5;
      const localY = (y - 20) % 7;
      const dist = Math.sqrt(localX * localX + (localY - 1) * (localY - 1));
      if (dist >= 4.2 && dist <= 5.4) return 2;
      if (dist >= 3.0 && dist < 4.2) return 1;
      return 0;
    }

    case 'cracks': {
      // Grietas geológicas angulosas
      const seg1 =
        y >= 16 && y <= 31 && Math.abs(x - (25 + Math.floor((y - 16) / 3) * 1.8)) <= 1.2;
      const seg2 =
        y >= 26 && y <= 43 && Math.abs(x - (34 - Math.floor((y - 26) / 4) * 2.2)) <= 1.2;
      const seg3 =
        y >= 31 && y <= 46 && Math.abs(x - (34 + Math.floor((y - 31) / 3) * 1.6)) <= 1.1;
      if (seg1 || seg2 || seg3) return 1;
      const edge1 =
        y >= 16 && y <= 31 && Math.abs(x - (25 + Math.floor((y - 16) / 3) * 1.8)) <= 2.1;
      const edge2 =
        y >= 26 && y <= 43 && Math.abs(x - (34 - Math.floor((y - 26) / 4) * 2.2)) <= 2.1;
      if (edge1 || edge2) return 2;
      return 0;
    }

    case 'chevron': {
      const dist = Math.abs(dx);
      const c1 = 18 + dist * 0.68;
      const c2 = 31 + dist * 0.68;
      if ((y >= c1 && y <= c1 + 4.2) || (y >= c2 && y <= c2 + 3.6)) {
        const edge =
          Math.abs(y - c1) < 1.1 ||
          Math.abs(y - (c1 + 4.2)) < 1.1 ||
          Math.abs(y - c2) < 1.1 ||
          Math.abs(y - (c2 + 3.6)) < 1.1;
        return edge ? 2 : 1;
      }
      return 0;
    }
  }
}

interface ColorLayer {
  fill: string;
  d: string;
}

/**
 * Agrupa píxeles de una matriz 64x64 por color mediante run-length encoding
 * horizontal en un único `<path>` por color (~10 nodos DOM totales).
 */
function buildColorLayers(grid: (string | null)[][]): ColorLayer[] {
  const pathParts = new Map<string, string[]>();

  for (let y = 0; y < GRID; y += 1) {
    const row = grid[y];
    let x = 0;
    while (x < GRID) {
      const color = row[x];
      if (!color) {
        x += 1;
        continue;
      }
      let runEnd = x + 1;
      while (runEnd < GRID && row[runEnd] === color) {
        runEnd += 1;
      }
      const len = runEnd - x;
      let list = pathParts.get(color);
      if (!list) {
        list = [];
        pathParts.set(color, list);
      }
      list.push(`M${x} ${y}h${len}v1h-${len}Z`);
      x = runEnd;
    }
  }

  return Array.from(pathParts.entries()).map(([fill, parts]) => ({
    fill,
    d: parts.join(''),
  }));
}

interface EggGraphicProps {
  primaryType: PokemonType;
  secondaryType?: PokemonType | null;
  speciesId?: number;
  isLegendary?: boolean;
  size?: number;
  className?: string;
}

/**
 * Huevo pixel-art 64x64 de alta definición con sombreado esférico de 4 tonos,
 * dithering pixel-art, 9 patrones temáticos por tipo/especie y renderizado SVG
 * RLE (~10 nodos <path> por huevo para máximo rendimiento en iOS Safari).
 * Nunca revela si el huevo es shiny antes de eclosionar.
 */
export function EggGraphic({
  primaryType,
  secondaryType = null,
  speciesId,
  isLegendary = false,
  size = 64,
  className = '',
}: EggGraphicProps) {
  const layers = useMemo<ColorLayer[]>(() => {
    const primary = TYPE_EGG_PALETTE[primaryType] ?? TYPE_EGG_PALETTE.Normal;
    const secondary = secondaryType ? TYPE_EGG_PALETTE[secondaryType] : null;
    const spotLight = secondary ? secondary.light : primary.accentLight;
    const spotBase = secondary ? secondary.base : primary.accent;
    const spotDark = secondary ? secondary.dark : primary.accentDark;
    const pattern = resolvePattern(primaryType, speciesId);

    const grid: (string | null)[][] = Array.from({ length: GRID }, () =>
      Array<string | null>(GRID).fill(null),
    );

    const isInside = (x: number, y: number): boolean => {
      const b = EGG_BOUNDS.get(y);
      return Boolean(b && x >= b.minX && x <= b.maxX);
    };

    // 1. Sombra suave proyectada en el suelo (y = 57..60)
    for (let y = 57; y <= 60; y += 1) {
      const span = y === 57 ? 15 : y === 58 ? 17 : y === 59 ? 14 : 9;
      const shade = y <= 58 ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.18)';
      for (let x = Math.round(EGG_CENTER_X - span); x <= Math.round(EGG_CENTER_X + span); x += 1) {
        if (x >= 0 && x < GRID) {
          grid[y][x] = shade;
        }
      }
    }

    // 2. Cuerpo del huevo 64x64 con contorno de 2px y sombreado esférico
    for (let y = EGG_TOP; y <= EGG_BOTTOM; y += 1) {
      const bounds = EGG_BOUNDS.get(y);
      if (!bounds) continue;

      for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
        // Contorno exterior de 2px nítido
        const isOuterBorder =
          !isInside(x - 1, y) ||
          !isInside(x + 1, y) ||
          !isInside(x, y - 1) ||
          !isInside(x, y + 1);
        const isSecondBorder =
          !isOuterBorder &&
          (!isInside(x - 2, y) ||
            !isInside(x + 2, y) ||
            !isInside(x, y - 2) ||
            !isInside(x, y + 2));

        if (isOuterBorder || isSecondBorder) {
          grid[y][x] = primary.outline;
          continue;
        }

        // Coordenadas normalizadas en el elipsoide para iluminación 3D pixel-art
        const hw = Math.max(1, (bounds.maxX - bounds.minX) / 2);
        const nx = (x - EGG_CENTER_X) / hw;
        const ny = ((y - EGG_TOP) / (EGG_BOTTOM - EGG_TOP)) * 2 - 1;
        const nz = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, nx * nx * 0.72 + ny * ny * 0.65)));

        // Vector de luz superior-izquierda
        const dot = nx * -0.48 + ny * -0.5 + nz * 0.72;
        const dither = ((x + y) & 1) === 0 ? 0.035 : -0.035;
        const lum = dot + dither;

        // Luz de rebote sutil en el borde inferior-derecho
        const isRimBounce =
          nx > 0.58 && ny > 0.25 && !isInside(x + 4, y + 2);

        // Brillo especular pixel-art clásico (gota superior izquierda)
        const specMain = ((x - 21) / 3.2) ** 2 + ((y - 19) / 4.8) ** 2 <= 1;
        const specDot = ((x - 18.5) / 1.6) ** 2 + ((y - 26.5) / 1.8) ** 2 <= 1;

        if (specMain || specDot) {
          grid[y][x] = primary.specular;
          continue;
        }

        const pat = samplePattern(pattern, x, y);
        if (pat === 1) {
          if (lum < 0.24) {
            grid[y][x] = spotDark;
          } else if (lum > 0.72) {
            grid[y][x] = spotLight;
          } else {
            grid[y][x] = spotBase;
          }
          continue;
        }
        if (pat === 2) {
          grid[y][x] = lum < 0.4 ? primary.deep : spotDark;
          continue;
        }

        if (isRimBounce) {
          grid[y][x] = primary.base;
        } else if (lum >= 0.74) {
          grid[y][x] = primary.light;
        } else if (lum >= 0.34) {
          grid[y][x] = primary.base;
        } else if (lum >= 0.14) {
          grid[y][x] = primary.dark;
        } else {
          grid[y][x] = primary.deep;
        }
      }
    }

    // 3. Destellos dorados pixel-art en huevos Legendarios
    if (isLegendary) {
      const drawSparkle = (cx: number, cy: number, r: number) => {
        for (let d = -r; d <= r; d += 1) {
          if (cx + d >= 0 && cx + d < GRID) {
            grid[cy][cx + d] = d === 0 ? '#fef9c3' : '#facc15';
          }
          if (cy + d >= 0 && cy + d < GRID) {
            grid[cy + d][cx] = d === 0 ? '#fef9c3' : '#facc15';
          }
        }
      };
      drawSparkle(10, 12, 3);
      drawSparkle(53, 16, 3);
      drawSparkle(9, 44, 2);
      drawSparkle(55, 42, 2);
    }

    return buildColorLayers(grid);
  }, [primaryType, secondaryType, speciesId, isLegendary]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      shapeRendering="crispEdges"
      style={{ imageRendering: 'pixelated' }}
      className={className}
      aria-hidden="true"
    >
      {layers.map((layer) => (
        <path key={layer.fill} d={layer.d} fill={layer.fill} />
      ))}
    </svg>
  );
}
