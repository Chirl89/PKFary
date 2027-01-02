import followerMeta from '../data/followerMeta.json';
import { getMoveById, pickDefaultMovesForSpecies } from '../data/battleCatalog';
import { getSpeciesById } from '../data/speciesCatalog';
import { getTypeEffectiveness } from '../data/typeChart';
import {
  BATTLE_FLAT_LEVEL,
  type BattleStatusAilment,
  type CalculatedBattleStats,
  type LeaguePokemonSpec,
  type MoveArchetype2D,
  type MoveDefinition,
  type NatureId,
  type PokemonInstance,
  type PokemonType,
  type StatStageKey,
} from '../types';
import {
  classifyFighterRole,
  computeHazardAvoidanceSteering,
  computeLeadAimTarget,
  type BattleTacticalRole,
} from './battleAi';
import {
  buildBasicStrikeMove,
  resolveBattleAttackPattern,
  resolveEffectiveArchetype2D,
  type BlinkSubStyle,
} from './battlePatterns';
import {
  checkAbilityMoveImmunity,
  getAbilityDefensiveDamageMultiplier,
  getAbilityOffensiveMultiplier,
  getAbilitySpeedMultiplier,
  getAbilityStabMultiplier,
  getAbilityWeatherTickEffect,
  getContactAbilityReaction,
  getEntryWeatherFromAbility,
  isImmuneToIndirectDamage,
  isImmuneToIntimidate,
  isImmuneToRecoil,
} from './battleAbilities';
import {
  BATTLE_WEATHER_DURATION_SECONDS,
  BATTLE_WEATHER_META,
  BATTLE_WEATHER_TICK_INTERVAL_SECONDS,
  createWeatherState,
  getWeatherDamageMultiplier,
  getWeatherDefenseMultiplier,
  getWeatherFromMoveSlug,
  isChargeBypassedByWeather,
  isGuaranteedAccuracyByWeather,
  isImmuneToSandstormDamage,
  type BattleWeatherKind,
  type BattleWeatherState,
} from './battleWeather';
import type { Rng } from './rng';

export {
  BATTLE_WEATHER_DURATION_SECONDS,
  BATTLE_WEATHER_META,
  type BattleWeatherKind,
  type BattleWeatherState,
};
import { calculatePokemonBattleStats } from './teamEngine';
import { getEffectivePokemonMoves } from './trainingEngine';

/** Dimensiones lógicas invariantes de la arena (560 eje enfrentamiento × 420 eje lateral). */
export const BATTLE_ARENA_ALONG = 560;
export const BATTLE_ARENA_ACROSS = 420;

/** Paso fijo determinista (30 Hz) invariante entre 1×, 2×, 4× y resolución instantánea. */
export const BATTLE_FIXED_DT = 1 / 30;

/** Duración máxima simulada (4 min a 1×) para impedir bucles infinitos. */
export const BATTLE_MAX_DURATION_SECONDS = 240;

/** Cooldown mínimo (en segundos simulados) entre relevos tácticos voluntarios por bando. */
export const BATTLE_VOLUNTARY_SWITCH_COOLDOWN = 12;

/** Tope de usos de movimientos de curación por Pokémon para evitar stalling infinito. */
export const BATTLE_MAX_HEAL_USES = 3;

/** Tope de acumulaciones por estadística que la IA busca con movimientos `buff_self`. */
export const BATTLE_BUFF_MAX_STAGE_PER_STAT = 2;

/** Duración de la secuencia visual de cambio de Pokémon (retorno + Pokéball + destello). */
export const BATTLE_SWITCH_ANIM_SECONDS = 0.9;

/** Máximo de zonas persistentes/hazards simultáneos por bando. */
export const MAX_GROUND_HAZARDS_PER_SIDE = 2;

/** Máximo global de proyectiles simultáneos en la arena (presupuesto iOS Safari). */
export const MAX_ACTIVE_PROJECTILES = 28;

const ARENA_MARGIN_ALONG = 38;
const ARENA_MARGIN_ACROSS = 38;
const PLAYER_START_ALONG = 104;
const ENEMY_START_ALONG = BATTLE_ARENA_ALONG - 104;
const LARGE_SPECIES_SET = new Set<number>(followerMeta.largeIds);

export const STRUGGLE_MOVE: MoveDefinition = {
  id: 0,
  slug: 'struggle',
  name: 'Combate',
  type: 'Normal',
  category: 'physical',
  power: 50,
  accuracy: null,
  pp: 99,
  priority: 0,
  archetype2D: 'melee_dash',
  drainPercent: -25,
};

export type BattleSide = 'player' | 'enemy';

export type PersistentBattleStatus =
  | 'paralysis'
  | 'burn'
  | 'poison'
  | 'bad_poison'
  | 'sleep'
  | 'freeze';

export interface BattleTeamMember {
  uid: string;
  speciesId: number;
  speciesName: string;
  speciesSlug: string;
  types: readonly PokemonType[];
  isShiny: boolean;
  isLarge: boolean;
  level: number;
  nature: NatureId;
  ability: string;
  stats: CalculatedBattleStats;
  maxHp: number;
  currentHp: number;
  moves: MoveDefinition[];
  ppRemaining: number[];
  moveCooldowns: number[];
  status: PersistentBattleStatus | null;
  statusTimer: number;
  badPoisonTicks: number;
  confusionTimer: number;
  flinchTimer: number;
  statStages: Record<StatStageKey, number>;
  healUses: number;
  damageDealt: number;
  kos: number;
  fainted: boolean;
  hitFlashTimer: number;
  flashFireActive: boolean;
  speedBoostTimer: number;
}

/** Duración de carga previa para movimientos de 2 turnos (Rayo Solar, Ataque Aéreo, Geocontrol...). */
export const BATTLE_CHARGE_MOVE_SECONDS = 1.35;

/** Duración de inmovilidad tras lanzar movimientos de recarga (Hiperrayo, Gigaimpacto, Anillo Ígneo...). */
export const BATTLE_RECHARGE_MOVE_SECONDS = 1.85;

const CHARGE_MOVE_SLUGS = new Set<string>([
  'solar-beam',
  'solar-blade',
  'sky-attack',
  'skull-bash',
  'razor-wind',
  'freeze-shock',
  'ice-burn',
  'meteor-beam',
  'electro-shot',
  'geomancy',
]);

const RECHARGE_MOVE_SLUGS = new Set<string>([
  'hyper-beam',
  'giga-impact',
  'frenzy-plant',
  'blast-burn',
  'hydro-cannon',
  'rock-wrecker',
  'roar-of-time',
  'prismatic-laser',
  'eternabeam',
  'meteor-assault',
]);

/** Movimientos autodestructivos / de sacrificio que debilitan al usuario al ejecutarse. */
export const SELF_SACRIFICE_MOVE_SLUGS = new Set<string>([
  'explosion',
  'self-destruct',
  'misty-explosion',
  'memento',
  'healing-wish',
  'lunar-dance',
  'final-gambit',
]);

export function isSelfSacrificeMove(moveSlug: string): boolean {
  return SELF_SACRIFICE_MOVE_SLUGS.has(moveSlug);
}

/**
 * Factor de penalización IA para movimientos autodestructivos:
 * - Si es el último Pokémon del equipo, usar autodestrucción provoca derrota automática en doble KO (×0,02).
 * - Con más del 45 % de PS, evita suicidarse al inicio del combate si dispone de otros ataques (×0,04).
 * - Entre 25 % y 45 % de PS, uso contenido (×0,35); por debajo del 25 % con reservas, uso táctico pleno (×1,0).
 */
export function getSelfSacrificeAiScoreFactor(
  hpRatio: number,
  ownAliveCount: number,
  oppAliveCount: number,
): number {
  if (ownAliveCount <= 1 && oppAliveCount >= 1) {
    return 0.02;
  }
  if (hpRatio > 0.45) {
    return 0.04;
  }
  if (hpRatio > 0.25) {
    return 0.35;
  }
  return 1.0;
}

export interface BattleDashState {
  move: MoveDefinition;
  moveIndex: number;
  targetAlong: number;
  targetAcross: number;
  elapsed: number;
  duration: number;
  /** Opcional: segundos previos inmóvil acumulando energía (p. ej. Cuchilla Solar / Ataque Aéreo). */
  chargeDuration?: number;
  hitApplied: boolean;
  /** Escala de daño opcional (p. ej. golpe básico entre cooldowns). */
  damageScale?: number;
  isBasicStrike?: boolean;
}

export interface BattleBlinkState {
  move: MoveDefinition;
  moveIndex: number;
  style: BlinkSubStyle;
  originAlong: number;
  originAcross: number;
  targetAlong: number;
  targetAcross: number;
  elapsed: number;
  duration: number;
  reappeared: boolean;
  damageScale: number;
}

export interface BattleConeState {
  move: MoveDefinition;
  moveIndex: number;
  angle: number;
  range: number;
  spreadRad: number;
  elapsed: number;
  duration: number;
  ticksApplied: number;
  totalTicks: number;
  damageScale: number;
}

export interface BattleGroundHazard {
  id: number;
  side: BattleSide;
  attackerMemberIndex: number;
  move: MoveDefinition;
  along: number;
  across: number;
  radius: number;
  age: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  damageScale: number;
  slowFactor: number;
}

export interface BattleBeamTelegraph {
  move: MoveDefinition;
  moveIndex: number;
  targetAlong: number;
  targetAcross: number;
  elapsed: number;
  duration: number;
}

