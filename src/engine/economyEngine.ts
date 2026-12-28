import { getEvolutionStageIndex, getSpeciesById } from '../data/speciesCatalog';
import {
  VISITOR_ARCHETYPES,
  type VisitorArchetype,
  type VisitorArchetypeId,
} from '../data/visitorArchetypes';
import type {
  HabitatCaptureRecord,
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
  Species,
} from '../types';
import {
  BASE_CATCH_BY_TIER,
  BASE_FLEE_BY_RARITY,
  BREEDING_CYCLE_SECONDS,
  ECONOMY_SCALE,
  MAX_HABITAT_CAPTURE_HISTORY,
  MAX_IV_TOTAL,
  MIN_VISITOR_ARRIVAL_SECONDS,
  SATISFACTION_HABITATS_CAP,
  SATISFACTION_POPULATION_CAP,
  SATISFACTION_SPECIALS_CAP,
  SATISFACTION_VARIETY_CAP,
  VISITOR_ARRIVAL_BASE_SECONDS,
  VISITOR_ENTRY_FEE_MAX,
  VISITOR_ENTRY_FEE_MIN,
  VISITOR_ENTRY_FEE_VARIETY_CAP,
  VISITOR_MAX_ENCOUNTERS,
  VISITOR_OCCUPANCY_MAX_FACTOR,
  VISITOR_OCCUPANCY_MIN_FACTOR,
  VISITOR_SAFARI_BALLS,
  VISITOR_TARGET_OCCUPANCY,
} from './constants';
import { getHabitatIncomeMultiplier } from './habitatEngine';
import {
  calculateGeneticScore,
  calculateIvTotal,
  isBestAbility,
  isBestNature,
  isPerfectPokemon,
} from './pokemonFactory';
import { defaultRng, pickRandom, type Rng } from './rng';

export type SpeciesAppearanceRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'special'
  | 'legendary';

/** Multiplicador fijo por rareza de aparición de la especie. */
const APPEARANCE_RARITY_MULTIPLIER: Readonly<Record<SpeciesAppearanceRarity, number>> = {
  common: 1.0,
  uncommon: 2.2,
  rare: 4.0,
  special: 6.0,
  legendary: 11.0,
};

/**
 * Multiplicador económico adicional para formas regionales (`species.isRegionalForm`).
 * Fijado en `1.0` para mantener paridad de precio con sus contrapartes normales
 * sin perder el identificador ni alterar su rareza de aparición/huida.
 */
export const REGIONAL_FORM_VALUE_MULTIPLIER = 1.0;

/**
 * Base fija para una especie común de cría rápida (`fast`).
 * Escalada ×10 (`16.5 ₽`) para evitar colapsos de redondeo entero en especies comunes
 * conservando intactas todas las proporciones de la economía.
 */
const BASE_COMMON_FAST_CAPTURE_VALUE = 16.5;

export interface HabitatEconomyMetrics {
  habitatId: HabitatId;
  unlocked: boolean;
  /** Balance neto pasivo en ₽/s (siempre 0: economía 100 % basada en capturas, sin costes pasivos). */
  moneyPerSec: number;
  ticketIncomePerSec: number;
  upkeepPerSec: number;
  specialPointsPerSec: number;
  uniqueSpeciesCount: number;
  totalExhibited: number;
  legendaryCount: number;
  shinyCount: number;
  levelMultiplier: number;
  buffMultiplier: number;
  /** Multiplicador de afluencia de visitantes en el hábitat (nivel × comida). */
  visitorRateMultiplier: number;
}

export interface SatisfactionBreakdown {
  habitats: number;
  population: number;
  variety: number;
  quality: number;
  specials: number;
  total: number;
}

export interface SafariEconomySnapshot {
  /** Balance pasivo global en ₽/s (0: nunca se pierde dinero por inactividad). */
  moneyPerSec: number;
  ticketIncomePerSec: number;
  upkeepPerSec: number;
  specialPointsPerSec: number;
  globalUniqueSpecies: number;
  totalExhibited: number;
  totalUnlockedCapacity: number;
  legendaryExhibited: number;
  shinyExhibited: number;
  unlockedHabitatsCount: number;
  targetSatisfaction: number;
  satisfactionBreakdown: SatisfactionBreakdown;
  /** Tasa de entrada que paga cada visitante (1..20 ₽ según variedad exhibida, 0 si está vacío). */
  visitorEntryFee: number;
  /** Intervalo actual estimado entre llegadas de visitantes (segundos). */
  visitorIntervalSeconds: number;
  /** Segundos restantes estimados hasta la llegada del próximo visitante. */
  nextVisitorInSeconds: number;
  byHabitat: Record<HabitatId, HabitatEconomyMetrics>;
}

export interface VisitorCaptureReward {
  money: number;
  specialPoints: number;
}

export interface VisitorCaptureRecord {
  pokemonUid: string;
  speciesId: number;
  speciesName: string;
  habitatId: HabitatId;
  level: number;
  isShiny: boolean;
  geneticScore: number;
  moneyEarned: number;
  specialPointsEarned: number;
}

export type VisitorEncounterOutcome = 'caught' | 'fled' | 'out_of_balls';

