import { buildCompetitiveEvsForSpecies } from '../data/battleCatalog';
import {
  BREEDING_SHOP_ITEMS,
  CONSUMABLE_SHOP_ITEMS,
  EVOLUTION_SHOP_ITEM_IDS,
  getBreedingItemById,
  getShopItemById,
} from '../data/items';
import {
  getRegionSpecies,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { getSpeciesById, getSpeciesGenderMode } from '../data/speciesCatalog';
import {
  NATURES,
  type BreedingZoneItemId,
  type DailyChallengeRewardSummary,
  type DailyChallengeState,
  type DailyChallengeTier,
  type EvolutionShopItemId,
  type LeaguePokemonSpec,
  type PokemonGender,
  type PokemonType,
  type SaveState,
  type SpecialBreedingItemId,
  type Species,
} from '../types';
import type { BattleOutcome, CreateBattleOptions } from './battleEngine';
import {
  DITTO_SPECIES_ID,
  STARTER_INITIAL_LEVEL,
  type ActionResult,
} from './constants';
import { isWildEligibleInOwnRegion } from './expeditionEngine';
import {
  applyOutcomeHpToPokemonList,
  buildInitialHpMapForTeam,
  canPokemonEnterBattle,
  ensureLeagueProgressMigrated,
  getCompletedLeaguesCount,
  getTotalEarnedBadgesCount,
} from './leagueEngine';
import { createPokemonInstance, rollReasonableStarterIvs } from './pokemonFactory';
import { createSeededRng, defaultRng, pickRandom, type Rng } from './rng';
import {
  getOwnedConsumableCount,
  getOwnedItemCount,
  getUnlockedEvolutionShopItems,
} from './shopEngine';
import { getBattleTeamPokemon } from './teamEngine';
import { getActiveTutorialStep } from './tutorialEngine';

/**
 * Probabilidad de que el Retador Diario sea de categoría Élite (`20 %`).
 */
export const DAILY_ELITE_CHANCE = 0.2;

/**
 * Probabilidad de obtener un Objeto Especial de cría al vencer a un Retador Élite (`5 %`).
 * Multiplicado por `DAILY_ELITE_CHANCE` (`0,20 × 0,05 = 0,01`), garantiza exactamente
 * un **1 % de probabilidad total** por reto diario (y `0 %` en retos normales).
 */
export const DAILY_ELITE_SPECIAL_ITEM_CHANCE = 0.05;

interface DailyArchetypeTemplate {
  id: string;
  label: string;
  trainerTitle: string;
  names: readonly string[];
  specialtyType: PokemonType | 'Variado';
  eliteOnly?: boolean;
}

const DAILY_ARCHETYPES: readonly DailyArchetypeTemplate[] = [
  {
    id: 'ace_balanced',
    label: 'Estratega Veterano',
    trainerTitle: 'Entrenador Guay',
    names: ['Adrián', 'Valeria', 'Bruno', 'Elisa', 'Damián'],
    specialtyType: 'Variado',
  },
  {
    id: 'ranger_fire',
    label: 'Especialista Ígneo',
    trainerTitle: 'Pirotécnico',
    names: ['Íñigo', 'Candela', 'Rubén', 'Berta'],
    specialtyType: 'Fuego',
  },
  {
    id: 'swimmer_water',
    label: 'Táctico Acuático',
    trainerTitle: 'Capitán',
    names: ['Marina', 'Néstor', 'Coral', 'Adriana'],
    specialtyType: 'Agua',
  },
  {
    id: 'botanist_grass',
    label: 'Guardián del Bosque',
    trainerTitle: 'Ranger',
    names: ['Silvia', 'Bosco', 'Jara', 'Mateo'],
    specialtyType: 'Planta',
  },
  {
    id: 'volt_electric',
    label: 'Ingeniero Voltio',
    trainerTitle: 'Científico',
    names: ['Héctor', 'Tania', 'Raúl', 'Nora'],
    specialtyType: 'Eléctrico',
  },
  {
    id: 'dojo_fighting',
    label: 'Maestro de Dojo',
    trainerTitle: 'Karateka',
    names: ['Koji', 'Sora', 'Tomás', 'Vega'],
    specialtyType: 'Lucha',
  },
  {
    id: 'mystic_psychic',
    label: 'Vidente Táctico',
    trainerTitle: 'Médium',
    names: ['Alba', 'Dario', 'Sabina', 'Oriol'],
    specialtyType: 'Psíquico',
  },
  {
    id: 'crag_rock',
    label: 'Escudo de Granito',
    trainerTitle: 'Montañero',
    names: ['Roque', 'Gema', 'Esteban', 'Lola'],
    specialtyType: 'Roca',
  },
  {
    id: 'shadow_ghost',
    label: 'Cazador Nocturno',
    trainerTitle: 'Bruja',
    names: ['Mireia', 'Vidal', 'Noelia', 'Saúl'],
    specialtyType: 'Fantasma',
  },
  {
    id: 'steel_forge',
    label: 'Bastión Metálico',
    trainerTitle: 'Caballero',
    names: ['Acacio', 'Irene', 'Félix', 'Clara'],
    specialtyType: 'Acero',
  },
  {
    id: 'elite_frontier',
    label: 'As del Frente',
    trainerTitle: 'Retador Élite',
    names: ['Leónidas', 'Ariadna', 'Ciro', 'Isabella', 'Gael', 'Celeste'],
    specialtyType: 'Variado',
    eliteOnly: true,
  },
];

const SPECIAL_BREEDING_ITEM_IDS: readonly SpecialBreedingItemId[] = BREEDING_SHOP_ITEMS.filter(
  (i) => i.category === 'special',
).map((i) => i.id as SpecialBreedingItemId);

export interface StartDailyChallengeResult {
  ok: boolean;
  state: SaveState;
  message: string;
  battleOptions?: CreateBattleOptions;
  challenge?: DailyChallengeState;
}

export interface CompleteDailyChallengeResult {
  ok: boolean;
  state: SaveState;
  message: string;
  won: boolean;
  reward: DailyChallengeRewardSummary | null;
}

/**
 * Devuelve la clave de fecha local `YYYY-MM-DD`.
 */
export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hashStringToUint32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

/**
 * El Retador Diario se desbloquea tras ganar al menos 1 medalla de Gimnasio
 * y siempre fuera del tutorial guiado.
 */
export function isDailyChallengeUnlocked(state: SaveState): boolean {
  if (getActiveTutorialStep(state) !== null) return false;
  return getTotalEarnedBadgesCount(state) >= 1;
}

/**
 * Devuelve el Retador Diario correspondiente a `dateKey` si ya existe y el sistema está desbloqueado.
 */
export function getDailyChallengeForToday(
  state: SaveState,
  dateKey: string = getLocalDateKey(),
): DailyChallengeState | null {
  if (!isDailyChallengeUnlocked(state)) return null;
  if (!state.dailyChallenge || state.dailyChallenge.dateKey !== dateKey) return null;
  return state.dailyChallenge;
}

/**
 * Indica si hay un Retador Diario pendiente de aceptar o rechazar hoy
 * (usado para mostrar el indicador visual en `Mundo` y `Combatir`).
 */
export function hasPendingDailyChallenge(
  state: SaveState,
  dateKey: string = getLocalDateKey(),
): boolean {
  if (!isDailyChallengeUnlocked(state)) return false;
  if (!state.dailyChallenge || state.dailyChallenge.dateKey !== dateKey) {
    // Si aún no se ha materializado para el día de hoy pero ya está desbloqueado,
    // existe un retador nuevo esperando hoy.
    return true;
  }
  return state.dailyChallenge.status === 'pending';
}

/**
 * Anti-save-scumming: al arrancar la app, importar o descargar de nube,
 * cualquier Retador Diario que quedara `in_progress` (cierre/F5 en mitad del combate)
 * se marca automáticamente como `lost` consumiendo el intento del día.
 */
export function closeAbandonedDailyChallengeOnBoot(state: SaveState): SaveState {
  if (state.dailyChallenge?.status !== 'in_progress') {
    return state;
  }
  return {
    ...state,
    dailyChallenge: {
      ...state.dailyChallenge,
      status: 'lost',
      grantedReward: null,
    },
  };
}

function getUnlockedRegionIds(state: SaveState): RegionId[] {
  return REGIONS.filter((region) =>
    isRegionUnlocked(region.id, state.discoveredSpeciesIds, state.leagueProgress),
  ).map((r) => r.id);
}

/**
 * Especies elegibles para el regalo de **nueva línea evolutiva**:
 * - Pertenecen a regiones ya desbloqueadas.
 * - Nunca Legendarios ni Ditto.
 * - Son etapas salvajes/base elegibles en su propia región (sin saltarse evoluciones).
 * - Ningún miembro de su familia (`baseStageId`) ha sido descubierto aún.
 */
export function getEligibleNewLineSpeciesForDailyReward(state: SaveState): Species[] {
  const discoveredFamilies = new Set<number>();
  for (const id of state.discoveredSpeciesIds) {
    const sp = getSpeciesById(id);
    if (sp) discoveredFamilies.add(sp.baseStageId);
  }

  const unlockedRegions = getUnlockedRegionIds(state);
  const candidates: Species[] = [];
  const seenFamily = new Set<number>();

  for (const regionId of unlockedRegions) {
    for (const sp of getRegionSpecies(regionId)) {
      if (sp.isLegendary || sp.id === DITTO_SPECIES_ID) continue;
      if (!isWildEligibleInOwnRegion(sp)) continue;
      if (discoveredFamilies.has(sp.baseStageId)) continue;
      if (seenFamily.has(sp.baseStageId)) continue;
      seenFamily.add(sp.baseStageId);
      candidates.push(sp);
    }
  }

  return candidates;
}

export interface MissingGenderDailyCandidate {
  species: Species;
  missingGender: 'M' | 'F';
}

/**
 * Especies elegibles para el regalo de **género faltante de pareja**:
 * - El jugador ya posee ejemplares de esa línea evolutiva (`baseStageId`) con un único género (`M` o `F`).
 * - La especie soporta ambos géneros (`both`), no es Legendario ni Ditto, y su etapa base/salvaje
 *   pertenece a una región desbloqueada.
 */
export function getEligibleMissingGenderSpeciesForDailyReward(
  state: SaveState,
): MissingGenderDailyCandidate[] {
  const unlockedRegions = new Set<RegionId>(getUnlockedRegionIds(state));
  const wildBaseByFamily = new Map<number, Species>();

  for (const regionId of unlockedRegions) {
    for (const sp of getRegionSpecies(regionId)) {
      if (sp.isLegendary || sp.id === DITTO_SPECIES_ID) continue;
      if (!isWildEligibleInOwnRegion(sp)) continue;
      if (!wildBaseByFamily.has(sp.baseStageId)) {
        wildBaseByFamily.set(sp.baseStageId, sp);
      }
    }
  }

  const gendersByFamily = new Map<number, { hasM: boolean; hasF: boolean }>();
  for (const mon of state.pokemon) {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp || sp.isLegendary || sp.id === DITTO_SPECIES_ID) continue;
    const entry = gendersByFamily.get(sp.baseStageId) ?? { hasM: false, hasF: false };
    if (mon.gender === 'M') entry.hasM = true;
    if (mon.gender === 'F') entry.hasF = true;
    gendersByFamily.set(sp.baseStageId, entry);
  }

  const candidates: MissingGenderDailyCandidate[] = [];
  for (const [familyId, g] of gendersByFamily.entries()) {
    if (g.hasM === g.hasF) continue; // ya tiene ambos o ninguno
    const baseSp = wildBaseByFamily.get(familyId);
    if (!baseSp) continue;
    if (getSpeciesGenderMode(baseSp) !== 'both') continue;
    candidates.push({
      species: baseSp,
      missingGender: g.hasM ? 'F' : 'M',
    });
  }

  return candidates;
}

