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
  BASE_CATCH_BY_TIER,
  BASE_FLEE_BY_RARITY,
  BREEDING_CYCLE_SECONDS,
  MAX_HABITAT_CAPTURE_HISTORY,
  MAX_IV_TOTAL,
  MIN_VISITOR_ARRIVAL_SECONDS,
  VISITOR_ARRIVAL_BASE_SECONDS,
  VISITOR_ENTRY_FEE_MAX,
  VISITOR_ENTRY_FEE_MIN,
  VISITOR_ENTRY_FEE_VARIETY_CAP,
  VISITOR_SAFARI_BALLS,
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

export interface SatisfactionBreakdown {
  base: number;
  occupancy: number;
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

/**
 * Calcula la tasa de entrada fija (1 ₽ → 20 ₽) que paga cada visitante al entrar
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
 * Calcula el tiempo de espera actual entre visitantes en segundos, combinando:
 * - Felicidad (`0.5×` en 0 → `1.25×` en 50 → `2.0×` en 100)
 * - Población exhibida (`0.5 + totalExhibited × 0.03`, autorregulando inicio y endgame)
 */
export function calculateVisitorArrivalIntervalSeconds(
  satisfaction: number,
  totalExhibited: number,
): number {
  const clampedSatisfaction = Math.max(0, Math.min(100, satisfaction));
  const satisfactionFactor = 0.5 + (clampedSatisfaction / 100) * 1.5;
  const populationFactor = 0.5 + Math.max(0, totalExhibited) * 0.03;
  return Math.max(
    MIN_VISITOR_ARRIVAL_SECONDS,
    VISITOR_ARRIVAL_BASE_SECONDS / (satisfactionFactor * populationFactor),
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
  let satisfactionBreakdown: SatisfactionBreakdown = {
    base: 20,
    occupancy: 0,
    variety: 0,
    quality: 0,
    specials: 0,
    total: 20,
  };

  if (totalExhibited > 0) {
    const avgGeneticScore = totalGeneticScore / totalExhibited;
    const fillRatio =
      totalUnlockedCapacity > 0 ? totalExhibited / totalUnlockedCapacity : 0;
    const base = 25;
    const occupancy = Math.min(20, Math.round(fillRatio * 30 * 10) / 10);
    const variety = Math.min(25, Math.round(globalUniqueSpecies * 2.5 * 10) / 10);
    const quality = Math.min(15, Math.round((avgGeneticScore / 180) * 15 * 10) / 10);
    const specials = Math.min(15, legendaryExhibited * 6 + shinyExhibited * 3);
    const total = Math.max(
      0,
      Math.min(100, Math.round((base + occupancy + variety + quality + specials) * 10) / 10),
    );
    satisfactionBreakdown = {
      base,
      occupancy,
      variety,
      quality,
      specials,
      total,
    };
  }

  const targetSatisfaction = satisfactionBreakdown.total;
  const visitorEntryFee = calculateVisitorEntryFee(globalUniqueSpecies);
  const visitorIntervalSeconds = calculateVisitorArrivalIntervalSeconds(
    state.satisfaction,
    totalExhibited,
  );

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
}

/**
 * Procesa economía del Safari (100 % basada en visitantes, sin costes pasivos):
 * - El saldo en ₽ nunca decrece por inactividad.
 * - Llega un visitante según felicidad y cantidad de Pokémon exhibidos.
 * - Al entrar paga una tasa fija (1..20 ₽ según variedad global exhibida).
 * - Recibe 5 Safari Balls y usa las mismas probabilidades de captura/huida que el jugador:
 *   empieza por el hábitat más poblado y, tras cada captura, cambia al siguiente hábitat más poblado.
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
  let visitorCaptureProgress = state.visitorCaptureProgress ?? 0;

  const getPopulatedHabitatsSorted = (
    habitatsMap: typeof nextHabitats,
    pokemonMap: Map<string, PokemonInstance>,
  ): Array<{ id: HabitatId; uids: string[] }> =>
    (Object.keys(habitatsMap) as HabitatId[])
      .map((id) => {
        const h = habitatsMap[id];
        if (!h || !h.unlocked || h.pokemonUids.length === 0) {
          return { id, uids: [] as string[] };
        }
        const validUids = h.pokemonUids.filter((uid) => pokemonMap.has(uid));
        return { id, uids: validUids };
      })
      .filter((entry) => entry.uids.length > 0)
      .sort((a, b) => {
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
    const intervalSeconds = calculateVisitorArrivalIntervalSeconds(
      nextSatisfaction,
      snapshot.totalExhibited,
    );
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

      // 1. Tasa de entrada fija según variedad de especies sueltas en el Safari (1..20 ₽)
      const uniqueCount = countUniqueExhibitedSpecies(initialPopulated, pokemonMap);
      const entryFee = calculateVisitorEntryFee(uniqueCount);
      nextMoney += entryFee;
      totalMoneyEarned += entryFee;
      totalEntryFeesEarned += entryFee;

      // 2. El visitante entra con 5 Safari Balls y empieza por el hábitat más poblado.
      //    Tras cada captura cambia al siguiente hábitat más poblado disponible.
      let ballsRemaining = VISITOR_SAFARI_BALLS;
      let lastCapturedHabitatId: HabitatId | null = null;
      let currentHabitatId: HabitatId | null = null;
      let currentTargetUid: string | null = null;

      while (ballsRemaining > 0) {
        const currentPokemonMap = new Map(nextPokemon.map((p) => [p.uid, p]));
        const populated = getPopulatedHabitatsSorted(nextHabitats, currentPokemonMap);
        if (populated.length === 0) {
          break;
        }

        const currentEntry: { id: HabitatId; uids: string[] } | undefined = currentHabitatId
          ? populated.find((e) => e.id === currentHabitatId)
          : undefined;

        let activeEntry: { id: HabitatId; uids: string[] } = currentEntry ?? populated[0];
        if (!currentEntry) {
          const withoutLast =
            lastCapturedHabitatId !== null
              ? populated.filter((e) => e.id !== lastCapturedHabitatId)
              : populated;
          activeEntry = withoutLast.length > 0 ? withoutLast[0] : populated[0];
          currentHabitatId = activeEntry.id;
          currentTargetUid = null;
        }

        const resolvedTargetUid: string =
          currentTargetUid !== null && activeEntry.uids.includes(currentTargetUid)
            ? currentTargetUid
            : pickRandom(rng, activeEntry.uids);
        currentTargetUid = resolvedTargetUid;

        const targetMon = currentPokemonMap.get(resolvedTargetUid);
        if (!targetMon) {
          currentTargetUid = null;
          continue;
        }

        const species = getSpeciesById(targetMon.speciesId);
        if (!species) {
          currentTargetUid = null;
          continue;
        }

        ballsRemaining -= 1;
        const catchChance = BASE_CATCH_BY_TIER[species.growthTier];

        if (rng.next() < catchChance) {
          const reward = calculateVisitorCaptureReward(targetMon);
          const geneticScore = calculateGeneticScore(targetMon);

          nextMoney += reward.money;
          nextSpecialPoints += reward.specialPoints;
          totalMoneyEarned += reward.money;
          totalSpecialPointsEarned += reward.specialPoints;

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

          // Tras capturar, cambia al siguiente hábitat más poblado
          lastCapturedHabitatId = chosenHabitatId;
          currentHabitatId = null;
          currentTargetUid = null;
        } else {
          // Fallo de captura: comprobación de huida igual que el jugador
          const rarity = getSpeciesAppearanceRarity(species);
          const fleeKey = rarity === 'legendary' ? 'special' : rarity;
          const fleeChance = BASE_FLEE_BY_RARITY[fleeKey];
          if (rng.next() < fleeChance) {
            currentTargetUid = null;
          }
        }
      }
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
  };
}
