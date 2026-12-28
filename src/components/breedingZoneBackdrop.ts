import {
  COLLISION_COLS,
  COLLISION_ROWS,
  getIllustratedCollisionMask,
} from '../data/habitatCollisions';
import type { HabitatId } from '../types';

export const BREEDING_CANVAS_WIDTH = 480;
export const BREEDING_CANVAS_HEIGHT = 160;
export const BREEDING_FENCE_X = 120;

export interface DedicatedBreedingZoneConfig {
  fenceX: number;
  nestCenterX: number;
  breederBounds: { minX: number; maxX: number; minY: number; maxY: number };
  queueBounds: { minX: number; maxX: number; minY: number; maxY: number };
}

/**
 * Zonas de Cría que disponen de arte pixel-art dedicado SoulSilver (`public/breeding/<id>.webp`, 480×160).
 * Cuando existe arte dedicado, NO se dibujan vallas, nidos, marcos ni props procedurales encima.
 */
export const DEDICATED_BREEDING_ZONES: Partial<Record<HabitatId, DedicatedBreedingZoneConfig>> = {
  acero: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  agua: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  bicho: {
    fenceX: 192,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 370, minY: 58, maxY: 128 },
  },
  dragon: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  electrico: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  fantasma: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  fuego: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 112, maxX: 174, minY: 54, maxY: 130 },
    queueBounds: { minX: 218, maxX: 372, minY: 60, maxY: 130 },
  },
  hada: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  hielo: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  lucha: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  normal: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  planta: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  psiquico: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  roca: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  siniestro: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  tierra: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  veneno: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 54, maxY: 128 },
    queueBounds: { minX: 214, maxX: 372, minY: 58, maxY: 128 },
  },
  volador: {
    fenceX: 194,
    nestCenterX: 141,
    breederBounds: { minX: 108, maxX: 174, minY: 58, maxY: 112 },
    queueBounds: { minX: 214, maxX: 372, minY: 62, maxY: 112 },
  },
};

export function hasDedicatedBreedingBackdrop(habitatId: HabitatId): boolean {
  return Boolean(DEDICATED_BREEDING_ZONES[habitatId]);
}

export function getBreedingPenBounds(
  habitatId: HabitatId,
  pen: 'breeder' | 'queue',
): { minX: number; maxX: number; minY: number; maxY: number } {
  const dedicated = DEDICATED_BREEDING_ZONES[habitatId];
  if (dedicated) {
    return pen === 'breeder' ? dedicated.breederBounds : dedicated.queueBounds;
  }
  if (pen === 'breeder') {
    return {
      minX: 28,
      maxX: BREEDING_FENCE_X - 24,
      minY: 50,
      maxY: BREEDING_CANVAS_HEIGHT - 22,
    };
  }
  return {
    minX: BREEDING_FENCE_X + 34,
    maxX: BREEDING_CANVAS_WIDTH - 28,
    minY: 50,
    maxY: BREEDING_CANVAS_HEIGHT - 22,
  };
}

export function getBreedingNestCenterX(habitatId: HabitatId): number {
  return DEDICATED_BREEDING_ZONES[habitatId]?.nestCenterX ?? 62;
}

const SOURCE_TILE_PX = 32;
const CROP_COLS = BREEDING_CANVAS_WIDTH / SOURCE_TILE_PX; // 15
const CROP_ROWS = BREEDING_CANVAS_HEIGHT / SOURCE_TILE_PX; // 5

export interface BackdropCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  walkableCount: number;
}

export type NestStyle =
  | 'straw'
  | 'leaves'
  | 'lava_stone'
  | 'lily_pond'
  | 'ice_crystal'
  | 'rune_circle'
  | 'sand_ring'
  | 'metal_pad'
  | 'blossom'
  | 'cloud_cushion';

export type FenceStyle = 'wood' | 'hedge' | 'stone' | 'crystal' | 'metal' | 'rune';

export type PropStyle = 'berries' | 'water_bowl' | 'crystals' | 'lantern' | 'metal_tray';

export interface BreedingBiomeTheme {
  groundBase: string;
  groundAlt: string;
  frameDark: string;
  frameMid: string;
  frameLight: string;
  nestStyle: NestStyle;
  nestOuter: string;
  nestMid: string;
  nestInner: string;
  nestDetail: string;
  fenceStyle: FenceStyle;
  fenceDark: string;
  fenceMid: string;
  fenceLight: string;
  fenceAccent: string;
  propStyle: PropStyle;
  propPrimary: string;
  propSecondary: string;
  propAccent: string;
  affinityParticle: string;
  breedingParticle: string;
}