export interface BattlePulseTelegraph {
  move: MoveDefinition;
  moveIndex: number;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface BattleSwitchAnim {
  prevMemberIndex: number | null;
  nextMemberIndex: number;
  reason: 'ko' | 'tactical';
  elapsed: number;
  duration: number;
  fromAlong: number;
  fromAcross: number;
  toAlong: number;
  toAcross: number;
  swapped: boolean;
}

export interface BattleCastBanner {
  text: string;
  type: PokemonType;
  timer: number;
  duration: number;
}

export interface BattleBuffCast {
  move: MoveDefinition;
  moveIndex: number;
  elapsed: number;
  duration: number;
}

export interface BattleFighterRuntime {
  side: BattleSide;
  memberIndex: number;
  along: number;
  across: number;
  vx: number;
  vy: number;
  facingAlong: number;
  facingAcross: number;
  radius: number;
  globalCooldown: number;
  dash: BattleDashState | null;
  beamTelegraph: BattleBeamTelegraph | null;
  pulseTelegraph: BattlePulseTelegraph | null;
  buffCast: BattleBuffCast | null;
  blinkState: BattleBlinkState | null;
  coneState: BattleConeState | null;
  /** Tiempo restante inmóvil tras usar un movimiento de recarga (Hiperrayo, Gigaimpacto...). */
  rechargeTimer: number;
  switchAnim: BattleSwitchAnim | null;
  castBanner: BattleCastBanner | null;
  strafeDir: number;
  strafeTimer: number;
  evadeTimer: number;
  evadeAlong: number;
  evadeAcross: number;
  /** Dash evasivo rápido con afterimage y cooldown propio. */
  evadeDashTimer: number;
  evadeDashCooldown: number;
  evadeDashAlong: number;
  evadeDashAcross: number;
  /** Cooldown del golpe básico rápido cuando todos los movimientos principales están recargando. */
  basicAttackCooldown: number;
  /** Rol táctico calculado dinámicamente frente al rival activo. */
  role: BattleTacticalRole;
  stepPhase: number;
  switchCooldown: number;
  switchedAgainstEnemyUid: string | null;
}

export interface BattleProjectile {
  id: number;
  side: BattleSide;
  attackerMemberIndex: number;
  move: MoveDefinition;
  along: number;
  across: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  maxLife: number;
  /** `true` para proyectiles de estado/debuff (`Malicioso`, `Gruñido`, `Onda Trueno`, etc.). */
  isDebuff?: boolean;
  /** Escala de daño para abanicos, boomerangs y golpes básicos. */
  damageScale?: number;
  /** Velocidad angular (rad/s) para proyectiles teledirigidos suaves (`homing_orb`). */
  homingTurnRate?: number;
  /** Proyectil boomerang (vuelve al lanzador tras `boomerangReturnTime`). */
  isBoomerang?: boolean;
  boomerangReturnTime?: number;
  returning?: boolean;
  hitOnOutbound?: boolean;
  hitOnReturn?: boolean;
  isBasicStrike?: boolean;
  patternTag?: 'fan' | 'homing' | 'boomerang' | 'basic';
}

export type MeleeVisualStyle = 'slash' | 'bite' | 'impact' | 'flurry';

export type BattleVisualEffectKind =
  | 'beam'
  | 'aoe_pulse'
  | 'dash_slash'
  | 'buff'
  | 'debuff'
  | 'heal'
  | 'hit'
  | 'shockwave'
  | 'blink_vanish'
  | 'blink_appear'
  | 'evade_dash'
  | 'status'
  | 'switch';

export interface BattleVisualEffect {
  id: number;
  kind: BattleVisualEffectKind;
  type: PokemonType;
  fromAlong: number;
  fromAcross: number;
  toAlong: number;
  toAcross: number;
  radius: number;
  age: number;
  duration: number;
  meleeStyle?: MeleeVisualStyle;
  /** Peso visual del impacto para disparar hitstop puramente visual en el renderer. */
  impactWeight?: 'light' | 'heavy' | 'critical';
}

export interface BattleFloatingText {
  id: number;
  along: number;
  across: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  isBig?: boolean;
}

export interface BattleLogEntry {
  id: number;
  time: number;
  text: string;
  tone: 'info' | 'player' | 'enemy' | 'effective' | 'ko' | 'status';
}

export interface BattlePlayerMemberResult {
  uid: string;
  speciesId: number;
  speciesName: string;
  maxHp: number;
  hpRemaining: number;
  fainted: boolean;
  damageDealt: number;
  kos: number;
}

export interface BattleOutcome {
  winner: BattleSide;
  reason: 'all_fainted' | 'timeout' | 'forfeit';
  elapsedSeconds: number;
  playerResults: BattlePlayerMemberResult[];
  enemyRemainingCount: number;
  enemyTotalCount: number;
}

export interface BattleSimulationState {
  elapsed: number;
  tickCount: number;
  finished: boolean;
  outcome: BattleOutcome | null;
  playerTeam: BattleTeamMember[];
  enemyTeam: BattleTeamMember[];
  playerActive: BattleFighterRuntime;
  enemyActive: BattleFighterRuntime;
  projectiles: BattleProjectile[];
  groundHazards: BattleGroundHazard[];
  effects: BattleVisualEffect[];
  floatingTexts: BattleFloatingText[];
  log: BattleLogEntry[];
  nextEntityId: number;
  enemyTrainerName: string;
  enemyTrainerTitle: string;
  arenaTheme: PokemonType | 'Variado';
  playerAiDifficulty: number;
  enemyAiDifficulty: number;
  weather: BattleWeatherState | null;
}

export interface CreateBattleOptions {
  playerTeam: PokemonInstance[];
  enemyTeam: LeaguePokemonSpec[];
  enemyTrainerName: string;
  enemyTrainerTitle?: string;
  arenaTheme?: PokemonType | 'Variado';
  /** Opcional (contrato Paso 82): PS iniciales por UID del jugador para encadenar combates sin curar. */
  initialHpByUid?: Readonly<Record<string, number>>;
  /** Dificultad táctica de la IA rival (`0..1`, default `0.5`). No altera el RNG de daño. */
  enemyAiDifficulty?: number;
  /** Dificultad táctica de la IA del equipo del jugador (`0..1`, default `0.78`). */
  playerAiDifficulty?: number;
  /** Opcional: clima inicial forzado (pruebas Vitest y selector DEV). */
  initialWeather?: BattleWeatherKind | null;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function createZeroStatStages(): Record<StatStageKey, number> {
  return { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
}

function getStatStageMultiplier(stage: number): number {
  const clamped = clamp(Math.round(stage), -6, 6);
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

/**
 * Convierte un `LeaguePokemonSpec` de `league.ts` en una instancia sintética
 * para compartir exactamente la misma fórmula Gen 3+ de `calculatePokemonBattleStats`.
 */
export function calculateLeagueSpecBattleStats(
  spec: LeaguePokemonSpec,
  levelOverride: number = BATTLE_FLAT_LEVEL,
): CalculatedBattleStats {
  const iv = clamp(Math.round(spec.ivValue), 0, 31);
  const synthetic: PokemonInstance = {
    uid: `spec_${spec.speciesId}`,
    speciesId: spec.speciesId,
    gender: null,
    isShiny: false,
    nature: spec.nature,
    ability: '',
    ivs: { hp: iv, atk: iv, def: iv, spa: iv, spd: iv, spe: iv },
    evs: spec.evs,
    level: levelOverride,
    location: 'pc',
    habitatId: null,
  };
  return (
    calculatePokemonBattleStats(synthetic, levelOverride) ?? {
      hp: 120,
      atk: 70,
      def: 70,
      spa: 70,
      spd: 70,
      spe: 70,
      total: 470,
    }
  );
}

function resolveMoveDefinitions(moveIds: readonly number[]): MoveDefinition[] {
  const resolved: MoveDefinition[] = [];
  for (const id of moveIds) {
    const move = getMoveById(id);
    if (move && !resolved.some((m) => m.id === move.id)) {
      resolved.push(move);
    }
    if (resolved.length >= 4) break;
  }
  return resolved.length > 0 ? resolved : [STRUGGLE_MOVE];
}

function buildPlayerMember(
  mon: PokemonInstance,
  initialHpByUid?: Readonly<Record<string, number>>,
): BattleTeamMember {
  const species = getSpeciesById(mon.speciesId);
  const stats = calculatePokemonBattleStats(mon, BATTLE_FLAT_LEVEL) ?? {
    hp: 120,
    atk: 70,
    def: 70,
    spa: 70,
    spd: 70,
    spe: 70,
    total: 470,
  };
  const moveIds = getEffectivePokemonMoves(mon);
  const moves = resolveMoveDefinitions(moveIds);
  const rawInitialHp = initialHpByUid?.[mon.uid];
  const currentHp =
    typeof rawInitialHp === 'number'
      ? clamp(Math.floor(rawInitialHp), 0, stats.hp)
      : stats.hp;

  return {
    uid: mon.uid,
    speciesId: mon.speciesId,
    speciesName: species?.name ?? `#${mon.speciesId}`,
    speciesSlug: species?.slug ?? 'pikachu',
    types: species?.types ?? ['Normal'],
    isShiny: mon.isShiny,
    isLarge: LARGE_SPECIES_SET.has(mon.speciesId),
    level: BATTLE_FLAT_LEVEL,
    nature: mon.nature,
    ability: mon.ability || species?.abilities[0] || '',
    stats,
    maxHp: stats.hp,
    currentHp,
    moves,
    ppRemaining: moves.map((m) => Math.max(1, m.pp)),
    moveCooldowns: moves.map(() => 0),
    status: null,
    statusTimer: 0,
    badPoisonTicks: 0,
    confusionTimer: 0,
    flinchTimer: 0,
    statStages: createZeroStatStages(),
    healUses: 0,
    damageDealt: 0,
    kos: 0,
    fainted: currentHp <= 0,
    hitFlashTimer: 0,
    flashFireActive: false,
    speedBoostTimer: 0,
  };
}

function buildEnemyMember(spec: LeaguePokemonSpec, index: number): BattleTeamMember {
  const species = getSpeciesById(spec.speciesId);
  const stats = calculateLeagueSpecBattleStats(spec, BATTLE_FLAT_LEVEL);
  const moveIds =
    spec.moves && spec.moves.length > 0
      ? spec.moves
      : pickDefaultMovesForSpecies(spec.speciesId, spec.moveLevel);
  const moves = resolveMoveDefinitions(moveIds);

  return {
    uid: `enemy_${index}_${spec.speciesId}`,
    speciesId: spec.speciesId,
    speciesName: species?.name ?? `#${spec.speciesId}`,
    speciesSlug: species?.slug ?? 'pikachu',
    types: species?.types ?? ['Normal'],
    isShiny: false,
    isLarge: LARGE_SPECIES_SET.has(spec.speciesId),
    level: BATTLE_FLAT_LEVEL,
    nature: spec.nature,
    ability: species?.abilities[0] ?? '',
    stats,
    maxHp: stats.hp,
    currentHp: stats.hp,
    moves,
    ppRemaining: moves.map((m) => Math.max(1, m.pp)),
    moveCooldowns: moves.map(() => 0),
    status: null,
    statusTimer: 0,
    badPoisonTicks: 0,
    confusionTimer: 0,
    flinchTimer: 0,
    statStages: createZeroStatStages(),
    healUses: 0,
    damageDealt: 0,
    kos: 0,
    fainted: false,
    hitFlashTimer: 0,
    flashFireActive: false,
    speedBoostTimer: 0,
  };
}

function createFighterRuntime(
  side: BattleSide,
  memberIndex: number,
  member: BattleTeamMember | undefined,
): BattleFighterRuntime {
  const isPlayer = side === 'player';
  return {
    side,
    memberIndex,
    along: isPlayer ? PLAYER_START_ALONG : ENEMY_START_ALONG,
    across: BATTLE_ARENA_ACROSS / 2,
    vx: 0,
    vy: 0,
    facingAlong: isPlayer ? 1 : -1,
    facingAcross: 0,
    radius: member?.isLarge ? 22 : 16,
    globalCooldown: isPlayer ? 0.9 : 1.15,
    dash: null,
    beamTelegraph: null,
    pulseTelegraph: null,
    buffCast: null,
    blinkState: null,
    coneState: null,
    rechargeTimer: 0,
    switchAnim: null,
    castBanner: null,
    strafeDir: isPlayer ? 1 : -1,
    strafeTimer: 1.5,
    evadeTimer: 0,
    evadeAlong: 0,
    evadeAcross: 0,
    evadeDashTimer: 0,
    evadeDashCooldown: 2.0,
    evadeDashAlong: 0,
    evadeDashAcross: 0,
    basicAttackCooldown: 0.6,
    role: 'balanced',
    stepPhase: 0,
    switchCooldown: 5,
    switchedAgainstEnemyUid: null,
  };
}

function isFighterInvulnerable(fighter: BattleFighterRuntime): boolean {
  return (
    fighter.switchAnim !== null ||
    (fighter.blinkState !== null && !fighter.blinkState.reappeared)
  );
}

function getSideAiDifficulty(state: BattleSimulationState, side: BattleSide): number {
  return side === 'player' ? state.playerAiDifficulty : state.enemyAiDifficulty;
}

function pushProjectileCapped(state: BattleSimulationState, proj: BattleProjectile): void {
  if (state.projectiles.length >= MAX_ACTIVE_PROJECTILES) {
    state.projectiles.shift();
  }
  state.projectiles.push(proj);
}

function spawnGroundHazard(
  state: BattleSimulationState,
  hazard: Omit<BattleGroundHazard, 'id' | 'age' | 'tickTimer'>,
): void {
  const sameSideIndices: number[] = [];
  for (let i = 0; i < state.groundHazards.length; i += 1) {
    if (state.groundHazards[i].side === hazard.side) {
      sameSideIndices.push(i);
    }
  }
  while (sameSideIndices.length >= MAX_GROUND_HAZARDS_PER_SIDE) {
    const oldestIdx = sameSideIndices.shift();
    if (oldestIdx !== undefined) {
      state.groundHazards.splice(oldestIdx, 1);
      // Reajustar índices restantes tras splice
      for (let j = 0; j < sameSideIndices.length; j += 1) {
        if (sameSideIndices[j] > oldestIdx) sameSideIndices[j] -= 1;
      }
    }
  }
  state.groundHazards.push({
    ...hazard,
    id: state.nextEntityId++,
    age: 0,
    tickTimer: 0.25,
  });
}

function pushLog(
  state: BattleSimulationState,
  text: string,
  tone: BattleLogEntry['tone'],
): void {
  state.log.unshift({
    id: state.nextEntityId++,
    time: state.elapsed,
    text,
    tone,
  });
  if (state.log.length > 24) {
    state.log.length = 24;
  }
}

function pushFloatingText(
  state: BattleSimulationState,
  along: number,
  across: number,
  text: string,
  color: string,
  isBig = false,
): void {
  state.floatingTexts.push({
    id: state.nextEntityId++,
    along,
    across,
    text,
    color,
    age: 0,
    duration: isBig ? 1.25 : 0.95,
    isBig,
  });
  if (state.floatingTexts.length > 28) {
    state.floatingTexts.shift();
  }
}

function resolveMeleeVisualStyle(move: MoveDefinition): MeleeVisualStyle {
  const s = move.slug;
  if (
    s.includes('bite') ||
    s.includes('crunch') ||
    s.includes('fang') ||
    s.includes('jaw') ||
    s.includes('chomp') ||
    s.includes('leech')
  ) {
    return 'bite';
  }
  if (
    s.includes('slash') ||
    s.includes('claw') ||
    s.includes('scratch') ||
    s.includes('cut') ||
    s.includes('blade') ||
    s.includes('razor') ||
    s.includes('scythe') ||
    s.includes('chop') ||
    s.includes('cutter') ||
    s.includes('leaf') ||
    s.includes('horn')
  ) {
    return 'slash';
  }
  if (
    (move.hits && move.hits[1] > 1) ||
    move.priority > 0 ||
    s.includes('fury') ||
    s.includes('quick') ||
    s.includes('double') ||
    s.includes('triple') ||
    s.includes('rapid') ||
    s.includes('mach') ||
    s.includes('bullet') ||
    s.includes('aqua-jet') ||
    s.includes('extreme')
  ) {
    return 'flurry';
  }
  return 'impact';
}

function pushEffect(
  state: BattleSimulationState,
  effect: Omit<BattleVisualEffect, 'id' | 'age'>,
): void {
  state.effects.push({
    ...effect,
    id: state.nextEntityId++,
    age: 0,
  });
  if (state.effects.length > 32) {
    state.effects.shift();
  }
}

function getEffectiveStat(
  member: BattleTeamMember,
  key: StatStageKey,
  weather: BattleWeatherKind | null = null,
): number {
  let value = member.stats[key] * getStatStageMultiplier(member.statStages[key]);
  if (key === 'atk' && member.status === 'burn' && member.ability !== 'Agallas') {
    value *= 0.5;
  }
  if (key === 'spe') {
    if (member.status === 'paralysis') {
      value *= 0.5;
    }
    value *= getAbilitySpeedMultiplier(member.ability, weather);
  }
  return Math.max(1, value);
}

/** Velocidad de desplazamiento pausada y legible en la arena 560×420 (`36..82 px/s`, hasta `96` con boost climático). */
function getMoveSpeedPxPerSec(
  member: BattleTeamMember,
  weather: BattleWeatherKind | null = null,
): number {
  const weatherSpeedBoost = getAbilitySpeedMultiplier(member.ability, weather) > 1;
  const effSpe = getEffectiveStat(member, 'spe', weather);
  return clamp(32 + effSpe * 0.34, 36, weatherSpeedBoost ? 96 : 82);
}

function getWeatherTypeForEffect(kind: BattleWeatherKind): PokemonType {
  switch (kind) {
    case 'sun':
      return 'Fuego';
    case 'rain':
      return 'Agua';
    case 'sandstorm':
      return 'Roca';
    case 'snow':
      return 'Hielo';
  }
}

function setBattleWeather(
  state: BattleSimulationState,
  kind: BattleWeatherKind,
  sourceSide: 'player' | 'enemy' | 'dev',
  sourceLabel?: string,
): void {
  const meta = BATTLE_WEATHER_META[kind];
  state.weather = createWeatherState(kind, sourceSide, BATTLE_WEATHER_DURATION_SECONDS);
  pushEffect(state, {
    kind: 'shockwave',
    type: getWeatherTypeForEffect(kind),
    fromAlong: BATTLE_ARENA_ALONG / 2,
    fromAcross: BATTLE_ARENA_ACROSS / 2,
    toAlong: BATTLE_ARENA_ALONG / 2,
    toAcross: BATTLE_ARENA_ACROSS / 2,
    radius: 110,
    duration: 0.45,
  });
  pushLog(
    state,
    sourceLabel ? `${sourceLabel}: ${meta.logStartText}` : meta.logStartText,
    'status',
  );
}

function triggerEntryAbility(state: BattleSimulationState, side: BattleSide): void {
  if (state.finished) return;
  const team = side === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = side === 'player' ? state.playerActive : state.enemyActive;
  const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
  const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;
  const mon = team[fighter.memberIndex];
  const oppMon = oppTeam[oppFighter.memberIndex];
  if (!mon || mon.fainted) return;

  mon.speedBoostTimer = 0;

  // 1) Habilidad climática al entrar (Sequía, Llovizna, Chorro Arena, Nevada)
  const entryWeather = getEntryWeatherFromAbility(mon.ability);
  if (entryWeather && state.weather?.kind !== entryWeather) {
    pushFloatingText(
      state,
      fighter.along,
      fighter.across - 34,
      `¡${mon.ability}!`,
      BATTLE_WEATHER_META[entryWeather].color,
      true,
    );
    setBattleWeather(state, entryWeather, side, `${mon.speciesName} (${mon.ability})`);
  }

  // 2) Intimidación (-1 Ataque al rival si no es inmune)
  if (mon.ability === 'Intimidación' && oppMon && !oppMon.fainted && !oppFighter.switchAnim) {
    pushFloatingText(state, fighter.along, fighter.across - 34, '¡Intimidación!', '#f97316', true);
    if (isImmuneToIntimidate(oppMon.ability)) {
      pushFloatingText(
        state,
        oppFighter.along,
        oppFighter.across - 28,
        `¡${oppMon.ability}!`,
        '#93c5fd',
      );
      pushLog(
        state,
        `${mon.speciesName} activó Intimidación, pero ${oppMon.ability} protegió a ${oppMon.speciesName}.`,
        'status',
      );
    } else {
      applyStatChange(state, oppMon, oppFighter, 'atk', -1);
      pushLog(
        state,
        `¡Intimidación de ${mon.speciesName} redujo el Ataque de ${oppMon.speciesName}!`,
        'status',
      );
    }
  }
}

function tickBattleWeather(state: BattleSimulationState, dt: number): void {
  const weather = state.weather;
  if (!weather || state.finished) return;

  weather.remainingSeconds -= dt;
  if (weather.remainingSeconds <= 0) {
    const meta = BATTLE_WEATHER_META[weather.kind];
    state.weather = null;
    pushLog(state, meta.logEndText, 'info');
    return;
  }

  weather.tickAccumulator += dt;
  if (weather.tickAccumulator < BATTLE_WEATHER_TICK_INTERVAL_SECONDS) return;
  weather.tickAccumulator -= BATTLE_WEATHER_TICK_INTERVAL_SECONDS;

  const sides: BattleSide[] = ['player', 'enemy'];
  for (const side of sides) {
    if (state.finished) break;
    const team = side === 'player' ? state.playerTeam : state.enemyTeam;
    const fighter = side === 'player' ? state.playerActive : state.enemyActive;
    const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
    const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;
    const mon = team[fighter.memberIndex];
    if (!mon || mon.fainted || fighter.switchAnim) continue;

    // Daño residual de Tormenta de Arena (1/16 PS máx.)
    if (
      weather.kind === 'sandstorm' &&
      !isImmuneToSandstormDamage(mon.types, mon.ability)
    ) {
      const dmg = Math.max(1, Math.floor(mon.maxHp / 16));
      mon.currentHp = Math.max(0, mon.currentHp - dmg);
      mon.hitFlashTimer = 0.14;
      pushFloatingText(state, fighter.along, fighter.across - 18, `-${dmg} Arena`, '#d97706');
      if (mon.currentHp <= 0) {
        handlePokemonFainted(state, side, oppTeam[oppFighter.memberIndex] ?? null);
        continue;
      }
    }

    // Curación o desgaste periódico por habilidad bajo clima (Cura Lluvia, Piel Seca, Gélido, Poder Solar)
    const abilityTick = getAbilityWeatherTickEffect(mon.ability, weather.kind);
    if (!abilityTick) continue;
    if (abilityTick.hpFractionDelta > 0) {
      const healAmt = Math.max(1, Math.floor(mon.maxHp * abilityTick.hpFractionDelta));
      const actualHeal = Math.min(mon.maxHp - mon.currentHp, healAmt);
      if (actualHeal > 0) {
        mon.currentHp += actualHeal;
        pushFloatingText(
          state,
          fighter.along,
          fighter.across - 20,
          `+${actualHeal} (${abilityTick.label})`,
          '#4ade80',
        );
      }
    } else if (abilityTick.hpFractionDelta < 0 && !isImmuneToIndirectDamage(mon.ability)) {
      const dmg = Math.max(1, Math.floor(mon.maxHp * Math.abs(abilityTick.hpFractionDelta)));
      mon.currentHp = Math.max(0, mon.currentHp - dmg);
      mon.hitFlashTimer = 0.14;
      pushFloatingText(
        state,
        fighter.along,
        fighter.across - 20,
        `-${dmg} (${abilityTick.label})`,
        '#fb923c',
      );
      if (mon.currentHp <= 0) {
        handlePokemonFainted(state, side, oppTeam[oppFighter.memberIndex] ?? null);
      }
    }
  }
}

/**
 * Cooldown individual por movimiento equilibrado entre cuerpo a cuerpo y distancia:
 * - `melee_dash`: más ágil (`1.9..2.5 s`) para compensar el desplazamiento.
 * - `aoe_pulse`: medio (`2.4..3.1 s`).
 * - `projectile`: más largo (`2.7..3.5 s`) para evitar spam a distancia.
 * - `beam`: largo (`3.5..4.4 s`).
 * - `buff_self` / `debuff_target` / `heal`: tácticos (`4.5..5.8 s`).
 */
function getPerMoveCooldownSeconds(member: BattleTeamMember, move: MoveDefinition): number {
  const effSpe = getEffectiveStat(member, 'spe');
  const speedFactor = clamp(1.18 - (effSpe - 65) * 0.0022, 0.82, 1.22);

  let base = 2.6;
  switch (resolveEffectiveArchetype2D(move)) {
    case 'melee_dash':
      base = 2.1;
      break;
    case 'aoe_pulse':
      base = 2.75;
      break;
    case 'projectile':
      base = 3.05;
      break;
    case 'beam':
      base = 3.85;
      break;
    case 'buff_self':
    case 'debuff_target':
      base = 4.6;
      break;
    case 'heal':
      base = 5.4;
      break;
  }

  const powerExtra =
    move.category === 'status'
      ? 0
      : (move.power ?? 50) >= 100
        ? 0.45
        : (move.power ?? 50) >= 80
          ? 0.2
          : 0;
  const priorityBonus = move.priority > 0 ? -0.3 : 0;
  return clamp(base * speedFactor + powerExtra + priorityBonus, 1.5, 6.2);
}

/** Cooldown global corto entre ataques para mantener un ritmo legible. */
function getGlobalActionCooldown(member: BattleTeamMember): number {
  const effSpe = getEffectiveStat(member, 'spe');
  return clamp(1.45 - (effSpe - 60) * 0.003, 0.95, 1.55);
}

function getBestOffensiveMultiplier(
  attacker: BattleTeamMember,
  defender: BattleTeamMember,
): number {
  let best = 0;
  for (let i = 0; i < attacker.moves.length; i += 1) {
    const move = attacker.moves[i];
    if (move.category === 'status' || attacker.ppRemaining[i] <= 0) continue;
    const eff = getTypeEffectiveness(move.type, defender.types);
    if (eff > best) best = eff;
  }
  return best;
}

function getHazardSlowFactorAt(
  state: BattleSimulationState,
  side: BattleSide,
  along: number,
  across: number,
): number {
  let factor = 1;
  for (const hz of state.groundHazards) {
    if (hz.side === side) continue;
    const dist = Math.hypot(along - hz.along, across - hz.across);
    if (dist <= hz.radius) {
      factor = Math.min(factor, hz.slowFactor);
    }
  }
  return factor;
}

function tryTriggerEvadeDash(
  state: BattleSimulationState,
  side: BattleSide,
  fighter: BattleFighterRuntime,
  oppFighter: BattleFighterRuntime,
  aiDifficulty: number,
  evadeVec: { along: number; across: number } | null,
): boolean {
  if (fighter.evadeDashCooldown > 0 || aiDifficulty < 0.25) return false;

  let urgentDir: { along: number; across: number } | null = null;

  // 1) Rayo rival a punto de disparar
  if (
    oppFighter.beamTelegraph &&
    oppFighter.beamTelegraph.elapsed >= oppFighter.beamTelegraph.duration * 0.55 &&
    evadeVec
  ) {
    urgentDir = evadeVec;
  }

  // 2) Embestida rival muy cerca (`melee_dash`)
  if (!urgentDir && oppFighter.dash && aiDifficulty >= 0.45) {
    const dx = fighter.along - oppFighter.along;
    const dy = fighter.across - oppFighter.across;
    const d = Math.hypot(dx, dy);
    if (d > 1 && d < 92) {
      const px = -dy / d;
      const py = dx / d;
      urgentDir = { along: px * fighter.strafeDir, across: py * fighter.strafeDir };
    }
  }

  // 3) Proyectil dañino o abanico muy cercano (`tti < 0.42 s`, no malgastar en debuffs o golpes básicos)
  if (!urgentDir && evadeVec && aiDifficulty >= 0.35) {
    for (const proj of state.projectiles) {
      if (proj.side === side || proj.isDebuff || proj.isBasicStrike) continue;
      const pSpeed = Math.hypot(proj.vx, proj.vy);
      if (pSpeed < 1) continue;
      const ux = proj.vx / pSpeed;
      const uy = proj.vy / pSpeed;
      const rx = fighter.along - proj.along;
      const ry = fighter.across - proj.across;
      const alongProj = rx * ux + ry * uy;
      if (alongProj <= 0) continue;
      const perp = Math.abs(rx * -uy + ry * ux);
      if (perp <= fighter.radius + proj.radius + 14 && alongProj / pSpeed <= 0.42) {
        urgentDir = evadeVec;
        break;
      }
    }
  }

  if (!urgentDir) return false;

  const mag = Math.max(0.01, Math.hypot(urgentDir.along, urgentDir.across));
  fighter.evadeDashAlong = urgentDir.along / mag;
  fighter.evadeDashAcross = urgentDir.across / mag;
  fighter.evadeDashTimer = 0.19;
  fighter.evadeDashCooldown = clamp(6.2 - aiDifficulty * 3.0, 3.0, 6.0);
  fighter.evadeTimer = 0;

  pushEffect(state, {
    kind: 'evade_dash',
    type: 'Volador',
    fromAlong: fighter.along,
    fromAcross: fighter.across,
    toAlong: fighter.along + fighter.evadeDashAlong * 52,
    toAcross: fighter.across + fighter.evadeDashAcross * 52,
    radius: 20,
    duration: 0.24,
  });
  return true;
}

function isPersistentAilment(ailment: BattleStatusAilment): ailment is PersistentBattleStatus {
  return (
    ailment === 'paralysis' ||
    ailment === 'burn' ||
    ailment === 'poison' ||
    ailment === 'bad_poison' ||
    ailment === 'sleep' ||
    ailment === 'freeze'
  );
}

function isImmuneToStatus(target: BattleTeamMember, ailment: PersistentBattleStatus): boolean {
  if (ailment === 'burn' && target.types.includes('Fuego')) return true;
  if (ailment === 'paralysis' && target.types.includes('Eléctrico')) return true;
  if (
    (ailment === 'poison' || ailment === 'bad_poison') &&
    (target.types.includes('Veneno') || target.types.includes('Acero'))
  ) {
    return true;
  }
  if (ailment === 'freeze' && target.types.includes('Hielo')) return true;
  return false;
}

interface ResolvedStatusSpec {
  role: 'heal' | 'buff_self' | 'debuff_target' | 'weather' | 'noop';
  changes: ReadonlyArray<{ stat: StatStageKey; change: number; target: 'self' | 'opponent' }>;
  resetsAllStages?: boolean;
  weatherKind?: BattleWeatherKind;
}

const MULTI_STAT_STATUS_MOVES: Readonly<Record<string, ResolvedStatusSpec>> = {
  'dragon-dance': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'spe', change: 1, target: 'self' },
    ],
  },
  'calm-mind': {
    role: 'buff_self',
    changes: [
      { stat: 'spa', change: 1, target: 'self' },
      { stat: 'spd', change: 1, target: 'self' },
    ],
  },
  'bulk-up': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'def', change: 1, target: 'self' },
    ],
  },
  'quiver-dance': {
    role: 'buff_self',
    changes: [
      { stat: 'spa', change: 1, target: 'self' },
      { stat: 'spd', change: 1, target: 'self' },
      { stat: 'spe', change: 1, target: 'self' },
    ],
  },
  coil: {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'def', change: 1, target: 'self' },
    ],
  },
  'cosmic-power': {
    role: 'buff_self',
    changes: [
      { stat: 'def', change: 1, target: 'self' },
      { stat: 'spd', change: 1, target: 'self' },
    ],
  },
  'work-up': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'spa', change: 1, target: 'self' },
    ],
  },
  growth: {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'spa', change: 1, target: 'self' },
    ],
  },
  'shell-smash': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 2, target: 'self' },
      { stat: 'spa', change: 2, target: 'self' },
      { stat: 'spe', change: 2, target: 'self' },
      { stat: 'def', change: -1, target: 'self' },
      { stat: 'spd', change: -1, target: 'self' },
    ],
  },
  curse: {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'def', change: 1, target: 'self' },
      { stat: 'spe', change: -1, target: 'self' },
    ],
  },
  'shift-gear': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'spe', change: 2, target: 'self' },
    ],
  },
  'victory-dance': {
    role: 'buff_self',
    changes: [
      { stat: 'atk', change: 1, target: 'self' },
      { stat: 'def', change: 1, target: 'self' },
      { stat: 'spe', change: 1, target: 'self' },
    ],
  },
  geomancy: {
    role: 'buff_self',
    changes: [
      { stat: 'spa', change: 2, target: 'self' },
      { stat: 'spd', change: 2, target: 'self' },
      { stat: 'spe', change: 2, target: 'self' },
    ],
  },
  reflect: {
    role: 'buff_self',
    changes: [{ stat: 'def', change: 2, target: 'self' }],
  },
  'light-screen': {
    role: 'buff_self',
    changes: [{ stat: 'spd', change: 2, target: 'self' }],
  },
  'aurora-veil': {
    role: 'buff_self',
    changes: [
      { stat: 'def', change: 1, target: 'self' },
      { stat: 'spd', change: 1, target: 'self' },
    ],
  },
  tickle: {
    role: 'debuff_target',
    changes: [
      { stat: 'atk', change: -1, target: 'opponent' },
      { stat: 'def', change: -1, target: 'opponent' },
    ],
  },
  'noble-roar': {
    role: 'debuff_target',
    changes: [
      { stat: 'atk', change: -1, target: 'opponent' },
      { stat: 'spa', change: -1, target: 'opponent' },
    ],
  },
  'tearful-look': {
    role: 'debuff_target',
    changes: [
      { stat: 'atk', change: -1, target: 'opponent' },
      { stat: 'spa', change: -1, target: 'opponent' },
    ],
  },
  haze: {
    role: 'buff_self',
    changes: [],
    resetsAllStages: true,
  },
};

