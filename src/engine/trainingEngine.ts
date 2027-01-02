import {
  getLearnableMovesAtLevel,
  getMoveById,
  pickDefaultMovesForSpecies,
} from '../data/battleCatalog';
import { getSpeciesById } from '../data/speciesCatalog';
import type { Evs, PokemonInstance, SaveState } from '../types';
import {
  EV_MAX_PER_STAT,
  EV_MAX_TOTAL,
  EV_RESET_ALL_COST,
  EV_RESET_STAT_COST,
  MAX_LEVEL,
  MAX_POKEMON_MOVES,
  MAX_TRAINING_EV_SLOTS,
  MAX_TRAINING_LEVEL_SLOTS,
  TRAINING_SECONDS_PER_EV,
  type ActionResult,
} from './constants';
import {
  detachPokemonFromBreedingZonesInState,
  getBattleTeamUids,
  getPokemonEvs,
  ZERO_EVS,
} from './teamEngine';

export const EV_STAT_KEYS: readonly (keyof Evs)[] = [
  'hp',
  'atk',
  'def',
  'spa',
  'spd',
  'spe',
] as const;

export function getPokemonEvTotal(pokemon: PokemonInstance): number {
  const evs = getPokemonEvs(pokemon);
  return evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
}

export function getTrainingLevelPokemon(state: SaveState): PokemonInstance[] {
  return state.pokemon.filter(
    (p) => p.location === 'training' && (p.trainingMode ?? 'level') === 'level',
  );
}

export function getTrainingEvPokemon(state: SaveState): PokemonInstance[] {
  return state.pokemon.filter(
    (p) => p.location === 'training' && p.trainingMode === 'ev',
  );
}

/**
 * Indica si un Pokémon en la Zona de Entrenamiento ya alcanzó el tope de lo que está entrenando:
 * - En Nivel puro: alcanzó `Nv. 100`.
 * - En EVs: alcanzó `252` en la estadística objetivo o `510` EVs totales.
 */
export function isPokemonTrainingComplete(mon: PokemonInstance): boolean {
  if (mon.location !== 'training') return false;
  if (mon.trainingMode === 'ev') {
    const stat = mon.trainingEvStat;
    if (!stat) return false;
    const evs = getPokemonEvs(mon);
    const total = evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
    return evs[stat] >= EV_MAX_PER_STAT || total >= EV_MAX_TOTAL;
  }
  return mon.level >= MAX_LEVEL;
}

/** Número de Pokémon en Entrenamiento que ya han completado su objetivo (requieren atención). */
export function getTrainingAttentionCount(state: SaveState): number {
  let count = 0;
  for (const mon of state.pokemon) {
    if (isPokemonTrainingComplete(mon)) count += 1;
  }
  return count;
}

/**
 * Devuelve los movimientos efectivos (hasta 4 IDs válidos) de un Pokémon.
 * Si aún no tiene movimientos guardados o están vacíos, calcula automáticamente
 * los mejores por nivel (`pickDefaultMovesForSpecies`).
 */
export function getEffectivePokemonMoves(pokemon: PokemonInstance): number[] {
  const raw = pokemon.moves;
  if (Array.isArray(raw) && raw.length > 0) {
    const valid: number[] = [];
    const seen = new Set<number>();
    for (const id of raw) {
      const numericId = typeof id === 'number' ? id : Number(id);
      if (!Number.isFinite(numericId) || seen.has(numericId)) continue;
      if (!getMoveById(numericId)) continue;
      seen.add(numericId);
      valid.push(numericId);
      if (valid.length >= MAX_POKEMON_MOVES) break;
    }
    if (valid.length > 0) return valid;
  }
  return pickDefaultMovesForSpecies(pokemon.speciesId, pokemon.level);
}

/**
 * Devuelve los movimientos que un Pokémon puede equipar en el selector:
 * - Todos los movimientos aprendibles de su especie actual hasta su nivel (`move.level <= pokemon.level`).
 * - Más cualquier movimiento previo (p. ej. de su pre-evolución) que ya conserve actualmente en `pokemon.moves`.
 */