export const BREEDING_BIOME_THEMES: Readonly<Record<HabitatId, BreedingBiomeTheme>> = {
  normal: {
    groundBase: '#4f7a3f',
    groundAlt: '#5c8a4a',
    frameDark: '#4a2f19',
    frameMid: '#7d522d',
    frameLight: '#b37d4a',
    nestStyle: 'straw',
    nestOuter: '#8c6229',
    nestMid: '#c49645',
    nestInner: '#e6c273',
    nestDetail: '#f7dfa4',
    fenceStyle: 'wood',
    fenceDark: '#4a2f19',
    fenceMid: '#85562e',
    fenceLight: '#bf854e',
    fenceAccent: '#e0ad72',
    propStyle: 'berries',
    propPrimary: '#7d522d',
    propSecondary: '#e11d48',
    propAccent: '#38bdf8',
    affinityParticle: '#f472b6',
    breedingParticle: '#fde047',
  },
  planta: {
    groundBase: '#3f7337',
    groundAlt: '#4e8544',
    frameDark: '#264722',
    frameMid: '#44783b',
    frameLight: '#73ab5e',
    nestStyle: 'leaves',
    nestOuter: '#275724',
    nestMid: '#458739',
    nestInner: '#78b85c',
    nestDetail: '#facc15',
    fenceStyle: 'hedge',
    fenceDark: '#1e421c',
    fenceMid: '#376e30',
    fenceLight: '#63a14e',
    fenceAccent: '#f472b6',
    propStyle: 'berries',
    propPrimary: '#7c512d',
    propSecondary: '#fb7185',
    propAccent: '#a3e635',
    affinityParticle: '#f472b6',
    breedingParticle: '#bef264',
  },
  bicho: {
    groundBase: '#4b6e2f',
    groundAlt: '#5b803b',
    frameDark: '#3c2c16',
    frameMid: '#6b4d26',
    frameLight: '#9c753d',
    nestStyle: 'leaves',
    nestOuter: '#3b5c22',
    nestMid: '#618c34',
    nestInner: '#98bd53',
    nestDetail: '#fef08a',
    fenceStyle: 'wood',
    fenceDark: '#3c2c16',
    fenceMid: '#704d25',
    fenceLight: '#a67a42',
    fenceAccent: '#a3e635',
    propStyle: 'berries',
    propPrimary: '#6e4724',
    propSecondary: '#f59e0b',
    propAccent: '#84cc16',
    affinityParticle: '#f472b6',
    breedingParticle: '#fde047',
  },
  fuego: {
    groundBase: '#573228',
    groundAlt: '#693c2f',
    frameDark: '#2b1614',
    frameMid: '#592920',
    frameLight: '#994730',
    nestStyle: 'lava_stone',
    nestOuter: '#2e1d1c',
    nestMid: '#5c342b',
    nestInner: '#8a4c36',
    nestDetail: '#fb923c',
    fenceStyle: 'stone',
    fenceDark: '#261717',
    fenceMid: '#523430',
    fenceLight: '#82554b',
    fenceAccent: '#f97316',
    propStyle: 'lantern',
    propPrimary: '#472c28',
    propSecondary: '#f97316',
    propAccent: '#fef08a',
    affinityParticle: '#fb7185',
    breedingParticle: '#fbbf24',
  },
  agua: {
    groundBase: '#2c6882',
    groundAlt: '#377c99',
    frameDark: '#1b3d4f',
    frameMid: '#316a82',
    frameLight: '#5ca3bd',
    nestStyle: 'lily_pond',
    nestOuter: '#1c5b78',
    nestMid: '#2e86ab',
    nestInner: '#48a878',
    nestDetail: '#f9a8d4',
    fenceStyle: 'wood',
    fenceDark: '#362c24',
    fenceMid: '#665445',
    fenceLight: '#99826c',
    fenceAccent: '#7dd3fc',
    propStyle: 'water_bowl',
    propPrimary: '#64748b',
    propSecondary: '#38bdf8',
    propAccent: '#e0f2fe',
    affinityParticle: '#f9a8d4',
    breedingParticle: '#7dd3fc',
  },
  electrico: {
    groundBase: '#4b5244',
    groundAlt: '#5c6352',
    frameDark: '#2b3036',
    frameMid: '#525c66',
    frameLight: '#8c99a6',
    nestStyle: 'metal_pad',
    nestOuter: '#334155',
    nestMid: '#64748b',
    nestInner: '#475569',
    nestDetail: '#facc15',
    fenceStyle: 'metal',
    fenceDark: '#1e293b',
    fenceMid: '#475569',
    fenceLight: '#94a3b8',
    fenceAccent: '#facc15',
    propStyle: 'metal_tray',
    propPrimary: '#475569',
    propSecondary: '#facc15',
    propAccent: '#fef08a',
    affinityParticle: '#f472b6',
    breedingParticle: '#fde047',
  },
  hielo: {
    groundBase: '#7ca8bf',
    groundAlt: '#95bfd4',
    frameDark: '#2b4d63',
    frameMid: '#5283a1',
    frameLight: '#9fd0e8',
    nestStyle: 'ice_crystal',
    nestOuter: '#5b95b5',
    nestMid: '#9fd2eb',
    nestInner: '#dcf2fc',
    nestDetail: '#ffffff',
    fenceStyle: 'crystal',
    fenceDark: '#2c6482',
    fenceMid: '#5fa8cc',
    fenceLight: '#b5e5fa',
    fenceAccent: '#ffffff',
    propStyle: 'crystals',
    propPrimary: '#5fa8cc',
    propSecondary: '#bae6fd',
    propAccent: '#ffffff',
    affinityParticle: '#f9a8d4',
    breedingParticle: '#bae6fd',
  },
  lucha: {
    groundBase: '#734f38',
    groundAlt: '#855c42',
    frameDark: '#3d2419',
    frameMid: '#70422d',
    frameLight: '#a66847',
    nestStyle: 'sand_ring',
    nestOuter: '#61412b',
    nestMid: '#996d49',
    nestInner: '#c79b6f',
    nestDetail: '#ef4444',
    fenceStyle: 'stone',
    fenceDark: '#382a24',
    fenceMid: '#6b5347',
    fenceLight: '#9e806e',
    fenceAccent: '#f97316',
    propStyle: 'water_bowl',
    propPrimary: '#785a46',
    propSecondary: '#38bdf8',
    propAccent: '#fb923c',
    affinityParticle: '#fb7185',
    breedingParticle: '#fbbf24',
  },
  veneno: {
    groundBase: '#453357',
    groundAlt: '#543f69',
    frameDark: '#261833',
    frameMid: '#4c3066',
    frameLight: '#7c52a1',
    nestStyle: 'straw',
    nestOuter: '#3c2552',
    nestMid: '#664187',
    nestInner: '#895db0',
    nestDetail: '#c084fc',
    fenceStyle: 'hedge',
    fenceDark: '#251733',
    fenceMid: '#4a2e63',
    fenceLight: '#764d99',
    fenceAccent: '#a3e635',
    propStyle: 'berries',
    propPrimary: '#4c3066',
    propSecondary: '#a855f7',
    propAccent: '#a3e635',
    affinityParticle: '#e879f9',
    breedingParticle: '#c084fc',
  },
  tierra: {
    groundBase: '#8a6b46',
    groundAlt: '#9c7a52',
    frameDark: '#47331d',
    frameMid: '#7d5b34',
    frameLight: '#b58a57',
    nestStyle: 'sand_ring',
    nestOuter: '#6e502d',
    nestMid: '#a8814d',
    nestInner: '#d4b079',
    nestDetail: '#f5deb3',
    fenceStyle: 'stone',
    fenceDark: '#453220',
    fenceMid: '#7a5c3c',
    fenceLight: '#b08b61',
    fenceAccent: '#fcd34d',
    propStyle: 'water_bowl',
    propPrimary: '#7a5c3c',
    propSecondary: '#38bdf8',
    propAccent: '#fde68a',
    affinityParticle: '#f472b6',
    breedingParticle: '#fcd34d',
  },
  volador: {
    groundBase: '#5b8299',
    groundAlt: '#6c95ad',
    frameDark: '#334d5e',
    frameMid: '#5b829c',
    frameLight: '#9cc2d9',
    nestStyle: 'cloud_cushion',
    nestOuter: '#7ba6bf',
    nestMid: '#c4e1f2',
    nestInner: '#edf7fc',
    nestDetail: '#ffffff',
    fenceStyle: 'wood',
    fenceDark: '#4a3a2c',
    fenceMid: '#826952',
    fenceLight: '#bda184',
    fenceAccent: '#bae6fd',
    propStyle: 'berries',
    propPrimary: '#826952',
    propSecondary: '#38bdf8',
    propAccent: '#fde047',
    affinityParticle: '#f9a8d4',
    breedingParticle: '#fef08a',
  },
  psiquico: {
    groundBase: '#4c335e',
    groundAlt: '#5d4073',
    frameDark: '#291836',
    frameMid: '#573373',
    frameLight: '#945cbf',
    nestStyle: 'rune_circle',
    nestOuter: '#3c2152',
    nestMid: '#683b8c',
    nestInner: '#9059ba',
    nestDetail: '#f472b6',
    fenceStyle: 'rune',
    fenceDark: '#281736',
    fenceMid: '#593475',
    fenceLight: '#9561bd',
    fenceAccent: '#f472b6',
    propStyle: 'crystals',
    propPrimary: '#6d3b91',
    propSecondary: '#f472b6',
    propAccent: '#fbcfe8',
    affinityParticle: '#f472b6',
    breedingParticle: '#f0abfc',
  },
  roca: {
    groundBase: '#696052',
    groundAlt: '#7a7060',
    frameDark: '#332e27',
    frameMid: '#61584b',
    frameLight: '#968b78',
    nestStyle: 'sand_ring',
    nestOuter: '#4a4339',
    nestMid: '#7d7261',
    nestInner: '#a89c87',
    nestDetail: '#d6cbb8',
    fenceStyle: 'stone',
    fenceDark: '#2e2a24',
    fenceMid: '#5e564a',
    fenceLight: '#918776',
    fenceAccent: '#d6cbb8',
    propStyle: 'crystals',
    propPrimary: '#5e564a',
    propSecondary: '#fbbf24',
    propAccent: '#fef3c7',
    affinityParticle: '#f472b6',
    breedingParticle: '#fde047',
  },
  fantasma: {
    groundBase: '#2d2842',
    groundAlt: '#393354',
    frameDark: '#171324',
    frameMid: '#372e54',
    frameLight: '#655794',
    nestStyle: 'rune_circle',
    nestOuter: '#221c36',
    nestMid: '#433866',
    nestInner: '#60528f',
    nestDetail: '#a78bfa',
    fenceStyle: 'rune',
    fenceDark: '#181426',
    fenceMid: '#3c325c',
    fenceLight: '#6e5fa1',
    fenceAccent: '#818cf8',
    propStyle: 'lantern',
    propPrimary: '#372e54',
    propSecondary: '#818cf8',
    propAccent: '#ddd6fe',
    affinityParticle: '#e879f9',
    breedingParticle: '#a78bfa',
  },
  dragon: {
    groundBase: '#333b59',
    groundAlt: '#404a6e',
    frameDark: '#1b2036',
    frameMid: '#3a4673',
    frameLight: '#697cc2',
    nestStyle: 'rune_circle',
    nestOuter: '#262e4d',
    nestMid: '#47558a',
    nestInner: '#697bc2',
    nestDetail: '#fbbf24',
    fenceStyle: 'rune',
    fenceDark: '#1d2238',
    fenceMid: '#3f4c7a',
    fenceLight: '#7388d1',
    fenceAccent: '#fbbf24',
    propStyle: 'lantern',
    propPrimary: '#3a4673',
    propSecondary: '#fbbf24',
    propAccent: '#fef08a',
    affinityParticle: '#f472b6',
    breedingParticle: '#fbbf24',
  },
  siniestro: {
    groundBase: '#2b2b33',
    groundAlt: '#363640',
    frameDark: '#14141a',
    frameMid: '#333340',
    frameLight: '#5c5c70',
    nestStyle: 'rune_circle',
    nestOuter: '#1f1f29',
    nestMid: '#3b3b4a',
    nestInner: '#545469',
    nestDetail: '#f43f5e',
    fenceStyle: 'metal',
    fenceDark: '#14141a',
    fenceMid: '#383847',
    fenceLight: '#64647a',
    fenceAccent: '#f43f5e',
    propStyle: 'lantern',
    propPrimary: '#2c2c38',
    propSecondary: '#f43f5e',
    propAccent: '#fda4af',
    affinityParticle: '#fb7185',
    breedingParticle: '#f43f5e',
  },
  acero: {
    groundBase: '#4c5763',
    groundAlt: '#5c6875',
    frameDark: '#232a33',
    frameMid: '#4b5866',
    frameLight: '#8a9bad',
    nestStyle: 'metal_pad',
    nestOuter: '#334155',
    nestMid: '#64748b',
    nestInner: '#94a3b8',
    nestDetail: '#38bdf8',
    fenceStyle: 'metal',
    fenceDark: '#1e293b',
    fenceMid: '#526378',
    fenceLight: '#9cb0c7',
    fenceAccent: '#38bdf8',
    propStyle: 'metal_tray',
    propPrimary: '#475569',
    propSecondary: '#94a3b8',
    propAccent: '#38bdf8',
    affinityParticle: '#f472b6',
    breedingParticle: '#7dd3fc',
  },
  hada: {
    groundBase: '#6e5c78',
    groundAlt: '#806c8c',
    frameDark: '#472c4d',
    frameMid: '#8a5594',
    frameLight: '#d199db',
    nestStyle: 'blossom',
    nestOuter: '#9d4d7e',
    nestMid: '#e089b9',
    nestInner: '#fce7f3',
    nestDetail: '#fde047',
    fenceStyle: 'hedge',
    fenceDark: '#3f573b',
    fenceMid: '#61875b',
    fenceLight: '#92bf8a',
    fenceAccent: '#f9a8d4',
    propStyle: 'berries',
    propPrimary: '#8a5594',
    propSecondary: '#f472b6',
    propAccent: '#fde047',
    affinityParticle: '#f9a8d4',
    breedingParticle: '#fde047',
  },
};

