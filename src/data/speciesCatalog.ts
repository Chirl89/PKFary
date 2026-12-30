import rawSpecies from './species.json';
import type { GrowthTier, Species, SpeciesGenderMode } from '../types';

/**
 * Ramas evolutivas secundarias desactivadas (Paso 48: reactivadas al 100 % junto con las 27 formas regionales).
 * Se conserva la exportación vacía por compatibilidad con tests/módulos externos.
 */
export const DISABLED_SECONDARY_BRANCH_IDS: ReadonlySet<number> = new Set();

/** Especies con género exclusivamente macho (solo aquellas que forman pareja cruzada). */
const MALE_ONLY_SPECIES_IDS: ReadonlySet<number> = new Set([
  32, // Nidoran♂
  33, // Nidorino
  34, // Nidoking
  107, // Hitmonchan
  128, // Tauros
  313, // Volbeat
  362, // Glalie (pareja cruzada con Froslass ♀)
  367, // Huntail (pareja cruzada con Gorebyss ♀)
  414, // Mothim (pareja cruzada con Wormadam ♀)
  475, // Gallade (pareja cruzada con Gardevoir ♀)
  677, // Rufflet
  678, // Braviary
  841, // Solgaleo
  909, // Impidimp
  910, // Morgrem
  911, // Grimmsnarl
  10023, // Braviary de Hisui (pareja cruzada con Mandibuzz ♀)
]);

/** Especies con género exclusivamente hembra (solo aquellas que forman pareja cruzada). */
const FEMALE_ONLY_SPECIES_IDS: ReadonlySet<number> = new Set([
  29, // Nidoran♀
  30, // Nidorina
  31, // Nidoqueen
  106, // Hitmonlee
  241, // Miltank
  282, // Gardevoir (pareja cruzada con Gallade ♂)
  314, // Illumise
  368, // Gorebyss (pareja cruzada con Huntail ♂)
  413, // Wormadam (pareja cruzada con Mothim ♂)
  478, // Froslass (pareja cruzada con Glalie ♂)
  679, // Vullaby
  680, // Mandibuzz
  842, // Lunala
  906, // Hatenna
  907, // Hattrem
  908, // Hatterene
]);

export interface CrossSpeciesBreedingPair {
  maleFinalId: number;
  femaleFinalId: number;
  maleBaseId: number;
  femaleBaseId: number;
}

/** Parejas de cría cruzada 1:1 (♂ ↔ ♀), también válidas con Ditto (50 % ♂ / 50 % ♀). */
export const CROSS_SPECIES_BREEDING_PAIRS: readonly CrossSpeciesBreedingPair[] = [
  { maleFinalId: 34, femaleFinalId: 31, maleBaseId: 32, femaleBaseId: 29 }, // Nidoking ↔ Nidoqueen
  { maleFinalId: 128, femaleFinalId: 241, maleBaseId: 128, femaleBaseId: 241 }, // Tauros ↔ Miltank
  { maleFinalId: 313, femaleFinalId: 314, maleBaseId: 313, femaleBaseId: 314 }, // Volbeat ↔ Illumise
  { maleFinalId: 475, femaleFinalId: 282, maleBaseId: 280, femaleBaseId: 280 }, // Gallade ↔ Gardevoir -> Ralts
  { maleFinalId: 362, femaleFinalId: 478, maleBaseId: 361, femaleBaseId: 361 }, // Glalie ↔ Froslass -> Snorunt
  { maleFinalId: 367, femaleFinalId: 368, maleBaseId: 366, femaleBaseId: 366 }, // Huntail ↔ Gorebyss -> Clamperl
  { maleFinalId: 414, femaleFinalId: 413, maleBaseId: 412, femaleBaseId: 412 }, // Mothim ↔ Wormadam -> Burmy
  { maleFinalId: 678, femaleFinalId: 680, maleBaseId: 677, femaleBaseId: 679 }, // Braviary ↔ Mandibuzz
  { maleFinalId: 10023, femaleFinalId: 680, maleBaseId: 677, femaleBaseId: 679 }, // Braviary de Hisui ↔ Mandibuzz
  { maleFinalId: 911, femaleFinalId: 908, maleBaseId: 909, femaleBaseId: 906 }, // Grimmsnarl ↔ Hatterene
  { maleFinalId: 841, femaleFinalId: 842, maleBaseId: 839, femaleBaseId: 839 }, // Solgaleo ↔ Lunala -> Cosmog
] as const;

