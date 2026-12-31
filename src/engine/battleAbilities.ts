import type { PokemonType, StatStageKey } from '../types';
import type { BattleWeatherKind } from './battleWeather';

/**
 * Registro oficial de habilidades activas en combate 2D.
 * Todos los nombres coinciden exactamente con `src/data/species.json` (WikiDex ES).
 */
export const REGISTERED_BATTLE_ABILITIES = [
  // Climáticas al entrar
  'Sequía',
  'Llovizna',
  'Chorro Arena',
  'Nevada',
  // Velocidad / potencia / curación climática
  'Clorofila',
  'Nado Rápido',
  'Ímpetu Arena',
  'Quitanieves',
  'Poder Solar',
  'Cura Lluvia',
  'Gélido',
  'Velo Arena',
  // Inmunidades / absorciones elementales
  'Levitación',
  'Absorbe Agua',
  'Absorbe Fuego',
  'Absorbe Electricidad',
  'Pararrayos',
  'Colector',
  'Herbívoro',
  'Piel Seca',
  // Defensivas / resistencia / protección
  'Sebo',
  'Ignífugo',
  'Multiescamas',
  'Escama Especial',
  'Robustez',
  'Cabeza Roca',
  'Muro Mágico',
  'Cuerpo Puro',
  'Fuerza Mental',
  // Entrada / ofensivas / contacto / tempo
  'Intimidación',
  'Espesura',
  'Mar Llamas',
  'Torrente',
  'Enjambre',
  'Agallas',
  'Potencia',
  'Energía Pura',
  'Adaptable',
  'Experto',
  'Piel Tosca',
  'Punta Acero',
  'Cuerpo Llama',
  'Electricidad Estática',
  'Punto Tóxico',
  'Impulso',
] as const;

export type RegisteredBattleAbility = (typeof REGISTERED_BATTLE_ABILITIES)[number];

/** Habilidades climáticas que invocan clima al entrar en combate o en un relevo. */
export const ENTRY_WEATHER_ABILITIES: Readonly<Record<string, BattleWeatherKind>> = {
  Sequía: 'sun',
  Llovizna: 'rain',
  'Chorro Arena': 'sandstorm',
  Nevada: 'snow',
};

export function getEntryWeatherFromAbility(ability: string): BattleWeatherKind | null {
  return ENTRY_WEATHER_ABILITIES[ability] ?? null;
}

/** Multiplicador de velocidad efectiva en combate según habilidad + clima. */
export function getAbilitySpeedMultiplier(
  ability: string,
  weather: BattleWeatherKind | null,
): number {
  if (!weather) return 1;
  if (ability === 'Clorofila' && weather === 'sun') return 1.5;
  if (ability === 'Nado Rápido' && weather === 'rain') return 1.5;
  if (ability === 'Ímpetu Arena' && weather === 'sandstorm') return 1.5;
  if (ability === 'Quitanieves' && weather === 'snow') return 1.5;
  return 1;
}

export interface AbilityWeatherTickResult {
  /** Positivo = curación (fracción de maxHp), Negativo = daño (fracción de maxHp). */
  hpFractionDelta: number;
  label: string;
}

/** Curación o desgaste periódico por habilidad durante un clima activo. */
export function getAbilityWeatherTickEffect(
  ability: string,
  weather: BattleWeatherKind | null,
): AbilityWeatherTickResult | null {
  if (!weather) return null;
  if (ability === 'Cura Lluvia' && weather === 'rain') {
    return { hpFractionDelta: 1 / 16, label: 'Cura Lluvia' };
  }
  if (ability === 'Piel Seca' && weather === 'rain') {
    return { hpFractionDelta: 1 / 16, label: 'Piel Seca' };
  }
  if (ability === 'Piel Seca' && weather === 'sun') {
    return { hpFractionDelta: -1 / 16, label: 'Piel Seca' };
  }
  if (ability === 'Gélido' && weather === 'snow') {
    return { hpFractionDelta: 1 / 16, label: 'Gélido' };
  }
  if (ability === 'Poder Solar' && weather === 'sun') {
    return { hpFractionDelta: -1 / 16, label: 'Poder Solar' };
  }
  return null;
}

