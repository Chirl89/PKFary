import { HABITAT_BY_TYPE, HABITAT_MAP } from '../data/habitats';
import {
  getSpeciesById,
  getSpeciesGroupId,
  isUnbranchedPreEvoGroup,
  resolveSingleFinalStageId,
} from '../data/speciesCatalog';
import type {
  Egg,
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
  Species,
  SpeciesBreedingConfig,
} from '../types';
import {
  HABITAT_CAPACITY_BY_LEVEL,
  HABITAT_INCOME_BONUS_PER_LEVEL,
  HABITAT_UNLOCK_COSTS,
  HABITAT_UPGRADE_COSTS,
  MAX_BACKLOG_PER_GROUP,
  MAX_BREEDERS_PER_SPECIES,
  MAX_HABITAT_LEVEL,
  type ActionResult,
} from './constants';
import { calculateGeneticScore } from './pokemonFactory';

export function getCompatibleHabitatIds(species: Species): HabitatId[] {
  const result: HabitatId[] = [];
  for (const type of species.types) {
    const habitat = HABITAT_BY_TYPE[type];
    if (habitat && !result.includes(habitat.id)) {
      result.push(habitat.id);
    }
  }
  return result;
}

export function isSpeciesCompatibleWithHabitat(
  speciesId: number,
  habitatId: HabitatId,
): boolean {
  const species = getSpeciesById(speciesId);
  if (!species) return false;
  return getCompatibleHabitatIds(species).includes(habitatId);
}

export function getPokemonGroupId(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId'>,
): number {
  return getSpeciesGroupId(pokemon.speciesId, pokemon.inheritedBranchId);
}

export function getEggGroupId(
  egg: Pick<Egg, 'speciesId' | 'inheritedBranchId'>,
): number {
  return getSpeciesGroupId(egg.speciesId, egg.inheritedBranchId);
}

/** Alias retrocompatible: resuelve la clave de grupo (etapa final o base sin rama). */
export function getSpeciesFamilyId(speciesId: number): number {
  return getSpeciesGroupId(speciesId);
}

export function getSpeciesBreedingConfig(
  state: SaveState,
  speciesOrGroupId: number,
): SpeciesBreedingConfig {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const existing = state.speciesConfigs[groupId];
  if (existing) {
    return {
      ...existing,
      speciesId: groupId,
      autoReleaseShinies: existing.autoReleaseShinies ?? false,
    };
  }
  return {
    speciesId: groupId,
    breederUids: [],
    autoRelease: false,
    autoReleaseShinies: false,
    targetHabitatId: null,
    autoEvolveBranch: true,
    breedingProgress: 0,
  };
}

/**
 * Migra configuraciones antiguas indexadas por `baseStageId` (pre-v0.10.0)
 * al nuevo esquema indexado por etapa final (`finalStageId`), separando
 * reproductores si hubiese ramas distintas mezcladas (ej. Flareon + Vaporeon).
 */
export function migrateSpeciesConfigsToFinalStage(state: SaveState): SaveState {
  const keys = Object.keys(state.speciesConfigs);
  if (keys.length === 0) return state;

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const nextConfigs: Record<number, SpeciesBreedingConfig> = {};
  const detachedExcessUids = new Set<string>();
  let changed = false;

  const selectBestBreedersForLimit = (uids: string[]): string[] => {
    const uniqueUids = Array.from(new Set(uids));
    if (uniqueUids.length <= 1) {
      return uniqueUids;
    }

    const mons = uniqueUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p));

    if (mons.length <= 1) {
      return mons.map((m) => m.uid);
    }

    // Si ya hay exactamente 2 y forman pareja válida, no tocamos nada
    if (mons.length === MAX_BREEDERS_PER_SPECIES && areBreedersCompatible(mons[0], mons[1])) {
      return uniqueUids;
    }

    changed = true;

    // Priorizamos conservar una pareja válida (M+F o especie+Ditto) con mejor puntuación genética
    let bestPair: [string, string] | null = null;
    let bestScore = -1;

    for (let i = 0; i < mons.length; i += 1) {
      for (let j = i + 1; j < mons.length; j += 1) {
        const a = mons[i];
        const b = mons[j];
        if (!areBreedersCompatible(a, b)) continue;
        const score = calculateGeneticScore(a) + calculateGeneticScore(b);
        if (score > bestScore) {
          bestScore = score;
          bestPair = [a.uid, b.uid];
        }
      }
    }

    // Si no existe ninguna pareja válida (ej. 2 del mismo género), conservamos solo el de mayor puntuación
    const bestSingle = [...mons].sort(
      (a, b) => calculateGeneticScore(b) - calculateGeneticScore(a),
    )[0];

    const kept = bestPair ? [...bestPair] : bestSingle ? [bestSingle.uid] : [];
    const keptSet = new Set(kept);
    for (const uid of uniqueUids) {
      if (!keptSet.has(uid)) {
        detachedExcessUids.add(uid);
      }
    }
    return kept;
  };

  const mergeIntoGroup = (
    targetGroupId: number,
    sourceConfig: SpeciesBreedingConfig,
    uidsToAdd: string[],
  ) => {
    const existing = nextConfigs[targetGroupId];
    if (!existing) {
      nextConfigs[targetGroupId] = {
        ...sourceConfig,
        speciesId: targetGroupId,
        breederUids: selectBestBreedersForLimit(uidsToAdd),
        autoReleaseShinies: sourceConfig.autoReleaseShinies ?? false,
      };
      return;
    }
    const mergedUids = selectBestBreedersForLimit([...existing.breederUids, ...uidsToAdd]);
    nextConfigs[targetGroupId] = {
      ...existing,
      breederUids: mergedUids,
      autoRelease: existing.autoRelease || sourceConfig.autoRelease,
      autoReleaseShinies:
        (existing.autoReleaseShinies ?? false) || (sourceConfig.autoReleaseShinies ?? false),
      targetHabitatId: existing.targetHabitatId ?? sourceConfig.targetHabitatId,
      breedingProgress: Math.max(
        existing.breedingProgress ?? 0,
        sourceConfig.breedingProgress ?? 0,
      ),
    };
  };

  for (const rawKey of keys) {
    const oldId = Number(rawKey);
    const config = state.speciesConfigs[oldId];
    if (!config) continue;

    const singleFinal = resolveSingleFinalStageId(oldId);
    if (singleFinal !== null) {
      if (singleFinal !== oldId || config.speciesId !== singleFinal) {
        changed = true;
      }
      mergeIntoGroup(singleFinal, config, config.breederUids);
      continue;
    }

    // Es una pre-evolución ramificada (ej. Eevee #133)
    const validBreeders = config.breederUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

    if (validBreeders.length === 0) {
      mergeIntoGroup(oldId, config, []);
      continue;
    }

    changed = true;
    const byFinalGroup = new Map<number, string[]>();
    const dittos: string[] = [];

    for (const mon of validBreeders) {
      const sp = getSpeciesById(mon.speciesId);
      if (!sp) continue;
      if (sp.isDitto) {
        dittos.push(mon.uid);
      } else {
        const gId = getPokemonGroupId(mon);
        const list = byFinalGroup.get(gId) ?? [];
        list.push(mon.uid);
        byFinalGroup.set(gId, list);
      }
    }

    const finalGroups = Array.from(byFinalGroup.keys());
    if (finalGroups.length === 0) {
      // Solo había Dittos en el grupo ramificado sin etapa final -> los pasamos al PC
      for (const uid of dittos) {
        detachedExcessUids.add(uid);
      }
      mergeIntoGroup(oldId, config, []);
    } else {
      const firstGroup = finalGroups[0];
      for (const gId of finalGroups) {
        const uids = [...(byFinalGroup.get(gId) ?? [])];
        if (gId === firstGroup && dittos.length > 0) {
          uids.push(...dittos);
        }
        mergeIntoGroup(gId, config, uids);
      }
    }
  }

  if (!changed && detachedExcessUids.size === 0) {
    return state;
  }

  const nextPokemon =
    detachedExcessUids.size > 0
      ? state.pokemon.map((p) =>
          detachedExcessUids.has(p.uid)
            ? { ...p, location: 'pc' as const, habitatId: null }
            : p,
        )
      : state.pokemon;

  return {
    ...state,
    speciesConfigs: nextConfigs,
    pokemon: nextPokemon,
  };
}

