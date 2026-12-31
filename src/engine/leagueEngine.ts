import { buildCompetitiveEvsForSpecies } from '../data/battleCatalog';
import { getRegionLeague, ROUTE_TRAINER_ARCHETYPES } from '../data/league';
import {
  getRegionById,
  getRegionDexProgress,
  getRegionSpecies,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import {
  BATTLE_FLAT_LEVEL,
  type ActiveLeagueGauntlet,
  type ActiveLeagueGauntletKind,
  type EliteTrainerConfig,
  type GymChallengeConfig,
  type LeaguePokemonSpec,
  type LeagueProgressState,
  type PokemonInstance,
  type PokemonType,
  type RegionLeagueProgress,
  type RouteCheckpointConfig,
  type SaveState,
} from '../types';
import { computeLeagueAiDifficulty } from './battleAi';
import type { BattleOutcome, CreateBattleOptions } from './battleEngine';
import {
  DITTO_SPECIES_ID,
  SECOND_DITTO_REQUIRED_LEAGUES,
  STARTER_INITIAL_LEVEL,
  type ActionResult,
} from './constants';
import { createPokemonInstance, rollReasonableStarterIvs } from './pokemonFactory';
import { createSeededRng, defaultRng, type Rng } from './rng';
import { calculatePokemonBattleStats, getBattleTeamPokemon, getBattleTeamUids, ZERO_EVS } from './teamEngine';
import { getWeakStarterSpeciesId } from './tutorialEngine';

/** Cada 6 min (360 s) se recupera un 10 % de PS máx. (10 pasos = 60 min para un KO). */
export const BATTLE_RECOVERY_STEP_SECONDS = 360;
export const BATTLE_RECOVERY_STEP_FRACTION = 0.1;

export interface LeagueBattleStep {
  id: string;
  trainerName: string;
  trainerTitle: string;
  team: LeaguePokemonSpec[];
  rewardMoney: number;
  rewardPe: number;
  isBoss?: boolean;
}

export type RegionChallengeKind =
  | 'intro'
  | 'route'
  | 'gym'
  | 'elite'
  | 'rematch'
  | 'completed_awaiting_dex';

export interface RegionCurrentChallenge {
  kind: RegionChallengeKind;
  regionId: RegionId;
  targetId: string;
  title: string;
  subtitle: string;
  specialtyType: PokemonType | 'Variado';
  battles: LeagueBattleStep[];
  /** Índice del combate actual dentro de `battles` (`0..battles.length - 1`). */
  currentStepIndex: number;
  /** `true` si hay un gauntlet persistente en curso en este reto. */
  isGauntletActive: boolean;
  /** Solo relevante en `completed_awaiting_dex`: progreso de Pokédex regional para Revanchas. */
  dexDiscovered?: number;
  dexTotal?: number;
}

export interface StartLeagueBattleResult {
  ok: boolean;
  state: SaveState;
  message: string;
  battleOptions?: CreateBattleOptions;
  challenge?: RegionCurrentChallenge;
  step?: LeagueBattleStep;
}

export interface CompleteLeagueBattleResult {
  ok: boolean;
  state: SaveState;
  message: string;
  won: boolean;
  rewardMoney: number;
  rewardPe: number;
  unlockedNextRegionId: RegionId | null;
  grantedSecondDitto?: boolean;
  gauntletCompleted: boolean;
  hasMoreStepsInGauntlet: boolean;
}

export function createEmptyRegionLeagueProgress(): RegionLeagueProgress {
  return {
    introClearedCount: 0,
    badgesEarned: 0,
    routeBattlesCleared: 0,
    championCleared: false,
    rematchClears: 0,
  };
}

export function createEmptyLeagueProgressState(): LeagueProgressState {
  return {
    byRegion: {},
    activeGauntlet: null,
  };
}

export function getRegionLeagueProgress(
  state: SaveState,
  regionId: RegionId,
): RegionLeagueProgress {
  return state.leagueProgress?.byRegion?.[regionId] ?? createEmptyRegionLeagueProgress();
}

/**
 * Devuelve cuántas medallas de Gimnasio totales ha ganado el jugador en todas las regiones (`0..72`).
 */
export function getTotalEarnedBadgesCount(state: SaveState): number {
  const byRegion = state.leagueProgress?.byRegion;
  if (!byRegion) return 0;
  let total = 0;
  for (const region of REGIONS) {
    total += byRegion[region.id]?.badgesEarned ?? 0;
  }
  return total;
}

/**
 * Devuelve cuántas Ligas Regionales (Alto Mando + Campeón) han sido completadas (`0..9`).
 */
export function getCompletedLeaguesCount(state: SaveState): number {
  const byRegion = state.leagueProgress?.byRegion;
  if (!byRegion) return 0;
  let count = 0;
  for (const region of REGIONS) {
    if (byRegion[region.id]?.championCleared) {
      count += 1;
    }
  }
  return count;
}

/**
 * Entrega el 2.º Ditto de recompensa en el PC al completar al menos 4 Ligas Regionales.
 * Idempotente gracias a `state.secondDittoRewardClaimed` (seguro para partidas existentes).
 */
export function grantSecondDittoIfEligible(
  state: SaveState,
  rng: Rng = defaultRng,
): { state: SaveState; grantedDitto: PokemonInstance | null } {
  if (state.secondDittoRewardClaimed) {
    return { state, grantedDitto: null };
  }
  if (getCompletedLeaguesCount(state) < SECOND_DITTO_REQUIRED_LEAGUES) {
    return { state, grantedDitto: null };
  }

  const ditto = createPokemonInstance(
    {
      speciesId: DITTO_SPECIES_ID,
      level: STARTER_INITIAL_LEVEL,
      location: 'pc',
      ivs: rollReasonableStarterIvs(rng),
      isShiny: false,
    },
    rng,
  );

  const discovered = state.discoveredSpeciesIds.includes(DITTO_SPECIES_ID)
    ? state.discoveredSpeciesIds
    : [...state.discoveredSpeciesIds, DITTO_SPECIES_ID];
  const seen = state.seenSpeciesIds?.includes(DITTO_SPECIES_ID)
    ? state.seenSpeciesIds
    : [...(state.seenSpeciesIds ?? state.discoveredSpeciesIds), DITTO_SPECIES_ID];

  return {
    grantedDitto: ditto,
    state: {
      ...state,
      secondDittoRewardClaimed: true,
      discoveredSpeciesIds: discovered,
      seenSpeciesIds: seen,
      pokemon: [...state.pokemon, ditto],
    },
  };
}

/**
 * Migración única e idempotente para partidas anteriores al Paso 82:
 * conserva en `legacyUnlockedRegions` las regiones ya abiertas por Pokédex 100 %
 * para no bloquear acceso previo, mientras cualquier región futura requiere superar el Alto Mando.
 */
export function ensureLeagueProgressMigrated(state: SaveState): SaveState {
  if (state.leagueProgress !== undefined) {
    return grantSecondDittoIfEligible(state).state;
  }

  const legacyUnlocked: RegionId[] = [];
  for (const region of REGIONS) {
    if (region.id === 'kanto') continue;
    if (isRegionUnlocked(region.id, state.discoveredSpeciesIds)) {
      legacyUnlocked.push(region.id);
    }
  }

  return {
    ...state,
    leagueProgress: {
      byRegion: {},
      activeGauntlet: null,
      ...(legacyUnlocked.length > 0 ? { legacyUnlockedRegions: legacyUnlocked } : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// Recuperación pasiva por vida perdida (10 % = 6 min, KO = 60 min bloqueado)
// ---------------------------------------------------------------------------

export function getPokemonBattleMaxHp(mon: PokemonInstance): number {
  return calculatePokemonBattleStats(mon, BATTLE_FLAT_LEVEL)?.hp ?? 100;
}

export function getPokemonBattleCurrentHp(mon: PokemonInstance): number {
  const maxHp = getPokemonBattleMaxHp(mon);
  if (typeof mon.battleCurrentHp !== 'number' || !Number.isFinite(mon.battleCurrentHp)) {
    return maxHp;
  }
  return Math.max(0, Math.min(maxHp, Math.floor(mon.battleCurrentHp)));
}

export function isPokemonBattleKo(mon: PokemonInstance): boolean {
  if (mon.battleIsKo) return true;
  if (typeof mon.battleCurrentHp === 'number' && mon.battleCurrentHp <= 0) return true;
  return false;
}

export function isPokemonBattleInjured(mon: PokemonInstance): boolean {
  return isPokemonBattleKo(mon) || getPokemonBattleCurrentHp(mon) < getPokemonBattleMaxHp(mon);
}

export function canPokemonEnterBattle(mon: PokemonInstance): boolean {
  return !isPokemonBattleKo(mon) && getPokemonBattleCurrentHp(mon) > 0;
}

export function getPokemonBattleRecoverySecondsRemaining(mon: PokemonInstance): number {
  if (!isPokemonBattleInjured(mon)) return 0;
  const maxHp = getPokemonBattleMaxHp(mon);
  const currentHp = getPokemonBattleCurrentHp(mon);
  const healPerStep = Math.max(1, Math.ceil(maxHp * BATTLE_RECOVERY_STEP_FRACTION));
  const missingHp = Math.max(0, maxHp - currentHp);
  const stepsNeeded = Math.max(1, Math.ceil(missingHp / healPerStep));
  const progress = Math.max(0, Math.min(BATTLE_RECOVERY_STEP_SECONDS, mon.battleRecoveryProgress ?? 0));
  return Math.max(0, Math.ceil(stepsNeeded * BATTLE_RECOVERY_STEP_SECONDS - progress));
}

export function healPokemonFullForBattle(mon: PokemonInstance): PokemonInstance {
  if (
    mon.battleCurrentHp === undefined &&
    mon.battleRecoveryProgress === undefined &&
    !mon.battleIsKo
  ) {
    return mon;
  }
  const next: PokemonInstance = { ...mon };
  delete next.battleCurrentHp;
  delete next.battleRecoveryProgress;
  delete next.battleIsKo;
  return next;
}

export function knockOutPokemonForBattle(mon: PokemonInstance): PokemonInstance {
  return {
    ...mon,
    battleCurrentHp: 0,
    battleRecoveryProgress: 0,
    battleIsKo: true,
  };
}

/**
 * Aplica la recuperación pasiva de PS (`10 %` cada `6 min`, `KO` bloqueado hasta `100 %` = `60 min`).
 * Durante un Gimnasio activo (`activeGauntlet.kind === 'gym'`), los Pokémon del equipo en reto
 * tienen la recuperación pausada para respetar `allowHealBetweenBattles: false`.
 */
export function processBattleRecoveryTick(state: SaveState, dtSeconds: number): SaveState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;

  const active = state.leagueProgress?.activeGauntlet ?? null;
  const pausedUids =
    active && active.kind === 'gym' ? new Set(active.lockedTeamUids) : null;

  let changed = false;
  const nextPokemon = state.pokemon.map((mon) => {
    if (!isPokemonBattleInjured(mon)) return mon;
    if (pausedUids?.has(mon.uid)) return mon;

    const maxHp = getPokemonBattleMaxHp(mon);
    const currentHp = getPokemonBattleCurrentHp(mon);
    const healPerStep = Math.max(1, Math.ceil(maxHp * BATTLE_RECOVERY_STEP_FRACTION));
    const totalProgress = (mon.battleRecoveryProgress ?? 0) + dtSeconds;
    const steps = Math.floor(totalProgress / BATTLE_RECOVERY_STEP_SECONDS);
    const remProgress = totalProgress - steps * BATTLE_RECOVERY_STEP_SECONDS;

    changed = true;
    if (steps <= 0) {
      return {
        ...mon,
        battleCurrentHp: currentHp,
        battleRecoveryProgress: remProgress,
      };
    }

    const nextHp = Math.min(maxHp, currentHp + steps * healPerStep);
    if (nextHp >= maxHp) {
      return healPokemonFullForBattle(mon);
    }

    return {
      ...mon,
      battleCurrentHp: nextHp,
      battleRecoveryProgress: remProgress,
      // Si estaba KO sigue marcado `battleIsKo: true` hasta llegar al 100 % (60 min)
      ...(mon.battleIsKo ? { battleIsKo: true } : {}),
    };
  });

  if (!changed) return state;
  return {
    ...state,
    pokemon: nextPokemon,
  };
}

// ---------------------------------------------------------------------------
// Bloqueo de Equipo y Entrenamiento durante retos activos
// ---------------------------------------------------------------------------

export function getActiveLeagueGauntlet(state: SaveState): ActiveLeagueGauntlet | null {
  return state.leagueProgress?.activeGauntlet ?? null;
}

export function isBattleTeamLockedByLeague(state: SaveState): boolean {
  return Boolean(state.leagueProgress?.activeGauntlet);
}

export function isBattleTeamReorderLockedByLeague(state: SaveState): boolean {
  const active = state.leagueProgress?.activeGauntlet;
  return Boolean(active && active.kind === 'gym');
}

export function getLeagueTeamLockReason(state: SaveState): string | null {
  const active = state.leagueProgress?.activeGauntlet;
  if (!active) return null;
  const regionName = getRegionById(active.regionId as RegionId)?.name ?? active.regionId;
  if (active.kind === 'gym') {
    return `Estás en medio de un Gimnasio de ${regionName}: termina o abandona el reto para modificar el equipo o entrenar.`;
  }
  const label = active.kind === 'rematch' ? 'la Revancha del Alto Mando' : 'el Alto Mando';
  return `Estás contra ${label} de ${regionName}: no puedes cambiar miembros ni entrenar (sí puedes reordenar el equipo) hasta terminar o abandonar.`;
}

// ---------------------------------------------------------------------------
// Generador determinista de entrenadores de ruta (`routeCheckpointAfter`)
// ---------------------------------------------------------------------------

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

export function buildRouteCheckpointTrainers(
  regionId: RegionId,
  checkpoint: RouteCheckpointConfig,
): LeagueBattleStep[] {
  const regionSpecies = getRegionSpecies(regionId).filter(
    (sp) => !sp.isLegendary && !sp.isDitto,
  );
  const steps: LeagueBattleStep[] = [];

  for (let idx = 0; idx < checkpoint.battleCount; idx += 1) {
    const rng = createSeededRng(hashSeed(`${regionId}:${checkpoint.id}:route:${idx}`));
    const archetype =
      ROUTE_TRAINER_ARCHETYPES[Math.floor(rng.next() * ROUTE_TRAINER_ARCHETYPES.length)] ??
      ROUTE_TRAINER_ARCHETYPES[0];

    const preferredPool = regionSpecies.filter((sp) =>
      sp.types.some((t) => archetype.preferredTypes.includes(t)),
    );
    const pool = preferredPool.length >= checkpoint.pokemonCount ? preferredPool : regionSpecies;

    const team: LeaguePokemonSpec[] = [];
    const usedIds = new Set<number>();
    for (let p = 0; p < checkpoint.pokemonCount; p += 1) {
      const candidates = pool.filter((sp) => !usedIds.has(sp.id));
      const source = candidates.length > 0 ? candidates : pool;
      const picked = source[Math.floor(rng.next() * source.length)] ?? regionSpecies[0];
      usedIds.add(picked.id);
      team.push({
        speciesId: picked.id,
        moveLevel: checkpoint.moveLevel,
        ivValue: checkpoint.ivValue,
        evs: buildCompetitiveEvsForSpecies(picked.id, checkpoint.evTotal),
        nature: picked.stats.atk >= picked.stats.spa ? 'Firme' : 'Modesta',
      });
    }

    steps.push({
      id: `${checkpoint.id}-trainer-${idx + 1}`,
      trainerName: `${archetype.trainerClass} #${idx + 1}`,
      trainerTitle: checkpoint.routeName,
      team,
      rewardMoney: checkpoint.rewardMoney,
      rewardPe: 0,
    });
  }

  return steps;
}

// ---------------------------------------------------------------------------
// Construcción del reto actual de cada región
// ---------------------------------------------------------------------------

function buildGymSteps(gym: GymChallengeConfig): LeagueBattleStep[] {
  return [
    ...gym.preTrainers.map((pt) => ({
      id: pt.id,
      trainerName: pt.name,
      trainerTitle: pt.trainerClass,
      team: pt.team,
      rewardMoney: pt.rewardMoney,
      rewardPe: 0,
    })),
    {
      id: gym.id,
      trainerName: gym.name,
      trainerTitle: `${gym.title} (${gym.cityName})`,
      team: gym.leaderTeam,
      rewardMoney: gym.rewardMoney,
      rewardPe: gym.rewardPe,
      isBoss: true,
    },
  ];
}

function buildRematchTeam(trainer: EliteTrainerConfig): LeaguePokemonSpec[] {
  return trainer.team.map((spec) => ({
    ...spec,
    moveLevel: trainer.rematchMoveLevel,
    ivValue: trainer.rematchIvValue,
    evs: buildCompetitiveEvsForSpecies(spec.speciesId, trainer.rematchEvTotal),
  }));
}

function buildEliteSteps(
  regionId: RegionId,
  isRematch: boolean,
): LeagueBattleStep[] {
  const league = getRegionLeague(regionId);
  const all: EliteTrainerConfig[] = [...league.eliteFour, league.champion];
  return all.map((t) => ({
    id: isRematch ? `${t.id}-rematch` : t.id,
    trainerName: t.name,
    trainerTitle: isRematch ? `${t.title} (Revancha)` : t.title,
    team: isRematch ? buildRematchTeam(t) : t.team,
    rewardMoney: isRematch ? t.rematchRewardMoney : t.rewardMoney,
    rewardPe: isRematch ? t.rematchRewardPe : t.rewardPe,
    isBoss: t.role === 'champion',
  }));
}

export function getRegionCurrentChallenge(
  state: SaveState,
  regionId: RegionId,
): RegionCurrentChallenge {
  const league = getRegionLeague(regionId);
  const progress = getRegionLeagueProgress(state, regionId);
  const active = state.leagueProgress?.activeGauntlet ?? null;
  const isActiveInRegion = active?.regionId === regionId;

  // 1) Si hay un gauntlet activo en esta región, lo devolvemos directamente
  if (isActiveInRegion && active) {
    if (active.kind === 'gym') {
      const gym =
        league.gyms.find((g) => g.id === active.targetId) ??
        league.gyms[Math.min(progress.badgesEarned, league.gyms.length - 1)];
      const battles = buildGymSteps(gym);
      return {
        kind: 'gym',
        regionId,
        targetId: gym.id,
        title: `Gimnasio ${gym.order} · ${gym.cityName}`,
        subtitle: `${gym.badgeName.startsWith('Medalla') ? gym.badgeName : `Medalla ${gym.badgeName}`} · ${battles.length} combates seguidos sin curar`,
        specialtyType: gym.specialtyType,
        battles,
        currentStepIndex: Math.min(active.stepIndex, battles.length - 1),
        isGauntletActive: true,
      };
    }

    const isRematch = active.kind === 'rematch';
    const battles = buildEliteSteps(regionId, isRematch);
    return {
      kind: isRematch ? 'rematch' : 'elite',
      regionId,
      targetId: active.targetId,
      title: isRematch
        ? `Revancha · Alto Mando de ${league.regionName}`
        : `${league.leagueName} · Alto Mando y Campeón`,
      subtitle: '5 combates seguidos · Curación al ganar · Sin cambiar equipo',
      specialtyType: 'Variado',
      battles,
      currentStepIndex: Math.min(active.stepIndex, battles.length - 1),
      isGauntletActive: true,
    };
  }

  // 2) Entrenadores introductorios pendientes
  if (progress.introClearedCount < league.introTrainers.length) {
    const intro = league.introTrainers[progress.introClearedCount];
    // En el 1.er combate introductorio de Kanto, si el jugador tiene inicial registrado,
    // el rival usa el inicial débil frente al suyo para garantizar una primera victoria épica.
    const introTeam =
      regionId === 'kanto' && intro.id === 'kanto-intro-1' && state.starterSpeciesId
        ? [
            {
              speciesId: getWeakStarterSpeciesId(state.starterSpeciesId),
              moveLevel: 6,
              ivValue: 4,
              evs: { ...ZERO_EVS },
              nature: 'Fuerte' as const,
            },
          ]
        : intro.team;
    return {
      kind: 'intro',
      regionId,
      targetId: intro.id,
      title: `Combate introductorio #${intro.order}`,
      subtitle: `${intro.trainerClass} ${intro.name}`,
      specialtyType: 'Normal',
      battles: [
        {
          id: intro.id,
          trainerName: intro.name,
          trainerTitle: intro.trainerClass,
          team: introTeam,
          rewardMoney: intro.rewardMoney,
          rewardPe: 0,
        },
      ],
      currentStepIndex: 0,
      isGauntletActive: false,
    };
  }

  // 3) Ruta de transición posterior al último gimnasio ganado
  if (progress.badgesEarned >= 1 && progress.badgesEarned <= 7) {
    const lastGym = league.gyms[progress.badgesEarned - 1];
    const checkpoint = lastGym?.routeCheckpointAfter ?? null;
    if (checkpoint && progress.routeBattlesCleared < checkpoint.battleCount) {
      const battles = buildRouteCheckpointTrainers(regionId, checkpoint);
      return {
        kind: 'route',
        regionId,
        targetId: checkpoint.id,
        title: `Ruta de transición · ${checkpoint.routeName}`,
        subtitle: `Supera ${checkpoint.battleCount} combate${checkpoint.battleCount > 1 ? 's' : ''} para llegar al Gimnasio ${progress.badgesEarned + 1}`,
        specialtyType: 'Variado',
        battles,
        currentStepIndex: Math.min(progress.routeBattlesCleared, battles.length - 1),
        isGauntletActive: false,
      };
    }
  }

  // 4) Siguiente Gimnasio (1..8)
  if (progress.badgesEarned < league.gyms.length) {
    const gym = league.gyms[progress.badgesEarned];
    const battles = buildGymSteps(gym);
    return {
      kind: 'gym',
      regionId,
      targetId: gym.id,
      title: `Gimnasio ${gym.order} · ${gym.cityName}`,
      subtitle: `${gym.badgeName.startsWith('Medalla') ? gym.badgeName : `Medalla ${gym.badgeName}`} · ${battles.length} combates seguidos sin curar`,
      specialtyType: gym.specialtyType,
      battles,
      currentStepIndex: 0,
      isGauntletActive: false,
    };
  }

  // 5) Alto Mando + Campeón (si aún no está superado)
  if (!progress.championCleared) {
    const battles = buildEliteSteps(regionId, false);
    return {
      kind: 'elite',
      regionId,
      targetId: `${regionId}-elite`,
      title: `${league.leagueName} · Alto Mando y Campeón`,
      subtitle: '5 combates seguidos · Curación al ganar · Sin cambiar equipo',
      specialtyType: 'Variado',
      battles,
      currentStepIndex: 0,
      isGauntletActive: false,
    };
  }

  // 6) Liga superada -> Revancha si 100 % Pokédex regional, si no espera
  const dex = getRegionDexProgress(regionId, state.discoveredSpeciesIds);
  if (dex.completed) {
    const battles = buildEliteSteps(regionId, true);
    return {
      kind: 'rematch',
      regionId,
      targetId: `${regionId}-rematch`,
      title: `Revancha · Alto Mando de ${league.regionName}`,
      subtitle: `5 combates de élite (31 IVs) · Victorias: ${progress.rematchClears}`,
      specialtyType: 'Variado',
      battles,
      currentStepIndex: 0,
      isGauntletActive: false,
    };
  }

  return {
    kind: 'completed_awaiting_dex',
    regionId,
    targetId: `${regionId}-completed`,
    title: `Campeón de ${league.regionName}`,
    subtitle: `Completa la Pokédex de ${league.regionName} al 100 % para desbloquear la Revancha del Alto Mando.`,
    specialtyType: 'Variado',
    battles: [],
    currentStepIndex: 0,
    isGauntletActive: false,
    dexDiscovered: dex.discovered,
    dexTotal: dex.total,
  };
}

// ---------------------------------------------------------------------------
// Inicio, resolución y abandono de combates de Liga
// ---------------------------------------------------------------------------

export function buildInitialHpMapForTeam(team: PokemonInstance[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const mon of team) {
    if (isPokemonBattleKo(mon)) {
      map[mon.uid] = 0;
    } else {
      map[mon.uid] = getPokemonBattleCurrentHp(mon);
    }
  }
  return map;
}

export function startLeagueBattle(
  rawState: SaveState,
  regionId: RegionId,
): StartLeagueBattleResult {
  const state = ensureLeagueProgressMigrated(rawState);

  if (!isRegionUnlocked(regionId, state.discoveredSpeciesIds, state.leagueProgress)) {
    return {
      ok: false,
      state,
      message: 'Esta región todavía está bloqueada.',
    };
  }

  const active = state.leagueProgress?.activeGauntlet ?? null;
  if (active && active.regionId !== regionId) {
    const activeName = getRegionById(active.regionId as RegionId)?.name ?? active.regionId;
    return {
      ok: false,
      state,
      message: `Tienes un reto activo en ${activeName}. Termínalo o abandónalo antes de combatir en otra región.`,
    };
  }

  const team = getBattleTeamPokemon(state);
  if (team.length === 0) {
    return {
      ok: false,
      state,
      message: 'Añade al menos 1 Pokémon a tu Equipo de Combate para poder combatir.',
    };
  }

  const usableCount = team.filter((mon) => canPokemonEnterBattle(mon)).length;
  if (usableCount === 0) {
    return {
      ok: false,
      state,
      message: 'Todos los Pokémon de tu equipo están debilitados (KO). Espera a que se recuperen.',
    };
  }

  const challenge = getRegionCurrentChallenge(state, regionId);
  if (challenge.kind === 'completed_awaiting_dex' || challenge.battles.length === 0) {
    return {
      ok: false,
      state,
      message: challenge.subtitle,
    };
  }

  const step = challenge.battles[challenge.currentStepIndex];
  if (!step) {
    return { ok: false, state, message: 'No se encontró el combate actual.' };
  }

  let nextState = state;
  const isGauntletChallenge =
    challenge.kind === 'gym' || challenge.kind === 'elite' || challenge.kind === 'rematch';

  if (isGauntletChallenge && !active) {
    const gauntletKind: ActiveLeagueGauntletKind = challenge.kind as ActiveLeagueGauntletKind;
    const lockedTeamUids = getBattleTeamUids(state);
    nextState = {
      ...state,
      leagueProgress: {
        ...(state.leagueProgress ?? createEmptyLeagueProgressState()),
        activeGauntlet: {
          kind: gauntletKind,
          regionId,
          targetId: challenge.targetId,
          stepIndex: 0,
          lockedTeamUids,
        },
      },
    };
  }

  const progressForRegion = getRegionLeagueProgress(nextState, regionId);
  const enemyAiDifficulty = computeLeagueAiDifficulty({
    challengeKind: challenge.kind,
    badgesEarned: progressForRegion.badgesEarned,
    isBoss: step.isBoss,
    stepIndex: challenge.currentStepIndex,
  });

  const battleOptions: CreateBattleOptions = {
    playerTeam: [...team],
    enemyTeam: step.team,
    enemyTrainerName: step.trainerName,
    enemyTrainerTitle: step.trainerTitle,
    arenaTheme: challenge.specialtyType,
    initialHpByUid: buildInitialHpMapForTeam(team),
    enemyAiDifficulty,
  };

  return {
    ok: true,
    state: nextState,
    message: `¡Combate contra ${step.trainerName}!`,
    battleOptions,
    challenge: getRegionCurrentChallenge(nextState, regionId),
    step,
  };
}

export function applyOutcomeHpToPokemonList(
  pokemon: PokemonInstance[],
  outcome: BattleOutcome,
  options: { fullHealTeamUids?: Set<string>; koAllTeamUids?: Set<string> } = {},
): PokemonInstance[] {
  const resultByUid = new Map(outcome.playerResults.map((r) => [r.uid, r]));

  return pokemon.map((mon) => {
    if (options.fullHealTeamUids?.has(mon.uid)) {
      return healPokemonFullForBattle(mon);
    }
    if (options.koAllTeamUids?.has(mon.uid)) {
      return knockOutPokemonForBattle(mon);
    }
    const res = resultByUid.get(mon.uid);
    if (!res) return mon;

    if (res.fainted || res.hpRemaining <= 0) {
      // Si ya estaba KO antes del combate, conservar su progreso de recuperación
      if (isPokemonBattleKo(mon)) {
        return mon;
      }
      return knockOutPokemonForBattle(mon);
    }

    const maxHp = getPokemonBattleMaxHp(mon);
    const clampedHp = Math.max(1, Math.min(maxHp, Math.floor(res.hpRemaining)));
    if (clampedHp >= maxHp) {
      return healPokemonFullForBattle(mon);
    }

    return {
      ...mon,
      battleCurrentHp: clampedHp,
      battleRecoveryProgress: mon.battleRecoveryProgress ?? 0,
      battleIsKo: false,
    };
  });
}

function getNextRegionId(regionId: RegionId): RegionId | null {
  const idx = REGIONS.findIndex((r) => r.id === regionId);
  if (idx < 0 || idx + 1 >= REGIONS.length) return null;
  return REGIONS[idx + 1].id;
}

export function completeLeagueBattle(
  rawState: SaveState,
  regionId: RegionId,
  outcome: BattleOutcome,
): CompleteLeagueBattleResult {
  const state = ensureLeagueProgressMigrated(rawState);
  const challenge = getRegionCurrentChallenge(state, regionId);
  const step = challenge.battles[challenge.currentStepIndex];

  if (!step) {
    return {
      ok: false,
      state,
      message: 'No hay ningún combate activo que resolver.',
      won: false,
      rewardMoney: 0,
      rewardPe: 0,
      unlockedNextRegionId: null,
      gauntletCompleted: false,
      hasMoreStepsInGauntlet: false,
    };
  }

  const teamUidSet = new Set(getBattleTeamUids(state));
  const lp = state.leagueProgress ?? createEmptyLeagueProgressState();
  const prevRegionProgress = getRegionLeagueProgress(state, regionId);
  const isEliteOrRematch = challenge.kind === 'elite' || challenge.kind === 'rematch';

  // --- DERROTA ---
  if (outcome.winner !== 'player') {
    const nextPokemon = isEliteOrRematch
      ? applyOutcomeHpToPokemonList(state.pokemon, outcome, { koAllTeamUids: teamUidSet })
      : applyOutcomeHpToPokemonList(state.pokemon, outcome);

    const nextState: SaveState = {
      ...state,
      pokemon: nextPokemon,
      leagueProgress: {
        ...lp,
        activeGauntlet: null,
      },
    };

    const msg = isEliteOrRematch
      ? 'Has caído en el Alto Mando. Todo tu equipo quedó debilitado y deberás reiniciar el reto.'
      : challenge.kind === 'gym'
        ? 'Has perdido en el Gimnasio. Deberás reiniciarlo desde el primer combate.'
        : 'Has perdido el combate. Tus Pokémon heridos se recuperarán con el tiempo.';

    return {
      ok: true,
      state: nextState,
      message: msg,
      won: false,
      rewardMoney: 0,
      rewardPe: 0,
      unlockedNextRegionId: null,
      gauntletCompleted: false,
      hasMoreStepsInGauntlet: false,
    };
  }

  // --- VICTORIA ---
  const rewardMoney = step.rewardMoney;
  const rewardPe = step.rewardPe;
  const nextPokemon = isEliteOrRematch
    ? applyOutcomeHpToPokemonList(state.pokemon, outcome, { fullHealTeamUids: teamUidSet })
    : applyOutcomeHpToPokemonList(state.pokemon, outcome);

  const nextRegionProgress: RegionLeagueProgress = { ...prevRegionProgress };
  let nextActiveGauntlet: ActiveLeagueGauntlet | null = lp.activeGauntlet;
  let unlockedNextRegionId: RegionId | null = null;
  let gauntletCompleted = false;
  let hasMoreStepsInGauntlet = false;

  if (challenge.kind === 'intro') {
    nextRegionProgress.introClearedCount += 1;
    gauntletCompleted = true;
  } else if (challenge.kind === 'route') {
    nextRegionProgress.routeBattlesCleared += 1;
    gauntletCompleted = challenge.currentStepIndex + 1 >= challenge.battles.length;
  } else if (challenge.kind === 'gym') {
    const nextStep = challenge.currentStepIndex + 1;
    if (nextStep < challenge.battles.length) {
      hasMoreStepsInGauntlet = true;
      nextActiveGauntlet = {
        kind: 'gym',
        regionId,
        targetId: challenge.targetId,
        stepIndex: nextStep,
        lockedTeamUids: lp.activeGauntlet?.lockedTeamUids ?? getBattleTeamUids(state),
      };
    } else {
      nextRegionProgress.badgesEarned = Math.min(8, nextRegionProgress.badgesEarned + 1);
      nextRegionProgress.routeBattlesCleared = 0;
      nextActiveGauntlet = null;
      gauntletCompleted = true;
    }
  } else if (challenge.kind === 'elite') {
    const nextStep = challenge.currentStepIndex + 1;
    if (nextStep < challenge.battles.length) {
      hasMoreStepsInGauntlet = true;
      nextActiveGauntlet = {
        kind: 'elite',
        regionId,
        targetId: challenge.targetId,
        stepIndex: nextStep,
        lockedTeamUids: lp.activeGauntlet?.lockedTeamUids ?? getBattleTeamUids(state),
      };
    } else {
      const wasCleared = prevRegionProgress.championCleared;
      nextRegionProgress.championCleared = true;
      nextActiveGauntlet = null;
      gauntletCompleted = true;
      if (!wasCleared) {
        const candidateNext = getNextRegionId(regionId);
        if (
          candidateNext &&
          !isRegionUnlocked(candidateNext, state.discoveredSpeciesIds, lp)
        ) {
          unlockedNextRegionId = candidateNext;
        }
      }
    }
  } else if (challenge.kind === 'rematch') {
    const nextStep = challenge.currentStepIndex + 1;
    if (nextStep < challenge.battles.length) {
      hasMoreStepsInGauntlet = true;
      nextActiveGauntlet = {
        kind: 'rematch',
        regionId,
        targetId: challenge.targetId,
        stepIndex: nextStep,
        lockedTeamUids: lp.activeGauntlet?.lockedTeamUids ?? getBattleTeamUids(state),
      };
    } else {
      nextRegionProgress.rematchClears += 1;
      nextActiveGauntlet = null;
      gauntletCompleted = true;
    }
  }

  let nextState: SaveState = {
    ...state,
    money: Math.round((state.money + rewardMoney) * 100) / 100,
    specialPoints: Math.round((state.specialPoints + rewardPe) * 100) / 100,
    pokemon: nextPokemon,
    leagueProgress: {
      ...lp,
      byRegion: {
        ...lp.byRegion,
        [regionId]: nextRegionProgress,
      },
      activeGauntlet: nextActiveGauntlet,
    },
  };

  const dittoGrant = grantSecondDittoIfEligible(nextState);
  nextState = dittoGrant.state;
  const grantedSecondDitto = Boolean(dittoGrant.grantedDitto);

  const rewardParts: string[] = [];
  if (rewardMoney > 0) rewardParts.push(`+${rewardMoney} ₽`);
  if (rewardPe > 0) rewardParts.push(`+${rewardPe} PE`);
  const rewardSuffix = rewardParts.length > 0 ? ` (${rewardParts.join(' · ')})` : '';
  const unlockSuffix = unlockedNextRegionId
    ? ` ¡Has desbloqueado ${getRegionById(unlockedNextRegionId).name}!`
    : '';
  const dittoSuffix = grantedSecondDitto
    ? ' ¡Has completado 4 Ligas y recibido un 2.º Ditto en tu PC!'
    : '';

  return {
    ok: true,
    state: nextState,
    message: `¡Victoria contra ${step.trainerName}!${rewardSuffix}${unlockSuffix}${dittoSuffix}`,
    won: true,
    rewardMoney,
    rewardPe,
    unlockedNextRegionId,
    grantedSecondDitto,
    gauntletCompleted,
    hasMoreStepsInGauntlet,
  };
}

/**
 * Abandona el reto activo (Gimnasio o Alto Mando/Revancha):
 * conserva el daño/KO ya sufrido en el equipo, libera el bloqueo y reinicia el reto desde 0.
 */
export function abandonActiveLeagueGauntlet(rawState: SaveState): ActionResult<SaveState> {
  const state = ensureLeagueProgressMigrated(rawState);
  const lp = state.leagueProgress ?? createEmptyLeagueProgressState();
  if (!lp.activeGauntlet) {
    return {
      ok: false,
      error: 'No hay ningún reto de Liga en curso para abandonar.',
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      leagueProgress: {
        ...lp,
        activeGauntlet: null,
      },
    },
  };
}
