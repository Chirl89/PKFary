import {
  EXPEDITION_ZONES,
  getExpeditionZoneById,
  type ExpeditionZone,
} from '../data/expeditions';
import {
  areRegionLegendariesUnlocked,
  getRegionById,
  getRegionDexProgress,
  getRegionOrder,
  getSpeciesRegionId,
  isRegionUnlocked,
  type RegionId,
} from '../data/regions';
import {
  getCrossSpeciesBreedingPair,
  getLineGrowthTier,
  getLineMaxFinalBst,
  getSpeciesById,
  SPECIES_LIST,
} from '../data/speciesCatalog';
import {
  getNextGuaranteedTutorialCaterpieGender,
  TUTORIAL_CATERPIE_SPECIES_ID,
} from './tutorialEngine';
import type {
  Ivs,
  NatureId,
  PokemonGender,
  SaveState,
  Species,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  DITTO_ENDGAME_ZONE_IDS,
  DITTO_SPECIES_ID,
  LEGENDARY_RADAR_PE_COST,
  LEGENDARY_RADAR_WEIGHT_MULTIPLIER,
  MATE_SEARCH_GENDER_CHANCE,
  MATE_SEARCH_PE_COST,
  MATE_SEARCH_SPECIES_CHANCE,
  STARTER_EXPEDITION_INITIAL_PASSES,
  STARTER_EXPEDITION_MAX_PASSES,
  STARTER_EXPEDITION_PASS_RECHARGE_SECONDS,
  WILD_DITTO_REQUIRED_LEAGUES,
} from './constants';
import { getCompletedLeaguesCount } from './leagueEngine';
import {
  addPokemonAndRoute,
  getPokemonGroupId,
  type NewPokemonRouteOutcome,
} from './habitatEngine';
import { createPokemonInstance } from './pokemonFactory';
import {
  defaultRng,
  generateUid,
  pickRandom,
  randomInt,
  type Rng,
} from './rng';

export type PokeballId = 'safari_ball';

export interface PokeballSpec {
  id: PokeballId;
  name: string;
  catchMultiplier: number;
  fleeMultiplierOnMiss: number;
}

export const POKEBALL_SPECS: Readonly<Record<PokeballId, PokeballSpec>> = {
  safari_ball: {
    id: 'safari_ball',
    name: 'Safari Ball',
    catchMultiplier: 1.0,
    fleeMultiplierOnMiss: 1.0,
  },
};

export type EncounterRarity = 'common' | 'uncommon' | 'rare' | 'special';
export type SafariAction = 'throw_ball' | 'throw_bait' | 'throw_mud' | 'flee';

export type EncounterRouteEventId =
  | 'shining_grass'
  | 'distracted'
  | 'rare_track'
  | 'agitated'
  | 'swarm_glint';

export interface EncounterRouteEvent {
  id: EncounterRouteEventId;
  label: string;
  shortHint: string;
}

export const ROUTE_EVENT_SPECS: Readonly<
  Record<EncounterRouteEventId, EncounterRouteEvent & { weight: number }>
> = {
  shining_grass: {
    id: 'shining_grass',
    label: 'Hierba brillante',
    shortHint: 'IVs altos garantizados',
    weight: 28,
  },
  distracted: {
    id: 'distracted',
    label: 'Distraído',
    shortHint: '+Captura · -Huida inicial',
    weight: 28,
  },
  rare_track: {
    id: 'rare_track',
    label: 'Rastro raro',
    shortHint: 'Especie menos frecuente',
    weight: 20,
  },
  agitated: {
    id: 'agitated',
    label: 'Ejemplar fuerte',
    shortHint: 'Más nivel e IVs · +Huida',
    weight: 16,
  },
  swarm_glint: {
    id: 'swarm_glint',
    label: 'Brisa de manada',
    shortHint: '×2 prob. Shiny',
    weight: 8,
  },
};

export interface ZoneBucketProbabilities {
  common: number;
  uncommon: number;
  rare: number;
  special: number;
  legendaries: number;
}

export interface ZoneEncounterPool {
  common: Species[];
  uncommon: Species[];
  rare: Species[];
  special: Species[];
  legendaries: Species[];
  all: Species[];
}

export interface WildEncounter {
  uid: string;
  speciesId: number;
  level: number;
  gender: PokemonGender;
  ivs: Ivs;
  nature: NatureId;
  ability: string;
  isShiny: boolean;
  rarity: EncounterRarity;
  /** Evento especial de ruta (opcional, ~38 % de los encuentros) para variar la expedición. */
  routeEvent?: EncounterRouteEvent;
  /** Modificador acumulado de captura (-3..+4). Lodo sube, Cebo baja. */
  catchStage: number;
  /** Modificador acumulado de huida (-3..+4). Cebo baja, Lodo sube. */
  fleeStage: number;
  turns: number;
  ballsThrown?: number;
  /** Encuentro asegurado del tutorial (100 % captura, 0 % huida). */
  tutorialGuaranteed?: boolean;
  status: 'active' | 'caught' | 'fled' | 'escaped';
  lastMessage: string;
}

export interface ExpeditionEncounterSummary {
  uid: string;
  speciesId: number;
  speciesName: string;
  slug: string;
  level: number;
  gender: PokemonGender;
  isShiny: boolean;
  isLegendary: boolean;
  rarity: EncounterRarity;
  wasNewDex: boolean;
  outcome: 'caught' | 'fled' | 'escaped';
  caughtOutcome?: NewPokemonRouteOutcome;
  ballsThrown: number;
}

export interface MateSearchBoost {
  targetSpeciesIds: number[];
  targetGender: 'M' | 'F';
  groupSpeciesId?: number;
}

export interface MateSearchInfo {
  groupId: number;
  missingGender: 'M' | 'F';
  zone: ExpeditionZone;
  isCapturedOriginZone: boolean;
  targetWildSpeciesIds: number[];
  peBoostCost: number;
}

export interface ExpeditionSession {
  id: string;
  zoneId: string;
  ballsRemaining: number;
  totalBalls: number;
  encountersRemaining: number;
  totalEncounters: number;
  legendaryRadarActive: boolean;
  mateSearchBoost?: MateSearchBoost;
  currentEncounter: WildEncounter | null;
  caughtCount: number;
  fledCount: number;
  encounterHistory: ExpeditionEncounterSummary[];
  log: string[];
  finished: boolean;
}

export interface StartExpeditionOptions {
  useLegendaryRadar?: boolean;
  /**
   * Permite elegir explícitamente si usar un pase gratuito (`true`) o pagar en ₽ (`false`).
   * Si se omite (`undefined`), usa un pase gratuito automáticamente si hay disponibles.
   */
  useFreePass?: boolean;
  /** Impulso opcional con PE para aumentar la probabilidad de encontrar la pareja de una especie. */
  mateSearchBoost?: MateSearchBoost;
}