export function registerDiscoveredSpecies(
  discoveredIds: readonly number[],
  speciesId: number,
): number[] {
  if (discoveredIds.includes(speciesId)) {
    return [...discoveredIds];
  }
  return [...discoveredIds, speciesId];
}

/**
 * Elimina cualquier referencia del Pokémon en hábitats y zonas de cría
 * para garantizar consistencia absoluta entre contenedores y PokemonInstance.
 */
function detachPokemonFromContainers(
  state: SaveState,
  pokemonUid: string,
): Pick<SaveState, 'habitats' | 'speciesConfigs'> {
  let habitatsChanged = false;
  const nextHabitats = { ...state.habitats };

  for (const key of Object.keys(state.habitats) as HabitatId[]) {
    const habitat = state.habitats[key];
    if (habitat.pokemonUids.includes(pokemonUid)) {
      nextHabitats[key] = {
        ...habitat,
        pokemonUids: habitat.pokemonUids.filter((uid) => uid !== pokemonUid),
      };
      habitatsChanged = true;
    }
  }

  let configsChanged = false;
  const nextConfigs: Record<number, SpeciesBreedingConfig> = { ...state.speciesConfigs };

  for (const key of Object.keys(state.speciesConfigs)) {
    const familyId = Number(key);
    const config = state.speciesConfigs[familyId];
    if (config.breederUids.includes(pokemonUid)) {
      nextConfigs[familyId] = {
        ...config,
        breederUids: config.breederUids.filter((uid) => uid !== pokemonUid),
      };
      configsChanged = true;
    }
  }

  return {
    habitats: habitatsChanged ? nextHabitats : state.habitats,
    speciesConfigs: configsChanged ? nextConfigs : state.speciesConfigs,
  };
}

export function getUnlockedHabitatsCount(state: SaveState): number {
  let count = 0;
  for (const h of Object.values(state.habitats)) {
    if (h.unlocked) {
      count += 1;
    }
  }
  return count;
}

/**
 * Devuelve el precio del siguiente hábitat a desbloquear según cuántos hábitats
 * tenga ya activos el jugador (sin importar qué tipo elija).
 */
export function getNextHabitatUnlockCost(state: SaveState): number {
  const unlockedCount = getUnlockedHabitatsCount(state);
  if (unlockedCount <= 0) {
    return 0;
  }
  const idx = Math.min(unlockedCount - 1, HABITAT_UNLOCK_COSTS.length - 1);
  return HABITAT_UNLOCK_COSTS[idx];
}

export function getHabitatUnlockCost(
  state: SaveState,
  habitatId: HabitatId,
): number {
  const habitatState = state.habitats[habitatId];
  if (!habitatState || habitatState.unlocked) {
    return 0;
  }
  return getNextHabitatUnlockCost(state);
}

export function unlockHabitat(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const config = HABITAT_MAP[habitatId];
  const habitatState = state.habitats[habitatId];
  if (!config || !habitatState) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  if (habitatState.unlocked) {
    return { ok: false, error: `El hábitat ${config.name} ya está desbloqueado.` };
  }

  const unlockCost = getHabitatUnlockCost(state, habitatId);
  if (state.money < unlockCost) {
    return {
      ok: false,
      error: `Saldo insuficiente para desbloquear ${config.name} (cuesta ${unlockCost}, disponible ${state.money}).`,
    };
  }

  const nextHabitat: HabitatState = {
    ...habitatState,
    unlocked: true,
    capacity: getHabitatCapacityForLevel(habitatState.level),
  };

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - unlockCost,
      habitats: {
        ...state.habitats,
        [habitatId]: nextHabitat,
      },
    },
  };
}