function getEligibleEvolutionItemsForDailyReward(state: SaveState): EvolutionShopItemId[] {
  const unlockedEvoItems = getUnlockedEvolutionShopItems(state);
  const pool = unlockedEvoItems.length > 0 ? unlockedEvoItems : [...EVOLUTION_SHOP_ITEM_IDS];
  const unowned = pool.filter((id) => getOwnedItemCount(state, id) === 0);
  return unowned.length > 0 ? unowned : pool;
}

function buildPotentialRewardHint(state: SaveState, tier: DailyChallengeTier): string {
  const hasNewLine = getEligibleNewLineSpeciesForDailyReward(state).length > 0;
  const hasMissingGender = getEligibleMissingGenderSpeciesForDailyReward(state).length > 0;
  const hasUnownedEvo = getUnlockedEvolutionShopItems(state).some(
    (id) => getOwnedItemCount(state, id) === 0,
  );

  const parts: string[] = [];
  if (hasNewLine || hasMissingGender) {
    parts.push('Pokémon de regalo');
  }
  if (hasUnownedEvo) {
    parts.push('Objeto evolutivo');
  }
  if (parts.length === 0) {
    parts.push('Menta / Botín extra');
  }
  parts.push('₽ y PE');
  if (tier === 'elite') {
    parts.push('★ Posible Objeto Especial');
  }
  return parts.join(' · ');
}