export type ExpeditionStartResult =
  | { ok: true; state: SaveState; session: ExpeditionSession }
  | { ok: false; error: string };

export type SafariActionResult =
  | {
      ok: true;
      state: SaveState;
      session: ExpeditionSession;
      caughtOutcome?: NewPokemonRouteOutcome;
      caughtSpeciesName?: string;
    }
  | { ok: false; error: string };

const MIN_STAGE = -3;
const MAX_STAGE = 4;

/** Mapa de pre-evoluciones directas (`speciesId -> [preEvoIds]`) para detectar etapas más tempranas por región. */
const DIRECT_PRE_EVOS: ReadonlyMap<number, number[]> = (() => {
  const map = new Map<number, number[]>();
  for (const sp of SPECIES_LIST) {
    for (const evo of sp.evolvesTo) {
      const list = map.get(evo.id) ?? [];
      list.push(sp.id);
      map.set(evo.id, list);
    }
  }
  return map;
})();

/**
 * Determina si una especie no legendaria puede aparecer salvaje en su región:
 * - Siempre si es etapa base (`species.id === species.baseStageId`).
 * - También si todas sus pre-evoluciones directas pertenecen a regiones POSTERIORES
 *   (ej. Pikachu en Kanto cuya pre-evolución Pichu pertenece a Johto), evitando soft-locks
 *   al exigir el 100 % de la Pokédex de cada región antes de abrir la siguiente.
 */
export function isWildEligibleInOwnRegion(species: Species): boolean {
  if (species.isDitto) {
    return false;
  }
  if (species.isLegendary) {
    return true;
  }
  if (species.id === species.baseStageId) {
    return true;
  }
  const regionOrder = getRegionOrder(getSpeciesRegionId(species));
  const directPreEvos = DIRECT_PRE_EVOS.get(species.id) ?? [];
  if (directPreEvos.length === 0) {
    return true;
  }
  return directPreEvos.every((preId) => {
    const pre = getSpeciesById(preId);
    if (!pre) return true;
    return getRegionOrder(getSpeciesRegionId(pre)) > regionOrder;
  });
}

const basePoolCache = new Map<string, ZoneEncounterPool>();

function getStaticBaseZonePool(zone: ExpeditionZone): ZoneEncounterPool {
  const cached = basePoolCache.get(zone.id);
  if (cached) return cached;

  const common: Species[] = [];
  const uncommon: Species[] = [];
  const rare: Species[] = [];
  const special: Species[] = [];
  const legendaries: Species[] = [];
  const seenIds = new Set<number>();

  for (const speciesId of zone.speciesIds) {
    if (seenIds.has(speciesId)) continue;
    seenIds.add(speciesId);

    const species = getSpeciesById(speciesId);
    if (!species || species.isDitto) continue;

    if (species.isLegendary) {
      legendaries.push(species);
      continue;
    }

    const lineTier = getLineGrowthTier(species.id);
    const maxFinalBst = getLineMaxFinalBst(species.id);

    if (species.isRegionalForm) {
      special.push(species);
    } else if (lineTier === 'special' || lineTier === 'slow' || maxFinalBst >= 520) {
      rare.push(species);
    } else if (lineTier === 'normal' || maxFinalBst >= 435) {
      uncommon.push(species);
    } else {
      common.push(species);
    }
  }

  const all = [...common, ...uncommon, ...rare, ...special, ...legendaries];
  const pool: ZoneEncounterPool = {
    common,
    uncommon,
    rare,
    special,
    legendaries,
    all,
  };
  basePoolCache.set(zone.id, pool);
  return pool;
}

const DITTO_ENDGAME_ZONE_SET = new Set<string>(DITTO_ENDGAME_ZONE_IDS);

/**
 * Indica si el jugador ha completado las 9 Ligas Regionales y puede encontrar
 * Ditto salvaje en las 9 zonas designadas (1 por región).
 */
export function areWildDittosUnlocked(state: SaveState): boolean {
  return getCompletedLeaguesCount(state) >= WILD_DITTO_REQUIRED_LEAGUES;
}

/**
 * Indica si esta zona admite Ditto salvaje cuando se han completado las 9 Ligas.
 */
export function isDittoEndgameZone(zoneId: string): boolean {
  return DITTO_ENDGAME_ZONE_SET.has(zoneId);
}

/**
 * Devuelve el pool de encuentros de una zona.
 * Si se pasa `discoveredSpeciesIds`:
 * - Bloquea todos los Legendarios de la zona hasta haber capturado el 100 %
 *   de las especies NO legendarias de esa región.
 * - Una vez desbloqueados, prioriza los Legendarios de la zona que aún NO han sido capturados.
 * - Si ya se capturaron todos los Legendarios de esa zona, vuelven a estar
 *   disponibles todos los Legendarios de la zona para poder criarlos o recapturarlos.
 * Si `options?.includeWildDitto` es `true` y la zona pertenece a `DITTO_ENDGAME_ZONE_IDS`,
 * añade Ditto (`#132`) como encuentro `special` (raro) sin alterar el conteo de la Pokédex regional.
 */
export function getZoneEncounterPool(
  zone: ExpeditionZone,
  discoveredSpeciesIds?: readonly number[],
  options?: { includeWildDitto?: boolean },
): ZoneEncounterPool {
  const base = getStaticBaseZonePool(zone);
  const shouldAddDitto =
    Boolean(options?.includeWildDitto) && DITTO_ENDGAME_ZONE_SET.has(zone.id);
  const dittoSpecies = shouldAddDitto ? getSpeciesById(DITTO_SPECIES_ID) : undefined;

  if (!discoveredSpeciesIds && !dittoSpecies) {
    return base;
  }

  let filteredLegendaries = base.legendaries;
  if (discoveredSpeciesIds && base.legendaries.length > 0) {
    const discoveredSet = new Set(discoveredSpeciesIds);
    if (!areRegionLegendariesUnlocked(zone.regionId, discoveredSpeciesIds)) {
      filteredLegendaries = [];
    } else {
      const undiscoveredLegendaries = base.legendaries.filter(
        (sp) => !discoveredSet.has(sp.id),
      );
      if (
        undiscoveredLegendaries.length > 0 &&
        undiscoveredLegendaries.length < base.legendaries.length
      ) {
        filteredLegendaries = undiscoveredLegendaries;
      }
    }
  }

  const nextSpecial =
    dittoSpecies && !base.special.some((sp) => sp.id === dittoSpecies.id)
      ? [...base.special, dittoSpecies]
      : base.special;

  if (filteredLegendaries === base.legendaries && nextSpecial === base.special) {
    return base;
  }

  return {
    common: base.common,
    uncommon: base.uncommon,
    rare: base.rare,
    special: nextSpecial,
    legendaries: filteredLegendaries,
    all: [
      ...base.common,
      ...base.uncommon,
      ...base.rare,
      ...nextSpecial,
      ...filteredLegendaries,
    ],
  };
}

