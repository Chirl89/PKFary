import {
  getExpeditionZoneById,
  type ExpeditionZone,
} from '../data/expeditions';
import { getSpeciesById, SPECIES_LIST } from '../data/speciesCatalog';
import type {
  GrowthTier,
  Ivs,
  NatureId,
  PokemonGender,
  SaveState,
  Species,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  STARTER_EXPEDITION_INITIAL_PASSES,
  STARTER_EXPEDITION_MAX_PASSES,
  STARTER_EXPEDITION_PASS_RECHARGE_SECONDS,
  STARTER_EXPEDITION_ZONE_ID,
} from './constants';
import {
  consumeInventoryItem,
  getInventoryCount,
  getTotalSpecialBallsCount,
} from './gardenEngine';
import {
  addPokemonAndRoute,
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

/**
 * Contrato extensible de Pokéballs para expediciones.
 * En el Paso 4 se usa `safari_ball`; en el Paso 5 se conectarán las bolas crafteables.
 */
export type PokeballId =
  | 'safari_ball'
  | 'ultra_safari_ball'
  | 'calm_ball'
  | 'heavy_ball';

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
  ultra_safari_ball: {
    id: 'ultra_safari_ball',
    name: 'Ultra Safari Ball',
    catchMultiplier: 1.45,
    fleeMultiplierOnMiss: 0.9,
  },
  calm_ball: {
    id: 'calm_ball',
    name: 'Cebo Ball',
    catchMultiplier: 1.15,
    fleeMultiplierOnMiss: 0.65,
  },
  heavy_ball: {
    id: 'heavy_ball',
    name: 'Peso Ball',
    catchMultiplier: 1.35,
    fleeMultiplierOnMiss: 1.0,
  },
};

export type EncounterRarity = 'common' | 'uncommon' | 'rare' | 'special';
export type SafariAction = 'throw_ball' | 'throw_bait' | 'throw_mud' | 'flee';

export interface ZoneEncounterPool {
  common: Species[];
  uncommon: Species[];
  rare: Species[];
  special: Species[];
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
  /** Modificador acumulado de captura (-3..+4). Lodo sube, Cebo baja. */
  catchStage: number;
  /** Modificador acumulado de huida (-3..+4). Cebo baja, Lodo sube. */
  fleeStage: number;
  turns: number;
  status: 'active' | 'caught' | 'fled' | 'escaped';
  lastMessage: string;
}

export interface ExpeditionSession {
  id: string;
  zoneId: string;
  ballsRemaining: number;
  totalBalls: number;
  encountersRemaining: number;
  totalEncounters: number;
  currentEncounter: WildEncounter | null;
  caughtCount: number;
  fledCount: number;
  log: string[];
  finished: boolean;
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

const BASE_CATCH_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.56,
  normal: 0.44,
  slow: 0.34,
  special: 0.24,
  legendary: 0.14,
};

const BASE_FLEE_BY_RARITY: Readonly<Record<EncounterRarity, number>> = {
  common: 0.14,
  uncommon: 0.18,
  rare: 0.23,
  special: 0.28,
};

const poolCache = new Map<string, ZoneEncounterPool>();

export function getZoneEncounterPool(zone: ExpeditionZone): ZoneEncounterPool {
  const cached = poolCache.get(zone.id);
  if (cached) return cached;

  const common: Species[] = [];
  const uncommon: Species[] = [];
  const rare: Species[] = [];
  const special: Species[] = [];

  for (const species of SPECIES_LIST) {
    if (zone.legendaryOnly) {
      if (species.isLegendary) {
        special.push(species);
      }
      continue;
    }

    if (species.isDitto) {
      if (zone.allowDitto) {
        special.push(species);
      }
      continue;
    }

    if (species.isLegendary) {
      if (zone.allowLegendaries) {
        const matchesType = species.types.some((t) => zone.types.includes(t));
        if (matchesType) {
          special.push(species);
        }
      }
      continue;
    }

    // Solo etapas base para preservar el bucle de cría y evolución
    if (species.id !== species.baseStageId) {
      continue;
    }

    if (species.isRegionalForm && !zone.includeRegionalForms) {
      continue;
    }

    const matchesType = species.types.some((t) => zone.types.includes(t));
    if (!matchesType) {
      continue;
    }

    if (species.isRegionalForm) {
      special.push(species);
    } else if (species.growthTier === 'special' || species.stats.total >= 420) {
      rare.push(species);
    } else if (species.growthTier === 'slow' || species.stats.total >= 330) {
      uncommon.push(species);
    } else {
      common.push(species);
    }
  }

  const all = [...common, ...uncommon, ...rare, ...special];
  const pool: ZoneEncounterPool = { common, uncommon, rare, special, all };
  poolCache.set(zone.id, pool);
  return pool;
}