function resolveEffectiveStatusSpec(move: MoveDefinition): ResolvedStatusSpec {
  const weatherKind = getWeatherFromMoveSlug(move.slug);
  if (weatherKind) {
    return { role: 'weather', changes: [], weatherKind };
  }
  if (move.healPercent && move.healPercent > 0) {
    return { role: 'heal', changes: [] };
  }
  const custom = MULTI_STAT_STATUS_MOVES[move.slug];
  if (custom) {
    return custom;
  }
  if (move.statChange) {
    const sc = move.statChange;
    if (sc.target === 'opponent' || sc.change < 0) {
      return {
        role: 'debuff_target',
        changes: [{ stat: sc.stat, change: sc.change, target: 'opponent' }],
      };
    }
    return {
      role: 'buff_self',
      changes: [{ stat: sc.stat, change: sc.change, target: 'self' }],
    };
  }
  if (move.ailment) {
    return { role: 'debuff_target', changes: [] };
  }
  return { role: 'noop', changes: [] };
}

function scoreCandidateMove(
  attacker: BattleTeamMember,
  defender: BattleTeamMember,
  move: MoveDefinition,
  distance: number,
  activeOwnHazards = 0,
  activeWeather: BattleWeatherKind | null = null,
  ownAliveCount = 2,
  oppAliveCount = 1,
): number {
  const resolvedPattern = resolveBattleAttackPattern(move);
  if (move.category === 'status') {
    if (resolvedPattern.pattern === 'ground_hazard') {
      return activeOwnHazards < MAX_GROUND_HAZARDS_PER_SIDE ? 68 : -40;
    }
    const spec = resolveEffectiveStatusSpec(move);
    if (spec.role === 'noop') return -100;
    if (spec.role === 'weather' && spec.weatherKind) {
      return activeWeather === spec.weatherKind ? -80 : 76;
    }
    if (spec.role === 'heal') {
      if (attacker.healUses >= BATTLE_MAX_HEAL_USES) return -100;
      const hpRatio = attacker.currentHp / attacker.maxHp;
      return hpRatio < 0.48 ? 115 : -50;
    }
    if (spec.role === 'buff_self') {
      if (spec.resetsAllStages) {
        const oppHasBuffs = Object.values(defender.statStages).some((v) => v > 0);
        return oppHasBuffs ? 58 : -60;
      }
      const primaryBoost = spec.changes.find((c) => c.target === 'self' && c.change > 0);
      if (!primaryBoost) return -100;
      if (attacker.statStages[primaryBoost.stat] >= BATTLE_BUFF_MAX_STAGE_PER_STAT) return -50;
      return attacker.currentHp / attacker.maxHp > 0.55 ? 64 : 10;
    }
    if (spec.role === 'debuff_target') {
      if (move.ailment && !defender.status && isPersistentAilment(move.ailment)) {
        if (!isImmuneToStatus(defender, move.ailment)) {
          return 72;
        }
      }
      const primaryDrop = spec.changes.find((c) => c.target === 'opponent' && c.change < 0);
      if (primaryDrop && defender.statStages[primaryDrop.stat] > -2) {
        return 38;
      }
      return -30;
    }
    return -100;
  }

  const eff = getTypeEffectiveness(move.type, defender.types);
  if (eff <= 0) return -100;
  if (checkAbilityMoveImmunity(defender.ability, move.type, false) !== null) return -100;

  const power = move.power ?? 45;
  const avgHits = move.hits ? (move.hits[0] + move.hits[1]) / 2 : 1;
  const stab = getAbilityStabMultiplier(attacker.ability, attacker.types.includes(move.type));
  const weatherMult = getWeatherDamageMultiplier(activeWeather, move.type, move.slug);
  const atkStat =
    move.category === 'physical'
      ? getEffectiveStat(attacker, 'atk', activeWeather)
      : getEffectiveStat(attacker, 'spa', activeWeather);
  const defStat =
    move.category === 'physical'
      ? getEffectiveStat(defender, 'def', activeWeather)
      : getEffectiveStat(defender, 'spd', activeWeather);
  const acc = isGuaranteedAccuracyByWeather(activeWeather, move.slug)
    ? 1
    : (move.accuracy ?? 100) / 100;
  const effArch = resolvedPattern.effectiveArchetype2D;

  // Preferencia táctica por alcance según el patrón real 2D
  let rangeFit = 1;
  if (resolvedPattern.pattern === 'cone_breath') {
    rangeFit = distance <= 195 ? 1.18 : 0.55;
  } else if (resolvedPattern.pattern === 'blink_strike') {
    rangeFit = distance <= 265 && distance >= 65 ? 1.2 : 0.85;
  } else if (resolvedPattern.pattern === 'ground_hazard') {
    rangeFit = activeOwnHazards < MAX_GROUND_HAZARDS_PER_SIDE ? 1.12 : 0.55;
  } else if (effArch === 'melee_dash') {
    rangeFit = distance <= 185 ? 1.15 : 0.72;
  } else if (effArch === 'aoe_pulse') {
    rangeFit = distance <= 125 ? 1.18 : 0.45;
  } else if (effArch === 'projectile') {
    rangeFit = distance > 300 ? 0.75 : distance >= 95 ? 1.08 : 0.94;
  } else if (effArch === 'beam') {
    rangeFit = distance >= 100 ? 1.1 : 0.95;
  }

  let baseDamageScore =
    power * avgHits * stab * weatherMult * eff * (atkStat / Math.max(1, defStat)) * acc * rangeFit;

  if (SELF_SACRIFICE_MOVE_SLUGS.has(move.slug)) {
    const hpRatio = attacker.currentHp / Math.max(1, attacker.maxHp);
    baseDamageScore *= getSelfSacrificeAiScoreFactor(hpRatio, ownAliveCount, oppAliveCount);
  }

  return baseDamageScore;
}

function selectReadyMoveForFighter(
  attacker: BattleTeamMember,
  defender: BattleTeamMember,
  distance: number,
  rng: Rng,
  activeOwnHazards = 0,
  activeWeather: BattleWeatherKind | null = null,
  ownAliveCount = 2,
  oppAliveCount = 1,
): { move: MoveDefinition; moveIndex: number } | null {
  let bestScore = -999;
  let bestIdx = -1;
  let hasAnyValidMove = false;

  for (let i = 0; i < attacker.moves.length; i += 1) {
    if (attacker.ppRemaining[i] <= 0) continue;
    const move = attacker.moves[i];
    const baseScore = scoreCandidateMove(
      attacker,
      defender,
      move,
      distance,
      activeOwnHazards,
      activeWeather,
      ownAliveCount,
      oppAliveCount,
    );
    if (baseScore <= -90) continue;
    hasAnyValidMove = true;

    // Respetar el cooldown individual del movimiento
    if ((attacker.moveCooldowns[i] ?? 0) > 0) continue;

    const resolvedPattern = resolveBattleAttackPattern(move);
    if (resolvedPattern.pattern === 'cone_breath' && distance > 205) continue;
    if (resolvedPattern.pattern === 'blink_strike' && distance > 275) continue;
    if (resolvedPattern.pattern === 'standard') {
      // Para melee_dash o aoe_pulse demasiado lejos, esperar acercarse a rango real de contacto
      if (resolvedPattern.effectiveArchetype2D === 'aoe_pulse' && distance > 145) continue;
      if (resolvedPattern.effectiveArchetype2D === 'melee_dash' && distance > 148) continue;
    }

    const jitter = 0.92 + rng.next() * 0.16;
    const score = baseScore * jitter;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx !== -1) {
    return { move: attacker.moves[bestIdx], moveIndex: bestIdx };
  }
  if (!hasAnyValidMove) {
    // Ningún movimiento puede afectar al rival -> Combate (Struggle)
    return { move: STRUGGLE_MOVE, moveIndex: -1 };
  }
  return null;
}

function statusLabel(status: PersistentBattleStatus): string {
  switch (status) {
    case 'burn':
      return 'Quemado';
    case 'paralysis':
      return 'Paralizado';
    case 'poison':
      return 'Envenenado';
    case 'bad_poison':
      return 'Gravemente envenenado';
    case 'sleep':
      return 'Dormido';
    case 'freeze':
      return 'Congelado';
  }
}

function applyStatusAilment(
  state: BattleSimulationState,
  target: BattleTeamMember,
  targetFighter: BattleFighterRuntime,
  ailment: BattleStatusAilment,
  rng: Rng,
): void {
  if (target.fainted) return;

  if (ailment === 'flinch') {
    target.flinchTimer = Math.max(target.flinchTimer, 0.9);
    pushFloatingText(state, targetFighter.along, targetFighter.across - 20, '¡Retrocedió!', '#fde68a');
    return;
  }

  if (ailment === 'confusion') {
    if (target.confusionTimer <= 0) {
      target.confusionTimer = 6 + rng.next() * 4;
      pushFloatingText(state, targetFighter.along, targetFighter.across - 20, '¡Confuso!', '#f0abfc');
      pushLog(state, `${target.speciesName} quedó confuso.`, 'status');
    }
    return;
  }

  if (target.status !== null) return;
  if (isImmuneToStatus(target, ailment)) return;

  target.status = ailment;
  target.badPoisonTicks = 0;
  if (ailment === 'sleep') {
    target.statusTimer = 4.5 + rng.next() * 3.5;
  } else if (ailment === 'freeze') {
    target.statusTimer = 3.5 + rng.next() * 3.0;
  } else {
    target.statusTimer = 2.8;
  }

  pushEffect(state, {
    kind: 'status',
    type:
      ailment === 'burn'
        ? 'Fuego'
        : ailment === 'paralysis'
          ? 'Eléctrico'
          : ailment === 'freeze'
            ? 'Hielo'
            : ailment === 'sleep'
              ? 'Psíquico'
              : 'Veneno',
    fromAlong: targetFighter.along,
    fromAcross: targetFighter.across,
    toAlong: targetFighter.along,
    toAcross: targetFighter.across,
    radius: 26,
    duration: 0.5,
  });
  pushFloatingText(
    state,
    targetFighter.along,
    targetFighter.across - 22,
    statusLabel(ailment),
    '#f5d0fe',
  );
  pushLog(state, `¡${target.speciesName} quedó ${statusLabel(ailment).toLowerCase()}!`, 'status');
}

