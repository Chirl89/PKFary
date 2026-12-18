import { getSpeciesById } from '../data/speciesCatalog';
import type {
  GrowthTier,
  HabitatId,
  PokemonInstance,
  SaveState,
} from '../types';
import {
  HABITAT_UPKEEP_PER_SEC,
  POKEMON_UPKEEP_PER_SEC,
  VISITOR_CAPTURE_THRESHOLD,
} from './constants';
import {
  getGlobalBuffSatisfactionBonus,
  getHabitatBuffIncomeMultiplier,
} from './gardenEngine';
import { getHabitatIncomeMultiplier } from './habitatEngine';
import { calculateGeneticScore } from './pokemonFactory';
import { defaultRng, pickRandom, type Rng } from './rng';

/** Valor base (₽) que paga un visitante al capturar un ejemplar según su rareza. */
const BASE_CAPTURE_VALUE_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 90,
  normal: 165,
  slow: 280,
  special: 460,
  legendary: 2500,
};

export interface HabitatEconomyMetrics {
  habitatId: HabitatId;
  unlocked: boolean;
  /** Balance neto pasivo (entradas - mantenimiento/alimentación) en ₽/s. */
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
}

export interface SafariEconomySnapshot {
  /** Balance neto pasivo global (₽/s): puede ser negativo si hay sobrepoblación sin variedad. */
  moneyPerSec: number;
  ticketIncomePerSec: number;
  upkeepPerSec: number;
  specialPointsPerSec: number;
  globalUniqueSpecies: number;
  totalExhibited: number;
  legendaryExhibited: number;
  shinyExhibited: number;
  unlockedHabitatsCount: number;
  targetSatisfaction: number;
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

/**
 * Calcula cuánto paga un visitante al capturar un Pokémon suelto en un hábitat Safari
 * en función de rareza, etapa evolutiva, puntuación genética, nivel, shiny y mejoras del hábitat.
 */
export function calculateVisitorCaptureReward(
  pokemon: PokemonInstance,
  habitatLevel = 1,
  buffMultiplier = 1,
): VisitorCaptureReward {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) {
    return { money: 0, specialPoints: 0 };
  }

  const baseValue = BASE_CAPTURE_VALUE_BY_TIER[species.growthTier];
  const stageMultiplier = species.isFinalStage
    ? 1.5
    : species.id !== species.baseStageId
      ? 1.2
      : 1.0;
  const geneticScore = calculateGeneticScore(pokemon);
  const geneticMultiplier = 1 + geneticScore / 90;
  const levelMultiplier = 1 + Math.min(pokemon.level, 100) * 0.015;
  const shinyMultiplier = pokemon.isShiny ? 6.0 : 1.0;
  const habitatMultiplier = getHabitatIncomeMultiplier(habitatLevel);

  const money = Math.round(
    baseValue *
      stageMultiplier *
      geneticMultiplier *
      levelMultiplier *
      shinyMultiplier *
      habitatMultiplier *
      buffMultiplier,
  );

  let specialPoints = 0;
  if (pokemon.isShiny) specialPoints += 5;
  if (species.isLegendary) specialPoints += 20;
  if (geneticScore >= 170) specialPoints += 1;

  return { money, specialPoints };
}

export function calculatePokemonAppeal(pokemon: PokemonInstance): number {
  return calculateVisitorCaptureReward(pokemon).money;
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
    };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const uniqueSpecies = new Set<number>();

  let totalExhibited = 0;
  let legendaryCount = 0;
  let shinyCount = 0;
  let specialPointsPerSec = 0;

  for (const uid of habitat.pokemonUids) {
    const mon = pokemonByUid.get(uid);
    if (!mon) continue;
    const species = getSpeciesById(mon.speciesId);
    if (!species) continue;

    totalExhibited += 1;
    uniqueSpecies.add(mon.speciesId);

    if (mon.isShiny) {
      shinyCount += 1;
      specialPointsPerSec += 0.02;
    }

    if (species.isLegendary) {
      legendaryCount += 1;
      specialPointsPerSec += 0.12 * (1 + calculateGeneticScore(mon) / 250);
    }
  }

  const uniqueSpeciesCount = uniqueSpecies.size;
  const levelMultiplier = getHabitatIncomeMultiplier(habitat.level);
  const buffMultiplier = getHabitatBuffIncomeMultiplier(state, habitatId);

  // Entradas pasivas modestas basadas en variedad (no escalan infinitamente con copias repetidas)
  const ticketIncomePerSec =
    totalExhibited > 0
      ? (0.25 +
          uniqueSpeciesCount * 0.35 +
          legendaryCount * 1.2 +
          shinyCount * 0.25) *
        levelMultiplier *
        buffMultiplier
      : 0;

  // Coste de alimentación y mantenimiento del hábitat y sus ocupantes
  const upkeepPerSec =
    HABITAT_UPKEEP_PER_SEC + totalExhibited * POKEMON_UPKEEP_PER_SEC;

  return {
    habitatId,
    unlocked: true,
    moneyPerSec: ticketIncomePerSec - upkeepPerSec,
    ticketIncomePerSec,
    upkeepPerSec,
    specialPointsPerSec,
    uniqueSpeciesCount,
    totalExhibited,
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
  let ticketIncomePerSec = 0;
  let upkeepPerSec = 0;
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
    ticketIncomePerSec += metrics.ticketIncomePerSec;
    upkeepPerSec += metrics.upkeepPerSec;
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
    ticketIncomePerSec,
    upkeepPerSec,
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
  visitorCaptures: VisitorCaptureRecord[];
}

