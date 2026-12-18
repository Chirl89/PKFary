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
export const MAX_BREEDERS_PER_SPECIES = 4;
export const DEFAULT_MAX_INCUBATORS = 6;
export const MAX_HABITAT_LEVEL = 5;
export const HABITAT_CAPACITY_PER_UPGRADE = 2;
export const HABITAT_INCOME_BONUS_PER_LEVEL = 0.15;

/** Tope máximo de progreso offline por llamada a simulateTick (8 horas). */
export const MAX_OFFLINE_DT_SECONDS = 28_800;

/** Sub-paso máximo interno de simulación para mantener determinismo y evitar saltos bruscos. */
export const SIMULATION_STEP_SECONDS = 60;

export const BASE_SHINY_CHANCE = 1 / 512;
export const SHINY_PARENT_MULTIPLIER = 4;

/** Probabilidad de que un huevo mute 1 stat tras la herencia 3+3 IVs. */
export const IV_MUTATION_CHANCE = 0.25;
/** Probabilidad de que la mutación sea positiva (+1..+4) frente a negativa (-1..-2). */
export const IV_MUTATION_POSITIVE_BIAS = 0.75;

export const BREEDING_CYCLE_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 45,
  normal: 75,
  slow: 120,
  special: 160,
  legendary: 900,
};

export const INCUBATION_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 30,
  normal: 60,
  slow: 100,
  special: 140,
  legendary: 600,
};

export const LEVEL_XP_MULTIPLIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.8,
  normal: 1.0,
  slow: 1.35,
  special: 1.6,
  legendary: 2.2,
};

export const XP_PER_SECOND_HABITAT = 0.08;
export const XP_PER_SECOND_BREEDING = 0.03;

/** Umbral mínimo de satisfacción para acumular regalos de huevos de visitantes. */
export const VISITOR_GIFT_MIN_SATISFACTION = 70;
export const VISITOR_GIFT_THRESHOLD = 100;

export type ActionResult<T> =
  | { ok: true; state: T }
  | { ok: false; error: string };