function applyStatChange(
  state: BattleSimulationState,
  target: BattleTeamMember,
  targetFighter: BattleFighterRuntime,
  stat: StatStageKey,
  change: number,
): void {
  const prev = target.statStages[stat];
  const next = clamp(prev + change, -6, 6);
  if (next === prev) return;
  target.statStages[stat] = next;

  const statNameMap: Record<StatStageKey, string> = {
    atk: 'Atq',
    def: 'Def',
    spa: 'AtE',
    spd: 'DfE',
    spe: 'Vel',
  };
  const sign = change > 0 ? `+${change}` : `${change}`;
  pushFloatingText(
    state,
    targetFighter.along,
    targetFighter.across - 20,
    `${statNameMap[stat]} ${sign}`,
    change > 0 ? '#7dd3fc' : '#fca5a5',
  );
}

function applyDamageHit(
  state: BattleSimulationState,
  attackerSide: BattleSide,
  attacker: BattleTeamMember,
  attackerFighter: BattleFighterRuntime,
  defender: BattleTeamMember,
  defenderFighter: BattleFighterRuntime,
  move: MoveDefinition,
  rng: Rng,
  options?: {
    damageScale?: number;
    isBasicStrike?: boolean;
    isContact?: boolean;
    deferDefenderKo?: boolean;
  },
): void {
  if (defender.fainted || isFighterInvulnerable(defenderFighter)) return;

  const weatherKind = state.weather?.kind ?? null;

  if (defender.status === 'freeze' && move.type === 'Fuego') {
    defender.status = null;
    defender.statusTimer = 0;
    pushLog(state, `${defender.speciesName} se descongeló.`, 'status');
  }

  if (
    move.accuracy !== null &&
    move.accuracy < 100 &&
    !options?.isBasicStrike &&
    !isGuaranteedAccuracyByWeather(weatherKind, move.slug)
  ) {
    if (rng.next() * 100 > move.accuracy) {
      pushFloatingText(state, defenderFighter.along, defenderFighter.across - 16, '¡Falló!', '#cbd5e1');
      pushLog(
        state,
        `${attacker.speciesName} usó ${move.name}, pero falló.`,
        attackerSide === 'player' ? 'player' : 'enemy',
      );
      return;
    }
  }

  const isStruggle = move.id === 0;
  // Inmunidad o absorción elemental por habilidad del defensor (Levitación, Absorbe Agua/Fuego/Elec., Pararrayos...)
  const abilityImmunity = checkAbilityMoveImmunity(defender.ability, move.type, isStruggle);
  if (abilityImmunity) {
    if (abilityImmunity.kind === 'immune') {
      pushFloatingText(
        state,
        defenderFighter.along,
        defenderFighter.across - 20,
        `¡${abilityImmunity.ability}!`,
        '#93c5fd',
        true,
      );
      if (!options?.isBasicStrike) {
        pushLog(
          state,
          `${abilityImmunity.ability} protegió a ${defender.speciesName} de ${move.name}.`,
          'status',
        );
      }
      return;
    }
    if (abilityImmunity.kind === 'heal') {
      const healAmt = Math.max(1, Math.round(defender.maxHp * abilityImmunity.healFraction));
      const actualHeal = Math.min(defender.maxHp - defender.currentHp, healAmt);
      defender.currentHp += actualHeal;
      pushEffect(state, {
        kind: 'heal',
        type: move.type,
        fromAlong: defenderFighter.along,
        fromAcross: defenderFighter.across,
        toAlong: defenderFighter.along,
        toAcross: defenderFighter.across,
        radius: 26,
        duration: 0.45,
      });
      pushFloatingText(
        state,
        defenderFighter.along,
        defenderFighter.across - 22,
        actualHeal > 0 ? `+${actualHeal} (${abilityImmunity.ability})` : `¡${abilityImmunity.ability}!`,
        '#4ade80',
        true,
      );
      if (!options?.isBasicStrike) {
        pushLog(
          state,
          `¡${abilityImmunity.ability} de ${defender.speciesName} absorbió ${move.name}!`,
          'status',
        );
      }
      return;
    }
    if (abilityImmunity.kind === 'boost_stat') {
      pushFloatingText(
        state,
        defenderFighter.along,
        defenderFighter.across - 34,
        `¡${abilityImmunity.ability}!`,
        '#7dd3fc',
        true,
      );
      applyStatChange(
        state,
        defender,
        defenderFighter,
        abilityImmunity.stat,
        abilityImmunity.change,
      );
      if (!options?.isBasicStrike) {
        pushLog(
          state,
          `¡${abilityImmunity.ability} de ${defender.speciesName} absorbió ${move.name}!`,
          'status',
        );
      }
      return;
    }
    if (abilityImmunity.kind === 'flash_fire') {
      defender.flashFireActive = true;
      pushFloatingText(
        state,
        defenderFighter.along,
        defenderFighter.across - 22,
        '¡Absorbe Fuego!',
        '#fb923c',
        true,
      );
      if (!options?.isBasicStrike) {
        pushLog(
          state,
          `¡Absorbe Fuego potenció los ataques Fuego de ${defender.speciesName}!`,
          'status',
        );
      }
      return;
    }
  }

  const eff = isStruggle ? 1 : getTypeEffectiveness(move.type, defender.types);
  if (eff === 0) {
    pushFloatingText(state, defenderFighter.along, defenderFighter.across - 16, 'Inmune', '#94a3b8');
    if (!options?.isBasicStrike) {
      pushLog(state, `No afecta a ${defender.speciesName} (${move.name}).`, 'info');
    }
    return;
  }

  const isPhysical = move.category === 'physical';
  const isCrit = !options?.isBasicStrike && rng.next() < 1 / 16;
  const atkStage =
    isCrit && attacker.statStages[isPhysical ? 'atk' : 'spa'] < 0
      ? 0
      : attacker.statStages[isPhysical ? 'atk' : 'spa'];
  const defStage =
    isCrit && defender.statStages[isPhysical ? 'def' : 'spd'] > 0
      ? 0
      : defender.statStages[isPhysical ? 'def' : 'spd'];

  let atkStat = attacker.stats[isPhysical ? 'atk' : 'spa'] * getStatStageMultiplier(atkStage);
  if (isPhysical && attacker.status === 'burn' && !isCrit && attacker.ability !== 'Agallas') {
    atkStat *= 0.5;
  }
  const weatherDefMult = getWeatherDefenseMultiplier(weatherKind, defender.types, isPhysical);
  const defStat = Math.max(
    1,
    defender.stats[isPhysical ? 'def' : 'spd'] * getStatStageMultiplier(defStage) * weatherDefMult,
  );

  const power = move.power ?? (move.category === 'status' ? 38 : 50);
  const hasStab = !isStruggle && !options?.isBasicStrike && attacker.types.includes(move.type);
  const stab = getAbilityStabMultiplier(attacker.ability, hasStab);
  const weatherDmgMult = isStruggle
    ? 1
    : getWeatherDamageMultiplier(weatherKind, move.type, move.slug);
  const offAbility = getAbilityOffensiveMultiplier({
    ability: attacker.ability,
    moveType: move.type,
    isPhysical,
    power,
    hpRatio: attacker.currentHp / Math.max(1, attacker.maxHp),
    hasStatus: attacker.status !== null,
    weather: weatherKind,
    flashFireActive: attacker.flashFireActive,
  });
  const defAbility = getAbilityDefensiveDamageMultiplier(
    defender.ability,
    move.type,
    isPhysical,
    defender.currentHp === defender.maxHp,
    defender.status !== null,
  );
  const totalBonusMult = weatherDmgMult * offAbility.multiplier * defAbility.multiplier;

  // Si el daño ya viene escalado por patrón multi-proyectil/cono/hazard, no repetir `move.hits` dentro de cada impacto
  const useMultiHitRoll =
    !options?.damageScale && !options?.isBasicStrike && move.hits !== undefined;
  const hitCount =
    useMultiHitRoll && move.hits
      ? move.hits[0] + Math.floor(rng.next() * (move.hits[1] - move.hits[0] + 1))
      : 1;

  let totalDamage = 0;
  for (let h = 0; h < hitCount; h += 1) {
    const roll = 0.85 + rng.next() * 0.15;
    const raw = (((2 * BATTLE_FLAT_LEVEL) / 5 + 2) * power * (atkStat / defStat)) / 50 + 2;
    const single = Math.max(
      1,
      Math.floor(raw * stab * eff * totalBonusMult * (isCrit ? 1.5 : 1) * roll),
    );
    totalDamage += single;
  }

  const patternScale = options?.damageScale ?? 1;
  const scaledDamage = Math.max(1, Math.round(totalDamage * 0.68 * patternScale));
  let applied = Math.min(defender.currentHp, scaledDamage);
  let sturdyTriggered = false;
  if (
    defender.ability === 'Robustez' &&
    defender.currentHp === defender.maxHp &&
    applied >= defender.currentHp &&
    defender.maxHp > 1 &&
    !options?.isBasicStrike
  ) {
    applied = defender.currentHp - 1;
    sturdyTriggered = true;
  }

  defender.currentHp -= applied;
  defender.hitFlashTimer = options?.isBasicStrike ? 0.14 : 0.22;
  attacker.damageDealt += applied;

  if (sturdyTriggered) {
    pushFloatingText(
      state,
      defenderFighter.along,
      defenderFighter.across - 44,
      '¡Robustez!',
      '#facc15',
      true,
    );
    pushLog(state, `¡${defender.speciesName} resistió el golpe gracias a Robustez!`, 'status');
  } else if (defAbility.triggeredAbility && !options?.isBasicStrike) {
    pushFloatingText(
      state,
      defenderFighter.along,
      defenderFighter.across - 44,
      `¡${defAbility.triggeredAbility}!`,
      '#93c5fd',
    );
  } else if (offAbility.triggeredAbility && !options?.isBasicStrike) {
    pushFloatingText(
      state,
      attackerFighter.along,
      attackerFighter.across - 34,
      `¡${offAbility.triggeredAbility}!`,
      '#fde047',
    );
  }

  const isHeavyHit =
    !options?.isBasicStrike &&
    (eff >= 2 || isCrit || applied >= Math.max(18, defender.maxHp * 0.26));
  const impactWeight: BattleVisualEffect['impactWeight'] = isCrit
    ? 'critical'
    : isHeavyHit
      ? 'heavy'
      : 'light';

  pushEffect(state, {
    kind: 'hit',
    type: move.type,
    fromAlong: defenderFighter.along,
    fromAcross: defenderFighter.across,
    toAlong: defenderFighter.along,
    toAcross: defenderFighter.across,
    radius: isCrit ? 34 : eff >= 2 ? 30 : options?.isBasicStrike ? 14 : 20,
    duration: isHeavyHit ? 0.36 : 0.28,
    impactWeight,
  });

  if (isHeavyHit) {
    pushEffect(state, {
      kind: 'shockwave',
      type: move.type,
      fromAlong: defenderFighter.along,
      fromAcross: defenderFighter.across,
      toAlong: defenderFighter.along,
      toAcross: defenderFighter.across,
      radius: isCrit ? 52 : 40,
      duration: 0.32,
      impactWeight,
    });
  }

  const dmgColor = isCrit
    ? '#fb923c'
    : eff >= 4
      ? '#fb923c'
      : eff >= 2
        ? '#fde047'
        : eff < 1
          ? '#94a3b8'
          : '#ffffff';
  pushFloatingText(
    state,
    defenderFighter.along,
    defenderFighter.across - 14,
    `-${applied}${isCrit ? '!' : ''}`,
    dmgColor,
    eff >= 2 || isCrit,
  );

  if (isCrit) {
    pushFloatingText(
      state,
      defenderFighter.along,
      defenderFighter.across - 34,
      '¡CRÍTICO!',
      '#fb923c',
      true,
    );
  } else if (!options?.isBasicStrike && eff >= 2) {
    pushFloatingText(
      state,
      defenderFighter.along,
      defenderFighter.across - 32,
      eff >= 4 ? '¡×4 BRUTAL!' : '¡Súper eficaz!',
      '#facc15',
    );
  } else if (!options?.isBasicStrike && eff < 1) {
    pushFloatingText(
      state,
      defenderFighter.along,
      defenderFighter.across - 32,
      'No muy eficaz',
      '#cbd5e1',
    );
  }

  if (typeof move.drainPercent === 'number' && move.drainPercent !== 0 && applied > 0) {
    if (move.drainPercent > 0 && !attacker.fainted) {
      const healed = Math.max(1, Math.round((applied * move.drainPercent) / 100));
      const actualHeal = Math.min(attacker.maxHp - attacker.currentHp, healed);
      if (actualHeal > 0) {
        attacker.currentHp += actualHeal;
        pushFloatingText(state, attackerFighter.along, attackerFighter.across - 18, `+${actualHeal}`, '#4ade80');
      }
    } else if (
      move.drainPercent < 0 &&
      !attacker.fainted &&
      !isImmuneToRecoil(attacker.ability)
    ) {
      const recoil = Math.max(1, Math.round((applied * Math.abs(move.drainPercent)) / 100));
      attacker.currentHp = Math.max(0, attacker.currentHp - recoil);
      attacker.hitFlashTimer = 0.16;
      pushFloatingText(state, attackerFighter.along, attackerFighter.across - 18, `-${recoil}`, '#fb7185');
      if (attacker.currentHp <= 0) {
        handlePokemonFainted(state, attackerSide, defender);
      }
    }
  }

  // Reacciones de contacto (Piel Tosca, Punta Acero, Cuerpo Llama, Electricidad Estática, Punto Tóxico)
  if (options?.isContact && !options?.isBasicStrike && applied > 0 && !attacker.fainted) {
    const contactReaction = getContactAbilityReaction(defender.ability);
    if (contactReaction) {
      if (contactReaction.recoilFraction && !isImmuneToIndirectDamage(attacker.ability)) {
        const contactDmg = Math.max(1, Math.floor(attacker.maxHp * contactReaction.recoilFraction));
        attacker.currentHp = Math.max(0, attacker.currentHp - contactDmg);
        attacker.hitFlashTimer = 0.16;
        pushFloatingText(
          state,
          attackerFighter.along,
          attackerFighter.across - 24,
          `-${contactDmg} (${contactReaction.ability})`,
          '#fb7185',
        );
        pushLog(
          state,
          `¡${contactReaction.ability} de ${defender.speciesName} hirió a ${attacker.speciesName}!`,
          'status',
        );
        if (attacker.currentHp <= 0) {
          handlePokemonFainted(state, attackerSide, defender);
        }
      }
      if (
        contactReaction.inflictStatus &&
        contactReaction.statusChance &&
        !attacker.fainted &&
        attacker.status === null &&
        rng.next() < contactReaction.statusChance
      ) {
        applyStatusAilment(state, attacker, attackerFighter, contactReaction.inflictStatus, rng);
        if (attacker.status === contactReaction.inflictStatus) {
          pushLog(
            state,
            `¡${contactReaction.ability} de ${defender.speciesName} afectó a ${attacker.speciesName}!`,
            'status',
          );
        }
      }
    }
  }

  if (defender.currentHp > 0) {
    if (move.ailment && move.ailmentChance && rng.next() * 100 <= move.ailmentChance) {
      applyStatusAilment(state, defender, defenderFighter, move.ailment, rng);
    }
    if (move.statChange && rng.next() * 100 <= move.statChange.chance) {
      const scTarget = move.statChange.target === 'self' ? attacker : defender;
      const scFighter = move.statChange.target === 'self' ? attackerFighter : defenderFighter;
      applyStatChange(state, scTarget, scFighter, move.statChange.stat, move.statChange.change);
    }
  }

  const effText = eff >= 2 ? ' (¡Súper eficaz!)' : eff < 1 ? ' (No muy eficaz)' : '';
  pushLog(
    state,
    `${attacker.speciesName} usó ${move.name}: -${applied} PS${effText}`,
    eff >= 2 ? 'effective' : attackerSide === 'player' ? 'player' : 'enemy',
  );

  if (defender.currentHp <= 0 && !options?.deferDefenderKo) {
    const defenderSide: BattleSide = attackerSide === 'player' ? 'enemy' : 'player';
    handlePokemonFainted(state, defenderSide, attacker);
  }
}

function executeStatusMove(
  state: BattleSimulationState,
  attackerSide: BattleSide,
  attacker: BattleTeamMember,
  attackerFighter: BattleFighterRuntime,
  defender: BattleTeamMember,
  defenderFighter: BattleFighterRuntime,
  move: MoveDefinition,
  rng: Rng,
): void {
  if (move.archetype2D === 'heal') {
    attacker.healUses += 1;
    const pct = move.healPercent ?? 50;
    const healAmt = Math.max(1, Math.round((attacker.maxHp * pct) / 100));
    const applied = Math.min(attacker.maxHp - attacker.currentHp, healAmt);
    attacker.currentHp += applied;
    pushEffect(state, {
      kind: 'heal',
      type: move.type,
      fromAlong: attackerFighter.along,
      fromAcross: attackerFighter.across,
      toAlong: attackerFighter.along,
      toAcross: attackerFighter.across,
      radius: 30,
      duration: 0.6,
    });
    pushFloatingText(state, attackerFighter.along, attackerFighter.across - 20, `+${applied} PS`, '#4ade80', true);
    pushLog(state, `${attacker.speciesName} usó ${move.name} y recuperó ${applied} PS.`, attackerSide);
    return;
  }

  const spec = resolveEffectiveStatusSpec(move);
  if (spec.role === 'weather' && spec.weatherKind) {
    setBattleWeather(
      state,
      spec.weatherKind,
      attackerSide,
      `${attacker.speciesName} usó ${move.name}`,
    );
    pushFloatingText(
      state,
      attackerFighter.along,
      attackerFighter.across - 24,
      `¡${BATTLE_WEATHER_META[spec.weatherKind].name}!`,
      BATTLE_WEATHER_META[spec.weatherKind].color,
      true,
    );
    return;
  }
  if (spec.role === 'buff_self') {
    if (spec.resetsAllStages) {
      for (const k of ['atk', 'def', 'spa', 'spd', 'spe'] as const) {
        attacker.statStages[k] = 0;
        defender.statStages[k] = 0;
      }
      pushFloatingText(state, attackerFighter.along, attackerFighter.across - 20, 'Stats reiniciados', '#cbd5e1');
    } else {
      for (const ch of spec.changes) {
        const scTarget = ch.target === 'self' ? attacker : defender;
        const scFighter = ch.target === 'self' ? attackerFighter : defenderFighter;
        applyStatChange(state, scTarget, scFighter, ch.stat, ch.change);
      }
    }
    pushEffect(state, {
      kind: 'buff',
      type: move.type,
      fromAlong: attackerFighter.along,
      fromAcross: attackerFighter.across,
      toAlong: attackerFighter.along,
      toAcross: attackerFighter.across,
      radius: 30,
      duration: 0.55,
    });
    pushLog(state, `${attacker.speciesName} usó ${move.name}.`, attackerSide);
    return;
  }

  if (move.accuracy !== null && move.accuracy < 100 && rng.next() * 100 > move.accuracy) {
    pushFloatingText(state, defenderFighter.along, defenderFighter.across - 16, '¡Falló!', '#cbd5e1');
    pushLog(state, `${attacker.speciesName} usó ${move.name}, pero falló.`, attackerSide);
    return;
  }

  pushEffect(state, {
    kind: 'debuff',
    type: move.type,
    fromAlong: defenderFighter.along,
    fromAcross: defenderFighter.across,
    toAlong: defenderFighter.along,
    toAcross: defenderFighter.across,
    radius: 30,
    duration: 0.5,
  });

  if (move.ailment) {
    applyStatusAilment(state, defender, defenderFighter, move.ailment, rng);
  }
  for (const ch of spec.changes) {
    const scTarget = ch.target === 'self' ? attacker : defender;
    const scFighter = ch.target === 'self' ? attackerFighter : defenderFighter;
    applyStatChange(state, scTarget, scFighter, ch.stat, ch.change);
  }
  pushLog(state, `${attacker.speciesName} usó ${move.name} sobre ${defender.speciesName}.`, attackerSide);
}

