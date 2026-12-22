import type { Egg, PokemonInstance, SaveState } from '../types';
import {
  applyAutoReplaceBreedersForZone,
  enforceAutoReleaseForBreedingZone,
  findBreedingZone,
  getHabitatBreedingZones,
} from './breedingZoneEngine';
import { MAX_SHOP_INCUBATORS } from './constants';
import {
  addPokemonAndRoute,
  registerDiscoveredSpecies,
  type NewPokemonRouteOutcome,
} from './habitatEngine';
import { createPokemonInstance } from './pokemonFactory';
import { defaultRng, type Rng } from './rng';

/** Capacidad de la incubadora dedicada para huevos comprados en la Tienda (1 por defecto). */
export function getMaxShopIncubators(state: SaveState): number {
  return state.maxIncubators ?? MAX_SHOP_INCUBATORS;
}

/** Alias retrocompatible para la capacidad de la incubadora de Tienda. */
export function getMaxIncubators(state: SaveState): number {
  return getMaxShopIncubators(state);
}

export function getShopEggs(state: SaveState): Egg[] {
  return state.eggs.filter((egg) => egg.source !== 'breeding');
}

export function getBreedingEggs(state: SaveState): Egg[] {
  return state.eggs.filter((egg) => egg.source === 'breeding');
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
      location: 'pc',
      habitatId: null,
      inheritedBranchId: egg.inheritedBranchId,
    },
    rng,
  );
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

  const maxShopIncubators = getMaxShopIncubators(state);
  const remainingEggs: Egg[] = [];
  const eggsToHatch: Egg[] = [];
  let activeShopEggsCount = 0;

  for (const egg of state.eggs) {
    // Los huevos de cría tienen 1 incubadora dedicada por especie (avanzan siempre en paralelo).
    // Los huevos de Tienda avanzan de 1 en 1 según `maxShopIncubators`.
    if (egg.source !== 'breeding') {
      if (activeShopEggsCount >= maxShopIncubators) {
        remainingEggs.push(egg);
        continue;
      }
      activeShopEggsCount += 1;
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

    // Si el huevo pertenece a una Zona de Cría activa de un hábitat, nace en su cola (`evaluation`)
    if (egg.source === 'breeding' && egg.habitatId && egg.breedingZoneId) {
      const targetZone = findBreedingZone(nextState, egg.habitatId, egg.breedingZoneId);
      if (targetZone && targetZone.groupId !== null) {
        const queuedNewborn: PokemonInstance = {
          ...newborn,
          location: 'evaluation',
          habitatId: egg.habitatId,
          breedingZoneId: egg.breedingZoneId,
        };
        const habitat = nextState.habitats[egg.habitatId];
        const nextZones = getHabitatBreedingZones(habitat).map((z) =>
          z.id === egg.breedingZoneId
            ? { ...z, queueUids: [...z.queueUids, queuedNewborn.uid] }
            : z,
        );
        let stateWithQueued: SaveState = {
          ...nextState,
          discoveredSpeciesIds: registerDiscoveredSpecies(
            nextState.discoveredSpeciesIds,
            queuedNewborn.speciesId,
          ),
          pokemon: [...nextState.pokemon, queuedNewborn],
          habitats: {
            ...nextState.habitats,
            [egg.habitatId]: {
              ...habitat,
              breedingZones: nextZones,
            },
          },
        };
        let outcome: NewPokemonRouteOutcome = 'evaluation';
        if (targetZone.autoReplaceBreeders) {
          stateWithQueued = applyAutoReplaceBreedersForZone(
            stateWithQueued,
            egg.habitatId,
            egg.breedingZoneId,
          ).state;
        }
        const zoneAfterReplace = findBreedingZone(
          stateWithQueued,
          egg.habitatId,
          egg.breedingZoneId,
        );
        if (zoneAfterReplace?.autoRelease) {
          const swept = enforceAutoReleaseForBreedingZone(
            stateWithQueued,
            egg.habitatId,
            egg.breedingZoneId,
            queuedNewborn.uid,
          );
          stateWithQueued = swept.state;
          outcome = swept.newcomerOutcome;
        }
        nextState = stateWithQueued;
        hatched.push({
          eggUid: egg.uid,
          pokemon: queuedNewborn,
          outcome,
        });
        continue;
      }
    }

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