export function getMissingHmsForZone(
  state: SaveState,
  zone: ExpeditionZone,
): string[] {
  return zone.requiredHms.filter((hm) => !state.unlockedHms.includes(hm));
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
):
  | { ok: true; zone: ExpeditionZone; usesFreePass: boolean }
  | { ok: false; error: string } {
  const zone = getExpeditionZoneById(zoneId);
  if (!zone) {
    return { ok: false, error: `Ruta de expedición desconocida: ${zoneId}.` };
  }

  const missingHms = getMissingHmsForZone(state, zone);
  if (missingHms.length > 0) {
    return {
      ok: false,
      error: `Necesitas desbloquear ${missingHms.join(' y ')} para acceder a ${zone.name}.`,
    };
  }

  const usesFreePass =
    zone.id === STARTER_EXPEDITION_ZONE_ID &&
    getStarterExpeditionPasses(state) > 0;

  if (!usesFreePass && state.money < zone.entryCost) {
    return {
      ok: false,
      error:
        zone.id === STARTER_EXPEDITION_ZONE_ID
          ? `Sin pases gratis y saldo insuficiente (cuesta ${zone.entryCost} ₽).`
          : `Saldo insuficiente para explorar ${zone.name} (cuesta ${zone.entryCost} ₽).`,
    };
  }

  if (state.specialPoints < zone.specialPointsCost) {
    return {
      ok: false,
      error: `Necesitas ${zone.specialPointsCost} PE para entrar en ${zone.name}.`,
    };
  }

  const pool = getZoneEncounterPool(zone);
  if (pool.all.length === 0) {
    return {
      ok: false,
      error: `No hay especies disponibles en ${zone.name}.`,
    };
  }

  return { ok: true, zone, usesFreePass };
}

function pickEncounterRarityAndSpecies(
  zone: ExpeditionZone,
  rng: Rng,
): { rarity: EncounterRarity; species: Species } {
  const pool = getZoneEncounterPool(zone);
  const rawBuckets: { rarity: EncounterRarity; weight: number; list: Species[] }[] = [
    { rarity: 'common', weight: zone.rarityWeights.common, list: pool.common },
    { rarity: 'uncommon', weight: zone.rarityWeights.uncommon, list: pool.uncommon },
    { rarity: 'rare', weight: zone.rarityWeights.rare, list: pool.rare },
    { rarity: 'special', weight: zone.rarityWeights.special, list: pool.special },
  ];
  const buckets = rawBuckets.filter(
    (entry) => entry.weight > 0 && entry.list.length > 0,
  );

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

export function generateWildEncounter(
  zone: ExpeditionZone,
  rng: Rng = defaultRng,
): WildEncounter {
  const { rarity, species } = pickEncounterRarityAndSpecies(zone, rng);
  const level = randomInt(rng, zone.levelRange[0], zone.levelRange[1]);
  const shinyChance = Math.min(0.25, BASE_SHINY_CHANCE * zone.shinyRateMultiplier);
  const isShiny = rng.next() < shinyChance;

  const instance = createPokemonInstance(
    {
      speciesId: species.id,
      level,
      isShiny,
      location: 'evaluation',
      habitatId: null,
    },
    rng,
  );

  const prefix = isShiny ? '¡Un ' : '¡Ha aparecido un ';
  const shinyTag = isShiny ? ' variocolor (★) salvaje ha aparecido!' : ' salvaje!';

  return {
    uid: instance.uid,
    speciesId: species.id,
    level: instance.level,
    gender: instance.gender,
    ivs: instance.ivs,
    nature: instance.nature,
    ability: instance.ability,
    isShiny: instance.isShiny,
    rarity,
    catchStage: 0,
    fleeStage: 0,
    turns: 0,
    status: 'active',
    lastMessage: `${prefix}${species.name}${shinyTag}`,
  };
}

export function calculateCaptureChance(
  encounter: WildEncounter,
  ballId: PokeballId = 'safari_ball',
): number {
  const species = getSpeciesById(encounter.speciesId);
  const base = species ? BASE_CATCH_BY_TIER[species.growthTier] : 0.35;
  const stageFactor =
    encounter.catchStage >= 0
      ? 1 + encounter.catchStage * 0.22
      : 1 / (1 + Math.abs(encounter.catchStage) * 0.22);
  const ballMultiplier = POKEBALL_SPECS[ballId]?.catchMultiplier ?? 1.0;

  return Math.max(0.04, Math.min(0.95, base * stageFactor * ballMultiplier));
}

export function calculateFleeChance(
  encounter: WildEncounter,
  ballId?: PokeballId,
): number {
  const base = BASE_FLEE_BY_RARITY[encounter.rarity];
  const stageFactor =
    encounter.fleeStage >= 0
      ? 1 + encounter.fleeStage * 0.28
      : 1 / (1 + Math.abs(encounter.fleeStage) * 0.35);
  const ballFleeMod = ballId ? (POKEBALL_SPECS[ballId]?.fleeMultiplierOnMiss ?? 1.0) : 1.0;

  return Math.max(0.03, Math.min(0.75, base * stageFactor * ballFleeMod));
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
    case 'evaluation':
      return `¡${speciesName} capturado! Enviado a Evaluación en el PC Hub.`;
    case 'released':
      return `¡${speciesName} capturado! Liberado automáticamente según tu regla de especie.`;
  }
}