function scoreReserveForSwitch(
  candidate: BattleTeamMember,
  opponent: BattleTeamMember,
): number {
  if (candidate.fainted || candidate.currentHp <= 0) return -9999;
  const offBest = getBestOffensiveMultiplier(candidate, opponent);
  const defWorst = Math.max(0.25, getBestOffensiveMultiplier(opponent, candidate));
  const hpRatio = candidate.currentHp / candidate.maxHp;
  return offBest * 40 - defWorst * 28 + hpRatio * 20;
}

function pickBestReserveIndex(
  team: BattleTeamMember[],
  excludeIndex: number,
  opponent: BattleTeamMember,
): number {
  let bestIdx = -1;
  let bestScore = -9999;
  for (let i = 0; i < team.length; i += 1) {
    if (i === excludeIndex) continue;
    const mon = team[i];
    if (mon.fainted || mon.currentHp <= 0) continue;
    const score = scoreReserveForSwitch(mon, opponent);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function beginSwitchAnimation(
  state: BattleSimulationState,
  side: BattleSide,
  newIndex: number,
  reason: 'ko' | 'tactical',
): void {
  const team = side === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = side === 'player' ? state.playerActive : state.enemyActive;
  const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
  const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;

  const prev = team[fighter.memberIndex];
  if (prev) {
    prev.statStages = createZeroStatStages();
    prev.confusionTimer = 0;
    prev.flinchTimer = 0;
  }

  const next = team[newIndex];
  const destAlong = side === 'player' ? PLAYER_START_ALONG : ENEMY_START_ALONG;
  const destAcross = BATTLE_ARENA_ACROSS / 2;

  fighter.dash = null;
  fighter.beamTelegraph = null;
  fighter.pulseTelegraph = null;
  fighter.buffCast = null;
  fighter.blinkState = null;
  fighter.coneState = null;
  fighter.evadeDashTimer = 0;
  fighter.rechargeTimer = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.switchAnim = {
    prevMemberIndex: fighter.memberIndex,
    nextMemberIndex: newIndex,
    reason,
    elapsed: 0,
    duration: BATTLE_SWITCH_ANIM_SECONDS,
    fromAlong: fighter.along,
    fromAcross: fighter.across,
    toAlong: destAlong,
    toAcross: destAcross,
    swapped: false,
  };
  fighter.switchCooldown = BATTLE_VOLUNTARY_SWITCH_COOLDOWN;
  if (reason === 'tactical') {
    const oppMon = oppTeam[oppFighter.memberIndex];
    fighter.switchedAgainstEnemyUid = oppMon?.uid ?? null;
  } else {
    fighter.switchedAgainstEnemyUid = null;
  }

  const label =
    reason === 'tactical'
      ? `¡Relevo táctico! Entra ${next.speciesName}.`
      : `¡Adelante, ${next.speciesName}!`;
  pushLog(state, label, side);
}

function finalizeBattle(
  state: BattleSimulationState,
  winner: BattleSide,
  reason: BattleOutcome['reason'],
): void {
  if (state.finished) return;
  state.finished = true;
  state.outcome = {
    winner,
    reason,
    elapsedSeconds: state.elapsed,
    playerResults: state.playerTeam.map((m) => ({
      uid: m.uid,
      speciesId: m.speciesId,
      speciesName: m.speciesName,
      maxHp: m.maxHp,
      hpRemaining: Math.max(0, m.currentHp),
      fainted: m.fainted || m.currentHp <= 0,
      damageDealt: m.damageDealt,
      kos: m.kos,
    })),
    enemyRemainingCount: state.enemyTeam.filter((m) => !m.fainted && m.currentHp > 0).length,
    enemyTotalCount: state.enemyTeam.length,
  };
}

function handlePokemonFainted(
  state: BattleSimulationState,
  faintedSide: BattleSide,
  killer: BattleTeamMember | null,
): void {
  const team = faintedSide === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = faintedSide === 'player' ? state.playerActive : state.enemyActive;
  const oppTeam = faintedSide === 'player' ? state.enemyTeam : state.playerTeam;
  const oppFighter = faintedSide === 'player' ? state.enemyActive : state.playerActive;

  const mon = team[fighter.memberIndex];
  if (!mon || mon.fainted) return;

  mon.currentHp = 0;
  mon.fainted = true;
  fighter.dash = null;
  fighter.beamTelegraph = null;
  fighter.pulseTelegraph = null;
  fighter.buffCast = null;
  fighter.blinkState = null;
  fighter.coneState = null;
  fighter.evadeDashTimer = 0;
  fighter.rechargeTimer = 0;
  if (killer && killer !== mon) {
    killer.kos += 1;
  }

  pushFloatingText(state, fighter.along, fighter.across - 24, '¡KO!', '#f43f5e', true);
  pushLog(state, `¡${mon.speciesName} se ha debilitado!`, 'ko');

  const oppMon = oppTeam[oppFighter.memberIndex];
  const nextIdx = pickBestReserveIndex(team, fighter.memberIndex, oppMon);
  if (nextIdx === -1) {
    const winner: BattleSide = faintedSide === 'player' ? 'enemy' : 'player';
    finalizeBattle(state, winner, 'all_fainted');
    return;
  }

  beginSwitchAnimation(state, faintedSide, nextIdx, 'ko');
}

function maybePerformTacticalSwitch(state: BattleSimulationState, side: BattleSide): boolean {
  const team = side === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = side === 'player' ? state.playerActive : state.enemyActive;
  const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
  const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;

  if (
    fighter.switchCooldown > 0 ||
    fighter.dash ||
    fighter.beamTelegraph ||
    fighter.pulseTelegraph ||
    fighter.blinkState ||
    fighter.coneState ||
    fighter.switchAnim
  ) {
    return false;
  }

  const active = team[fighter.memberIndex];
  const opponent = oppTeam[oppFighter.memberIndex];
  if (!active || active.fainted || !opponent || opponent.fainted || oppFighter.switchAnim) {
    return false;
  }

  if (fighter.switchedAgainstEnemyUid === opponent.uid) return false;

  const myOffense = getBestOffensiveMultiplier(active, opponent);
  const oppOffense = getBestOffensiveMultiplier(opponent, active);

  const severeDisadvantage = oppOffense >= 4 || (oppOffense >= 2 && myOffense < 1);
  if (!severeDisadvantage) return false;

  const bestIdx = pickBestReserveIndex(team, fighter.memberIndex, opponent);
  if (bestIdx === -1) return false;

  const candidate = team[bestIdx];
  const candOppOffense = getBestOffensiveMultiplier(opponent, candidate);
  const candMyOffense = getBestOffensiveMultiplier(candidate, opponent);
  if (candOppOffense <= 0.5 && candMyOffense >= 1) {
    beginSwitchAnimation(state, side, bestIdx, 'tactical');
    return true;
  }
  return false;
}

function tickCooldownsAndStatus(
  state: BattleSimulationState,
  side: BattleSide,
  dt: number,
): void {
  const team = side === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = side === 'player' ? state.playerActive : state.enemyActive;
  const mon = team[fighter.memberIndex];

  if (fighter.castBanner) {
    fighter.castBanner.timer += dt;
    if (fighter.castBanner.timer >= fighter.castBanner.duration) {
      fighter.castBanner = null;
    }
  }

  if (!mon || mon.fainted) return;

  for (let i = 0; i < mon.moveCooldowns.length; i += 1) {
    if (mon.moveCooldowns[i] > 0) {
      mon.moveCooldowns[i] = Math.max(0, mon.moveCooldowns[i] - dt);
    }
  }

  if (mon.hitFlashTimer > 0) mon.hitFlashTimer = Math.max(0, mon.hitFlashTimer - dt);
  if (mon.flinchTimer > 0) mon.flinchTimer = Math.max(0, mon.flinchTimer - dt);
  if (mon.confusionTimer > 0) mon.confusionTimer = Math.max(0, mon.confusionTimer - dt);

  // Habilidad Impulso (+1 Vel cada 4,5 s en combate)
  if (mon.ability === 'Impulso' && !fighter.switchAnim && mon.statStages.spe < 6) {
    mon.speedBoostTimer += dt;
    if (mon.speedBoostTimer >= 4.5) {
      mon.speedBoostTimer -= 4.5;
      applyStatChange(state, mon, fighter, 'spe', 1);
      pushFloatingText(state, fighter.along, fighter.across - 34, '¡Impulso!', '#38bdf8');
      pushLog(state, `¡Impulso aumentó la Velocidad de ${mon.speciesName}!`, 'status');
    }
  }

  if (!mon.status || fighter.switchAnim) return;

  mon.statusTimer -= dt;
  if (mon.status === 'sleep' || mon.status === 'freeze') {
    if (mon.statusTimer <= 0) {
      const wasSleep = mon.status === 'sleep';
      mon.status = null;
      mon.statusTimer = 0;
      pushLog(
        state,
        wasSleep ? `${mon.speciesName} se ha despertado.` : `${mon.speciesName} se descongeló.`,
        'status',
      );
    }
    return;
  }

  if (
    (mon.status === 'burn' || mon.status === 'poison' || mon.status === 'bad_poison') &&
    mon.statusTimer <= 0
  ) {
    mon.statusTimer = 3.0;
    if (isImmuneToIndirectDamage(mon.ability)) {
      return;
    }
    let frac = mon.status === 'burn' ? 1 / 16 : 1 / 8;
    if (mon.status === 'bad_poison') {
      mon.badPoisonTicks = Math.min(6, mon.badPoisonTicks + 1);
      frac = mon.badPoisonTicks / 16;
    }
    const dotDmg = Math.max(1, Math.floor(mon.maxHp * frac));
    mon.currentHp = Math.max(0, mon.currentHp - dotDmg);
    mon.hitFlashTimer = 0.16;
    pushFloatingText(
      state,
      fighter.along,
      fighter.across - 16,
      `-${dotDmg}`,
      mon.status === 'burn' ? '#fb923c' : '#c084fc',
    );
    if (mon.currentHp <= 0) {
      const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
      const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;
      handlePokemonFainted(state, side, oppTeam[oppFighter.memberIndex] ?? null);
    }
  }
}

function launchMove(
  state: BattleSimulationState,
  side: BattleSide,
  fighter: BattleFighterRuntime,
  mon: BattleTeamMember,
  oppFighter: BattleFighterRuntime,
  oppMon: BattleTeamMember,
  move: MoveDefinition,
  moveIndex: number,
  rng: Rng,
): void {
  if (moveIndex >= 0) {
    if (mon.ppRemaining[moveIndex] > 0) {
      mon.ppRemaining[moveIndex] -= 1;
    }
    mon.moveCooldowns[moveIndex] = getPerMoveCooldownSeconds(mon, move);
  }
  fighter.globalCooldown = getGlobalActionCooldown(mon);

  if (mon.status === 'paralysis' && rng.next() < 0.25) {
    pushFloatingText(state, fighter.along, fighter.across - 18, '¡Paralizado!', '#fde047');
    pushLog(state, `${mon.speciesName} está paralizado y no pudo moverse.`, 'status');
    return;
  }
  if (mon.confusionTimer > 0 && rng.next() < 0.3) {
    const selfDmg = Math.max(1, Math.floor(mon.maxHp * 0.08));
    mon.currentHp = Math.max(0, mon.currentHp - selfDmg);
    mon.hitFlashTimer = 0.16;
    pushFloatingText(state, fighter.along, fighter.across - 18, `-${selfDmg} (Conf.)`, '#f0abfc');
    pushLog(state, `¡${mon.speciesName} está tan confuso que se hirió a sí mismo!`, 'status');
    if (mon.currentHp <= 0) {
      handlePokemonFainted(state, side, oppMon);
    }
    return;
  }

  // Banner claro con el nombre del movimiento sobre el lanzador
  fighter.castBanner = {
    text: `¡${move.name}!`,
    type: move.type,
    timer: 0,
    duration: 0.85,
  };

  const aiDifficulty = getSideAiDifficulty(state, side);
  const resolvedPattern = resolveBattleAttackPattern(move);
  const archetype: MoveArchetype2D = resolvedPattern.effectiveArchetype2D;

  // 0) Zonas persistentes / hazards en el suelo (incluye Trampa Rocas, Púas, Giro Fuego, Torbellino...)
  if (resolvedPattern.pattern === 'ground_hazard') {
    const aim = computeLeadAimTarget(
      fighter.along,
      fighter.across,
      oppFighter.along,
      oppFighter.across,
      oppFighter.vx,
      oppFighter.vy,
      240,
      aiDifficulty,
      ARENA_MARGIN_ALONG + 16,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG - 16,
      ARENA_MARGIN_ACROSS + 16,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS - 16,
    );
    spawnGroundHazard(state, {
      side,
      attackerMemberIndex: fighter.memberIndex,
      move,
      along: aim.along,
      across: aim.across,
      radius: resolvedPattern.hazardRadius ?? 48,
      duration: resolvedPattern.hazardDuration ?? 5.0,
      tickInterval: resolvedPattern.hazardTickInterval ?? 0.72,
      damageScale: resolvedPattern.damageScale,
      slowFactor: resolvedPattern.hazardSlowFactor ?? 0.85,
    });
    pushEffect(state, {
      kind: 'shockwave',
      type: move.type,
      fromAlong: aim.along,
      fromAcross: aim.across,
      toAlong: aim.along,
      toAcross: aim.across,
      radius: (resolvedPattern.hazardRadius ?? 48) * 0.9,
      duration: 0.3,
    });
    pushLog(state, `${mon.speciesName} desplegó ${move.name} en la arena.`, side);
    return;
  }

  if (move.category === 'status') {
    const statusSpec = resolveEffectiveStatusSpec(move);
    if (statusSpec.role === 'heal') {
      executeStatusMove(state, side, mon, fighter, oppMon, oppFighter, move, rng);
      return;
    }
    if (statusSpec.role === 'weather') {
      fighter.buffCast = {
        move,
        moveIndex,
        elapsed: 0,
        duration: 0.55,
      };
      return;
    }
    if (statusSpec.role === 'buff_self') {
      // El buff inmoviliza brevemente al lanzador mientras concentra energía (riesgo táctico real)
      const isChargeMove = CHARGE_MOVE_SLUGS.has(move.slug);
      fighter.buffCast = {
        move,
        moveIndex,
        elapsed: 0,
        duration: isChargeMove ? BATTLE_CHARGE_MOVE_SECONDS : 0.65,
      };
      if (isChargeMove) {
        pushFloatingText(state, fighter.along, fighter.across - 24, '¡Cargando!', '#fef08a');
      }
      return;
    }
    if (statusSpec.role === 'debuff_target') {
      // Los debuffs viajan como proyectil estilizado esquivable a distancia media/larga
      const projSpeed = 215;
      const dx = oppFighter.along - fighter.along;
      const dy = oppFighter.across - fighter.across;
      const dist = Math.max(1, Math.hypot(dx, dy));
      pushProjectileCapped(state, {
        id: state.nextEntityId++,
        side,
        attackerMemberIndex: fighter.memberIndex,
        move,
        along: fighter.along + (dx / dist) * (fighter.radius + 8),
        across: fighter.across + (dy / dist) * (fighter.radius + 8),
        vx: (dx / dist) * projSpeed,
        vy: (dy / dist) * projSpeed,
        radius: 11,
        age: 0,
        maxLife: 3.0,
        isDebuff: true,
      });
      return;
    }
    return;
  }

  // 1) Saltos / inmersiones / blink agresivo (`Excavar`, `Buceo`, `Vuelo`, `Golpe Fantasma`, `Ataque Rápido`...)
  if (resolvedPattern.pattern === 'blink_strike') {
    const style = resolvedPattern.blinkStyle ?? 'quick';
    fighter.blinkState = {
      move,
      moveIndex,
      style,
      originAlong: fighter.along,
      originAcross: fighter.across,
      targetAlong: oppFighter.along,
      targetAcross: oppFighter.across,
      elapsed: 0,
      duration: resolvedPattern.blinkDuration ?? 0.7,
      reappeared: false,
      damageScale: resolvedPattern.damageScale,
    };
    pushEffect(state, {
      kind: 'blink_vanish',
      type: move.type,
      fromAlong: fighter.along,
      fromAcross: fighter.across,
      toAlong: fighter.along,
      toAcross: fighter.across,
      radius: 26,
      duration: 0.28,
    });
    return;
  }

  // 2) Conos / alientos continuos (`Lanzallamas`, `Dragoaliento`, `Rayo Hielo`, `Ventisca`...)
  if (resolvedPattern.pattern === 'cone_breath') {
    const angle = Math.atan2(oppFighter.across - fighter.across, oppFighter.along - fighter.along);
    fighter.coneState = {
      move,
      moveIndex,
      angle,
      range: resolvedPattern.coneRange ?? 185,
      spreadRad: resolvedPattern.spreadRad ?? 0.44,
      elapsed: 0,
      duration: resolvedPattern.coneDuration ?? 0.78,
      ticksApplied: 0,
      totalTicks: resolvedPattern.coneTicks ?? 3,
      damageScale: resolvedPattern.damageScale,
    };
    return;
  }

  // 3) Ráfagas / abanicos multi-proyectil (`Bala Semilla`, `Pedrada`, `Pin Misil`, `Rapidez`, `Viento Hielo`...)
  if (resolvedPattern.pattern === 'fan_barrage') {
    const projSpeed = 185;
    const aim = computeLeadAimTarget(
      fighter.along,
      fighter.across,
      oppFighter.along,
      oppFighter.across,
      oppFighter.vx,
      oppFighter.vy,
      projSpeed,
      aiDifficulty,
      ARENA_MARGIN_ALONG,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
      ARENA_MARGIN_ACROSS,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
    );
    const baseAngle = Math.atan2(aim.across - fighter.across, aim.along - fighter.along);
    const count = resolvedPattern.fanCount ?? 3;
    const spread = resolvedPattern.spreadRad ?? 0.38;
    for (let i = 0; i < count; i += 1) {
      const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
      const a = baseAngle + frac * spread * 2;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      pushProjectileCapped(state, {
        id: state.nextEntityId++,
        side,
        attackerMemberIndex: fighter.memberIndex,
        move,
        along: fighter.along + ux * (fighter.radius + 8),
        across: fighter.across + uy * (fighter.radius + 8),
        vx: ux * projSpeed,
        vy: uy * projSpeed,
        radius: 8,
        age: 0,
        maxLife: 2.7,
        damageScale: resolvedPattern.damageScale,
        patternTag: 'fan',
      });
    }
    return;
  }

  // 4) Proyectiles teledirigidos suaves (`Esfera Aural`, `Onda Voltio`, `Bola Sombra`...)
  if (resolvedPattern.pattern === 'homing_orb') {
    const projSpeed = 158;
    const dx = oppFighter.along - fighter.along;
    const dy = oppFighter.across - fighter.across;
    const dist = Math.max(1, Math.hypot(dx, dy));
    pushProjectileCapped(state, {
      id: state.nextEntityId++,
      side,
      attackerMemberIndex: fighter.memberIndex,
      move,
      along: fighter.along + (dx / dist) * (fighter.radius + 8),
      across: fighter.across + (dy / dist) * (fighter.radius + 8),
      vx: (dx / dist) * projSpeed,
      vy: (dy / dist) * projSpeed,
      radius: 10,
      age: 0,
      maxLife: 3.3,
      damageScale: resolvedPattern.damageScale,
      homingTurnRate: resolvedPattern.homingTurnRate ?? 2.35,
      patternTag: 'homing',
    });
    return;
  }

  // 5) Boomerang (`Huesomerang`, `Tajo Aéreo`, `Hoja Aguda`, `Doble Golpe`...)
  if (resolvedPattern.pattern === 'boomerang') {
    const projSpeed = 205;
    const aim = computeLeadAimTarget(
      fighter.along,
      fighter.across,
      oppFighter.along,
      oppFighter.across,
      oppFighter.vx,
      oppFighter.vy,
      projSpeed,
      aiDifficulty,
      ARENA_MARGIN_ALONG,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
      ARENA_MARGIN_ACROSS,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
    );
    const dx = aim.along - fighter.along;
    const dy = aim.across - fighter.across;
    const dist = Math.max(1, Math.hypot(dx, dy));
    pushProjectileCapped(state, {
      id: state.nextEntityId++,
      side,
      attackerMemberIndex: fighter.memberIndex,
      move,
      along: fighter.along + (dx / dist) * (fighter.radius + 8),
      across: fighter.across + (dy / dist) * (fighter.radius + 8),
      vx: (dx / dist) * projSpeed,
      vy: (dy / dist) * projSpeed,
      radius: 10,
      age: 0,
      maxLife: 2.8,
      damageScale: resolvedPattern.damageScale,
      isBoomerang: true,
      boomerangReturnTime: resolvedPattern.boomerangReturnTime ?? 0.85,
      returning: false,
      hitOnOutbound: false,
      hitOnReturn: false,
      patternTag: 'boomerang',
    });
    return;
  }

  if (archetype === 'melee_dash') {
    const weatherKind = state.weather?.kind ?? null;
    const chargeBypassed = isChargeBypassedByWeather(weatherKind, move.slug);
    const isChargeMove = CHARGE_MOVE_SLUGS.has(move.slug) && !chargeBypassed;
    fighter.dash = {
      move,
      moveIndex,
      targetAlong: oppFighter.along,
      targetAcross: oppFighter.across,
      elapsed: 0,
      duration: 0.48,
      ...(isChargeMove ? { chargeDuration: BATTLE_CHARGE_MOVE_SECONDS } : {}),
      hitApplied: false,
    };
    if (isChargeMove) {
      pushFloatingText(state, fighter.along, fighter.across - 24, '¡Cargando!', '#fef08a');
    } else if (chargeBypassed) {
      pushFloatingText(state, fighter.along, fighter.across - 24, '¡Sol Intenso!', '#fbbf24');
    }
    return;
  }

  if (archetype === 'beam') {
    const weatherKind = state.weather?.kind ?? null;
    const chargeBypassed = isChargeBypassedByWeather(weatherKind, move.slug);
    const isChargeMove = CHARGE_MOVE_SLUGS.has(move.slug) && !chargeBypassed;
    fighter.beamTelegraph = {
      move,
      moveIndex,
      targetAlong: oppFighter.along,
      targetAcross: oppFighter.across,
      elapsed: 0,
      duration: isChargeMove ? BATTLE_CHARGE_MOVE_SECONDS : 0.34,
    };
    if (isChargeMove) {
      pushFloatingText(state, fighter.along, fighter.across - 24, '¡Cargando energía!', '#fef08a');
    } else if (chargeBypassed) {
      pushFloatingText(state, fighter.along, fighter.across - 24, '¡Sol Intenso!', '#fbbf24');
    }
    return;
  }

  if (archetype === 'aoe_pulse') {
    fighter.pulseTelegraph = {
      move,
      moveIndex,
      radius: 122,
      elapsed: 0,
      duration: 0.22,
    };
    return;
  }

  // projectile estándar con lead aiming escalado por dificultad
  const projSpeed = 172;
  const aim = computeLeadAimTarget(
    fighter.along,
    fighter.across,
    oppFighter.along,
    oppFighter.across,
    oppFighter.vx,
    oppFighter.vy,
    projSpeed,
    aiDifficulty,
    ARENA_MARGIN_ALONG,
    BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
    ARENA_MARGIN_ACROSS,
    BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
  );
  const dx = aim.along - fighter.along;
  const dy = aim.across - fighter.across;
  const dist = Math.max(1, Math.hypot(dx, dy));
  pushProjectileCapped(state, {
    id: state.nextEntityId++,
    side,
    attackerMemberIndex: fighter.memberIndex,
    move,
    along: fighter.along + (dx / dist) * (fighter.radius + 8),
    across: fighter.across + (dy / dist) * (fighter.radius + 8),
    vx: (dx / dist) * projSpeed,
    vy: (dy / dist) * projSpeed,
    radius: 10,
    age: 0,
    maxLife: 3.4,
  });
  if (RECHARGE_MOVE_SLUGS.has(move.slug)) {
    fighter.rechargeTimer = BATTLE_RECHARGE_MOVE_SECONDS;
    pushFloatingText(state, fighter.along, fighter.across - 24, '¡Recargando!', '#94a3b8');
  }
}

/**
 * Calcula un vector de esquiva perpendicular ante proyectiles en rumbo de colisión
 * o rayos en telegráfico, priorizando alejarse de los bordes de la arena.
 */
function computeActiveEvadeVector(
  state: BattleSimulationState,
  side: BattleSide,
  fighter: BattleFighterRuntime,
  oppFighter: BattleFighterRuntime,
): { along: number; across: number } | null {
  // 1) Telegráfico de rayo rival apuntando cerca de nosotros
  if (oppFighter.beamTelegraph) {
    const bdx = oppFighter.beamTelegraph.targetAlong - oppFighter.along;
    const bdy = oppFighter.beamTelegraph.targetAcross - oppFighter.across;
    const blen = Math.max(1, Math.hypot(bdx, bdy));
    const ux = bdx / blen;
    const uy = bdy / blen;
    const rx = fighter.along - oppFighter.along;
    const ry = fighter.across - oppFighter.across;
    const perp = rx * -uy + ry * ux;
    if (Math.abs(perp) < fighter.radius + 36) {
      const cand1A = -uy;
      const cand1C = ux;
      const cand2A = uy;
      const cand2C = -ux;
      // Elegir la dirección que ya nos aleja del rayo (sin oscilar al cruzar el centro)
      const inBounds = (ca: number, cc: number) => {
        const na = fighter.along + ca * 52;
        const nc = fighter.across + cc * 52;
        return (
          na >= ARENA_MARGIN_ALONG + 8 &&
          na <= BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG - 8 &&
          nc >= ARENA_MARGIN_ACROSS + 8 &&
          nc <= BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS - 8
        );
      };
      const ok1 = inBounds(cand1A, cand1C);
      const ok2 = inBounds(cand2A, cand2C);
      const preferCand1 = Math.abs(perp) >= 3 ? perp >= 0 : fighter.strafeDir >= 0;
      const useCand1 = preferCand1 ? ok1 || !ok2 : !ok2 && ok1;
      return useCand1
        ? { along: cand1A * 1.45, across: cand1C * 1.45 }
        : { along: cand2A * 1.45, across: cand2C * 1.45 };
    }
  }

  // 2) Proyectil rival en rumbo de colisión
  let mostUrgent: { proj: BattleProjectile; tti: number; perp: number } | null = null;
  for (const proj of state.projectiles) {
    if (proj.side === side) continue;
    const pSpeed = Math.hypot(proj.vx, proj.vy);
    if (pSpeed < 1) continue;
    const ux = proj.vx / pSpeed;
    const uy = proj.vy / pSpeed;
    const rx = fighter.along - proj.along;
    const ry = fighter.across - proj.across;
    const alongProj = rx * ux + ry * uy;
    if (alongProj <= 0) continue; // ya pasó de largo
    const perp = rx * -uy + ry * ux;
    if (Math.abs(perp) > fighter.radius + proj.radius + 26) continue;
    const tti = alongProj / pSpeed;
    if (tti > 1.8) continue;
    if (!mostUrgent || tti < mostUrgent.tti) {
      mostUrgent = { proj, tti, perp };
    }
  }

  if (mostUrgent) {
    const pSpeed = Math.max(1, Math.hypot(mostUrgent.proj.vx, mostUrgent.proj.vy));
    const ux = mostUrgent.proj.vx / pSpeed;
    const uy = mostUrgent.proj.vy / pSpeed;
    // cand1 apunta en el sentido +perp; cand2 en el sentido -perp
    const cand1A = -uy;
    const cand1C = ux;
    const cand2A = uy;
    const cand2C = -ux;

    const inBounds = (ca: number, cc: number) => {
      const nextA = fighter.along + ca * 52;
      const nextC = fighter.across + cc * 52;
      return (
        nextA >= ARENA_MARGIN_ALONG + 8 &&
        nextA <= BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG - 8 &&
        nextC >= ARENA_MARGIN_ACROSS + 8 &&
        nextC <= BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS - 8
      );
    };

    const ok1 = inBounds(cand1A, cand1C);
    const ok2 = inBounds(cand2A, cand2C);
    // Seguir el lado ya ganado (`perp`) o el `strafeDir` estable (jamás oscilar por `distCenter`)
    const preferCand1 =
      Math.abs(mostUrgent.perp) >= 3 ? mostUrgent.perp >= 0 : fighter.strafeDir >= 0;
    const useCand1 = preferCand1 ? ok1 || !ok2 : !ok2 && ok1;
    return useCand1
      ? { along: cand1A * 1.5, across: cand1C * 1.5 }
      : { along: cand2A * 1.5, across: cand2C * 1.5 };
  }

  return null;
}

function updateFighterMovementAndActions(
  state: BattleSimulationState,
  side: BattleSide,
  dt: number,
  rng: Rng,
): void {
  if (state.finished) return;

  const team = side === 'player' ? state.playerTeam : state.enemyTeam;
  const fighter = side === 'player' ? state.playerActive : state.enemyActive;
  const oppTeam = side === 'player' ? state.enemyTeam : state.playerTeam;
  const oppFighter = side === 'player' ? state.enemyActive : state.playerActive;

  // 0) Animación de cambio de Pokémon en curso (retorno -> Pokéball -> destello -> entrada)
  if (fighter.switchAnim) {
    const sw = fighter.switchAnim;
    sw.elapsed += dt;
    if (!sw.swapped && sw.elapsed >= sw.duration * 0.65) {
      sw.swapped = true;
      fighter.memberIndex = sw.nextMemberIndex;
      const nextMon = team[sw.nextMemberIndex];
      fighter.radius = nextMon?.isLarge ? 22 : 16;
      fighter.along = sw.toAlong;
      fighter.across = sw.toAcross;
      fighter.facingAlong = side === 'player' ? 1 : -1;
      fighter.facingAcross = 0;
      fighter.globalCooldown = 0.7;
      pushEffect(state, {
        kind: 'switch',
        type: nextMon?.types[0] ?? 'Normal',
        fromAlong: sw.toAlong,
        fromAcross: sw.toAcross,
        toAlong: sw.toAlong,
        toAcross: sw.toAcross,
        radius: 34,
        duration: 0.4,
      });
      if (nextMon) {
        pushFloatingText(state, sw.toAlong, sw.toAcross - 26, `¡${nextMon.speciesName}!`, '#fef08a');
        triggerEntryAbility(state, side);
      }
    }
    if (sw.elapsed >= sw.duration) {
      fighter.switchAnim = null;
    }
    return;
  }

  const mon = team[fighter.memberIndex];
  const oppMon = oppTeam[oppFighter.memberIndex];
  if (!mon || mon.fainted || !oppMon || oppMon.fainted) return;

  if (fighter.switchCooldown > 0) {
    fighter.switchCooldown = Math.max(0, fighter.switchCooldown - dt);
  }
  if (fighter.evadeDashCooldown > 0) {
    fighter.evadeDashCooldown = Math.max(0, fighter.evadeDashCooldown - dt);
  }
  if (fighter.basicAttackCooldown > 0) {
    fighter.basicAttackCooldown = Math.max(0, fighter.basicAttackCooldown - dt);
  }

  // Si el rival está cambiando de Pokémon, esperar en guardia sin desperdiciar ataques
  if (oppFighter.switchAnim) {
    fighter.vx = 0;
    fighter.vy = 0;
    return;
  }

  if (maybePerformTacticalSwitch(state, side)) {
    return;
  }

  if (mon.status === 'sleep' || mon.status === 'freeze' || mon.flinchTimer > 0) {
    fighter.vx = 0;
    fighter.vy = 0;
    return;
  }

  // 0a) Dash evasivo rápido en curso (afterimage + desplazamiento corto sin ataques)
  if (fighter.evadeDashTimer > 0) {
    fighter.evadeDashTimer = Math.max(0, fighter.evadeDashTimer - dt);
    const dashSpd = 315;
    fighter.vx = fighter.evadeDashAlong * dashSpd;
    fighter.vy = fighter.evadeDashAcross * dashSpd;
    fighter.along = clamp(
      fighter.along + fighter.vx * dt,
      ARENA_MARGIN_ALONG,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
    );
    fighter.across = clamp(
      fighter.across + fighter.vy * dt,
      ARENA_MARGIN_ACROSS,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
    );
    fighter.stepPhase += dt * 14;
    return;
  }

  // 0b) Recarga obligatoria tras ataques pesados (Hiperrayo, Gigaimpacto, Anillo Ígneo...)
  if (fighter.rechargeTimer > 0) {
    fighter.rechargeTimer = Math.max(0, fighter.rechargeTimer - dt);
    fighter.vx = 0;
    fighter.vy = 0;
    return;
  }

  // 0c) Salto / inmersión / blink en curso (`Excavar`, `Buceo`, `Vuelo`, `Golpe Fantasma`, `Ataque Rápido`...)
  if (fighter.blinkState) {
    const blink = fighter.blinkState;
    blink.elapsed += dt;
    fighter.vx = 0;
    fighter.vy = 0;
    // Seguir la posición del rival suavemente hasta el instante previo a reaparecer
    if (!blink.reappeared && blink.elapsed < blink.duration * 0.72) {
      blink.targetAlong = oppFighter.along;
      blink.targetAcross = oppFighter.across;
    }
    if (!blink.reappeared && blink.elapsed >= blink.duration * 0.85) {
      blink.reappeared = true;
      const dx = blink.targetAlong - blink.originAlong;
      const dy = blink.targetAcross - blink.originAcross;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const offset = fighter.radius + oppFighter.radius + 4;
      fighter.along = clamp(
        blink.targetAlong - (dx / dist) * offset,
        ARENA_MARGIN_ALONG,
        BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
      );
      fighter.across = clamp(
        blink.targetAcross - (dy / dist) * offset,
        ARENA_MARGIN_ACROSS,
        BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
      );
      fighter.facingAlong = dx / dist;
      fighter.facingAcross = dy / dist;

      pushEffect(state, {
        kind: 'blink_appear',
        type: blink.move.type,
        fromAlong: fighter.along,
        fromAcross: fighter.across,
        toAlong: oppFighter.along,
        toAcross: oppFighter.across,
        radius: 30,
        duration: 0.3,
      });

      const hitDist = Math.hypot(oppFighter.along - fighter.along, oppFighter.across - fighter.across);
      if (hitDist <= fighter.radius + oppFighter.radius + 36) {
        pushEffect(state, {
          kind: 'dash_slash',
          type: blink.move.type,
          fromAlong: fighter.along,
          fromAcross: fighter.across,
          toAlong: oppFighter.along,
          toAcross: oppFighter.across,
          radius: 30,
          duration: 0.28,
          meleeStyle: resolveMeleeVisualStyle(blink.move),
        });
        applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, blink.move, rng, {
          damageScale: blink.damageScale,
          isContact: true,
        });
      } else {
        pushFloatingText(state, oppFighter.along, oppFighter.across - 18, '¡Esquivó!', '#cbd5e1');
      }
    }
    if (blink.elapsed >= blink.duration) {
      fighter.blinkState = null;
    }
    return;
  }

  // 0d) Cono / aliento continuo en curso (`Lanzallamas`, `Dragoaliento`, `Rayo Hielo`, `Ventisca`...)
  if (fighter.coneState) {
    const cone = fighter.coneState;
    cone.elapsed += dt;
    fighter.vx = 0;
    fighter.vy = 0;

    // Giro suave hacia el objetivo para sentirse vivo pero esquivable lateralmente
    const targetAng = Math.atan2(oppFighter.across - fighter.across, oppFighter.along - fighter.along);
    let angDiff = targetAng - cone.angle;
    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
    const maxTurn = dt * 1.15;
    cone.angle += clamp(angDiff, -maxTurn, maxTurn);
    fighter.facingAlong = Math.cos(cone.angle);
    fighter.facingAcross = Math.sin(cone.angle);

    const nextTickAt = ((cone.ticksApplied + 1) / (cone.totalTicks + 0.5)) * cone.duration;
    if (cone.ticksApplied < cone.totalTicks && cone.elapsed >= nextTickAt) {
      cone.ticksApplied += 1;
      const rx = oppFighter.along - fighter.along;
      const ry = oppFighter.across - fighter.across;
      const d = Math.hypot(rx, ry);
      if (d <= cone.range + oppFighter.radius) {
        const oppAng = Math.atan2(ry, rx);
        let diff = oppAng - cone.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= cone.spreadRad + 0.14) {
          applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, cone.move, rng, {
            damageScale: cone.damageScale,
          });
        }
      }
    }

    if (cone.elapsed >= cone.duration) {
      fighter.coneState = null;
    }
    return;
  }

  // 1) Embestida cuerpo a cuerpo en curso (`melee_dash`)
  if (fighter.dash) {
    const dash = fighter.dash;
    const chargeDur = dash.chargeDuration ?? 0;
    if (dash.elapsed < chargeDur) {
      dash.elapsed += dt;
      fighter.vx = 0;
      fighter.vy = 0;
      return;
    }
    dash.elapsed += dt;
    const activeElapsed = dash.elapsed - chargeDur;
    const dx = oppFighter.along - fighter.along;
    const dy = oppFighter.across - fighter.across;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const dashSpeed = 290;
    fighter.vx = (dx / dist) * dashSpeed;
    fighter.vy = (dy / dist) * dashSpeed;
    fighter.along = clamp(
      fighter.along + fighter.vx * dt,
      ARENA_MARGIN_ALONG,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
    );
    fighter.across = clamp(
      fighter.across + fighter.vy * dt,
      ARENA_MARGIN_ACROSS,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
    );
    fighter.facingAlong = dx / dist;
    fighter.facingAcross = dy / dist;
    fighter.stepPhase += dt * 12;

    const newDist = Math.hypot(oppFighter.along - fighter.along, oppFighter.across - fighter.across);
    if (!dash.hitApplied && newDist <= fighter.radius + oppFighter.radius + 12) {
      dash.hitApplied = true;
      pushEffect(state, {
        kind: 'dash_slash',
        type: dash.move.type,
        fromAlong: fighter.along,
        fromAcross: fighter.across,
        toAlong: oppFighter.along,
        toAcross: oppFighter.across,
        radius: dash.isBasicStrike ? 18 : 28,
        duration: dash.isBasicStrike ? 0.2 : 0.28,
        meleeStyle: resolveMeleeVisualStyle(dash.move),
      });
      applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, dash.move, rng, {
        damageScale: dash.damageScale,
        isBasicStrike: dash.isBasicStrike,
        isContact: !dash.isBasicStrike,
      });
      if (RECHARGE_MOVE_SLUGS.has(dash.move.slug) && !mon.fainted) {
        fighter.rechargeTimer = BATTLE_RECHARGE_MOVE_SECONDS;
        pushFloatingText(state, fighter.along, fighter.across - 24, '¡Recargando!', '#94a3b8');
      }
      fighter.dash = null;
      return;
    }

    if (activeElapsed >= dash.duration) {
      if (!dash.hitApplied && newDist <= fighter.radius + oppFighter.radius + 26) {
        dash.hitApplied = true;
        pushEffect(state, {
          kind: 'dash_slash',
          type: dash.move.type,
          fromAlong: fighter.along,
          fromAcross: fighter.across,
          toAlong: oppFighter.along,
          toAcross: oppFighter.across,
          radius: dash.isBasicStrike ? 18 : 28,
          duration: dash.isBasicStrike ? 0.2 : 0.28,
          meleeStyle: resolveMeleeVisualStyle(dash.move),
        });
        applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, dash.move, rng, {
          damageScale: dash.damageScale,
          isBasicStrike: dash.isBasicStrike,
        });
      } else if (!dash.hitApplied && !dash.isBasicStrike) {
        pushFloatingText(state, oppFighter.along, oppFighter.across - 18, '¡Esquivó!', '#cbd5e1');
      }
      if (RECHARGE_MOVE_SLUGS.has(dash.move.slug) && !mon.fainted) {
        fighter.rechargeTimer = BATTLE_RECHARGE_MOVE_SECONDS;
        pushFloatingText(state, fighter.along, fighter.across - 24, '¡Recargando!', '#94a3b8');
      }
      fighter.dash = null;
    }
    return;
  }

  // 2) Telegráfico de rayo (`beam`)
  if (fighter.beamTelegraph) {
    const beam = fighter.beamTelegraph;
    beam.elapsed += dt;
    fighter.vx = 0;
    fighter.vy = 0;
    if (beam.elapsed >= beam.duration) {
      const dx = beam.targetAlong - fighter.along;
      const dy = beam.targetAcross - fighter.across;
      const len = Math.max(1, Math.hypot(dx, dy));
      const endAlong = fighter.along + (dx / len) * 520;
      const endAcross = fighter.across + (dy / len) * 520;

      pushEffect(state, {
        kind: 'beam',
        type: beam.move.type,
        fromAlong: fighter.along,
        fromAcross: fighter.across,
        toAlong: endAlong,
        toAcross: endAcross,
        radius: 18,
        duration: 0.38,
      });

      const rx = oppFighter.along - fighter.along;
      const ry = oppFighter.across - fighter.across;
      const proj = rx * (dx / len) + ry * (dy / len);
      const perp = Math.abs(rx * -(dy / len) + ry * (dx / len));
      if (proj > -10 && perp <= oppFighter.radius + 20) {
        applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, beam.move, rng);
      } else {
        pushFloatingText(state, oppFighter.along, oppFighter.across - 18, '¡Esquivó!', '#cbd5e1');
      }
      if (RECHARGE_MOVE_SLUGS.has(beam.move.slug) && !mon.fainted) {
        fighter.rechargeTimer = BATTLE_RECHARGE_MOVE_SECONDS;
        pushFloatingText(state, fighter.along, fighter.across - 24, '¡Recargando!', '#94a3b8');
      }
      fighter.beamTelegraph = null;
    }
    return;
  }

  // 3) Telegráfico breve de onda radial (`aoe_pulse`)
  if (fighter.pulseTelegraph) {
    const pulse = fighter.pulseTelegraph;
    pulse.elapsed += dt;
    fighter.vx = 0;
    fighter.vy = 0;
    if (pulse.elapsed >= pulse.duration) {
      const isSelfSacrifice = SELF_SACRIFICE_MOVE_SLUGS.has(pulse.move.slug);
      pushEffect(state, {
        kind: 'aoe_pulse',
        type: pulse.move.type,
        fromAlong: fighter.along,
        fromAcross: fighter.across,
        toAlong: fighter.along,
        toAcross: fighter.across,
        radius: pulse.radius,
        duration: 0.46,
      });
      const dist = Math.hypot(oppFighter.along - fighter.along, oppFighter.across - fighter.across);
      if (dist <= pulse.radius + oppFighter.radius) {
        applyDamageHit(state, side, mon, fighter, oppMon, oppFighter, pulse.move, rng, {
          deferDefenderKo: isSelfSacrifice,
        });
      } else {
        pushFloatingText(state, oppFighter.along, oppFighter.across - 18, '¡Esquivó!', '#cbd5e1');
      }
      fighter.pulseTelegraph = null;
      fighter.buffCast = null;
      fighter.rechargeTimer = 0;

      if (isSelfSacrifice && !mon.fainted) {
        const oppSide: BattleSide = side === 'player' ? 'enemy' : 'player';
        const ownTeam = side === 'player' ? state.playerTeam : state.enemyTeam;
        const oppTeam = oppSide === 'player' ? state.playerTeam : state.enemyTeam;
        const oppDefeated = !oppMon.fainted && oppMon.currentHp <= 0;

        mon.currentHp = 0;
        pushFloatingText(state, fighter.along, fighter.across - 34, '¡Sacrificio!', '#fb7185', true);

        if (oppDefeated) {
          const userHasReserve =
            pickBestReserveIndex(ownTeam, fighter.memberIndex, oppMon) !== -1;
          const oppHasReserve =
            pickBestReserveIndex(oppTeam, oppFighter.memberIndex, mon) !== -1;

          if (!userHasReserve && !oppHasReserve) {
            // Doble KO último vs. último: en Pokémon oficial pierde quien lanzó la autodestrucción
            oppMon.currentHp = 0;
            oppMon.fainted = true;
            mon.kos += 1;
            pushFloatingText(state, oppFighter.along, oppFighter.across - 24, '¡KO!', '#f43f5e', true);
            pushLog(state, `¡${oppMon.speciesName} se ha debilitado!`, 'ko');
            handlePokemonFainted(state, side, null);
          } else if (userHasReserve && !oppHasReserve) {
            // El atacante aún tiene reservas y el rival se quedó sin equipo -> gana el atacante
            handlePokemonFainted(state, side, null);
            handlePokemonFainted(state, oppSide, mon);
          } else {
            // El rival tiene reservas (y el atacante puede tenerlas o no)
            handlePokemonFainted(state, oppSide, mon);
            handlePokemonFainted(state, side, null);
          }
        } else {
          // El rival sobrevivió, esquivó o era inmune: el lanzador cae igualmente a 0 PS
          handlePokemonFainted(state, side, null);
        }
      }
    }
    return;
  }

  // 3b) Casteo inmóvil de potenciación (`buff_self`)
  if (fighter.buffCast) {
    const buff = fighter.buffCast;
    buff.elapsed += dt;
    fighter.vx = 0;
    fighter.vy = 0;
    if (buff.elapsed >= buff.duration) {
      executeStatusMove(state, side, mon, fighter, oppMon, oppFighter, buff.move, rng);
      fighter.buffCast = null;
    }
    return;
  }

  // 4) Posicionamiento táctico por rol + esquiva activa + dash evasivo + anti-atasco
  const aiDifficulty = getSideAiDifficulty(state, side);
  const roleProfile = classifyFighterRole(mon, oppMon.types);
  fighter.role = roleProfile.role;

  const dx = oppFighter.along - fighter.along;
  const dy = oppFighter.across - fighter.across;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = dx / dist;
  const ny = dy / dist;

  fighter.strafeTimer -= dt;
  if (fighter.strafeTimer <= 0) {
    fighter.strafeTimer = 1.4 + rng.next() * 1.6;
    fighter.strafeDir = rng.next() < 0.5 ? -1 : 1;
  }

  let desiredAlong = 0;
  let desiredAcross = 0;
  let isEvading = false;

  const evadeVecNow =
    fighter.evadeTimer > 0 ? null : computeActiveEvadeVector(state, side, fighter, oppFighter);

  // Dash evasivo táctico con cooldown ante ataques de alto peligro
  if (tryTriggerEvadeDash(state, side, fighter, oppFighter, aiDifficulty, evadeVecNow)) {
    return;
  }

  let isEscapingHazard = false;
  if (fighter.evadeTimer > 0) {
    fighter.evadeTimer = Math.max(0, fighter.evadeTimer - dt);
    desiredAlong = fighter.evadeAlong;
    desiredAcross = fighter.evadeAcross;
    isEvading = true;
  } else {
    if (evadeVecNow) {
      // Comprometer la esquiva durante 0,35 s en una dirección fija para evitar vibraciones en el borde del proyectil
      fighter.evadeTimer = 0.35;
      fighter.evadeAlong = evadeVecNow.along;
      fighter.evadeAcross = evadeVecNow.across;
      desiredAlong = evadeVecNow.along;
      desiredAcross = evadeVecNow.across;
      isEvading = true;
    } else {
      const preferredRange = roleProfile.preferredRange;
      if (dist > preferredRange + 26) {
        desiredAlong += nx;
        desiredAcross += ny;
      } else if (roleProfile.retreatThreshold > 0 && dist < roleProfile.retreatThreshold) {
        desiredAlong -= nx * (roleProfile.role === 'kiter' ? 0.72 : 0.5);
        desiredAcross -= ny * (roleProfile.role === 'kiter' ? 0.72 : 0.5);
      }

      // Strafe lateral según rol (tanques más firmes, kiters más móviles)
      desiredAlong += -ny * fighter.strafeDir * roleProfile.strafeWeight;
      desiredAcross += nx * fighter.strafeDir * roleProfile.strafeWeight;

      // Evasión real de hazards hostiles en el suelo:
      // 1) Prioridad absoluta de salida inmediata si está pisando/rozando uno (incluso en Brock)
      // 2) Rodeo tangencial preventivo si su ruta normal cruza un hazard
      const enemyHazards = state.groundHazards.filter((hz) => hz.side !== side);
      if (enemyHazards.length > 0) {
        const hzSteer = computeHazardAvoidanceSteering({
          fighterAlong: fighter.along,
          fighterAcross: fighter.across,
          fighterRadius: fighter.radius,
          desiredAlong,
          desiredAcross,
          strafeDir: fighter.strafeDir,
          hazards: enemyHazards,
          minAlong: ARENA_MARGIN_ALONG,
          maxAlong: BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
          minAcross: ARENA_MARGIN_ACROSS,
          maxAcross: BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
          aiDifficulty,
        });
        if (hzSteer.mode === 'escape') {
          desiredAlong = hzSteer.along;
          desiredAcross = hzSteer.across;
          isEscapingHazard = true;
        } else if (hzSteer.mode === 'detour') {
          desiredAlong = hzSteer.along;
          desiredAcross = hzSteer.across;
        }
      }

      // Seguridad anti-suicidio: tras esquivar un proyectil, no volver a cruzarse en su
      // trayectoria hasta que haya pasado de largo por detrás
      for (const proj of state.projectiles) {
        if (proj.side === side) continue;
        const pSpeed = Math.hypot(proj.vx, proj.vy);
        if (pSpeed < 1) continue;
        const ux = proj.vx / pSpeed;
        const uy = proj.vy / pSpeed;
        const rx = fighter.along - proj.along;
        const ry = fighter.across - proj.across;
        const alongProj = rx * ux + ry * uy;
        if (alongProj <= -16 || alongProj / pSpeed > 1.35) continue;

        const px = -uy;
        const py = ux;
        const perp = rx * px + ry * py;
        const safeBand = fighter.radius + proj.radius + 58;
        if (Math.abs(perp) >= safeBand) continue;

        const desiredPerp = desiredAlong * px + desiredAcross * py;
        const movingIntoProjectile =
          (perp >= 0 && desiredPerp < 0) || (perp < 0 && desiredPerp > 0);
        if (movingIntoProjectile) {
          // Eliminar la componente que acerca al proyectil, manteniendo el movimiento paralelo seguro
          desiredAlong -= desiredPerp * px;
          desiredAcross -= desiredPerp * py;
        }
      }
    }
  }

  // Anti-atasco geométrico contra márgenes usando `strafeDir` estable (nunca oscila en el eje central)
  // Si está escapando de un hazard pegado a la pared, permitir que bordee el margen sin empujarlo de vuelta
  const wallBuffer = isEscapingHazard ? 14 : 42;

  if (fighter.along <= ARENA_MARGIN_ALONG + wallBuffer && desiredAlong < 0) {
    desiredAlong = isEscapingHazard ? 0.1 : 0.35;
    desiredAcross += fighter.strafeDir * 0.85;
  } else if (
    fighter.along >= BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG - wallBuffer &&
    desiredAlong > 0
  ) {
    desiredAlong = isEscapingHazard ? -0.1 : -0.35;
    desiredAcross += fighter.strafeDir * 0.85;
  }

  if (fighter.across <= ARENA_MARGIN_ACROSS + wallBuffer && desiredAcross < 0) {
    desiredAcross = isEscapingHazard ? 0.1 : 0.35;
    desiredAlong += fighter.strafeDir * 0.85;
  } else if (
    fighter.across >= BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS - wallBuffer &&
    desiredAcross > 0
  ) {
    desiredAcross = isEscapingHazard ? -0.1 : -0.35;
    desiredAlong += fighter.strafeDir * 0.85;
  }

  const weatherKind = state.weather?.kind ?? null;
  const mag = Math.hypot(desiredAlong, desiredAcross);
  const hazardSlow = getHazardSlowFactorAt(state, side, fighter.along, fighter.across);
  const moveSpeed =
    getMoveSpeedPxPerSec(mon, weatherKind) *
    (isEvading ? 1.65 : isEscapingHazard ? 1.24 : 1) *
    hazardSlow;
  const targetVx = mag > 0.05 ? (desiredAlong / mag) * moveSpeed : 0;
  const targetVy = mag > 0.05 ? (desiredAcross / mag) * moveSpeed : 0;
  // Suavizado de velocidad (steering) para eliminar cualquier vibración de cambio brusco de dirección
  const steerBlend = Math.min(1, dt * (isEvading || isEscapingHazard ? 16 : 9));
  fighter.vx += (targetVx - fighter.vx) * steerBlend;
  fighter.vy += (targetVy - fighter.vy) * steerBlend;

  const actualSpeed = Math.hypot(fighter.vx, fighter.vy);
  if (actualSpeed > 2) {
    fighter.along = clamp(
      fighter.along + fighter.vx * dt,
      ARENA_MARGIN_ALONG,
      BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
    );
    fighter.across = clamp(
      fighter.across + fighter.vy * dt,
      ARENA_MARGIN_ACROSS,
      BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
    );
    fighter.stepPhase += dt * (actualSpeed / 15);
  } else {
    fighter.vx = 0;
    fighter.vy = 0;
  }

  fighter.facingAlong = nx;
  fighter.facingAcross = ny;

  // 5) Cooldown global + cooldown individual por movimiento + golpe básico entre cooldowns
  // Si el rival está invulnerable (p. ej. Excavar/Vuelo/Golpe Fantasma), no desperdiciar cooldowns
  fighter.globalCooldown -= dt;
  if (fighter.globalCooldown <= 0 && !isFighterInvulnerable(oppFighter)) {
    const ownHazards = state.groundHazards.filter((hz) => hz.side === side).length;
    const ownTeamForScore = side === 'player' ? state.playerTeam : state.enemyTeam;
    const oppTeamForScore = side === 'player' ? state.enemyTeam : state.playerTeam;
    const ownAliveCount = ownTeamForScore.filter((m) => !m.fainted && m.currentHp > 0).length;
    const oppAliveCount = oppTeamForScore.filter((m) => !m.fainted && m.currentHp > 0).length;
    const picked = selectReadyMoveForFighter(
      mon,
      oppMon,
      dist,
      rng,
      ownHazards,
      weatherKind,
      ownAliveCount,
      oppAliveCount,
    );
    if (picked) {
      const statusRole =
        picked.move.category === 'status' ? resolveEffectiveStatusSpec(picked.move).role : null;
      const pickedResolved = resolveBattleAttackPattern(picked.move);
      const pickedPattern = pickedResolved.pattern;
      const immobilizesSelf =
        pickedResolved.effectiveArchetype2D === 'beam' ||
        pickedResolved.effectiveArchetype2D === 'aoe_pulse' ||
        pickedPattern === 'cone_breath' ||
        statusRole === 'buff_self' ||
        statusRole === 'weather' ||
        statusRole === 'heal';
      if (isEvading && immobilizesSelf) {
        fighter.globalCooldown = 0.14;
      } else {
        launchMove(state, side, fighter, mon, oppFighter, oppMon, picked.move, picked.moveIndex, rng);
      }
    } else if (fighter.basicAttackCooldown <= 0 && !isEvading) {
      // Golpe básico rápido entre cooldowns para eliminar segundos muertos
      const isRangedBasic = roleProfile.role === 'kiter' || dist > 125;
      const basicMove = buildBasicStrikeMove(mon.types[0] ?? 'Normal', isRangedBasic);
      fighter.basicAttackCooldown = 1.45;
      fighter.globalCooldown = 0.62;
      if (!isRangedBasic && dist <= 135) {
        fighter.dash = {
          move: basicMove,
          moveIndex: -1,
          targetAlong: oppFighter.along,
          targetAcross: oppFighter.across,
          elapsed: 0,
          duration: 0.24,
          hitApplied: false,
          damageScale: 0.72,
          isBasicStrike: true,
        };
      } else if (dist <= 285) {
        const projSpeed = 235;
        pushProjectileCapped(state, {
          id: state.nextEntityId++,
          side,
          attackerMemberIndex: fighter.memberIndex,
          move: basicMove,
          along: fighter.along + nx * (fighter.radius + 7),
          across: fighter.across + ny * (fighter.radius + 7),
          vx: nx * projSpeed,
          vy: ny * projSpeed,
          radius: 7,
          age: 0,
          maxLife: 1.5,
          damageScale: 0.72,
          isBasicStrike: true,
          patternTag: 'basic',
        });
      }
    } else {
      fighter.globalCooldown = 0.2;
    }
  }
}

