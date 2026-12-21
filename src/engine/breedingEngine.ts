import { getSpeciesById, SPECIES_LIST } from '../data/speciesCatalog';
import {
  NATURES,
  type Egg,
  type Ivs,
  type NatureId,
  type PokemonInstance,
  type SaveState,
  type Species,
  type SpeciesBreedingConfig,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  BOTH_SHINY_PARENTS_CHANCE,
  BREEDING_CYCLE_SECONDS,
  BREEDING_PARENT_INHERIT_CHANCE,
  INCUBATION_SECONDS,
  IV_KEYS,
  IV_MUTATION_CHANCE,
  IV_MUTATION_POSITIVE_BIAS,
  ONE_SHINY_PARENT_CHANCE,
} from './constants';
import { getGroupBacklogStats } from './habitatEngine';
import {
  clampIv,
  rollGender,
} from './pokemonFactory';
import {
  defaultRng,
  generateUid,
  pickRandom,
  randomInt,
  shuffle,
  type Rng,
} from './rng';

/** Conjunto precomputado de familias (`baseStageId`) que contienen al menos una evolución ramificada. */
const BRANCHED_FAMILIES: ReadonlySet<number> = new Set(
  SPECIES_LIST.filter((s) => s.isBranchedEvolution).map((s) => s.baseStageId),
);

export function familyHasBranchedEvolution(baseStageId: number): boolean {
  return BRANCHED_FAMILIES.has(baseStageId);
}

export function isEligibleBreeder(species: Species): boolean {
  return species.isFinalStage || species.isDitto;
}

export function canPairBreed(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
): boolean {
  if (parentA.uid === parentB.uid) return false;

  const speciesA = getSpeciesById(parentA.speciesId);
  const speciesB = getSpeciesById(parentB.speciesId);
  if (!speciesA || !speciesB) return false;

  if (!isEligibleBreeder(speciesA) || !isEligibleBreeder(speciesB)) {
    return false;
  }

  // Ditto nunca puede criar con otro Ditto
  if (speciesA.isDitto && speciesB.isDitto) {
    return false;
  }

  // Ditto + cualquier otra especie en etapa final (incluso Legendarios con ciclo extremo)
  if (speciesA.isDitto || speciesB.isDitto) {
    return true;
  }

  // Pareja estándar: misma especie en etapa final y géneros opuestos (M + F)
  if (speciesA.id !== speciesB.id) {
    return false;
  }

  return (
    (parentA.gender === 'M' && parentB.gender === 'F') ||
    (parentA.gender === 'F' && parentB.gender === 'M')
  );
}

export function findValidBreedingPairs(
  breeders: readonly PokemonInstance[],
): Array<[PokemonInstance, PokemonInstance]> {
  const pairs: Array<[PokemonInstance, PokemonInstance]> = [];
  for (let i = 0; i < breeders.length; i += 1) {
    for (let j = i + 1; j < breeders.length; j += 1) {
      if (canPairBreed(breeders[i], breeders[j])) {
        pairs.push([breeders[i], breeders[j]]);
      }
    }
  }
  return pairs;
}

export interface InheritIvsResult {
  ivs: Ivs;
  fromParentA: (keyof Ivs)[];
  fromParentB: (keyof Ivs)[];
  mutatedStat: keyof Ivs | null;
  mutationDelta: number;
}

/**
 * Herencia genética 3+3 IVs con mutación controlada:
 * - 3 stats heredados del progenitor A
 * - 3 stats heredados del progenitor B
 * - Probabilidad `IV_MUTATION_CHANCE` de mutar 1 stat (+1..+4 o -1..-2)
 */
export function inheritIvs(
  parentAIvs: Ivs,
  parentBIvs: Ivs,
  rng: Rng = defaultRng,
): InheritIvsResult {
  const shuffledKeys = shuffle(rng, IV_KEYS);
  const fromParentA = shuffledKeys.slice(0, 3);
  const fromParentB = shuffledKeys.slice(3, 6);

  const ivs: Ivs = {
    hp: 0,
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
  };

  for (const key of fromParentA) {
    ivs[key] = clampIv(parentAIvs[key]);
  }
  for (const key of fromParentB) {
    ivs[key] = clampIv(parentBIvs[key]);
  }

  let mutatedStat: keyof Ivs | null = null;
  let mutationDelta = 0;

  if (rng.next() < IV_MUTATION_CHANCE) {
    mutatedStat = pickRandom(rng, IV_KEYS);
    const isPositive = rng.next() < IV_MUTATION_POSITIVE_BIAS;
    mutationDelta = isPositive ? randomInt(rng, 1, 4) : -randomInt(rng, 1, 2);
    ivs[mutatedStat] = clampIv(ivs[mutatedStat] + mutationDelta);
  }

  return {
    ivs,
    fromParentA,
    fromParentB,
    mutatedStat,
    mutationDelta,
  };
}

