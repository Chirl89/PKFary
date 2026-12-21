import rawSpecies from './species.json';
import type { Species } from '../types';

export const SPECIES_LIST: readonly Species[] = rawSpecies as Species[];

export const SPECIES_BY_ID: ReadonlyMap<number, Species> = new Map(
  SPECIES_LIST.map((species) => [species.id, species]),
);

export function getSpeciesById(id: number): Species | undefined {
  return SPECIES_BY_ID.get(id);
}

/**
 * Devuelve todas las etapas finales alcanzables desde `speciesId`.
 * Si ya es etapa final, devuelve `[speciesId]`.
 */
function computeReachableFinalStageIds(
  speciesId: number,
  visited: Set<number> = new Set(),
): number[] {
  if (visited.has(speciesId)) return [];
  visited.add(speciesId);

  const species = SPECIES_BY_ID.get(speciesId);
  if (!species) return [];
  if (species.isFinalStage || species.evolvesTo.length === 0) {
    return [species.id];
  }

  const finals = new Set<number>();
  for (const evo of species.evolvesTo) {
    for (const finalId of computeReachableFinalStageIds(evo.id, visited)) {
      finals.add(finalId);
    }
  }
  return Array.from(finals);
}

const SINGLE_FINAL_STAGE_MAP: ReadonlyMap<number, number | null> = new Map(
  SPECIES_LIST.map((species) => {
    const finals = computeReachableFinalStageIds(species.id);
    return [species.id, finals.length === 1 ? finals[0] : null];
  }),
);

/**
 * Devuelve el ID de etapa final única de `speciesId`, o `null` si es una
 * pre-evolución con múltiples ramas finales posibles (ej. Eevee, Pikachu, Ralts).
 */
export function resolveSingleFinalStageId(speciesId: number): number | null {
  return SINGLE_FINAL_STAGE_MAP.get(speciesId) ?? null;
}

/**
 * Resuelve la clave de grupo en PC Hub / `speciesConfigs`:
 * - Si la especie ya pertenece a una línea con etapa final única (lineal, rama
 *   intermedia ya decidida o etapa final), devuelve siempre su etapa final.
 * - Si es una pre-evolución ramificada sin rama física aún y tiene `inheritedBranchId`,
 *   usa la etapa final de esa rama heredada.
 * - Si es una pre-evolución ramificada sin rama decidida, devuelve su `baseStageId`
 *   (grupo temporal "Sin rama" hasta evolucionar).
 */
export function getSpeciesGroupId(
  speciesId: number,
  inheritedBranchId?: number,
): number {
  const singleFinal = resolveSingleFinalStageId(speciesId);
  if (singleFinal !== null) {
    return singleFinal;
  }
  if (inheritedBranchId !== undefined) {
    return resolveSingleFinalStageId(inheritedBranchId) ?? inheritedBranchId;
  }
  const species = SPECIES_BY_ID.get(speciesId);
  return species ? species.baseStageId : speciesId;
}

/** Indica si un `groupId` corresponde a un grupo temporal de pre-evolución ramificada sin rama. */
export function isUnbranchedPreEvoGroup(groupId: number): boolean {
  const species = SPECIES_BY_ID.get(groupId);
  if (!species) return false;
  return !species.isFinalStage && resolveSingleFinalStageId(groupId) === null;
}

/**
 * Profundidad evolutiva de cada especie dentro de su línea (`0` = etapa base,
 * `1` = primera evolución, `2` = segunda evolución).
 */
const EVOLUTION_STAGE_DEPTH_MAP: ReadonlyMap<number, number> = (() => {
  const depthMap = new Map<number, number>();
  const queue: Array<{ id: number; depth: number }> = [];

  for (const species of SPECIES_LIST) {
    if (species.id === species.baseStageId) {
      depthMap.set(species.id, 0);
      queue.push({ id: species.id, depth: 0 });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const { id, depth } = queue[head];
    head += 1;
    const species = SPECIES_BY_ID.get(id);
    if (!species) continue;
    for (const evo of species.evolvesTo) {
      const nextDepth = depth + 1;
      const prev = depthMap.get(evo.id);
      if (prev === undefined || nextDepth > prev) {
        depthMap.set(evo.id, nextDepth);
        queue.push({ id: evo.id, depth: nextDepth });
      }
    }
  }

  return depthMap;
})();

/**
 * Devuelve la etapa evolutiva de `speciesId`:
 * `0` para etapa base (ej. Caterpie, Pinsir), `1` para 1.ª evolución (ej. Metapod, Raichu),
 * `2` para 2.ª evolución (ej. Butterfree, Charizard).
 */
export function getEvolutionStageIndex(speciesId: number): number {
  const depth = EVOLUTION_STAGE_DEPTH_MAP.get(speciesId);
  if (depth !== undefined) {
    return depth;
  }
  const species = SPECIES_BY_ID.get(speciesId);
  if (!species) return 0;
  return species.id === species.baseStageId ? 0 : 1;
}

/** Indica si el grupo (`groupId`) tiene pre-evoluciones (es decir, no es una especie de etapa única). */
export function groupHasPreEvolutions(groupId: number): boolean {
  const species = SPECIES_BY_ID.get(groupId);
  if (!species) return false;
  return species.id !== species.baseStageId || !species.isFinalStage;
}

const GROUP_SEARCH_SPECIES_MAP: ReadonlyMap<number, readonly Species[]> = (() => {
  const map = new Map<number, Species[]>();
  const addToGroup = (groupId: number, species: Species) => {
    const list = map.get(groupId);
    if (!list) {
      map.set(groupId, [species]);
    } else if (!list.some((s) => s.id === species.id)) {
      list.push(species);
    }
  };

  for (const species of SPECIES_LIST) {
    addToGroup(getSpeciesGroupId(species.id), species);
    for (const finalId of computeReachableFinalStageIds(species.id)) {
      addToGroup(finalId, species);
    }
  }

  return map;
})();

/**
 * Devuelve todas las especies de la línea evolutiva asociadas a `groupId`
 * (pre-evoluciones + etapa final) para búsquedas por nombre o ID en Zona de Cría.
 */
export function getSearchableSpeciesForGroup(groupId: number): readonly Species[] {
  const list = GROUP_SEARCH_SPECIES_MAP.get(groupId);
  if (list && list.length > 0) return list;
  const fallback = SPECIES_BY_ID.get(groupId);
  return fallback ? [fallback] : [];
}