function updateProjectiles(state: BattleSimulationState, dt: number, rng: Rng): void {
  const remaining: BattleProjectile[] = [];
  for (const proj of state.projectiles) {
    proj.age += dt;

    const targetSide: BattleSide = proj.side === 'player' ? 'enemy' : 'player';
    const targetFighter = targetSide === 'player' ? state.playerActive : state.enemyActive;
    const targetTeam = targetSide === 'player' ? state.playerTeam : state.enemyTeam;
    const attackerFighter = proj.side === 'player' ? state.playerActive : state.enemyActive;
    const attackerTeam = proj.side === 'player' ? state.playerTeam : state.enemyTeam;

    // 1) Guiado suave para `homing_orb` durante los primeros 1.7 s
    if (
      proj.homingTurnRate &&
      proj.age < 1.7 &&
      !isFighterInvulnerable(targetFighter)
    ) {
      const speed = Math.max(1, Math.hypot(proj.vx, proj.vy));
      const curAng = Math.atan2(proj.vy, proj.vx);
      const desiredAng = Math.atan2(
        targetFighter.across - proj.across,
        targetFighter.along - proj.along,
      );
      let diff = desiredAng - curAng;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = proj.homingTurnRate * dt;
      const nextAng = curAng + clamp(diff, -maxTurn, maxTurn);
      proj.vx = Math.cos(nextAng) * speed;
      proj.vy = Math.sin(nextAng) * speed;
    }

    // 2) Retorno de `boomerang` hacia su lanzador tras `boomerangReturnTime`
    if (proj.isBoomerang && proj.boomerangReturnTime) {
      if (!proj.returning && proj.age >= proj.boomerangReturnTime) {
        proj.returning = true;
      }
      if (proj.returning) {
        const speed = Math.max(1, Math.hypot(proj.vx, proj.vy));
        const rdx = attackerFighter.along - proj.along;
        const rdy = attackerFighter.across - proj.across;
        const rdist = Math.hypot(rdx, rdy);
        if (rdist <= attackerFighter.radius + proj.radius + 6) {
          continue; // Recogido por el lanzador
        }
        proj.vx = (rdx / rdist) * speed;
        proj.vy = (rdy / rdist) * speed;
      }
    }

    proj.along += proj.vx * dt;
    proj.across += proj.vy * dt;

    const outOfBounds =
      proj.along < -14 ||
      proj.along > BATTLE_ARENA_ALONG + 14 ||
      proj.across < -14 ||
      proj.across > BATTLE_ARENA_ACROSS + 14;
    if (outOfBounds || proj.age >= proj.maxLife) {
      continue;
    }

    const targetMon = targetTeam[targetFighter.memberIndex];
    const attackerMon = attackerTeam[proj.attackerMemberIndex];

    if (targetMon && !targetMon.fainted && !isFighterInvulnerable(targetFighter) && attackerMon) {
      const dist = Math.hypot(
        proj.along - targetFighter.along,
        proj.across - targetFighter.across,
      );
      if (dist <= proj.radius + targetFighter.radius) {
        if (proj.isBoomerang) {
          const canHitNow = proj.returning ? !proj.hitOnReturn : !proj.hitOnOutbound;
          if (canHitNow) {
            if (proj.returning) proj.hitOnReturn = true;
            else proj.hitOnOutbound = true;
            applyDamageHit(
              state,
              proj.side,
              attackerMon,
              attackerFighter,
              targetMon,
              targetFighter,
              proj.move,
              rng,
              { damageScale: proj.damageScale },
            );
          }
          // El boomerang atraviesa en lugar de destruirse al primer toque
          remaining.push(proj);
          continue;
        }

        if (proj.isDebuff) {
          executeStatusMove(
            state,
            proj.side,
            attackerMon,
            attackerFighter,
            targetMon,
            targetFighter,
            proj.move,
            rng,
          );
        } else {
          applyDamageHit(
            state,
            proj.side,
            attackerMon,
            attackerFighter,
            targetMon,
            targetFighter,
            proj.move,
            rng,
            {
              damageScale: proj.damageScale,
              isBasicStrike: proj.isBasicStrike,
            },
          );
        }
        continue;
      }
    }

    remaining.push(proj);
  }
  state.projectiles = remaining;
}