function pickDailyEnemyTeam(
  state: SaveState,
  specialtyType: PokemonType | 'Variado',
  tier: DailyChallengeTier,
  rng: Rng,
): { team: LeaguePokemonSpec[]; aiDifficulty: number } {
  const totalBadges = getTotalEarnedBadgesCount(state);
  const completedLeagues = getCompletedLeaguesCount(state);

  const baseSize =
    completedLeagues >= 1 || totalBadges >= 7
      ? 6
      : totalBadges >= 5
        ? 5
        : totalBadges >= 3
          ? 4
          : 3;
  const teamSize = Math.min(6, tier === 'elite' ? baseSize + 1 : baseSize);

  const normalIv = Math.min(31, 16 + Math.floor(totalBadges * 1.6) + completedLeagues * 2);
  const ivValue = tier === 'elite' ? Math.min(31, Math.max(24, normalIv + 4)) : normalIv;

  const normalEv = Math.min(510, 80 + totalBadges * 26 + completedLeagues * 40);
  const evTotal =
    tier === 'elite'
      ? Math.min(510, totalBadges >= 8 || completedLeagues >= 1 ? 510 : normalEv + 120)
      : normalEv;

  const normalMoveLevel = Math.min(100, 34 + totalBadges * 4 + completedLeagues * 6);
  const moveLevel = tier === 'elite' ? Math.min(100, normalMoveLevel + 12) : normalMoveLevel;

  const normalAi = Math.min(0.94, 0.48 + totalBadges * 0.038 + completedLeagues * 0.05);
  const aiDifficulty = Number(
    (tier === 'elite' ? Math.min(0.98, normalAi + 0.12) : normalAi).toFixed(2),
  );

  // Pool de especies de regiones desbloqueadas (sin Ditto ni etapas mínimas frágiles)
  const unlockedRegions = getUnlockedRegionIds(state);
  const allUnlocked: Species[] = [];
  for (const rId of unlockedRegions) {
    for (const sp of getRegionSpecies(rId)) {
      if (sp.id === DITTO_SPECIES_ID) continue;
      if (sp.isLegendary && tier !== 'elite') continue;
      allUnlocked.push(sp);
    }
  }

  const minBst =
    tier === 'elite'
      ? completedLeagues >= 1 || totalBadges >= 6
        ? 480
        : 430
      : totalBadges >= 5
        ? 430
        : 360;

  const strongPool = allUnlocked.filter(
    (sp) => (sp.isFinalStage || sp.stats.total >= minBst) && sp.stats.total >= minBst,
  );
  const fallbackPool = strongPool.length >= teamSize ? strongPool : allUnlocked;

  const themedPool =
    specialtyType === 'Variado'
      ? fallbackPool
      : fallbackPool.filter((sp) => sp.types.includes(specialtyType));

  const pickedSpecies: Species[] = [];
  const usedIds = new Set<number>();

  const drawFrom = (pool: Species[]) => {
    const remaining = pool.filter((sp) => !usedIds.has(sp.id));
    if (remaining.length === 0) return null;
    const chosen = pickRandom(rng, remaining);
    usedIds.add(chosen.id);
    return chosen;
  };

  while (pickedSpecies.length < teamSize) {
    const fromTheme = themedPool.length > 0 ? drawFrom(themedPool) : null;
    const chosen = fromTheme ?? drawFrom(fallbackPool);
    if (!chosen) break;
    pickedSpecies.push(chosen);
  }

  const team: LeaguePokemonSpec[] = pickedSpecies.map((sp) => ({
    speciesId: sp.id,
    moveLevel,
    ivValue,
    evs: buildCompetitiveEvsForSpecies(sp.id, evTotal),
    nature: pickRandom(rng, NATURES),
  }));

  return { team, aiDifficulty };
}