export function getHabitatCapacityForLevel(level: number): number {
  const idx = Math.max(0, Math.min(HABITAT_CAPACITY_BY_LEVEL.length - 1, Math.floor(level) - 1));
  return HABITAT_CAPACITY_BY_LEVEL[idx];
}

export function syncHabitatCapacitiesToCurve(state: SaveState): SaveState {
  let changed = false;
  const nextHabitats = { ...state.habitats };
  const evictedToPc = new Set<string>();

  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const h = state.habitats[hId];
    if (!h) continue;
    const expectedCap = getHabitatCapacityForLevel(h.level);
    const hasExcess = h.pokemonUids.length > expectedCap;
    if (h.capacity !== expectedCap || hasExcess) {
      const keptUids = hasExcess ? h.pokemonUids.slice(0, expectedCap) : h.pokemonUids;
      if (hasExcess) {
        for (const uid of h.pokemonUids.slice(expectedCap)) {
          evictedToPc.add(uid);
        }
      }
      nextHabitats[hId] = {
        ...h,
        capacity: expectedCap,
        pokemonUids: keptUids,
      };
      changed = true;
    }
  }

  if (!changed) {
    return state;
  }

  const nextPokemon =
    evictedToPc.size > 0
      ? state.pokemon.map((p) =>
          evictedToPc.has(p.uid)
            ? { ...p, location: 'pc' as const, habitatId: null }
            : p,
        )
      : state.pokemon;

  return {
    ...state,
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };
}

export function getHabitatIncomeMultiplier(level: number): number {
  return 1 + Math.max(0, level - 1) * HABITAT_INCOME_BONUS_PER_LEVEL;
}

export function getHabitatUpgradeCost(
  habitatId: HabitatId,
  currentLevel: number,
): number | null {
  const config = HABITAT_MAP[habitatId];
  if (!config || currentLevel >= MAX_HABITAT_LEVEL) {
    return null;
  }
  const idx = Math.max(0, Math.min(HABITAT_UPGRADE_COSTS.length - 1, Math.floor(currentLevel) - 1));
  return HABITAT_UPGRADE_COSTS[idx];
}

export function upgradeHabitat(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const config = HABITAT_MAP[habitatId];
  const habitatState = state.habitats[habitatId];
  if (!config || !habitatState) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  if (!habitatState.unlocked) {
    return {
      ok: false,
      error: `Debes desbloquear ${config.name} antes de mejorarlo.`,
    };
  }

  const upgradeCost = getHabitatUpgradeCost(habitatId, habitatState.level);
  if (upgradeCost === null) {
    return {
      ok: false,
      error: `${config.name} ya está al nivel máximo (Nv. ${MAX_HABITAT_LEVEL}).`,
    };
  }

  if (state.money < upgradeCost) {
    return {
      ok: false,
      error: `Saldo insuficiente para mejorar ${config.name} (cuesta ${upgradeCost}, disponible ${Math.floor(state.money)}).`,
    };
  }

  const nextLevel = habitatState.level + 1;
  const nextHabitat: HabitatState = {
    ...habitatState,
    level: nextLevel,
    capacity: getHabitatCapacityForLevel(nextLevel),
  };

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - upgradeCost,
      habitats: {
        ...state.habitats,
        [habitatId]: nextHabitat,
      },
    },
  };
}

export function assignPokemonToHabitat(
  state: SaveState,
  pokemonUid: string,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const habitatState = state.habitats[habitatId];
  const habitatConfig = HABITAT_MAP[habitatId];
  if (!habitatState || !habitatConfig) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  if (!habitatState.unlocked) {
    return { ok: false, error: `El hábitat ${habitatConfig.name} está bloqueado.` };
  }

  if (!isSpeciesCompatibleWithHabitat(pokemon.speciesId, habitatId)) {
    return {
      ok: false,
      error: `La especie #${pokemon.speciesId} no es compatible con el hábitat ${habitatConfig.name} (${habitatConfig.type}).`,
    };
  }

  const alreadyInTarget = habitatState.pokemonUids.includes(pokemonUid);
  if (!alreadyInTarget && habitatState.pokemonUids.length >= habitatState.capacity) {
    return {
      ok: false,
      error: `El hábitat ${habitatConfig.name} está lleno (${habitatState.capacity}/${habitatState.capacity}).`,
    };
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const targetHabitat = habitats[habitatId];

  const nextHabitats: Record<HabitatId, HabitatState> = {
    ...habitats,
    [habitatId]: {
      ...targetHabitat,
      pokemonUids: [...targetHabitat.pokemonUids, pokemonUid],
    },
  };

  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? { ...p, location: 'habitat' as const, habitatId }
      : p,
  );

  return {
    ok: true,
    state: {
      ...state,
      habitats: nextHabitats,
      speciesConfigs,
      pokemon: nextPokemon,
    },
  };
}

export function areBreedersCompatible(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
): boolean {
  if (parentA.uid === parentB.uid) return false;
  const speciesA = getSpeciesById(parentA.speciesId);
  const speciesB = getSpeciesById(parentB.speciesId);
  if (!speciesA || !speciesB) return false;

  const eligibleA = speciesA.isFinalStage || speciesA.isDitto;
  const eligibleB = speciesB.isFinalStage || speciesB.isDitto;
  if (!eligibleA || !eligibleB) return false;

  if (speciesA.isDitto && speciesB.isDitto) return false;
  if (speciesA.isDitto || speciesB.isDitto) return true;

  if (speciesA.id !== speciesB.id) return false;

  return (
    (parentA.gender === 'M' && parentB.gender === 'F') ||
    (parentA.gender === 'F' && parentB.gender === 'M')
  );
}