export const TYROGUE_SPECIES_ID = 236;
export const HITMONLEE_SPECIES_ID = 106;
export const HITMONCHAN_SPECIES_ID = 107;
export const HITMONTOP_SPECIES_ID = 237;
export const TYROGUE_FINAL_IDS: ReadonlySet<number> = new Set([
  HITMONLEE_SPECIES_ID,
  HITMONCHAN_SPECIES_ID,
  HITMONTOP_SPECIES_ID,
]);

/** Los 19 Pokémon bebé oficiales: no pueden criar, permanecen en Nv. 1 y evolucionan por tiempo. */
export const BABY_SPECIES_IDS: ReadonlySet<number> = new Set([
  172, // Pichu
  173, // Cleffa
  174, // Igglybuff
  175, // Togepi
  236, // Tyrogue
  238, // Smoochum
  239, // Elekid
  240, // Magby
  298, // Azurill
  360, // Wynaut
  406, // Budew
  433, // Chingling
  438, // Bonsly
  439, // Mime Jr.
  440, // Happiny
  446, // Munchlax
  447, // Riolu
  458, // Mantyke
  898, // Toxel
]);

export function isBabySpecies(speciesId: number): boolean {
  return BABY_SPECIES_IDS.has(speciesId);
}

export const COSMOEM_SPECIES_ID = 840;
export const SOLGALEO_SPECIES_ID = 841;
export const LUNALA_SPECIES_ID = 842;

export const CLAMPERL_SPECIES_ID = 366;
export const HUNTAIL_SPECIES_ID = 367;
export const GOREBYSS_SPECIES_ID = 368;
export const BURMY_SPECIES_ID = 412;
export const WORMADAM_SPECIES_ID = 413;
export const MOTHIM_SPECIES_ID = 414;
export const KIRLIA_SPECIES_ID = 281;
export const GARDEVOIR_SPECIES_ID = 282;
export const GALLADE_SPECIES_ID = 475;
export const SNORUNT_SPECIES_ID = 361;
export const GLALIE_SPECIES_ID = 362;
export const FROSLASS_SPECIES_ID = 478;

function resolveGenderMode(species: Species): SpeciesGenderMode {
  if (!species.hasGender || species.isDitto) return 'genderless';
  if (MALE_ONLY_SPECIES_IDS.has(species.id)) return 'male_only';
  if (FEMALE_ONLY_SPECIES_IDS.has(species.id)) return 'female_only';
  return 'both';
}

export function isSpeciesDisabled(species: Pick<Species, 'id' | 'isRegionalForm'>): boolean {
  return DISABLED_SECONDARY_BRANCH_IDS.has(species.id);
}

const RAW_SPECIES_LIST = rawSpecies as Species[];
const DISABLED_IDS_SET: ReadonlySet<number> = new Set(
  RAW_SPECIES_LIST.filter(isSpeciesDisabled).map((s) => s.id),
);

/**
 * Catálogo activo de especies:
 * - Excluye las 27 formas regionales y las ramas secundarias desactivadas temporalmente.
 * - Limpia los enlaces `evolvesTo` hacia especies desactivadas y corrige el enlace erróneo
 *   `Tranquill (#570) -> Zoroark (#621)`.
 * - Recalcula `isBranchedEvolution` e `isFinalStage` sobre las evoluciones activas.
 * - Asigna `genderMode` para las especies monogénero con pareja cruzada.
 */