const cropCache = new Map<HabitatId, BackdropCropRect>();

/**
 * Selecciona la ventana 15×5 tiles (480×160 px a escala 1:1 exacta)
 * más despejada del mapa SoulSilver 768×384 según su máscara de colisión 24×12.
 */
export function getOptimalBackdropCrop(habitatId: HabitatId): BackdropCropRect {
  const cached = cropCache.get(habitatId);
  if (cached) return cached;

  const mask = getIllustratedCollisionMask(habitatId);
  const maxColStart = COLLISION_COLS - CROP_COLS; // 9
  const maxRowStart = COLLISION_ROWS - CROP_ROWS; // 7

  if (!mask) {
    const fallback: BackdropCropRect = {
      sx: Math.floor(maxColStart / 2) * SOURCE_TILE_PX,
      sy: Math.floor(maxRowStart / 2) * SOURCE_TILE_PX,
      sw: BREEDING_CANVAS_WIDTH,
      sh: BREEDING_CANVAS_HEIGHT,
      walkableCount: 0,
    };
    cropCache.set(habitatId, fallback);
    return fallback;
  }

  let bestCol = Math.floor(maxColStart / 2);
  let bestRow = Math.floor(maxRowStart / 2);
  let bestScore = -1;
  let bestWalkable = 0;

  for (let r0 = 0; r0 <= maxRowStart; r0 += 1) {
    for (let c0 = 0; c0 <= maxColStart; c0 += 1) {
      let walkableCount = 0;
      let weightedScore = 0;

      for (let dr = 0; dr < CROP_ROWS; dr += 1) {
        for (let dc = 0; dc < CROP_COLS; dc += 1) {
          if (mask.isWalkable(c0 + dc, r0 + dr)) {
            walkableCount += 1;
            // Dar ligero peso extra a las filas medias/bajas donde pasean los Pokémon
            const rowWeight = dr >= 1 && dr <= 4 ? 1.15 : 0.9;
            weightedScore += rowWeight;
          }
        }
      }

      // Desempate determinista favoreciendo ventanas centradas
      const centerPenalty =
        Math.abs(c0 - maxColStart / 2) * 0.04 + Math.abs(r0 - maxRowStart / 2) * 0.06;
      const totalScore = weightedScore - centerPenalty;

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestCol = c0;
        bestRow = r0;
        bestWalkable = walkableCount;
      }
    }
  }

  const rect: BackdropCropRect = {
    sx: bestCol * SOURCE_TILE_PX,
    sy: bestRow * SOURCE_TILE_PX,
    sw: BREEDING_CANVAS_WIDTH,
    sh: BREEDING_CANVAS_HEIGHT,
    walkableCount: bestWalkable,
  };
  cropCache.set(habitatId, rect);
  return rect;
}

