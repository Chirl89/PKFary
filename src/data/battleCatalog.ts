import rawMoves from './moves.json';
import rawLearnsets from './learnsets.json';
import { getSpeciesById } from './speciesCatalog';
import type {
  Evs,
  LearnsetEntry,
  LearnsetTuple,
  MoveDefinition,
  PokemonType,
} from '../types';

export const MOVES_LIST: readonly MoveDefinition[] = rawMoves as MoveDefinition[];

export const MOVE_MAP: ReadonlyMap<number, MoveDefinition> = new Map(
  MOVES_LIST.map((move) => [move.id, move]),
);

const RAW_LEARNSETS = rawLearnsets as unknown as Record<string, LearnsetTuple[]>;

const LEARNSET_CACHE = new Map<number, readonly LearnsetEntry[]>();

export function getMoveById(moveId: number): MoveDefinition | undefined {
  return MOVE_MAP.get(moveId);
}

/**
 * Devuelve el learnset completo por subida de nivel de una especie (ordenado por nivel ascendente).
 */
export function getSpeciesLearnset(speciesId: number): readonly LearnsetEntry[] {
  const cached = LEARNSET_CACHE.get(speciesId);
  if (cached) return cached;

  const tuples = RAW_LEARNSETS[String(speciesId)] ?? [];
  const entries: LearnsetEntry[] = tuples.map(([moveId, level]) => ({ moveId, level }));
  LEARNSET_CACHE.set(speciesId, entries);
  return entries;
}

/**
 * Devuelve todos los movimientos aprendibles por subida de nivel hasta `level` (inclusive).
 */
export function getLearnableMovesAtLevel(
  speciesId: number,
  level: number,
): readonly LearnsetEntry[] {
  const maxLv = Math.max(1, Math.floor(level));
  return getSpeciesLearnset(speciesId).filter((entry) => entry.level <= maxLv);
}

/**
 * Calcula una puntuación heurística determinista para seleccionar los mejores movimientos
 * de una especie a un `moveLevel` dado (priorizando STAB, potencia real, precisión y cobertura).
 */
function scoreMoveForSpecies(
  move: MoveDefinition,
  speciesTypes: readonly PokemonType[],
  preferPhysical: boolean,
): number {
  if (move.category === 'status') {
    if (move.archetype2D === 'heal') return 58;
    if (move.archetype2D === 'buff_self') return 56;
    if (move.ailment === 'paralysis' || move.ailment === 'burn' || move.ailment === 'bad_poison' || move.ailment === 'sleep') {
      return 54;
    }
    return 25;
  }

  const basePower = move.power ?? 45;
  const avgHits = move.hits ? (move.hits[0] + move.hits[1]) / 2 : 1;
  const effectivePower = basePower * avgHits;
  const accuracyFactor = (move.accuracy ?? 100) / 100;
  const stabFactor = speciesTypes.includes(move.type) ? 1.35 : 1;
  const statFit =
    (preferPhysical && move.category === 'physical') ||
    (!preferPhysical && move.category === 'special')
      ? 1.15
      : 0.92;
  const priorityBonus = move.priority > 0 ? 10 : 0;

  return effectivePower * accuracyFactor * stabFactor * statFit + priorityBonus;
}

/**
 * Selecciona determinísticamente hasta 4 movimientos óptimos del learnset por nivel de una especie
 * hasta `moveLevel`. Pensado tanto para rivales de Liga como para inicialización por defecto.
 */
export function pickDefaultMovesForSpecies(speciesId: number, moveLevel: number): number[] {
  const learnable = getLearnableMovesAtLevel(speciesId, moveLevel);
  const pool = learnable.length > 0 ? learnable : getSpeciesLearnset(speciesId).slice(0, 4);
  if (pool.length <= 4) {
    return pool.map((e) => e.moveId);
  }

  const species = getSpeciesById(speciesId);
  const speciesTypes: readonly PokemonType[] = species?.types ?? ['Normal'];
  const preferPhysical = species ? species.stats.atk >= species.stats.spa : true;

  const scored = pool
    .map((entry) => {
      const move = MOVE_MAP.get(entry.moveId);
      if (!move) return null;
      return {
        move,
        level: entry.level,
        score: scoreMoveForSpecies(move, speciesTypes, preferPhysical),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.level - a.level || a.move.id - b.move.id));

  const picked: MoveDefinition[] = [];
  const usedTypes = new Set<PokemonType>();
  let statusCount = 0;

  // 1) Elegir el mejor movimiento ofensivo (preferiblemente STAB) y buena variedad de tipos
  for (const item of scored) {
    if (picked.length >= 4) break;
    if (item.move.category === 'status') {
      if (statusCount >= 1 || picked.length === 0) continue;
      picked.push(item.move);
      statusCount += 1;
      continue;
    }
    if (usedTypes.has(item.move.type) && picked.length < 3) {
      // Reservamos variedad de cobertura si quedan más movimientos ofensivos de otro tipo
      const hasOtherType = scored.some(
        (other) =>
          other.move.category !== 'status' &&
          !usedTypes.has(other.move.type) &&
          !picked.some((p) => p.id === other.move.id),
      );
      if (hasOtherType) continue;
    }
    picked.push(item.move);
    usedTypes.add(item.move.type);
  }

  // 2) Rellenar hasta 4 si aún faltan huecos
  for (const item of scored) {
    if (picked.length >= 4) break;
    if (picked.some((p) => p.id === item.move.id)) continue;
    picked.push(item.move);
  }

  return picked.map((m) => m.id);
}

/**
 * Genera un reparto de EVs coherente con el perfil de stats base de la especie
 * respetando los límites oficiales (`≤ 252` por stat y total `≤ 510`).
 */
export function buildCompetitiveEvsForSpecies(speciesId: number, totalEvBudget: number): Evs {
  const budget = Math.max(0, Math.min(510, Math.floor(totalEvBudget)));
  const evs: Evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  if (budget === 0) return evs;

  const species = getSpeciesById(speciesId);
  const stats = species?.stats ?? { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70, total: 420 };

  const primaryOffense: 'atk' | 'spa' = stats.atk >= stats.spa ? 'atk' : 'spa';
  const secondaryStat: 'spe' | 'hp' = stats.spe >= 75 ? 'spe' : 'hp';
  const tertiaryStat: 'hp' | 'def' | 'spd' =
    secondaryStat === 'hp'
      ? stats.def >= stats.spd
        ? 'def'
        : 'spd'
      : 'hp';

  const first = Math.min(252, Math.floor(budget / 2));
  const second = Math.min(252, Math.floor((budget - first) * 0.98));
  const third = Math.min(252, budget - first - second);

  evs[primaryOffense] = first;
  evs[secondaryStat] = second;
  evs[tertiaryStat] = third;
  return evs;
}
