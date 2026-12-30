import { NATURE_MODIFIERS, type NatureStatCode } from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import type {
  CalculatedBattleStats,
  Evs,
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
 */
export function calculatePokemonBattleStats(
  pokemon: PokemonInstance,
): CalculatedBattleStats | null {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) return null;

  const level = Math.max(1, Math.min(100, Math.floor(pokemon.level)));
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
    return Math.floor(raw * getNatureMultiplier(pokemon.nature, code));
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
    if (!mon || mon.location === 'habitat') continue;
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
 * por estar marcado como Favorito o pertenecer al Equipo de Combate.
 */
export function isPokemonProtectedFromHabitat(
  state: SaveState,
  pokemon: PokemonInstance,
): boolean {
  return Boolean(pokemon.isFavorite) || isPokemonInBattleTeam(state, pokemon.uid);
}

/**
 * Devuelve un mensaje legible explicando por qué el Pokémon no puede exponerse en hábitats
 * ni soltarse, o `null` si no tiene protección de Favorito/Equipo.
 */
export function getPokemonHabitatProtectionReason(
  state: SaveState,
  pokemon: PokemonInstance,
): string | null {
  const isFav = Boolean(pokemon.isFavorite);
  const inTeam = isPokemonInBattleTeam(state, pokemon.uid);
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

  const nextPokemon = pokemon.pendingAutoRelease
    ? state.pokemon.map((p) => {
        if (p.uid !== pokemonUid) return p;
        const copy: PokemonInstance = { ...p };
        delete copy.pendingAutoRelease;
        return copy;
      })
    : state.pokemon;

  return {
    ok: true,
    state: {
      ...state,
      pokemon: nextPokemon,
      battleTeamUids: [...currentTeam, pokemonUid],
    },
  };
}

export function removePokemonFromBattleTeam(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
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

export function moveBattleTeamMember(
  state: SaveState,
  pokemonUid: string,
  delta: -1 | 1,
): ActionResult<SaveState> {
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