/** Dibuja un rectángulo alineado a la rejilla pixel-art de 2×2 px */
function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Dibuja una elipse pixelada por filas de 2 px (estética 16-bit/DS sin antialiasing) */
function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy += 2) {
    const ratio = (dy + 1) / ry;
    if (Math.abs(ratio) > 1) continue;
    const halfW = Math.floor((rx * Math.sqrt(1 - ratio * ratio)) / 2) * 2;
    if (halfW <= 0) continue;
    ctx.fillRect(Math.round(cx - halfW), Math.round(cy + dy), halfW * 2, 2);
  }
}

function drawNest(
  ctx: CanvasRenderingContext2D,
  theme: BreedingBiomeTheme,
) {
  const cx = 62;
  const cy = 96;

  // Sombra suave bajo el nido
  drawPixelEllipse(ctx, cx, cy + 4, 40, 22, 'rgba(0,0,0,0.28)');

  switch (theme.nestStyle) {
    case 'leaves': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy - 1, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 22, 12, theme.nestInner);
      // Hojas y brotes en el borde
      const leafOffsets = [
        [-32, -8],
        [28, -10],
        [-28, 10],
        [26, 10],
        [0, -20],
        [-14, 16],
        [14, -16],
      ];
      for (const [ox, oy] of leafOffsets) {
        pxRect(ctx, cx + ox, cy + oy, 6, 4, theme.nestOuter);
        pxRect(ctx, cx + ox + 2, cy + oy, 4, 2, theme.nestInner);
      }
      // Florecitas discretas
      pxRect(ctx, cx - 26, cy - 4, 4, 4, theme.nestDetail);
      pxRect(ctx, cx + 24, cy + 4, 4, 4, theme.nestDetail);
      pxRect(ctx, cx + 6, cy - 16, 4, 4, theme.nestDetail);
      break;
    }
    case 'lava_stone': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy - 1, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 22, 12, theme.nestInner);
      // Vetas cálidas de brasa alrededor
      const embers = [
        [-28, -4],
        [24, -6],
        [-18, 12],
        [18, 10],
        [0, -16],
      ];
      for (const [ox, oy] of embers) {
        pxRect(ctx, cx + ox, cy + oy, 6, 2, theme.nestDetail);
        pxRect(ctx, cx + ox + 2, cy + oy - 2, 2, 2, '#fef08a');
      }
      break;
    }
    case 'lily_pond': {
      // Charca ovalada con guijarros y nenúfar
      drawPixelEllipse(ctx, cx, cy, 40, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy, 34, 18, theme.nestMid);
      // Nenúfar central donde descansan
      drawPixelEllipse(ctx, cx, cy + 1, 24, 13, '#2d7a56');
      drawPixelEllipse(ctx, cx, cy, 20, 11, theme.nestInner);
      // Muesca del nenúfar
      pxRect(ctx, cx + 12, cy - 2, 10, 4, theme.nestMid);
      // Brillos de agua y flor de loto
      pxRect(ctx, cx - 28, cy - 8, 8, 2, '#bae6fd');
      pxRect(ctx, cx + 16, cy + 10, 8, 2, '#bae6fd');
      pxRect(ctx, cx - 18, cy - 12, 6, 6, theme.nestDetail);
      pxRect(ctx, cx - 16, cy - 10, 2, 2, '#fef08a');
      break;
    }
    case 'ice_crystal': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 24, 13, theme.nestInner);
      // Cristales de hielo en los bordes
      const shards = [
        [-32, -12, 6, 10],
        [26, -12, 6, 10],
        [-28, 8, 6, 8],
        [24, 8, 6, 8],
      ];
      for (const [ox, oy, w, h] of shards) {
        pxRect(ctx, cx + ox, cy + oy, w, h, theme.nestOuter);
        pxRect(ctx, cx + ox + 2, cy + oy, w - 4, h - 2, theme.nestDetail);
      }
      break;
    }
    case 'rune_circle': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 24, 13, theme.nestInner);
      // 4 runas luminosas cardinales
      pxRect(ctx, cx - 2, cy - 18, 4, 4, theme.nestDetail);
      pxRect(ctx, cx - 2, cy + 14, 4, 4, theme.nestDetail);
      pxRect(ctx, cx - 32, cy - 2, 4, 4, theme.nestDetail);
      pxRect(ctx, cx + 28, cy - 2, 4, 4, theme.nestDetail);
      // Borde interior rúnico
      pxRect(ctx, cx - 14, cy - 10, 4, 2, theme.nestDetail);
      pxRect(ctx, cx + 10, cy - 10, 4, 2, theme.nestDetail);
      pxRect(ctx, cx - 14, cy + 8, 4, 2, theme.nestDetail);
      pxRect(ctx, cx + 10, cy + 8, 4, 2, theme.nestDetail);
      break;
    }
    case 'metal_pad': {
      // Plataforma octogonal metálica con remaches
      pxRect(ctx, cx - 32, cy - 18, 64, 36, theme.nestOuter);
      pxRect(ctx, cx - 36, cy - 12, 72, 24, theme.nestOuter);
      pxRect(ctx, cx - 30, cy - 16, 60, 32, theme.nestMid);
      pxRect(ctx, cx - 34, cy - 10, 68, 20, theme.nestMid);
      pxRect(ctx, cx - 24, cy - 10, 48, 20, theme.nestInner);
      // Remaches y luces de estado
      const rivets = [
        [-28, -14],
        [24, -14],
        [-28, 10],
        [24, 10],
      ];
      for (const [ox, oy] of rivets) {
        pxRect(ctx, cx + ox, cy + oy, 4, 4, theme.nestDetail);
      }
      break;
    }
    case 'blossom': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 24, 13, theme.nestInner);
      const petals = [
        [-30, -6],
        [26, -8],
        [-22, 12],
        [20, 12],
        [0, -18],
      ];
      for (const [ox, oy] of petals) {
        pxRect(ctx, cx + ox, cy + oy, 6, 4, '#fbcfe8');
        pxRect(ctx, cx + ox + 2, cy + oy, 2, 2, theme.nestDetail);
      }
      break;
    }
    case 'cloud_cushion': {
      // Nube/plumas mullidas
      drawPixelEllipse(ctx, cx - 18, cy + 2, 20, 14, theme.nestOuter);
      drawPixelEllipse(ctx, cx + 18, cy + 2, 20, 14, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy - 4, 28, 18, theme.nestOuter);
      drawPixelEllipse(ctx, cx - 16, cy + 1, 18, 12, theme.nestMid);
      drawPixelEllipse(ctx, cx + 16, cy + 1, 18, 12, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy - 4, 24, 15, theme.nestInner);
      pxRect(ctx, cx - 10, cy - 10, 12, 4, theme.nestDetail);
      break;
    }
    case 'sand_ring': {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 24, 13, theme.nestInner);
      // Guijarros pulidos en el contorno
      const pebbles = [
        [-32, -2],
        [28, -4],
        [-22, 14],
        [18, 14],
        [-14, -18],
        [12, -16],
      ];
      for (const [ox, oy] of pebbles) {
        pxRect(ctx, cx + ox, cy + oy, 6, 4, theme.nestOuter);
        pxRect(ctx, cx + ox, cy + oy, 4, 2, theme.nestDetail);
      }
      break;
    }
    case 'straw':
    default: {
      drawPixelEllipse(ctx, cx, cy, 38, 22, theme.nestOuter);
      drawPixelEllipse(ctx, cx, cy - 1, 32, 18, theme.nestMid);
      drawPixelEllipse(ctx, cx, cy, 22, 12, theme.nestInner);
      // Mechones de paja trenzada
      const wisps = [
        [-34, -4],
        [30, -6],
        [-26, 12],
        [24, 10],
        [-8, -18],
        [10, 16],
      ];
      for (const [ox, oy] of wisps) {
        pxRect(ctx, cx + ox, cy + oy, 6, 2, theme.nestDetail);
      }
      break;
    }
  }
}

