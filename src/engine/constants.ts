import type { GrowthTier, Ivs } from '../types';

export const IV_KEYS: readonly (keyof Ivs)[] = [
  'hp',
  'atk',
  'def',
  'spa',
  'spd',
  'spe',
] as const;

export const IV_MIN = 0;
export const IV_MAX = 31;
export const MAX_IV_TOTAL = IV_MAX * IV_KEYS.length; // 186

export const MAX_LEVEL = 100;
export const MAX_BREEDERS_PER_SPECIES = 2;
export const MAX_BACKLOG_PER_GROUP = 5;
export const MAX_CONCURRENT_EGGS_WHEN_BACKLOG_FULL = 1;
export const MAX_SHOP_INCUBATORS = 1;
export const DEFAULT_MAX_INCUBATORS = MAX_SHOP_INCUBATORS;
export const MAX_HABITAT_LEVEL = 10;
export const HABITAT_CAPACITY_BY_LEVEL: readonly number[] = [
  12, 18, 24, 32, 40, 50, 60, 75, 90, 100,
] as const;
export const HABITAT_CAPACITY_PER_UPGRADE = 6;
export const HABITAT_INCOME_BONUS_PER_LEVEL = 0.15;

/** Tope máximo de progreso offline por llamada a simulateTick (8 horas). */
export const MAX_OFFLINE_DT_SECONDS = 28_800;

/** Sub-paso máximo interno de simulación para mantener determinismo y evitar saltos bruscos. */
export const SIMULATION_STEP_SECONDS = 60;

/** Tasa clásica Pokémon: 1/8192 base; baja a 1/4096 solo cuando AMBOS progenitores son shiny. */
export const BASE_SHINY_CHANCE = 1 / 8192;
export const BOTH_SHINY_PARENTS_CHANCE = 1 / 4096;

/** Probabilidad de que un huevo mute 1 stat tras la herencia 3+3 IVs. */
export const IV_MUTATION_CHANCE = 0.25;
/** Probabilidad de que la mutación sea positiva (+1..+4) frente a negativa (-1..-2). */
export const IV_MUTATION_POSITIVE_BIAS = 0.75;

/** Probabilidad de heredar naturaleza/habilidad de cada progenitor (40 % A / 40 % B / 20 % aleatoria). */
export const BREEDING_PARENT_INHERIT_CHANCE = 0.4;

/** Ciclos de cría realistas en segundos (15 min fast → 6 h legendary). */
export const BREEDING_CYCLE_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 900,
  normal: 1500,
  slow: 2700,
  special: 4500,
  legendary: 21_600,
};

/** Tiempos de incubación realistas en segundos (10 min fast → 4 h legendary). */
export const INCUBATION_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 600,
  normal: 1200,
  slow: 2400,
  special: 3600,
  legendary: 14_400,
};

export const LEVEL_XP_MULTIPLIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.8,
  normal: 1.0,
  slow: 1.35,
  special: 1.6,
  legendary: 2.2,
};

/** Factor de velocidad de XP en Zona de Cría (0: los reproductores no suben de nivel mientras crían). */
export const BREEDING_XP_RATE_FACTOR = 0;

/** Umbral de progreso para que un visitante capture un Pokémon de un hábitat (segundos base). */
export const VISITOR_CAPTURE_THRESHOLD = 180;

/** Pases gratuitos para la expedición inicial (Kanto · Bosque Verde: 1 cada 4 h, máx. 6). */
export const STARTER_EXPEDITION_ZONE_ID = 'kanto-bosque-verde';
export const STARTER_EXPEDITION_PASS_RECHARGE_SECONDS = 14_400; // 4 horas
export const STARTER_EXPEDITION_MAX_PASSES = 6;
export const STARTER_EXPEDITION_INITIAL_PASSES = 2;

/** Impulso opcional de Radar Legendario en expediciones (coste en PE y multiplicador de peso). */
export const LEGENDARY_RADAR_PE_COST = 10;
export const LEGENDARY_RADAR_WEIGHT_MULTIPLIER = 5;

/** Configuración de la Tienda de Huevos estilo PokéFarm Q. */
export const EGG_SHOP_SIZE = 6;
export const EGG_SHOP_REFRESH_SECONDS = 1200; // 20 minutos
export const EGG_SHOP_MANUAL_REFRESH_COST = 250;

export type ActionResult<T> =
  | { ok: true; state: T }
  | { ok: false; error: string };