function updateGroundHazards(state: BattleSimulationState, dt: number, rng: Rng): void {
  const alive: BattleGroundHazard[] = [];
  for (const hz of state.groundHazards) {
    hz.age += dt;
    if (hz.age >= hz.duration) continue;

    hz.tickTimer -= dt;
    if (hz.tickTimer <= 0) {
      hz.tickTimer = hz.tickInterval;
      const targetSide: BattleSide = hz.side === 'player' ? 'enemy' : 'player';
      const targetFighter = targetSide === 'player' ? state.playerActive : state.enemyActive;
      const targetTeam = targetSide === 'player' ? state.playerTeam : state.enemyTeam;
      const attackerFighter = hz.side === 'player' ? state.playerActive : state.enemyActive;
      const attackerTeam = hz.side === 'player' ? state.playerTeam : state.enemyTeam;

      const targetMon = targetTeam[targetFighter.memberIndex];
      const attackerMon = attackerTeam[hz.attackerMemberIndex];
      if (targetMon && !targetMon.fainted && !isFighterInvulnerable(targetFighter) && attackerMon) {
        const dist = Math.hypot(
          targetFighter.along - hz.along,
          targetFighter.across - hz.across,
        );
        if (dist <= hz.radius + targetFighter.radius * 0.65) {
          applyDamageHit(
            state,
            hz.side,
            attackerMon,
            attackerFighter,
            targetMon,
            targetFighter,
            hz.move,
            rng,
            { damageScale: hz.damageScale },
          );
        }
      }
    }

    alive.push(hz);
  }
  state.groundHazards = alive;
}

