import { getEvolutionStageIndex, getSpeciesById } from '../data/speciesCatalog';
import type {
  HabitatCaptureRecord,
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
  Species,
} from '../types';
import {
  BREEDING_CYCLE_SECONDS,
  MAX_HABITAT_CAPTURE_HISTORY,
  MAX_IV_TOTAL,
  VISITOR_CAPTURE_THRESHOLD,
} from './constants';
import { getHabitatIncomeMultiplier } from './habitatEngine';
import {
  calculateGeneticScore,
  calculateIvTotal,
  isBestAbility,
  isBestNature,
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
 * Base fija para una especie común de cría rápida (`fast` = 15 min).
 * Calibrada para que incluso un Butterfree Nv. 100, 6×31 IVs, Nat ★, Hab ★ y Shiny
 * dé como máximo exactamente 10 ₽ (`1.65 × 1.5 × 1.5 × 1.15 × 1.15 × 2 = 9.82 → 10 ₽`).
 */
const BASE_COMMON_FAST_CAPTURE_VALUE = 1.65;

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

export interface SafariEconomySnapshot {
  /** Balance pasivo global en ₽/s (0: nunca se pierde dinero por inactividad). */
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
 * Valor base fijo de captura de la especie derivado de su rareza de aparición
 * y su tiempo de cría (`BREEDING_CYCLE_SECONDS`).
 */
export function getSpeciesBaseCaptureValue(species: Species): number {
  const rarity = getSpeciesAppearanceRarity(species);
  const rarityFactor = APPEARANCE_RARITY_MULTIPLIER[rarity];
  const breedingRatio =
    BREEDING_CYCLE_SECONDS[species.growthTier] / BREEDING_CYCLE_SECONDS.fast;
  const breedingTimeFactor = Math.pow(breedingRatio, 0.85);

  return BASE_COMMON_FAST_CAPTURE_VALUE * rarityFactor * breedingTimeFactor;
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

  const evolutionBonus = getEvolutionStageIndex(species.id);
  const money = Math.max(1, Math.round(rawMoney) + evolutionBonus);

  let specialPoints = 0;
  if (pokemon.isShiny) specialPoints += 5;
  if (species.isLegendary) specialPoints += 20;
  if (calculateGeneticScore(pokemon) >= 170) specialPoints += 1;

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
      visitorRateMultiplier: 1,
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
      specialPointsPerSec += 0.01;
    }

    if (species.isLegendary) {
      legendaryCount += 1;
      specialPointsPerSec += 0.08 * (1 + calculateGeneticScore(mon) / 250);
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
    specialPointsPerSec,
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
  const buffSatisfactionBonus = 0;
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
    moneyPerSec: 0,
    ticketIncomePerSec: 0,
    upkeepPerSec: 0,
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
 * Procesa economía del Safari (100 % basada en capturas, sin costes pasivos):
 * - El saldo en ₽ nunca decrece por inactividad.
 * - Los visitantes capturan Pokémon sueltos en hábitats (PC y Zona de Cría protegidos)
 *   y pagan un ratio fijo según rareza de especie, nivel, IVs, naturaleza ★, habilidad ★ y shiny.
 * - Las mejoras de hábitat y comida del huerto aceleran la afluencia de visitantes.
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
  let totalSpecialPointsEarned = passiveSpecialPoints;

  let nextHabitats = state.habitats;
  let nextPokemon = state.pokemon;
  const visitorCaptures: VisitorCaptureRecord[] = [];
  let visitorCaptureProgress = state.visitorCaptureProgress ?? 0;

  const getCapturableUidsInHabitat = (
    habitatsMap: typeof nextHabitats,
    pokemonList: typeof nextPokemon,
    hId: HabitatId,
  ): string[] => {
    const h = habitatsMap[hId];
    if (!h || !h.unlocked || h.pokemonUids.length === 0) return [];
    const byUid = new Map(pokemonList.map((p) => [p.uid, p]));
    return h.pokemonUids.filter((uid) => {
      const mon = byUid.get(uid);
      if (!mon) return false;
      const sp = getSpeciesById(mon.speciesId);
      // Los Legendarios son de exhibición pura: inmunes a capturas de visitantes
      return Boolean(sp && !sp.isLegendary);
    });
  };

  const hasCapturableExhibited = (Object.keys(nextHabitats) as HabitatId[]).some(
    (id) => getCapturableUidsInHabitat(nextHabitats, nextPokemon, id).length > 0,
  );

  if (hasCapturableExhibited) {
    const populatedMetrics = Object.values(snapshot.byHabitat).filter(
      (m) => m.unlocked && m.totalExhibited > 0,
    );
    const avgVisitorRate =
      populatedMetrics.length > 0
        ? populatedMetrics.reduce((acc, m) => acc + m.visitorRateMultiplier, 0) /
          populatedMetrics.length
        : 1;

    const satisfactionFactor = 0.6 + (nextSatisfaction / 100) * 0.9; // 0.6x..1.5x
    const occupancyFactor = Math.min(2.2, 0.75 + snapshot.totalExhibited * 0.08);
    visitorCaptureProgress +=
      dtSeconds * satisfactionFactor * occupancyFactor * avgVisitorRate;

    while (visitorCaptureProgress >= VISITOR_CAPTURE_THRESHOLD) {
      const capturableHabitats = (Object.keys(nextHabitats) as HabitatId[])
        .map((id) => ({
          id,
          uids: getCapturableUidsInHabitat(nextHabitats, nextPokemon, id),
        }))
        .filter((entry) => entry.uids.length > 0);

      if (capturableHabitats.length === 0) {
        visitorCaptureProgress = 0;
        break;
      }

      visitorCaptureProgress -= VISITOR_CAPTURE_THRESHOLD;

      const chosenEntry = pickRandom(rng, capturableHabitats);
      const chosenHabitatId = chosenEntry.id;
      const chosenHabitat = nextHabitats[chosenHabitatId];
      const chosenUid = pickRandom(rng, chosenEntry.uids);
      const capturedMon = nextPokemon.find((p) => p.uid === chosenUid);

      if (!capturedMon) {
        continue;
      }

      const species = getSpeciesById(capturedMon.speciesId);
      const reward = calculateVisitorCaptureReward(capturedMon);
      const geneticScore = calculateGeneticScore(capturedMon);

      nextMoney += reward.money;
      nextSpecialPoints += reward.specialPoints;
      totalMoneyEarned += reward.money;
      totalSpecialPointsEarned += reward.specialPoints;

      const historyEntry: HabitatCaptureRecord = {
        id: capturedMon.uid,
        speciesId: capturedMon.speciesId,
        level: capturedMon.level,
        isShiny: capturedMon.isShiny,
        geneticScore,
        moneyEarned: reward.money,
        specialPointsEarned: reward.specialPoints,
      };
      const updatedHistory = appendHabitatCaptureHistory(chosenHabitat, historyEntry);

      nextHabitats = {
        ...nextHabitats,
        [chosenHabitatId]: {
          ...chosenHabitat,
          pokemonUids: chosenHabitat.pokemonUids.filter((uid) => uid !== chosenUid),
          ...updatedHistory,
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
        geneticScore,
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