/**
 * Genera (si procede) el Retador Diario para `dateKey` y lo almacena en `SaveState`.
 * Si ya existe para el mismo `dateKey` o aún no está desbloqueado, devuelve `state` sin cambios.
 */
export function ensureDailyChallengeForToday(
  rawState: SaveState,
  dateKey: string = getLocalDateKey(),
  rngOverride?: Rng,
): SaveState {
  const state = ensureLeagueProgressMigrated(rawState);
  if (!isDailyChallengeUnlocked(state)) return state;
  if (state.dailyChallenge && state.dailyChallenge.dateKey === dateKey) {
    return state;
  }

  const seed = hashStringToUint32(
    `pkfary-daily:${dateKey}:${state.starterSpeciesId ?? 1}:${getTotalEarnedBadgesCount(state)}`,
  );
  const rng = rngOverride ?? createSeededRng(seed);

  const tier: DailyChallengeTier = rng.next() < DAILY_ELITE_CHANCE ? 'elite' : 'normal';
  const archetypePool =
    tier === 'elite'
      ? DAILY_ARCHETYPES
      : DAILY_ARCHETYPES.filter((a) => !a.eliteOnly);
  const archetype = pickRandom(rng, archetypePool);
  const trainerName = pickRandom(rng, archetype.names);
  const trainerTitle = tier === 'elite' ? 'Retador Élite' : archetype.trainerTitle;

  const { team, aiDifficulty } = pickDailyEnemyTeam(state, archetype.specialtyType, tier, rng);

  const dailyChallenge: DailyChallengeState = {
    dateKey,
    tier,
    status: 'pending',
    seed,
    trainerName,
    trainerTitle,
    archetypeLabel: archetype.label,
    specialtyType: archetype.specialtyType,
    aiDifficulty,
    team,
    potentialRewardHint: buildPotentialRewardHint(state, tier),
    grantedReward: null,
  };

  return {
    ...state,
    dailyChallenge,
  };
}

