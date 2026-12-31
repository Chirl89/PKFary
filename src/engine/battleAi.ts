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
    const resolved = resolveBattleAttackPattern(move);
    const pattern = resolved.pattern;
    const effArch = resolved.effectiveArchetype2D;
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
      effArch === 'melee_dash' ||
      effArch === 'aoe_pulse'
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

export interface EnemyHazardCircle {
  along: number;
  across: number;
  radius: number;
}

export interface HazardAvoidanceResult {
  mode: 'none' | 'detour' | 'escape';
  along: number;
  across: number;
}

/**
 * Evasión y rodeo real de hazards enemigos en el suelo.
 * - **Salida inmediata (`escape`)**: prioridad absoluta cuando el Pokémon pisa o roza un hazard,
 *   activa al 100 % incluso en gimnasios iniciales (Brock). Evalúa direcciones candidatas
 *   respecto a TODOS los hazards enemigos (evitando mínimos locales entre 2 hazards solapados)
 *   y, cerca de una pared, prioriza escapar bordeando a lo largo del borde libre en lugar de
 *   atascarse contra el muro.
 * - **Rodeo tangencial (`detour`)**: si el desplazamiento normal cruzaría un hazard hostil,
 *   desvía la trayectoria por la tangente más despejada para rodearlo sin entrar ni oscilar.
 */
