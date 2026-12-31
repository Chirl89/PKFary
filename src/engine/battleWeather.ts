import type { PokemonType } from '../types';

export type BattleWeatherKind = 'sun' | 'rain' | 'sandstorm' | 'snow';

export interface BattleWeatherState {
  kind: BattleWeatherKind;
  remainingSeconds: number;
  durationSeconds: number;
  tickAccumulator: number;
  sourceSide: 'player' | 'enemy' | 'dev';
}

export interface BattleWeatherMeta {
  kind: BattleWeatherKind;
  name: string;
  shortLabel: string;
  color: string;
  bgTint: string;
  logStartText: string;
  logEndText: string;
}

/** Duración estándar de un clima en combate 2D (en segundos de simulación). */
export const BATTLE_WEATHER_DURATION_SECONDS = 15;

/** Intervalo periódico de efectos climáticos (daño de arena, curación de Lluvia/Nieve, Poder Solar). */
export const BATTLE_WEATHER_TICK_INTERVAL_SECONDS = 2.5;

export const BATTLE_WEATHER_META: Readonly<Record<BattleWeatherKind, BattleWeatherMeta>> = {
  sun: {
    kind: 'sun',
    name: 'Sol Intenso',
    shortLabel: 'Sol',
    color: '#fbbf24',
    bgTint: 'rgba(251, 146, 60, 0.14)',
    logStartText: '¡El sol empezó a brillar con fuerza!',
    logEndText: 'El sol volvió a brillar con normalidad.',
  },
  rain: {
    kind: 'rain',
    name: 'Lluvia',
    shortLabel: 'Lluvia',
    color: '#60a5fa',
    bgTint: 'rgba(37, 99, 235, 0.16)',
    logStartText: '¡Empezó a llover en la arena!',
    logEndText: 'Dejó de llover.',
  },
  sandstorm: {
    kind: 'sandstorm',
    name: 'Tormenta Arena',
    shortLabel: 'Arena',
    color: '#d97706',
    bgTint: 'rgba(180, 120, 48, 0.17)',
    logStartText: '¡Se desató una tormenta de arena!',
    logEndText: 'La tormenta de arena amainó.',
  },
  snow: {
    kind: 'snow',
    name: 'Nieve',
    shortLabel: 'Nieve',
    color: '#a5f3fc',
    bgTint: 'rgba(165, 243, 252, 0.14)',
    logStartText: '¡Empezó a nevar en la arena!',
    logEndText: 'Dejó de nevar.',
  },
};

/**
 * Movimientos que invocan un clima en la arena.
 * `hail` y `snowscape` quedan unificados en `snow` (regla Gen 9).
 */
export const BATTLE_WEATHER_MOVE_SLUGS: Readonly<Record<string, BattleWeatherKind>> = {
  'sunny-day': 'sun',
  'rain-dance': 'rain',
  sandstorm: 'sandstorm',
  hail: 'snow',
  snowscape: 'snow',
  'chilly-reception': 'snow',
};

const SOLAR_MOVE_SLUGS = new Set<string>(['solar-beam', 'solar-blade']);
const RAIN_SURE_HIT_SLUGS = new Set<string>(['thunder', 'hurricane']);
const SNOW_SURE_HIT_SLUGS = new Set<string>(['blizzard']);

export function getWeatherFromMoveSlug(slug: string): BattleWeatherKind | null {
  return BATTLE_WEATHER_MOVE_SLUGS[slug] ?? null;
}

export function createWeatherState(
  kind: BattleWeatherKind,
  sourceSide: 'player' | 'enemy' | 'dev',
  durationSeconds: number = BATTLE_WEATHER_DURATION_SECONDS,
): BattleWeatherState {
  return {
    kind,
    remainingSeconds: durationSeconds,
    durationSeconds,
    tickAccumulator: 0,
    sourceSide,
  };
}

/**
 * Multiplicador de daño por clima (y sinergias solares).
 * - Sol: Fuego ×1.35, Agua ×0.65.
 * - Lluvia: Agua ×1.35, Fuego ×0.65.
 * - Rayo Solar / Cuchilla Solar: ×0.5 bajo Lluvia, Arena o Nieve.
 */
export function getWeatherDamageMultiplier(
  weather: BattleWeatherKind | null,
  moveType: PokemonType,
  moveSlug: string,
): number {
  if (!weather) return 1;
  let mult = 1;
  if (weather === 'sun') {
    if (moveType === 'Fuego') mult *= 1.35;
    else if (moveType === 'Agua') mult *= 0.65;
  } else if (weather === 'rain') {
    if (moveType === 'Agua') mult *= 1.35;
    else if (moveType === 'Fuego') mult *= 0.65;
  }
  if (weather !== 'sun' && SOLAR_MOVE_SLUGS.has(moveSlug)) {
    mult *= 0.5;
  }
  return mult;
}

/** Bajo Sol Intenso, Rayo Solar y Cuchilla Solar se disparan sin fase de carga. */
export function isChargeBypassedByWeather(
  weather: BattleWeatherKind | null,
  moveSlug: string,
): boolean {
  return weather === 'sun' && SOLAR_MOVE_SLUGS.has(moveSlug);
}

/** Sinergias de precisión 100 %: Trueno/Vendaval en Lluvia y Ventisca en Nieve. */
export function isGuaranteedAccuracyByWeather(
  weather: BattleWeatherKind | null,
  moveSlug: string,
): boolean {
  if (weather === 'rain' && RAIN_SURE_HIT_SLUGS.has(moveSlug)) return true;
  if (weather === 'snow' && SNOW_SURE_HIT_SLUGS.has(moveSlug)) return true;
  return false;
}

/**
 * Bono defensivo por clima:
 * - Tormenta de Arena: ×1.35 Def. Especial para tipo Roca.
 * - Nieve (Gen 9): ×1.35 Defensa Física para tipo Hielo.
 */
export function getWeatherDefenseMultiplier(
  weather: BattleWeatherKind | null,
  defenderTypes: readonly PokemonType[],
  isPhysical: boolean,
): number {
  if (!weather) return 1;
  if (weather === 'sandstorm' && !isPhysical && defenderTypes.includes('Roca')) {
    return 1.35;
  }
  if (weather === 'snow' && isPhysical && defenderTypes.includes('Hielo')) {
    return 1.35;
  }
  return 1;
}

/** Tipos y habilidades inmunes al daño residual de Tormenta de Arena. */
export function isImmuneToSandstormDamage(
  types: readonly PokemonType[],
  ability: string,
): boolean {
  if (types.includes('Roca') || types.includes('Tierra') || types.includes('Acero')) {
    return true;
  }
  return ability === 'Muro Mágico' || ability === 'Velo Arena' || ability === 'Ímpetu Arena';
}