export interface VisitorEncounterRecord {
  habitatId: HabitatId;
  speciesId: number;
  speciesName: string;
  level: number;
  isShiny: boolean;
  ballsThrown: number;
  outcome: VisitorEncounterOutcome;
  moneyEarned: number;
  specialPointsEarned: number;
}

export interface VisitorVisitReport {
  /** Identificador del arquetipo de entrenador visitante (opcional por retrocompatibilidad). */
  archetypeId?: VisitorArchetypeId;
  /** Nombre legible del arquetipo (ej. "Cazabichos", "Turista"). */
  archetypeName?: string;
  /** Hábitats permitidos del visitante (`null` = generalista, todos los hábitats). */
  allowedHabitats?: HabitatId[] | null;
  entryFee: number;
  capturesMoney: number;
  totalMoney: number;
  specialPointsEarned: number;
  ballsTotal: number;
  ballsUsed: number;
  capturesCount: number;
  fledCount: number;
  encounters: VisitorEncounterRecord[];
}

/**
 * Devuelve los arquetipos elegibles dada la colección de hábitats poblados:
 * siempre incluye generalistas (`allowedHabitats === null`) y añade cada especialista
 * que tenga al menos 1 hábitat afín poblado (evitando visitas vacías).
 */
export function getEligibleVisitorArchetypes(
  populatedHabitatIds: ReadonlySet<HabitatId>,
): VisitorArchetype[] {
  return VISITOR_ARCHETYPES.filter((archetype) => {
    if (archetype.allowedHabitats === null) return true;
    return archetype.allowedHabitats.some((hid) => populatedHabitatIds.has(hid));
  });
}

const ARCHETYPE_RARITY_APPEAL_POINTS: Readonly<Record<SpeciesAppearanceRarity, number>> = {
  common: 1.0,
  uncommon: 1.3,
  rare: 1.7,
  special: 2.0,
  legendary: 3.0,
};

/**
 * Calcula los puntos de atractivo que aporta un Pokémon exhibido para atraer
 * visitantes especialistas de su hábitat (rareza, etapa evolutiva y Shiny).
 */
export function calculatePokemonArchetypeAppeal(pokemon: PokemonInstance): number {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) return 1.0;
  const rarity = getSpeciesAppearanceRarity(species);
  const rarityPoints = ARCHETYPE_RARITY_APPEAL_POINTS[rarity];
  const evolutionPoints = getEvolutionStageIndex(species.id) * 0.2;
  const shinyPoints = pokemon.isShiny ? 1.0 : 0;
  return rarityPoints + evolutionPoints + shinyPoints;
}

export interface WeightedVisitorArchetype {
  archetype: VisitorArchetype;
  weight: number;
}

/**
 * Calcula el peso efectivo de cada arquetipo elegible:
 * - Generalistas (`allowedHabitats === null`): peso base fijo (`1`).
 * - Especialistas: `baseWeight * (0.7 + sqrt(appealPoints) * 0.3)` sobre los Pokémon
 *   exhibidos en sus hábitats afines (con 1 común = `5.0`, es decir `5/7` frente a los 2 generalistas).
 */
export function calculateVisitorArchetypeWeights(
  populated: ReadonlyArray<{ id: HabitatId; uids: string[] }>,
  pokemonMap: ReadonlyMap<string, PokemonInstance>,
): WeightedVisitorArchetype[] {
  const populatedIds = new Set<HabitatId>();
  const appealByHabitat = new Map<HabitatId, number>();

  for (const entry of populated) {
    if (entry.uids.length === 0) continue;
    populatedIds.add(entry.id);
    let habitatAppeal = 0;
    for (const uid of entry.uids) {
      const mon = pokemonMap.get(uid);
      habitatAppeal += mon ? calculatePokemonArchetypeAppeal(mon) : 1.0;
    }
    appealByHabitat.set(entry.id, habitatAppeal);
  }

  const eligible = getEligibleVisitorArchetypes(populatedIds);
  return eligible.map((archetype) => {
    if (archetype.allowedHabitats === null) {
      return { archetype, weight: archetype.weight };
    }
    let totalAppeal = 0;
    for (const hid of archetype.allowedHabitats) {
      totalAppeal += appealByHabitat.get(hid) ?? 0;
    }
    const factor = 0.7 + Math.sqrt(Math.max(0, totalAppeal)) * 0.3;
    return {
      archetype,
      weight: archetype.weight * factor,
    };
  });
}

/**
 * Sortea un arquetipo de visitante ponderado por atractivo entre los elegibles.
 */
export function pickVisitorArchetype(
  populated: ReadonlyArray<{ id: HabitatId; uids: string[] }>,
  pokemonMap: ReadonlyMap<string, PokemonInstance>,
  rng: Rng = defaultRng,
): VisitorArchetype {
  const weighted = calculateVisitorArchetypeWeights(populated, pokemonMap);
  if (weighted.length === 0) {
    return VISITOR_ARCHETYPES[0];
  }
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng.next() * totalWeight;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll < 0) {
      return item.archetype;
    }
  }
  return weighted[weighted.length - 1].archetype;
}

/**
 * Actualiza el historial de capturas de visitantes de un hábitat concreto:
 * - `recentVisitorCaptures`: hasta `limit` últimas capturas (más reciente primero).
 * - `topVisitorCaptures`: hasta `limit` capturas más caras (desempate por PE, nivel, genética y recencia).
 */