export function getRegionLockReason(
  state: SaveState,
  regionId: RegionId,
): string | null {
  if (isRegionUnlocked(regionId, state.discoveredSpeciesIds, state.leagueProgress)) {
    return null;
  }
  const region = getRegionById(regionId);
  if (!region.unlockRequiresRegionId) {
    return null;
  }
  const prevRegion = getRegionById(region.unlockRequiresRegionId);
  if (state.leagueProgress !== undefined) {
    return `Supera el Alto Mando y Campeón de ${prevRegion.name} para desbloquear ${region.name}.`;
  }
  const progress = getRegionDexProgress(
    prevRegion.id,
    state.discoveredSpeciesIds,
  );
  return `Completa la Pokédex de ${prevRegion.name} (${progress.discovered}/${progress.total}) para desbloquear ${region.name}.`;
}

export function getStarterExpeditionPasses(state: SaveState): number {
  const raw = state.starterExpeditionPasses ?? STARTER_EXPEDITION_INITIAL_PASSES;
  return Math.max(0, Math.min(STARTER_EXPEDITION_MAX_PASSES, Math.floor(raw)));
}

export function getStarterExpeditionPassSecondsRemaining(state: SaveState): number {
  const passes = getStarterExpeditionPasses(state);
  if (passes >= STARTER_EXPEDITION_MAX_PASSES) {
    return 0;
  }
  const progress = Math.max(0, state.starterExpeditionPassProgress ?? 0);
  return Math.max(0, Math.ceil(STARTER_EXPEDITION_PASS_RECHARGE_SECONDS - progress));
}

export function processExpeditionPassTick(
  state: SaveState,
  dtSeconds: number,
): SaveState {
  if (dtSeconds <= 0) return state;

  let passes = getStarterExpeditionPasses(state);
  let progress = Math.max(0, state.starterExpeditionPassProgress ?? 0);

  if (passes >= STARTER_EXPEDITION_MAX_PASSES) {
    if (
      state.starterExpeditionPasses === passes &&
      (state.starterExpeditionPassProgress ?? 0) === 0
    ) {
      return state;
    }
    return {
      ...state,
      starterExpeditionPasses: passes,
      starterExpeditionPassProgress: 0,
    };
  }

  progress += dtSeconds;
  while (
    progress >= STARTER_EXPEDITION_PASS_RECHARGE_SECONDS &&
    passes < STARTER_EXPEDITION_MAX_PASSES
  ) {
    progress -= STARTER_EXPEDITION_PASS_RECHARGE_SECONDS;
    passes += 1;
  }

  if (passes >= STARTER_EXPEDITION_MAX_PASSES) {
    progress = 0;
  }

  return {
    ...state,
    starterExpeditionPasses: passes,
    starterExpeditionPassProgress: progress,
  };
}

export function canStartExpedition(
  state: SaveState,
  zoneId: string,
  options: StartExpeditionOptions = {},
):
  | {
      ok: true;
      zone: ExpeditionZone;
      usesFreePass: boolean;
      useLegendaryRadar: boolean;
      peCost: number;
    }
  | { ok: false; error: string } {
  const zone = getExpeditionZoneById(zoneId);
  if (!zone) {
    return { ok: false, error: `Ruta de expedición desconocida: ${zoneId}.` };
  }

  const lockReason = getRegionLockReason(state, zone.regionId);
  if (lockReason) {
    return { ok: false, error: lockReason };
  }

  const pool = getZoneEncounterPool(zone, state.discoveredSpeciesIds, {
    includeWildDitto: areWildDittosUnlocked(state),
  });
  if (pool.all.length === 0) {
    return {
      ok: false,
      error: `No hay especies disponibles en ${zone.name}.`,
    };
  }

  const useLegendaryRadar = Boolean(options.useLegendaryRadar);
  const mateSearchBoost = options.mateSearchBoost;
  const peCost =
    (useLegendaryRadar ? LEGENDARY_RADAR_PE_COST : 0) +
    (mateSearchBoost ? MATE_SEARCH_PE_COST : 0);

  if (useLegendaryRadar && pool.legendaries.length === 0) {
    if (!areRegionLegendariesUnlocked(zone.regionId, state.discoveredSpeciesIds)) {
      const region = getRegionById(zone.regionId);
      const progress = getRegionDexProgress(zone.regionId, state.discoveredSpeciesIds);
      return {
        ok: false,
        error: `Captura todos los Pokémon no legendarios de ${region.name} (${progress.nonLegendaryDiscovered}/${progress.nonLegendaryTotal}) para desbloquear sus Legendarios.`,
      };
    }
    return {
      ok: false,
      error: `Ya has capturado todos los Legendarios disponibles en ${zone.name}.`,
    };
  }

  if (mateSearchBoost) {
    const hasTargetInPool = pool.all.some((sp) =>
      mateSearchBoost.targetSpeciesIds.includes(sp.id),
    );
    if (!hasTargetInPool) {
      return {
        ok: false,
        error: `La especie objetivo no aparece en ${zone.name}.`,
      };
    }
  }

  if (peCost > 0 && state.specialPoints < peCost) {
    return {
      ok: false,
      error: mateSearchBoost && !useLegendaryRadar
        ? `Necesitas ${peCost} PE para activar el Cebo de Pareja.`
        : `Necesitas ${peCost} PE para activar los impulsos de expedición.`,
    };
  }

  const availablePasses = getStarterExpeditionPasses(state);
  const wantsFreePass =
    options.useFreePass !== undefined
      ? options.useFreePass
      : availablePasses > 0;

  if (wantsFreePass && availablePasses <= 0) {
    return {
      ok: false,
      error: 'No tienes pases gratuitos disponibles.',
    };
  }

  const usesFreePass = wantsFreePass && availablePasses > 0;

  if (!usesFreePass && state.money < zone.entryCost) {
    return {
      ok: false,
      error:
        availablePasses === 0 && options.useFreePass === undefined
          ? `Sin pases gratis y saldo insuficiente (cuesta ${zone.entryCost} ₽).`
          : `Saldo insuficiente para explorar ${zone.name} (cuesta ${zone.entryCost} ₽).`,
    };
  }

  return { ok: true, zone, usesFreePass, useLegendaryRadar, peCost };
}