/**
 * Acepta el Retador Diario de hoy e inicia el combate.
 * Marca inmediatamente `status = 'in_progress'` para impedir reinicios/trampas al recargar (`F5`).
 */
export function startDailyChallengeBattle(
  rawState: SaveState,
  dateKey: string = getLocalDateKey(),
): StartDailyChallengeResult {
  const prepared = ensureDailyChallengeForToday(rawState, dateKey);
  if (!isDailyChallengeUnlocked(prepared)) {
    return {
      ok: false,
      state: prepared,
      message: 'Consigue al menos 1 Medalla de Gimnasio para desbloquear los Retadores Diarios.',
    };
  }

  const challenge = prepared.dailyChallenge;
  if (!challenge || challenge.dateKey !== dateKey) {
    return {
      ok: false,
      state: prepared,
      message: 'No hay ningún Retador Diario disponible hoy.',
    };
  }

  if (challenge.status !== 'pending') {
    const statusMsg =
      challenge.status === 'won'
        ? 'Ya venciste al Retador Diario de hoy. Vuelve mañana.'
        : challenge.status === 'declined'
          ? 'Rechazaste al Retador Diario de hoy. Volverá mañana.'
          : 'Ya agotaste tu único intento diario. Vuelve mañana.';
    return {
      ok: false,
      state: prepared,
      message: statusMsg,
    };
  }

  if (prepared.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      state: prepared,
      message:
        'Termina o abandona tu reto de Liga actual (Gimnasio/Alto Mando) antes de aceptar al Retador Diario.',
    };
  }

  const team = getBattleTeamPokemon(prepared);
  if (team.length === 0) {
    return {
      ok: false,
      state: prepared,
      message: 'Añade al menos 1 Pokémon a tu Equipo de Combate para aceptar el reto.',
    };
  }

  const usableCount = team.filter((mon) => canPokemonEnterBattle(mon)).length;
  if (usableCount === 0) {
    return {
      ok: false,
      state: prepared,
      message: 'Todos los Pokémon de tu equipo están debilitados (KO). Espera a que se recuperen.',
    };
  }

  const updatedChallenge: DailyChallengeState = {
    ...challenge,
    status: 'in_progress',
  };

  const nextState: SaveState = {
    ...prepared,
    dailyChallenge: updatedChallenge,
  };

  const battleOptions: CreateBattleOptions = {
    playerTeam: [...team],
    enemyTeam: challenge.team,
    enemyTrainerName: challenge.trainerName,
    enemyTrainerTitle: challenge.trainerTitle,
    arenaTheme: challenge.specialtyType,
    initialHpByUid: buildInitialHpMapForTeam(team),
    enemyAiDifficulty: challenge.aiDifficulty,
  };

  return {
    ok: true,
    state: nextState,
    message: `¡Combate diario contra ${challenge.trainerTitle} ${challenge.trainerName}!`,
    battleOptions,
    challenge: updatedChallenge,
  };
}