export function appendHabitatCaptureHistory(
  habitat: HabitatState,
  record: HabitatCaptureRecord,
  limit = MAX_HABITAT_CAPTURE_HISTORY,
): Pick<HabitatState, 'recentVisitorCaptures' | 'topVisitorCaptures'> {
  const prevRecent = habitat.recentVisitorCaptures ?? [];
  const prevTop = habitat.topVisitorCaptures ?? [];

  const recentVisitorCaptures = [record, ...prevRecent].slice(0, limit);
  const topVisitorCaptures = [record, ...prevTop]
    .sort((a, b) => {
      if (b.moneyEarned !== a.moneyEarned) return b.moneyEarned - a.moneyEarned;
      if (b.specialPointsEarned !== a.specialPointsEarned) {
        return b.specialPointsEarned - a.specialPointsEarned;
      }
      if (b.level !== a.level) return b.level - a.level;
      return b.geneticScore - a.geneticScore;
    })
    .slice(0, limit);

  return {
    recentVisitorCaptures,
    topVisitorCaptures,
  };
}

/**
 * Clasifica la rareza de aparición propia de la especie usando su etapa base
 * (coherente con las tablas de encuentro de expediciones).
 */
export function getSpeciesAppearanceRarity(species: Species): SpeciesAppearanceRarity {
  if (species.isLegendary) return 'legendary';
  if (species.isRegionalForm || species.isDitto) return 'special';

  const baseSpecies = getSpeciesById(species.baseStageId) ?? species;
  if (baseSpecies.isLegendary) return 'legendary';
  if (baseSpecies.isRegionalForm || baseSpecies.isDitto) return 'special';
  if (species.growthTier === 'special' || baseSpecies.stats.total >= 420) {
    return 'rare';
  }
  if (species.growthTier === 'slow' || baseSpecies.stats.total >= 330) {
    return 'uncommon';
  }
  return 'common';
}

/**
 * Clasifica la rareza económica base de la especie sin inflar las formas regionales
 * a `special` (se evalúan por `growthTier` y BST de etapa base, aplicando luego
 * `REGIONAL_FORM_VALUE_MULTIPLIER`).
 */
function getSpeciesEconomicRarity(species: Species): SpeciesAppearanceRarity {
  if (species.isLegendary) return 'legendary';
  if (species.isDitto) return 'special';

  const baseSpecies = getSpeciesById(species.baseStageId) ?? species;
  if (baseSpecies.isLegendary) return 'legendary';
  if (baseSpecies.isDitto) return 'special';
  if (species.growthTier === 'special' || baseSpecies.stats.total >= 420) {
    return 'rare';
  }
  if (species.growthTier === 'slow' || baseSpecies.stats.total >= 330) {
    return 'uncommon';
  }
  return 'common';
}

/**
 * Valor base fijo de captura de la especie derivado de su rareza económica,
 * su tiempo de cría (`BREEDING_CYCLE_SECONDS`) y el multiplicador regional (`×1.0`).
 */
export function getSpeciesBaseCaptureValue(species: Species): number {
  const rarity = getSpeciesEconomicRarity(species);
  const rarityFactor = APPEARANCE_RARITY_MULTIPLIER[rarity];
  const regionalMultiplier = species.isRegionalForm ? REGIONAL_FORM_VALUE_MULTIPLIER : 1.0;
  const breedingRatio =
    BREEDING_CYCLE_SECONDS[species.growthTier] / BREEDING_CYCLE_SECONDS.fast;
  const breedingTimeFactor = Math.pow(breedingRatio, 0.85);

  return BASE_COMMON_FAST_CAPTURE_VALUE * rarityFactor * regionalMultiplier * breedingTimeFactor;
}

/**
 * Calcula el beneficio fijo (₽ y PE) que paga un visitante al capturar un Pokémon
 * en función de:
 * - Rareza propia de la especie (ratio de aparición + tiempo de cría)
 * - Nivel (1..100)
 * - IVs (0..186)
 * - Naturaleza ★ y Habilidad ★
 * - Si es o no Shiny
 */
export function calculateVisitorCaptureReward(
  pokemon: PokemonInstance,
): VisitorCaptureReward {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) {
    return { money: 0, specialPoints: 0 };
  }

  const baseValue = getSpeciesBaseCaptureValue(species);
  const levelMultiplier = 1 + (Math.min(pokemon.level, 100) / 100) * 0.5;
  const ivRatio = calculateIvTotal(pokemon.ivs) / MAX_IV_TOTAL;
  const ivMultiplier = 1 + ivRatio * 0.5;
  const natureMultiplier = isBestNature(species, pokemon.nature) ? 1.15 : 1.0;
  const abilityMultiplier = isBestAbility(species, pokemon.ability) ? 1.15 : 1.0;
  const shinyMultiplier = pokemon.isShiny ? 2.0 : 1.0;

  const rawMoney =
    baseValue *
    levelMultiplier *
    ivMultiplier *
    natureMultiplier *
    abilityMultiplier *
    shinyMultiplier;

  const evolutionBonus = getEvolutionStageIndex(species.id) * ECONOMY_SCALE;
  const money = Math.max(1, Math.round(rawMoney) + evolutionBonus);

  let specialPoints = 0;
  if (isPerfectPokemon(pokemon)) specialPoints += 1;
  if (pokemon.isShiny) specialPoints += 10;
  if (species.isLegendary) specialPoints += 10;

  return { money, specialPoints };
}

