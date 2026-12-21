import {
  getSpeciesById,
  getSpeciesGroupId,
  isUnbranchedPreEvoGroup,
} from '../data/speciesCatalog';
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
 * Remapea una habilidad al evolucionar de `oldSpecies` a `newSpecies`.
 * Fuente única de verdad compartida entre evolución real y proyección genética a etapa final.
 */
export function remapAbilityForEvolution(
  currentAbility: string,
  oldSpecies: Species,
  newSpecies: Species,
): string {
  if (newSpecies.abilities.includes(currentAbility)) {
    return currentAbility;
  }

  if (isBestAbility(oldSpecies, currentAbility) && newSpecies.bestAbilities.length > 0) {
    return newSpecies.bestAbilities[0];
  }

  const oldIndex = oldSpecies.abilities.indexOf(currentAbility);
  if (oldIndex >= 0 && oldIndex < newSpecies.abilities.length) {
    return newSpecies.abilities[oldIndex];
  }

  return newSpecies.abilities[0];
}

function findEvolutionPathIds(
  fromId: number,
  targetId: number,
  visited: Set<number> = new Set(),
): number[] | null {
  if (fromId === targetId) return [fromId];
  if (visited.has(fromId)) return null;
  visited.add(fromId);

  const sp = getSpeciesById(fromId);
  if (!sp) return null;

  for (const evo of sp.evolvesTo) {
    const subPath = findEvolutionPathIds(evo.id, targetId, visited);
    if (subPath) {
      return [fromId, ...subPath];
    }
  }
  return null;
}

/**
 * Devuelve la especie de referencia para evaluación genética:
 * - Si el Pokémon pertenece a una línea con etapa final conocida (lineal o con `inheritedBranchId`),
 *   devuelve esa etapa final (ej. Caterpie -> Butterfree).
 * - Si es una pre-evolución ramificada sin rama decidida (ej. Eevee salvaje), devuelve su propia especie.
 */
export function getEvaluationSpecies(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId'>,
): Species | undefined {
  const groupId = getSpeciesGroupId(pokemon.speciesId, pokemon.inheritedBranchId);
  if (!isUnbranchedPreEvoGroup(groupId)) {
    const finalSpecies = getSpeciesById(groupId);
    if (finalSpecies) return finalSpecies;
  }
  return getSpeciesById(pokemon.speciesId);
}

/**
 * Proyecta la habilidad de un ejemplar hasta su especie de evaluación (etapa final)
 * siguiendo exactamente la cadena evolutiva real.
 */
export function projectAbilityToEvaluationSpecies(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId' | 'ability'>,
): string {
  const currentSpecies = getSpeciesById(pokemon.speciesId);
  const evalSpecies = getEvaluationSpecies(pokemon);
  if (!currentSpecies || !evalSpecies || currentSpecies.id === evalSpecies.id) {
    return pokemon.ability;
  }

  const path = findEvolutionPathIds(currentSpecies.id, evalSpecies.id);
  if (!path || path.length < 2) {
    return remapAbilityForEvolution(pokemon.ability, currentSpecies, evalSpecies);
  }

  let ability = pokemon.ability;
  for (let i = 0; i < path.length - 1; i += 1) {
    const fromSp = getSpeciesById(path[i]);
    const toSp = getSpeciesById(path[i + 1]);
    if (!fromSp || !toSp) break;
    ability = remapAbilityForEvolution(ability, fromSp, toSp);
  }
  return ability;
}

export function isBestNatureForEvaluation(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId' | 'nature'>,
): boolean {
  const evalSpecies = getEvaluationSpecies(pokemon);
  if (!evalSpecies) return false;
  return isBestNature(evalSpecies, pokemon.nature);
}

export function isBestAbilityForEvaluation(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId' | 'ability'>,
): boolean {
  const evalSpecies = getEvaluationSpecies(pokemon);
  if (!evalSpecies) return false;
  const projectedAbility = projectAbilityToEvaluationSpecies(pokemon);
  return isBestAbility(evalSpecies, projectedAbility);
}

/**
 * Puntuación genética unificada usada para economía del Safari, comparación de cría y suelta automática.
 * Evalúa naturaleza ★ y habilidad ★ proyectadas a la última etapa evolutiva del grupo.
 * Combina IVs (0..186), naturaleza ★ (+18), habilidad ★ (+18) y shiny (+40).
 */
export function calculateGeneticScore(
  pokemon: Pick<
    PokemonInstance,
    'speciesId' | 'ivs' | 'nature' | 'ability' | 'isShiny' | 'inheritedBranchId'
  >,
): number {
  let score = calculateIvTotal(pokemon.ivs);

  if (isBestNatureForEvaluation(pokemon)) score += 18;
  if (isBestAbilityForEvaluation(pokemon)) score += 18;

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
