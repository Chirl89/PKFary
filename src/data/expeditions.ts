import {
  EXPEDITION_ENCOUNTERS_PER_RUN,
  EXPEDITION_SAFARI_BALLS,
} from '../engine/constants';
import type { PokemonType } from '../types';
import { REGION_MAP, type RegionId } from './regions';
import { getSpeciesById } from './speciesCatalog';

export interface ExpeditionRarityWeights {
  common: number;
  uncommon: number;
  rare: number;
  special: number;
}

export type ExpeditionZoneIconId =
  | 'forest'
  | 'meadow'
  | 'cave'
  | 'mountain'
  | 'volcano'
  | 'water'
  | 'ice'
  | 'desert'
  | 'ruins'
  | 'tower'
  | 'power'
  | 'flower'
  | 'dragon'
  | 'mystic';

export interface ExpeditionZone {
  id: string;
  regionId: RegionId;
  name: string;
  zoneLabel: string;
  icon: ExpeditionZoneIconId;
  accentColor: string;
  description: string;
  entryCost: number;
  safariBalls: number;
  encountersPerRun: number;
  levelRange: readonly [number, number];
  speciesIds: readonly number[];
  types: readonly PokemonType[];
  shinyRateMultiplier: number;
  rarityWeights: ExpeditionRarityWeights;
}

interface RawZoneDef {
  id: string;
  regionId: RegionId;
  zoneLabel: string;
  icon: ExpeditionZoneIconId;
  accentColor: string;
  description: string;
  costMultiplier: number;
  safariBalls?: number;
  encountersPerRun?: number;
  rarityWeights?: ExpeditionRarityWeights;
  speciesIds: readonly number[];
}

const DEFAULT_WEIGHTS: ExpeditionRarityWeights = {
  common: 48,
  uncommon: 28,
  rare: 15,
  special: 9,
};

const STARTER_WEIGHTS: ExpeditionRarityWeights = {
  common: 54,
  uncommon: 28,
  rare: 12,
  special: 6,
};

const ENDGAME_WEIGHTS: ExpeditionRarityWeights = {
  common: 38,
  uncommon: 30,
  rare: 20,
  special: 12,
};

/**
 * 72 zonas icónicas (8 por región × 9 regiones) con nomenclatura oficial WikiDex,
 * fauna salvaje fiel con solapes naturales y ubicación temática para iniciales,
 * fósiles, regalos, formas regionales, Ultraentes, Paradoja y Legendarios/Singulares.
 */