export function computeHazardAvoidanceSteering(params: {
  fighterAlong: number;
  fighterAcross: number;
  fighterRadius: number;
  desiredAlong: number;
  desiredAcross: number;
  strafeDir: number;
  hazards: readonly EnemyHazardCircle[];
  minAlong: number;
  maxAlong: number;
  minAcross: number;
  maxAcross: number;
  aiDifficulty: number;
}): HazardAvoidanceResult {
  const {
    fighterAlong,
    fighterAcross,
    fighterRadius,
    desiredAlong,
    desiredAcross,
    strafeDir,
    hazards,
    minAlong,
    maxAlong,
    minAcross,
    maxAcross,
    aiDifficulty,
  } = params;

  if (hazards.length === 0) {
    return { mode: 'none', along: desiredAlong, across: desiredAcross };
  }

  const safetyPad = 10;
  let insideAny = false;
  let sumEscX = 0;
  let sumEscY = 0;

  for (const hz of hazards) {
    const dx = fighterAlong - hz.along;
    const dy = fighterAcross - hz.across;
    const dist = Math.hypot(dx, dy);
    const dangerR = hz.radius + fighterRadius + safetyPad;
    if (dist < dangerR) {
      insideAny = true;
      const weight = 1 + (dangerR - dist) / Math.max(12, dangerR);
      if (dist > 0.5) {
        sumEscX += (dx / dist) * weight;
        sumEscY += (dy / dist) * weight;
      } else {
        sumEscX += strafeDir * weight;
      }
    }
  }

  // 1) PRIORIDAD ABSOLUTA DE SALIDA INMEDIATA (activa en todos los niveles, incluido Brock)
  if (insideAny) {
    const baseAngle =
      Math.hypot(sumEscX, sumEscY) > 0.01
        ? Math.atan2(sumEscY, sumEscX)
        : strafeDir > 0
          ? 0
          : Math.PI;

    const nearLeft = fighterAlong - minAlong < 56;
    const nearRight = maxAlong - fighterAlong < 56;
    const nearTop = fighterAcross - minAcross < 56;
    const nearBottom = maxAcross - fighterAcross < 56;

    // 12 direcciones en abanico deterministas + las 4 cardinales de borde
    const candidateAngles: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      candidateAngles.push(baseAngle + (i * Math.PI * 2) / 12);
    }

    let bestScore = -Infinity;
    let bestDirX = Math.cos(baseAngle);
    let bestDirY = Math.sin(baseAngle);

    const probeDist = 42;
    const farProbeDist = 74;

    for (const ang of candidateAngles) {
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);

      const px = fighterAlong + ux * probeDist;
      const py = fighterAcross + uy * probeDist;
      const fx = fighterAlong + ux * farProbeDist;
      const fy = fighterAcross + uy * farProbeDist;

      // Penalizar empujar hacia fuera de la arena; cerca de pared, premiar deslizarse por el borde
      let wallPenalty = 0;
      if (px < minAlong + 4 || px > maxAlong - 4) wallPenalty += 120;
      if (py < minAcross + 4 || py > maxAcross - 4) wallPenalty += 120;
      if (fx < minAlong || fx > maxAlong) wallPenalty += 38;
      if (fy < minAcross || fy > maxAcross) wallPenalty += 38;

      let edgeEscapeBonus = 0;
      if (nearLeft || nearRight) {
        // Deslizarse a lo largo del borde vertical (eje across) para salir rápido
        edgeEscapeBonus += Math.abs(uy) * 18;
      }
      if (nearTop || nearBottom) {
        // Deslizarse a lo largo del borde horizontal (eje along) para salir rápido
        edgeEscapeBonus += Math.abs(ux) * 18;
      }

      // Evaluar despeje simultáneo frente a TODOS los hazards enemigos (resuelve 2 hazards solapados)
      let minClearance = Infinity;
      let clearCount = 0;
      for (const hz of hazards) {
        const dProbe = Math.hypot(px - hz.along, py - hz.across) - (hz.radius + fighterRadius + 6);
        const dFar = Math.hypot(fx - hz.along, fy - hz.across) - (hz.radius + fighterRadius + 6);
        const clearance = dProbe * 0.7 + dFar * 0.3;
        if (clearance < minClearance) minClearance = clearance;
        if (dProbe > 0) clearCount += 1;
      }

      // Ligera preferencia por la salida radial natural y desempate estable con `strafeDir`
      const radialAlign = ux * Math.cos(baseAngle) + uy * Math.sin(baseAngle);
      const strafeBias = (uy * strafeDir + ux * strafeDir * 0.35) * 4;

      const score =
        minClearance * 2.4 +
        clearCount * 36 +
        radialAlign * 14 +
        edgeEscapeBonus +
        strafeBias -
        wallPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestDirX = ux;
        bestDirY = uy;
      }
    }

    return { mode: 'escape', along: bestDirX, across: bestDirY };
  }

  // 2) RODEO TANGENCIAL PREVENTIVO EN TRAYECTORIA NORMAL
  const desiredMag = Math.hypot(desiredAlong, desiredAcross);
  if (desiredMag < 0.05) {
    return { mode: 'none', along: desiredAlong, across: desiredAcross };
  }

  const ux = desiredAlong / desiredMag;
  const uy = desiredAcross / desiredMag;
  const clampedDiff = Math.max(0, Math.min(1, aiDifficulty));
  const lookAhead = 62 + clampedDiff * 36;

  let blockingHazard: EnemyHazardCircle | null = null;
  let closestT = Infinity;

  for (const hz of hazards) {
    const rx = hz.along - fighterAlong;
    const ry = hz.across - fighterAcross;
    const projT = rx * ux + ry * uy;
    if (projT <= -8 || projT > lookAhead + hz.radius) continue;
    const clampedT = Math.max(0, Math.min(lookAhead, projT));
    const closestX = fighterAlong + ux * clampedT;
    const closestY = fighterAcross + uy * clampedT;
    const distToCenter = Math.hypot(closestX - hz.along, closestY - hz.across);
    const avoidR = hz.radius + fighterRadius + 14;
    if (distToCenter < avoidR && projT < closestT) {
      closestT = projT;
      blockingHazard = hz;
    }
  }

  if (!blockingHazard) {
    return { mode: 'none', along: desiredAlong, across: desiredAcross };
  }

  // Elegir entre la tangente izquierda y derecha respecto al hazard bloqueante
  const toHzX = blockingHazard.along - fighterAlong;
  const toHzY = blockingHazard.across - fighterAcross;
  const toHzDist = Math.max(1, Math.hypot(toHzX, toHzY));
  const hnx = toHzX / toHzDist;
  const hny = toHzY / toHzDist;

  // Dos tangentes (+90° y -90°) mezcladas ligeramente hacia el avance para rodear con fluidez
  const tangents: Array<[number, number, number]> = [
    [-hny * 0.88 + ux * 0.35, hnx * 0.88 + uy * 0.35, 1],
    [hny * 0.88 + ux * 0.35, -hnx * 0.88 + uy * 0.35, -1],
  ];

  let bestTanScore = -Infinity;
  let bestTanX = desiredAlong;
  let bestTanY = desiredAcross;

  for (const [txRaw, tyRaw, sign] of tangents) {
    const tMag = Math.max(0.01, Math.hypot(txRaw, tyRaw));
    const tx = txRaw / tMag;
    const ty = tyRaw / tMag;
    const px = fighterAlong + tx * 56;
    const py = fighterAcross + ty * 56;

    let penalty = 0;
    if (px < minAlong + 10 || px > maxAlong - 10) penalty += 95;
    if (py < minAcross + 10 || py > maxAcross - 10) penalty += 95;

    let minHazardClearance = Infinity;
    for (const hz of hazards) {
      const c = Math.hypot(px - hz.along, py - hz.across) - (hz.radius + fighterRadius + 10);
      if (c < minHazardClearance) minHazardClearance = c;
    }

    const alignDesired = tx * ux + ty * uy;
    const strafeBonus = sign === strafeDir ? 10 : 0;
    const score = minHazardClearance * 1.8 + alignDesired * 22 + strafeBonus - penalty;

    if (score > bestTanScore) {
      bestTanScore = score;
      bestTanX = tx;
      bestTanY = ty;
    }
  }

  return { mode: 'detour', along: bestTanX, across: bestTanY };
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