function buildWeightedZoneBuckets(
  zone: ExpeditionZone,
  discoveredSpeciesIds?: readonly number[],
  legendaryRadarActive = false,
  excludeCommon = false,
  includeWildDitto = false,
): {
  bucketKey: keyof ZoneBucketProbabilities;
  rarity: EncounterRarity;
  weight: number;
  list: Species[];
}[] {
  const pool = getZoneEncounterPool(zone, discoveredSpeciesIds, { includeWildDitto });
  const nonLegendarySpecial = pool.special;
  const availableLegendaries = pool.legendaries;

  const rawBuckets: {
    bucketKey: keyof ZoneBucketProbabilities;
    rarity: EncounterRarity;
    weight: number;
    list: Species[];
  }[] = [
    {
      bucketKey: 'common',
      rarity: 'common',
      weight: excludeCommon ? 0 : zone.rarityWeights.common * pool.common.length,
      list: pool.common,
    },
    {
      bucketKey: 'uncommon',
      rarity: 'uncommon',
      weight: zone.rarityWeights.uncommon * pool.uncommon.length,
      list: pool.uncommon,
    },
    {
      bucketKey: 'rare',
      rarity: 'rare',
      weight: zone.rarityWeights.rare * pool.rare.length,
      list: pool.rare,
    },
  ];

  if (nonLegendarySpecial.length > 0) {
    rawBuckets.push({
      bucketKey: 'special',
      rarity: 'special',
      weight: zone.rarityWeights.special * nonLegendarySpecial.length,
      list: nonLegendarySpecial,
    });
  }

  if (availableLegendaries.length > 0) {
    const legendaryWeight =
      (legendaryRadarActive
        ? zone.rarityWeights.special * LEGENDARY_RADAR_WEIGHT_MULTIPLIER
        : zone.rarityWeights.special) * availableLegendaries.length;
    rawBuckets.push({
      bucketKey: 'legendaries',
      rarity: 'special',
      weight: legendaryWeight,
      list: availableLegendaries,
    });
  }

  return rawBuckets.filter((entry) => entry.weight > 0 && entry.list.length > 0);
}

/**
 * Devuelve la probabilidad porcentual real (0..100) de cada cubeta de rareza en una zona,
 * considerando las especies disponibles y si el Radar Legendario está activo.
 */
export function getZoneBucketProbabilities(
  zone: ExpeditionZone,
  discoveredSpeciesIds?: readonly number[],
  legendaryRadarActive = false,
  includeWildDitto = false,
): ZoneBucketProbabilities {
  const buckets = buildWeightedZoneBuckets(
    zone,
    discoveredSpeciesIds,
    legendaryRadarActive,
    false,
    includeWildDitto,
  );
  const totalWeight = buckets.reduce((acc, b) => acc + b.weight, 0);
  const result: ZoneBucketProbabilities = {
    common: 0,
    uncommon: 0,
    rare: 0,
    special: 0,
    legendaries: 0,
  };
  if (totalWeight <= 0) return result;

  for (const bucket of buckets) {
    result[bucket.bucketKey] = (bucket.weight / totalWeight) * 100;
  }
  return result;
}

function pickEncounterRarityAndSpecies(
  zone: ExpeditionZone,
  rng: Rng,
  discoveredSpeciesIds?: readonly number[],
  legendaryRadarActive = false,
  excludeCommon = false,
  includeWildDitto = false,
): { rarity: EncounterRarity; species: Species } {
  const pool = getZoneEncounterPool(zone, discoveredSpeciesIds, { includeWildDitto });
  let buckets = buildWeightedZoneBuckets(
    zone,
    discoveredSpeciesIds,
    legendaryRadarActive,
    excludeCommon,
    includeWildDitto,
  );
  if (buckets.length === 0 && excludeCommon) {
    buckets = buildWeightedZoneBuckets(
      zone,
      discoveredSpeciesIds,
      legendaryRadarActive,
      false,
      includeWildDitto,
    );
  }

  if (buckets.length === 0) {
    const fallback = pickRandom(rng, pool.all);
    return { rarity: 'common', species: fallback };
  }

  const totalWeight = buckets.reduce((acc, b) => acc + b.weight, 0);
  let roll = rng.next() * totalWeight;
  let chosen = buckets[buckets.length - 1];
  for (const bucket of buckets) {
    roll -= bucket.weight;
    if (roll <= 0) {
      chosen = bucket;
      break;
    }
  }

  const species = pickRandom(rng, chosen.list);
  return { rarity: chosen.rarity, species };
}

function resolveSpeciesRarityInPool(
  pool: ZoneEncounterPool,
  speciesId: number,
): EncounterRarity {
  if (pool.common.some((sp) => sp.id === speciesId)) return 'common';
  if (pool.uncommon.some((sp) => sp.id === speciesId)) return 'uncommon';
  if (pool.rare.some((sp) => sp.id === speciesId)) return 'rare';
  return 'special';
}

export function findMateSearchInfoForGroup(
  state: SaveState,
  groupId: number,
): MateSearchInfo | null {
  const groupSpecies = getSpeciesById(groupId);
  if (
    !groupSpecies ||
    !groupSpecies.hasGender ||
    groupSpecies.isDitto ||
    groupSpecies.isLegendary
  ) {
    return null;
  }

  const groupMembers = state.pokemon.filter(
    (mon) => getPokemonGroupId(mon) === groupId,
  );
  const hasMale = groupMembers.some((mon) => mon.gender === 'M');
  const hasFemale = groupMembers.some((mon) => mon.gender === 'F');

  if ((hasMale && hasFemale) || (!hasMale && !hasFemale)) {
    return null;
  }

  const missingGender: 'M' | 'F' = hasMale ? 'F' : 'M';
  const crossPair = getCrossSpeciesBreedingPair(groupId);
  const targetBaseId =
    crossPair && crossPair.maleBaseId !== crossPair.femaleBaseId
      ? missingGender === 'M'
        ? crossPair.maleBaseId
        : crossPair.femaleBaseId
      : groupSpecies.baseStageId;

  const getMatchingWildIdsInZone = (zone: ExpeditionZone): number[] =>
    zone.speciesIds.filter((id) => {
      const sp = getSpeciesById(id);
      return Boolean(
        sp &&
          !sp.isLegendary &&
          !sp.isDitto &&
          sp.hasGender &&
          sp.baseStageId === targetBaseId,
      );
    });

  // 1. Priorizar la zona donde se capturó alguno de los ejemplares de este grupo
  for (const mon of groupMembers) {
    if (!mon.capturedZoneId) continue;
    const originZone = getExpeditionZoneById(mon.capturedZoneId);
    if (!originZone) continue;
    if (!isRegionUnlocked(originZone.regionId, state.discoveredSpeciesIds, state.leagueProgress)) continue;
    const matchingIds = getMatchingWildIdsInZone(originZone);
    if (matchingIds.length > 0) {
      return {
        groupId,
        missingGender,
        zone: originZone,
        isCapturedOriginZone: true,
        targetWildSpeciesIds: matchingIds,
        peBoostCost: MATE_SEARCH_PE_COST,
      };
    }
  }

  // 2. Fallback para partidas existentes, starters o nacidos de huevo:
  // buscar la zona desbloqueada más barata y concentrada donde aparezca su línea evolutiva
  const candidates = EXPEDITION_ZONES.map((zone) => ({
    zone,
    matchingIds: isRegionUnlocked(zone.regionId, state.discoveredSpeciesIds, state.leagueProgress)
      ? getMatchingWildIdsInZone(zone)
      : [],
  }))
    .filter((entry) => entry.matchingIds.length > 0)
    .sort((a, b) => {
      if (a.zone.entryCost !== b.zone.entryCost) {
        return a.zone.entryCost - b.zone.entryCost;
      }
      return a.zone.speciesIds.length - b.zone.speciesIds.length;
    });

  if (candidates.length === 0) {
    return null;
  }

  return {
    groupId,
    missingGender,
    zone: candidates[0].zone,
    isCapturedOriginZone: false,
    targetWildSpeciesIds: candidates[0].matchingIds,
    peBoostCost: MATE_SEARCH_PE_COST,
  };
}

