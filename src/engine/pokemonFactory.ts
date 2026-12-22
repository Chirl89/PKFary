import {
  getEvolutionStageIndex,
  getSpeciesById,
  getSpeciesGenderMode,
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
  STARTER_IV_MAX,
  STARTER_IV_MIN,
  STARTER_IV_SUM_MAX,
  STARTER_IV_SUM_MIN,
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

/**
 * Genera 6 IVs aleatorios razonables para el inicial y el Ditto de nueva partida:
 * - Cada stat en `[4, 30]` (evita extremos absolutos de 0 o 6×31).
 * - Suma total garantizada en `[88, 112]` (media ~100, ~54 % IVs), permitiendo
 *   variabilidad real entre stats sin romper la progresión inicial.
 */
export function rollReasonableStarterIvs(rng: Rng = defaultRng): Ivs {
  const MAX_ATTEMPTS = 64;
  let candidate = rollRandomIvs(rng, STARTER_IV_MIN, STARTER_IV_MAX);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const total = calculateIvTotal(candidate);
    if (total >= STARTER_IV_SUM_MIN && total <= STARTER_IV_SUM_MAX) {
      return candidate;
    }
    candidate = rollRandomIvs(rng, STARTER_IV_MIN, STARTER_IV_MAX);
  }

  // Fallback determinista si un RNG personalizado no cayera en rango tras MAX_ATTEMPTS
  const adjusted: Ivs = { ...candidate };
  let total = calculateIvTotal(adjusted);
  let guard = 0;
  while ((total < STARTER_IV_SUM_MIN || total > STARTER_IV_SUM_MAX) && guard < 200) {
    guard += 1;
    const key = IV_KEYS[randomInt(rng, 0, IV_KEYS.length - 1)];
    if (total < STARTER_IV_SUM_MIN && adjusted[key] < STARTER_IV_MAX) {
      adjusted[key] += 1;
      total += 1;
    } else if (total > STARTER_IV_SUM_MAX && adjusted[key] > STARTER_IV_MIN) {
      adjusted[key] -= 1;
      total -= 1;
    }
  }
  return adjusted;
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
 * Indica si un ejemplar es genéticamente perfecto (ignorando Shiny):
 * - 6×31 IVs (100 % = 186)
 * - Naturaleza ★ proyectada a su especie de evaluación (o sin bestNatures definidas)
 * - Habilidad ★ proyectada a su especie de evaluación (o sin bestAbilities definidas, ej. Magearna)
 * Las pre-evoluciones ramificadas sin rama definida (`Eevee`/`Pikachu` salvaje) no reciben marca
 * hasta tener rama o etapa final concreta.
 */
export function isPerfectPokemon(
  pokemon: Pick<
    PokemonInstance,
    'speciesId' | 'ivs' | 'nature' | 'ability' | 'inheritedBranchId'
  >,
): boolean {
  const groupId = getSpeciesGroupId(pokemon.speciesId, pokemon.inheritedBranchId);
  if (isUnbranchedPreEvoGroup(groupId)) {
    return false;
  }
  if (calculateIvTotal(pokemon.ivs) !== MAX_IV_TOTAL) {
    return false;
  }
  const evalSpecies = getEvaluationSpecies(pokemon);
  if (!evalSpecies) return false;
  const natureOk =
    evalSpecies.bestNatures.length === 0 || isBestNatureForEvaluation(pokemon);
  if (!natureOk) return false;
  const abilityOk =
    evalSpecies.bestAbilities.length === 0 || isBestAbilityForEvaluation(pokemon);
  return abilityOk;
}

/**
 * Comparador determinista de calidad entre dos ejemplares (mejor primero):
 * 1. Mayor puntuación genética (`calculateGeneticScore`)
 * 2. Marca de Perfecto (`isPerfectPokemon`)
 * 3. Etapa evolutiva más avanzada (`isFinalStage` / `getEvolutionStageIndex`)
 * 4. Mayor nivel (`level`)
 * 5. Orden determinista por `uid`
 */
export function comparePokemonQualityDesc(
  a: Pick<
    PokemonInstance,
    'uid' | 'speciesId' | 'level' | 'ivs' | 'nature' | 'ability' | 'isShiny' | 'inheritedBranchId'
  >,
  b: Pick<
    PokemonInstance,
    'uid' | 'speciesId' | 'level' | 'ivs' | 'nature' | 'ability' | 'isShiny' | 'inheritedBranchId'
  >,
): number {
  const scoreDiff = calculateGeneticScore(b) - calculateGeneticScore(a);
  if (scoreDiff !== 0) return scoreDiff;

  const perfectA = isPerfectPokemon(a) ? 1 : 0;
  const perfectB = isPerfectPokemon(b) ? 1 : 0;
  if (perfectB !== perfectA) return perfectB - perfectA;

  const finalA = getSpeciesById(a.speciesId)?.isFinalStage ? 1 : 0;
  const finalB = getSpeciesById(b.speciesId)?.isFinalStage ? 1 : 0;
  if (finalB !== finalA) return finalB - finalA;

  const stageDiff = getEvolutionStageIndex(b.speciesId) - getEvolutionStageIndex(a.speciesId);
  if (stageDiff !== 0) return stageDiff;

  if (b.level !== a.level) return b.level - a.level;

  return a.uid.localeCompare(b.uid);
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
  const mode = getSpeciesGenderMode(species);
  if (mode === 'genderless') return null;
  if (mode === 'male_only') return 'M';
  if (mode === 'female_only') return 'F';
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

  const genderMode = getSpeciesGenderMode(species);
  const gender: PokemonGender =
    genderMode === 'genderless'
      ? null
      : genderMode === 'male_only'
        ? 'M'
        : genderMode === 'female_only'
          ? 'F'
          : options.gender !== undefined
            ? options.gender
            : rollGender(species, rng);

  const nature = options.nature ?? pickRandom(rng, NATURES);
  const ability =
    options.ability && species.abilities.includes(options.ability)
      ? options.ability
      : species.abilities.length > 0
        ? pickRandom(rng, species.abilities)
        : (options.ability ?? '—');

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