export function getSelectableMoveIdsForPokemon(pokemon: PokemonInstance): {
  learnable: Array<{ moveId: number; level: number }>;
  retainedLegacyIds: number[];
} {
  const learnableEntries = getLearnableMovesAtLevel(pokemon.speciesId, pokemon.level);
  const learnableSet = new Set(learnableEntries.map((e) => e.moveId));
  const currentMoves = getEffectivePokemonMoves(pokemon);
  const retainedLegacyIds = currentMoves.filter((id) => !learnableSet.has(id));
  return {
    learnable: learnableEntries.map((e) => ({ moveId: e.moveId, level: e.level })),
    retainedLegacyIds,
  };
}

/**
 * Asigna un Pokémon a la zona de entrenamiento de **Nivel puro** (6 plazas, XP `1×`, sin EVs).
 * Si estaba en una Zona de Cría (Pareja, Candidato de equipo o Rancho), sale limpiamente de ella.
 */
export function assignPokemonToLevelTraining(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes entrenar Pokémon mientras tienes un reto de Liga en curso.',
    };
  }
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }
  if (pokemon.location === 'habitat') {
    return {
      ok: false,
      error: 'Retira este Pokémon del hábitat antes de enviarlo a Entrenamiento.',
    };
  }
  if (pokemon.location === 'training' && (pokemon.trainingMode ?? 'level') === 'level') {
    return { ok: false, error: 'Este Pokémon ya está entrenando Nivel.' };
  }

  const currentLevelTrainers = getTrainingLevelPokemon(state);
  if (currentLevelTrainers.length >= MAX_TRAINING_LEVEL_SLOTS) {
    return {
      ok: false,
      error: `Todas las plazas de entrenamiento de Nivel están ocupadas (${MAX_TRAINING_LEVEL_SLOTS}/${MAX_TRAINING_LEVEL_SLOTS}).`,
    };
  }

  const detachedState = detachPokemonFromBreedingZonesInState(state, pokemonUid);
  const nextBattleTeamUids = (detachedState.battleTeamUids ?? []).filter((id) => id !== pokemonUid);
  const nextPokemon = detachedState.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    const next: PokemonInstance = {
      ...p,
      location: 'training',
      habitatId: null,
      breedingZoneId: null,
      trainingMode: 'level',
      moves: getEffectivePokemonMoves(p),
    };
    delete next.pendingAutoRelease;
    return next;
  });

  return {
    ok: true,
    state: {
      ...detachedState,
      battleTeamUids: nextBattleTeamUids,
      pokemon: nextPokemon,
    },
  };
}

/**
 * Asigna un Pokémon a la zona de entrenamiento de **EVs** (2 plazas, ~10,5 EVs/h, sin XP).
 * Si estaba en una Zona de Cría, sale limpiamente de ella.
 */
export function assignPokemonToEvTraining(
  state: SaveState,
  pokemonUid: string,
  stat: keyof Evs,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes entrenar Pokémon mientras tienes un reto de Liga en curso.',
    };
  }
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }
  if (pokemon.location === 'habitat') {
    return {
      ok: false,
      error: 'Retira este Pokémon del hábitat antes de enviarlo a Entrenamiento de EVs.',
    };
  }

  const alreadyInEv = pokemon.location === 'training' && pokemon.trainingMode === 'ev';
  if (!alreadyInEv) {
    const currentEvTrainers = getTrainingEvPokemon(state);
    if (currentEvTrainers.length >= MAX_TRAINING_EV_SLOTS) {
      return {
        ok: false,
        error: `Todas las plazas de entrenamiento de EVs están ocupadas (${MAX_TRAINING_EV_SLOTS}/${MAX_TRAINING_EV_SLOTS}).`,
      };
    }
  }

  const detachedState = detachPokemonFromBreedingZonesInState(state, pokemonUid);
  const nextBattleTeamUids = (detachedState.battleTeamUids ?? []).filter((id) => id !== pokemonUid);
  const nextPokemon = detachedState.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    const statChanged = p.trainingEvStat !== stat;
    const next: PokemonInstance = {
      ...p,
      location: 'training',
      habitatId: null,
      breedingZoneId: null,
      trainingMode: 'ev',
      trainingEvStat: stat,
      evProgress: statChanged ? 0 : (p.evProgress ?? 0),
      moves: getEffectivePokemonMoves(p),
    };
    delete next.pendingAutoRelease;
    delete next.equippedTrainingItemId;
    return next;
  });

  return {
    ok: true,
    state: {
      ...detachedState,
      battleTeamUids: nextBattleTeamUids,
      pokemon: nextPokemon,
    },
  };
}