/**
 * Herencia de naturaleza:
 * - 40 % del progenitor A
 * - 40 % del progenitor B
 * - 20 % aleatoria pura entre las 25 naturalezas
 */
export function inheritNature(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
  rng: Rng = defaultRng,
): NatureId {
  const roll = rng.next();

  if (roll < BREEDING_PARENT_INHERIT_CHANCE) {
    return parentA.nature;
  }

  if (roll < BREEDING_PARENT_INHERIT_CHANCE * 2) {
    return parentB.nature;
  }

  return pickRandom(rng, NATURES);
}

function mapParentAbilityToChild(
  parent: PokemonInstance,
  childSpecies: Species,
): string | null {
  const parentSpecies = getSpeciesById(parent.speciesId);
  if (!parentSpecies || parentSpecies.isDitto) {
    return null;
  }

  if (childSpecies.abilities.includes(parent.ability)) {
    return parent.ability;
  }

  const slotIndex = parentSpecies.abilities.indexOf(parent.ability);
  if (slotIndex >= 0 && slotIndex < childSpecies.abilities.length) {
    return childSpecies.abilities[slotIndex];
  }

  return null;
}

/**
 * Herencia de habilidad:
 * - Pareja estándar: 40 % progenitor A / 40 % progenitor B / 20 % aleatoria pura de la especie base
 *   (mapeando por nombre exacto o por índice de slot cuando la evolución cambia el nombre de la habilidad).
 * - Con Ditto: 40 % del progenitor de la especie / 60 % aleatoria pura de la especie base.
 */
export function inheritAbility(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
  childSpecies: Species,
  rng: Rng = defaultRng,
): string {
  if (childSpecies.abilities.length === 1) {
    return childSpecies.abilities[0];
  }

  const mappedA = mapParentAbilityToChild(parentA, childSpecies);
  const mappedB = mapParentAbilityToChild(parentB, childSpecies);
  const roll = rng.next();

  if (roll < BREEDING_PARENT_INHERIT_CHANCE) {
    return mappedA ?? pickRandom(rng, childSpecies.abilities);
  }

  if (roll < BREEDING_PARENT_INHERIT_CHANCE * 2) {
    return mappedB ?? pickRandom(rng, childSpecies.abilities);
  }

  return pickRandom(rng, childSpecies.abilities);
}

/**
 * Determina si el huevo hereda una rama evolutiva específica:
 * - Solo aplica en familias con evolución ramificada (ej. Eevee, Pichu/Pikachu -> Raichu / Raichu Alola).
 * - Si ambos padres son de la misma rama final (o 1 padre de esa rama + Ditto), hereda ese `speciesId`.
 * - Si los padres son de ramas distintas (ej. Umbreon + Espeon), devuelve `undefined`.
 */
export function resolveInheritedBranchId(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
): number | undefined {
  const speciesA = getSpeciesById(parentA.speciesId);
  const speciesB = getSpeciesById(parentB.speciesId);
  if (!speciesA || !speciesB) return undefined;

  const nonDittoParents = [speciesA, speciesB].filter((s) => !s.isDitto);
  if (nonDittoParents.length === 0) return undefined;

  const baseStageId = nonDittoParents[0].baseStageId;
  if (!familyHasBranchedEvolution(baseStageId)) {
    return undefined;
  }

  if (nonDittoParents.length === 1) {
    const only = nonDittoParents[0];
    return only.id !== baseStageId ? only.id : undefined;
  }

  const [first, second] = nonDittoParents;
  if (first.id === second.id && first.id !== baseStageId) {
    return first.id;
  }

  return undefined;
}

/**
 * Devuelve la probabilidad shiny de un huevo según cuántos progenitores son shiny:
 * - 0 progenitores shiny: 1/8192
 * - 1 progenitor shiny:   1/4096
 * - 2 progenitores shiny: 1/2048
 */
export function getBreedingShinyChance(
  parentA: Pick<PokemonInstance, 'isShiny'>,
  parentB: Pick<PokemonInstance, 'isShiny'>,
): number {
  if (parentA.isShiny && parentB.isShiny) {
    return BOTH_SHINY_PARENTS_CHANCE;
  }
  if (parentA.isShiny || parentB.isShiny) {
    return ONE_SHINY_PARENT_CHANCE;
  }
  return BASE_SHINY_CHANCE;
}

