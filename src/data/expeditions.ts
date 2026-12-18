import { POKEMON_TYPES, type PokemonType } from '../types';

export interface ExpeditionRarityWeights {
  common: number;
  uncommon: number;
  rare: number;
  special: number;
}

export interface ExpeditionZone {
  id: string;
  name: string;
  icon: string;
  accentColor: string;
  description: string;
  requiredHms: readonly string[];
  entryCost: number;
  specialPointsCost: number;
  safariBalls: number;
  encountersPerRun: number;
  levelRange: readonly [number, number];
  types: readonly PokemonType[];
  includeRegionalForms: boolean;
  allowDitto: boolean;
  allowLegendaries: boolean;
  legendaryOnly?: boolean;
  shinyRateMultiplier: number;
  rarityWeights: ExpeditionRarityWeights;
}

export const EXPEDITION_ZONES: readonly ExpeditionZone[] = [
  {
    id: 'claro-inicial',
    name: 'Sendero del Claro',
    icon: '🦋',
    accentColor: '#84cc16',
    description:
      'Ruta inicial alrededor del Claro de los Insectos (Bicho y Normal). Cuesta 80 ₽ o 1 pase gratuito (recargas 1 cada 4 h, máx. 6).',
    requiredHms: [],
    entryCost: 80,
    specialPointsCost: 0,
    safariBalls: 8,
    encountersPerRun: 5,
    levelRange: [3, 7],
    types: ['Bicho', 'Normal'],
    includeRegionalForms: false,
    allowDitto: false,
    allowLegendaries: false,
    shinyRateMultiplier: 1,
    rarityWeights: { common: 65, uncommon: 25, rare: 10, special: 0 },
  },
  {
    id: 'bosque-oculto',
    name: 'Espesura de la Maleza',
    icon: '🌿',
    accentColor: '#22c55e',
    description:
      'Sendero cerrado por arbustos densos. Alberga especies de Planta, Veneno, Bicho y formas regionales silvestres.',
    requiredHms: ['MO01 Corte'],
    entryCost: 150,
    specialPointsCost: 0,
    safariBalls: 10,
    encountersPerRun: 6,
    levelRange: [6, 12],
    types: ['Planta', 'Veneno', 'Bicho'],
    includeRegionalForms: true,
    allowDitto: false,
    allowLegendaries: false,
    shinyRateMultiplier: 1,
    rarityWeights: { common: 52, uncommon: 28, rare: 14, special: 6 },
  },
  {
    id: 'risco-vientos',
    name: 'Cumbre de los Vientos',
    icon: '🪶',
    accentColor: '#38bdf8',
    description:
      'Acantilados barridos por corrientes de aire donde habitan Volador, Normal, Hada y algún Ditto despistado.',
    requiredHms: ['MO02 Vuelo'],
    entryCost: 250,
    specialPointsCost: 0,
    safariBalls: 10,
    encountersPerRun: 6,
    levelRange: [8, 15],
    types: ['Volador', 'Normal', 'Hada'],
    includeRegionalForms: true,
    allowDitto: true,
    allowLegendaries: false,
    shinyRateMultiplier: 1.1,
    rarityWeights: { common: 48, uncommon: 28, rare: 16, special: 8 },
  },
  {
    id: 'archipielago-azul',
    name: 'Archipiélago Cristalino',
    icon: '🌊',
    accentColor: '#3b82f6',
    description:
      'Islotes y arrecifes accesibles por agua. Refugio de especies de Agua, Planta, Hielo y formas regionales costeras.',
    requiredHms: ['MO03 Surf'],
    entryCost: 400,
    specialPointsCost: 0,
    safariBalls: 10,
    encountersPerRun: 6,
    levelRange: [10, 18],
    types: ['Agua', 'Planta', 'Hielo'],
    includeRegionalForms: true,
    allowDitto: true,
    allowLegendaries: false,
    shinyRateMultiplier: 1.15,
    rarityWeights: { common: 45, uncommon: 30, rare: 17, special: 8 },
  },
  {
    id: 'garganta-fosil',
    name: 'Garganta y Cantera Fósil',
    icon: '🏜️',
    accentColor: '#d97706',
    description:
      'Desfiladeros volcánicos y vetas fósiles con Pokémon de Tierra, Roca y Fuego.',
    requiredHms: ['MO06 Golpe Roca'],
    entryCost: 600,
    specialPointsCost: 0,
    safariBalls: 10,
    encountersPerRun: 6,
    levelRange: [12, 20],
    types: ['Tierra', 'Roca', 'Fuego'],
    includeRegionalForms: true,
    allowDitto: false,
    allowLegendaries: false,
    shinyRateMultiplier: 1.2,
    rarityWeights: { common: 44, uncommon: 30, rare: 18, special: 8 },
  },
  {
    id: 'caverna-titan',
    name: 'Caverna del Titán',
    icon: '⚡',
    accentColor: '#6366f1',
    description:
      'Galerías subterráneas magnéticas en penumbra. Hogar de Eléctrico, Acero, Fantasma, Siniestro y Ditto.',
    requiredHms: ['MO04 Fuerza', 'MO05 Destello'],
    entryCost: 850,
    specialPointsCost: 0,
    safariBalls: 12,
    encountersPerRun: 7,
    levelRange: [15, 24],
    types: ['Eléctrico', 'Acero', 'Fantasma', 'Siniestro'],
    includeRegionalForms: true,
    allowDitto: true,
    allowLegendaries: false,
    shinyRateMultiplier: 1.3,
    rarityWeights: { common: 40, uncommon: 30, rare: 20, special: 10 },
  },
  {
    id: 'cumbres-astrales',
    name: 'Cumbres Astrales',
    icon: '🐉',
    accentColor: '#a855f7',
    description:
      'Picos helados y templos de montaña reservados a exploradores expertos: Lucha, Psíquico, Dragón, Hielo, Hada y avistamientos excepcionales.',
    requiredHms: ['MO07 Cascada', 'MO08 Treparrocas'],
    entryCost: 1200,
    specialPointsCost: 0,
    safariBalls: 12,
    encountersPerRun: 7,
    levelRange: [18, 28],
    types: ['Lucha', 'Psíquico', 'Dragón', 'Hielo', 'Hada'],
    includeRegionalForms: true,
    allowDitto: true,
    allowLegendaries: true,
    shinyRateMultiplier: 1.5,
    rarityWeights: { common: 36, uncommon: 30, rare: 22, special: 12 },
  },
  {
    id: 'santuario-legendario',
    name: 'Santuario de las Leyendas',
    icon: '👑',
    accentColor: '#f59e0b',
    description:
      'Expedición especial alimentada con Puntos Especiales (PE). Encuentros garantizados con especies Legendarias de todos los tipos.',
    requiredHms: ['MO03 Surf', 'MO07 Cascada', 'MO08 Treparrocas'],
    entryCost: 2500,
    specialPointsCost: 15,
    safariBalls: 12,
    encountersPerRun: 5,
    levelRange: [25, 35],
    types: POKEMON_TYPES,
    includeRegionalForms: false,
    allowDitto: false,
    allowLegendaries: true,
    legendaryOnly: true,
    shinyRateMultiplier: 2,
    rarityWeights: { common: 0, uncommon: 0, rare: 0, special: 100 },
  },
] as const;

export const EXPEDITION_ZONE_MAP: Readonly<Record<string, ExpeditionZone>> =
  Object.fromEntries(EXPEDITION_ZONES.map((zone) => [zone.id, zone]));

export function getExpeditionZoneById(zoneId: string): ExpeditionZone | undefined {
  return EXPEDITION_ZONE_MAP[zoneId];
}