/** Cambia la estadística objetivo de un Pokémon que ya está entrenando EVs. */
export function setTrainingEvStat(
  state: SaveState,
  pokemonUid: string,
  stat: keyof Evs,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon || pokemon.location !== 'training' || pokemon.trainingMode !== 'ev') {
    return { ok: false, error: 'Este Pokémon no está en una plaza de entrenamiento de EVs.' };
  }
  if (pokemon.trainingEvStat === stat) {
    return { ok: true, state };
  }

  return {
    ok: true,
    state: {
      ...state,
      pokemon: state.pokemon.map((p) =>
        p.uid === pokemonUid
          ? { ...p, trainingEvStat: stat, evProgress: 0 }
          : p,
      ),
    },
  };
}

/** Retira a un Pokémon de Entrenamiento devolviéndolo al PC (mantiene Equipo y Favorito). */
export function removePokemonFromTraining(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon || pokemon.location !== 'training') {
    return { ok: false, error: 'Este Pokémon no está entrenando actualmente.' };
  }

  return {
    ok: true,
    state: {
      ...state,
      pokemon: state.pokemon.map((p) => {
        if (p.uid !== pokemonUid) return p;
        const copy: PokemonInstance = {
          ...p,
          location: 'pc',
          habitatId: null,
          breedingZoneId: null,
        };
        delete copy.trainingMode;
        delete copy.equippedTrainingItemId;
        return copy;
      }),
    },
  };
}

/** Resetea una estadística individual de EVs a 0 por `6.000 ₽`. */
export function resetPokemonEvStat(
  state: SaveState,
  pokemonUid: string,
  stat: keyof Evs,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }
  const evs = getPokemonEvs(pokemon);
  if (evs[stat] <= 0) {
    return { ok: false, error: 'Esa estadística ya tiene 0 EVs.' };
  }
  if (state.money < EV_RESET_STAT_COST) {
    return {
      ok: false,
      error: `Necesitas ${EV_RESET_STAT_COST.toLocaleString('es-ES')} ₽ para resetear esa estadística.`,
    };
  }

  const nextEvs: Evs = { ...evs, [stat]: 0 };
  return {
    ok: true,
    state: {
      ...state,
      money: state.money - EV_RESET_STAT_COST,
      pokemon: state.pokemon.map((p) =>
        p.uid === pokemonUid
          ? {
              ...p,
              evs: nextEvs,
              evProgress: p.trainingEvStat === stat ? 0 : p.evProgress,
            }
          : p,
      ),
    },
  };
}

/** Resetea todos los EVs del Pokémon a 0 por `10.000 ₽`. */
export function resetAllPokemonEvs(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }
  if (getPokemonEvTotal(pokemon) <= 0) {
    return { ok: false, error: 'Este Pokémon ya tiene 0 EVs en total.' };
  }
  if (state.money < EV_RESET_ALL_COST) {
    return {
      ok: false,
      error: `Necesitas ${EV_RESET_ALL_COST.toLocaleString('es-ES')} ₽ para resetear todos los EVs.`,
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - EV_RESET_ALL_COST,
      pokemon: state.pokemon.map((p) =>
        p.uid === pokemonUid
          ? {
              ...p,
              evs: { ...ZERO_EVS },
              evProgress: 0,
            }
          : p,
      ),
    },
  };
}

/**
 * Actualiza los 1..4 movimientos de combate de un Pokémon desde cualquier ubicación.
 * Permite equipar cualquier movimiento aprendible por su especie actual hasta su nivel
 * o conservar movimientos que ya conocía de una pre-evolución.
 */
