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
    if (uniqueUids.length <= MAX_BREEDERS_PER_SPECIES) {
      return uniqueUids;
    }

    changed = true;
    const mons = uniqueUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p));

    // Priorizamos conservar una pareja válida (M+F o especie+Ditto) con mejor puntuación genética
    let bestPair: [string, string] | null = null;
    let bestScore = -1;

    for (let i = 0; i < mons.length; i += 1) {
      for (let j = i + 1; j < mons.length; j += 1) {
        const a = mons[i];
        const b = mons[j];
        const spA = getSpeciesById(a.speciesId);
        const spB = getSpeciesById(b.speciesId);
        if (!spA || !spB) continue;
        if (spA.isDitto && spB.isDitto) continue;
        const validPair =
          spA.isDitto ||
          spB.isDitto ||
          (spA.id === spB.id &&
            ((a.gender === 'M' && b.gender === 'F') ||
              (a.gender === 'F' && b.gender === 'M')));
        if (!validPair) continue;
        const score = calculateGeneticScore(a) + calculateGeneticScore(b);
        if (score > bestScore) {
          bestScore = score;
          bestPair = [a.uid, b.uid];
        }
      }
    }

    const kept = bestPair ? [...bestPair] : uniqueUids.slice(0, MAX_BREEDERS_PER_SPECIES);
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

  // Separar intocables y rotables; los peores rotables salen desplazados hasta dejar 5
  const rotatables = pool
    .filter((p) => !isUntouchableInBacklog(p, config))
    .sort((a, b) => {
      // Si autoReleaseShinies=true, ante igual score preferimos conservar el shiny
      const scoreDiff = calculateGeneticScore(a) - calculateGeneticScore(b);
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