function updateEffectsAndTexts(state: BattleSimulationState, dt: number): void {
  state.effects = state.effects.filter((fx) => {
    fx.age += dt;
    return fx.age < fx.duration;
  });
  state.floatingTexts = state.floatingTexts.filter((ft) => {
    ft.age += dt;
    return ft.age < ft.duration;
  });
}

/**
 * Crea el estado inicial de un combate determinista `1v1` (equipos hasta `6v6`).
 */
export function createBattleState(options: CreateBattleOptions): BattleSimulationState {
  const playerTeam = options.playerTeam.map((mon) =>
    buildPlayerMember(mon, options.initialHpByUid),
  );
  const enemyTeam = options.enemyTeam.map((spec, idx) => buildEnemyMember(spec, idx));

  const firstPlayerIdx = Math.max(
    0,
    playerTeam.findIndex((m) => !m.fainted && m.currentHp > 0),
  );
  const firstEnemyIdx = Math.max(
    0,
    enemyTeam.findIndex((m) => !m.fainted && m.currentHp > 0),
  );

  const state: BattleSimulationState = {
    elapsed: 0,
    tickCount: 0,
    finished: false,
    outcome: null,
    playerTeam,
    enemyTeam,
    playerActive: createFighterRuntime('player', firstPlayerIdx, playerTeam[firstPlayerIdx]),
    enemyActive: createFighterRuntime('enemy', firstEnemyIdx, enemyTeam[firstEnemyIdx]),
    projectiles: [],
    groundHazards: [],
    effects: [],
    floatingTexts: [],
    log: [],
    nextEntityId: 1,
    enemyTrainerName: options.enemyTrainerName,
    enemyTrainerTitle: options.enemyTrainerTitle ?? 'Entrenador',
    arenaTheme: options.arenaTheme ?? 'Normal',
    playerAiDifficulty: clamp(options.playerAiDifficulty ?? 0.78, 0.1, 1),
    enemyAiDifficulty: clamp(options.enemyAiDifficulty ?? 0.5, 0.1, 1),
    weather: null,
  };

  const pActive = playerTeam[firstPlayerIdx];
  const eActive = enemyTeam[firstEnemyIdx];
  if (!pActive || pActive.fainted) {
    finalizeBattle(state, 'enemy', 'all_fainted');
  } else if (!eActive || eActive.fainted) {
    finalizeBattle(state, 'player', 'all_fainted');
  } else {
    pushLog(
      state,
      `¡Combate contra ${state.enemyTrainerName}! ${pActive.speciesName} vs ${eActive.speciesName}.`,
      'info',
    );
    // Habilidades de entrada al inicio del combate (más rápido primero)
    const pSpe = getEffectiveStat(pActive, 'spe');
    const eSpe = getEffectiveStat(eActive, 'spe');
    if (pSpe >= eSpe) {
      triggerEntryAbility(state, 'player');
      triggerEntryAbility(state, 'enemy');
    } else {
      triggerEntryAbility(state, 'enemy');
      triggerEntryAbility(state, 'player');
    }
    if (options.initialWeather) {
      setBattleWeather(state, options.initialWeather, 'dev', 'Clima inicial');
    }
  }

  return state;
}

/**
 * Avanza exactamente un paso fijo determinista de la simulación de combate.
 */
export function stepBattle(
  state: BattleSimulationState,
  dt: number,
  rng: Rng,
): BattleSimulationState {
  if (state.finished) return state;

  state.elapsed += dt;
  state.tickCount += 1;

  tickBattleWeather(state, dt);
  if (state.finished) return state;

  tickCooldownsAndStatus(state, 'player', dt);
  if (state.finished) return state;
  tickCooldownsAndStatus(state, 'enemy', dt);
  if (state.finished) return state;

  const weatherKind = state.weather?.kind ?? null;
  const pMon = state.playerTeam[state.playerActive.memberIndex];
  const eMon = state.enemyTeam[state.enemyActive.memberIndex];
  const pSpeed = pMon ? getEffectiveStat(pMon, 'spe', weatherKind) : 0;
  const eSpeed = eMon ? getEffectiveStat(eMon, 'spe', weatherKind) : 0;

  if (pSpeed >= eSpeed) {
    updateFighterMovementAndActions(state, 'player', dt, rng);
    updateFighterMovementAndActions(state, 'enemy', dt, rng);
  } else {
    updateFighterMovementAndActions(state, 'enemy', dt, rng);
    updateFighterMovementAndActions(state, 'player', dt, rng);
  }

  if (!state.finished) {
    updateProjectiles(state, dt, rng);
  }
  if (!state.finished) {
    updateGroundHazards(state, dt, rng);
  }
  updateEffectsAndTexts(state, dt);

  // Separación suave si ambos combatientes se superponen (sin empujar contra el borde)
  if (
    !state.finished &&
    !isFighterInvulnerable(state.playerActive) &&
    !isFighterInvulnerable(state.enemyActive)
  ) {
    const dx = state.enemyActive.along - state.playerActive.along;
    const dy = state.enemyActive.across - state.playerActive.across;
    const dist = Math.hypot(dx, dy);
    const minDist = state.playerActive.radius + state.enemyActive.radius + 8;
    if (dist > 0.01 && dist < minDist) {
      const push = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const ny = dy / dist;
      state.playerActive.along = clamp(
        state.playerActive.along - nx * push,
        ARENA_MARGIN_ALONG,
        BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
      );
      state.playerActive.across = clamp(
        state.playerActive.across - ny * push,
        ARENA_MARGIN_ACROSS,
        BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
      );
      state.enemyActive.along = clamp(
        state.enemyActive.along + nx * push,
        ARENA_MARGIN_ALONG,
        BATTLE_ARENA_ALONG - ARENA_MARGIN_ALONG,
      );
      state.enemyActive.across = clamp(
        state.enemyActive.across + ny * push,
        ARENA_MARGIN_ACROSS,
        BATTLE_ARENA_ACROSS - ARENA_MARGIN_ACROSS,
      );
    }
  }

  if (!state.finished && state.elapsed >= BATTLE_MAX_DURATION_SECONDS) {
    const playerPct =
      state.playerTeam.reduce((sum, m) => sum + m.currentHp / m.maxHp, 0) /
      Math.max(1, state.playerTeam.length);
    const enemyPct =
      state.enemyTeam.reduce((sum, m) => sum + m.currentHp / m.maxHp, 0) /
      Math.max(1, state.enemyTeam.length);
    const winner: BattleSide = playerPct >= enemyPct ? 'player' : 'enemy';
    pushLog(state, '¡Tiempo límite alcanzado! Victoria por porcentaje de PS restante.', 'info');
    finalizeBattle(state, winner, 'timeout');
  }

  return state;
}

/**
 * Resuelve el combate completo usando el mismo paso fijo `BATTLE_FIXED_DT`
 * (garantizando invarianza bit a bit con `1× / 2× / 4×`).
 */
export function resolveBattleToCompletion(
  state: BattleSimulationState,
  rng: Rng,
): BattleOutcome {
  const maxTicks = Math.ceil(BATTLE_MAX_DURATION_SECONDS / BATTLE_FIXED_DT) + 120;
  let guard = 0;
  while (!state.finished && guard < maxTicks) {
    stepBattle(state, BATTLE_FIXED_DT, rng);
    guard += 1;
  }
  if (!state.outcome) {
    finalizeBattle(state, 'enemy', 'timeout');
  }
  return state.outcome!;
}

/**
 * Abandona el combate inmediatamente preservando los PS actuales de cada Pokémon.
 */
export function forfeitBattle(state: BattleSimulationState): BattleOutcome {
  if (!state.finished) {
    pushLog(state, 'Te has retirado del combate.', 'info');
    finalizeBattle(state, 'enemy', 'forfeit');
  }
  return state.outcome!;
}