export const SPECIES_LIST: readonly Species[] = RAW_SPECIES_LIST
  .filter((species) => !DISABLED_IDS_SET.has(species.id))
  .map((species) => {
    let cleanedEvolvesTo = species.evolvesTo.filter((evo) => {
      if (DISABLED_IDS_SET.has(evo.id)) return false;
      // Corrige enlace anómalo heredado de ChirlGold: Tranquill (#570) -> Zoroark (#621)
      if (species.id === 570 && evo.id === 621) return false;
      return true;
    });

    // Restaura evolución legítima Zorua (#620) -> Zoroark (#621) ausente en data.js de ChirlGold
    if (species.id === 620 && !cleanedEvolvesTo.some((e) => e.id === 621)) {
      cleanedEvolvesTo = [
        ...cleanedEvolvesTo,
        { id: 621, level: 30, originalCondition: 'Nivel 30' },
      ];
    }

    const fixedBaseStageId =
      species.id === 621
        ? 620
        : DISABLED_IDS_SET.has(species.baseStageId)
          ? species.id
          : species.baseStageId;

    const isFinalStage = cleanedEvolvesTo.length === 0;
    const isBranchedEvolution = cleanedEvolvesTo.length > 1;
    const genderMode = resolveGenderMode(species);

    return {
      ...species,
      baseStageId: fixedBaseStageId,
      evolvesTo: cleanedEvolvesTo,
      isFinalStage,
      isBranchedEvolution,
      genderMode,
    };
  });

export const SPECIES_BY_ID: ReadonlyMap<number, Species> = new Map(
  SPECIES_LIST.map((species) => [species.id, species]),
);

export function getSpeciesById(id: number): Species | undefined {
  return SPECIES_BY_ID.get(id);
}

export function getSpeciesGenderMode(species: Pick<Species, 'hasGender' | 'isDitto' | 'genderMode'>): SpeciesGenderMode {
  if (species.genderMode) return species.genderMode;
  if (!species.hasGender || species.isDitto) return 'genderless';
  return 'both';
}

/** Busca la definición de pareja cruzada 1:1 para una especie (etapa final o pre-evolución de esa línea). */
export function getCrossSpeciesBreedingPair(
  speciesId: number,
): CrossSpeciesBreedingPair | undefined {
  const sp = SPECIES_BY_ID.get(speciesId);
  return CROSS_SPECIES_BREEDING_PAIRS.find(
    (pair) =>
      pair.maleFinalId === speciesId ||
      pair.femaleFinalId === speciesId ||
      (sp !== undefined &&
        (pair.maleBaseId === sp.baseStageId || pair.femaleBaseId === sp.baseStageId)),
  );
}

export function canSpeciesReach(
  fromId: number,
  targetId: number,
  visited: Set<number> = new Set(),
): boolean {
  if (fromId === targetId) return true;
  if (visited.has(fromId)) return false;
  visited.add(fromId);
  const sp = SPECIES_BY_ID.get(fromId);
  if (!sp) return false;
  for (const evo of sp.evolvesTo) {
    if (canSpeciesReach(evo.id, targetId, visited)) return true;
  }
  return false;
}

/**
 * Comprueba si dos especies pueden formar pareja entre sí:
 * - Misma especie (`Charmander + Charmander`, `Eevee + Eevee`, `Charizard + Charizard`).
 * - Misma línea evolutiva sin mezclar ramas ni formas regionales (`Charmander + Charizard`, `Pikachu + Raichu`).
 * - Pareja cruzada 1:1 de monogénero (`Nidoking/Nidoqueen` y sus pre-evoluciones, `Tauros/Miltank`, `Volbeat/Illumise`, etc.)
 *   o familia `Tyrogue` (`Hitmonlee/Hitmonchan/Hitmontop`).
 */
