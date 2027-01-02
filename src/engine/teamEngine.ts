import { pickDefaultMovesForSpecies } from '../data/battleCatalog';
import { NATURE_MODIFIERS, type NatureStatCode } from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import type {
  CalculatedBattleStats,
  Evs,
  HabitatId,
  PokemonInstance,
  SaveState,
} from '../types';
import { MAX_BATTLE_TEAM_SIZE, type ActionResult } from './constants';

export const ZERO_EVS: Readonly<Evs> = {
  hp: 0,
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

const SHEDINJA_SPECIES_ID = 292;

/**
 * Devuelve los EVs saneados de un Pokémon (0 por defecto si aún no ha entrenado).
 */
export function getPokemonEvs(pokemon: PokemonInstance): Evs {
  const raw = pokemon.evs;
  if (!raw) return { ...ZERO_EVS };
  return {
    hp: Math.max(0, Math.min(252, Math.floor(raw.hp || 0))),
    atk: Math.max(0, Math.min(252, Math.floor(raw.atk || 0))),
    def: Math.max(0, Math.min(252, Math.floor(raw.def || 0))),
    spa: Math.max(0, Math.min(252, Math.floor(raw.spa || 0))),
    spd: Math.max(0, Math.min(252, Math.floor(raw.spd || 0))),
    spe: Math.max(0, Math.min(252, Math.floor(raw.spe || 0))),
  };
}

/**
 * Devuelve la naturaleza efectiva en combate de un Pokémon:
 * si recibió una Menta de Naturaleza, aplica `mintNature`; en caso contrario, su `nature` original.
 * Nota: la cría sigue heredando siempre `pokemon.nature`.
 */
export function getEffectiveBattleNature(
  pokemon: Pick<PokemonInstance, 'nature' | 'mintNature'>,
): PokemonInstance['nature'] {
  return pokemon.mintNature ?? pokemon.nature;
}

function getNatureMultiplier(nature: PokemonInstance['nature'], code: NatureStatCode): number {
  const mod = NATURE_MODIFIERS[nature];
  if (!mod) return 1;
  if (mod.up === code) return 1.1;
  if (mod.down === code) return 0.9;
  return 1;
}

/**
 * Calcula las estadísticas reales de combate (fórmula oficial Gen 3+):
 * - PS: floor(((2 * Base + IV + floor(EV / 4)) * Nivel) / 100) + Nivel + 10 (Shedinja = 1).
 * - Resto: floor((floor(((2 * Base + IV + floor(EV / 4)) * Nivel) / 100) + 5) * Naturaleza).
 * Permite opcionalmente `levelOverride` (p. ej. `BATTLE_FLAT_LEVEL = 50`) para previsualizar combate.
 */
export function calculatePokemonBattleStats(
  pokemon: PokemonInstance,
  levelOverride?: number,
): CalculatedBattleStats | null {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) return null;

  const rawLevel = typeof levelOverride === 'number' ? levelOverride : pokemon.level;
  const level = Math.max(1, Math.min(100, Math.floor(rawLevel)));
  const evs = getPokemonEvs(pokemon);
  const { stats: base } = species;
  const { ivs } = pokemon;

  const hp =
    species.id === SHEDINJA_SPECIES_ID || base.hp <= 1
      ? 1
      : Math.floor(((2 * base.hp + ivs.hp + Math.floor(evs.hp / 4)) * level) / 100) +
        level +
        10;

  const calcOther = (
    baseVal: number,
    ivVal: number,
    evVal: number,
    code: NatureStatCode,
  ): number => {
    const raw = Math.floor(((2 * baseVal + ivVal + Math.floor(evVal / 4)) * level) / 100) + 5;
    return Math.floor(raw * getNatureMultiplier(getEffectiveBattleNature(pokemon), code));
  };

  const atk = calcOther(base.atk, ivs.atk, evs.atk, 'Atq');
  const def = calcOther(base.def, ivs.def, evs.def, 'Def');
  const spa = calcOther(base.spa, ivs.spa, evs.spa, 'AtE');
  const spd = calcOther(base.spd, ivs.spd, evs.spd, 'DfE');
  const spe = calcOther(base.spe, ivs.spe, evs.spe, 'Vel');

  return {
    hp,
    atk,
    def,
    spa,
    spd,
    spe,
    total: hp + atk + def + spa + spd + spe,
  };
}

/**
 * Devuelve la lista saneada de UIDs del Equipo de Combate (máx. 6),
 * filtrando referencias huérfanas o Pokémon que ya no estén en ubicación protegida.
 */