export function createEggFromParents(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
  rng: Rng = defaultRng,
): Egg {
  if (!canPairBreed(parentA, parentB)) {
    throw new Error(
      `Pareja no válida para criar: ${parentA.uid} (#${parentA.speciesId}) + ${parentB.uid} (#${parentB.speciesId}).`,
    );
  }

  const speciesA = getSpeciesById(parentA.speciesId)!;
  const speciesB = getSpeciesById(parentB.speciesId)!;
  const nonDittoSpecies = speciesA.isDitto ? speciesB : speciesA;
  const baseSpecies = getSpeciesById(nonDittoSpecies.baseStageId) ?? nonDittoSpecies;

  const { ivs } = inheritIvs(parentA.ivs, parentB.ivs, rng);
  const nature = inheritNature(parentA, parentB, rng);
  const ability = inheritAbility(parentA, parentB, baseSpecies, rng);
  const gender = rollGender(baseSpecies, rng);

  const shinyChance = getBreedingShinyChance(parentA, parentB);
  const isShiny = rng.next() < shinyChance;

  const totalTicks = INCUBATION_SECONDS[baseSpecies.growthTier];
  const inheritedBranchId = resolveInheritedBranchId(parentA, parentB);

  const egg: Egg = {
    uid: generateUid(rng, 'egg'),
    speciesId: baseSpecies.id,
    ivs,
    nature,
    ability,
    gender,
    isShiny,
    ticksRemaining: totalTicks,
    totalTicks,
    source: 'breeding',
    isLegendary: baseSpecies.isLegendary || nonDittoSpecies.isLegendary,
  };

  if (inheritedBranchId !== undefined) {
    egg.inheritedBranchId = inheritedBranchId;
  }

  return egg;
}

export interface BreedingTickResult {
  state: SaveState;
  eggsCreated: Egg[];
}

export function processBreedingTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
): BreedingTickResult {
  if (dtSeconds <= 0) {
    return { state, eggsCreated: [] };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const nextConfigs: Record<number, SpeciesBreedingConfig> = { ...state.speciesConfigs };
  const nextEggs = [...state.eggs];
  const eggsCreated: Egg[] = [];
  let configsChanged = false;

  const groupIds = Object.keys(state.speciesConfigs)
    .map(Number)
    .sort((a, b) => a - b);

  for (const groupId of groupIds) {
    const config = state.speciesConfigs[groupId];
    if (config.breederUids.length < 2) continue;

    const breeders = config.breederUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

    const pairs = findValidBreedingPairs(breeders);
    if (pairs.length === 0) continue;

    const groupSpecies = getSpeciesById(groupId);
    if (!groupSpecies) continue;
    const baseSpecies = getSpeciesById(groupSpecies.baseStageId) ?? groupSpecies;

    // 1 incubadora dedicada por línea evolutiva:
    // - Si ya hay un huevo de cría incubando (`incubating`), la pareja lo incuba y NO avanza la cría (0 %).
    // - Si el backlog alcanzó el tope (`backlog_full` / `untouchables_full`), queda detenida en 0 %.
    const backlogStats = getGroupBacklogStats(state, groupId, nextEggs);
    if (backlogStats.pauseReason !== null) {
      if ((config.breedingProgress ?? 0) !== 0) {
        nextConfigs[groupId] = {
          ...config,
          breedingProgress: 0,
        };
        configsChanged = true;
      }
      continue;
    }

    const cycleSeconds = BREEDING_CYCLE_SECONDS[baseSpecies.growthTier];
    const nextProgress = (config.breedingProgress ?? 0) + dtSeconds;

    if (nextProgress >= cycleSeconds) {
      const [parentA, parentB] = pickRandom(rng, pairs);
      const egg = createEggFromParents(parentA, parentB, rng);
      nextEggs.push(egg);
      eggsCreated.push(egg);

      // Al poner el huevo, la pareja pasa a incubarlo y el progreso de cría vuelve a 0 %
      if ((config.breedingProgress ?? 0) !== 0) {
        nextConfigs[groupId] = {
          ...config,
          breedingProgress: 0,
        };
        configsChanged = true;
      }
    } else if (nextProgress !== (config.breedingProgress ?? 0)) {
      nextConfigs[groupId] = {
        ...config,
        breedingProgress: nextProgress,
      };
      configsChanged = true;
    }
  }

  if (!configsChanged && eggsCreated.length === 0) {
    return { state, eggsCreated };
  }

  return {
    state: {
      ...state,
      eggs: nextEggs,
      speciesConfigs: nextConfigs,
    },
    eggsCreated,
  };
}