const RAW_ZONES: readonly RawZoneDef[] = [
  // =========================================================================
  // 1. KANTO (Gen I · #1–#151)
  // =========================================================================
  {
    id: 'kanto-bosque-verde',
    regionId: 'kanto',
    zoneLabel: 'Bosque Verde',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Frondoso bosque inicial de Kanto, repleto de insectos y pequeños Pokémon salvajes.',
    costMultiplier: 1.0,
    rarityWeights: STARTER_WEIGHTS,
    speciesIds: [10, 13, 16, 19, 21, 25, 43, 69, 46, 48, 23, 1],
  },
  {
    id: 'kanto-mt-moon',
    regionId: 'kanto',
    zoneLabel: 'Mt. Moon y Túnel Roca',
    icon: 'cave',
    accentColor: '#a8a29e',
    description:
      'Grutas lunares y galerías subterráneas llenas de recovecos por explorar.',
    costMultiplier: 1.12,
    speciesIds: [41, 74, 27, 35, 39, 46, 95, 66, 50, 56, 138, 140, 142],
  },
  {
    id: 'kanto-central-energia',
    regionId: 'kanto',
    zoneLabel: 'Central de Energía',
    icon: 'power',
    accentColor: '#eab308',
    description:
      'Instalación industrial abandonada que aún conserva una intensa actividad.',
    costMultiplier: 1.25,
    speciesIds: [25, 81, 100, 125, 88, 109, 137, 145],
  },
  {
    id: 'kanto-torre-pokemon',
    regionId: 'kanto',
    zoneLabel: 'Torre Pokémon y Mansión',
    icon: 'tower',
    accentColor: '#a855f7',
    description:
      'De Pueblo Lavanda a la Mansión de Isla Canela: pasillos silenciosos y estancias en ruinas.',
    costMultiplier: 1.25,
    speciesIds: [92, 104, 63, 96, 52, 37, 58, 77, 88, 109, 122, 151],
  },
  {
    id: 'kanto-islas-espuma',
    regionId: 'kanto',
    zoneLabel: 'Islas Espuma y Costa',
    icon: 'water',
    accentColor: '#38bdf8',
    description:
      'Cavernas costeras y corrientes marinas en los confines meridionales de Kanto.',
    costMultiplier: 1.25,
    speciesIds: [129, 60, 118, 72, 98, 116, 90, 120, 86, 54, 79, 124, 131, 7, 144],
  },
  {
    id: 'kanto-zona-safari',
    regionId: 'kanto',
    zoneLabel: 'Zona Safari de Kanto',
    icon: 'meadow',
    accentColor: '#84cc16',
    description:
      'Reserva clásica de Ciudad Fucsia con praderas, lagunas y fauna variada.',
    costMultiplier: 1.38,
    speciesIds: [29, 32, 102, 111, 114, 108, 83, 84, 123, 127, 128, 115, 113, 133, 147],
  },
  {
    id: 'kanto-calle-victoria',
    regionId: 'kanto',
    zoneLabel: 'Calle Victoria',
    icon: 'mountain',
    accentColor: '#f97316',
    description:
      'Paso montañoso hacia la Meseta Añil, territorio de grandes desafíos.',
    costMultiplier: 1.5,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [66, 74, 95, 41, 56, 106, 107, 126, 143, 4, 146],
  },
  {
    id: 'kanto-cueva-celeste',
    regionId: 'kanto',
    zoneLabel: 'Cueva Celeste',
    icon: 'mystic',
    accentColor: '#c084fc',
    description:
      'Laberinto profundo reservado a los exploradores más experimentados de Kanto.',
    costMultiplier: 1.62,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [113, 108, 111, 79, 63, 54, 143, 150],
  },

  // =========================================================================
  // 2. JOHTO (Gen II · #152–#251)
  // =========================================================================
  {
    id: 'johto-bosque-encinar',
    regionId: 'johto',
    zoneLabel: 'Bosque Encinar',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Antiguo santuario forestal envuelto en tranquilidad en el corazón de Johto.',
    costMultiplier: 1.0,
    speciesIds: [161, 163, 165, 167, 187, 191, 204, 214, 190, 172, 152, 251],
  },
  {
    id: 'johto-parque-nacional',
    regionId: 'johto',
    zoneLabel: 'Parque Nacional y Praderas',
    icon: 'meadow',
    accentColor: '#84cc16',
    description:
      'Praderas abiertas entre Ciudad Trigal y la Granja Mu-Mu de ambiente sereno.',
    costMultiplier: 1.07,
    speciesIds: [179, 193, 209, 203, 234, 241, 173, 174, 175, 185, 239],
  },
  {
    id: 'johto-ruinas-alfa',
    regionId: 'johto',
    zoneLabel: 'Ruinas Alfa y Cueva Unión',
    icon: 'ruins',
    accentColor: '#a8a29e',
    description:
      'Templos milenarios y cavernas conectadas repletas de inscripciones antiguas.',
    costMultiplier: 1.14,
    speciesIds: [201, 177, 235, 194, 206, 202, 213],
  },
  {
    id: 'johto-torre-quemada',
    regionId: 'johto',
    zoneLabel: 'Torre Quemada',
    icon: 'volcano',
    accentColor: '#f97316',
    description:
      'Ruinas calcinadas de Ciudad Iris cargadas de historia y leyendas.',
    costMultiplier: 1.21,
    speciesIds: [218, 228, 198, 200, 240, 155, 243, 244, 245],
  },
  {
    id: 'johto-islas-remolino',
    regionId: 'johto',
    zoneLabel: 'Islas Remolino y Costa',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Archipiélago azotado por fuertes corrientes marinas en la costa de Johto.',
    costMultiplier: 1.28,
    speciesIds: [170, 183, 194, 211, 222, 223, 226, 158, 249],
  },
  {
    id: 'johto-ruta-helada',
    regionId: 'johto',
    zoneLabel: 'Ruta Helada',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Pasadizo glaciar entre montañas camino a Ciudad Endrino.',
    costMultiplier: 1.28,
    speciesIds: [220, 225, 215, 238, 202, 206],
  },
  {
    id: 'johto-torre-campana',
    regionId: 'johto',
    zoneLabel: 'Torre Campana y Monte Mortero',
    icon: 'tower',
    accentColor: '#f59e0b',
    description:
      'Cumbres sagradas y grutas de montaña que dominan el horizonte de Johto.',
    costMultiplier: 1.36,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [236, 183, 207, 227, 231, 216, 198, 250],
  },
  {
    id: 'johto-monte-plateado',
    regionId: 'johto',
    zoneLabel: 'Monte Plateado',
    icon: 'mountain',
    accentColor: '#94a3b8',
    description:
      'Cumbre escarpada reservada a campeones en la frontera de la región.',
    costMultiplier: 1.43,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [246, 215, 200, 216, 231, 207, 227, 228],
  },

  // =========================================================================
  // 3. HOENN (Gen III · #252–#386)
  // =========================================================================
  {
    id: 'hoenn-bosque-petalia',
    regionId: 'hoenn',
    zoneLabel: 'Bosque Petalia y Rutas Verdes',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Senderos frondosos y claros soleados en el oeste de Hoenn.',
    costMultiplier: 1.0,
    speciesIds: [261, 263, 265, 270, 273, 276, 280, 283, 285, 287, 290, 252],
  },
  {
    id: 'hoenn-cueva-granito',
    regionId: 'hoenn',
    zoneLabel: 'Cueva Granito y Túnel Fervergal',
    icon: 'cave',
    accentColor: '#a8a29e',
    description:
      'Cuevas minerales de Azuliza y pasos subterráneos cercanos a Malvalona.',
    costMultiplier: 1.09,
    speciesIds: [293, 296, 299, 300, 302, 303, 304, 307, 298, 309, 311, 312],
  },
  {
    id: 'hoenn-senda-ignea',
    regionId: 'hoenn',
    zoneLabel: 'Senda Ígnea y Desierto',
    icon: 'desert',
    accentColor: '#f97316',
    description:
      'Laderas escarpadas del Monte Cenizo y extensas tormentas de arena.',
    costMultiplier: 1.14,
    speciesIds: [322, 324, 325, 327, 328, 331, 343, 345, 347, 255, 377, 383],
  },
  {
    id: 'hoenn-cascada-meteoro',
    regionId: 'hoenn',
    zoneLabel: 'Cascada Meteoro y Ruta 119',
    icon: 'mystic',
    accentColor: '#6366f1',
    description:
      'Selvas lluviosas y cavernas ocultas tras grandes saltos de agua.',
    costMultiplier: 1.18,
    speciesIds: [333, 335, 336, 337, 338, 315, 313, 314, 316, 351, 352, 357, 349, 371, 385],
  },
  {
    id: 'hoenn-monte-pirico',
    regionId: 'hoenn',
    zoneLabel: 'Monte Pírico',
    icon: 'tower',
    accentColor: '#a855f7',
    description:
      'Cima envuelta en niebla sagrada donde el silencio domina los senderos.',
    costMultiplier: 1.23,
    speciesIds: [353, 355, 358, 359, 307, 360, 379],
  },
  {
    id: 'hoenn-mar-hoenn',
    regionId: 'hoenn',
    zoneLabel: 'Mar de Hoenn y Fosa Abisal',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Extensas rutas marítimas y fosas profundas al este de Hoenn.',
    costMultiplier: 1.23,
    speciesIds: [278, 318, 320, 339, 341, 366, 369, 370, 258, 382],
  },
  {
    id: 'hoenn-cueva-cardumen',
    regionId: 'hoenn',
    zoneLabel: 'Cueva Cardumen y Algaria',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Cavernas de marea cambiante y cielos abiertos junto a Algaria.',
    costMultiplier: 1.32,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [361, 363, 374, 359, 378, 380, 381],
  },
  {
    id: 'hoenn-pilar-celeste',
    regionId: 'hoenn',
    zoneLabel: 'Pilar Celeste',
    icon: 'dragon',
    accentColor: '#10b981',
    description:
      'Torre ancestral que se alza sobre el mar hasta tocar las nubes.',
    costMultiplier: 1.41,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [333, 371, 302, 303, 343, 384, 386],
  },

  // =========================================================================
  // 4. SINNOH (Gen IV · #387–#493)
  // =========================================================================
  {
    id: 'sinnoh-bosque-vetusto',
    regionId: 'sinnoh',
    zoneLabel: 'Bosque Vetusto y Aromaflor',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Bosques densos y campos florales en la zona occidental de Sinnoh.',
    costMultiplier: 1.0,
    speciesIds: [396, 399, 401, 403, 406, 412, 415, 417, 420, 427, 387, 492],
  },
  {
    id: 'sinnoh-vieja-mansion',
    regionId: 'sinnoh',
    zoneLabel: 'Vieja Mansión y Valle Eólico',
    icon: 'tower',
    accentColor: '#8b5cf6',
    description:
      'Colinas azotadas por el viento y una vieja mansión abandonada.',
    costMultiplier: 1.06,
    speciesIds: [425, 431, 434, 479, 442, 439, 440, 491],
  },
  {
    id: 'sinnoh-gran-pantano',
    regionId: 'sinnoh',
    zoneLabel: 'Gran Pantano y Lago Valor',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Humedales de Ciudad Pradera y aguas tranquilas de uno de los grandes lagos.',
    costMultiplier: 1.12,
    speciesIds: [418, 422, 451, 453, 455, 456, 458, 441, 393, 482, 489, 490],
  },
  {
    id: 'sinnoh-cueva-extravio',
    regionId: 'sinnoh',
    zoneLabel: 'Cueva Extravío y Mina Pirita',
    icon: 'cave',
    accentColor: '#d97706',
    description:
      'Galerías subterráneas y antiguas excavaciones mineras de Sinnoh.',
    costMultiplier: 1.19,
    speciesIds: [408, 410, 436, 438, 443, 449, 433, 446],
  },
  {
    id: 'sinnoh-isla-hierro',
    regionId: 'sinnoh',
    zoneLabel: 'Isla Hierro y Monte Dura',
    icon: 'volcano',
    accentColor: '#ef4444',
    description:
      'Islas minerales y terrenos abruptos en el extremo norte de la región.',
    costMultiplier: 1.25,
    speciesIds: [447, 390, 449, 436, 485, 488],
  },
  {
    id: 'sinnoh-templo-puntaneva',
    regionId: 'sinnoh',
    zoneLabel: 'Templo Puntaneva',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Páramos nevados y un templo ancestral al norte de Sinnoh.',
    costMultiplier: 1.28,
    speciesIds: [459, 433, 427, 480, 486],
  },
  {
    id: 'sinnoh-mundo-distorsion',
    regionId: 'sinnoh',
    zoneLabel: 'Cueva Retorno y Mundo Distorsión',
    icon: 'mystic',
    accentColor: '#7c3aed',
    description:
      'Caverna misteriosa que conecta con un plano fuera de la realidad.',
    costMultiplier: 1.34,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [442, 436, 433, 425, 481, 487],
  },
  {
    id: 'sinnoh-columna-lanza',
    regionId: 'sinnoh',
    zoneLabel: 'Columna Lanza y Sala del Origen',
    icon: 'ruins',
    accentColor: '#eab308',
    description:
      'Cúspide ancestral del Monte Corona envuelta en una energía sobrecogedora.',
    costMultiplier: 1.44,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [459, 436, 443, 447, 483, 484, 493],
  },

  // =========================================================================
  // 5. TESELIA (Gen V · #544–#699)
  // =========================================================================
  {
    id: 'teselia-bosque-azulejo',
    regionId: 'teselia',
    zoneLabel: 'Bosque Azulejo y Solar Sueños',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Arboleda extensa y ruinas tranquilas junto a Ciudad Esmalte.',
    costMultiplier: 1.0,
    speciesIds: [545, 554, 556, 559, 561, 563, 565, 567, 569, 590, 593, 596, 598, 581, 690],
  },
  {
    id: 'teselia-zona-desierto',
    regionId: 'teselia',
    zoneLabel: 'Zona Desierto y Castillo Ancestral',
    icon: 'desert',
    accentColor: '#f59e0b',
    description:
      'Dunas interminables y ruinas antiguas semienterradas por la arena.',
    costMultiplier: 1.07,
    speciesIds: [548, 601, 604, 606, 607, 609, 611, 612, 614, 616, 686, 544],
  },
  {
    id: 'teselia-cueva-electrorroca',
    regionId: 'teselia',
    zoneLabel: 'Cueva Electrorroca',
    icon: 'power',
    accentColor: '#eab308',
    description:
      'Caverna subterránea llena de rocas suspendidas y campos magnéticos.',
    costMultiplier: 1.11,
    speciesIds: [572, 574, 577, 579, 645, 647, 649, 652, 637, 692, 699],
  },
  {
    id: 'teselia-torre-cielos',
    regionId: 'teselia',
    zoneLabel: 'Torre de los Cielos y Ruta 5',
    icon: 'tower',
    accentColor: '#a855f7',
    description:
      'Rutas cercanas a Ciudad Mayólica y una torre silenciosa mirando al cielo.',
    costMultiplier: 1.16,
    speciesIds: [618, 622, 624, 627, 657, 655, 620, 635, 640, 698],
  },
  {
    id: 'teselia-bahia-arenisca',
    regionId: 'teselia',
    zoneLabel: 'Bahía Arenisca y Pantano Teja',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Aguas costeras del este y marismas extensas en el corazón de Teselia.',
    costMultiplier: 1.2,
    speciesIds: [551, 585, 600, 630, 642, 644, 668, 638, 666, 697],
  },
  {
    id: 'teselia-monte-tuerca',
    regionId: 'teselia',
    zoneLabel: 'Monte Tuerca y Cueva Loza',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Montaña escarpada y túneles mineros recorridos por vientos fríos.',
    costMultiplier: 1.24,
    speciesIds: [582, 588, 589, 632, 663, 665, 660, 681, 682, 688, 691],
  },
  {
    id: 'teselia-torre-duodraco',
    regionId: 'teselia',
    zoneLabel: 'Torre Duodraco y Boquete Gigante',
    icon: 'dragon',
    accentColor: '#6366f1',
    description:
      'Antigua torre monumental y un enorme cráter natural al norte de Teselia.',
    costMultiplier: 1.31,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [669, 671, 672, 674, 676, 677, 679, 683, 696, 695],
  },
  {
    id: 'teselia-palacio-n',
    regionId: 'teselia',
    zoneLabel: 'Palacio de N y Calle Victoria',
    icon: 'ruins',
    accentColor: '#f43f5e',
    description:
      'Fortaleza final al término de la Calle Victoria de Teselia.',
    costMultiplier: 1.4,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [683, 660, 674, 681, 682, 677, 679, 689, 693, 694],
  },

  // =========================================================================
  // 6. KALOS (Gen VI · #700–#771)
  // =========================================================================
  {
    id: 'kalos-bosque-novarte',
    regionId: 'kalos',
    zoneLabel: 'Bosque de Novarte y Ruta 4',
    icon: 'flower',
    accentColor: '#22c55e',
    description:
      'Paseos arbolados y jardines florales en el sur de Kalos.',
    costMultiplier: 1.0,
    speciesIds: [700, 709, 711, 714, 719, 722, 717, 724],
  },
  {
    id: 'kalos-palacio-cenit',
    regionId: 'kalos',
    zoneLabel: 'Palacio Cénit y Ruta 6',
    icon: 'ruins',
    accentColor: '#ec4899',
    description:
      'Jardines señoriales y senderos cuidados alrededor del antiguo palacio.',
    costMultiplier: 1.07,
    speciesIds: [703, 726, 727, 729, 732, 734],
  },
  {
    id: 'kalos-gruta-brillante',
    regionId: 'kalos',
    zoneLabel: 'Gruta Brillante y Ruta 9',
    icon: 'cave',
    accentColor: '#f59e0b',
    description:
      'Sendero costero escarpado y gruta tapizada de minerales brillantes.',
    costMultiplier: 1.12,
    speciesIds: [744, 746, 748, 751, 753, 769],
  },
  {
    id: 'kalos-bahia-azul',
    regionId: 'kalos',
    zoneLabel: 'Bahía Azul y Costa de Kalos',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Aguas cristalinas y acantilados abiertos al oeste de Kalos.',
    costMultiplier: 1.15,
    speciesIds: [706, 736, 738, 740, 742, 771],
  },
  {
    id: 'kalos-cueva-reflejos',
    regionId: 'kalos',
    zoneLabel: 'Cueva Reflejos y Romantis',
    icon: 'mystic',
    accentColor: '#a855f7',
    description:
      'Gruta de paredes reflectantes y prados húmedos alrededor de Romantis.',
    costMultiplier: 1.2,
    speciesIds: [752, 753, 754, 757, 732, 734],
  },
  {
    id: 'kalos-bosque-extraviado',
    regionId: 'kalos',
    zoneLabel: 'Bosque Extraviado y Ruta 14',
    icon: 'tower',
    accentColor: '#9333ea',
    description:
      'Bosque brumoso y senderos pantanosos donde es fácil perder el rumbo.',
    costMultiplier: 1.25,
    speciesIds: [758, 760, 754, 757, 770],
  },
  {
    id: 'kalos-gruta-helada',
    regionId: 'kalos',
    zoneLabel: 'Gruta Helada y Calle Victoria',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Cavernas gélidas cerca de Ciudad Fractal y pasos de alta montaña.',
    costMultiplier: 1.3,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [762, 764, 751, 729],
  },
  {
    id: 'kalos-cueva-desenlace',
    regionId: 'kalos',
    zoneLabel: 'Cueva Desenlace y Guarida',
    icon: 'dragon',
    accentColor: '#14b8a6',
    description:
      'Profundidades ocultas donde confluye la energía natural de Kalos.',
    costMultiplier: 1.4,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [764, 753, 754, 766, 767, 768],
  },

  // =========================================================================
  // 7. ALOLA (Gen VII · #772–#859 + Formas de Alola)
  // =========================================================================
  {
    id: 'alola-melemele',
    regionId: 'alola',
    zoneLabel: 'Colina Dequilate y Melemele',
    icon: 'flower',
    accentColor: '#22c55e',
    description:
      'Senderos soleados y colinas verdes en la primera isla del archipiélago.',
    costMultiplier: 1.0,
    speciesIds: [772, 781, 784, 786, 789, 791, 792, 794, 795, 835],
  },
  {
    id: 'alola-jungla-umbria',
    regionId: 'alola',
    zoneLabel: 'Jungla Umbría y Área Volcánica',
    icon: 'volcano',
    accentColor: '#f97316',
    description:
      'Selva tropical frondosa y laderas escarpadas en la isla de Akala.',
    costMultiplier: 1.05,
    speciesIds: [775, 803, 805, 807, 809, 811, 814, 815, 816, 799, 836],
  },
  {
    id: 'alola-colina-saltagua',
    regionId: 'alola',
    zoneLabel: 'Colina Saltagua y Playas',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Arrecifes, playas de arena blanca y lagunas costeras del archipiélago.',
    costMultiplier: 1.09,
    speciesIds: [778, 796, 797, 801, 817, 819, 821, 829, 831, 838],
  },
  {
    id: 'alola-monte-hokulani',
    regionId: 'alola',
    zoneLabel: 'Monte Hokulani y Supermercado',
    icon: 'power',
    accentColor: '#eab308',
    description:
      'Cumbre observatorio de Ula-Ula y alrededores abandonados junto a la costa.',
    costMultiplier: 1.13,
    speciesIds: [824, 825, 826, 827, 828, 10007, 837, 857],
  },
  {
    id: 'alola-monte-lanakila',
    regionId: 'alola',
    zoneLabel: 'Monte Lanakila',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Pico más alto de Alola cubierto por nieve perpetua y vientos helados.',
    costMultiplier: 1.18,
    speciesIds: [10001, 10003, 790, 830, 852],
  },
  {
    id: 'alola-canon-poni',
    regionId: 'alola',
    zoneLabel: 'Cañón de Poni',
    icon: 'dragon',
    accentColor: '#d97706',
    description:
      'Desfiladero monumental de piedra tallado por antiguas corrientes.',
    costMultiplier: 1.23,
    speciesIds: [832, 799, 795, 825, 822, 823, 851],
  },
  {
    id: 'alola-altar-sol-luna',
    regionId: 'alola',
    zoneLabel: 'Altar del Sol y de la Luna',
    icon: 'ruins',
    accentColor: '#f59e0b',
    description:
      'Santuario ancestral en lo alto de la isla bajo un cielo despejado.',
    costMultiplier: 1.31,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [839, 840, 841, 842, 850, 858, 859, 824, 832],
  },
  {
    id: 'alola-ultraespacio',
    regionId: 'alola',
    zoneLabel: 'Ultraespacio',
    icon: 'mystic',
    accentColor: '#a855f7',
    description:
      'Dimensión inexplorada más allá de los portales dimensionales.',
    costMultiplier: 1.38,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [843, 844, 845, 846, 847, 848, 849, 853, 855, 856],
  },

  // =========================================================================
  // 8. GALAR Y HISUI (Gen VIII · #860–#955 + Formas de Galar/Hisui)
  // =========================================================================
  {
    id: 'galar-bosque-oniria',
    regionId: 'galar',
    zoneLabel: 'Bosque Oniria y Rutas Verdes',
    icon: 'forest',
    accentColor: '#22c55e',
    description:
      'Bosque brumoso junto a Pueblo Yarda rodeado de rutas verdes.',
    costMultiplier: 1.0,
    speciesIds: [860, 869, 871, 874, 877, 879, 881, 885, 890, 938, 939],
  },
  {
    id: 'galar-area-silvestre',
    regionId: 'galar',
    zoneLabel: 'Área Silvestre y Mina de Galar',
    icon: 'mountain',
    accentColor: '#f59e0b',
    description:
      'Inmensa planicie central y antiguas minas en el corazón de Galar.',
    costMultiplier: 1.06,
    speciesIds: [863, 887, 893, 898, 900, 928, 912, 913, 915, 917, 924],
  },
  {
    id: 'galar-bosque-lumirinto',
    regionId: 'galar',
    zoneLabel: 'Bosque Lumirinto',
    icon: 'flower',
    accentColor: '#ec4899',
    description:
      'Selva bioluminiscente iluminada por setas y flora resplandeciente.',
    costMultiplier: 1.1,
    speciesIds: [904, 906, 909, 918, 926, 927, 914, 943],
  },
  {
    id: 'galar-isla-armadura',
    regionId: 'galar',
    zoneLabel: 'Isla de la Armadura y Costa',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Costas abiertas y senderos insulares en torno al Dojo Maestro.',
    costMultiplier: 1.14,
    speciesIds: [866, 883, 895, 896, 902, 921, 920, 10010, 941, 942],
  },
  {
    id: 'galar-nieves-corona',
    regionId: 'galar',
    zoneLabel: 'Nieves de la Corona',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Tundra helada y valles nevados en el extremo sur de Galar.',
    costMultiplier: 1.18,
    speciesIds: [922, 925, 916, 935, 934, 946, 947, 948],
  },
  {
    id: 'galar-ruinas-corona',
    regionId: 'galar',
    zoneLabel: 'Ruinas de la Corona y Fósiles',
    icon: 'ruins',
    accentColor: '#a8a29e',
    description:
      'Templos antiguos y restos arqueológicos dispersos por la tundra.',
    costMultiplier: 1.22,
    speciesIds: [930, 931, 932, 933, 924, 944, 945],
  },
  {
    id: 'galar-pradera-obsidiana',
    regionId: 'galar',
    zoneLabel: 'Tierras de Hisui',
    icon: 'meadow',
    accentColor: '#14b8a6',
    description:
      'Praderas salvajes y tundras remotas de una era ancestral.',
    costMultiplier: 1.27,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [10005, 10011, 10017, 10020, 10021, 952, 953, 955],
  },
  {
    id: 'galar-torre-puntera',
    regionId: 'galar',
    zoneLabel: 'Torre Puntera y Lago del Enfado',
    icon: 'dragon',
    accentColor: '#8b5cf6',
    description:
      'Epicentro de energía desbordante en las alturas de Galar.',
    costMultiplier: 1.35,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [935, 934, 909, 906, 940],
  },

  // =========================================================================
  // 9. PALDEA (Gen IX · #956–#1075)
  // =========================================================================
  {
    id: 'paldea-sendero-cajon',
    regionId: 'paldea',
    zoneLabel: 'Sendero de Cajón y Praderas',
    icon: 'meadow',
    accentColor: '#22c55e',
    description:
      'Caminos soleados y amplias praderas en el sur de Paldea.',
    costMultiplier: 1.0,
    speciesIds: [956, 965, 967, 969, 971, 974, 976, 978, 981, 992, 1017, 1032],
  },
  {
    id: 'paldea-desierto-rostiz',
    regionId: 'paldea',
    zoneLabel: 'Desierto Rostiz y Mina Este',
    icon: 'desert',
    accentColor: '#f97316',
    description:
      'Áridas dunas y barrancos minerales en la zona oriental de la región.',
    costMultiplier: 1.05,
    speciesIds: [959, 982, 985, 996, 997, 1000, 1001, 1003, 1005, 1018, 1015, 1053],
  },
  {
    id: 'paldea-bosque-estrellado',
    regionId: 'paldea',
    zoneLabel: 'Bosque Estrellado y Ruinas',
    icon: 'flower',
    accentColor: '#a855f7',
    description:
      'Arboledas silenciosas y santuarios antiguos ocultos entre la vegetación.',
    costMultiplier: 1.08,
    speciesIds: [994, 998, 1007, 1021, 1019, 1049, 1030, 1051, 1054],
  },
  {
    id: 'paldea-lago-cazola',
    regionId: 'paldea',
    zoneLabel: 'Lago Cazola y Mar de Paldea',
    icon: 'water',
    accentColor: '#0ea5e9',
    description:
      'Gran lago interior y extensas costas abiertas alrededor de Paldea.',
    costMultiplier: 1.12,
    speciesIds: [962, 988, 990, 1010, 1012, 1013, 1023, 1026, 1027, 1028],
  },
  {
    id: 'paldea-sierra-napada',
    regionId: 'paldea',
    zoneLabel: 'Sierra Napada',
    icon: 'ice',
    accentColor: '#38bdf8',
    description:
      'Cordillera nevada que domina el norte de Paldea.',
    costMultiplier: 1.15,
    speciesIds: [1024, 1046, 1021, 1019, 1052],
  },
  {
    id: 'paldea-noroteo',
    regionId: 'paldea',
    zoneLabel: 'Comarca de Noroteo',
    icon: 'ruins',
    accentColor: '#10b981',
    description:
      'Tierras tradicionales rodeadas de arrozales, montañas y santuarios.',
    costMultiplier: 1.2,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [1062, 1064, 1065, 1066, 1067, 1075],
  },
  {
    id: 'paldea-area-cero-pasado',
    regionId: 'paldea',
    zoneLabel: 'Área Cero · Estrato Pasado',
    icon: 'volcano',
    accentColor: '#ef4444',
    description:
      'Abismo profundo del Gran Cráter envuelto en brumas ancestrales.',
    costMultiplier: 1.27,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [1034, 1035, 1036, 1037, 1038, 1039, 1055, 1059, 1070, 1071, 1057],
  },
  {
    id: 'paldea-area-cero-futuro',
    regionId: 'paldea',
    zoneLabel: 'Área Cero · Estrato Futuro',
    icon: 'mystic',
    accentColor: '#06b6d4',
    description:
      'Cavernas cristalinas en lo más hondo del Gran Cráter de Paldea.',
    costMultiplier: 1.27,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [1040, 1041, 1042, 1043, 1044, 1045, 1056, 1060, 1072, 1073, 1058, 1074],
  },
] as const;