export type AbilityImmunityOutcome =
  | { kind: 'immune'; ability: string }
  | { kind: 'heal'; ability: string; healFraction: number }
  | { kind: 'boost_stat'; ability: string; stat: StatStageKey; change: number }
  | { kind: 'flash_fire'; ability: string };

/**
 * Comprueba si la habilidad del defensor anula o absorbe un movimiento de cierto tipo.
 * Se evalúa antes de aplicar daño (y sirve también para que la IA evite ataques inútiles).
 */
export function checkAbilityMoveImmunity(
  defenderAbility: string,
  moveType: PokemonType,
  isStruggle: boolean,
): AbilityImmunityOutcome | null {
  if (isStruggle) return null;
  switch (defenderAbility) {
    case 'Levitación':
      return moveType === 'Tierra' ? { kind: 'immune', ability: 'Levitación' } : null;
    case 'Absorbe Agua':
      return moveType === 'Agua'
        ? { kind: 'heal', ability: 'Absorbe Agua', healFraction: 0.25 }
        : null;
    case 'Piel Seca':
      return moveType === 'Agua'
        ? { kind: 'heal', ability: 'Piel Seca', healFraction: 0.25 }
        : null;
    case 'Absorbe Electricidad':
      return moveType === 'Eléctrico'
        ? { kind: 'heal', ability: 'Absorbe Electricidad', healFraction: 0.25 }
        : null;
    case 'Absorbe Fuego':
      return moveType === 'Fuego'
        ? { kind: 'flash_fire', ability: 'Absorbe Fuego' }
        : null;
    case 'Pararrayos':
      return moveType === 'Eléctrico'
        ? { kind: 'boost_stat', ability: 'Pararrayos', stat: 'spa', change: 1 }
        : null;
    case 'Colector':
      return moveType === 'Agua'
        ? { kind: 'boost_stat', ability: 'Colector', stat: 'spa', change: 1 }
        : null;
    case 'Herbívoro':
      return moveType === 'Planta'
        ? { kind: 'boost_stat', ability: 'Herbívoro', stat: 'atk', change: 1 }
        : null;
    default:
      return null;
  }
}

export interface AbilityOffensiveContext {
  ability: string;
  moveType: PokemonType;
  isPhysical: boolean;
  power: number;
  hpRatio: number;
  hasStatus: boolean;
  weather: BattleWeatherKind | null;
  flashFireActive: boolean;
}

export interface AbilityMultiplierResult {
  multiplier: number;
  triggeredAbility: string | null;
}

/** Multiplicador ofensivo por habilidad del atacante. */
export function getAbilityOffensiveMultiplier(
  ctx: AbilityOffensiveContext,
): AbilityMultiplierResult {
  const { ability, moveType, isPhysical, power, hpRatio, hasStatus, weather, flashFireActive } =
    ctx;

  if (ability === 'Espesura' && moveType === 'Planta' && hpRatio <= 1 / 3) {
    return { multiplier: 1.5, triggeredAbility: 'Espesura' };
  }
  if (ability === 'Mar Llamas' && moveType === 'Fuego' && hpRatio <= 1 / 3) {
    return { multiplier: 1.5, triggeredAbility: 'Mar Llamas' };
  }
  if (ability === 'Torrente' && moveType === 'Agua' && hpRatio <= 1 / 3) {
    return { multiplier: 1.5, triggeredAbility: 'Torrente' };
  }
  if (ability === 'Enjambre' && moveType === 'Bicho' && hpRatio <= 1 / 3) {
    return { multiplier: 1.5, triggeredAbility: 'Enjambre' };
  }
  if ((ability === 'Potencia' || ability === 'Energía Pura') && isPhysical) {
    return { multiplier: 1.75, triggeredAbility: null };
  }
  if (ability === 'Agallas' && isPhysical && hasStatus) {
    return { multiplier: 1.5, triggeredAbility: 'Agallas' };
  }
  if (ability === 'Poder Solar' && !isPhysical && weather === 'sun') {
    return { multiplier: 1.35, triggeredAbility: null };
  }
  if (ability === 'Experto' && power <= 60) {
    return { multiplier: 1.5, triggeredAbility: null };
  }
  if (ability === 'Absorbe Fuego' && flashFireActive && moveType === 'Fuego') {
    return { multiplier: 1.35, triggeredAbility: null };
  }
  return { multiplier: 1, triggeredAbility: null };
}