export function getBattleTeamUids(state: SaveState): string[] {
  const raw = state.battleTeamUids;
  if (!raw || raw.length === 0) return [];

  const byUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const result: string[] = [];
  const seen = new Set<string>();

  for (const uid of raw) {
    if (seen.has(uid)) continue;
    const mon = byUid.get(uid);
    if (!mon || mon.location === 'habitat' || mon.location === 'training') continue;
    seen.add(uid);
    result.push(uid);
    if (result.length >= MAX_BATTLE_TEAM_SIZE) break;
  }

  return result;
}

/** Devuelve las instancias completas de los miembros del Equipo de Combate en orden `1..6`. */
export function getBattleTeamPokemon(state: SaveState): PokemonInstance[] {
  const byUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  return getBattleTeamUids(state)
    .map((uid) => byUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));
}

export function isPokemonInBattleTeam(state: SaveState, pokemonUid: string): boolean {
  return getBattleTeamUids(state).includes(pokemonUid);
}

/**
 * Indica si el Pokémon está protegido contra envío/suelta en hábitats Safari
 * por estar marcado como Favorito, pertenecer al Equipo de Combate o estar Entrenando.
 */
export function isPokemonProtectedFromHabitat(
  state: SaveState,
  pokemon: PokemonInstance,
): boolean {
  return (
    Boolean(pokemon.isFavorite) ||
    pokemon.location === 'training' ||
    isPokemonInBattleTeam(state, pokemon.uid)
  );
}

/**
 * Devuelve un mensaje legible explicando por qué el Pokémon no puede exponerse en hábitats
 * ni soltarse, o `null` si no tiene protección de Favorito/Equipo/Entrenamiento.
 */
export function getPokemonHabitatProtectionReason(
  state: SaveState,
  pokemon: PokemonInstance,
): string | null {
  const isFav = Boolean(pokemon.isFavorite);
  const inTeam = isPokemonInBattleTeam(state, pokemon.uid);
  const isTraining = pokemon.location === 'training';
  if (isTraining) {
    return 'Este Pokémon está en la Zona de Entrenamiento. Retíralo primero de Entrenamiento antes de enviarlo a un hábitat o soltarlo.';
  }
  if (isFav && inTeam) {
    return 'Este Pokémon es Favorito y forma parte de tu Equipo de Combate. Quítalo primero para poder enviarlo a un hábitat o soltarlo.';
  }
  if (inTeam) {
    return 'Este Pokémon forma parte de tu Equipo de Combate. Quítalo del equipo antes de enviarlo a un hábitat o soltarlo.';
  }
  if (isFav) {
    return 'Este Pokémon está marcado como Favorito. Desmarca Favorito antes de enviarlo a un hábitat o soltarlo.';
  }
  return null;
}

/**
 * Retira limpiamente a un Pokémon de cualquier Zona de Cría (Pareja, Candidato de equipo o Rancho)
 * dejando libre su hueco y reseteando la zona a `groupId: null` si queda vacía y sin huevos.
 * Devuelve el Pokémon a `location: 'pc'` si estaba en `breeding` o `evaluation`.
 */