export function calculatePokemonAppeal(pokemon: PokemonInstance): number {
  return calculateVisitorCaptureReward(pokemon).money;
}

/**
 * Migra de forma idempotente el dinero y los historiales económicos de una partida
 * antigua (escala `1`) a la escala económica actual (`ECONOMY_SCALE = 10`),
 * manteniendo intacto el poder adquisitivo del jugador y `saveVersion: 1`.
 */
export function migrateEconomyScaleToCurrent(state: SaveState): SaveState {
  const currentScale =
    typeof state.economyScale === 'number' && Number.isFinite(state.economyScale) && state.economyScale > 0
      ? state.economyScale
      : 1;

  if (currentScale >= ECONOMY_SCALE) {
    return state.economyScale === ECONOMY_SCALE
      ? state
      : { ...state, economyScale: ECONOMY_SCALE };
  }

  const factor = ECONOMY_SCALE / currentScale;
  const migratedHabitats = { ...state.habitats };
  for (const habitatId of Object.keys(state.habitats) as HabitatId[]) {
    const h = state.habitats[habitatId];
    if (!h) continue;
    const hasRecent = Array.isArray(h.recentVisitorCaptures) && h.recentVisitorCaptures.length > 0;
    const hasTop = Array.isArray(h.topVisitorCaptures) && h.topVisitorCaptures.length > 0;
    if (!hasRecent && !hasTop) continue;
    migratedHabitats[habitatId] = {
      ...h,
      ...(hasRecent
        ? {
            recentVisitorCaptures: h.recentVisitorCaptures!.map((rec) => ({
              ...rec,
              moneyEarned: Math.round(rec.moneyEarned * factor),
            })),
          }
        : {}),
      ...(hasTop
        ? {
            topVisitorCaptures: h.topVisitorCaptures!.map((rec) => ({
              ...rec,
              moneyEarned: Math.round(rec.moneyEarned * factor),
            })),
          }
        : {}),
    };
  }

  const migratedEggShop = state.eggShop
    ? {
        ...state.eggShop,
        offers: state.eggShop.offers.map((offer) => ({
          ...offer,
          priceMoney: Math.round(offer.priceMoney * factor),
        })),
      }
    : undefined;

  return {
    ...state,
    economyScale: ECONOMY_SCALE,
    money: Math.round(state.money * factor),
    habitats: migratedHabitats,
    ...(migratedEggShop ? { eggShop: migratedEggShop } : {}),
  };
}

/**
 * Calcula la tasa de entrada fija (10 ₽ → 200 ₽) que paga cada visitante al entrar
 * en función de la variedad de especies distintas exhibidas en los hábitats.
 * Usa curva raíz cuadrada sobre 1..1.000 especies para que cada hito temprano se note
 * y siga escalando hasta completar las 1.000+ especies del catálogo.
 */
export function calculateVisitorEntryFee(globalUniqueSpecies: number): number {
  if (globalUniqueSpecies <= 0) return 0;
  const normalized =
    Math.min(globalUniqueSpecies - 1, VISITOR_ENTRY_FEE_VARIETY_CAP - 1) /
    (VISITOR_ENTRY_FEE_VARIETY_CAP - 1);
  const fee =
    VISITOR_ENTRY_FEE_MIN +
    Math.floor((VISITOR_ENTRY_FEE_MAX - VISITOR_ENTRY_FEE_MIN) * Math.sqrt(normalized));
  return Math.max(VISITOR_ENTRY_FEE_MIN, Math.min(VISITOR_ENTRY_FEE_MAX, fee));
}

/**
 * Calcula la ocupación global (0..1) sobre todos los hábitats desbloqueados
 * (`totalExhibited / totalUnlockedCapacity`), evitando que llenar un único hábitat
 * pequeño dispare artificialmente la afluencia de todo el Safari.
 */
export function calculateHabitatOccupancyPressure(
  habitats: Record<HabitatId, HabitatState>,
): number {
  let totalExhibited = 0;
  let totalCapacity = 0;

  for (const h of Object.values(habitats)) {
    if (!h || !h.unlocked || h.capacity <= 0) {
      continue;
    }
    totalExhibited += Math.min(h.capacity, h.pokemonUids.length);
    totalCapacity += h.capacity;
  }

  if (totalCapacity <= 0) return 0;
  return Math.max(0, Math.min(1, totalExhibited / totalCapacity));
}

/**
 * Factor suave de ocupación global centrado en el 55 % (`1.0×`):
 * - Por debajo del 55 % frena suavemente (`0.65×` → `1.0×`) sin congelar el early game.
 * - Por encima del 55 % acelera de forma contenida (`1.0×` → `1.75×`) para drenar
 *   excedentes sin disparar inflación.
 */
