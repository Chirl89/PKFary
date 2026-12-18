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
 * - Si hay `inheritedBranchId`, usa su etapa final.
 * - Si la especie pertenece a una línea lineal o ya es etapa final, devuelve su etapa final.
 * - Si es una pre-evolución ramificada sin rama decidida, devuelve su `baseStageId`
 *   (grupo temporal "Sin rama" hasta evolucionar).
 */
export function getSpeciesGroupId(
  speciesId: number,
  inheritedBranchId?: number,
): number {
  if (inheritedBranchId !== undefined) {
    return resolveSingleFinalStageId(inheritedBranchId) ?? inheritedBranchId;
  }
  const singleFinal = resolveSingleFinalStageId(speciesId);
  if (singleFinal !== null) {
    return singleFinal;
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
