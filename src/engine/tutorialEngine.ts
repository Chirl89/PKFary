import { pickDefaultMovesForSpecies } from '../data/battleCatalog';
import { getSpeciesById } from '../data/speciesCatalog';
import type {
  PokemonGender,
  PokemonInstance,
  SaveState,
  TutorialState,
  TutorialStepId,
} from '../types';
import {
  DITTO_SPECIES_ID,
  STARTER_INITIAL_LEVEL,
  type KantoStarterSpeciesId,
} from './constants';
import { registerDiscoveredSpecies } from './habitatEngine';
import { createPokemonInstance, rollReasonableStarterIvs } from './pokemonFactory';
import { defaultRng, type Rng } from './rng';
import { getBattleTeamUids } from './teamEngine';

export const TUTORIAL_CATERPIE_SPECIES_ID = 10;
export const TUTORIAL_STARTER_BOOST_LEVEL = 12;
export const TUTORIAL_EXPEDITION_ZONE_ID = 'kanto-bosque-verde';

export const TUTORIAL_STEP_ORDER: readonly TutorialStepId[] = [
  'train_starter',
  'expedition_caterpies',
  'unlock_bug_habitat',
  'breed_caterpies',
  'retrieve_starter',
  'first_battle',
  'ditto_reward',
  'evolution_stones',
] as const;

export function createInitialTutorialState(): TutorialState {
  return {
    step: 'train_starter',
    completed: false,
    starterMovesReviewed: false,
    dittoGranted: false,
    starterBoostedToLv12: false,
  };
}

/** Devuelve `true` si el tutorial guiado está activo (aún no completado ni omitido). */
export function isTutorialActive(state: Pick<SaveState, 'tutorial'>): boolean {
  return Boolean(state.tutorial && !state.tutorial.completed);
}

/** Devuelve el paso activo del tutorial, o `null` si ya terminó o no existe. */
export function getActiveTutorialStep(
  state: Pick<SaveState, 'tutorial'>,
): TutorialStepId | null {
  if (!state.tutorial || state.tutorial.completed) {
    return null;
  }
  return state.tutorial.step;
}

/**
 * Devuelve el inicial débil frente al inicial elegido por el jugador
 * (para garantizar la primera victoria en `kanto-intro-1`):
 * - Bulbasaur (#1) -> Squirtle (#7)
 * - Charmander (#4) -> Bulbasaur (#1)
 * - Squirtle (#7) -> Charmander (#4)
 */
export function getWeakStarterSpeciesId(
  starterSpeciesId: KantoStarterSpeciesId,
): KantoStarterSpeciesId {
  switch (starterSpeciesId) {
    case 1:
      return 7;
    case 4:
      return 1;
    case 7:
      return 4;
  }
}

/** Localiza al inicial del jugador dentro de `state.pokemon`. */
export function findTutorialStarterPokemon(
  state: SaveState,
): PokemonInstance | undefined {
  if (state.starterSpeciesId) {
    const exact = state.pokemon.find((p) => p.speciesId === state.starterSpeciesId);
    if (exact) return exact;
    // Si ya evolucionó por alguna razón, buscamos por baseStageId
    const byLine = state.pokemon.find((p) => {
      const sp = getSpeciesById(p.speciesId);
      return sp?.baseStageId === state.starterSpeciesId;
    });
    if (byLine) return byLine;
  }
  return state.pokemon.find(
    (p) =>
      p.speciesId !== TUTORIAL_CATERPIE_SPECIES_ID &&
      p.speciesId !== DITTO_SPECIES_ID,
  );
}

/**
 * Devuelve qué géneros de Caterpie (`♂` / `♀`) le faltan aún al jugador para
 * completar la pareja asegurada del paso `expedition_caterpies`.
 */
export function getMissingTutorialCaterpieGenders(
  state: Pick<SaveState, 'pokemon'>,
): Array<'M' | 'F'> {
  let hasMale = false;
  let hasFemale = false;
  for (const mon of state.pokemon) {
    if (mon.speciesId !== TUTORIAL_CATERPIE_SPECIES_ID) continue;
    if (mon.gender === 'M') hasMale = true;
    if (mon.gender === 'F') hasFemale = true;
  }
  const missing: Array<'M' | 'F'> = [];
  if (!hasMale) missing.push('M');
  if (!hasFemale) missing.push('F');
  return missing;
}