export function calculateVisitorOccupancyFactor(occupancyPressure: number): number {
  const p = Math.max(0, Math.min(1, occupancyPressure));
  if (p <= VISITOR_TARGET_OCCUPANCY) {
    return (
      VISITOR_OCCUPANCY_MIN_FACTOR +
      (p / VISITOR_TARGET_OCCUPANCY) * (1.0 - VISITOR_OCCUPANCY_MIN_FACTOR)
    );
  }
  const excess = (p - VISITOR_TARGET_OCCUPANCY) / (1 - VISITOR_TARGET_OCCUPANCY);
  return 1.0 + Math.pow(excess, 1.2) * (VISITOR_OCCUPANCY_MAX_FACTOR - 1.0);
}

/**
 * Calcula el tiempo de espera actual entre visitantes en segundos, combinando:
 * - Felicidad global (`0.8×` en 0 → `1.4×` en 50 → `2.0×` en 100)
 * - Población exhibida sublineal pausada (`0.95 + sqrt(totalExhibited) × 0.04`)
 * - Modulador suave de ocupación global (`0.65×` vacío → `1.0×` en 55 % → `1.75×` lleno)
 */
export function calculateVisitorArrivalIntervalSeconds(
  satisfaction: number,
  totalExhibited: number,
  occupancyPressure = VISITOR_TARGET_OCCUPANCY,
): number {
  const clampedSatisfaction = Math.max(0, Math.min(100, satisfaction));
  const satisfactionFactor = 0.8 + (clampedSatisfaction / 100) * 1.2;
  const populationFactor = 0.95 + Math.sqrt(Math.max(0, totalExhibited)) * 0.04;
  const occupancyFactor = calculateVisitorOccupancyFactor(occupancyPressure);
  return Math.max(
    MIN_VISITOR_ARRIVAL_SECONDS,
    VISITOR_ARRIVAL_BASE_SECONDS /
      (satisfactionFactor * populationFactor * occupancyFactor),
  );
}

export function calculateHabitatIncomePerSecond(
  state: SaveState,
  habitatId: HabitatId,
): HabitatEconomyMetrics {
  const habitat = state.habitats[habitatId];
  if (!habitat || !habitat.unlocked) {
    return {
      habitatId,
      unlocked: false,
      moneyPerSec: 0,
      ticketIncomePerSec: 0,
      upkeepPerSec: 0,
      specialPointsPerSec: 0,
      uniqueSpeciesCount: 0,
      totalExhibited: 0,
      legendaryCount: 0,
      shinyCount: 0,
      levelMultiplier: 1,
      buffMultiplier: 1,
      visitorRateMultiplier: 1,
    };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const uniqueSpecies = new Set<number>();

  let totalExhibited = 0;
  let legendaryCount = 0;
  let shinyCount = 0;

  for (const uid of habitat.pokemonUids) {
    const mon = pokemonByUid.get(uid);
    if (!mon) continue;
    const species = getSpeciesById(mon.speciesId);
    if (!species) continue;

    totalExhibited += 1;
    uniqueSpecies.add(mon.speciesId);

    if (mon.isShiny) {
      shinyCount += 1;
    }

    if (species.isLegendary) {
      legendaryCount += 1;
    }
  }

  const uniqueSpeciesCount = uniqueSpecies.size;
  const levelMultiplier = getHabitatIncomeMultiplier(habitat.level);
  const buffMultiplier = 1;
  const visitorRateMultiplier = levelMultiplier;

  return {
    habitatId,
    unlocked: true,
    moneyPerSec: 0,
    ticketIncomePerSec: 0,
    upkeepPerSec: 0,
    specialPointsPerSec: 0,
    uniqueSpeciesCount,
    totalExhibited,
    legendaryCount,
    shinyCount,
    levelMultiplier,
    buffMultiplier,
    visitorRateMultiplier,
  };
}

export function calculateSafariEconomySnapshot(
  state: SaveState,
): SafariEconomySnapshot {
  const habitatIds = Object.keys(state.habitats) as HabitatId[];
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const globalSpecies = new Set<number>();

  let specialPointsPerSec = 0;
  let totalExhibited = 0;
  let totalUnlockedCapacity = 0;
  let legendaryExhibited = 0;
  let shinyExhibited = 0;
  let unlockedHabitatsCount = 0;
  let totalGeneticScore = 0;

  const byHabitat = {} as Record<HabitatId, HabitatEconomyMetrics>;

  for (const habitatId of habitatIds) {
    const metrics = calculateHabitatIncomePerSecond(state, habitatId);
    byHabitat[habitatId] = metrics;

    if (!metrics.unlocked) continue;
    unlockedHabitatsCount += 1;
    totalUnlockedCapacity += state.habitats[habitatId].capacity;
    specialPointsPerSec += metrics.specialPointsPerSec;
    totalExhibited += metrics.totalExhibited;
    legendaryExhibited += metrics.legendaryCount;
    shinyExhibited += metrics.shinyCount;

    for (const uid of state.habitats[habitatId].pokemonUids) {
      const mon = pokemonByUid.get(uid);
      if (!mon) continue;
      globalSpecies.add(mon.speciesId);
      totalGeneticScore += calculateGeneticScore(mon);
    }
  }

  const globalUniqueSpecies = globalSpecies.size;
  const habitatsScore = Math.min(
    15,
    Math.round((unlockedHabitatsCount / SATISFACTION_HABITATS_CAP) * 15 * 10) / 10,
  );
  const populationScore =
    totalExhibited > 0
      ? Math.min(
          25,
          Math.round(
            Math.sqrt(
              Math.min(totalExhibited, SATISFACTION_POPULATION_CAP) /
                SATISFACTION_POPULATION_CAP,
            ) *
              25 *
              10,
          ) / 10,
        )
      : 0;
  const varietyScore =
    globalUniqueSpecies > 0
      ? Math.min(
          35,
          Math.round(
            Math.sqrt(
              Math.min(globalUniqueSpecies, SATISFACTION_VARIETY_CAP) /
                SATISFACTION_VARIETY_CAP,
            ) *
              35 *
              10,
          ) / 10,
        )
      : 0;
  const qualityScore =
    totalExhibited > 0
      ? Math.min(
          15,
          Math.round((totalGeneticScore / totalExhibited / 180) * 15 * 10) / 10,
        )
      : 0;
  const specialsWeighted = legendaryExhibited * 3 + shinyExhibited;
  const specialsScore =
    specialsWeighted > 0
      ? Math.min(
          10,
          Math.round(
            Math.sqrt(
              Math.min(specialsWeighted, SATISFACTION_SPECIALS_CAP) /
                SATISFACTION_SPECIALS_CAP,
            ) *
              10 *
              10,
          ) / 10,
        )
      : 0;
  const totalSatisfaction = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (habitatsScore + populationScore + varietyScore + qualityScore + specialsScore) * 10,
      ) / 10,
    ),
  );

  const satisfactionBreakdown: SatisfactionBreakdown = {
    habitats: habitatsScore,
    population: populationScore,
    variety: varietyScore,
    quality: qualityScore,
    specials: specialsScore,
    total: totalSatisfaction,
  };

  const targetSatisfaction = satisfactionBreakdown.total;
  const visitorEntryFee = calculateVisitorEntryFee(globalUniqueSpecies);
  const occupancyPressure = calculateHabitatOccupancyPressure(state.habitats);
  const visitorIntervalSeconds = calculateVisitorArrivalIntervalSeconds(
    targetSatisfaction,
    totalExhibited,
    occupancyPressure,
  );
  const clampedProgress = Math.max(
    0,
    Math.min(VISITOR_ARRIVAL_BASE_SECONDS, state.visitorCaptureProgress ?? 0),
  );
  const nextVisitorInSeconds =
    totalExhibited > 0
      ? ((VISITOR_ARRIVAL_BASE_SECONDS - clampedProgress) / VISITOR_ARRIVAL_BASE_SECONDS) *
        visitorIntervalSeconds
      : 0;

  return {
    moneyPerSec: 0,
    ticketIncomePerSec: 0,
    upkeepPerSec: 0,
    specialPointsPerSec,
    globalUniqueSpecies,
    totalExhibited,
    totalUnlockedCapacity,
    legendaryExhibited,
    shinyExhibited,
    unlockedHabitatsCount,
    targetSatisfaction,
    satisfactionBreakdown,
    visitorEntryFee,
    visitorIntervalSeconds,
    nextVisitorInSeconds,
    byHabitat,
  };
}

