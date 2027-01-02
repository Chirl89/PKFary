import {
  getMaxUnlockedRegionOrder,
  getRegionOrder,
  getSpeciesRegionId,
} from '../data/regions';
import {
  areSpeciesCrossBreedable,
  getCrossSpeciesBreedingPair,
  getLineGrowthTier,
  getSpeciesById,
  isBabySpecies,
  SPECIES_LIST,
  TYROGUE_SPECIES_ID,
} from '../data/speciesCatalog';
import {
  NATURES,
  type BreedingZoneItemId,
  type BreedingZoneState,
  type Egg,
  type HabitatId,
  type Ivs,
  type LeagueProgressState,
  type NatureId,
  type PokemonInstance,
  type SaveState,
  type SpecialBreedingItemId,
  type Species,
  type SpeciesBreedingConfig,
  type ZoneBreedingSpecialItemId,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  BOTH_SHINY_PARENTS_CHANCE,
  BREEDING_ABILITY_PARENT_INHERIT_CHANCE,
  BREEDING_AFFINITY_RATIO,
  BREEDING_BASE_INHERITED_IVS,
  BREEDING_CYCLE_SECONDS,
  BREEDING_NATURE_PARENT_INHERIT_CHANCE,
  BREEDING_PRODUCTION_RATIO,
  DESTINY_KNOT_INHERITED_IVS,
  INCUBATORS_PER_BREEDING_ZONE,
  INCUBATION_SECONDS,
  IV_KEYS,
  IV_MAX,
  IV_MIN,
  MAX_BACKLOG_PER_GROUP,
  ONE_SHINY_PARENT_CHANCE,
  OVAL_CHARM_INCUBATION_FACTOR,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
} from './constants';
import {
  computeBreedingPairKey,
  getBreederEquippedSpecialItemId,
  getHabitatBreedingZones,
  resolveEffectiveZoneSettings,
  zoneHasEquippedSpecialItem,
} from './breedingZoneEngine';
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
  return !isBabySpecies(species.id);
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

  // Pareja estándar o cruzada (ej. Nidoking/Nidoqueen, Tauros/Miltank, familia Tyrogue, Solgaleo/Lunala)
  if (!areSpeciesCrossBreedable(speciesA.id, speciesB.id)) {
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
  randomStats: (keyof Ivs)[];
}

/**
 * Herencia genética de IVs estilo Gen 6–9 (WikiDex):
 * - Sin Lazo Destino: se eligen 3 estadísticas al azar (sin repetir) y cada una hereda
 *   el IV del progenitor A o del B al 50/50; las 3 restantes se generan aleatorias en 0..31.
 * - Con Lazo Destino (`inheritedCount = 5`): se heredan 5 estadísticas al azar entre ambos
 *   progenitores (50/50 por estadística) y la 1 restante se genera aleatoria en 0..31.
 */
export function inheritIvs(
  parentAIvs: Ivs,
  parentBIvs: Ivs,
  rng: Rng = defaultRng,
  inheritedCount: number = BREEDING_BASE_INHERITED_IVS,
): InheritIvsResult {
  const safeCount = Math.max(0, Math.min(IV_KEYS.length, Math.floor(inheritedCount)));
  const shuffledKeys = shuffle(rng, IV_KEYS);
  const inheritedKeys = shuffledKeys.slice(0, safeCount);
  const randomStats = shuffledKeys.slice(safeCount);

  const fromParentA: (keyof Ivs)[] = [];
  const fromParentB: (keyof Ivs)[] = [];

  const ivs: Ivs = {
    hp: 0,
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
  };

  for (const key of inheritedKeys) {
    if (rng.next() < 0.5) {
      ivs[key] = clampIv(parentAIvs[key]);
      fromParentA.push(key);
    } else {
      ivs[key] = clampIv(parentBIvs[key]);
      fromParentB.push(key);
    }
  }

  for (const key of randomStats) {
    ivs[key] = randomInt(rng, IV_MIN, IV_MAX);
  }

  return {
    ivs,
    fromParentA,
    fromParentB,
    randomStats,
  };
}

/**
 * Herencia de naturaleza:
 * - Sin Piedra Eterna: 20 % progenitor A / 20 % progenitor B / 60 % aleatoria pura (25 naturalezas).
 * - Con Piedra Eterna en A (`'A'`): 100 % progenitor A.
 * - Con Piedra Eterna en B (`'B'`): 100 % progenitor B.
 * - Con Piedra Eterna en ambos (`'both'` o legacy `true`): 50 % progenitor A / 50 % progenitor B.
 */