export function detachPokemonFromBreedingZonesInState(
  state: SaveState,
  pokemonUid: string,
): SaveState {
  const target = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!target) return state;

  let zoneChanged = false;
  const nextHabitats = { ...state.habitats };

  for (const habitatId of Object.keys(state.habitats) as HabitatId[]) {
    const hab = state.habitats[habitatId];
    const zones = hab.breedingZones;
    if (!zones || zones.length === 0) continue;

    let habChanged = false;
    const nextZones = zones.map((zone) => {
      const inBreeders = zone.breederUids.includes(pokemonUid);
      const inQueue = zone.queueUids.includes(pokemonUid);
      const isTeamCandidate = zone.teamCandidateUid === pokemonUid;
      if (!inBreeders && !inQueue && !isTeamCandidate) return zone;

      habChanged = true;
      zoneChanged = true;
      const nextBreeders = inBreeders
        ? zone.breederUids.filter((id) => id !== pokemonUid)
        : zone.breederUids;
      const nextQueue = inQueue
        ? zone.queueUids.filter((id) => id !== pokemonUid)
        : zone.queueUids;
      const nextTeamCandidate = isTeamCandidate ? null : (zone.teamCandidateUid ?? null);

      const zoneIsEmpty =
        nextBreeders.length === 0 && nextQueue.length === 0 && nextTeamCandidate === null;
      const hasZoneEggs = state.eggs.some(
        (egg) => egg.source === 'breeding' && egg.breedingZoneId === zone.id,
      );

      return {
        ...zone,
        groupId: zoneIsEmpty && !hasZoneEggs ? null : zone.groupId,
        breederUids: nextBreeders,
        teamCandidateUid: nextTeamCandidate,
        queueUids: nextQueue,
        breedingProgress: inBreeders ? 0 : zone.breedingProgress,
        affinityEstablished: inBreeders ? false : zone.affinityEstablished,
        affinityPairKey: inBreeders ? undefined : zone.affinityPairKey,
        ...(zoneIsEmpty && !hasZoneEggs
          ? {
              useCustomSettings: false,
              targetNature: null,
              targetAbility: null,
              slotSpecialItems: [null, null] as [null, null],
              breederSpecialItems: {},
              equippedEvolutionItemId: null,
              equippedSpecialItemId: null,
              equippedItemId: null,
            }
          : {}),
      };
    });

    if (habChanged) {
      nextHabitats[habitatId] = {
        ...hab,
        breedingZones: nextZones,
      };
    }
  }

  const wasInBreeding =
    target.location === 'breeding' ||
    target.location === 'evaluation' ||
    Boolean(target.breedingZoneId);

  if (!zoneChanged && !wasInBreeding) return state;

  const nextPokemon = wasInBreeding
    ? state.pokemon.map((p) => {
        if (p.uid !== pokemonUid) return p;
        const copy: PokemonInstance = {
          ...p,
          location: 'pc',
          habitatId: null,
          breedingZoneId: null,
        };
        delete copy.pendingAutoRelease;
        return copy;
      })
    : state.pokemon;

  const detached: SaveState = {
    ...state,
    habitats: zoneChanged ? nextHabitats : state.habitats,
    pokemon: nextPokemon,
  };
  return evictSoloDittoFromBreedingZones(detached);
}

/**
 * Si alguna Zona de Cría queda con Ditto como único reproductor en la pareja (`breederUids`),
 * devuelve automáticamente a Ditto al PC y resetea la zona a vacía (`groupId: null`) si no
 * quedan otros Pokémon ni huevos incubando.
 */
export function evictSoloDittoFromBreedingZones(state: SaveState): SaveState {
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const evictedDittoUids = new Set<string>();
  let habitatsChanged = false;
  const nextHabitats = { ...state.habitats };

  for (const habitatId of Object.keys(state.habitats) as HabitatId[]) {
    const hab = state.habitats[habitatId];
    const zones = hab.breedingZones;
    if (!zones || zones.length === 0) continue;

    let habChanged = false;
    const nextZones = zones.map((zone) => {
      if (zone.breederUids.length !== 1) return zone;
      const soleUid = zone.breederUids[0];
      const soleMon = pokemonByUid.get(soleUid);
      if (!soleMon || !getSpeciesById(soleMon.speciesId)?.isDitto) return zone;

      habChanged = true;
      evictedDittoUids.add(soleUid);

      const zoneIsEmpty =
        zone.queueUids.length === 0 && (zone.teamCandidateUid ?? null) === null;
      const hasZoneEggs = state.eggs.some((egg) => egg.breedingZoneId === zone.id);
      const shouldResetZone = zoneIsEmpty && !hasZoneEggs;

      return {
        ...zone,
        groupId: shouldResetZone ? null : zone.groupId,
        useCustomSettings: shouldResetZone ? false : zone.useCustomSettings,
        targetNature: shouldResetZone ? null : (zone.targetNature ?? null),
        targetAbility: shouldResetZone ? null : (zone.targetAbility ?? null),
        breederUids: [],
        breedingProgress: 0,
        affinityEstablished: false,
        affinityPairKey: undefined,
        ...(shouldResetZone
          ? {
              slotSpecialItems: [null, null] as [null, null],
              breederSpecialItems: {},
              equippedEvolutionItemId: null,
              equippedSpecialItemId: null,
              equippedItemId: null,
            }
          : {}),
      };
    });

    if (habChanged) {
      nextHabitats[habitatId] = {
        ...hab,
        breedingZones: nextZones,
      };
      habitatsChanged = true;
    }
  }

  if (!habitatsChanged && evictedDittoUids.size === 0) {
    return state;
  }

  const nextPokemon = state.pokemon.map((p) => {
    if (!evictedDittoUids.has(p.uid)) return p;
    const copy: PokemonInstance = {
      ...p,
      location: 'pc',
      habitatId: null,
      breedingZoneId: null,
    };
    delete copy.pendingAutoRelease;
    return copy;
  });

  return {
    ...state,
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };
}