/**
 * Rechaza al Retador Diario de hoy (consume el día hasta mañana).
 */
export function declineDailyChallenge(
  rawState: SaveState,
  dateKey: string = getLocalDateKey(),
): ActionResult<SaveState> {
  const prepared = ensureDailyChallengeForToday(rawState, dateKey);
  const challenge = prepared.dailyChallenge;
  if (!challenge || challenge.dateKey !== dateKey || challenge.status !== 'pending') {
    return {
      ok: false,
      error: 'No hay ningún Retador Diario pendiente que rechazar.',
    };
  }

  return {
    ok: true,
    state: {
      ...prepared,
      dailyChallenge: {
        ...challenge,
        status: 'declined',
        grantedReward: null,
      },
    },
  };
}

function grantZoneItem(state: SaveState, itemId: BreedingZoneItemId): SaveState {
  const currentOwned = getOwnedItemCount(state, itemId);
  const nextOwned = {
    ...(state.ownedZoneItems ?? {}),
    [itemId]: currentOwned + 1,
  };
  const prevUnlocked = state.unlockedItems ?? [];
  const nextUnlocked = prevUnlocked.includes(itemId)
    ? prevUnlocked
    : [...prevUnlocked, itemId];

  return {
    ...state,
    ownedZoneItems: nextOwned,
    unlockedItems: nextUnlocked,
  };
}

/**
 * Resuelve el combate contra el Retador Diario:
 * - Aplica el daño de PS y KO al equipo del jugador.
 * - En derrota: marca `status = 'lost'` sin reintento hasta mañana.
 * - En victoria: marca `status = 'won'` y entrega atómicamente `₽`, `PE` y el premio principal.
 */
