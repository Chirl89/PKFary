import { getSpeciesById } from '../data/speciesCatalog';
import {
  NATURES,
  type HabitatId,
  type Ivs,
  type NatureId,
  type PokemonGender,
  type PokemonInstance,
  type PokemonLocation,
  type Species,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  IV_KEYS,
  IV_MAX,
  IV_MIN,
  MAX_IV_TOTAL,
  MAX_LEVEL,
} from './constants';
import { defaultRng, generateUid, pickRandom, randomInt, type Rng } from './rng';

export interface CreatePokemonOptions {
  speciesId: number;
  level?: number;
  gender?: PokemonGender;
  ivs?: Partial<Ivs>;
  nature?: NatureId;
  ability?: string;
  isShiny?: boolean;
  shinyChance?: number;
  location?: PokemonLocation;
  habitatId?: HabitatId | null;
  inheritedBranchId?: number;
  uid?: string;
}

export function clampIv(value: number): number {
  return Math.max(IV_MIN, Math.min(IV_MAX, Math.round(value)));
}

export function rollRandomIvs(rng: Rng = defaultRng, minIv = IV_MIN, maxIv = IV_MAX): Ivs {
  return {
    hp: randomInt(rng, minIv, maxIv),
    atk: randomInt(rng, minIv, maxIv),
    def: randomInt(rng, minIv, maxIv),
    spa: randomInt(rng, minIv, maxIv),
    spd: randomInt(rng, minIv, maxIv),
    spe: randomInt(rng, minIv, maxIv),
  };
}

export function calculateIvTotal(ivs: Ivs): number {
  let total = 0;
  for (const key of IV_KEYS) {
    total += ivs[key];
  }
  return total;
}

export function calculateIvPercent(ivs: Ivs): number {
  return Math.round((calculateIvTotal(ivs) / MAX_IV_TOTAL) * 1000) / 10;
}

export function isBestNature(species: Species, nature: NatureId): boolean {
  return species.bestNatures.includes(nature);
}

export function isBestAbility(species: Species, ability: string): boolean {
  return species.bestAbilities.includes(ability);
}

/**
 * Puntuación genética unificada usada para economía del Safari y decisiones de suelta automática.
 * Combina IVs (0..186), naturaleza ★ (+18), habilidad ★ (+18) y shiny (+40).
 */
export function calculateGeneticScore(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'ivs' | 'nature' | 'ability' | 'isShiny'>,
): number {
  const species = getSpeciesById(pokemon.speciesId);
  let score = calculateIvTotal(pokemon.ivs);

  if (species) {
    if (isBestNature(species, pokemon.nature)) score += 18;
    if (isBestAbility(species, pokemon.ability)) score += 18;
  }

  if (pokemon.isShiny) {
    score += 40;
  }

  return score;
}

export function rollGender(species: Species, rng: Rng = defaultRng): PokemonGender {
  if (!species.hasGender || species.isDitto) {
    return null;
  }
  return rng.next() < 0.5 ? 'M' : 'F';
}

export function createPokemonInstance(
  options: CreatePokemonOptions,
  rng: Rng = defaultRng,
): PokemonInstance {
  const species = getSpeciesById(options.speciesId);
  if (!species) {
    throw new Error(`Especie desconocida: ${options.speciesId}`);
  }

  const rolledIvs = rollRandomIvs(rng);
  const ivs: Ivs = {
    hp: clampIv(options.ivs?.hp ?? rolledIvs.hp),
    atk: clampIv(options.ivs?.atk ?? rolledIvs.atk),
    def: clampIv(options.ivs?.def ?? rolledIvs.def),
    spa: clampIv(options.ivs?.spa ?? rolledIvs.spa),
    spd: clampIv(options.ivs?.spd ?? rolledIvs.spd),
    spe: clampIv(options.ivs?.spe ?? rolledIvs.spe),
  };

  const gender: PokemonGender =
    !species.hasGender || species.isDitto
      ? null
      : options.gender !== undefined
        ? options.gender
        : rollGender(species, rng);

  const nature = options.nature ?? pickRandom(rng, NATURES);
  const ability =
    options.ability && species.abilities.includes(options.ability)
      ? options.ability
      : pickRandom(rng, species.abilities);

  const shinyChance = options.shinyChance ?? BASE_SHINY_CHANCE;
  const isShiny = options.isShiny ?? rng.next() < shinyChance;
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(options.level ?? 1)));
  const location: PokemonLocation = options.location ?? 'evaluation';
  const habitatId: HabitatId | null = location === 'habitat' ? (options.habitatId ?? null) : null;

  const instance: PokemonInstance = {
    uid: options.uid ?? generateUid(rng, 'pkm'),
    speciesId: species.id,
    level,
    xpProgress: 0,
    gender,
    ivs,
    nature,
    ability,
    isShiny,
    location,
    habitatId,
  };

  if (options.inheritedBranchId !== undefined) {
    instance.inheritedBranchId = options.inheritedBranchId;
  }

  return instance;
}
