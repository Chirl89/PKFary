import { HABITAT_BY_TYPE, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import type {
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
  Species,
  SpeciesBreedingConfig,
} from '../types';
import {
  HABITAT_CAPACITY_PER_UPGRADE,
  HABITAT_INCOME_BONUS_PER_LEVEL,
  MAX_BREEDERS_PER_SPECIES,
  MAX_HABITAT_LEVEL,
  type ActionResult,
} from './constants';
import { calculateGeneticScore, isBestAbility, isBestNature } from './pokemonFactory';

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

export function getSpeciesFamilyId(speciesId: number): number {
  const species = getSpeciesById(speciesId);
  return species ? species.baseStageId : speciesId;
}

export function getSpeciesBreedingConfig(
  state: SaveState,
  speciesOrFamilyId: number,
): SpeciesBreedingConfig {
  const familyId = getSpeciesFamilyId(speciesOrFamilyId);
  const existing = state.speciesConfigs[familyId];
  if (existing) {
    return existing;
  }
  return {
    speciesId: familyId,
    breederUids: [],
    autoRelease: false,
    targetHabitatId: null,
    autoEvolveBranch: true,
    breedingProgress: 0,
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

  if (state.money < config.cost) {
    return {
      ok: false,
      error: `Saldo insuficiente para desbloquear ${config.name} (cuesta ${config.cost}, disponible ${state.money}).`,
    };
  }

  const nextUnlockedHms =
    config.hm && !state.unlockedHms.includes(config.hm)
      ? [...state.unlockedHms, config.hm]
      : state.unlockedHms;

  const nextHabitat: HabitatState = {
    ...habitatState,
    unlocked: true,
  };

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - config.cost,
      unlockedHms: nextUnlockedHms,
      habitats: {
        ...state.habitats,
        [habitatId]: nextHabitat,
      },
    },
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
  const baseCost = Math.max(500, Math.round(config.cost * 0.6));
  return Math.round(baseCost * Math.pow(1.8, Math.max(0, currentLevel - 1)));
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

  const nextHabitat: HabitatState = {
    ...habitatState,
    level: habitatState.level + 1,
    capacity: habitatState.capacity + HABITAT_CAPACITY_PER_UPGRADE,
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

  let familyId: number;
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
    familyId = targetSpecies.baseStageId;
  } else {
    familyId = species.baseStageId;
    if (targetFamilyId !== undefined && getSpeciesFamilyId(targetFamilyId) !== familyId) {
      return {
        ok: false,
        error: `El ejemplar #${species.id} solo puede asignarse a su propia familia (#${familyId}).`,
      };
    }
  }

  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const currentConfig = speciesConfigs[familyId] ?? getSpeciesBreedingConfig(state, familyId);

  if (currentConfig.breederUids.length >= MAX_BREEDERS_PER_SPECIES) {
    return {
      ok: false,
      error: `La Zona de Cría de la familia #${familyId} ya tiene ${MAX_BREEDERS_PER_SPECIES} reproductores.`,
    };
  }

  const nextConfigs: Record<number, SpeciesBreedingConfig> = {
    ...speciesConfigs,
    [familyId]: {
      ...currentConfig,
      speciesId: familyId,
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
  speciesOrFamilyId: number,
  patch: Partial<
    Pick<SpeciesBreedingConfig, 'autoRelease' | 'targetHabitatId' | 'autoEvolveBranch'>
  >,
): ActionResult<SaveState> {
  const familyId = getSpeciesFamilyId(speciesOrFamilyId);
  const existing = getSpeciesBreedingConfig(state, familyId);

  if (patch.targetHabitatId !== undefined && patch.targetHabitatId !== null) {
    if (!HABITAT_MAP[patch.targetHabitatId]) {
      return { ok: false, error: `Hábitat destino inválido: ${patch.targetHabitatId}.` };
    }
  }

  const nextConfig: SpeciesBreedingConfig = {
    ...existing,
    ...patch,
    speciesId: familyId,
  };

  return {
    ok: true,
    state: {
      ...state,
      speciesConfigs: {
        ...state.speciesConfigs,
        [familyId]: nextConfig,
      },
    },
  };
}

/**
 * Reglas de protección dura contra suelta automática accidental:
 * Nunca suelta shinies, Legendarios, Ditto, ejemplares únicos de su familia,
 * ejemplares con mejor puntuación genética que el peor reproductor,
 * ni ejemplares con doble ★ (naturaleza ★ + habilidad ★) si ningún reproductor lo tiene.
 */
export function shouldProtectFromAutoRelease(
  state: SaveState,
  candidate: PokemonInstance,
): boolean {
  if (candidate.isShiny) return true;

  const species = getSpeciesById(candidate.speciesId);
  if (!species) return true;
  if (species.isLegendary || species.isDitto) return true;

  const familyId = species.baseStageId;
  const config = getSpeciesBreedingConfig(state, familyId);
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));

  const sameFamilyOthers = state.pokemon.filter((p) => {
    if (p.uid === candidate.uid) return false;
    const s = getSpeciesById(p.speciesId);
    return s?.baseStageId === familyId;
  });

  if (sameFamilyOthers.length === 0) {
    return true;
  }

  const nonDittoBreeders = config.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => {
      if (!p) return false;
      const s = getSpeciesById(p.speciesId);
      return Boolean(s && !s.isDitto);
    });

  if (nonDittoBreeders.length === 0) {
    return true;
  }

  const candidateScore = calculateGeneticScore(candidate);
  const minBreederScore = Math.min(
    ...nonDittoBreeders.map((breeder) => calculateGeneticScore(breeder)),
  );
  if (candidateScore > minBreederScore) {
    return true;
  }

  const candidateHasDoubleStar =
    isBestNature(species, candidate.nature) && isBestAbility(species, candidate.ability);

  if (candidateHasDoubleStar) {
    const anyBreederHasDoubleStar = nonDittoBreeders.some((breeder) => {
      const bSpecies = getSpeciesById(breeder.speciesId);
      if (!bSpecies) return false;
      return (
        isBestNature(bSpecies, breeder.nature) && isBestAbility(bSpecies, breeder.ability)
      );
    });
    if (!anyBreederHasDoubleStar) {
      return true;
    }
  }

  return false;
}

