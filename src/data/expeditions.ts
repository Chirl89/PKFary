import type { PokemonType } from '../types';
import { REGION_MAP, type RegionId } from './regions';
import { getSpeciesById } from './speciesCatalog';

export interface ExpeditionRarityWeights {
  common: number;
  uncommon: number;
  rare: number;
  special: number;
}

export interface ExpeditionZone {
  id: string;
  regionId: RegionId;
  name: string;
  zoneLabel: string;
  icon: string;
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
  icon: string;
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
    icon: '🌲',
    accentColor: '#22c55e',
    description:
      'Frondoso bosque inicial de Kanto. Cuesta 80 ₽ o 1 pase gratuito (recargas 1 cada 4 h, máx. 6).',
    costMultiplier: 1.0,
    safariBalls: 8,
    encountersPerRun: 5,
    rarityWeights: STARTER_WEIGHTS,
    speciesIds: [10, 13, 16, 19, 21, 25, 43, 69, 46, 48, 23, 1],
  },
  {
    id: 'kanto-mt-moon',
    regionId: 'kanto',
    zoneLabel: 'Mt. Moon y Túnel Roca',
    icon: '🪨',
    accentColor: '#a8a29e',
    description:
      'Grutas lunares ricas en fósiles prehistóricos, Clefairy y fauna subterránea.',
    costMultiplier: 1.12,
    speciesIds: [41, 74, 27, 35, 39, 46, 95, 66, 50, 56, 138, 140, 142],
  },
  {
    id: 'kanto-central-energia',
    regionId: 'kanto',
    zoneLabel: 'Central de Energía',
    icon: '⚡',
    accentColor: '#eab308',
    description:
      'Instalación eléctrica abandonada donde anidan Pokémon eléctricos, Porygon y Zapdos.',
    costMultiplier: 1.25,
    speciesIds: [25, 81, 100, 125, 88, 109, 137, 145],
  },
  {
    id: 'kanto-torre-pokemon',
    regionId: 'kanto',
    zoneLabel: 'Torre Pokémon y Mansión',
    icon: '👻',
    accentColor: '#a855f7',
    description:
      'De Pueblo Lavanda a la Mansión de Isla Canela: espectros, psíquicos y los diarios de Mew.',
    costMultiplier: 1.25,
    speciesIds: [92, 104, 63, 96, 52, 37, 58, 77, 88, 109, 122, 132, 151],
  },
  {
    id: 'kanto-islas-espuma',
    regionId: 'kanto',
    zoneLabel: 'Islas Espuma y Costa',
    icon: '🌊',
    accentColor: '#38bdf8',
    description:
      'Cavernas heladas y corrientes marinas donde habitan especies acuáticas y Articuno.',
    costMultiplier: 1.25,
    speciesIds: [129, 60, 118, 72, 98, 116, 90, 120, 86, 54, 79, 124, 131, 7, 144],
  },
  {
    id: 'kanto-zona-safari',
    regionId: 'kanto',
    zoneLabel: 'Zona Safari de Kanto',
    icon: '🦁',
    accentColor: '#84cc16',
    description:
      'Reserva clásica de Ciudad Fucsia con especies exóticas, Eevee y Dratini en sus lagunas.',
    costMultiplier: 1.38,
    safariBalls: 12,
    speciesIds: [29, 32, 102, 111, 114, 108, 83, 84, 123, 127, 128, 115, 113, 133, 147],
  },
  {
    id: 'kanto-calle-victoria',
    regionId: 'kanto',
    zoneLabel: 'Calle Victoria',
    icon: '🌋',
    accentColor: '#f97316',
    description:
      'Paso montañoso hacia la Meseta Añil, hogar de luchadores, Charmander y Moltres.',
    costMultiplier: 1.5,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [66, 74, 95, 41, 56, 106, 107, 126, 143, 4, 146],
  },
  {
    id: 'kanto-cueva-celeste',
    regionId: 'kanto',
    zoneLabel: 'Cueva Celeste',
    icon: '🔮',
    accentColor: '#c084fc',
    description:
      'Laberinto reservado a entrenadores expertos donde aguarda el poder psíquico de Mewtwo.',
    costMultiplier: 1.62,
    safariBalls: 12,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [132, 113, 108, 111, 79, 63, 54, 143, 150],
  },

  // =========================================================================
  // 2. JOHTO (Gen II · #152–#251)
  // =========================================================================
  {
    id: 'johto-bosque-encinar',
    regionId: 'johto',
    zoneLabel: 'Bosque Encinar',
    icon: '🍃',
    accentColor: '#22c55e',
    description:
      'Antiguo santuario forestal con el altar de Celebi y fauna clásica de las rutas de Johto.',
    costMultiplier: 1.0,
    speciesIds: [161, 163, 165, 167, 187, 191, 204, 214, 190, 172, 152, 251],
  },
  {
    id: 'johto-parque-nacional',
    regionId: 'johto',
    zoneLabel: 'Parque Nacional y Praderas',
    icon: '🌼',
    accentColor: '#84cc16',
    description:
      'Praderas abiertas de Ciudad Trigal y la Granja Mu-Mu llenas de Pokémon afables y crías.',
    costMultiplier: 1.07,
    speciesIds: [179, 193, 209, 203, 234, 241, 173, 174, 175, 185, 239],
  },
  {
    id: 'johto-ruinas-alfa',
    regionId: 'johto',
    zoneLabel: 'Ruinas Alfa y Cueva Unión',
    icon: '🏛️',
    accentColor: '#a8a29e',
    description:
      'Templos milenarios habitados por los misteriosos Unown, Natu y Smeargle.',
    costMultiplier: 1.14,
    speciesIds: [201, 177, 235, 194, 206, 202, 213],
  },
  {
    id: 'johto-torre-quemada',
    regionId: 'johto',
    zoneLabel: 'Torre Quemada',
    icon: '🔥',
    accentColor: '#f97316',
    description:
      'Ruinas calcinadas de Ciudad Iris donde despertaron los tres perros legendarios.',
    costMultiplier: 1.21,
    speciesIds: [218, 228, 198, 200, 240, 155, 243, 244, 245],
  },
  {
    id: 'johto-islas-remolino',
    regionId: 'johto',
    zoneLabel: 'Islas Remolino y Costa',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Archipiélago azotado por corrientes donde reposa Lugia en las profundidades.',
    costMultiplier: 1.28,
    speciesIds: [170, 183, 194, 211, 222, 223, 226, 158, 249],
  },
  {
    id: 'johto-ruta-helada',
    regionId: 'johto',
    zoneLabel: 'Ruta Helada',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Pasadizo glaciar camino a Ciudad Endrino con Swinub, Delibird y Sneasel.',
    costMultiplier: 1.28,
    speciesIds: [220, 225, 215, 238, 202, 206],
  },
  {
    id: 'johto-torre-campana',
    regionId: 'johto',
    zoneLabel: 'Torre Campana y Monte Mortero',
    icon: '🔔',
    accentColor: '#f59e0b',
    description:
      'Cumbres sagradas y grutas de montaña donde sobrevuela el arcoíris de Ho-Oh.',
    costMultiplier: 1.36,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [236, 183, 207, 227, 231, 216, 198, 250],
  },
  {
    id: 'johto-monte-plateado',
    regionId: 'johto',
    zoneLabel: 'Monte Plateado',
    icon: '🏔️',
    accentColor: '#94a3b8',
    description:
      'Cumbre helada y escarpada reservada a campeones, refugio natural de Larvitar.',
    costMultiplier: 1.43,
    safariBalls: 12,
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
    icon: '🌲',
    accentColor: '#22c55e',
    description:
      'Senderos frondosos del oeste de Hoenn con Treecko, Ralts, Shroomish y Slakoth.',
    costMultiplier: 1.0,
    speciesIds: [261, 263, 265, 270, 273, 276, 280, 283, 285, 287, 290, 252],
  },
  {
    id: 'hoenn-cueva-granito',
    regionId: 'hoenn',
    zoneLabel: 'Cueva Granito y Túnel Fervergal',
    icon: '🪨',
    accentColor: '#a8a29e',
    description:
      'Cuevas minerales de Azuliza y rutas eléctricas cercanas a Malvalona.',
    costMultiplier: 1.09,
    speciesIds: [293, 296, 299, 300, 302, 303, 304, 307, 298, 309, 311, 312],
  },
  {
    id: 'hoenn-senda-ignea',
    regionId: 'hoenn',
    zoneLabel: 'Senda Ígnea y Desierto',
    icon: '🏜️',
    accentColor: '#f97316',
    description:
      'Laderas volcánicas del Monte Cenizo y tormentas de arena con fósiles, Regirock y Groudon.',
    costMultiplier: 1.14,
    speciesIds: [322, 324, 325, 327, 328, 331, 343, 345, 347, 255, 377, 383],
  },
  {
    id: 'hoenn-cascada-meteoro',
    regionId: 'hoenn',
    zoneLabel: 'Cascada Meteoro y Ruta 119',
    icon: '☄️',
    accentColor: '#6366f1',
    description:
      'Selvas lluviosas y cavernas estelares donde habitan Feebas, Bagon y Jirachi.',
    costMultiplier: 1.18,
    speciesIds: [333, 335, 336, 337, 338, 315, 313, 314, 316, 351, 352, 357, 349, 371, 385],
  },
  {
    id: 'hoenn-monte-pirico',
    regionId: 'hoenn',
    zoneLabel: 'Monte Pírico',
    icon: '👻',
    accentColor: '#a855f7',
    description:
      'Cima envuelta en niebla sagrada donde descansan espíritus, Absol y Registeel.',
    costMultiplier: 1.23,
    speciesIds: [353, 355, 358, 359, 307, 360, 379],
  },
  {
    id: 'hoenn-mar-hoenn',
    regionId: 'hoenn',
    zoneLabel: 'Mar de Hoenn y Fosa Abisal',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Extensas rutas marítimas y fosas submarinas bajo el dominio de Kyogre.',
    costMultiplier: 1.23,
    speciesIds: [278, 318, 320, 339, 341, 366, 369, 370, 258, 382],
  },
  {
    id: 'hoenn-cueva-cardumen',
    regionId: 'hoenn',
    zoneLabel: 'Cueva Cardumen y Algaria',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Mareas heladas y cielos costeros sobrevolados por Latias, Latios y Regice.',
    costMultiplier: 1.32,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [361, 363, 374, 359, 378, 380, 381],
  },
  {
    id: 'hoenn-pilar-celeste',
    regionId: 'hoenn',
    zoneLabel: 'Pilar Celeste',
    icon: '🐉',
    accentColor: '#10b981',
    description:
      'Torre ancestral que toca la estratosfera, hogar de Rayquaza y del visitante Deoxys.',
    costMultiplier: 1.41,
    safariBalls: 12,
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
    icon: '🌳',
    accentColor: '#22c55e',
    description:
      'Bosques densos y campos florales de Sinnoh donde florece Shaymin.',
    costMultiplier: 1.0,
    speciesIds: [396, 399, 401, 403, 406, 412, 415, 417, 420, 427, 387, 492],
  },
  {
    id: 'sinnoh-vieja-mansion',
    regionId: 'sinnoh',
    zoneLabel: 'Vieja Mansión y Valle Eólico',
    icon: '👻',
    accentColor: '#8b5cf6',
    description:
      'Entre los molinos de Drifloon y la mansión encantada de Rotom y Darkrai.',
    costMultiplier: 1.06,
    speciesIds: [425, 431, 434, 479, 442, 439, 440, 491],
  },
  {
    id: 'sinnoh-gran-pantano',
    regionId: 'sinnoh',
    zoneLabel: 'Gran Pantano y Lago Valor',
    icon: '🐊',
    accentColor: '#0ea5e9',
    description:
      'Humedales de Ciudad Pradera y aguas lacustres habitadas por Azelf y Manaphy.',
    costMultiplier: 1.12,
    speciesIds: [418, 422, 451, 453, 455, 456, 458, 441, 393, 482, 489, 490],
  },
  {
    id: 'sinnoh-cueva-extravio',
    regionId: 'sinnoh',
    zoneLabel: 'Cueva Extravío y Mina Pirita',
    icon: '🪨',
    accentColor: '#d97706',
    description:
      'Galerías subterráneas donde se ocultan fósiles de Sinnoh, Hippopotas y Gible.',
    costMultiplier: 1.19,
    speciesIds: [408, 410, 436, 438, 443, 449, 433, 446],
  },
  {
    id: 'sinnoh-isla-hierro',
    regionId: 'sinnoh',
    zoneLabel: 'Isla Hierro y Monte Dura',
    icon: '🌋',
    accentColor: '#ef4444',
    description:
      'Islas minerales y cráter volcánico del norte, refugio de Riolu, Heatran y Cresselia.',
    costMultiplier: 1.25,
    speciesIds: [447, 390, 449, 436, 485, 488],
  },
  {
    id: 'sinnoh-templo-puntaneva',
    regionId: 'sinnoh',
    zoneLabel: 'Templo Puntaneva',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Páramos nevados del extremo norte donde duermen Regigigas y Uxie.',
    costMultiplier: 1.28,
    speciesIds: [459, 433, 427, 480, 486],
  },
  {
    id: 'sinnoh-mundo-distorsion',
    regionId: 'sinnoh',
    zoneLabel: 'Cueva Retorno y Mundo Distorsión',
    icon: '🌀',
    accentColor: '#7c3aed',
    description:
      'Dimensión invertida más allá de la realidad, dominio de Giratina y Mesprit.',
    costMultiplier: 1.34,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [442, 436, 433, 425, 481, 487],
  },
  {
    id: 'sinnoh-columna-lanza',
    regionId: 'sinnoh',
    zoneLabel: 'Columna Lanza y Sala del Origen',
    icon: '✨',
    accentColor: '#eab308',
    description:
      'Cúspide del Monte Corona donde convergen el tiempo, el espacio y el creador Arceus.',
    costMultiplier: 1.44,
    safariBalls: 12,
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
    icon: '🌿',
    accentColor: '#22c55e',
    description:
      'Arboleda de Ciudad Esmalte con Snivy, los monos elementales y Virizion.',
    costMultiplier: 1.0,
    speciesIds: [545, 554, 556, 559, 561, 563, 565, 567, 569, 590, 593, 596, 598, 581, 690],
  },
  {
    id: 'teselia-zona-desierto',
    regionId: 'teselia',
    zoneLabel: 'Zona Desierto y Castillo Ancestral',
    icon: '🏜️',
    accentColor: '#f59e0b',
    description:
      'Dunas ardientes y ruinas enterradas con fósiles, Larvesta y Victini.',
    costMultiplier: 1.07,
    speciesIds: [548, 601, 604, 606, 607, 609, 611, 612, 614, 616, 686, 544],
  },
  {
    id: 'teselia-cueva-electrorroca',
    regionId: 'teselia',
    zoneLabel: 'Cueva Electrorroca',
    icon: '⚡',
    accentColor: '#eab308',
    description:
      'Caverna magnética cargada de electricidad estática, hogar de Joltik, Thundurus y Genesect.',
    costMultiplier: 1.11,
    speciesIds: [572, 574, 577, 579, 645, 647, 649, 652, 637, 692, 699],
  },
  {
    id: 'teselia-torre-cielos',
    regionId: 'teselia',
    zoneLabel: 'Torre de los Cielos y Ruta 5',
    icon: '🕯️',
    accentColor: '#a855f7',
    description:
      'Rutas cercanas a Ciudad Mayólica y la torre espiritual donde brillan Litwick y Meloetta.',
    costMultiplier: 1.16,
    speciesIds: [618, 622, 624, 627, 657, 655, 620, 635, 640, 698],
  },
  {
    id: 'teselia-bahia-arenisca',
    regionId: 'teselia',
    zoneLabel: 'Bahía Arenisca y Pantano Teja',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Aguas costeras del este y marismas de Teselia donde entrena Keldeo.',
    costMultiplier: 1.2,
    speciesIds: [551, 585, 600, 630, 642, 644, 668, 638, 666, 697],
  },
  {
    id: 'teselia-monte-tuerca',
    regionId: 'teselia',
    zoneLabel: 'Monte Tuerca y Cueva Loza',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Montaña helada y túneles mineros custodiados por Cobalion y Tornadus.',
    costMultiplier: 1.24,
    speciesIds: [582, 588, 589, 632, 663, 665, 660, 681, 682, 688, 691],
  },
  {
    id: 'teselia-torre-duodraco',
    regionId: 'teselia',
    zoneLabel: 'Torre Duodraco y Boquete Gigante',
    icon: '🐉',
    accentColor: '#6366f1',
    description:
      'Antigua torre de los dragones y cráter helado donde acechan Kyurem y Landorus.',
    costMultiplier: 1.31,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [669, 671, 672, 674, 676, 677, 679, 683, 696, 695],
  },
  {
    id: 'teselia-palacio-n',
    regionId: 'teselia',
    zoneLabel: 'Palacio de N y Calle Victoria',
    icon: '👑',
    accentColor: '#f43f5e',
    description:
      'Fortaleza final de Teselia donde resuenan la verdad y los ideales de Reshiram y Zekrom.',
    costMultiplier: 1.4,
    safariBalls: 12,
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
    icon: '🦋',
    accentColor: '#22c55e',
    description:
      'Paseos florales del sur de Kalos llenos de Scatterbug, Flabébé y Chespin.',
    costMultiplier: 1.0,
    speciesIds: [700, 709, 711, 714, 719, 722, 717, 724],
  },
  {
    id: 'kalos-palacio-cenit',
    regionId: 'kalos',
    zoneLabel: 'Palacio Cénit y Ruta 6',
    icon: '🏰',
    accentColor: '#ec4899',
    description:
      'Jardines señoriales donde pasean Furfrou, Honedge, Espurr y Fennekin.',
    costMultiplier: 1.07,
    speciesIds: [703, 726, 727, 729, 732, 734],
  },
  {
    id: 'kalos-gruta-brillante',
    regionId: 'kalos',
    zoneLabel: 'Gruta Brillante y Ruta 9',
    icon: '💎',
    accentColor: '#f59e0b',
    description:
      'Sendero rocoso y cueva cristalina de fósiles prehistóricos y Diancie.',
    costMultiplier: 1.12,
    speciesIds: [744, 746, 748, 751, 753, 769],
  },
  {
    id: 'kalos-bahia-azul',
    regionId: 'kalos',
    zoneLabel: 'Bahía Azul y Costa de Kalos',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Aguas cristalinas del oeste de Kalos habitadas por Froakie, Skrelp, Clauncher y Volcanion.',
    costMultiplier: 1.15,
    speciesIds: [706, 736, 738, 740, 742, 771],
  },
  {
    id: 'kalos-cueva-reflejos',
    regionId: 'kalos',
    zoneLabel: 'Cueva Reflejos y Romantis',
    icon: '🪞',
    accentColor: '#a855f7',
    description:
      'Gruta de espejos naturales y prados húmedos de tipo Hada y Goomy.',
    costMultiplier: 1.2,
    speciesIds: [752, 753, 754, 757, 732, 734],
  },
  {
    id: 'kalos-bosque-extraviado',
    regionId: 'kalos',
    zoneLabel: 'Bosque Extraviado y Ruta 14',
    icon: '🎃',
    accentColor: '#9333ea',
    description:
      'Pantano brumoso de calabazas encantadas y portales dimensionales de Hoopa.',
    costMultiplier: 1.25,
    speciesIds: [758, 760, 754, 757, 770],
  },
  {
    id: 'kalos-gruta-helada',
    regionId: 'kalos',
    zoneLabel: 'Gruta Helada y Calle Victoria',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Cavernas gélidas de Ciudad Fractal y pasos escarpados de Noibat.',
    costMultiplier: 1.3,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [762, 764, 751, 729],
  },
  {
    id: 'kalos-cueva-desenlace',
    regionId: 'kalos',
    zoneLabel: 'Cueva Desenlace y Guarida',
    icon: '✨',
    accentColor: '#14b8a6',
    description:
      'Corazón energético de Kalos donde convergen Xerneas, Yveltal y Zygarde.',
    costMultiplier: 1.4,
    safariBalls: 12,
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
    icon: '🌺',
    accentColor: '#22c55e',
    description:
      'Primera isla del archipiélago, protegida por el guardián Tapu Koko.',
    costMultiplier: 1.0,
    speciesIds: [772, 781, 784, 786, 789, 791, 792, 794, 795, 835],
  },
  {
    id: 'alola-jungla-umbria',
    regionId: 'alola',
    zoneLabel: 'Jungla Umbría y Área Volcánica',
    icon: '🌋',
    accentColor: '#f97316',
    description:
      'Selva tropical y laderas del volcán Wela en Akala, bajo la mirada de Tapu Lele.',
    costMultiplier: 1.05,
    speciesIds: [775, 803, 805, 807, 809, 811, 814, 815, 816, 799, 836],
  },
  {
    id: 'alola-colina-saltagua',
    regionId: 'alola',
    zoneLabel: 'Colina Saltagua y Playas',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Arrecifes, playas de arena y lagunas tropicales custodiadas por Tapu Fini.',
    costMultiplier: 1.09,
    speciesIds: [778, 796, 797, 801, 817, 819, 821, 829, 831, 838],
  },
  {
    id: 'alola-monte-hokulani',
    regionId: 'alola',
    zoneLabel: 'Monte Hokulani y Supermercado',
    icon: '⚡',
    accentColor: '#eab308',
    description:
      'Cumbre observatorio de Ula-Ula y local abandonado de Mimikyu, Tapu Bulu y Zeraora.',
    costMultiplier: 1.13,
    speciesIds: [824, 825, 826, 827, 828, 10007, 837, 857],
  },
  {
    id: 'alola-monte-lanakila',
    regionId: 'alola',
    zoneLabel: 'Monte Lanakila',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Pico nevado de Alola donde habitan formas de hielo regionales, Drampa y Marshadow.',
    costMultiplier: 1.18,
    speciesIds: [10001, 10003, 790, 830, 852],
  },
  {
    id: 'alola-canon-poni',
    regionId: 'alola',
    zoneLabel: 'Cañón de Poni',
    icon: '🐉',
    accentColor: '#d97706',
    description:
      'Desfiladero sagrado de los dragones Jangmo-o, Código Cero y Magearna.',
    costMultiplier: 1.23,
    speciesIds: [832, 799, 795, 825, 822, 823, 851],
  },
  {
    id: 'alola-altar-sol-luna',
    regionId: 'alola',
    zoneLabel: 'Altar del Sol y de la Luna',
    icon: '☀️',
    accentColor: '#f59e0b',
    description:
      'Santuario astral donde despiertan Solgaleo, Lunala, Necrozma y Meltan.',
    costMultiplier: 1.31,
    safariBalls: 12,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [839, 840, 841, 842, 850, 858, 859, 824, 832],
  },
  {
    id: 'alola-ultraespacio',
    regionId: 'alola',
    zoneLabel: 'Ultraespacio',
    icon: '🌌',
    accentColor: '#a855f7',
    description:
      'Dimensión más allá de los Ultraumbrales poblada íntegramente por los Ultraentes.',
    costMultiplier: 1.38,
    safariBalls: 12,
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
    icon: '🌲',
    accentColor: '#22c55e',
    description:
      'Bosque brumoso junto a Pueblo Yarda donde moran los héroes Zacian y Zamazenta.',
    costMultiplier: 1.0,
    speciesIds: [860, 869, 871, 874, 877, 879, 881, 885, 890, 938, 939],
  },
  {
    id: 'galar-area-silvestre',
    regionId: 'galar',
    zoneLabel: 'Área Silvestre y Mina de Galar',
    icon: '⛰️',
    accentColor: '#f59e0b',
    description:
      'Inmensa planicie central y minas de carbón con Scorbunny y evoluciones regionales.',
    costMultiplier: 1.06,
    speciesIds: [863, 887, 893, 898, 900, 928, 912, 913, 915, 917, 924],
  },
  {
    id: 'galar-bosque-lumirinto',
    regionId: 'galar',
    zoneLabel: 'Bosque Lumirinto',
    icon: '🍄',
    accentColor: '#ec4899',
    description:
      'Selva bioluminiscente de setas brillantes, hadas traviesas y Zarude.',
    costMultiplier: 1.1,
    speciesIds: [904, 906, 909, 918, 926, 927, 914, 943],
  },
  {
    id: 'galar-isla-armadura',
    regionId: 'galar',
    zoneLabel: 'Isla de la Armadura y Costa',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Costas del Dojo Maestro donde entrenan Sobble, Slowpoke de Galar, Kubfu y Urshifu.',
    costMultiplier: 1.14,
    speciesIds: [866, 883, 895, 896, 902, 921, 920, 10010, 941, 942],
  },
  {
    id: 'galar-nieves-corona',
    regionId: 'galar',
    zoneLabel: 'Nieves de la Corona',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Tundra helada del sur de Galar bajo el reinado ancestral de Calyrex y sus corceles.',
    costMultiplier: 1.18,
    speciesIds: [922, 925, 916, 935, 934, 946, 947, 948],
  },
  {
    id: 'galar-ruinas-corona',
    regionId: 'galar',
    zoneLabel: 'Ruinas de la Corona y Fósiles',
    icon: '🏛️',
    accentColor: '#a8a29e',
    description:
      'Templos antiguos que resguardan a los fósiles quimera de Galar, Regieleki y Regidrago.',
    costMultiplier: 1.22,
    speciesIds: [930, 931, 932, 933, 924, 944, 945],
  },
  {
    id: 'galar-pradera-obsidiana',
    regionId: 'galar',
    zoneLabel: 'Tierras de Hisui',
    icon: '🗻',
    accentColor: '#14b8a6',
    description:
      'Praderas y tundras ancestrales de Hisui con sus formas regionales y Enamorus.',
    costMultiplier: 1.27,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [10005, 10011, 10017, 10020, 10021, 952, 953, 955],
  },
  {
    id: 'galar-torre-puntera',
    regionId: 'galar',
    zoneLabel: 'Torre Puntera y Lago del Enfado',
    icon: '🐉',
    accentColor: '#8b5cf6',
    description:
      'Epicentro de la energía Dinamax donde aguarda el colosal Eternatus.',
    costMultiplier: 1.35,
    safariBalls: 12,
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
    icon: '🌻',
    accentColor: '#22c55e',
    description:
      'Caminos soleados del sur de Paldea con Sprigatito, Lechonk, Pawmi y Cyclizar.',
    costMultiplier: 1.0,
    speciesIds: [956, 965, 967, 969, 971, 974, 976, 978, 981, 992, 1017, 1032],
  },
  {
    id: 'paldea-desierto-rostiz',
    regionId: 'paldea',
    zoneLabel: 'Desierto Rostiz y Mina Este',
    icon: '🏜️',
    accentColor: '#f97316',
    description:
      'Áridas dunas y barrancos minerales con Fuecoco, Charcadet, Klawf y Ting-Lu.',
    costMultiplier: 1.05,
    speciesIds: [959, 982, 985, 996, 997, 1000, 1001, 1003, 1005, 1018, 1015, 1053],
  },
  {
    id: 'paldea-bosque-estrellado',
    regionId: 'paldea',
    zoneLabel: 'Bosque Estrellado y Ruinas',
    icon: '🍄',
    accentColor: '#a855f7',
    description:
      'Arboledas misteriosas y santuarios sellados de Wo-Chien y Chi-Yu.',
    costMultiplier: 1.08,
    speciesIds: [994, 998, 1007, 1021, 1019, 1049, 1030, 1051, 1054],
  },
  {
    id: 'paldea-lago-cazola',
    regionId: 'paldea',
    zoneLabel: 'Lago Cazola y Mar de Paldea',
    icon: '🌊',
    accentColor: '#0ea5e9',
    description:
      'Gran lago interior y playas de Paldea donde nadan Quaxly, Finizen, Dondozo y Tatsugiri.',
    costMultiplier: 1.12,
    speciesIds: [962, 988, 990, 1010, 1012, 1013, 1023, 1026, 1027, 1028],
  },
  {
    id: 'paldea-sierra-napada',
    regionId: 'paldea',
    zoneLabel: 'Sierra Napada',
    icon: '❄️',
    accentColor: '#38bdf8',
    description:
      'Cordillera nevada del norte donde habitan Cetoddle, Frigibax y Chien-Pao.',
    costMultiplier: 1.15,
    speciesIds: [1024, 1046, 1021, 1019, 1052],
  },
  {
    id: 'paldea-noroteo',
    regionId: 'paldea',
    zoneLabel: 'Comarca de Noroteo',
    icon: '👹',
    accentColor: '#10b981',
    description:
      'Tierras tradicionales de la máscara turquesa: Ogerpon, los Compatrones y Pecharunt.',
    costMultiplier: 1.2,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [1062, 1064, 1065, 1066, 1067, 1075],
  },
  {
    id: 'paldea-area-cero-pasado',
    regionId: 'paldea',
    zoneLabel: 'Área Cero · Estrato Pasado',
    icon: '🦖',
    accentColor: '#ef4444',
    description:
      'Abismo del Gran Cráter poblado por Pokémon Paradoja del pasado y Koraidon.',
    costMultiplier: 1.27,
    safariBalls: 12,
    rarityWeights: ENDGAME_WEIGHTS,
    speciesIds: [1034, 1035, 1036, 1037, 1038, 1039, 1055, 1059, 1070, 1071, 1057],
  },
  {
    id: 'paldea-area-cero-futuro',
    regionId: 'paldea',
    zoneLabel: 'Área Cero · Estrato Futuro',
    icon: '🤖',
    accentColor: '#06b6d4',
    description:
      'Cavernas cristalinas de Teracristal con Pokémon Paradoja del futuro, Miraidon y Terapagos.',
    costMultiplier: 1.27,
    safariBalls: 12,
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
    : Math.round((region.baseCost * raw.costMultiplier) / 10) * 10;

  return {
    id: raw.id,
    regionId: raw.regionId,
    name: `${region.name} · ${raw.zoneLabel}`,
    zoneLabel: raw.zoneLabel,
    icon: raw.icon,
    accentColor: raw.accentColor,
    description: raw.description,
    entryCost,
    safariBalls: raw.safariBalls ?? 10,
    encountersPerRun: raw.encountersPerRun ?? 6,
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