export function startExpedition(
  state: SaveState,
  zoneId: string,
  rng: Rng = defaultRng,
): ExpeditionStartResult {
  const check = canStartExpedition(state, zoneId);
  if (!check.ok) {
    return check;
  }

  const { zone, usesFreePass } = check;
  const firstEncounter = generateWildEncounter(zone, rng);
  const species = getSpeciesById(firstEncounter.speciesId);

  const nextState: SaveState = {
    ...state,
    money: usesFreePass ? state.money : state.money - zone.entryCost,
    specialPoints: state.specialPoints - zone.specialPointsCost,
    starterExpeditionPasses: usesFreePass
      ? getStarterExpeditionPasses(state) - 1
      : state.starterExpeditionPasses,
  };

  const session: ExpeditionSession = {
    id: generateUid(rng, 'exp'),
    zoneId: zone.id,
    ballsRemaining: zone.safariBalls,
    totalBalls: zone.safariBalls,
    encountersRemaining: Math.max(0, zone.encountersPerRun - 1),
    totalEncounters: zone.encountersPerRun,
    currentEncounter: firstEncounter,
    caughtCount: 0,
    fledCount: 0,
    log: [
      `Expedición iniciada en ${zone.name} (${zone.safariBalls} Safari Balls).`,
      species ? `Encuentro 1/${zone.encountersPerRun}: ${species.name} Nv. ${firstEncounter.level}.` : firstEncounter.lastMessage,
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

  const hasSpecialBalls = state ? getTotalSpecialBallsCount(state) > 0 : false;
  const outOfBalls = session.ballsRemaining <= 0 && !hasSpecialBalls;

  if (outOfBalls || session.encountersRemaining <= 0) {
    return {
      ...session,
      currentEncounter: null,
      finished: true,
      log: [
        outOfBalls
          ? 'Te quedaste sin Pokéballs disponibles. Fin de la expedición.'
          : 'Has recorrido toda la ruta. Fin de la expedición.',
        ...session.log,
      ].slice(0, 12),
    };
  }

  const zone = getExpeditionZoneById(session.zoneId);
  if (!zone) {
    return { ...session, currentEncounter: null, finished: true };
  }

  const nextEncounter = generateWildEncounter(zone, rng);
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
  const ballId = options.ballId ?? 'safari_ball';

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

  const hasAnyBallsNow =
    session.ballsRemaining > 0 || getTotalSpecialBallsCount(state) > 0;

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
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  // action === 'throw_ball'
  const ballName = POKEBALL_SPECS[ballId]?.name ?? 'Safari Ball';
  let ballsAfter = session.ballsRemaining;
  let stateAfterBall = state;

  if (ballId === 'safari_ball') {
    if (session.ballsRemaining <= 0) {
      return { ok: false, error: 'No te quedan Safari Balls en esta expedición.' };
    }
    ballsAfter = session.ballsRemaining - 1;
  } else {
    const stock = getInventoryCount(state, ballId);
    if (stock <= 0) {
      return {
        ok: false,
        error: `No te quedan unidades de ${ballName} en tu mochila.`,
      };
    }
    const consumed = consumeInventoryItem(state, ballId, 1);
    if (!consumed.ok) {
      return consumed;
    }
    stateAfterBall = consumed.state;
  }

  const hasBallsRemainingAfter =
    ballsAfter > 0 || getTotalSpecialBallsCount(stateAfterBall) > 0;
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
      location: 'evaluation' as const,
      habitatId: null,
    };

    const routed = addPokemonAndRoute(stateAfterBall, capturedPokemon);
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
          status: 'caught',
          lastMessage: msg,
        },
        log: [msg, ...session.log].slice(0, 12),
        finished,
      },
    };
  }

  // Falló la captura
  if (!hasBallsRemainingAfter) {
    const msg = `${speciesName} escapó de la ${ballName} y te quedaste sin Pokéballs.`;
    return {
      ok: true,
      state: stateAfterBall,
      session: {
        ...session,
        ballsRemaining: ballsAfter,
        currentEncounter: {
          ...encounter,
          turns: encounter.turns + 1,
          status: 'fled',
          lastMessage: msg,
        },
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
    state: stateAfterBall,
    session: {
      ...session,
      ballsRemaining: ballsAfter,
      fledCount: didFlee ? session.fledCount + 1 : session.fledCount,
      currentEncounter: {
        ...encounter,
        turns: encounter.turns + 1,
        status: didFlee ? 'fled' : 'active',
        lastMessage: msg,
      },
      log: [msg, ...session.log].slice(0, 12),
      finished,
    },
  };
}