export function getBreederIncompatibilityReason(
  existingBreeder: PokemonInstance,
  candidate: PokemonInstance,
): string | null {
  if (areBreedersCompatible(existingBreeder, candidate)) {
    return null;
  }
  const existingSpecies = getSpeciesById(existingBreeder.speciesId);
  const candidateSpecies = getSpeciesById(candidate.speciesId);
  if (existingSpecies?.isDitto && candidateSpecies?.isDitto) {
    return 'No puedes poner dos Ditto en la misma Zona de Cría.';
  }
  if (
    existingBreeder.gender !== null &&
    candidate.gender !== null &&
    existingBreeder.gender === candidate.gender
  ) {
    const symbol = candidate.gender === 'M' ? '♂' : '♀';
    return `No puedes poner dos ejemplares del mismo género (${symbol}) en la Zona de Cría.`;
  }
  return 'Estos dos ejemplares no forman una pareja compatible para criar (necesitan ♂ + ♀ o Ditto).';
}

export function assignPokemonToBreeding(
  state: SaveState,
  pokemonUid: string,
  targetFamilyId?: number,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const species = getSpeciesById(pokemon.speciesId);
  if (!species) {
    return { ok: false, error: `Especie desconocida: ${pokemon.speciesId}.` };
  }

  let groupId: number;
  if (species.isDitto) {
    if (targetFamilyId === undefined) {
      return {
        ok: false,
        error: 'Ditto debe asignarse a la Zona de Cría de una especie objetivo.',
      };
    }
    const targetSpecies = getSpeciesById(targetFamilyId);
    if (!targetSpecies) {
      return { ok: false, error: `Especie objetivo desconocida: ${targetFamilyId}.` };
    }
    if (targetSpecies.isDitto) {
      return { ok: false, error: 'Ditto no puede criarse en la Zona de Cría de Ditto.' };
    }
    if (isUnbranchedPreEvoGroup(getSpeciesGroupId(targetFamilyId))) {
      return {
        ok: false,
        error: `Evoluciona primero a una etapa final antes de asignar a Ditto (no se puede criar en grupo sin rama).`,
      };
    }
    groupId = getSpeciesGroupId(targetFamilyId);
  } else {
    if (!species.isFinalStage) {
      return {
        ok: false,
        error: `${species.name} debe alcanzar su etapa final antes de entrar en la Zona de Cría.`,
      };
    }
    groupId = species.id;
    if (targetFamilyId !== undefined && getSpeciesGroupId(targetFamilyId) !== groupId) {
      return {
        ok: false,
        error: `El ejemplar #${species.id} solo puede asignarse a su propia etapa final (#${groupId}).`,
      };
    }
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const currentConfig = speciesConfigs[groupId] ?? getSpeciesBreedingConfig(state, groupId);

  if (currentConfig.breederUids.length >= MAX_BREEDERS_PER_SPECIES) {
    return {
      ok: false,
      error: `La Zona de Cría de #${groupId} ya tiene ${MAX_BREEDERS_PER_SPECIES} reproductores.`,
    };
  }

  if (currentConfig.breederUids.length === 1) {
    const existingBreeder = state.pokemon.find((p) => p.uid === currentConfig.breederUids[0]);
    if (existingBreeder) {
      const reason = getBreederIncompatibilityReason(existingBreeder, pokemon);
      if (reason) {
        return { ok: false, error: reason };
      }
    }
  }

  const nextConfigs: Record<number, SpeciesBreedingConfig> = {
    ...speciesConfigs,
    [groupId]: {
      ...currentConfig,
      speciesId: groupId,
      breederUids: [...currentConfig.breederUids, pokemonUid],
    },
  };

  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? { ...p, location: 'breeding' as const, habitatId: null }
      : p,
  );

  return {
    ok: true,
    state: {
      ...state,
      habitats,
      speciesConfigs: nextConfigs,
      pokemon: nextPokemon,
    },
  };
}

/**
 * Reemplaza atómicamente a un reproductor actual por un candidato compatible,
 * devolviendo el reproductor sustituido a la reserva ('pc').
 */
export function replaceBreederInGroup(
  state: SaveState,
  candidateUid: string,
  replacedBreederUid: string,
  targetFamilyId?: number,
): ActionResult<SaveState> {
  if (candidateUid === replacedBreederUid) {
    return { ok: false, error: 'El ejemplar ya está en la Zona de Cría.' };
  }

  const replaced = state.pokemon.find((p) => p.uid === replacedBreederUid);
  if (!replaced || replaced.location !== 'breeding') {
    return { ok: false, error: 'El reproductor a sustituir ya no está en la Zona de Cría.' };
  }

  const retiredRes = movePokemonToPc(state, replacedBreederUid);
  if (!retiredRes.ok) {
    return retiredRes;
  }

  const assignedRes = assignPokemonToBreeding(retiredRes.state, candidateUid, targetFamilyId);
  if (!assignedRes.ok) {
    return assignedRes;
  }

  return assignedRes;
}

export function movePokemonToEvaluation(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const exists = state.pokemon.some((p) => p.uid === pokemonUid);
  if (!exists) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? { ...p, location: 'evaluation' as const, habitatId: null }
      : p,
  );

  return {
    ok: true,
    state: {
      ...state,
      habitats,
      speciesConfigs,
      pokemon: nextPokemon,
    },
  };
}

export function movePokemonToPc(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const exists = state.pokemon.some((p) => p.uid === pokemonUid);
  if (!exists) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? { ...p, location: 'pc' as const, habitatId: null }
      : p,
  );

  return {
    ok: true,
    state: {
      ...state,
      habitats,
      speciesConfigs,
      pokemon: nextPokemon,
    },
  };
}