const ROUTE_EVENT_TRIGGER_CHANCE = 0.38;
const IV_KEYS: readonly (keyof Ivs)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

function rollEncounterRouteEvent(
  rng: Rng,
  canUseRareTrack: boolean,
): EncounterRouteEvent | undefined {
  if (rng.next() >= ROUTE_EVENT_TRIGGER_CHANCE) {
    return undefined;
  }
  const candidates = Object.values(ROUTE_EVENT_SPECS).filter(
    (spec) => canUseRareTrack || spec.id !== 'rare_track',
  );
  const totalWeight = candidates.reduce((acc, item) => acc + item.weight, 0);
  let roll = rng.next() * totalWeight;
  let chosen = candidates[candidates.length - 1];
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll <= 0) {
      chosen = candidate;
      break;
    }
  }
  return {
    id: chosen.id,
    label: chosen.label,
    shortHint: chosen.shortHint,
  };
}

function applyRouteEventToIvs(
  baseIvs: Ivs,
  eventId: EncounterRouteEventId | undefined,
  rng: Rng,
): Ivs {
  if (eventId === 'shining_grass') {
    const boosted: Ivs = {
      hp: Math.max(14, baseIvs.hp),
      atk: Math.max(14, baseIvs.atk),
      def: Math.max(14, baseIvs.def),
      spa: Math.max(14, baseIvs.spa),
      spd: Math.max(14, baseIvs.spd),
      spe: Math.max(14, baseIvs.spe),
    };
    const perfectCount = rng.next() < 0.4 ? 2 : 1;
    const pool = [...IV_KEYS];
    for (let i = 0; i < perfectCount && pool.length > 0; i += 1) {
      const idx = randomInt(rng, 0, pool.length - 1);
      const key = pool.splice(idx, 1)[0];
      boosted[key] = 31;
    }
    return boosted;
  }

  if (eventId === 'agitated') {
    return {
      hp: Math.max(12, baseIvs.hp),
      atk: Math.max(12, baseIvs.atk),
      def: Math.max(12, baseIvs.def),
      spa: Math.max(12, baseIvs.spa),
      spd: Math.max(12, baseIvs.spd),
      spe: Math.max(12, baseIvs.spe),
    };
  }

  return baseIvs;
}

export function generateWildEncounter(
  zone: ExpeditionZone,
  rng: Rng = defaultRng,
  options: {
    discoveredSpeciesIds?: readonly number[];
    legendaryRadarActive?: boolean;
    mateSearchBoost?: MateSearchBoost;
    includeWildDitto?: boolean;
    /** Permite forzar un evento concreto (útil en tests deterministas). */
    forcedRouteEventId?: EncounterRouteEventId | null;
  } = {},
): WildEncounter {
  const pool = getZoneEncounterPool(zone, options.discoveredSpeciesIds, {
    includeWildDitto: options.includeWildDitto,
  });
  const mateBoost = options.mateSearchBoost;
  const boostedTargets = mateBoost
    ? pool.all.filter((sp) => mateBoost.targetSpeciesIds.includes(sp.id))
    : [];

  const hasNonCommon =
    pool.uncommon.length > 0 ||
    pool.rare.length > 0 ||
    pool.special.length > 0 ||
    pool.legendaries.length > 0;

  const routeEvent: EncounterRouteEvent | undefined =
    options.forcedRouteEventId === null
      ? undefined
      : options.forcedRouteEventId !== undefined
        ? {
            id: ROUTE_EVENT_SPECS[options.forcedRouteEventId].id,
            label: ROUTE_EVENT_SPECS[options.forcedRouteEventId].label,
            shortHint: ROUTE_EVENT_SPECS[options.forcedRouteEventId].shortHint,
          }
        : rollEncounterRouteEvent(rng, hasNonCommon && boostedTargets.length === 0);

  let rarity: EncounterRarity;
  let species: Species;

  if (boostedTargets.length > 0 && rng.next() < MATE_SEARCH_SPECIES_CHANCE) {
    species = pickRandom(rng, boostedTargets);
    rarity = resolveSpeciesRarityInPool(pool, species.id);
  } else {
    const picked = pickEncounterRarityAndSpecies(
      zone,
      rng,
      options.discoveredSpeciesIds,
      options.legendaryRadarActive ?? false,
      routeEvent?.id === 'rare_track',
      options.includeWildDitto ?? false,
    );
    rarity = picked.rarity;
    species = picked.species;
  }

  const baseLevel = randomInt(rng, zone.levelRange[0], zone.levelRange[1]);
  const level =
    routeEvent?.id === 'agitated'
      ? Math.min(100, baseLevel + randomInt(rng, 2, 4))
      : baseLevel;

  const eventShinyMult = routeEvent?.id === 'swarm_glint' ? 2 : 1;
  const shinyChance = Math.min(
    0.25,
    BASE_SHINY_CHANCE * zone.shinyRateMultiplier * eventShinyMult,
  );
  const isShiny = rng.next() < shinyChance;

  let forcedGender: PokemonGender | undefined;
  if (
    mateBoost &&
    mateBoost.targetSpeciesIds.includes(species.id) &&
    species.hasGender
  ) {
    const opposite: 'M' | 'F' = mateBoost.targetGender === 'M' ? 'F' : 'M';
    forcedGender =
      rng.next() < MATE_SEARCH_GENDER_CHANCE ? mateBoost.targetGender : opposite;
  }

  const instance = createPokemonInstance(
    {
      speciesId: species.id,
      level,
      gender: forcedGender,
      isShiny,
      location: 'pc',
      habitatId: null,
    },
    rng,
  );
  const finalIvs = applyRouteEventToIvs(instance.ivs, routeEvent?.id, rng);

  const initialCatchStage = routeEvent?.id === 'distracted' ? 1 : 0;
  const initialFleeStage =
    routeEvent?.id === 'distracted'
      ? -1
      : routeEvent?.id === 'agitated'
        ? 1
        : 0;

  let lastMessage: string;
  if (isShiny) {
    lastMessage = `¡Un ${species.name} variocolor (✨) salvaje ha aparecido!`;
  } else if (species.isLegendary) {
    lastMessage = `¡Un ${species.name} Legendario salvaje ha aparecido!`;
  } else if (routeEvent?.id === 'shining_grass') {
    lastMessage = `¡La hierba brilla intensamente! ¡Un ${species.name} con aura dorada ha aparecido!`;
  } else if (routeEvent?.id === 'distracted') {
    lastMessage = `¡${species.name} está distraído! Aprovecha para atraparlo con mayor facilidad.`;
  } else if (routeEvent?.id === 'rare_track') {
    lastMessage = `¡Seguiste un rastro inusual y encontraste un ${species.name} salvaje!`;
  } else if (routeEvent?.id === 'agitated') {
    lastMessage = `¡Un ${species.name} especialmente fuerte y alerta salta a tu paso!`;
  } else if (routeEvent?.id === 'swarm_glint') {
    lastMessage = `¡Una brisa brillante recorre la ruta! ¡Un ${species.name} salvaje aparece!`;
  } else {
    lastMessage = `¡Ha aparecido un ${species.name} salvaje!`;
  }

  return {
    uid: instance.uid,
    speciesId: species.id,
    level: instance.level,
    gender: instance.gender,
    ivs: finalIvs,
    nature: instance.nature,
    ability: instance.ability,
    isShiny: instance.isShiny,
    rarity,
    ...(routeEvent ? { routeEvent } : {}),
    catchStage: initialCatchStage,
    fleeStage: initialFleeStage,
    turns: 0,
    ballsThrown: 0,
    status: 'active',
    lastMessage,
  };
}

