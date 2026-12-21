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
  6, 12, 20, 30, 42, 55, 68, 80, 90, 100,
] as const;
export const HABITAT_CAPACITY_PER_UPGRADE = 6;
export const HABITAT_INCOME_BONUS_PER_LEVEL = 0.15;

/** Factor de escala global de la economía en ₽ (10 = resolución ×10 respecto a v0.8–v0.34). */
export const ECONOMY_SCALE = 10;
/** Dinero inicial en ₽ de una partida nueva. */
export const INITIAL_MONEY = 150 * ECONOMY_SCALE;

/**
 * Coste progresivo de desbloqueo de hábitats según el número de hábitats ya
 * desbloqueados (del 2.º al 18.º), totalmente independiente del tipo elegido.
 */
export const HABITAT_UNLOCK_COSTS: readonly number[] = [
  2000, 3200, 4800, 7000, 9500, 12500, 16000, 20000, 25000, 31000, 38000, 46000,
  56000, 68000, 82000, 98000, 120000,
] as const;

/**
 * Coste uniforme de mejora de área por nivel (Nv. 1→2 hasta Nv. 9→10),
 * calibrado a la economía por capturas de visitantes.
 */
export const HABITAT_UPGRADE_COSTS: readonly number[] = [
  2500, 4500, 7500, 12000, 18500, 28000, 41000, 58000, 80000,
] as const;

/** Tope máximo de progreso offline por llamada a simulateTick (8 horas). */
export const MAX_OFFLINE_DT_SECONDS = 28_800;

/** Sub-paso máximo interno de simulación para mantener determinismo y evitar saltos bruscos. */
export const SIMULATION_STEP_SECONDS = 60;

/** Tasa shiny: 1/8192 base, 1/4096 con 1 progenitor shiny y 1/2048 con ambos progenitores shiny. */
export const BASE_SHINY_CHANCE = 1 / 8192;
export const ONE_SHINY_PARENT_CHANCE = 1 / 4096;
export const BOTH_SHINY_PARENTS_CHANCE = 1 / 2048;

/** Número de IVs heredados exactamente de cada progenitor (2 de A + 2 de B; los 2 restantes oscilan). */
export const IV_INHERITED_PER_PARENT = 2;
/** Probabilidad de que cada stat variable oscile respecto al progenitor base (50 % exacto / 25 % sube / 25 % baja). */
export const IV_VARIATION_CHANCE = 0.5;
/** Magnitud máxima de oscilación (±5 IVs) en los 2 stats variables. */
export const IV_VARIATION_MAX_DELTA = 5;

/** Probabilidad de heredar naturaleza/habilidad de cada progenitor (40 % A / 40 % B / 20 % aleatoria). */
export const BREEDING_PARENT_INHERIT_CHANCE = 0.4;

/** Ciclos de cría ágiles en segundos (8 min fast → 4 h legendary). */
export const BREEDING_CYCLE_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 480,
  normal: 840,
  slow: 1500,
  special: 2400,
  legendary: 14_400,
};

/** Tiempos de incubación ágiles en segundos (5 min fast → 3 h legendary). */
export const INCUBATION_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 300,
  normal: 600,
  slow: 1200,
  special: 1800,
  legendary: 10_800,
};

export const LEVEL_XP_MULTIPLIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.8,
  normal: 1.0,
  slow: 1.35,
  special: 1.6,
  legendary: 2.2,
};

/** Factor de velocidad de XP en Zona de Cría (1: los reproductores suben de nivel al mismo ritmo que en PC/Hábitat). */
export const BREEDING_XP_RATE_FACTOR = 1;

/** Probabilidades base de captura por Safari Ball (compartidas entre jugador y visitantes). */
export const BASE_CATCH_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.56,
  normal: 0.44,
  slow: 0.34,
  special: 0.24,
  legendary: 0.14,
};

/** Probabilidades base de huida tras fallar una Safari Ball (compartidas entre jugador y visitantes). */
export const BASE_FLEE_BY_RARITY: Readonly<
  Record<'common' | 'uncommon' | 'rare' | 'special', number>
> = {
  common: 0.14,
  uncommon: 0.18,
  rare: 0.23,
  special: 0.28,
};

/** Intervalo base de llegada de un visitante al Safari (15 min base, modulado por felicidad, población y ocupación). */
export const VISITOR_ARRIVAL_BASE_SECONDS = 900;
/** Ocupación objetivo por hábitat del termostato de visitantes (55 %, rango 50–60 %). */
export const VISITOR_TARGET_OCCUPANCY = 0.55;
/** Suelo mínimo de intervalo entre visitantes (segundos) para estabilidad en endgame masivo. */
export const MIN_VISITOR_ARRIVAL_SECONDS = 2;
/** Alias retrocompatible del umbral de progreso de visita. */
export const VISITOR_CAPTURE_THRESHOLD = VISITOR_ARRIVAL_BASE_SECONDS;
/** Techos globales absolutos para el cálculo de Felicidad del Safari (0..100). */
export const SATISFACTION_HABITATS_CAP = 18;
export const SATISFACTION_POPULATION_CAP = 1000;
export const SATISFACTION_VARIETY_CAP = 1000;
export const SATISFACTION_SPECIALS_CAP = 50;
/** Número de Safari Balls que trae cada visitante al entrar al Safari. */
export const VISITOR_SAFARI_BALLS = 10;
/** Número máximo de encuentros por visita al Safari (paridad con expediciones). */
export const VISITOR_MAX_ENCOUNTERS = 6;
/** Número estándar de Safari Balls y encuentros en todas las expediciones. */
export const EXPEDITION_SAFARI_BALLS = 10;
export const EXPEDITION_ENCOUNTERS_PER_RUN = 6;
/** Tasa de entrada fija escalada por variedad de especies exhibidas (10 ₽ → 200 ₽ sobre 1.000 especies). */
export const VISITOR_ENTRY_FEE_MIN = 10;
export const VISITOR_ENTRY_FEE_MAX = 200;
export const VISITOR_ENTRY_FEE_VARIETY_CAP = 1000;
/** Número máximo de registros por lista en el historial de capturas de cada hábitat. */
export const MAX_HABITAT_CAPTURE_HISTORY = 10;

/** Pases gratuitos válidos para cualquier zona desbloqueada (1 cada 4 h, máx. 6). */
export const STARTER_EXPEDITION_PASS_RECHARGE_SECONDS = 14_400; // 4 horas
export const STARTER_EXPEDITION_MAX_PASSES = 6;
export const STARTER_EXPEDITION_INITIAL_PASSES = 2;

/** Impulso opcional de Radar Legendario en expediciones (coste en PE y multiplicador de peso). */
export const LEGENDARY_RADAR_PE_COST = 10;
export const LEGENDARY_RADAR_WEIGHT_MULTIPLIER = 5;

/** Impulso opcional con PE para buscar pareja de una especie en expediciones. */
export const MATE_SEARCH_PE_COST = 5;
export const MATE_SEARCH_SPECIES_CHANCE = 0.45;
export const MATE_SEARCH_GENDER_CHANCE = 0.85;

/** Configuración de la Tienda de Huevos estilo PokéFarm Q. */
export const EGG_SHOP_SIZE = 6;
export const EGG_SHOP_REFRESH_SECONDS = 1200; // 20 minutos
export const EGG_SHOP_MANUAL_REFRESH_COST = 2500;

export type ActionResult<T> =
  | { ok: true; state: T }
  | { ok: false; error: string };
