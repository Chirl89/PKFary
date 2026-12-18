import { getSpeciesById } from '../data/speciesCatalog';
import type {
  Egg,
  GrowthTier,
  HabitatId,
  PokemonInstance,
  SaveState,
} from '../types';
import {
  VISITOR_GIFT_MIN_SATISFACTION,
  VISITOR_GIFT_THRESHOLD,
} from './constants';
import {
  getGlobalBuffSatisfactionBonus,
  getHabitatBuffIncomeMultiplier,
} from './gardenEngine';
import { getHabitatIncomeMultiplier } from './habitatEngine';
import { createVisitorGiftEgg, getMaxIncubators } from './incubationEngine';
import { calculateGeneticScore } from './pokemonFactory';
import { defaultRng, type Rng } from './rng';

const BASE_APPEAL_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 1.0,
  normal: 1.4,
  slow: 1.9,
  special: 2.6,
  legendary: 5.5,
};

export interface HabitatEconomyMetrics {
  habitatId: HabitatId;
  unlocked: boolean;
  moneyPerSec: number;
  specialPointsPerSec: number;
  uniqueSpeciesCount: number;
  totalExhibited: number;
  legendaryCount: number;
  shinyCount: number;
  levelMultiplier: number;
  buffMultiplier: number;
}

export interface SafariEconomySnapshot {
  moneyPerSec: number;
  specialPointsPerSec: number;
  globalUniqueSpecies: number;
  totalExhibited: number;
  legendaryExhibited: number;
  shinyExhibited: number;
  unlockedHabitatsCount: number;
  targetSatisfaction: number;
  byHabitat: Record<HabitatId, HabitatEconomyMetrics>;
}

export function calculatePokemonAppeal(pokemon: PokemonInstance): number {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) return 0;

  const baseAppeal = BASE_APPEAL_BY_TIER[species.growthTier];
  const geneticScore = calculateGeneticScore(pokemon);
  const geneticMultiplier = 1 + geneticScore / 100;
  const levelMultiplier = 1 + Math.min(pokemon.level, 100) * 0.005;

  return baseAppeal * geneticMultiplier * levelMultiplier;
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
      specialPointsPerSec: 0,
      uniqueSpeciesCount: 0,
      totalExhibited: 0,
      legendaryCount: 0,
      shinyCount: 0,
      levelMultiplier: 1,
      buffMultiplier: 1,
    };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const exhibited: PokemonInstance[] = [];
  const uniqueSpecies = new Set<number>();

  let rawAppeal = 0;
  let legendaryCount = 0;
  let shinyCount = 0;
  let specialPointsPerSec = 0;

  for (const uid of habitat.pokemonUids) {
    const mon = pokemonByUid.get(uid);
    if (!mon) continue;
    const species = getSpeciesById(mon.speciesId);
    if (!species) continue;

    exhibited.push(mon);
    uniqueSpecies.add(mon.speciesId);
    const appeal = calculatePokemonAppeal(mon);
    rawAppeal += appeal;

    if (mon.isShiny) {
      shinyCount += 1;
      specialPointsPerSec += 0.05;
    }

    // Legendarios: solo exhibición, generan ingresos altos + puntos especiales
    if (species.isLegendary) {
      legendaryCount += 1;
      specialPointsPerSec += 0.25 * (1 + calculateGeneticScore(mon) / 200);
    }
  }

  const uniqueSpeciesCount = uniqueSpecies.size;
  const varietyMultiplier =
    uniqueSpeciesCount > 0 ? 1 + (uniqueSpeciesCount - 1) * 0.15 : 0;
  const levelMultiplier = getHabitatIncomeMultiplier(habitat.level);
  const buffMultiplier = getHabitatBuffIncomeMultiplier(state, habitatId);

  return {
    habitatId,
    unlocked: true,
    moneyPerSec: rawAppeal * varietyMultiplier * levelMultiplier * buffMultiplier,
    specialPointsPerSec,
    uniqueSpeciesCount,
    totalExhibited: exhibited.length,
    legendaryCount,
    shinyCount,
    levelMultiplier,
    buffMultiplier,
  };
}