const EXPEDITION_BASE_FLEE_BY_RARITY: Readonly<Record<EncounterRarity, number>> = {
  common: 0.07,
  uncommon: 0.1,
  rare: 0.14,
  special: 0.18,
};

/**
 * Probabilidad real de captura en expediciones basada en el `captureRate` oficial
 * de PokéAPI (`3..255`), desacoplada de las tasas de visitantes del Safari.
 */
export function calculateCaptureChance(
  encounter: WildEncounter,
  ballId: PokeballId = 'safari_ball',
): number {
  if (encounter.tutorialGuaranteed) {
    return 1;
  }
  const species = getSpeciesById(encounter.speciesId);
  const rawRate = species?.captureRate ?? (species?.isLegendary ? 3 : 90);
  const clampedRate = Math.max(3, Math.min(255, rawRate));
  const normalized = (clampedRate - 3) / (255 - 3);
  let base = 0.09 + 0.65 * Math.pow(normalized, 0.72);
  if (species?.isLegendary && clampedRate > 15) {
    base *= 0.72;
  }

  const stageFactor =
    encounter.catchStage >= 0
      ? 1 + encounter.catchStage * 0.22
      : 1 / (1 + Math.abs(encounter.catchStage) * 0.22);
  const ballMultiplier = POKEBALL_SPECS[ballId]?.catchMultiplier ?? 1.0;

  return Math.max(0.04, Math.min(0.95, base * stageFactor * ballMultiplier));
}

/**
 * Probabilidad real de huida en expediciones combinando rareza + Velocidad base (`stats.spe`).
 */
export function calculateFleeChance(
  encounter: WildEncounter,
  ballId?: PokeballId,
): number {
  if (encounter.tutorialGuaranteed) {
    return 0;
  }
  const species = getSpeciesById(encounter.speciesId);
  const rarityBase = EXPEDITION_BASE_FLEE_BY_RARITY[encounter.rarity];
  const baseSpeed = species?.stats.spe ?? 55;
  const speedNorm = Math.max(0, Math.min(1, (baseSpeed - 20) / 110));
  const base = rarityBase + speedNorm * 0.2;

  const stageFactor =
    encounter.fleeStage >= 0
      ? 1 + encounter.fleeStage * 0.28
      : 1 / (1 + Math.abs(encounter.fleeStage) * 0.35);
  const ballFleeMod = ballId
    ? (POKEBALL_SPECS[ballId]?.fleeMultiplierOnMiss ?? 1.0)
    : 1.0;

  return Math.max(0.03, Math.min(0.78, base * stageFactor * ballFleeMod));
}

function clampStage(value: number): number {
  return Math.max(MIN_STAGE, Math.min(MAX_STAGE, value));
}

function describeRouteOutcome(
  speciesName: string,
  outcome: NewPokemonRouteOutcome,
): string {
  switch (outcome) {
    case 'habitat':
      return `¡${speciesName} capturado! Enviado directo al hábitat.`;
    case 'pc':
    case 'evaluation':
      return `¡${speciesName} capturado! Enviado al PC.`;
    case 'released':
      return `¡${speciesName} capturado! Liberado automáticamente según tu regla de especie.`;
  }
}

export function getSeenSpeciesSet(
  state: Pick<SaveState, 'discoveredSpeciesIds' | 'seenSpeciesIds'>,
): Set<number> {
  const seen = new Set<number>(state.discoveredSpeciesIds);
  if (state.seenSpeciesIds) {
    for (const id of state.seenSpeciesIds) {
      seen.add(id);
    }
  }
  return seen;
}

export function markSpeciesSeen(state: SaveState, speciesId: number): SaveState {
  if (
    state.discoveredSpeciesIds.includes(speciesId) ||
    state.seenSpeciesIds?.includes(speciesId)
  ) {
    return state;
  }
  const current = state.seenSpeciesIds ?? [];
  return {
    ...state,
    seenSpeciesIds: [...current, speciesId],
  };
}