/** Comprueba si el jugador ya tiene una pareja válida en el hábitat Bicho. */
function hasBugHabitatBreedingPair(state: SaveState): boolean {
  const bugHabitat = state.habitats.bicho;
  if (!bugHabitat?.unlocked) return false;
  const zones = bugHabitat.breedingZones ?? [];
  return zones.some((z) => z.breederUids.length >= 2);
}

/**
 * Sube de forma scriptada al inicial a `Nv. 12` (una única vez) y actualiza sus
 * movimientos por defecto al llegar al paso `retrieve_starter`, de modo que
 * disponga de su ataque elemental + su movimiento de Nv. 12 para elegir sus 4 ataques.
 */
function applyScriptedStarterBoost(state: SaveState): SaveState {
  const tutorial = state.tutorial;
  if (!tutorial || tutorial.starterBoostedToLv12) return state;

  const starter = findTutorialStarterPokemon(state);
  if (!starter) {
    return {
      ...state,
      tutorial: {
        ...tutorial,
        starterBoostedToLv12: true,
      },
    };
  }

  const nextLevel = Math.max(starter.level, TUTORIAL_STARTER_BOOST_LEVEL);
  const nextMoves = pickDefaultMovesForSpecies(starter.speciesId, nextLevel);
  const nextPokemon = state.pokemon.map((mon) =>
    mon.uid === starter.uid
      ? {
          ...mon,
          level: nextLevel,
          xpProgress: 0,
          moves: nextMoves,
        }
      : mon,
  );

  return {
    ...state,
    pokemon: nextPokemon,
    tutorial: {
      ...tutorial,
      starterBoostedToLv12: true,
    },
  };
}

/**
 * Entrega el Ditto único al jugador (si todavía no lo posee), protegido en el PC
 * a Nv. 5 con IVs equilibrados (~100), y lo registra en `discoveredSpeciesIds`.
 */
export function grantTutorialDitto(
  state: SaveState,
  rng: Rng = defaultRng,
): SaveState {
  const alreadyHasDitto = state.pokemon.some(
    (p) => p.speciesId === DITTO_SPECIES_ID,
  );
  const tutorial = state.tutorial;

  let nextPokemon = state.pokemon;
  let nextDiscovered = state.discoveredSpeciesIds;
  if (!alreadyHasDitto) {
    const ditto = createPokemonInstance(
      {
        speciesId: DITTO_SPECIES_ID,
        level: STARTER_INITIAL_LEVEL,
        ivs: rollReasonableStarterIvs(rng),
        isShiny: false,
        location: 'pc',
        habitatId: null,
      },
      rng,
    );
    nextPokemon = [...state.pokemon, ditto];
    nextDiscovered = registerDiscoveredSpecies(
      state.discoveredSpeciesIds,
      DITTO_SPECIES_ID,
    );
  }

  const nextTutorial: TutorialState | undefined = tutorial
    ? {
        ...tutorial,
        dittoGranted: true,
        step:
          !tutorial.completed && tutorial.step === 'ditto_reward'
            ? 'evolution_stones'
            : tutorial.step,
      }
    : undefined;

  return {
    ...state,
    pokemon: nextPokemon,
    discoveredSpeciesIds: nextDiscovered,
    tutorial: nextTutorial,
  };
}

/** Marca que el jugador ya revisó/editó los 4 ataques del inicial durante `retrieve_starter`. */
export function markTutorialStarterMovesReviewed(state: SaveState): SaveState {
  if (!state.tutorial || state.tutorial.completed) return state;
  if (state.tutorial.starterMovesReviewed) return state;
  return reconcileTutorialState({
    ...state,
    tutorial: {
      ...state.tutorial,
      starterMovesReviewed: true,
    },
  });
}

/** Marca el tutorial como completado desde el paso final `evolution_stones`. */
export function completeTutorial(
  state: SaveState,
  rng: Rng = defaultRng,
): SaveState {
  if (!state.tutorial || state.tutorial.completed) return state;
  const withDitto = state.tutorial.dittoGranted
    ? state
    : grantTutorialDitto(state, rng);
  return {
    ...withDitto,
    tutorial: {
      ...(withDitto.tutorial ?? createInitialTutorialState()),
      completed: true,
      dittoGranted: true,
    },
  };
}

/**
 * Omite el tutorial en cualquier momento de forma segura:
 * - Entrega automáticamente a Ditto si aún no se había entregado (evita soft-lock).
 * - Marca el tutorial como completado y omitido, liberando XP y toda la UI.
 */
