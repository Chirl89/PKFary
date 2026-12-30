import { getTypeEffectiveness } from '../data/typeChart';
import type { MoveDefinition, PokemonType } from '../types';
import { resolveBattleAttackPattern } from './battlePatterns';

export type BattleTacticalRole = 'melee' | 'kiter' | 'tank' | 'balanced';

export interface RoleProfile {
  role: BattleTacticalRole;
  preferredRange: number;
  retreatThreshold: number;
  strafeWeight: number;
}

export interface FighterRoleInput {
  stats: {
    hp: number;
    atk: number;
    def: number;
    spa: number;
    spd: number;
    spe: number;
  };
  moves: readonly MoveDefinition[];
  ppRemaining: readonly number[];
}

/**
 * Clasifica dinámicamente el rol táctico de un combatiente según su movepool activo
 * contra el rival actual y su perfil de estadísticas.
 */
export function classifyFighterRole(
  member: FighterRoleInput,
  defenderTypes: readonly PokemonType[],
): RoleProfile {
  let closeWeight = 0;
  let rangedWeight = 0;

  for (let i = 0; i < member.moves.length; i += 1) {
    const move = member.moves[i];
    if (move.category === 'status' || (member.ppRemaining[i] ?? 0) <= 0) continue;
    const eff = Math.max(0.25, getTypeEffectiveness(move.type, defenderTypes));
    const power = move.power ?? 50;
    const pattern = resolveBattleAttackPattern(move).pattern;
    const score = power * eff;

    if (
      pattern === 'fan_barrage' ||
      pattern === 'homing_orb' ||
      pattern === 'boomerang' ||
      pattern === 'ground_hazard'
    ) {
      rangedWeight += score;
    } else if (
      pattern === 'blink_strike' ||
      pattern === 'cone_breath' ||
      move.archetype2D === 'melee_dash' ||
      move.archetype2D === 'aoe_pulse'
    ) {
      closeWeight += score;
    } else {
      rangedWeight += score;
    }
  }

  const bulkScore = (member.stats.hp + member.stats.def + member.stats.spd) / 3;
  const speedScore = member.stats.spe;

  if (rangedWeight > closeWeight * 1.15) {
    return {
      role: 'kiter',
      preferredRange: 235,
      retreatThreshold: 175,
      strafeWeight: 0.52,
    };
  }

  if (bulkScore >= 96 && speedScore < 72) {
    return {
      role: 'tank',
      preferredRange: closeWeight >= rangedWeight ? 112 : 165,
      retreatThreshold: 0,
      strafeWeight: 0.28,
    };
  }

  if (closeWeight > rangedWeight * 1.1) {
    return {
      role: 'melee',
      preferredRange: 96,
      retreatThreshold: 0,
      strafeWeight: 0.44,
    };
  }

  return {
    role: 'balanced',
    preferredRange: 138,
    retreatThreshold: 0,
    strafeWeight: 0.45,
  };
}

/**
 * Predicción de trayectoria (*lead aiming*) para proyectiles rápidos.
 * Escala linealmente con `aiDifficulty` (`0..1`) sin alterar nunca el RNG.
 */
export function computeLeadAimTarget(
  shooterAlong: number,
  shooterAcross: number,
  targetAlong: number,
  targetAcross: number,
  targetVx: number,
  targetVy: number,
  projSpeed: number,
  aiDifficulty: number,
  minAlong: number,
  maxAlong: number,
  minAcross: number,
  maxAcross: number,
): { along: number; across: number } {
  const dx = targetAlong - shooterAlong;
  const dy = targetAcross - shooterAcross;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const clampedDiff = Math.max(0, Math.min(1, aiDifficulty));
  // Dificultad baja apenas predice (0.12); Campeón/Revancha predice casi perfecto (0.90)
  const leadFactor = 0.1 + clampedDiff * 0.8;
  const travelTime = Math.min(1.05, dist / Math.max(60, projSpeed));

  const predAlong = Math.max(
    minAlong,
    Math.min(maxAlong, targetAlong + targetVx * travelTime * leadFactor),
  );
  const predAcross = Math.max(
    minAcross,
    Math.min(maxAcross, targetAcross + targetVy * travelTime * leadFactor),
  );

  return { along: predAlong, across: predAcross };
}

/**
 * Calcula la dificultad táctica (`0..1`) de un combate de Liga Regional.
 * Controla precisión de *lead aiming*, cadencia del dash evasivo y disciplina de posicionamiento.
 */
export function computeLeagueAiDifficulty(params: {
  challengeKind: 'intro' | 'route' | 'gym' | 'elite' | 'rematch';
  badgesEarned: number;
  isBoss?: boolean;
  stepIndex?: number;
}): number {
  const badges = Math.max(0, Math.min(8, params.badgesEarned));
  const stepIdx = Math.max(0, params.stepIndex ?? 0);

  switch (params.challengeKind) {
    case 'intro':
      return 0.25;
    case 'route':
      return Number(Math.min(0.72, 0.36 + badges * 0.045).toFixed(2));
    case 'gym':
      return Number(
        Math.min(0.84, (params.isBoss ? 0.48 : 0.4) + badges * 0.045).toFixed(2),
      );
    case 'elite':
      return Number(Math.min(0.95, 0.85 + stepIdx * 0.025).toFixed(2));
    case 'rematch':
      return params.isBoss ? 0.98 : 0.94;
  }
}
