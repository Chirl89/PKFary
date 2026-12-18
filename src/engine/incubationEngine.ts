import { SPECIES_LIST } from '../data/speciesCatalog';
import type { Egg, HabitatId, PokemonInstance, SaveState } from '../types';
import {
  BASE_SHINY_CHANCE,
  DEFAULT_MAX_INCUBATORS,
  INCUBATION_SECONDS,
} from './constants';
import {
  addPokemonAndRoute,
  getCompatibleHabitatIds,
  type NewPokemonRouteOutcome,
} from './habitatEngine';
import {
  createPokemonInstance,
  rollGender,
  rollRandomIvs,
} from './pokemonFactory';
import { defaultRng, generateUid, pickRandom, type Rng } from './rng';
import { NATURES } from '../types';

export function getMaxIncubators(state: SaveState): number {
  return state.maxIncubators ?? DEFAULT_MAX_INCUBATORS;
}

export function hatchEggToPokemon(egg: Egg, rng: Rng = defaultRng): PokemonInstance {
  return createPokemonInstance(
    {
      speciesId: egg.speciesId,
      level: 1,
      gender: egg.gender,
      ivs: egg.ivs,
      nature: egg.nature,
      ability: egg.ability,
      isShiny: egg.isShiny,
      location: 'evaluation',
      habitatId: null,
      inheritedBranchId: egg.inheritedBranchId,
    },
    rng,
  );
}

/**
 * Crea un huevo de regalo de visitantes compatible con los hábitats desbloqueados
 * (nunca Legendario ni Ditto, con IVs ligeramente bonificados 10..31).
 */
export function createVisitorGiftEgg(
  state: SaveState,
  rng: Rng = defaultRng,
): Egg | null {
  const unlockedHabitatIds = new Set<HabitatId>(
    (Object.keys(state.habitats) as HabitatId[]).filter(
      (id) => state.habitats[id].unlocked,
    ),
  );

  if (unlockedHabitatIds.size === 0) {
    return null;
  }

  const eligibleSpecies = SPECIES_LIST.filter((species) => {
    if (species.id !== species.baseStageId) return false;
    if (species.isLegendary || species.isDitto) return false;
    return getCompatibleHabitatIds(species).some((hId) => unlockedHabitatIds.has(hId));
  });

  if (eligibleSpecies.length === 0) {
    return null;
  }

  const chosen = pickRandom(rng, eligibleSpecies);
  const totalTicks = INCUBATION_SECONDS[chosen.growthTier];

  return {
    uid: generateUid(rng, 'gift'),
    speciesId: chosen.id,
    ivs: rollRandomIvs(rng, 10, 31),
    nature: pickRandom(rng, NATURES),
    ability: pickRandom(rng, chosen.abilities),
    gender: rollGender(chosen, rng),
    isShiny: rng.next() < BASE_SHINY_CHANCE * 2,
    ticksRemaining: totalTicks,
    totalTicks,
    source: 'visitor_gift',
    isLegendary: false,
  };
}

export interface HatchedEggRecord {
  eggUid: string;
  pokemon: PokemonInstance;
  outcome: NewPokemonRouteOutcome;
}

export interface IncubationTickResult {
  state: SaveState;
  hatched: HatchedEggRecord[];
}

export function processIncubationTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
): IncubationTickResult {
  if (dtSeconds <= 0 || state.eggs.length === 0) {
    return { state, hatched: [] };
  }

  const maxIncubators = getMaxIncubators(state);
  const remainingEggs: Egg[] = [];
  const eggsToHatch: Egg[] = [];

  for (let i = 0; i < state.eggs.length; i += 1) {
    const egg = state.eggs[i];
    // Solo avanzan los huevos que ocupan una incubadora activa
    if (i >= maxIncubators) {
      remainingEggs.push(egg);
      continue;
    }

    const nextTicks = Math.max(0, egg.ticksRemaining - dtSeconds);
    if (nextTicks <= 0) {
      eggsToHatch.push(egg);
    } else {
      remainingEggs.push({
        ...egg,
        ticksRemaining: nextTicks,
      });
    }
  }

  let nextState: SaveState = {
    ...state,
    eggs: remainingEggs,
  };

  const hatched: HatchedEggRecord[] = [];
  for (const egg of eggsToHatch) {
    const newborn = hatchEggToPokemon(egg, rng);
    const routed = addPokemonAndRoute(nextState, newborn);
    nextState = routed.state;
    hatched.push({
      eggUid: egg.uid,
      pokemon: newborn,
      outcome: routed.outcome,
    });
  }

  return {
    state: nextState,
    hatched,
  };
}