/**
 * Migración segura para partidas previas al Paso 80:
 * saca de cualquier Zona de Cría a los miembros del Equipo de Combate (exclusividad Equipo ↔ Cría).
 */
export function detachBattleTeamFromBreedingZones(state: SaveState): SaveState {
  const teamUids = getBattleTeamUids(state);
  if (teamUids.length === 0) return state;
  let current = state;
  for (const uid of teamUids) {
    const mon = current.pokemon.find((p) => p.uid === uid);
    if (mon && (mon.location === 'breeding' || mon.location === 'evaluation' || mon.breedingZoneId)) {
      current = detachPokemonFromBreedingZonesInState(current, uid);
    }
  }
  return current;
}

export function togglePokemonFavorite(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const nextFavorite = !pokemon.isFavorite;
  if (nextFavorite && pokemon.location === 'habitat') {
    return {
      ok: false,
      error: 'Retira este Pokémon del hábitat al PC antes de marcarlo como Favorito.',
    };
  }

  const nextPokemon = state.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    if (nextFavorite) {
      const next: PokemonInstance = { ...p, isFavorite: true };
      if (next.pendingAutoRelease) {
        delete next.pendingAutoRelease;
      }
      return next;
    }
    const copy: PokemonInstance = { ...p };
    delete copy.isFavorite;
    return copy;
  });

  return {
    ok: true,
    state: {
      ...state,
      pokemon: nextPokemon,
    },
  };
}

export function addPokemonToBattleTeam(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes cambiar los miembros del equipo mientras tienes un reto de Liga en curso.',
    };
  }

  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  if (pokemon.location === 'habitat') {
    return {
      ok: false,
      error: 'Retira este Pokémon del hábitat antes de añadirlo a tu Equipo de Combate.',
    };
  }

  const currentTeam = getBattleTeamUids(state);
  if (currentTeam.includes(pokemonUid)) {
    return { ok: false, error: 'Este Pokémon ya está en tu Equipo de Combate.' };
  }

  if (currentTeam.length >= MAX_BATTLE_TEAM_SIZE) {
    return {
      ok: false,
      error: `Tu Equipo de Combate ya está completo (${MAX_BATTLE_TEAM_SIZE}/${MAX_BATTLE_TEAM_SIZE}). Retira antes a un miembro.`,
    };
  }

  // Exclusividad Equipo ↔ Cría y Entrenamiento: sale limpiamente de Cría o Entrenamiento
  const detachedState = detachPokemonFromBreedingZonesInState(state, pokemonUid);

  const nextPokemon = detachedState.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    const copy: PokemonInstance = { ...p };
    if (copy.location === 'training') {
      copy.location = 'pc';
      copy.habitatId = null;
      copy.breedingZoneId = null;
      delete copy.trainingMode;
      delete copy.equippedTrainingItemId;
    }
    if (copy.pendingAutoRelease) {
      delete copy.pendingAutoRelease;
    }
    if (!copy.moves || copy.moves.length === 0) {
      copy.moves = pickDefaultMovesForSpecies(copy.speciesId, copy.level);
    }
    return copy;
  });

  return {
    ok: true,
    state: {
      ...detachedState,
      pokemon: nextPokemon,
      battleTeamUids: [...currentTeam, pokemonUid],
    },
  };
}

export function removePokemonFromBattleTeam(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes cambiar los miembros del equipo mientras tienes un reto de Liga en curso.',
    };
  }

  const currentTeam = getBattleTeamUids(state);
  if (!currentTeam.includes(pokemonUid)) {
    return { ok: false, error: 'Ese Pokémon no está en tu Equipo de Combate.' };
  }

  return {
    ok: true,
    state: {
      ...state,
      battleTeamUids: currentTeam.filter((uid) => uid !== pokemonUid),
    },
  };
}

/**
 * Retira a un miembro del Equipo de Combate y opcionalmente lo sustituye en su misma plaza
 * por otro Pokémon libre del PC (sin tocar Pokémon de Hábitats, Cría ni Entrenamiento).
 */