export type NewPokemonRouteOutcome = 'habitat' | 'evaluation' | 'released';

/**
 * Inserta un Pokémon recién nacido o adquirido en el estado y aplica las reglas
 * de la familia (hábitat destino -> suelta automática protegida -> evaluación).
 */
export function addPokemonAndRoute(
  state: SaveState,
  pokemon: PokemonInstance,
): { state: SaveState; outcome: NewPokemonRouteOutcome } {
  const discoveredSpeciesIds = registerDiscoveredSpecies(
    state.discoveredSpeciesIds,
    pokemon.speciesId,
  );

  const familyId = getSpeciesFamilyId(pokemon.speciesId);
  const config = getSpeciesBreedingConfig(state, familyId);

  // 1. Intentar enviar a hábitat destino si está configurado, desbloqueado, compatible y con sitio
  if (config.targetHabitatId) {
    const targetHabitat = state.habitats[config.targetHabitatId];
    if (
      targetHabitat?.unlocked &&
      targetHabitat.pokemonUids.length < targetHabitat.capacity &&
      isSpeciesCompatibleWithHabitat(pokemon.speciesId, config.targetHabitatId)
    ) {
      const placedPokemon: PokemonInstance = {
        ...pokemon,
        location: 'habitat',
        habitatId: config.targetHabitatId,
      };
      return {
        outcome: 'habitat',
        state: {
          ...state,
          discoveredSpeciesIds,
          pokemon: [...state.pokemon, placedPokemon],
          habitats: {
            ...state.habitats,
            [config.targetHabitatId]: {
              ...targetHabitat,
              pokemonUids: [...targetHabitat.pokemonUids, placedPokemon.uid],
            },
          },
        },
      };
    }
  }

  // 2. Comprobar suelta automática (respetando protecciones duras)
  if (config.autoRelease && !shouldProtectFromAutoRelease(state, pokemon)) {
    return {
      outcome: 'released',
      state: {
        ...state,
        discoveredSpeciesIds,
      },
    };
  }

  // 3. Por defecto pasa a Evaluación para revisión manual en el PC Hub
  const evalPokemon: PokemonInstance = {
    ...pokemon,
    location: 'evaluation',
    habitatId: null,
  };

  return {
    outcome: 'evaluation',
    state: {
      ...state,
      discoveredSpeciesIds,
      pokemon: [...state.pokemon, evalPokemon],
    },
  };
}