export interface EconomyTickResult {
  state: SaveState;
  moneyEarned: number;
  entryFeesEarned: number;
  visitorsCount: number;
  specialPointsEarned: number;
  visitorCaptures: VisitorCaptureRecord[];
  visitorReports: VisitorVisitReport[];
}

/**
 * Procesa economía del Safari (100 % basada en visitantes, sin costes pasivos):
 * - El saldo en ₽ nunca decrece por inactividad.
 * - Llega un visitante según felicidad, población exhibida y ocupación del hábitat más lleno.
 * - Al entrar paga una tasa fija (10..200 ₽ según variedad global exhibida).
 * - Recibe 5 Safari Balls y usa las mismas probabilidades de captura/huida que el jugador,
 *   priorizando siempre el hábitat con mayor porcentaje de ocupación para evitar saturaciones.
 * - PC y Zona de Cría permanecen 100 % protegidos; todos los Pokémon en hábitats (incluidos Legendarios)
 *   son capturables por los visitantes.
 */
export function processEconomyTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
): EconomyTickResult {
  if (dtSeconds <= 0) {
    return {
      state,
      moneyEarned: 0,
      entryFeesEarned: 0,
      visitorsCount: 0,
      specialPointsEarned: 0,
      visitorCaptures: [],
      visitorReports: [],
    };
  }

  const snapshot = calculateSafariEconomySnapshot(state);
  const passiveSpecialPoints = snapshot.specialPointsPerSec * dtSeconds;

  // Convergencia exponencial invariante a dt hacia targetSatisfaction
  const smoothing = 1 - Math.exp(-dtSeconds / 30);
  const nextSatisfaction = Math.max(
    0,
    Math.min(
      100,
      state.satisfaction + (snapshot.targetSatisfaction - state.satisfaction) * smoothing,
    ),
  );

  let nextMoney = state.money;
  let nextSpecialPoints = state.specialPoints + passiveSpecialPoints;
  let totalMoneyEarned = 0;
  let totalEntryFeesEarned = 0;
  let totalVisitorsCount = 0;
  let totalSpecialPointsEarned = passiveSpecialPoints;

  let nextHabitats = state.habitats;
  let nextPokemon = state.pokemon;
  const visitorCaptures: VisitorCaptureRecord[] = [];
  const visitorReports: VisitorVisitReport[] = [];
  let visitorCaptureProgress = state.visitorCaptureProgress ?? 0;

  const getPopulatedHabitatsSorted = (
    habitatsMap: typeof nextHabitats,
    pokemonMap: Map<string, PokemonInstance>,
  ): Array<{ id: HabitatId; uids: string[]; fillRatio: number }> =>
    (Object.keys(habitatsMap) as HabitatId[])
      .map((id) => {
        const h = habitatsMap[id];
        if (!h || !h.unlocked || h.pokemonUids.length === 0) {
          return { id, uids: [] as string[], fillRatio: 0 };
        }
        const validUids = h.pokemonUids.filter((uid) => pokemonMap.has(uid));
        const fillRatio = h.capacity > 0 ? validUids.length / h.capacity : 0;
        return { id, uids: validUids, fillRatio };
      })
      .filter((entry) => entry.uids.length > 0)
      .sort((a, b) => {
        if (Math.abs(b.fillRatio - a.fillRatio) > 1e-6) {
          return b.fillRatio - a.fillRatio;
        }
        if (b.uids.length !== a.uids.length) return b.uids.length - a.uids.length;
        return a.id.localeCompare(b.id);
      });

  const countUniqueExhibitedSpecies = (
    populated: ReadonlyArray<{ id: HabitatId; uids: string[] }>,
    pokemonMap: Map<string, PokemonInstance>,
  ): number => {
    const speciesSet = new Set<number>();
    for (const entry of populated) {
      for (const uid of entry.uids) {
        const mon = pokemonMap.get(uid);
        if (mon) speciesSet.add(mon.speciesId);
      }
    }
    return speciesSet.size;
  };

  if (snapshot.totalExhibited > 0) {
    const intervalSeconds = snapshot.visitorIntervalSeconds;
    const arrivalSpeed = VISITOR_ARRIVAL_BASE_SECONDS / intervalSeconds;
    visitorCaptureProgress += dtSeconds * arrivalSpeed;

    while (visitorCaptureProgress >= VISITOR_ARRIVAL_BASE_SECONDS) {
      const pokemonMap = new Map(nextPokemon.map((p) => [p.uid, p]));
      const initialPopulated = getPopulatedHabitatsSorted(nextHabitats, pokemonMap);
      if (initialPopulated.length === 0) {
        visitorCaptureProgress = 0;
        break;
      }

      visitorCaptureProgress -= VISITOR_ARRIVAL_BASE_SECONDS;
      totalVisitorsCount += 1;

      // 1. Sortear arquetipo elegible ponderado por cantidad, rareza, evolución y shiny en sus hábitats afines
      const archetype = pickVisitorArchetype(initialPopulated, pokemonMap, rng);
      const allowedHabitatSet =
        archetype.allowedHabitats === null ? null : new Set<HabitatId>(archetype.allowedHabitats);

      // 2. Tasa de entrada fija según variedad de especies sueltas en el Safari (10..200 ₽)
      const uniqueCount = countUniqueExhibitedSpecies(initialPopulated, pokemonMap);
      const entryFee = calculateVisitorEntryFee(uniqueCount);
      nextMoney += entryFee;
      totalMoneyEarned += entryFee;
      totalEntryFeesEarned += entryFee;

      // 3. El visitante entra con 10 Safari Balls para hasta 6 encuentros y solo visita sus
      //    hábitats afines (priorizando el más lleno). Si se agotan, se marcha sin visitar otros.
      let ballsRemaining = VISITOR_SAFARI_BALLS;
      let ballsUsed = 0;
      let visitCapturesMoney = 0;
      let visitSpecialPoints = 0;
      let visitCapturesCount = 0;
      let visitFledCount = 0;
      const visitEncounters: VisitorEncounterRecord[] = [];

      let currentHabitatId: HabitatId | null = null;
      let currentTargetUid: string | null = null;
      let activeEncounter: {
        habitatId: HabitatId;
        speciesId: number;
        speciesName: string;
        level: number;
        isShiny: boolean;
        ballsThrown: number;
      } | null = null;

      while (ballsRemaining > 0) {
        if (!activeEncounter && visitEncounters.length >= VISITOR_MAX_ENCOUNTERS) {
          break;
        }
        const currentPokemonMap = new Map(nextPokemon.map((p) => [p.uid, p]));
        const allPopulated = getPopulatedHabitatsSorted(nextHabitats, currentPokemonMap);
        const populated =
          allowedHabitatSet === null
            ? allPopulated
            : allPopulated.filter((entry) => allowedHabitatSet.has(entry.id));
        if (populated.length === 0) {
          break;
        }

        const currentEntry: { id: HabitatId; uids: string[] } | undefined =
          currentHabitatId && currentTargetUid !== null
            ? populated.find((e) => e.id === currentHabitatId && e.uids.includes(currentTargetUid!))
            : undefined;

        const activeEntry: { id: HabitatId; uids: string[] } = currentEntry ?? populated[0];
        if (!currentEntry) {
          currentHabitatId = activeEntry.id;
          currentTargetUid = null;
          activeEncounter = null;
        }

        const resolvedTargetUid: string =
          currentTargetUid !== null && activeEntry.uids.includes(currentTargetUid)
            ? currentTargetUid
            : pickRandom(rng, activeEntry.uids);
        currentTargetUid = resolvedTargetUid;

        const targetMon = currentPokemonMap.get(resolvedTargetUid);
        if (!targetMon) {
          currentTargetUid = null;
          activeEncounter = null;
          continue;
        }

        const species = getSpeciesById(targetMon.speciesId);
        if (!species) {
          currentTargetUid = null;
          activeEncounter = null;
          continue;
        }

        if (!activeEncounter) {
          activeEncounter = {
            habitatId: activeEntry.id,
            speciesId: targetMon.speciesId,
            speciesName: species.name,
            level: targetMon.level,
            isShiny: targetMon.isShiny,
            ballsThrown: 0,
          };
        }

        ballsRemaining -= 1;
        ballsUsed += 1;
        activeEncounter.ballsThrown += 1;
        const catchChance = BASE_CATCH_BY_TIER[species.growthTier];

        if (rng.next() < catchChance) {
          const reward = calculateVisitorCaptureReward(targetMon);
          const geneticScore = calculateGeneticScore(targetMon);

          nextMoney += reward.money;
          nextSpecialPoints += reward.specialPoints;
          totalMoneyEarned += reward.money;
          totalSpecialPointsEarned += reward.specialPoints;
          visitCapturesMoney += reward.money;
          visitSpecialPoints += reward.specialPoints;
          visitCapturesCount += 1;

          const chosenHabitatId = activeEntry.id;
          const chosenHabitat = nextHabitats[chosenHabitatId];
          const historyEntry: HabitatCaptureRecord = {
            id: targetMon.uid,
            speciesId: targetMon.speciesId,
            level: targetMon.level,
            isShiny: targetMon.isShiny,
            geneticScore,
            moneyEarned: reward.money,
            specialPointsEarned: reward.specialPoints,
          };
          const updatedHistory = appendHabitatCaptureHistory(chosenHabitat, historyEntry);

          nextHabitats = {
            ...nextHabitats,
            [chosenHabitatId]: {
              ...chosenHabitat,
              pokemonUids: chosenHabitat.pokemonUids.filter((uid) => uid !== targetMon.uid),
              ...updatedHistory,
            },
          };
          nextPokemon = nextPokemon.filter((p) => p.uid !== targetMon.uid);

          visitorCaptures.push({
            pokemonUid: targetMon.uid,
            speciesId: targetMon.speciesId,
            speciesName: species.name,
            habitatId: chosenHabitatId,
            level: targetMon.level,
            isShiny: targetMon.isShiny,
            geneticScore,
            moneyEarned: reward.money,
            specialPointsEarned: reward.specialPoints,
          });

          visitEncounters.push({
            ...activeEncounter,
            outcome: 'caught',
            moneyEarned: reward.money,
            specialPointsEarned: reward.specialPoints,
          });

          // Tras capturar, vuelve a evaluar el hábitat con mayor porcentaje de ocupación
          currentHabitatId = null;
          currentTargetUid = null;
          activeEncounter = null;
        } else {
          // Fallo de captura: comprobación de huida igual que el jugador
          const rarity = getSpeciesAppearanceRarity(species);
          const fleeKey = rarity === 'legendary' ? 'special' : rarity;
          const fleeChance = BASE_FLEE_BY_RARITY[fleeKey];
          if (rng.next() < fleeChance) {
            visitFledCount += 1;
            visitEncounters.push({
              ...activeEncounter,
              outcome: 'fled',
              moneyEarned: 0,
              specialPointsEarned: 0,
            });
            currentHabitatId = null;
            currentTargetUid = null;
            activeEncounter = null;
          } else if (ballsRemaining === 0) {
            visitEncounters.push({
              ...activeEncounter,
              outcome: 'out_of_balls',
              moneyEarned: 0,
              specialPointsEarned: 0,
            });
            activeEncounter = null;
          }
        }
      }

      if (activeEncounter) {
        visitEncounters.push({
          ...activeEncounter,
          outcome: 'out_of_balls',
          moneyEarned: 0,
          specialPointsEarned: 0,
        });
      }

      visitorReports.push({
        archetypeId: archetype.id,
        archetypeName: archetype.name,
        allowedHabitats: archetype.allowedHabitats ? [...archetype.allowedHabitats] : null,
        entryFee,
        capturesMoney: visitCapturesMoney,
        totalMoney: entryFee + visitCapturesMoney,
        specialPointsEarned: visitSpecialPoints,
        ballsTotal: VISITOR_SAFARI_BALLS,
        ballsUsed,
        capturesCount: visitCapturesCount,
        fledCount: visitFledCount,
        encounters: visitEncounters,
      });
    }
  } else {
    visitorCaptureProgress = 0;
  }

  const nextState: SaveState = {
    ...state,
    money: nextMoney,
    specialPoints: nextSpecialPoints,
    satisfaction: nextSatisfaction,
    visitorCaptureProgress: Math.min(visitorCaptureProgress, VISITOR_ARRIVAL_BASE_SECONDS),
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };

  return {
    state: nextState,
    moneyEarned: totalMoneyEarned,
    entryFeesEarned: totalEntryFeesEarned,
    visitorsCount: totalVisitorsCount,
    specialPointsEarned: totalSpecialPointsEarned,
    visitorCaptures,
    visitorReports,
  };
}