export function completeDailyChallengeBattle(
  rawState: SaveState,
  outcome: BattleOutcome,
  rng: Rng = defaultRng,
): CompleteDailyChallengeResult {
  const state = ensureLeagueProgressMigrated(rawState);
  const challenge = state.dailyChallenge;

  if (!challenge || (challenge.status !== 'in_progress' && challenge.status !== 'pending')) {
    return {
      ok: false,
      state,
      message: 'No hay ningún Retador Diario activo que resolver.',
      won: false,
      reward: null,
    };
  }

  const nextPokemonBase = applyOutcomeHpToPokemonList(state.pokemon, outcome);

  if (outcome.winner !== 'player') {
    const nextState: SaveState = {
      ...state,
      pokemon: nextPokemonBase,
      dailyChallenge: {
        ...challenge,
        status: 'lost',
        grantedReward: null,
      },
    };
    return {
      ok: true,
      state: nextState,
      message: `${challenge.trainerName} te ha vencido. El Retador Diario se marcha hasta mañana.`,
      won: false,
      reward: null,
    };
  }

  // --- VICTORIA ---
  const totalBadges = getTotalEarnedBadgesCount(state);
  const completedLeagues = getCompletedLeaguesCount(state);
  const isElite = challenge.tier === 'elite';

  const baseMoney = 3500 + totalBadges * 800 + completedLeagues * 1500;
  let rewardMoney = isElite ? Math.round(baseMoney * 1.75) : baseMoney;
  let rewardPe = 2 + Math.floor(completedLeagues / 2) + (isElite ? 3 : 0);

  let workingState: SaveState = {
    ...state,
    pokemon: nextPokemonBase,
    money: state.money + rewardMoney,
    specialPoints: state.specialPoints + rewardPe,
  };

  let rewardSummary: DailyChallengeRewardSummary;

  // 1) Objeto Especial de cría (EXCLUSIVO de Retador Élite al 5 % -> 1 % total global)
  if (isElite && rng.next() < DAILY_ELITE_SPECIAL_ITEM_CHANCE) {
    // Priorizar los objetos especiales que el jugador aún no tiene (o tiene menos)
    const minOwned = Math.min(
      ...SPECIAL_BREEDING_ITEM_IDS.map((id) => getOwnedItemCount(workingState, id)),
    );
    const preferred = SPECIAL_BREEDING_ITEM_IDS.filter(
      (id) => getOwnedItemCount(workingState, id) === minOwned,
    );
    const chosenId = pickRandom(rng, preferred);
    const meta = getBreedingItemById(chosenId);
    workingState = grantZoneItem(workingState, chosenId);
    rewardSummary = {
      kind: 'special_item',
      money: rewardMoney,
      pe: rewardPe,
      itemId: chosenId,
      itemName: meta?.name ?? chosenId,
      isSpecialItem: true,
    };
  } else {
    // 2) Evaluar bolsas de premios válidas (especie nueva / género faltante / objeto evolutivo / respaldo)
    const newLineCandidates = getEligibleNewLineSpeciesForDailyReward(workingState);
    const missingGenderCandidates = getEligibleMissingGenderSpeciesForDailyReward(workingState);
    const unlockedEvoItems = getUnlockedEvolutionShopItems(workingState);

    const weightedBuckets: Array<{
      bucket: 'new_species' | 'missing_gender' | 'evolution_item';
      weight: number;
    }> = [];

    if (newLineCandidates.length > 0) {
      weightedBuckets.push({ bucket: 'new_species', weight: 45 });
    }
    if (missingGenderCandidates.length > 0) {
      weightedBuckets.push({ bucket: 'missing_gender', weight: 30 });
    }
    if (unlockedEvoItems.length > 0) {
      weightedBuckets.push({ bucket: 'evolution_item', weight: 25 });
    }

    if (weightedBuckets.length > 0) {
      const totalWeight = weightedBuckets.reduce((acc, b) => acc + b.weight, 0);
      let roll = rng.next() * totalWeight;
      let pickedBucket = weightedBuckets[weightedBuckets.length - 1].bucket;
      for (const entry of weightedBuckets) {
        roll -= entry.weight;
        if (roll <= 0) {
          pickedBucket = entry.bucket;
          break;
        }
      }

      if (pickedBucket === 'new_species') {
        const sp = pickRandom(rng, newLineCandidates);
        const mon = createPokemonInstance(
          {
            speciesId: sp.id,
            level: STARTER_INITIAL_LEVEL,
            location: 'pc',
            ivs: rollReasonableStarterIvs(rng),
            isShiny: false,
          },
          rng,
        );
        const discovered = workingState.discoveredSpeciesIds.includes(sp.id)
          ? workingState.discoveredSpeciesIds
          : [...workingState.discoveredSpeciesIds, sp.id];
        const prevSeen = workingState.seenSpeciesIds ?? workingState.discoveredSpeciesIds;
        const seen = prevSeen.includes(sp.id) ? prevSeen : [...prevSeen, sp.id];

        workingState = {
          ...workingState,
          pokemon: [...workingState.pokemon, mon],
          discoveredSpeciesIds: discovered,
          seenSpeciesIds: seen,
        };

        rewardSummary = {
          kind: 'new_species',
          money: rewardMoney,
          pe: rewardPe,
          pokemonSpeciesId: sp.id,
          pokemonName: sp.name,
          pokemonSlug: sp.slug,
          pokemonGender: mon.gender,
          pokemonUid: mon.uid,
        };
      } else if (pickedBucket === 'missing_gender') {
        const pick = pickRandom(rng, missingGenderCandidates);
        const forcedGender: PokemonGender = pick.missingGender;
        const mon = createPokemonInstance(
          {
            speciesId: pick.species.id,
            level: STARTER_INITIAL_LEVEL,
            location: 'pc',
            gender: forcedGender,
            ivs: rollReasonableStarterIvs(rng),
            isShiny: false,
          },
          rng,
        );
        const discovered = workingState.discoveredSpeciesIds.includes(pick.species.id)
          ? workingState.discoveredSpeciesIds
          : [...workingState.discoveredSpeciesIds, pick.species.id];
        const prevSeen = workingState.seenSpeciesIds ?? workingState.discoveredSpeciesIds;
        const seen = prevSeen.includes(pick.species.id)
          ? prevSeen
          : [...prevSeen, pick.species.id];

        workingState = {
          ...workingState,
          pokemon: [...workingState.pokemon, mon],
          discoveredSpeciesIds: discovered,
          seenSpeciesIds: seen,
        };

        rewardSummary = {
          kind: 'missing_gender',
          money: rewardMoney,
          pe: rewardPe,
          pokemonSpeciesId: pick.species.id,
          pokemonName: pick.species.name,
          pokemonSlug: pick.species.slug,
          pokemonGender: mon.gender,
          pokemonUid: mon.uid,
        };
      } else {
        const evoCandidates = getEligibleEvolutionItemsForDailyReward(workingState);
        const evoItemId = pickRandom(
          rng,
          evoCandidates.length > 0 ? evoCandidates : unlockedEvoItems,
        );
        const meta = getShopItemById(evoItemId);
        const prevStock = getOwnedConsumableCount(workingState, evoItemId);
        workingState = {
          ...workingState,
          ownedConsumableItems: {
            ...(workingState.ownedConsumableItems ?? {}),
            [evoItemId]: prevStock + 1,
          },
        };
        rewardSummary = {
          kind: 'evolution_item',
          money: rewardMoney,
          pe: rewardPe,
          itemId: evoItemId,
          itemName: meta?.name ?? evoItemId,
          isSpecialItem: false,
        };
      }
    } else if (rng.next() < 0.55) {
      // 3A) Respaldo jugoso: Menta de Naturaleza
      const mintMeta = CONSUMABLE_SHOP_ITEMS.find((i) => i.id === 'menta_naturaleza');
      const currentMints = getOwnedConsumableCount(workingState, 'menta_naturaleza');
      workingState = {
        ...workingState,
        ownedConsumableItems: {
          ...(workingState.ownedConsumableItems ?? {}),
          menta_naturaleza: currentMints + 1,
        },
      };
      rewardSummary = {
        kind: 'mint_pack',
        money: rewardMoney,
        pe: rewardPe,
        itemId: 'menta_naturaleza',
        itemName: mintMeta?.name ?? 'Menta de Naturaleza',
        isSpecialItem: false,
      };
    } else {
      // 3B) Respaldo jugoso: Botín extra de ₽ + PE
      const bonusMoney = Math.round(rewardMoney * 0.5);
      const bonusPe = isElite ? 8 : 4;
      rewardMoney += bonusMoney;
      rewardPe += bonusPe;
      workingState = {
        ...workingState,
        money: workingState.money + bonusMoney,
        specialPoints: workingState.specialPoints + bonusPe,
      };
      rewardSummary = {
        kind: 'currency_pack',
        money: rewardMoney,
        pe: rewardPe,
      };
    }
  }

  const finalState: SaveState = {
    ...workingState,
    dailyChallenge: {
      ...challenge,
      status: 'won',
      grantedReward: rewardSummary,
    },
  };

  return {
    ok: true,
    state: finalState,
    message: `¡Has vencido al Retador Diario ${challenge.trainerName}!`,
    won: true,
    reward: rewardSummary,
  };
}