export function setPokemonMoves(
  state: SaveState,
  pokemonUid: string,
  moveIds: number[],
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const deduped: number[] = [];
  const seen = new Set<number>();
  for (const id of moveIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push(id);
  }

  if (deduped.length === 0) {
    return { ok: false, error: 'El Pokémon debe conocer al menos 1 movimiento.' };
  }
  if (deduped.length > MAX_POKEMON_MOVES) {
    return { ok: false, error: `Un Pokémon puede llevar como máximo ${MAX_POKEMON_MOVES} movimientos.` };
  }

  const { learnable, retainedLegacyIds } = getSelectableMoveIdsForPokemon(pokemon);
  const allowedSet = new Set<number>([
    ...learnable.map((e) => e.moveId),
    ...retainedLegacyIds,
  ]);

  for (const id of deduped) {
    if (!getMoveById(id) || !allowedSet.has(id)) {
      return {
        ok: false,
        error: 'Uno de los movimientos seleccionados no está disponible para esta especie y nivel.',
      };
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      pokemon: state.pokemon.map((p) =>
        p.uid === pokemonUid
          ? {
              ...p,
              moves: deduped,
              movesCustomized: true,
            }
          : p,
      ),
    },
  };
}

/**
 * Avanza el entrenamiento pasivo de EVs (`~10,5 EVs/h`, invariante a saltos offline `dt`)
 * para los Pokémon en plazas de EVs (`location === 'training' && trainingMode === 'ev'`).
 */
export function processTrainingEvTick(
  state: SaveState,
  dtSeconds: number,
): { state: SaveState; evGainsCount: number } {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, evGainsCount: 0 };
  }

  let anyChanged = false;
  let evGainsCount = 0;

  const nextPokemon = state.pokemon.map((mon) => {
    if (mon.location !== 'training' || mon.trainingMode !== 'ev' || !mon.trainingEvStat) {
      return mon;
    }

    const stat = mon.trainingEvStat;
    const evs = getPokemonEvs(mon);
    const total = evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
    const remainingStatCap = Math.max(0, EV_MAX_PER_STAT - evs[stat]);
    const remainingTotalCap = Math.max(0, EV_MAX_TOTAL - total);
    const maxGainable = Math.min(remainingStatCap, remainingTotalCap);

    if (maxGainable <= 0) {
      if ((mon.evProgress ?? 0) !== 0) {
        anyChanged = true;
        return { ...mon, evProgress: 0 };
      }
      return mon;
    }

    const rawProgress = (mon.evProgress ?? 0) + dtSeconds / TRAINING_SECONDS_PER_EV;
    const wholeGain = Math.min(maxGainable, Math.floor(rawProgress));
    const nextProgress = wholeGain >= maxGainable ? 0 : rawProgress - wholeGain;

    if (wholeGain === 0 && nextProgress === (mon.evProgress ?? 0)) {
      return mon;
    }

    anyChanged = true;
    evGainsCount += wholeGain;
    const nextEvs: Evs = wholeGain > 0 ? { ...evs, [stat]: evs[stat] + wholeGain } : evs;

    return {
      ...mon,
      evs: nextEvs,
      evProgress: nextProgress,
    };
  });

  if (!anyChanged) {
    return { state, evGainsCount: 0 };
  }

  return {
    state: {
      ...state,
      pokemon: nextPokemon,
    },
    evGainsCount,
  };
}

/**
 * Cuenta cuántos ejemplares de la misma línea evolutiva (`baseStageId`) están actualmente
 * en Entrenamiento o en el Equipo de Combate para mostrar la nota informativa en Zona de Cría.
 */
export function getLineTrainingAndTeamCounts(
  state: SaveState,
  groupId: number,
): { trainingLevelCount: number; trainingEvCount: number; teamCount: number; totalUnique: number } {
  const groupSpecies = getSpeciesById(groupId);
  if (!groupSpecies) {
    return { trainingLevelCount: 0, trainingEvCount: 0, teamCount: 0, totalUnique: 0 };
  }
  const teamSet = new Set(getBattleTeamUids(state));
  let trainingLevelCount = 0;
  let trainingEvCount = 0;
  let teamCount = 0;
  let totalUnique = 0;

  for (const mon of state.pokemon) {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp || sp.baseStageId !== groupSpecies.baseStageId) continue;
    const isTraining = mon.location === 'training';
    const isInTeam = teamSet.has(mon.uid);
    if (!isTraining && !isInTeam) continue;
    totalUnique += 1;
    if (isTraining) {
      if (mon.trainingMode === 'ev') trainingEvCount += 1;
      else trainingLevelCount += 1;
    }
    if (isInTeam) teamCount += 1;
  }

  return { trainingLevelCount, trainingEvCount, teamCount, totalUnique };
}