export function skipTutorial(
  state: SaveState,
  rng: Rng = defaultRng,
): SaveState {
  if (!state.tutorial || state.tutorial.completed) return state;
  const withDitto = grantTutorialDitto(state, rng);
  return {
    ...withDitto,
    tutorial: {
      ...(withDitto.tutorial ?? createInitialTutorialState()),
      completed: true,
      skipped: true,
      dittoGranted: true,
    },
  };
}

/**
 * Evalúa las condiciones reales del estado y avanza automáticamente los pasos
 * del tutorial que ya se hayan cumplido (puro, determinista y sin bucles).
 */
export function reconcileTutorialState(state: SaveState): SaveState {
  if (!state.tutorial || state.tutorial.completed) {
    return state;
  }

  let current = state;
  let guard = 0;

  while (current.tutorial && !current.tutorial.completed && guard < 10) {
    guard += 1;
    const step = current.tutorial.step;

    if (step === 'train_starter') {
      const hasTrainingLevel = current.pokemon.some(
        (p) => p.location === 'training' && (p.trainingMode ?? 'level') === 'level',
      );
      if (!hasTrainingLevel) break;
      current = {
        ...current,
        tutorial: { ...current.tutorial, step: 'expedition_caterpies' },
      };
      continue;
    }

    if (step === 'expedition_caterpies') {
      const missing = getMissingTutorialCaterpieGenders(current);
      if (missing.length > 0) {
        // Salvaguarda: si se quedó sin pases antes de capturar ambos Caterpie, garantizar 1 pase.
        if ((current.starterExpeditionPasses ?? 0) <= 0) {
          current = {
            ...current,
            starterExpeditionPasses: 1,
          };
        }
        break;
      }
      current = {
        ...current,
        tutorial: { ...current.tutorial, step: 'unlock_bug_habitat' },
      };
      continue;
    }

    if (step === 'unlock_bug_habitat') {
      if (!current.habitats.bicho?.unlocked) break;
      current = {
        ...current,
        tutorial: { ...current.tutorial, step: 'breed_caterpies' },
      };
      continue;
    }

    if (step === 'breed_caterpies') {
      if (!hasBugHabitatBreedingPair(current)) break;
      current = applyScriptedStarterBoost({
        ...current,
        tutorial: { ...current.tutorial, step: 'retrieve_starter' },
      });
      continue;
    }

    if (step === 'retrieve_starter') {
      // Garantizar el salto a Nv. 12 por si se llegó aquí tras recarga/migración
      if (!current.tutorial.starterBoostedToLv12) {
        current = applyScriptedStarterBoost(current);
      }
      const tut = current.tutorial;
      if (!tut) break;
      const starter = findTutorialStarterPokemon(current);
      const teamUids = getBattleTeamUids(current);
      const starterReady =
        starter !== undefined &&
        starter.location !== 'training' &&
        teamUids.includes(starter.uid) &&
        Boolean(tut.starterMovesReviewed);
      if (!starterReady) break;
      current = {
        ...current,
        tutorial: { ...tut, step: 'first_battle' },
      };
      continue;
    }

    if (step === 'first_battle') {
      const kantoIntroCleared =
        current.leagueProgress?.byRegion?.kanto?.introClearedCount ?? 0;
      if (kantoIntroCleared < 1) break;
      current = {
        ...current,
        tutorial: { ...current.tutorial, step: 'ditto_reward' },
      };
      continue;
    }

    // `ditto_reward` y `evolution_stones` avanzan explícitamente por confirmación del jugador
    break;
  }

  return current;
}

/**
 * Helper para expediciones: devuelve el género de Caterpie asegurado que corresponde
 * generar ahora en `kanto-bosque-verde`, o `null` si ya no toca encuentro asegurado.
 */
export function getNextGuaranteedTutorialCaterpieGender(
  state: SaveState | undefined,
  zoneId: string,
  alreadyInSessionGenders: readonly PokemonGender[] = [],
): 'M' | 'F' | null {
  if (!state || !isTutorialActive(state)) return null;
  if (state.tutorial?.step !== 'expedition_caterpies') return null;
  if (zoneId !== TUTORIAL_EXPEDITION_ZONE_ID) return null;

  const missing = getMissingTutorialCaterpieGenders(state).filter(
    (g) => !alreadyInSessionGenders.includes(g),
  );
  return missing[0] ?? null;
}