function drawDividerFence(ctx: CanvasRenderingContext2D, theme: BreedingBiomeTheme) {
  const x = BREEDING_FENCE_X;

  // Sombra proyectada a la derecha para profundidad 2.5D
  pxRect(ctx, x + 4, 10, 4, BREEDING_CANVAS_HEIGHT - 20, 'rgba(0,0,0,0.28)');

  switch (theme.fenceStyle) {
    case 'hedge': {
      pxRect(ctx, x - 5, 8, 10, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      pxRect(ctx, x - 3, 8, 6, BREEDING_CANVAS_HEIGHT - 16, theme.fenceMid);
      for (let py = 12; py < BREEDING_CANVAS_HEIGHT - 14; py += 14) {
        pxRect(ctx, x - 4, py, 6, 8, theme.fenceLight);
        pxRect(ctx, x - 2, py + 2, 2, 2, theme.fenceAccent);
      }
      break;
    }
    case 'stone': {
      pxRect(ctx, x - 4, 8, 8, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      for (let py = 10; py < BREEDING_CANVAS_HEIGHT - 12; py += 16) {
        pxRect(ctx, x - 4, py, 8, 14, theme.fenceMid);
        pxRect(ctx, x - 3, py, 6, 4, theme.fenceLight);
        pxRect(ctx, x - 4, py + 12, 8, 2, theme.fenceDark);
      }
      pxRect(ctx, x - 2, 74, 4, 6, theme.fenceAccent);
      break;
    }
    case 'crystal': {
      pxRect(ctx, x - 3, 8, 6, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      for (let py = 12; py < BREEDING_CANVAS_HEIGHT - 14; py += 18) {
        pxRect(ctx, x - 4, py + 2, 8, 12, theme.fenceMid);
        pxRect(ctx, x - 2, py, 4, 14, theme.fenceLight);
        pxRect(ctx, x - 1, py + 2, 2, 4, theme.fenceAccent);
      }
      break;
    }
    case 'metal': {
      pxRect(ctx, x - 2, 8, 4, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      pxRect(ctx, x - 1, 8, 2, BREEDING_CANVAS_HEIGHT - 16, theme.fenceLight);
      for (let py = 16; py < BREEDING_CANVAS_HEIGHT - 12; py += 26) {
        pxRect(ctx, x - 4, py, 8, 10, theme.fenceDark);
        pxRect(ctx, x - 3, py + 1, 6, 6, theme.fenceMid);
        pxRect(ctx, x - 1, py + 2, 2, 2, theme.fenceAccent);
      }
      break;
    }
    case 'rune': {
      pxRect(ctx, x - 2, 8, 4, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      pxRect(ctx, x - 1, 8, 2, BREEDING_CANVAS_HEIGHT - 16, theme.fenceAccent);
      for (let py = 16; py < BREEDING_CANVAS_HEIGHT - 16; py += 30) {
        pxRect(ctx, x - 5, py, 10, 14, theme.fenceDark);
        pxRect(ctx, x - 4, py + 1, 8, 10, theme.fenceMid);
        pxRect(ctx, x - 3, py + 1, 6, 3, theme.fenceLight);
        pxRect(ctx, x - 2, py + 5, 4, 4, theme.fenceAccent);
      }
      break;
    }
    case 'wood':
    default: {
      pxRect(ctx, x - 3, 8, 6, BREEDING_CANVAS_HEIGHT - 16, theme.fenceDark);
      pxRect(ctx, x - 2, 8, 3, BREEDING_CANVAS_HEIGHT - 16, theme.fenceMid);
      for (let py = 16; py < BREEDING_CANVAS_HEIGHT - 12; py += 24) {
        pxRect(ctx, x - 4, py, 8, 10, theme.fenceDark);
        pxRect(ctx, x - 4, py, 8, 8, theme.fenceLight);
        pxRect(ctx, x - 3, py, 6, 2, theme.fenceAccent);
      }
      break;
    }
  }
}

function drawQueueProps(ctx: CanvasRenderingContext2D, theme: BreedingBiomeTheme) {
  // Colocados en la franja superior segura (y = 14..32), por encima de minY = 46 de los Pokémon
  const leftX = BREEDING_FENCE_X + 20;
  const rightX = BREEDING_CANVAS_WIDTH - 48;
  const topY = 16;

  // Prop izquierdo: comedero / cuenco de crianza
  pxRect(ctx, leftX - 2, topY + 12, 24, 4, 'rgba(0,0,0,0.28)');
  switch (theme.propStyle) {
    case 'metal_tray': {
      pxRect(ctx, leftX, topY + 2, 20, 12, '#1e293b');
      pxRect(ctx, leftX + 2, topY + 4, 16, 8, theme.propPrimary);
      pxRect(ctx, leftX + 4, topY + 5, 4, 4, theme.propSecondary);
      pxRect(ctx, leftX + 10, topY + 5, 4, 4, theme.propAccent);
      break;
    }
    case 'crystals': {
      pxRect(ctx, leftX + 2, topY + 6, 16, 8, theme.propPrimary);
      pxRect(ctx, leftX + 4, topY + 2, 4, 8, theme.propSecondary);
      pxRect(ctx, leftX + 10, topY, 4, 10, theme.propAccent);
      pxRect(ctx, leftX + 14, topY + 4, 4, 6, theme.propSecondary);
      break;
    }
    case 'lantern': {
      pxRect(ctx, leftX + 4, topY, 12, 14, theme.propPrimary);
      pxRect(ctx, leftX + 6, topY + 3, 8, 8, theme.propSecondary);
      pxRect(ctx, leftX + 8, topY + 5, 4, 4, theme.propAccent);
      break;
    }
    case 'water_bowl':
    case 'berries':
    default: {
      // Cuenco de madera/piedra con bayas pixel-art
      pxRect(ctx, leftX, topY + 4, 20, 10, '#2e1d12');
      pxRect(ctx, leftX + 2, topY + 6, 16, 6, theme.propPrimary);
      pxRect(ctx, leftX + 4, topY + 3, 4, 4, theme.propSecondary);
      pxRect(ctx, leftX + 9, topY + 2, 4, 4, theme.propAccent);
      pxRect(ctx, leftX + 13, topY + 4, 4, 4, '#facc15');
      break;
    }
  }

  // Prop derecho: bebedero / fuente pequeña de crianza
  pxRect(ctx, rightX - 2, topY + 12, 28, 4, 'rgba(0,0,0,0.28)');
  pxRect(ctx, rightX, topY + 2, 24, 12, theme.frameDark);
  pxRect(ctx, rightX + 2, topY + 4, 20, 8, theme.frameMid);
  pxRect(ctx, rightX + 4, topY + 5, 16, 6, '#0284c7');
  pxRect(ctx, rightX + 6, topY + 6, 8, 2, '#7dd3fc');
  pxRect(ctx, rightX + 16, topY + 8, 2, 2, '#e0f2fe');
}

function drawPerimeterFrame(ctx: CanvasRenderingContext2D, theme: BreedingBiomeTheme) {
  const w = BREEDING_CANVAS_WIDTH;
  const h = BREEDING_CANVAS_HEIGHT;

  // Bisel exterior oscuro (4 px)
  pxRect(ctx, 0, 0, w, 4, theme.frameDark);
  pxRect(ctx, 0, h - 4, w, 4, theme.frameDark);
  pxRect(ctx, 0, 0, 4, h, theme.frameDark);
  pxRect(ctx, w - 4, 0, 4, h, theme.frameDark);

  // Cuerpo del marco (4 px)
  pxRect(ctx, 4, 4, w - 8, 4, theme.frameMid);
  pxRect(ctx, 4, h - 8, w - 8, 4, theme.frameMid);
  pxRect(ctx, 4, 4, 4, h - 8, theme.frameMid);
  pxRect(ctx, w - 8, 4, 4, h - 8, theme.frameMid);

  // Filo interior iluminado (2 px)
  pxRect(ctx, 8, 8, w - 16, 2, theme.frameLight);
  pxRect(ctx, 8, h - 10, w - 16, 2, theme.frameDark);
  pxRect(ctx, 8, 8, 2, h - 16, theme.frameLight);
  pxRect(ctx, w - 10, 8, 2, h - 16, theme.frameDark);

  // Esquineros reforzados 10×10
  const corners = [
    [2, 2],
    [w - 12, 2],
    [2, h - 12],
    [w - 12, h - 12],
  ];
  for (const [cx, cy] of corners) {
    pxRect(ctx, cx, cy, 10, 10, theme.frameDark);
    pxRect(ctx, cx + 2, cy + 2, 6, 6, theme.frameLight);
    pxRect(ctx, cx + 4, cy + 4, 2, 2, theme.frameMid);
  }
}

/**
 * Pre-renderiza la escena estática completa (480×160) en un canvas auxiliar:
 * recorte 1:1 SoulSilver + nido temático + separador + props de cola + marco.
 * Cero textos dentro del canvas.
 */
export function renderBreedingZoneStaticBackdrop(
  ctx: CanvasRenderingContext2D,
  habitatId: HabitatId,
  backdropImg: HTMLImageElement | null,
  isDedicatedArt = false,
): void {
  const theme = BREEDING_BIOME_THEMES[habitatId];
  ctx.imageSmoothingEnabled = false;

  // Arte dedicado SoulSilver (480×160): render puro sin overlays procedurales
  if (
    isDedicatedArt &&
    backdropImg &&
    backdropImg.naturalWidth > 0 &&
    backdropImg.naturalHeight > 0
  ) {
    ctx.drawImage(backdropImg, 0, 0, BREEDING_CANVAS_WIDTH, BREEDING_CANVAS_HEIGHT);
    return;
  }

  // 1. Terreno base: recorte nativo 1:1 del mapa SoulSilver o patrón de respaldo
  if (
    backdropImg &&
    backdropImg.naturalWidth >= BREEDING_CANVAS_WIDTH &&
    backdropImg.naturalHeight >= BREEDING_CANVAS_HEIGHT
  ) {
    const crop = getOptimalBackdropCrop(habitatId);
    const sx = Math.min(crop.sx, backdropImg.naturalWidth - BREEDING_CANVAS_WIDTH);
    const sy = Math.min(crop.sy, backdropImg.naturalHeight - BREEDING_CANVAS_HEIGHT);
    ctx.drawImage(
      backdropImg,
      sx,
      sy,
      BREEDING_CANVAS_WIDTH,
      BREEDING_CANVAS_HEIGHT,
      0,
      0,
      BREEDING_CANVAS_WIDTH,
      BREEDING_CANVAS_HEIGHT,
    );
  } else {
    pxRect(ctx, 0, 0, BREEDING_CANVAS_WIDTH, BREEDING_CANVAS_HEIGHT, theme.groundBase);
    for (let y = 16; y < BREEDING_CANVAS_HEIGHT - 12; y += 16) {
      for (let x = 16; x < BREEDING_CANVAS_WIDTH - 12; x += 32) {
        const offset = (y / 16) % 2 === 0 ? 0 : 16;
        pxRect(ctx, x + offset, y, 14, 14, theme.groundAlt);
      }
    }
  }

  // 2. Sutil diferenciación ambiental en el cuarto izquierdo (sin oscurecer el mapa)
  ctx.fillStyle = 'rgba(255, 248, 220, 0.07)';
  ctx.fillRect(8, 8, BREEDING_FENCE_X - 10, BREEDING_CANVAS_HEIGHT - 16);

  // Sombra interior perimetral muy suave para dar sensación de recinto
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(8, 10, BREEDING_CANVAS_WIDTH - 16, 4);
  ctx.fillRect(8, BREEDING_CANVAS_HEIGHT - 14, BREEDING_CANVAS_WIDTH - 16, 4);

  // 3. Nido/lecho temático en el cuarto izquierdo (pareja)
  drawNest(ctx, theme);

  // 4. Props discretos en la zona de cola (franja superior segura)
  drawQueueProps(ctx, theme);

  // 5. Separador vertical temático en x = 120
  drawDividerFence(ctx, theme);

  // 6. Marco perimetral pixel-art temático
  drawPerimeterFrame(ctx, theme);
}