export function replaceOrDetachBattleTeamMember(
  state: SaveState,
  removedUid: string,
  replacementUid?: string | null,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes cambiar los miembros del equipo mientras tienes un reto de Liga en curso.',
    };
  }

  const currentTeam = getBattleTeamUids(state);
  const idx = currentTeam.indexOf(removedUid);
  if (idx === -1) {
    return { ok: false, error: 'Ese Pokémon no está en tu Equipo de Combate.' };
  }

  if (!replacementUid) {
    return {
      ok: true,
      state: {
        ...state,
        battleTeamUids: currentTeam.filter((uid) => uid !== removedUid),
      },
    };
  }

  if (replacementUid === removedUid) {
    return { ok: false, error: 'El sustituto debe ser un Pokémon distinto.' };
  }

  if (currentTeam.includes(replacementUid)) {
    return { ok: false, error: 'El sustituto elegido ya forma parte de tu Equipo de Combate.' };
  }

  const replacement = state.pokemon.find((p) => p.uid === replacementUid);
  if (!replacement) {
    return { ok: false, error: `Pokémon sustituto no encontrado: ${replacementUid}.` };
  }

  if (replacement.location !== 'pc') {
    return {
      ok: false,
      error: 'El sustituto para el Equipo de Combate debe estar disponible en el PC.',
    };
  }

  const nextTeam = [...currentTeam];
  nextTeam[idx] = replacementUid;

  const needsDefaultMoves = !replacement.moves || replacement.moves.length === 0;
  const nextPokemon = needsDefaultMoves
    ? state.pokemon.map((p) =>
        p.uid === replacementUid
          ? { ...p, moves: pickDefaultMovesForSpecies(p.speciesId, p.level) }
          : p,
      )
    : state.pokemon;

  return {
    ok: true,
    state: {
      ...state,
      pokemon: nextPokemon,
      battleTeamUids: nextTeam,
    },
  };
}

/**
 * Devuelve los candidatos disponibles en PC para sustituir a un miembro del Equipo de Combate
 * (ordenados por Favorito, Nivel, suma de IVs y especie).
 */
export function getBattleTeamReplacementCandidates(
  state: SaveState,
  excludeUid?: string,
): PokemonInstance[] {
  const teamSet = new Set(getBattleTeamUids(state));
  return state.pokemon
    .filter((p) => {
      if (p.location !== 'pc') return false;
      if (excludeUid && p.uid === excludeUid) return false;
      if (teamSet.has(p.uid)) return false;
      return true;
    })
    .sort((a, b) => {
      const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
      if (favDiff !== 0) return favDiff;
      if (b.level !== a.level) return b.level - a.level;
      const ivA = a.ivs.hp + a.ivs.atk + a.ivs.def + a.ivs.spa + a.ivs.spd + a.ivs.spe;
      const ivB = b.ivs.hp + b.ivs.atk + b.ivs.def + b.ivs.spa + b.ivs.spd + b.ivs.spe;
      if (ivB !== ivA) return ivB - ivA;
      return a.speciesId - b.speciesId;
    });
}

export function moveBattleTeamMember(
  state: SaveState,
  pokemonUid: string,
  delta: -1 | 1,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet?.kind === 'gym') {
    return {
      ok: false,
      error: 'No puedes reordenar el equipo en medio de un Gimnasio.',
    };
  }

  const currentTeam = getBattleTeamUids(state);
  const idx = currentTeam.indexOf(pokemonUid);
  if (idx === -1) {
    return { ok: false, error: 'Ese Pokémon no está en tu Equipo de Combate.' };
  }

  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= currentTeam.length) {
    return { ok: false, error: 'No se puede mover más en esa dirección.' };
  }

  const nextTeam = [...currentTeam];
  const temp = nextTeam[idx];
  nextTeam[idx] = nextTeam[targetIdx];
  nextTeam[targetIdx] = temp;

  return {
    ok: true,
    state: {
      ...state,
      battleTeamUids: nextTeam,
    },
  };
}

/**
 * Intercambia directamente la posición de dos miembros del Equipo de Combate.
 */
export function swapBattleTeamMembers(
  state: SaveState,
  firstUid: string,
  secondUid: string,
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet?.kind === 'gym') {
    return {
      ok: false,
      error: 'No puedes reordenar el equipo en medio de un Gimnasio.',
    };
  }

  if (firstUid === secondUid) {
    return { ok: true, state };
  }

  const currentTeam = getBattleTeamUids(state);
  const firstIdx = currentTeam.indexOf(firstUid);
  const secondIdx = currentTeam.indexOf(secondUid);

  if (firstIdx === -1 || secondIdx === -1) {
    return { ok: false, error: 'Ambos Pokémon deben pertenecer a tu Equipo de Combate.' };
  }

  const nextTeam = [...currentTeam];
  const temp = nextTeam[firstIdx];
  nextTeam[firstIdx] = nextTeam[secondIdx];
  nextTeam[secondIdx] = temp;

  return {
    ok: true,
    state: {
      ...state,
      battleTeamUids: nextTeam,
    },
  };
}