export function areSpeciesCrossBreedable(speciesIdA: number, speciesIdB: number): boolean {
  if (speciesIdA === speciesIdB) return true;
  if (TYROGUE_FINAL_IDS.has(speciesIdA) && TYROGUE_FINAL_IDS.has(speciesIdB)) {
    return true;
  }

  const spA = SPECIES_BY_ID.get(speciesIdA);
  const spB = SPECIES_BY_ID.get(speciesIdB);
  if (!spA || !spB) return false;

  // Parejas cruzadas 1:1 (tanto en etapa final como pre-evoluciones de la pareja cruzada)
  const isCrossPair = CROSS_SPECIES_BREEDING_PAIRS.some((pair) => {
    const aIsMaleLine =
      pair.maleFinalId === speciesIdA ||
      (pair.maleBaseId !== pair.femaleBaseId && pair.maleBaseId === spA.baseStageId);
    const aIsFemaleLine =
      pair.femaleFinalId === speciesIdA ||
      (pair.maleBaseId !== pair.femaleBaseId && pair.femaleBaseId === spA.baseStageId);
    const bIsMaleLine =
      pair.maleFinalId === speciesIdB ||
      (pair.maleBaseId !== pair.femaleBaseId && pair.maleBaseId === spB.baseStageId);
    const bIsFemaleLine =
      pair.femaleFinalId === speciesIdB ||
      (pair.maleBaseId !== pair.femaleBaseId && pair.femaleBaseId === spB.baseStageId);
    return (aIsMaleLine && bIsFemaleLine) || (aIsFemaleLine && bIsMaleLine);
  });
  if (isCrossPair) return true;

  // Mismo `baseStageId` y una etapa es ancestro/descendiente directo de la otra (sin parejas mixtas de ramas/formas regionales)
  if (spA.baseStageId === spB.baseStageId) {
    return canSpeciesReach(speciesIdA, speciesIdB) || canSpeciesReach(speciesIdB, speciesIdA);
  }

  return false;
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

const LINE_MAX_FINAL_BST_MAP: ReadonlyMap<number, number> = new Map(
  SPECIES_LIST.map((species) => {
    const finals = computeReachableFinalStageIds(species.id);
    let maxBst = species.stats.total;
    for (const finalId of finals) {
      const finalSp = SPECIES_BY_ID.get(finalId);
      if (finalSp && finalSp.stats.total > maxBst) {
        maxBst = finalSp.stats.total;
      }
    }
    return [species.id, maxBst];
  }),
);

/**
 * Clasificación unificada en 5 niveles basada en el BST de la etapa final más alta:
 * - `fast` (Común): BST final < 435
 * - `normal` (Poco común): 435 <= BST final < 520 (incl. formas regionales equivalentes)
 * - `slow` (Raro): 520 <= BST final < 580 (Iniciales, Eeveeluciones, Snorlax, Lapras, etc.)
 * - `special` (Especial): BST final >= 580 (Pseudo-legendarios 600, Paradojas élite) o Ditto
 * - `legendary` (Legendario): Legendarios y Singulares
 */
const LINE_GROWTH_TIER_MAP: ReadonlyMap<number, GrowthTier> = new Map(
  SPECIES_LIST.map((species) => {
    if (species.isLegendary) return [species.id, 'legendary' as GrowthTier];
    if (species.isDitto) return [species.id, 'special' as GrowthTier];
    const maxBst = LINE_MAX_FINAL_BST_MAP.get(species.id) ?? species.stats.total;
    if (maxBst >= 580) return [species.id, 'special' as GrowthTier];
    if (maxBst >= 520) return [species.id, 'slow' as GrowthTier];
    if (maxBst >= 435) return [species.id, 'normal' as GrowthTier];
    return [species.id, 'fast' as GrowthTier];
  }),
);

/**
 * Devuelve el `growthTier` efectivo de la línea evolutiva de `speciesId`
 * (evaluado sobre su etapa final más alta para que cría/incubación y rarezas
 * reflejen la potencia real de la línea y no el BST bajo de la etapa base).
 */
export function getLineGrowthTier(speciesId: number): GrowthTier {
  const cached = LINE_GROWTH_TIER_MAP.get(speciesId);
  if (cached) return cached;
  return SPECIES_BY_ID.get(speciesId)?.growthTier ?? 'normal';
}

/** Devuelve el BST máximo de las etapas finales alcanzables desde `speciesId`. */
export function getLineMaxFinalBst(speciesId: number): number {
  const cached = LINE_MAX_FINAL_BST_MAP.get(speciesId);
  if (cached !== undefined) return cached;
  return SPECIES_BY_ID.get(speciesId)?.stats.total ?? 300;
}

const SINGLE_FINAL_STAGE_MAP: ReadonlyMap<number, number | null> = new Map(
  SPECIES_LIST.map((species) => {
    const finals = computeReachableFinalStageIds(species.id);
    return [species.id, finals.length === 1 ? finals[0] : null];
  }),
);

/**
 * Devuelve el ID de etapa final única de `speciesId`, o `null` si es una
 * pre-evolución con múltiples ramas finales posibles (ej. Eevee, Tyrogue, Cosmoem).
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