/** Multiplicador de STAB (Adaptable sube 1.5 → 2.0). */
export function getAbilityStabMultiplier(ability: string, hasStab: boolean): number {
  if (!hasStab) return 1;
  return ability === 'Adaptable' ? 2.0 : 1.5;
}

/** Multiplicador defensivo sobre el daño recibido según habilidad del defensor. */
export function getAbilityDefensiveDamageMultiplier(
  defenderAbility: string,
  moveType: PokemonType,
  isPhysical: boolean,
  isFullHp: boolean,
  defenderHasStatus: boolean,
): AbilityMultiplierResult {
  if (defenderAbility === 'Sebo' && (moveType === 'Fuego' || moveType === 'Hielo')) {
    return { multiplier: 0.5, triggeredAbility: 'Sebo' };
  }
  if (defenderAbility === 'Ignífugo' && moveType === 'Fuego') {
    return { multiplier: 0.5, triggeredAbility: 'Ignífugo' };
  }
  if (defenderAbility === 'Piel Seca' && moveType === 'Fuego') {
    return { multiplier: 1.25, triggeredAbility: null };
  }
  if (defenderAbility === 'Multiescamas' && isFullHp) {
    return { multiplier: 0.5, triggeredAbility: 'Multiescamas' };
  }
  if (defenderAbility === 'Escama Especial' && isPhysical && defenderHasStatus) {
    return { multiplier: 0.67, triggeredAbility: null };
  }
  return { multiplier: 1, triggeredAbility: null };
}

/** Habilidades que protegen frente a bajadas de estadísticas del rival (ej. Intimidación). */
export function isImmuneToIntimidate(ability: string): boolean {
  return ability === 'Cuerpo Puro' || ability === 'Fuerza Mental';
}

/** Habilidades que anulan daño de retroceso (recoil). */
export function isImmuneToRecoil(ability: string): boolean {
  return ability === 'Cabeza Roca' || ability === 'Muro Mágico';
}

/** Habilidades que anulan daño indirecto (estados, arena, contacto pasivo). */
export function isImmuneToIndirectDamage(ability: string): boolean {
  return ability === 'Muro Mágico';
}

export interface ContactAbilityReaction {
  ability: string;
  recoilFraction?: number;
  inflictStatus?: 'burn' | 'paralysis' | 'poison';
  statusChance?: number;
}

/** Reacción de habilidad del defensor al recibir un ataque de contacto (`melee_dash` / `blink_strike`). */
export function getContactAbilityReaction(defenderAbility: string): ContactAbilityReaction | null {
  switch (defenderAbility) {
    case 'Piel Tosca':
      return { ability: 'Piel Tosca', recoilFraction: 1 / 10 };
    case 'Punta Acero':
      return { ability: 'Punta Acero', recoilFraction: 1 / 10 };
    case 'Cuerpo Llama':
      return { ability: 'Cuerpo Llama', inflictStatus: 'burn', statusChance: 0.25 };
    case 'Electricidad Estática':
      return {
        ability: 'Electricidad Estática',
        inflictStatus: 'paralysis',
        statusChance: 0.25,
      };
    case 'Punto Tóxico':
      return { ability: 'Punto Tóxico', inflictStatus: 'poison', statusChance: 0.25 };
    default:
      return null;
  }
}