export function inheritNature(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
  rng: Rng = defaultRng,
  everstone: boolean | 'A' | 'B' | 'both' = false,
): NatureId {
  if (everstone === 'A') {
    return parentA.nature;
  }
  if (everstone === 'B') {
    return parentB.nature;
  }

  const roll = rng.next();

  if (everstone === true || everstone === 'both') {
    return roll < 0.5 ? parentA.nature : parentB.nature;
  }

  if (roll < BREEDING_NATURE_PARENT_INHERIT_CHANCE) {
    return parentA.nature;
  }

  if (roll < BREEDING_NATURE_PARENT_INHERIT_CHANCE * 2) {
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

  if (roll < BREEDING_ABILITY_PARENT_INHERIT_CHANCE) {
    return mappedA ?? pickRandom(rng, childSpecies.abilities);
  }

  if (roll < BREEDING_ABILITY_PARENT_INHERIT_CHANCE * 2) {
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
  // Tyrogue (40/40/10/10) y Cosmog/Cosmoem (hora del día) no fijan rama heredada
  if (baseStageId === TYROGUE_SPECIES_ID || baseStageId === 839) {
    return undefined;
  }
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

/**
 * Resuelve la especie más temprana desbloqueada de una línea evolutiva a partir de `startSpeciesId`,
 * respetando el bloqueo regional (`maxRegionOrder`).
 * - Si `startSpeciesId` ya está desbloqueado, devuelve `[startSpeciesId]`.
 * - Si es un bebé de región aún bloqueada (ej. Pichu en Kanto, Munchlax en Kanto, Tyrogue en Kanto),
 *   avanza por `evolvesTo` hasta la primera capa con especies desbloqueadas (ej. `[Pikachu]`, `[Snorlax]`, `[Hitmonchan, Hitmonlee]`).
 */
export function resolveEarliestUnlockedEggSpeciesIds(
  startSpeciesId: number,
  maxRegionOrder: number,
): number[] {
  const startSp = getSpeciesById(startSpeciesId);
  if (!startSp) return [startSpeciesId];
  if (getRegionOrder(getSpeciesRegionId(startSp)) <= maxRegionOrder) {
    return [startSpeciesId];
  }

  let frontier: number[] = [startSpeciesId];
  const visited = new Set<number>([startSpeciesId]);

  while (frontier.length > 0) {
    const nextLayer: number[] = [];
    const unlockedInNext: number[] = [];
    for (const id of frontier) {
      const sp = getSpeciesById(id);
      if (!sp) continue;
      for (const evo of sp.evolvesTo) {
        if (visited.has(evo.id)) continue;
        visited.add(evo.id);
        const targetSp = getSpeciesById(evo.id);
        if (!targetSp) continue;
        if (getRegionOrder(getSpeciesRegionId(targetSp)) <= maxRegionOrder) {
          unlockedInNext.push(evo.id);
        } else {
          nextLayer.push(evo.id);
        }
      }
    }
    if (unlockedInNext.length > 0) {
      return unlockedInNext;
    }
    frontier = nextLayer;
  }

  return [startSpeciesId];
}

export interface BreederEquippedItemsInput {
  parentAItem?: SpecialBreedingItemId | ZoneBreedingSpecialItemId | null;
  parentBItem?: SpecialBreedingItemId | ZoneBreedingSpecialItemId | null;
}

export function createEggFromParents(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
  rng: Rng = defaultRng,
  equippedItemOrPair?: BreedingZoneItemId | BreederEquippedItemsInput | null,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): Egg {
  if (!canPairBreed(parentA, parentB)) {
    throw new Error(
      `Pareja no válida para criar: ${parentA.uid} (#${parentA.speciesId}) + ${parentB.uid} (#${parentB.speciesId}).`,
    );
  }

  const speciesA = getSpeciesById(parentA.speciesId)!;
  const speciesB = getSpeciesById(parentB.speciesId)!;
  const nonDittoSpecies = speciesA.isDitto ? speciesB : speciesA;
  const maxRegionOrder =
    discoveredSpeciesIds !== undefined
      ? getMaxUnlockedRegionOrder(discoveredSpeciesIds, leagueProgress)
      : 8;

  // Resolución de cría cruzada (ej. Nidoking/Nidoqueen, Tauros/Miltank, incluso con Ditto)
  // filtrada por bloqueo regional: si una especie del par pertenece a una región aún bloqueada
  // (p. ej. Miltank en Kanto con Tauros + Ditto), solo salen los candidatos desbloqueados.
  const crossPair = getCrossSpeciesBreedingPair(nonDittoSpecies.id);
  let baseSpecies: Species;
  let gender: ReturnType<typeof rollGender>;
  if (crossPair && crossPair.maleBaseId !== crossPair.femaleBaseId) {
    const maleCandidates = resolveEarliestUnlockedEggSpeciesIds(crossPair.maleBaseId, maxRegionOrder).filter(
      (id) => {
        const sp = getSpeciesById(id);
        return sp !== undefined && getRegionOrder(getSpeciesRegionId(sp)) <= maxRegionOrder;
      },
    );
    const femaleCandidates = resolveEarliestUnlockedEggSpeciesIds(crossPair.femaleBaseId, maxRegionOrder).filter(
      (id) => {
        const sp = getSpeciesById(id);
        return sp !== undefined && getRegionOrder(getSpeciesRegionId(sp)) <= maxRegionOrder;
      },
    );

    const maleValid = maleCandidates.length > 0;
    const femaleValid = femaleCandidates.length > 0;
    let chosenBaseId: number;
    if (maleValid && femaleValid) {
      const pickMale = rng.next() < 0.5;
      chosenBaseId = pickRandom(rng, pickMale ? maleCandidates : femaleCandidates);
    } else if (maleValid) {
      chosenBaseId = pickRandom(rng, maleCandidates);
    } else if (femaleValid) {
      chosenBaseId = pickRandom(rng, femaleCandidates);
    } else {
      chosenBaseId = nonDittoSpecies.baseStageId;
    }
    baseSpecies =
      getSpeciesById(chosenBaseId) ?? getSpeciesById(nonDittoSpecies.baseStageId) ?? nonDittoSpecies;
    gender = rollGender(baseSpecies, rng);
  } else {
    const unlockedBaseIds = resolveEarliestUnlockedEggSpeciesIds(
      nonDittoSpecies.baseStageId,
      maxRegionOrder,
    );
    const chosenBaseId =
      unlockedBaseIds.length === 1 ? unlockedBaseIds[0] : pickRandom(rng, unlockedBaseIds);
    baseSpecies =
      getSpeciesById(chosenBaseId) ?? getSpeciesById(nonDittoSpecies.baseStageId) ?? nonDittoSpecies;
    gender = rollGender(baseSpecies, rng);
  }

  const isPairObj =
    equippedItemOrPair !== null &&
    equippedItemOrPair !== undefined &&
    typeof equippedItemOrPair === 'object';
  const itemA = isPairObj ? (equippedItemOrPair.parentAItem ?? null) : null;
  const itemB = isPairObj ? (equippedItemOrPair.parentBItem ?? null) : null;
  const legacySingleItem = !isPairObj ? (equippedItemOrPair ?? null) : null;

  const hasDestinyKnot =
    legacySingleItem === 'lazo_destino' ||
    itemA === 'lazo_destino' ||
    itemB === 'lazo_destino';
  const hasOvalCharm =
    legacySingleItem === 'amuleto_oval' ||
    itemA === 'amuleto_oval' ||
    itemB === 'amuleto_oval';
  const everstoneMode: boolean | 'A' | 'B' | 'both' = isPairObj
    ? itemA === 'piedra_eterna' && itemB === 'piedra_eterna'
      ? 'both'
      : itemA === 'piedra_eterna'
        ? 'A'
        : itemB === 'piedra_eterna'
          ? 'B'
          : false
    : legacySingleItem === 'piedra_eterna';

  const inheritedIvsCount = hasDestinyKnot
    ? DESTINY_KNOT_INHERITED_IVS
    : BREEDING_BASE_INHERITED_IVS;
  const { ivs } = inheritIvs(parentA.ivs, parentB.ivs, rng, inheritedIvsCount);
  const nature = inheritNature(parentA, parentB, rng, everstoneMode);
  const ability = inheritAbility(parentA, parentB, baseSpecies, rng);

  const shinyChance = getBreedingShinyChance(parentA, parentB);
  const isShiny = rng.next() < shinyChance;

  const lineGrowthTier = getLineGrowthTier(nonDittoSpecies.id);
  const baseIncubationTicks = INCUBATION_SECONDS[lineGrowthTier];
  const totalTicks = hasOvalCharm
    ? Math.max(1, Math.round(baseIncubationTicks * OVAL_CHARM_INCUBATION_FACTOR))
    : baseIncubationTicks;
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
  const nextHabitats = { ...state.habitats };
  const nextConfigs: Record<number, SpeciesBreedingConfig> = { ...state.speciesConfigs };
  const nextEggs = [...state.eggs];
  const eggsCreated: Egg[] = [];
  let habitatsChanged = false;
  let configsChanged = false;

  // 1. Zonas de Cría por hábitat (esquema v2: Afinidad 60 % + Cría 40 % y 2 incubadoras fijas por zona)
  const habitatIds = (Object.keys(state.habitats) as HabitatId[]).sort();
  for (const habitatId of habitatIds) {
    const habitat = state.habitats[habitatId];
    if (!habitat?.unlocked) continue;
    const zones = getHabitatBreedingZones(habitat);
    let zonesChanged = false;

    const nextZones: BreedingZoneState[] = zones.map((zone) => {
      if (zone.groupId === null || zone.breederUids.length < 2) {
        return zone;
      }

      const breeders = zone.breederUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));
      const pairs = findValidBreedingPairs(breeders);
      if (pairs.length === 0) {
        return zone;
      }

      const groupSpecies = getSpeciesById(zone.groupId);
      if (!groupSpecies) return zone;

      // Comprobar pausas: 2 incubadoras fijas de esta zona llenas o rancho de la zona lleno
      const effectiveSettings = resolveEffectiveZoneSettings(state, habitat.id, zone).settings;
      const queueMons = zone.queueUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p));
      const untouchableCount = queueMons.filter(
        (m) => m.isShiny && !effectiveSettings.autoReleaseShinies,
      ).length;

      const isQueuePaused =
        (!effectiveSettings.autoRelease && queueMons.length >= MAX_BACKLOG_PER_GROUP) ||
        (effectiveSettings.autoRelease && untouchableCount >= MAX_BACKLOG_PER_GROUP);
      const zoneEggsCount = nextEggs.filter(
        (egg) => egg.source === 'breeding' && egg.breedingZoneId === zone.id,
      ).length;
      const areIncubatorsFull = zoneEggsCount >= INCUBATORS_PER_BREEDING_ZONE;

      const [parentA, parentB] = pairs[0];
      const hasDitto =
        Boolean(getSpeciesById(parentA.speciesId)?.isDitto) ||
        Boolean(getSpeciesById(parentB.speciesId)?.isDitto);
      const pairKey = computeBreedingPairKey(zone.breederUids);
      const affinityReady =
        !hasDitto && zone.affinityEstablished && zone.affinityPairKey === pairKey;

      const fullCycleSeconds = BREEDING_CYCLE_SECONDS[getLineGrowthTier(groupSpecies.id)];
      const affinityDuration = fullCycleSeconds * BREEDING_AFFINITY_RATIO;
      const breedingDuration = fullCycleSeconds * BREEDING_PRODUCTION_RATIO;

      const speedMultiplier = zoneHasEquippedSpecialItem(zone, 'campana_alivio')
        ? SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER
        : 1;
      const effectiveDt = dtSeconds * speedMultiplier;
      const currentProgress = zone.breedingProgress ?? 0;

      // Si el Rancho está bloqueado (lleno / intocables / esperando evo), la afinidad sigue
      // avanzando hasta completarse, pero se detiene la gestación de huevos.
      if (isQueuePaused) {
        if (affinityReady) {
          return zone;
        }
        if (currentProgress >= affinityDuration) {
          if (!hasDitto) {
            zonesChanged = true;
            return {
              ...zone,
              breedingProgress: 0,
              affinityEstablished: true,
              affinityPairKey: pairKey,
            };
          }
          return zone;
        }
        const nextAffinityProgress = Math.min(affinityDuration, currentProgress + effectiveDt);
        if (nextAffinityProgress >= affinityDuration && !hasDitto) {
          zonesChanged = true;
          return {
            ...zone,
            breedingProgress: 0,
            affinityEstablished: true,
            affinityPairKey: pairKey,
          };
        }
        if (nextAffinityProgress !== currentProgress) {
          zonesChanged = true;
          return {
            ...zone,
            breedingProgress: nextAffinityProgress,
          };
        }
        return zone;
      }

      const requiredSeconds = affinityReady ? breedingDuration : fullCycleSeconds;
      const nextProgress = currentProgress + effectiveDt;

      if (nextProgress >= requiredSeconds) {
        // Si las incubadoras siguen llenas justo al terminar de gestar el huevo (100 %),
        // retenemos el progreso al 100 % para depositar el huevo en cuanto se libere un hueco.
        if (areIncubatorsFull) {
          if (!affinityReady && !hasDitto) {
            zonesChanged = true;
            return {
              ...zone,
              breedingProgress: breedingDuration,
              affinityEstablished: true,
              affinityPairKey: pairKey,
            };
          }
          if (currentProgress !== requiredSeconds) {
            zonesChanged = true;
            return {
              ...zone,
              breedingProgress: requiredSeconds,
            };
          }
          return zone;
        }

        const egg = createEggFromParents(
          parentA,
          parentB,
          rng,
          {
            parentAItem: getBreederEquippedSpecialItemId(zone, parentA.uid, state.pokemon),
            parentBItem: getBreederEquippedSpecialItemId(zone, parentB.uid, state.pokemon),
          },
          state.discoveredSpeciesIds,
          state.leagueProgress,
        );
        egg.habitatId = habitatId;
        egg.breedingZoneId = zone.id;
        nextEggs.push(egg);
        eggsCreated.push(egg);
        zonesChanged = true;

        const nextAffinityEstablished = !hasDitto;
        const nextCycleCap = nextAffinityEstablished ? breedingDuration : fullCycleSeconds;
        const leftoverProgress = Math.max(0, nextProgress - requiredSeconds);
        const carriedProgress =
          nextCycleCap > 1 ? Math.min(leftoverProgress, nextCycleCap - 1) : 0;

        return {
          ...zone,
          breedingProgress: carriedProgress,
          // Parejas naturales conservan la afinidad tras completar el primer ciclo; Ditto nunca.
          affinityEstablished: nextAffinityEstablished,
          affinityPairKey: nextAffinityEstablished ? pairKey : undefined,
        };
      }

      // Al superar la fase de afinidad en pareja natural, consolidamos de inmediato la afinidad
      // trasladando el tiempo sobrante a la fase de producción de huevo (sin perder progreso).
      if (!affinityReady && !hasDitto && nextProgress >= affinityDuration) {
        zonesChanged = true;
        return {
          ...zone,
          breedingProgress: nextProgress - affinityDuration,
          affinityEstablished: true,
          affinityPairKey: pairKey,
        };
      }

      if (nextProgress !== zone.breedingProgress) {
        zonesChanged = true;
        return {
          ...zone,
          breedingProgress: nextProgress,
        };
      }

      return zone;
    });

    if (zonesChanged) {
      nextHabitats[habitatId] = {
        ...habitat,
        breedingZones: nextZones,
      };
      habitatsChanged = true;
    }
  }

  // 2. Retrocompatibilidad para tests unitarios que pueblan `speciesConfigs` directamente
  const groupIds = Object.keys(state.speciesConfigs)
    .map(Number)
    .sort((a, b) => a - b);

  for (const groupId of groupIds) {
    const config = state.speciesConfigs[groupId];
    if (config.breederUids.length < 2) continue;

    const breeders = config.breederUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding' && !p.breedingZoneId));

    const pairs = findValidBreedingPairs(breeders);
    if (pairs.length === 0) continue;

    const groupSpecies = getSpeciesById(groupId);
    if (!groupSpecies) continue;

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

    const cycleSeconds = BREEDING_CYCLE_SECONDS[getLineGrowthTier(groupSpecies.id)];
    const nextProgress = (config.breedingProgress ?? 0) + dtSeconds;

    if (nextProgress >= cycleSeconds) {
      const [parentA, parentB] = pickRandom(rng, pairs);
      const egg = createEggFromParents(parentA, parentB, rng, undefined, state.discoveredSpeciesIds);
      nextEggs.push(egg);
      eggsCreated.push(egg);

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

  if (!habitatsChanged && !configsChanged && eggsCreated.length === 0) {
    return { state, eggsCreated };
  }

  return {
    state: {
      ...state,
      habitats: habitatsChanged ? nextHabitats : state.habitats,
      eggs: nextEggs,
      speciesConfigs: configsChanged ? nextConfigs : state.speciesConfigs,
    },
    eggsCreated,
  };
}