export function calculateSafariEconomySnapshot(
  state: SaveState,
): SafariEconomySnapshot {
  const habitatIds = Object.keys(state.habitats) as HabitatId[];
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const globalSpecies = new Set<number>();

  let moneyPerSec = 0;
  let specialPointsPerSec = 0;
  let totalExhibited = 0;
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
    moneyPerSec += metrics.moneyPerSec;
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
  const buffSatisfactionBonus = getGlobalBuffSatisfactionBonus(state);
  let targetSatisfaction = Math.min(100, 35 + buffSatisfactionBonus);

  if (totalExhibited > 0) {
    const avgGeneticScore = totalGeneticScore / totalExhibited;
    const varietyPoints = Math.min(30, globalUniqueSpecies * 4.5);
    const qualityPoints = Math.min(20, (avgGeneticScore / 180) * 20);
    const specialPointsBonus = Math.min(
      15,
      legendaryExhibited * 8 + shinyExhibited * 4,
    );
    targetSatisfaction = Math.max(
      0,
      Math.min(
        100,
        40 + varietyPoints + qualityPoints + specialPointsBonus + buffSatisfactionBonus,
      ),
    );
  }

  return {
    moneyPerSec,
    specialPointsPerSec,
    globalUniqueSpecies,
    totalExhibited,
    legendaryExhibited,
    shinyExhibited,
    unlockedHabitatsCount,
    targetSatisfaction,
    byHabitat,
  };
}

export interface EconomyTickResult {
  state: SaveState;
  moneyEarned: number;
  specialPointsEarned: number;
  visitorGiftEgg: Egg | null;
}

export function processEconomyTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
): EconomyTickResult {
  if (dtSeconds <= 0) {
    return {
      state,
      moneyEarned: 0,
      specialPointsEarned: 0,
      visitorGiftEgg: null,
    };
  }

  const snapshot = calculateSafariEconomySnapshot(state);
  const moneyEarned = snapshot.moneyPerSec * dtSeconds;
  const specialPointsEarned = snapshot.specialPointsPerSec * dtSeconds;

  // Convergencia exponencial invariante a dt hacia targetSatisfaction
  const smoothing = 1 - Math.exp(-dtSeconds / 30);
  const nextSatisfaction = Math.max(
    0,
    Math.min(
      100,
      state.satisfaction + (snapshot.targetSatisfaction - state.satisfaction) * smoothing,
    ),
  );

  let visitorGiftProgress = state.visitorGiftProgress ?? 0;
  let visitorGiftEgg: Egg | null = null;
  let nextEggs = state.eggs;
  const maxIncubators = getMaxIncubators(state);

  if (
    nextSatisfaction >= VISITOR_GIFT_MIN_SATISFACTION &&
    snapshot.totalExhibited > 0 &&
    state.eggs.length < maxIncubators
  ) {
    const satisfactionFactor = (nextSatisfaction - 60) / 40; // 0.25 en 70 -> 1.0 en 100
    visitorGiftProgress += dtSeconds * satisfactionFactor * 0.8;

    if (visitorGiftProgress >= VISITOR_GIFT_THRESHOLD) {
      const candidateEgg = createVisitorGiftEgg(state, rng);
      if (candidateEgg) {
        visitorGiftProgress -= VISITOR_GIFT_THRESHOLD;
        visitorGiftEgg = candidateEgg;
        nextEggs = [...state.eggs, candidateEgg];
      }
    }
  }

  const nextState: SaveState = {
    ...state,
    money: state.money + moneyEarned,
    specialPoints: state.specialPoints + specialPointsEarned,
    satisfaction: nextSatisfaction,
    visitorGiftProgress: Math.min(visitorGiftProgress, VISITOR_GIFT_THRESHOLD),
    eggs: nextEggs,
  };

  return {
    state: nextState,
    moneyEarned,
    specialPointsEarned,
    visitorGiftEgg,
  };
}