function createGuaranteedTutorialCaterpieEncounter(
  gender: 'M' | 'F',
  rng: Rng,
): WildEncounter {
  const species = getSpeciesById(TUTORIAL_CATERPIE_SPECIES_ID);
  const instance = createPokemonInstance(
    {
      speciesId: TUTORIAL_CATERPIE_SPECIES_ID,
      level: 3,
      gender,
      isShiny: false,
      location: 'pc',
      habitatId: null,
    },
    rng,
  );
  const genderLabel = gender === 'M' ? '♂' : '♀';
  return {
    uid: instance.uid,
    speciesId: TUTORIAL_CATERPIE_SPECIES_ID,
    level: instance.level,
    gender,
    ivs: instance.ivs,
    nature: instance.nature,
    ability: instance.ability,
    isShiny: false,
    rarity: 'common',
    catchStage: 0,
    fleeStage: 0,
    turns: 0,
    ballsThrown: 0,
    tutorialGuaranteed: true,
    status: 'active',
    lastMessage: `¡Un ${species?.name ?? 'Caterpie'} ${genderLabel} salvaje aparece en el Bosque Verde! Lanza una Safari Ball para atraparlo.`,
  };
}

export function startExpedition(
  state: SaveState,
  zoneId: string,
  rng: Rng = defaultRng,
  options: StartExpeditionOptions = {},
): ExpeditionStartResult {
  const check = canStartExpedition(state, zoneId, options);
  if (!check.ok) {
    return check;
  }

  const { zone, usesFreePass, useLegendaryRadar, peCost } = check;
  const mateSearchBoost = options.mateSearchBoost;
  const guaranteedGender = getNextGuaranteedTutorialCaterpieGender(state, zone.id);
  const firstEncounter = guaranteedGender
    ? createGuaranteedTutorialCaterpieEncounter(guaranteedGender, rng)
    : generateWildEncounter(zone, rng, {
        discoveredSpeciesIds: state.discoveredSpeciesIds,
        legendaryRadarActive: useLegendaryRadar,
        mateSearchBoost,
        includeWildDitto: areWildDittosUnlocked(state),
      });
  const species = getSpeciesById(firstEncounter.speciesId);

  const nextState: SaveState = markSpeciesSeen(
    {
      ...state,
      money: usesFreePass ? state.money : state.money - zone.entryCost,
      specialPoints: state.specialPoints - peCost,
      starterExpeditionPasses: usesFreePass
        ? getStarterExpeditionPasses(state) - 1
        : state.starterExpeditionPasses,
    },
    firstEncounter.speciesId,
  );

  const radarNote = useLegendaryRadar ? ' · ✨ Radar Legendario activo' : '';
  const mateTargetName = mateSearchBoost
    ? (getSpeciesById(
        mateSearchBoost.groupSpeciesId ?? mateSearchBoost.targetSpeciesIds[0],
      )?.name ?? 'pareja')
    : '';
  const mateNote = mateSearchBoost
    ? ` · 💞 Cebo de Pareja (${mateTargetName} ${mateSearchBoost.targetGender === 'M' ? '♂' : '♀'})`
    : '';
  const session: ExpeditionSession = {
    id: generateUid(rng, 'exp'),
    zoneId: zone.id,
    ballsRemaining: zone.safariBalls,
    totalBalls: zone.safariBalls,
    encountersRemaining: Math.max(0, zone.encountersPerRun - 1),
    totalEncounters: zone.encountersPerRun,
    legendaryRadarActive: useLegendaryRadar,
    mateSearchBoost,
    currentEncounter: firstEncounter,
    caughtCount: 0,
    fledCount: 0,
    encounterHistory: [],
    log: [
      `Expedición iniciada en ${zone.name} (${zone.safariBalls} Safari Balls${radarNote}${mateNote}).`,
      species
        ? `Encuentro 1/${zone.encountersPerRun}: ${species.name} Nv. ${firstEncounter.level}.`
        : firstEncounter.lastMessage,
    ],
    finished: false,
  };

  return { ok: true, state: nextState, session };
}

export function advanceExpeditionEncounter(
  session: ExpeditionSession,
  rng: Rng = defaultRng,
  state?: SaveState,
): ExpeditionSession {
  if (session.finished) {
    return session;
  }

  const outOfBalls = session.ballsRemaining <= 0;

  if (outOfBalls || session.encountersRemaining <= 0) {
    return {
      ...session,
      currentEncounter: null,
      finished: true,
      log: [
        outOfBalls
          ? 'Te quedaste sin Safari Balls disponibles. Fin de la expedición.'
          : 'Has recorrido toda la ruta. Fin de la expedición.',
        ...session.log,
      ].slice(0, 12),
    };
  }

  const zone = getExpeditionZoneById(session.zoneId);
  if (!zone) {
    return { ...session, currentEncounter: null, finished: true };
  }

  const guaranteedGender = getNextGuaranteedTutorialCaterpieGender(state, zone.id);
  const nextEncounter = guaranteedGender
    ? createGuaranteedTutorialCaterpieEncounter(guaranteedGender, rng)
    : generateWildEncounter(zone, rng, {
        discoveredSpeciesIds: state?.discoveredSpeciesIds,
        legendaryRadarActive: session.legendaryRadarActive,
        mateSearchBoost: session.mateSearchBoost,
        includeWildDitto: state ? areWildDittosUnlocked(state) : false,
      });
  const species = getSpeciesById(nextEncounter.speciesId);
  const encounterNumber = session.totalEncounters - session.encountersRemaining + 1;

  return {
    ...session,
    encountersRemaining: session.encountersRemaining - 1,
    currentEncounter: nextEncounter,
    log: [
      species
        ? `Encuentro ${encounterNumber}/${session.totalEncounters}: ${species.name} Nv. ${nextEncounter.level}.`
        : nextEncounter.lastMessage,
      ...session.log,
    ].slice(0, 12),
  };
}