/**
 * Procesa economía del Safari:
 * 1. Balance pasivo moderado (entradas por variedad - coste de alimentación/mantenimiento).
 * 2. Capturas de visitantes en hábitats abiertos: cualquier Pokémon suelto en la Zona Safari
 *    es capturable (PC y Zona de Cría permanecen 100 % protegidos), libera su hueco y paga
 *    en función de rareza, etapa, IVs/★, nivel y shiny.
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
      specialPointsEarned: 0,
      visitorCaptures: [],
    };
  }

  const snapshot = calculateSafariEconomySnapshot(state);
  const passiveMoneyDelta = snapshot.moneyPerSec * dtSeconds;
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

  let nextMoney = Math.max(0, state.money + passiveMoneyDelta);
  let nextSpecialPoints = state.specialPoints + passiveSpecialPoints;
  let totalMoneyEarned = nextMoney - state.money;
  let totalSpecialPointsEarned = passiveSpecialPoints;

  let nextHabitats = state.habitats;
  let nextPokemon = state.pokemon;
  const visitorCaptures: VisitorCaptureRecord[] = [];
  let visitorCaptureProgress = state.visitorCaptureProgress ?? 0;

  if (snapshot.totalExhibited > 0) {
    const satisfactionFactor = 0.6 + (nextSatisfaction / 100) * 0.9; // 0.6x..1.5x
    const occupancyFactor = Math.min(2.2, 0.75 + snapshot.totalExhibited * 0.08);
    visitorCaptureProgress += dtSeconds * satisfactionFactor * occupancyFactor;

    while (visitorCaptureProgress >= VISITOR_CAPTURE_THRESHOLD) {
      // Buscar hábitats desbloqueados que todavía tengan algún Pokémon suelto
      const populatedHabitatIds = (Object.keys(nextHabitats) as HabitatId[]).filter(
        (id) => nextHabitats[id].unlocked && nextHabitats[id].pokemonUids.length > 0,
      );

      if (populatedHabitatIds.length === 0) {
        visitorCaptureProgress = 0;
        break;
      }

      visitorCaptureProgress -= VISITOR_CAPTURE_THRESHOLD;

      const chosenHabitatId = pickRandom(rng, populatedHabitatIds);
      const chosenHabitat = nextHabitats[chosenHabitatId];
      const chosenUid = pickRandom(rng, chosenHabitat.pokemonUids);
      const capturedMon = nextPokemon.find((p) => p.uid === chosenUid);

      if (!capturedMon) {
        continue;
      }

      const species = getSpeciesById(capturedMon.speciesId);
      const buffMultiplier = getHabitatBuffIncomeMultiplier(state, chosenHabitatId);
      const reward = calculateVisitorCaptureReward(
        capturedMon,
        chosenHabitat.level,
        buffMultiplier,
      );

      nextMoney += reward.money;
      nextSpecialPoints += reward.specialPoints;
      totalMoneyEarned += reward.money;
      totalSpecialPointsEarned += reward.specialPoints;

      nextHabitats = {
        ...nextHabitats,
        [chosenHabitatId]: {
          ...chosenHabitat,
          pokemonUids: chosenHabitat.pokemonUids.filter((uid) => uid !== chosenUid),
        },
      };
      nextPokemon = nextPokemon.filter((p) => p.uid !== chosenUid);

      visitorCaptures.push({
        pokemonUid: capturedMon.uid,
        speciesId: capturedMon.speciesId,
        speciesName: species?.name ?? `#${capturedMon.speciesId}`,
        habitatId: chosenHabitatId,
        level: capturedMon.level,
        isShiny: capturedMon.isShiny,
        geneticScore: calculateGeneticScore(capturedMon),
        moneyEarned: reward.money,
        specialPointsEarned: reward.specialPoints,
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
    visitorCaptureProgress: Math.min(visitorCaptureProgress, VISITOR_CAPTURE_THRESHOLD),
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };

  return {
    state: nextState,
    moneyEarned: totalMoneyEarned,
    specialPointsEarned: totalSpecialPointsEarned,
    visitorCaptures,
  };
}