export function releasePokemon(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  if (pokemon.location === 'breeding') {
    return {
      ok: false,
      error: 'No se puede soltar un reproductor activo. Retíralo primero de la Zona de Cría.',
    };
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.filter((p) => p.uid !== pokemonUid);

  return {
    ok: true,
    state: {
      ...state,
      habitats,
      speciesConfigs,
      pokemon: nextPokemon,
    },
  };
}

export function updateSpeciesBreedingConfig(
  state: SaveState,
  speciesOrGroupId: number,
  patch: Partial<
    Pick<
      SpeciesBreedingConfig,
      'autoRelease' | 'autoReleaseShinies' | 'targetHabitatId' | 'autoEvolveBranch'
    >
  >,
): ActionResult<SaveState> {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const existing = getSpeciesBreedingConfig(state, groupId);

  if (patch.targetHabitatId !== undefined && patch.targetHabitatId !== null) {
    if (!HABITAT_MAP[patch.targetHabitatId]) {
      return { ok: false, error: `Hábitat destino inválido: ${patch.targetHabitatId}.` };
    }
  }

  const nextConfig: SpeciesBreedingConfig = {
    ...existing,
    ...patch,
    speciesId: groupId,
  };

  return {
    ok: true,
    state: {
      ...state,
      speciesConfigs: {
        ...state.speciesConfigs,
        [groupId]: nextConfig,
      },
    },
  };
}

/**
 * Un Pokémon en backlog es intocable únicamente si es Shiny y el jugador
 * no ha activado explícitamente `autoReleaseShinies` para ese grupo.
 */
export function isUntouchableInBacklog(
  pokemon: PokemonInstance,
  config: SpeciesBreedingConfig,
): boolean {
  return pokemon.isShiny && !(config.autoReleaseShinies ?? false);
}

export type BreedingPauseReason =
  | 'incubating'
  | 'backlog_full'
  | 'untouchables_full'
  | null;

export interface GroupBacklogStats {
  backlogCount: number;
  eggCount: number;
  breedingEggCount: number;
  totalCount: number;
  untouchableCount: number;
  maxBacklog: number;
  pauseReason: BreedingPauseReason;
}

/**
 * Calcula el estado del backlog protegido de un grupo (Evaluación + PC + Huevos)
 * excluyendo reproductores (`breeding`) y ejemplares sueltos para captura (`habitat`).
 */
export function getGroupBacklogStats(
  state: SaveState,
  speciesOrGroupId: number,
  eggsOverride?: readonly Egg[],
): GroupBacklogStats {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const config = getSpeciesBreedingConfig(state, groupId);
  const eggs = eggsOverride ?? state.eggs;

  let backlogCount = 0;
  let untouchableCount = 0;

  for (const mon of state.pokemon) {
    if (mon.location !== 'evaluation' && mon.location !== 'pc') continue;
    if (getPokemonGroupId(mon) !== groupId) continue;
    backlogCount += 1;
    if (isUntouchableInBacklog(mon, config)) {
      untouchableCount += 1;
    }
  }

  let eggCount = 0;
  let breedingEggCount = 0;
  for (const egg of eggs) {
    if (getEggGroupId(egg) === groupId) {
      eggCount += 1;
      if (egg.source === 'breeding') {
        breedingEggCount += 1;
      }
    }
  }

  const totalCount = backlogCount + eggCount;
  let pauseReason: BreedingPauseReason = null;
  if (breedingEggCount > 0) {
    pauseReason = 'incubating';
  } else if (!config.autoRelease && totalCount >= MAX_BACKLOG_PER_GROUP) {
    pauseReason = 'backlog_full';
  } else if (config.autoRelease && untouchableCount >= MAX_BACKLOG_PER_GROUP) {
    pauseReason = 'untouchables_full';
  }

  return {
    backlogCount,
    eggCount,
    breedingEggCount,
    totalCount,
    untouchableCount,
    maxBacklog: MAX_BACKLOG_PER_GROUP,
    pauseReason,
  };
}

/**
 * Alias de compatibilidad: indica si un ejemplar es intocable frente a la suelta automática
 * según la configuración del grupo (solo Shinies cuando `autoReleaseShinies` está desactivado).
 */
export function shouldProtectFromAutoRelease(
  state: SaveState,
  candidate: PokemonInstance,
): boolean {
  const groupId = getPokemonGroupId(candidate);
  const config = getSpeciesBreedingConfig(state, groupId);
  return isUntouchableInBacklog(candidate, config);
}

export type NewPokemonRouteOutcome = 'habitat' | 'pc' | 'evaluation' | 'released';

/**
 * Inserta un Pokémon recién nacido o adquirido en el estado y aplica las reglas
 * del grupo por etapa final:
 * - Con `autoRelease = true`: mantiene siempre el Top 5 en backlog (`evaluation` + `pc`),
 *   respetando intocables (Shinies si `autoReleaseShinies = false`). El excedente peor
 *   se envía al `targetHabitatId` (si hay hueco) o se suelta.
 * - Con `autoRelease = false`: si hay `targetHabitatId` con hueco entra al hábitat;
 *   en caso contrario entra a `evaluation` (la cría se pausará al alcanzar 5 con huevos).
 */
export function addPokemonAndRoute(
  state: SaveState,
  pokemon: PokemonInstance,
): { state: SaveState; outcome: NewPokemonRouteOutcome } {
  const discoveredSpeciesIds = registerDiscoveredSpecies(
    state.discoveredSpeciesIds,
    pokemon.speciesId,
  );

  const groupId = getPokemonGroupId(pokemon);
  const config = getSpeciesBreedingConfig(state, groupId);

  const canPlaceInTargetHabitat = (
    habitats: Record<HabitatId, HabitatState>,
    mon: PokemonInstance,
  ): HabitatId | null => {
    const hId = config.targetHabitatId;
    if (!hId) return null;
    const targetHabitat = habitats[hId];
    if (
      targetHabitat?.unlocked &&
      targetHabitat.pokemonUids.length < targetHabitat.capacity &&
      isSpeciesCompatibleWithHabitat(mon.speciesId, hId)
    ) {
      return hId;
    }
    return null;
  };

  // MODO SIN SUELTA AUTOMÁTICA: siempre entra directamente al PC (el hábitat destino solo se usa automáticamente con autoRelease=true)
  if (!config.autoRelease) {
    const pcPokemon: PokemonInstance = {
      ...pokemon,
      location: 'pc',
      habitatId: null,
    };
    return {
      outcome: 'pc',
      state: {
        ...state,
        discoveredSpeciesIds,
        pokemon: [...state.pokemon, pcPokemon],
      },
    };
  }

  // MODO SUELTA AUTOMÁTICA (TOP 5 ROTATIVO EN BACKLOG)
  const newcomerEval: PokemonInstance = {
    ...pokemon,
    location: 'pc',
    habitatId: null,
  };

  const existingBacklog = state.pokemon.filter(
    (p) =>
      (p.location === 'evaluation' || p.location === 'pc') &&
      getPokemonGroupId(p) === groupId,
  );
  const pool = [...existingBacklog, newcomerEval];

  // Si todavía no superamos el cupo de 5, entra directamente al backlog (PC)
  if (pool.length <= MAX_BACKLOG_PER_GROUP) {
    return {
      outcome: 'pc',
      state: {
        ...state,
        discoveredSpeciesIds,
        pokemon: [...state.pokemon, newcomerEval],
      },
    };
  }

  // Separar intocables y rotables; los peores rotables salen desplazados hasta dejar 5.
  // Evaluación por género respecto a los reproductores actuales (usando puntuación proyectada a etapa final):
  // - Si un ejemplar supera al reproductor de su propio género, se prioriza para quedarse en el Top 5
  //   frente a ejemplares del otro género que NO superan a su reproductor.
  // - Si falta un género en la pareja actual (1 reproductor), se prioriza al mejor ejemplar de ese género.
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const currentBreeders = config.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

  const maleBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === 'M';
  });
  const femaleBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === 'F';
  });
  const genderlessBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === null;
  });
  const dittoBreeder = currentBreeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  const scoreByUid = new Map<string, number>();
  for (const mon of pool) {
    scoreByUid.set(mon.uid, calculateGeneticScore(mon));
  }

  // Si falta un género (hay 1 reproductor no-Ditto sin pareja), identificamos el mejor candidato de ese género faltante
  let bestMissingGenderUid: string | null = null;
  if (currentBreeders.length === 1 && !dittoBreeder) {
    const missingGender = maleBreeder ? 'F' : femaleBreeder ? 'M' : null;
    if (missingGender) {
      let bestScore = -1;
      for (const mon of pool) {
        if (mon.gender !== missingGender) continue;
        const sc = scoreByUid.get(mon.uid) ?? 0;
        if (sc > bestScore) {
          bestScore = sc;
          bestMissingGenderUid = mon.uid;
        }
      }
    }
  }

  const getBreederUpgradePriority = (mon: PokemonInstance): { isUpgrade: boolean; delta: number } => {
    if (currentBreeders.length === 0) {
      return { isUpgrade: false, delta: 0 };
    }
    const sc = scoreByUid.get(mon.uid) ?? 0;
    if (bestMissingGenderUid === mon.uid) {
      return { isUpgrade: true, delta: sc };
    }

    if (mon.gender === 'M') {
      if (maleBreeder) {
        const delta = sc - calculateGeneticScore(maleBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      if (dittoBreeder && femaleBreeder) {
        const delta = sc - calculateGeneticScore(dittoBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      return { isUpgrade: false, delta: 0 };
    }

    if (mon.gender === 'F') {
      if (femaleBreeder) {
        const delta = sc - calculateGeneticScore(femaleBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      if (dittoBreeder && maleBreeder) {
        const delta = sc - calculateGeneticScore(dittoBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      return { isUpgrade: false, delta: 0 };
    }

    if (genderlessBreeder) {
      const delta = sc - calculateGeneticScore(genderlessBreeder);
      return { isUpgrade: delta > 0, delta };
    }

    return { isUpgrade: false, delta: 0 };
  };

  const rotatables = pool
    .filter((p) => !isUntouchableInBacklog(p, config))
    .sort((a, b) => {
      const upA = getBreederUpgradePriority(a);
      const upB = getBreederUpgradePriority(b);
      if (upA.isUpgrade !== upB.isUpgrade) {
        return upA.isUpgrade ? 1 : -1;
      }
      if (upA.isUpgrade && upB.isUpgrade && upA.delta !== upB.delta) {
        return upA.delta - upB.delta;
      }
      // Si autoReleaseShinies=true, ante igual score preferimos conservar el shiny
      const scoreDiff = (scoreByUid.get(a.uid) ?? 0) - (scoreByUid.get(b.uid) ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      if (a.isShiny !== b.isShiny) return a.isShiny ? 1 : -1;
      // En empate exacto, desplazar primero al recién llegado para evitar rotación innecesaria
      if (a.uid === newcomerEval.uid) return -1;
      if (b.uid === newcomerEval.uid) return 1;
      return a.uid.localeCompare(b.uid);
    });

  const excessCount = pool.length - MAX_BACKLOG_PER_GROUP;
  const toDisplace = rotatables.slice(0, Math.min(excessCount, rotatables.length));

  // Si todos los del pool son intocables (ej. 6º Shiny con autoReleaseShinies=false), no se suelta
  if (toDisplace.length === 0) {
    return {
      outcome: 'pc',
      state: {
        ...state,
        discoveredSpeciesIds,
        pokemon: [...state.pokemon, newcomerEval],
      },
    };
  }

  let nextHabitats = state.habitats;
  const releasedUids = new Set<string>();
  const movedToHabitatMap = new Map<string, HabitatId>();

  for (const displaced of toDisplace) {
    const habitatId = canPlaceInTargetHabitat(nextHabitats, displaced);
    if (habitatId) {
      const target = nextHabitats[habitatId];
      nextHabitats = {
        ...nextHabitats,
        [habitatId]: {
          ...target,
          pokemonUids: [...target.pokemonUids, displaced.uid],
        },
      };
      movedToHabitatMap.set(displaced.uid, habitatId);
    } else {
      releasedUids.add(displaced.uid);
    }
  }

  const nextPokemon: PokemonInstance[] = [...state.pokemon, newcomerEval]
    .filter((p) => !releasedUids.has(p.uid))
    .map((p) => {
      const targetHabitatId = movedToHabitatMap.get(p.uid);
      if (!targetHabitatId) return p;
      return {
        ...p,
        location: 'habitat' as const,
        habitatId: targetHabitatId,
      };
    });

  let outcome: NewPokemonRouteOutcome = 'pc';
  if (releasedUids.has(newcomerEval.uid)) {
    outcome = 'released';
  } else if (movedToHabitatMap.has(newcomerEval.uid)) {
    outcome = 'habitat';
  }

  return {
    outcome,
    state: {
      ...state,
      discoveredSpeciesIds,
      habitats: nextHabitats,
      pokemon: nextPokemon,
    },
  };
}

export interface BreederUpgradeInfo {
  uid: string;
  score: number;
  delta: number;
  replacesUid: string | null;
  label: string;
}

export interface GroupAttentionSummary {
  groupId: number;
  pendingEvoCount: number;
  betterMaleCandidate: BreederUpgradeInfo | null;
  betterFemaleCandidate: BreederUpgradeInfo | null;
  betterGenderlessCandidate: BreederUpgradeInfo | null;
  canCompletePair: boolean;
  pauseReason: BreedingPauseReason;
  needsAttention: boolean;
  attentionPriority: number;
  bestScoreInGroup: number;
  candidateUpgrades: Record<string, BreederUpgradeInfo>;
}

/**
 * Evalúa si un grupo (etapa final) requiere atención del jugador en la Zona de Cría:
 * - Evoluciones ramificadas pendientes de elección manual.
 * - Ejemplares en etapa final (en reserva/PC) que mejoran al reproductor actual de su MISMO género
 *   (o completan una pareja válida cuando faltan reproductores).
 * - Cría pausada por backlog lleno o 5 Shinies intocables.
 */
export function evaluateGroupBreedingAttention(
  state: SaveState,
  groupId: number,
): GroupAttentionSummary {
  const groupSpecies = getSpeciesById(groupId);
  const isUnbranched = isUnbranchedPreEvoGroup(groupId);
  const config = getSpeciesBreedingConfig(state, groupId);
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));

  const breeders = config.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

  const backlogStats = getGroupBacklogStats(state, groupId);
  const hasValidPair =
    breeders.length >= 2 && areBreedersCompatible(breeders[0], breeders[1]);

  let pendingEvoCount = 0;
  let bestScoreInGroup = 0;
  const readyCandidates: PokemonInstance[] = [];

  for (const b of breeders) {
    const sc = calculateGeneticScore(b);
    if (sc > bestScoreInGroup) bestScoreInGroup = sc;
  }

  for (const mon of state.pokemon) {
    if (getPokemonGroupId(mon) !== groupId) continue;
    const sc = calculateGeneticScore(mon);
    if (sc > bestScoreInGroup) bestScoreInGroup = sc;
    if (mon.pendingEvolution) pendingEvoCount += 1;

    // Solo evaluamos candidatos en reserva/PC (no hábitat ni cría) ya listos en etapa final
    if (
      !isUnbranched &&
      groupSpecies &&
      !groupSpecies.isDitto &&
      (mon.location === 'pc' || mon.location === 'evaluation') &&
      mon.speciesId === groupId
    ) {
      const sp = getSpeciesById(mon.speciesId);
      if (sp?.isFinalStage && !sp.isDitto) {
        readyCandidates.push(mon);
      }
    }
  }

  const maleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M');
  const femaleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F');
  const genderlessBreeder = breeders.find(
    (b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null,
  );
  const dittoBreeder = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  const maleBreederScore = maleBreeder ? calculateGeneticScore(maleBreeder) : null;
  const femaleBreederScore = femaleBreeder ? calculateGeneticScore(femaleBreeder) : null;
  const genderlessBreederScore = genderlessBreeder
    ? calculateGeneticScore(genderlessBreeder)
    : null;
  const dittoBreederScore = dittoBreeder ? calculateGeneticScore(dittoBreeder) : null;

  let betterMaleCandidate: BreederUpgradeInfo | null = null;
  let betterFemaleCandidate: BreederUpgradeInfo | null = null;
  let betterGenderlessCandidate: BreederUpgradeInfo | null = null;
  let canCompletePair = false;
  const candidateUpgrades: Record<string, BreederUpgradeInfo> = {};

  if (!isUnbranched && groupSpecies && !groupSpecies.isDitto && readyCandidates.length > 0) {
    const males = readyCandidates
      .filter((m) => m.gender === 'M')
      .sort((a, b) => calculateGeneticScore(b) - calculateGeneticScore(a));
    const females = readyCandidates
      .filter((m) => m.gender === 'F')
      .sort((a, b) => calculateGeneticScore(b) - calculateGeneticScore(a));
    const genderless = readyCandidates
      .filter((m) => m.gender === null)
      .sort((a, b) => calculateGeneticScore(b) - calculateGeneticScore(a));

    if (breeders.length === 0) {
      // Sin reproductores: solo avisamos si hay pareja válida lista (♂ + ♀)
      if (males.length > 0 && females.length > 0) {
        canCompletePair = true;
        const bestM = males[0];
        const bestF = females[0];
        const mInfo: BreederUpgradeInfo = {
          uid: bestM.uid,
          score: calculateGeneticScore(bestM),
          delta: calculateGeneticScore(bestM),
          replacesUid: null,
          label: 'Completa pareja ♂',
        };
        const fInfo: BreederUpgradeInfo = {
          uid: bestF.uid,
          score: calculateGeneticScore(bestF),
          delta: calculateGeneticScore(bestF),
          replacesUid: null,
          label: 'Completa pareja ♀',
        };
        betterMaleCandidate = mInfo;
        betterFemaleCandidate = fInfo;
        candidateUpgrades[bestM.uid] = mInfo;
        candidateUpgrades[bestF.uid] = fInfo;
      }
    } else if (breeders.length === 1) {
      const existing = breeders[0];
      // Comprobar si algún candidato completa pareja compatible con el reproductor solitario
      for (const cand of readyCandidates) {
        if (!areBreedersCompatible(existing, cand)) continue;
        canCompletePair = true;
        const sc = calculateGeneticScore(cand);
        const symbol = cand.gender === 'M' ? '♂' : cand.gender === 'F' ? '♀' : '';
        const info: BreederUpgradeInfo = {
          uid: cand.uid,
          score: sc,
          delta: sc,
          replacesUid: null,
          label: symbol ? `Completa pareja ${symbol}` : 'Completa pareja',
        };
        candidateUpgrades[cand.uid] = info;
        if (cand.gender === 'M' && (!betterMaleCandidate || sc > betterMaleCandidate.score)) {
          betterMaleCandidate = info;
        } else if (
          cand.gender === 'F' &&
          (!betterFemaleCandidate || sc > betterFemaleCandidate.score)
        ) {
          betterFemaleCandidate = info;
        } else if (
          cand.gender === null &&
          (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score)
        ) {
          betterGenderlessCandidate = info;
        }
      }

      // También comprobar si hay uno del MISMO género mejor que el solitario actual
      if (maleBreeder && maleBreederScore !== null) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > maleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - maleBreederScore,
              replacesUid: maleBreeder.uid,
              label: `Mejor ♂ (+${sc - maleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      } else if (femaleBreeder && femaleBreederScore !== null) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > femaleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - femaleBreederScore,
              replacesUid: femaleBreeder.uid,
              label: `Mejor ♀ (+${sc - femaleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      } else if (genderlessBreeder && genderlessBreederScore !== null) {
        for (const cand of genderless) {
          const sc = calculateGeneticScore(cand);
          if (sc > genderlessBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - genderlessBreederScore,
              replacesUid: genderlessBreeder.uid,
              label: `Mejor reproductor (+${sc - genderlessBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score) {
              betterGenderlessCandidate = info;
            }
          }
        }
      }
    } else {
      // Pareja completa (2 reproductores): evaluación estricta por género
      if (maleBreeder && maleBreederScore !== null) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > maleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - maleBreederScore,
              replacesUid: maleBreeder.uid,
              label: `Mejor ♂ (+${sc - maleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      } else if (dittoBreeder && dittoBreederScore !== null && femaleBreeder) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > dittoBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - dittoBreederScore,
              replacesUid: dittoBreeder.uid,
              label: `Mejor ♂ vs Ditto (+${sc - dittoBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      }

      if (femaleBreeder && femaleBreederScore !== null) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > femaleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - femaleBreederScore,
              replacesUid: femaleBreeder.uid,
              label: `Mejor ♀ (+${sc - femaleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      } else if (dittoBreeder && dittoBreederScore !== null && maleBreeder) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > dittoBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - dittoBreederScore,
              replacesUid: dittoBreeder.uid,
              label: `Mejor ♀ vs Ditto (+${sc - dittoBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      }

      if (genderlessBreeder && genderlessBreederScore !== null) {
        for (const cand of genderless) {
          const sc = calculateGeneticScore(cand);
          if (sc > genderlessBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - genderlessBreederScore,
              replacesUid: genderlessBreeder.uid,
              label: `Mejor reproductor (+${sc - genderlessBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score) {
              betterGenderlessCandidate = info;
            }
          }
        }
      }
    }
  }

  const effectivePauseReason: BreedingPauseReason =
    backlogStats.pauseReason === 'incubating'
      ? 'incubating'
      : hasValidPair
        ? backlogStats.pauseReason
        : null;

  const isPausedNeedingReview =
    effectivePauseReason === 'backlog_full' || effectivePauseReason === 'untouchables_full';
  const hasBreederUpgrade = Boolean(
    betterMaleCandidate || betterFemaleCandidate || betterGenderlessCandidate || canCompletePair,
  );

  let attentionPriority = 0;
  if (pendingEvoCount > 0) attentionPriority += 1000;
  if (hasBreederUpgrade) attentionPriority += 500;
  if (isPausedNeedingReview) attentionPriority += 100;

  return {
    groupId,
    pendingEvoCount,
    betterMaleCandidate,
    betterFemaleCandidate,
    betterGenderlessCandidate,
    canCompletePair,
    pauseReason: effectivePauseReason,
    needsAttention: attentionPriority > 0,
    attentionPriority,
    bestScoreInGroup,
    candidateUpgrades,
  };
}

/**
 * Cuenta cuántos grupos activos en la Zona de Cría requieren atención del jugador
 * (evolución pendiente, mejor reproductor/pareja lista o cría pausada por reserva llena).
 */
export function countGroupsNeedingAttention(state: SaveState): number {
  const groupIds = new Set<number>();
  for (const mon of state.pokemon) {
    groupIds.add(getPokemonGroupId(mon));
  }
  for (const egg of state.eggs) {
    groupIds.add(getEggGroupId(egg));
  }

  let count = 0;
  for (const groupId of groupIds) {
    if (evaluateGroupBreedingAttention(state, groupId).needsAttention) {
      count += 1;
    }
  }
  return count;
}