function deriveZoneTypes(speciesIds: readonly number[]): PokemonType[] {
  const counts = new Map<PokemonType, number>();
  for (const id of speciesIds) {
    const sp = getSpeciesById(id);
    if (!sp) continue;
    for (const type of sp.types) {
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type]) => type);
}

export const EXPEDITION_ZONES: readonly ExpeditionZone[] = RAW_ZONES.map((raw) => {
  const region = REGION_MAP[raw.regionId];
  const isStarter = raw.id === 'kanto-bosque-verde';
  const entryCost = isStarter
    ? region.baseCost
    : Math.round((region.baseCost * raw.costMultiplier) / 100) * 100;

  return {
    id: raw.id,
    regionId: raw.regionId,
    name: `${region.name} · ${raw.zoneLabel}`,
    zoneLabel: raw.zoneLabel,
    icon: raw.icon,
    accentColor: raw.accentColor,
    description: raw.description,
    entryCost,
    safariBalls: raw.safariBalls ?? EXPEDITION_SAFARI_BALLS,
    encountersPerRun: raw.encountersPerRun ?? EXPEDITION_ENCOUNTERS_PER_RUN,
    levelRange: region.levelRange,
    speciesIds: raw.speciesIds,
    types: deriveZoneTypes(raw.speciesIds),
    shinyRateMultiplier: 1 + region.order * 0.05,
    rarityWeights: raw.rarityWeights ?? DEFAULT_WEIGHTS,
  };
});

export const EXPEDITION_ZONE_MAP: Readonly<Record<string, ExpeditionZone>> =
  Object.fromEntries(EXPEDITION_ZONES.map((zone) => [zone.id, zone]));

export function getExpeditionZoneById(zoneId: string): ExpeditionZone | undefined {
  return EXPEDITION_ZONE_MAP[zoneId];
}

export function getExpeditionZonesByRegion(regionId: RegionId): ExpeditionZone[] {
  return EXPEDITION_ZONES.filter((z) => z.regionId === regionId);
}