export function performSafariAction(
  state: SaveState,
  session: ExpeditionSession,
  action: SafariAction,
  options: { ballId?: PokeballId; rng?: Rng } = {},
): SafariActionResult {
  const rng = options.rng ?? defaultRng;
  const ballId: PokeballId = options.ballId ?? 'safari_ball';

  if (session.finished || !session.currentEncounter) {
    return { ok: false, error: 'La expedición ya ha finalizado.' };
  }

  const encounter = session.currentEncounter;
  if (encounter.status !== 'active') {
    return {
      ok: false,
      error: 'Este encuentro ya ha terminado. Avanza al siguiente encuentro.',
    };
  }

  const species = getSpeciesById(encounter.speciesId);
  const speciesName = species?.name ?? `#${encounter.speciesId}`;

  const hasAnyBallsNow = session.ballsRemaining > 0;
  const currentHistory = session.encounterHistory ?? [];
  const prevBallsThrown = encounter.ballsThrown ?? 0;

  const makeSummary = (
    outcome: 'caught' | 'fled' | 'escaped',
    ballsThrown: number,
    caughtOutcome?: NewPokemonRouteOutcome,
  ): ExpeditionEncounterSummary => ({
    uid: encounter.uid,
    speciesId: encounter.speciesId,
    speciesName,
    slug: species?.slug ?? '',
    level: encounter.level,
    gender: encounter.gender,
    isShiny: encounter.isShiny,
    isLegendary: Boolean(species?.isLegendary),
    rarity: encounter.rarity,
    wasNewDex:
      outcome === 'caught' && !state.discoveredSpeciesIds.includes(encounter.speciesId),
    outcome,
    ...(caughtOutcome ? { caughtOutcome } : {}),
    ballsThrown,
  });

  if (action === 'flee') {
    const msg = `Te alejaste con cuidado de ${speciesName}.`;
    const finished = session.encountersRemaining <= 0 || !hasAnyBallsNow;
    return {
      ok: true,
      state,
      session: {
        ...session,
        currentEncounter: {
          ...encounter,
          status: 'escaped',
          lastMessage: msg,
        },
        encounterHistory: [
          ...currentHistory,
          makeSummary('escaped', prevBallsThrown),
        ],
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  if (action === 'throw_bait') {
    const updated: WildEncounter = {
      ...encounter,
      catchStage: clampStage(encounter.catchStage - 1),
      fleeStage: clampStage(encounter.fleeStage - 1),
      turns: encounter.turns + 1,
    };
    const fleeChance = calculateFleeChance(updated);
    const didFlee = rng.next() < fleeChance;
    const msg = didFlee
      ? `Lanzaste cebo, pero ${speciesName} se asustó y huyó.`
      : `${speciesName} come el cebo con calma (menor huida, captura algo más difícil).`;

    const finished =
      didFlee && (session.encountersRemaining <= 0 || !hasAnyBallsNow);

    return {
      ok: true,
      state,
      session: {
        ...session,
        fledCount: didFlee ? session.fledCount + 1 : session.fledCount,
        currentEncounter: {
          ...updated,
          status: didFlee ? 'fled' : 'active',
          lastMessage: msg,
        },
        encounterHistory: didFlee
          ? [...currentHistory, makeSummary('fled', prevBallsThrown)]
          : currentHistory,
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  if (action === 'throw_mud') {
    const updated: WildEncounter = {
      ...encounter,
      catchStage: clampStage(encounter.catchStage + 1),
      fleeStage: clampStage(encounter.fleeStage + 1),
      turns: encounter.turns + 1,
    };
    const fleeChance = calculateFleeChance(updated);
    const didFlee = rng.next() < fleeChance;
    const msg = didFlee
      ? `¡${speciesName} se enfadó por el lodo y salió huyendo!`
      : `¡${speciesName} está enfadado! Es más fácil capturarlo, pero podría huir.`;

    const finished =
      didFlee && (session.encountersRemaining <= 0 || !hasAnyBallsNow);

    return {
      ok: true,
      state,
      session: {
        ...session,
        fledCount: didFlee ? session.fledCount + 1 : session.fledCount,
        currentEncounter: {
          ...updated,
          status: didFlee ? 'fled' : 'active',
          lastMessage: msg,
        },
        encounterHistory: didFlee
          ? [...currentHistory, makeSummary('fled', prevBallsThrown)]
          : currentHistory,
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  // action === 'throw_ball'
  const ballName = POKEBALL_SPECS[ballId]?.name ?? 'Safari Ball';
  if (session.ballsRemaining <= 0) {
    return { ok: false, error: 'No te quedan Safari Balls en esta expedición.' };
  }
  const ballsAfter = session.ballsRemaining - 1;
  const ballsThrownNext = prevBallsThrown + 1;
  const hasBallsRemainingAfter = ballsAfter > 0;
  const catchChance = calculateCaptureChance(encounter, ballId);

  if (rng.next() < catchChance) {
    const capturedPokemon = {
      uid: encounter.uid,
      speciesId: encounter.speciesId,
      level: encounter.level,
      xpProgress: 0,
      gender: encounter.gender,
      ivs: encounter.ivs,
      nature: encounter.nature,
      ability: encounter.ability,
      isShiny: encounter.isShiny,
      location: 'pc' as const,
      habitatId: null,
      capturedZoneId: session.zoneId,
    };

    const routed = addPokemonAndRoute(state, capturedPokemon);
    const msg = describeRouteOutcome(speciesName, routed.outcome);
    const finished = !hasBallsRemainingAfter || session.encountersRemaining <= 0;

    return {
      ok: true,
      state: routed.state,
      caughtOutcome: routed.outcome,
      caughtSpeciesName: speciesName,
      session: {
        ...session,
        ballsRemaining: ballsAfter,
        caughtCount: session.caughtCount + 1,
        currentEncounter: {
          ...encounter,
          turns: encounter.turns + 1,
          ballsThrown: ballsThrownNext,
          status: 'caught',
          lastMessage: msg,
        },
        encounterHistory: [
          ...currentHistory,
          makeSummary('caught', ballsThrownNext, routed.outcome),
        ],
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  // Falló la captura
  if (!hasBallsRemainingAfter) {
    const msg = `${speciesName} escapó de la ${ballName} y te quedaste sin Safari Balls.`;
    return {
      ok: true,
      state,
      session: {
        ...session,
        ballsRemaining: ballsAfter,
        currentEncounter: {
          ...encounter,
          turns: encounter.turns + 1,
          ballsThrown: ballsThrownNext,
          status: 'fled',
          lastMessage: msg,
        },
        encounterHistory: [
          ...currentHistory,
          makeSummary('fled', ballsThrownNext),
        ],
        log: [msg, ...session.log].slice(0, 12),
        finished: true,
      },
    };
  }

  const fleeChance = calculateFleeChance(encounter, ballId);
  const didFlee = rng.next() < fleeChance;
  const msg = didFlee
    ? `${speciesName} rompió la ${ballName} y huyó entre la maleza.`
    : `¡Casi! ${speciesName} escapó de la ${ballName}, pero sigue aquí.`;

  const finished = didFlee && session.encountersRemaining <= 0;

  return {
    ok: true,
    state,
    session: {
      ...session,
      ballsRemaining: ballsAfter,
      fledCount: didFlee ? session.fledCount + 1 : session.fledCount,
      currentEncounter: {
        ...encounter,
        turns: encounter.turns + 1,
        ballsThrown: ballsThrownNext,
        status: didFlee ? 'fled' : 'active',
        lastMessage: msg,
      },
      encounterHistory: didFlee
        ? [...currentHistory, makeSummary('fled', ballsThrownNext)]
        : currentHistory,
      log: [msg, ...session.log].slice(0, 12),
      finished,
    },
  };
}
