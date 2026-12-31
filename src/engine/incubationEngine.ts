import { getSpeciesById } from '../data/speciesCatalog';
import type { Egg, HabitatId, PokemonInstance, SaveState } from '../types';
import {
  applyAutoReplaceBreedersForZone,
  canMemberBelongToZoneGroup,
  enforceAutoReleaseForBreedingZone,
  findBreedingZone,
  getHabitatBreedingZones,
  processBreedingZoneSupplyForSource,
  resolveEffectiveZoneSettings,
  syncZoneTeamCandidate,
} from './breedingZoneEngine';
import { MAX_SHOP_INCUBATORS } from './constants';
import {
  addPokemonAndRoute,
  getCompatibleHabitatIds,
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

    // Si el huevo pertenece a una Zona de Cría activa de un hábitat, verificamos si sigue siendo de la misma familia
    if (egg.source === 'breeding' && egg.habitatId && egg.breedingZoneId) {
      const targetZone = findBreedingZone(nextState, egg.habitatId, egg.breedingZoneId);
      if (
        targetZone &&
        targetZone.groupId !== null &&
        canMemberBelongToZoneGroup(newborn, targetZone.groupId)
      ) {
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
        const effectiveTargetSettings = resolveEffectiveZoneSettings(
          stateWithQueued,
          egg.habitatId,
          targetZone,
        ).settings;
        if (
          effectiveTargetSettings.reserveBestForTeam &&
          effectiveTargetSettings.prioritizeTeamOverBreeders
        ) {
          stateWithQueued = syncZoneTeamCandidate(
            stateWithQueued,
            egg.habitatId,
            egg.breedingZoneId,
          );
          if (effectiveTargetSettings.autoReplaceBreeders) {
            stateWithQueued = applyAutoReplaceBreedersForZone(
              stateWithQueued,
              egg.habitatId,
              egg.breedingZoneId,
            ).state;
          }
        } else {
          if (effectiveTargetSettings.autoReplaceBreeders) {
            stateWithQueued = applyAutoReplaceBreedersForZone(
              stateWithQueued,
              egg.habitatId,
              egg.breedingZoneId,
            ).state;
          }
          if (effectiveTargetSettings.reserveBestForTeam) {
            stateWithQueued = syncZoneTeamCandidate(
              stateWithQueued,
              egg.habitatId,
              egg.breedingZoneId,
            );
          }
        }
        // Abastecimiento 1:1 a zona destino vinculada (independiente de `autoRelease`)
        stateWithQueued = processBreedingZoneSupplyForSource(
          stateWithQueued,
          egg.habitatId,
          egg.breedingZoneId,
        ).state;
        const zoneAfterReplace = findBreedingZone(
          stateWithQueued,
          egg.habitatId,
          egg.breedingZoneId,
        );
        const effectiveAfterReplace = zoneAfterReplace
          ? resolveEffectiveZoneSettings(stateWithQueued, egg.habitatId, zoneAfterReplace).settings
          : null;
        if (effectiveAfterReplace?.autoRelease) {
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

      // Huevo huérfano (la zona se vació o cambió a otra familia):
      // - Shinies y Legendarios van directos al PC para protegerlos de capturas accidentales.
      // - El resto va directo a un hábitat compatible con hueco libre (priorizando `egg.habitatId`),
      //   y solo al PC si no queda ninguna plaza compatible libre.
      const newbornSpecies = getSpeciesById(newborn.speciesId);
      const isProtectedOrphan = newborn.isShiny || Boolean(newbornSpecies?.isLegendary);

      if (!isProtectedOrphan && newbornSpecies) {
        const compatibleIds = getCompatibleHabitatIds(newbornSpecies);
        const preferredOrder: HabitatId[] = compatibleIds.includes(egg.habitatId)
          ? [egg.habitatId, ...compatibleIds.filter((id) => id !== egg.habitatId)]
          : compatibleIds;
        const targetHabitatId = preferredOrder.find((id) => {
          const h = nextState.habitats[id];
          return Boolean(h && h.unlocked && h.pokemonUids.length < h.capacity);
        });

        if (targetHabitatId) {
          const placedNewborn: PokemonInstance = {
            ...newborn,
            location: 'habitat',
            habitatId: targetHabitatId,
          };
          const targetHabitat = nextState.habitats[targetHabitatId];
          nextState = {
            ...nextState,
            discoveredSpeciesIds: registerDiscoveredSpecies(
              nextState.discoveredSpeciesIds,
              placedNewborn.speciesId,
            ),
            pokemon: [...nextState.pokemon, placedNewborn],
            habitats: {
              ...nextState.habitats,
              [targetHabitatId]: {
                ...targetHabitat,
                pokemonUids: [...targetHabitat.pokemonUids, placedNewborn.uid],
              },
            },
          };
          hatched.push({
            eggUid: egg.uid,
            pokemon: placedNewborn,
            outcome: 'habitat',
          });
          continue;
        }
      }

      // Si es Shiny/Legendario o no hay hueco compatible libre, entra protegido al PC
      const pcNewborn: PokemonInstance = {
        ...newborn,
        location: 'pc',
        habitatId: null,
      };
      nextState = {
        ...nextState,
        discoveredSpeciesIds: registerDiscoveredSpecies(
          nextState.discoveredSpeciesIds,
          pcNewborn.speciesId,
        ),
        pokemon: [...nextState.pokemon, pcNewborn],
      };
      hatched.push({
        eggUid: egg.uid,
        pokemon: pcNewborn,
        outcome: 'pc',
      });
      continue;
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
