import { useSyncExternalStore } from 'react';
import { getHabitatDisplayName } from '../data/habitats';
import { getBreedingItemById, getShopItemById } from '../data/items';
import type { RegionId } from '../data/regions';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  abandonActiveLeagueGauntlet,
  addBreederToBattleTeam,
  advanceExpeditionEncounter,
  applyFreeEvolutionItemToPokemon,
  applyNatureMint,
  assignFamilyToBreedingZone,
  assignGroupToBreedingZone,
  assignPokemonToBreeding,
  assignPokemonToBreedingZone,
  assignPokemonToEvTraining,
  assignPokemonToHabitat,
  assignPokemonToLevelTraining,
  buyHabitatBreedingZone,
  buyHabitatIncubator,
  buyShopItem,
  chooseEvolutionBranch,
  clearBreedingZone,
  closeAbandonedDailyChallengeOnBoot,
  completeDailyChallengeBattle,
  completeLeagueBattle,
  completeTutorial,
  createInitialTutorialState,
  createPokemonInstance,
  declineDailyChallenge,
  detachBattleTeamFromBreedingZones,
  ensureDailyChallengeForToday,
  ensureLeagueProgressMigrated,
  executeBulkSendPcToHabitats,
  getOwnedItemCount,
  grantTutorialDitto,
  isPerfectPokemon,
  KANTO_STARTER_CHOICES,
  markSpeciesSeen,
  markTutorialStarterMovesReviewed,
  migrateBreedingItemsV2,
  migrateEconomyScaleToCurrent,
  migrateSpeciesConfigsToFinalStage,
  moveBattleTeamMember,
  moveHabitatOrder,
  movePokemonToEvaluation,
  movePokemonToPc,
  performSafariAction,
  reconcileBreedingZoneAutomation,
  reconcileTutorialState,
  releasePokemon,
  removePokemonFromBattleTeam,
  removePokemonFromTraining,
  replaceBreederInBreedingZone,
  replaceBreederInGroup,
  resetAllPokemonEvs,
  resetBreedingZoneOptionsToInherited,
  resetPokemonEvStat,
  rollReasonableStarterIvs,
  setBreederEquippedSpecialItem,
  setBreederSlotEquippedSpecialItem,
  setBreedingZoneEquippedItem,
  setTrainingLuckyEgg,
  setBreedingZoneSupplySource,
  setPokemonMoves,
  setTrainingEvStat,
  skipTutorial,
  startDailyChallengeBattle,
  startLeagueBattle,
  sendFamilyPcToHabitats,
  type AssignFamilyToZoneOptions,
  type BattleOutcome,
  type BreedingZoneItemSlot,
  type ClearBreedingZoneOptions,
  type CompleteDailyChallengeResult,
  type CompleteLeagueBattleResult,
  type StartDailyChallengeResult,
  type StartLeagueBattleResult,
  simulateTick,
  STARTER_INITIAL_LEVEL,
  startExpedition,
  swapBattleTeamMembers,
  syncHabitatCapacitiesToCurve,
  togglePokemonFavorite,
  trimBreedingZoneQueuesToCap,
  unlockHabitat,
  updateBreedingZoneOptions,
  updateBreedingZoneTargets,
  updateGlobalBreedingSettings,
  updateHabitatBreedingSettingsOverride,
  updateSpeciesBreedingConfig,
  upgradeHabitat,
  vacateBreedingZone,
  type ActionResult,
  type ExpeditionSession,
  type KantoStarterSpeciesId,
  type NewPokemonRouteOutcome,
  type PokeballId,
  type Rng,
  type SafariAction,
  type SendFamilyToHabitatsOptions,
  type StartExpeditionOptions,
  type TickResult,
  type VisitorVisitReport,
} from '../engine';
import {
  loadCloudSyncMeta,
  saveCloudSyncMeta,
} from '../persistence/cloudSaveRepository';
import {
  createInitialSaveState,
  LocalSaveRepository,
} from '../persistence/localSaveRepository';
import type {
  BreedingZoneItemId,
  BreedingZoneSettings,
  Evs,
  EvolutionShopItemId,
  HabitatId,
  ZoneBreedingSpecialItemId,
  ImportSaveResult,
  SaveRepository,
  SaveState,
  SpeciesBreedingConfig,
} from '../types';

export interface OfflineSummary {
  elapsedSeconds: number;
  wasClamped: boolean;
  moneyEarned: number;
  entryFeesEarned: number;
  capturesMoneyEarned: number;
  visitorsCount: number;
  specialPointsEarned: number;
  eggsCreatedCount: number;
  visitorCapturesCount: number;
  hatchedCount: number;
  hatchedShiniesCount: number;
  hatchedPerfectsCount: number;
  evolvedCount: number;
  plotsMaturedCount: number;
}

export interface RecentHatchEvent {
  id: string;
  timestamp: string;
  speciesId: number;
  speciesName: string;
  isShiny: boolean;
  outcome: NewPokemonRouteOutcome;
}

export interface StoredVisitorReport extends VisitorVisitReport {
  id: string;
  timestamp: string;
}

export interface ActionFeedback {
  kind: 'ok' | 'error';
  text: string;
}

export type CloudMutationPriority = 'debounced' | 'immediate';

export interface CloudMutationEvent {
  seq: number;
  priority: CloudMutationPriority;
  reason: string;
}

export interface GameStoreSnapshot {
  state: SaveState;
  needsStarterSelection: boolean;
  offlineSummary: OfflineSummary | null;
  recentHatches: RecentHatchEvent[];
  visitorReports: StoredVisitorReport[];
  unreadVisitorReportsCount: number;
  feedback: ActionFeedback | null;
  activeExpedition: ExpeditionSession | null;
}

export const OFFLINE_SUMMARY_MIN_SECONDS = 3600;
const MAX_RECENT_HATCHES = 20;
export const MAX_VISITOR_REPORTS = 100;
const VISITOR_REPORTS_STORAGE_KEY = 'pkfary_visitor_reports_v1';

function loadVisitorReportsFromStorage(): StoredVisitorReport[] {
  if (typeof globalThis.localStorage === 'undefined') return [];
  try {
    const raw = globalThis.localStorage.getItem(VISITOR_REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoredVisitorReport =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as StoredVisitorReport).id === 'string' &&
              typeof (item as StoredVisitorReport).timestamp === 'string' &&
              typeof (item as StoredVisitorReport).totalMoney === 'number' &&
              Array.isArray((item as StoredVisitorReport).encounters),
          ),
      )
      .slice(0, MAX_VISITOR_REPORTS);
  } catch {
    return [];
  }
}

function saveVisitorReportsToStorage(reports: readonly StoredVisitorReport[]): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  try {
    globalThis.localStorage.setItem(
      VISITOR_REPORTS_STORAGE_KEY,
      JSON.stringify(reports.slice(0, MAX_VISITOR_REPORTS)),
    );
  } catch {
    // Ignorar errores de cuota o modo privado en Safari iOS
  }
}

/**
 * Crea una nueva partida con uno de los 3 iniciales de Kanto (#1 Bulbasaur, #4 Charmander, #7 Squirtle)
 * protegido en el PC a Nv. 5 con IVs aleatorios razonables (media ~100), 0 hábitats desbloqueados
 * y el tutorial guiado activo (Ditto se entrega al completar el combate inicial o al omitir el tutorial).
 */
export function createStarterSaveState(
  starterSpeciesId: KantoStarterSpeciesId,
  rng?: Rng,
): SaveState {
  const choice =
    KANTO_STARTER_CHOICES.find((c) => c.speciesId === starterSpeciesId) ??
    KANTO_STARTER_CHOICES[0];
  const base = createInitialSaveState(null);

  const starter = createPokemonInstance(
    {
      speciesId: choice.speciesId,
      level: STARTER_INITIAL_LEVEL,
      ivs: rollReasonableStarterIvs(rng),
      isShiny: false,
      location: 'pc',
      habitatId: null,
    },
    rng,
  );

  return {
    ...base,
    pokemon: [starter],
    discoveredSpeciesIds: [choice.speciesId],
    starterSpeciesId: choice.speciesId,
    tutorial: createInitialTutorialState(),
  };
}

/**
 * Crea una partida inicial jugable en el Claro de los Insectos (hábitat Bicho):
 * - Pareja de etapa final (Butterfree ♂ y ♀ Nv. 14) para poder probar ingresos y Zona de Cría desde el minuto 1.
 * - 1 Caterpie Nv. 5 para experimentar subida orgánica de nivel y evolución lineal.
 */
export function createPlayableInitialSaveState(): SaveState {
  const base = createInitialSaveState();

  const butterfreeMale = createPokemonInstance({
    speciesId: 12,
    level: 14,
    gender: 'M',
    ivs: { hp: 20, atk: 14, def: 16, spa: 24, spd: 20, spe: 22 },
    isShiny: false,
    location: 'habitat',
    habitatId: 'bicho',
  });

  const butterfreeFemale = createPokemonInstance({
    speciesId: 12,
    level: 14,
    gender: 'F',
    ivs: { hp: 22, atk: 12, def: 18, spa: 22, spd: 24, spe: 20 },
    isShiny: false,
    location: 'habitat',
    habitatId: 'bicho',
  });

  const caterpie = createPokemonInstance({
    speciesId: 10,
    level: 5,
    ivs: { hp: 16, atk: 15, def: 14, spa: 12, spd: 14, spe: 18 },
    isShiny: false,
    location: 'habitat',
    habitatId: 'bicho',
  });

  const starters = [butterfreeMale, butterfreeFemale, caterpie];

  return {
    ...base,
    pokemon: starters,
    discoveredSpeciesIds: [10, 12],
    habitats: {
      ...base.habitats,
      bicho: {
        ...base.habitats.bicho,
        pokemonUids: starters.map((p) => p.uid),
      },
    },
  };
}

export class GameStore {
  private readonly repository: SaveRepository;
  private readonly persistVisitorReports: boolean;
  private snapshot: GameStoreSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly mutationListeners = new Set<(event: CloudMutationEvent) => void>();
  private lastTickAtMs: number;
  private dirtySinceLastSave = false;
  private cloudDirty = false;
  private hasLocalUserChangesSinceCloudSync = false;
  private isFreshStarterSave = false;
  private visitorReportSeq = 0;
  private mutationSeq = 0;
  private bootLoadedUpdatedAt: string | null = null;
  private resumeAnchorUpdatedAt: string | null = null;
  private hasSyncedCloudThisSession = false;

  constructor(repository?: SaveRepository) {
    this.repository = repository ?? new LocalSaveRepository();
    this.persistVisitorReports = repository === undefined;
    this.lastTickAtMs = Date.now();

    const loaded = this.repository.load();
    let initialState: SaveState;
    let offlineSummary: OfflineSummary | null = null;
    let recentHatches: RecentHatchEvent[] = [];
    let visitorReports: StoredVisitorReport[] = this.persistVisitorReports
      ? loadVisitorReportsFromStorage()
      : [];
    let unreadVisitorReportsCount = 0;

    if (this.persistVisitorReports) {
      const cloudMeta = loadCloudSyncMeta();
      this.hasLocalUserChangesSinceCloudSync = cloudMeta.hasUnsyncedUserAction;
    }

    let needsStarterSelection = false;

    if (loaded) {
      this.bootLoadedUpdatedAt = loaded.updatedAt;
      const migrated = ensureDailyChallengeForToday(
        closeAbandonedDailyChallengeOnBoot(
          ensureLeagueProgressMigrated(
            migrateBreedingItemsV2(
              detachBattleTeamFromBreedingZones(
                trimBreedingZoneQueuesToCap(
                  migrateEconomyScaleToCurrent(
                    syncHabitatCapacitiesToCurve(
                      migrateSpeciesConfigsToFinalStage(loaded),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
      initialState = migrated;
      const elapsedSeconds = this.computeElapsedSecondsSince(loaded.updatedAt);
      if (elapsedSeconds >= 2) {
        const tickResult = simulateTick(initialState, elapsedSeconds);
        initialState = {
          ...tickResult.state,
          updatedAt: new Date().toISOString(),
        };
        recentHatches = this.extractHatchEvents(tickResult);
        const tickReports = this.extractVisitorReportsFromTick(tickResult);
        if (tickReports.length > 0) {
          visitorReports = this.mergeVisitorReports(visitorReports, tickReports);
          unreadVisitorReportsCount = Math.min(MAX_VISITOR_REPORTS, tickReports.length);
        }
        if (elapsedSeconds >= OFFLINE_SUMMARY_MIN_SECONDS) {
          offlineSummary = this.buildOfflineSummary(tickResult);
        }
        // No sobrescribimos localStorage todavía para conservar el updatedAt real en disco
        // si el usuario refresca (F5) antes de completar la reconciliación inicial con la nube.
        this.dirtySinceLastSave = true;
        this.cloudDirty = true;
      }
      this.isFreshStarterSave = false;
      needsStarterSelection = false;
    } else {
      initialState = createInitialSaveState();
      this.isFreshStarterSave = true;
      needsStarterSelection = true;
    }

    this.snapshot = {
      state: initialState,
      needsStarterSelection,
      offlineSummary,
      recentHatches,
      visitorReports,
      unreadVisitorReportsCount,
      feedback: null,
      activeExpedition: null,
    };
  }

  private computeElapsedSecondsSince(isoTimestamp: string): number {
    const parsed = Date.parse(isoTimestamp);
    if (!Number.isFinite(parsed)) return 0;
    const diffMs = Date.now() - parsed;
    if (diffMs <= 0) return 0;
    return diffMs / 1000;
  }

  private buildOfflineSummary(result: TickResult): OfflineSummary {
    let hatchedShiniesCount = 0;
    let hatchedPerfectsCount = 0;
    for (const record of result.hatched) {
      if (record.pokemon.isShiny) {
        hatchedShiniesCount += 1;
      }
      if (isPerfectPokemon(record.pokemon)) {
        hatchedPerfectsCount += 1;
      }
    }

    return {
      elapsedSeconds: result.elapsedSeconds,
      wasClamped: result.wasClamped,
      moneyEarned: result.moneyEarned,
      entryFeesEarned: result.entryFeesEarned,
      capturesMoneyEarned: Math.max(0, result.moneyEarned - result.entryFeesEarned),
      visitorsCount: result.visitorsCount,
      specialPointsEarned: result.specialPointsEarned,
      eggsCreatedCount: result.eggsCreated.length,
      visitorCapturesCount: result.visitorCaptures.length,
      hatchedCount: result.hatched.length,
      hatchedShiniesCount,
      hatchedPerfectsCount,
      evolvedCount: result.evolved.length,
      plotsMaturedCount: result.plotsMaturedCount,
    };
  }

  private extractHatchEvents(result: TickResult): RecentHatchEvent[] {
    if (result.hatched.length === 0) return [];
    const nowIso = new Date().toISOString();
    return result.hatched.map((record) => {
      const species = getSpeciesById(record.pokemon.speciesId);
      return {
        id: record.eggUid,
        timestamp: nowIso,
        speciesId: record.pokemon.speciesId,
        speciesName: species?.name ?? `#${record.pokemon.speciesId}`,
        isShiny: record.pokemon.isShiny,
        outcome: record.outcome,
      };
    });
  }

  private extractVisitorReportsFromTick(
    result: TickResult,
    timestamp = new Date().toISOString(),
  ): StoredVisitorReport[] {
    if (result.visitorReports.length === 0) return [];
    const nowMs = Date.now();
    return result.visitorReports.map((report) => {
      this.visitorReportSeq += 1;
      return {
        ...report,
        id: `vis-${nowMs}-${this.visitorReportSeq}`,
        timestamp,
      };
    });
  }

  private mergeVisitorReports(
    current: readonly StoredVisitorReport[],
    added: readonly StoredVisitorReport[],
  ): StoredVisitorReport[] {
    if (added.length === 0) return current as StoredVisitorReport[];
    const merged = [...[...added].reverse(), ...current].slice(0, MAX_VISITOR_REPORTS);
    if (this.persistVisitorReports) {
      saveVisitorReportsToStorage(merged);
    }
    return merged;
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private emitMutation(
    priority: CloudMutationPriority,
    reason: string,
    isUserAction = true,
  ): void {
    this.cloudDirty = true;
    if (isUserAction) {
      this.isFreshStarterSave = false;
      this.hasLocalUserChangesSinceCloudSync = true;
      if (this.persistVisitorReports) {
        const currentMeta = loadCloudSyncMeta();
        saveCloudSyncMeta({
          ...currentMeta,
          hasUnsyncedUserAction: true,
          lastUserActionAt: new Date().toISOString(),
        });
      }
    }
    this.mutationSeq += 1;
    const event: CloudMutationEvent = {
      seq: this.mutationSeq,
      priority,
      reason,
    };
    for (const listener of this.mutationListeners) {
      listener(event);
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  subscribeMutations = (listener: (event: CloudMutationEvent) => void): (() => void) => {
    this.mutationListeners.add(listener);
    return () => {
      this.mutationListeners.delete(listener);
    };
  };

  getSnapshot = (): GameStoreSnapshot => {
    return this.snapshot;
  };

  persistNow = (options?: { passive?: boolean }): void => {
    if (!this.dirtySinceLastSave) return;
    if (
      options?.passive &&
      this.persistVisitorReports &&
      !this.hasSyncedCloudThisSession &&
      !this.hasLocalUserChangesSinceCloudSync &&
      loadCloudSyncMeta().uid !== null
    ) {
      // Mientras aún no se ha reconciliado con la nube en esta sesión y no hubo acciones del jugador,
      // evitamos pisar el updatedAt real de localStorage con ticks pasivos (ej. al pulsar F5).
      return;
    }
    const stamped: SaveState = {
      ...this.snapshot.state,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.snapshot = {
      ...this.snapshot,
      state: stamped,
    };
    this.dirtySinceLastSave = false;
  };

  tickLive = (): void => {
    const now = Date.now();
    const dtSeconds = (now - this.lastTickAtMs) / 1000;
    this.lastTickAtMs = now;
    if (dtSeconds <= 0.1) return;

    const result = simulateTick(this.snapshot.state, dtSeconds);
    const nextState: SaveState = {
      ...result.state,
      updatedAt: new Date(now).toISOString(),
    };

    const newHatches = this.extractHatchEvents(result);
    const mergedHatches =
      newHatches.length > 0
        ? [...newHatches.reverse(), ...this.snapshot.recentHatches].slice(0, MAX_RECENT_HATCHES)
        : this.snapshot.recentHatches;

    const newReports = this.extractVisitorReportsFromTick(result, new Date(now).toISOString());
    const mergedVisitorReports = this.mergeVisitorReports(
      this.snapshot.visitorReports,
      newReports,
    );

    const offlineSummary =
      dtSeconds >= OFFLINE_SUMMARY_MIN_SECONDS
        ? this.buildOfflineSummary(result)
        : this.snapshot.offlineSummary;

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      recentHatches: mergedHatches,
      visitorReports: mergedVisitorReports,
      unreadVisitorReportsCount:
        newReports.length > 0
          ? Math.min(
              MAX_VISITOR_REPORTS,
              this.snapshot.unreadVisitorReportsCount + newReports.length,
            )
          : this.snapshot.unreadVisitorReportsCount,
      offlineSummary,
    };
    this.dirtySinceLastSave = true;
    this.cloudDirty = true;

    if (
      newHatches.length > 0 ||
      result.evolved.length > 0 ||
      result.visitorCaptures.length > 0
    ) {
      this.persistNow({ passive: true });
      this.emitMutation('debounced', 'live_event', false);
    }

    this.emit();
  };

  handleVisibilityResume = (): void => {
    const now = Date.now();
    const previousUpdatedAt = this.snapshot.state.updatedAt;
    const dtSeconds = Math.max(
      (now - this.lastTickAtMs) / 1000,
      this.computeElapsedSecondsSince(previousUpdatedAt),
    );
    this.lastTickAtMs = now;
    if (dtSeconds < 2) return;

    // Congela el timestamp real previo al tick offline para que useCloudSync compare
    // contra la nube con la antigüedad real y no con `now()`.
    if (this.resumeAnchorUpdatedAt === null) {
      this.resumeAnchorUpdatedAt = previousUpdatedAt;
    }

    const result = simulateTick(this.snapshot.state, dtSeconds);
    const nextState: SaveState = {
      ...result.state,
      updatedAt: new Date(now).toISOString(),
    };

    const newHatches = this.extractHatchEvents(result);
    const mergedHatches =
      newHatches.length > 0
        ? [...newHatches.reverse(), ...this.snapshot.recentHatches].slice(0, MAX_RECENT_HATCHES)
        : this.snapshot.recentHatches;

    const newReports = this.extractVisitorReportsFromTick(result, new Date(now).toISOString());
    const mergedVisitorReports = this.mergeVisitorReports(
      this.snapshot.visitorReports,
      newReports,
    );

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      recentHatches: mergedHatches,
      visitorReports: mergedVisitorReports,
      unreadVisitorReportsCount:
        newReports.length > 0
          ? Math.min(
              MAX_VISITOR_REPORTS,
              this.snapshot.unreadVisitorReportsCount + newReports.length,
            )
          : this.snapshot.unreadVisitorReportsCount,
      offlineSummary:
        dtSeconds >= OFFLINE_SUMMARY_MIN_SECONDS
          ? this.buildOfflineSummary(result)
          : this.snapshot.offlineSummary,
    };
    this.dirtySinceLastSave = true;
    this.cloudDirty = true;
    this.persistNow({ passive: true });
    this.emit();
  };

  private applyEngineResult(
    result: ActionResult<SaveState>,
    successText?: string,
  ): boolean {
    if (!result.ok) {
      this.snapshot = {
        ...this.snapshot,
        feedback: { kind: 'error', text: result.error },
      };
      this.emit();
      return false;
    }

    const reconciled = reconcileTutorialState(result.state);
    const stamped: SaveState = {
      ...reconciled,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();

    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      feedback: successText ? { kind: 'ok', text: successText } : null,
    };
    this.emitMutation('debounced', 'engine_action');
    this.emit();
    return true;
  }

  unlockHabitat = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      unlockHabitat(this.snapshot.state, habitatId),
      '¡Hábitat desbloqueado!',
    );
  };

  upgradeHabitat = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      upgradeHabitat(this.snapshot.state, habitatId),
      '¡Área del hábitat mejorada!',
    );
  };

  moveHabitatOrder = (habitatId: HabitatId, delta: -1 | 1): boolean => {
    return this.applyEngineResult(moveHabitatOrder(this.snapshot.state, habitatId, delta));
  };

  startExpedition = (zoneId: string, options?: StartExpeditionOptions): boolean => {
    const result = startExpedition(this.snapshot.state, zoneId, undefined, options);
    if (!result.ok) {
      this.snapshot = {
        ...this.snapshot,
        feedback: { kind: 'error', text: result.error },
      };
      this.emit();
      return false;
    }

    const reconciled = reconcileTutorialState(result.state);
    const stamped: SaveState = {
      ...reconciled,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();

    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      activeExpedition: result.session,
      feedback: null,
    };
    this.emitMutation('debounced', 'expedition_start');
    this.emit();
    return true;
  };

  performSafariAction = (
    action: SafariAction,
    ballId: PokeballId = 'safari_ball',
  ): boolean => {
    if (!this.snapshot.activeExpedition) return false;

    const result = performSafariAction(
      this.snapshot.state,
      this.snapshot.activeExpedition,
      action,
      { ballId },
    );
    if (!result.ok) {
      this.snapshot = {
        ...this.snapshot,
        feedback: { kind: 'error', text: result.error },
      };
      this.emit();
      return false;
    }

    const wasTutorialCaterpieStep =
      this.snapshot.state.tutorial &&
      !this.snapshot.state.tutorial.completed &&
      this.snapshot.state.tutorial.step === 'expedition_caterpies';

    const stateChanged = result.state !== this.snapshot.state;
    let nextState = reconcileTutorialState(result.state);
    if (stateChanged || nextState !== result.state) {
      nextState = {
        ...nextState,
        updatedAt: new Date().toISOString(),
      };
      this.repository.save(nextState);
      this.dirtySinceLastSave = false;
      this.lastTickAtMs = Date.now();
    }

    // Al capturar los 2 Caterpie del tutorial (♂ + ♀), cerramos automáticamente la expedición
    // para que el jugador pase al siguiente paso sin recorrer encuentros sobrantes.
    const completedTutorialCaterpies =
      wasTutorialCaterpieStep &&
      nextState.tutorial?.step === 'unlock_bug_habitat';
    const nextSession: ExpeditionSession = completedTutorialCaterpies
      ? {
          ...result.session,
          encountersRemaining: 0,
          finished: true,
          log: [
            '¡Has capturado tu pareja de Caterpie (♂ y ♀)! Expedición del tutorial completada.',
            ...result.session.log,
          ].slice(0, 12),
        }
      : result.session;

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      activeExpedition: nextSession,
      feedback: null,
    };
    if (result.caughtSpeciesName) {
      this.emitMutation('immediate', 'expedition_capture');
    } else if (stateChanged) {
      this.emitMutation('debounced', 'expedition_action');
    }
    this.emit();
    return true;
  };

  nextExpeditionEncounter = (): void => {
    if (!this.snapshot.activeExpedition) return;
    const nextSession = advanceExpeditionEncounter(
      this.snapshot.activeExpedition,
      undefined,
      this.snapshot.state,
    );
    let nextState = this.snapshot.state;
    if (nextSession.currentEncounter) {
      const marked = markSpeciesSeen(nextState, nextSession.currentEncounter.speciesId);
      if (marked !== nextState) {
        nextState = {
          ...marked,
          updatedAt: new Date().toISOString(),
        };
        this.repository.save(nextState);
        this.dirtySinceLastSave = false;
        this.lastTickAtMs = Date.now();
        this.emitMutation('debounced', 'species_seen');
      }
    }
    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      activeExpedition: nextSession,
    };
    this.emit();
  };

  exitExpedition = (): void => {
    if (!this.snapshot.activeExpedition) return;
    this.snapshot = {
      ...this.snapshot,
      activeExpedition: null,
    };
    this.persistNow();
    this.emitMutation('immediate', 'expedition_end');
    this.emit();
  };

  assignToHabitat = (
    pokemonUid: string,
    habitatId: HabitatId,
    options?: {
      detachFromBattleTeam?: boolean;
      teamReplacementUid?: string | null;
    },
  ): boolean => {
    const msg = options?.detachFromBattleTeam
      ? options.teamReplacementUid
        ? 'Pokémon enviado al hábitat. Sustituto añadido al Equipo.'
        : 'Pokémon enviado al hábitat y retirado del Equipo.'
      : 'Pokémon enviado al hábitat.';
    return this.applyEngineResult(
      assignPokemonToHabitat(this.snapshot.state, pokemonUid, habitatId, options),
      msg,
    );
  };

  assignToBreeding = (pokemonUid: string, targetFamilyId?: number): boolean => {
    return this.applyEngineResult(
      assignPokemonToBreeding(this.snapshot.state, pokemonUid, targetFamilyId),
      'Asignado a la Zona de Cría.',
    );
  };

  buyHabitatBreedingZone = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      buyHabitatBreedingZone(this.snapshot.state, habitatId),
      '🧬 Nueva Zona de Cría añadida al hábitat.',
    );
  };

  buyHabitatIncubator = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      buyHabitatIncubator(this.snapshot.state, habitatId),
      '🥚 Nueva incubadora añadida al hábitat.',
    );
  };

  assignGroupToBreedingZone = (
    habitatId: HabitatId,
    zoneId: string,
    groupId: number,
  ): boolean => {
    const sp = getSpeciesById(groupId);
    return this.applyEngineResult(
      assignGroupToBreedingZone(this.snapshot.state, habitatId, zoneId, groupId),
      sp ? `Zona de Cría asignada a ${sp.name}.` : 'Zona de Cría asignada.',
    );
  };

  clearBreedingZone = (
    habitatId: HabitatId,
    zoneId: string,
    options?: ClearBreedingZoneOptions,
  ): boolean => {
    const discardEggs = options?.discardEggs ?? true;
    return this.applyEngineResult(
      clearBreedingZone(this.snapshot.state, habitatId, zoneId, options),
      discardEggs
        ? 'Zona de Cría vaciada; sus Pokémon han vuelto al PC.'
        : 'Pokémon devueltos al PC; la Zona de Cría queda reservada hasta que eclosionen sus huevos.',
    );
  };

  assignPokemonToBreedingZone = (
    habitatId: HabitatId,
    zoneId: string,
    pokemonUid: string,
    role: 'breeder' | 'queue',
    options?: {
      detachFromBattleTeam?: boolean;
      detachFromTraining?: boolean;
      teamReplacementUid?: string | null;
    },
  ): boolean => {
    const baseMsg =
      role === 'breeder'
        ? 'Asignado a la pareja de cría.'
        : 'Añadido a la cola de evaluación de la Zona de Cría.';
    const msg = options?.detachFromTraining
      ? `${baseMsg} Retirado de Entrenamiento.`
      : options?.detachFromBattleTeam
        ? options.teamReplacementUid
          ? `${baseMsg} Sustituto añadido al Equipo.`
          : `${baseMsg} Retirado del Equipo de Combate.`
        : baseMsg;
    return this.applyEngineResult(
      assignPokemonToBreedingZone(
        this.snapshot.state,
        habitatId,
        zoneId,
        pokemonUid,
        role,
        options,
      ),
      msg,
    );
  };

  replaceBreederInBreedingZone = (
    habitatId: HabitatId,
    zoneId: string,
    candidateUid: string,
    replacedUid: string,
  ): boolean => {
    return this.applyEngineResult(
      replaceBreederInBreedingZone(
        this.snapshot.state,
        habitatId,
        zoneId,
        candidateUid,
        replacedUid,
      ),
      'Reproductor actualizado en la Zona de Cría.',
    );
  };

  updateBreedingZoneOptions = (
    habitatId: HabitatId,
    zoneId: string,
    patch: Partial<BreedingZoneSettings>,
  ): boolean => {
    return this.applyEngineResult(
      updateBreedingZoneOptions(this.snapshot.state, habitatId, zoneId, patch),
    );
  };

  updateBreedingZoneTargets = (
    habitatId: HabitatId,
    zoneId: string,
    patch: { targetNature?: SaveState['pokemon'][number]['nature'] | null; targetAbility?: string | null },
  ): boolean => {
    return this.applyEngineResult(
      updateBreedingZoneTargets(this.snapshot.state, habitatId, zoneId, patch),
    );
  };

  resetBreedingZoneOptionsToInherited = (habitatId: HabitatId, zoneId: string): boolean => {
    return this.applyEngineResult(
      resetBreedingZoneOptionsToInherited(this.snapshot.state, habitatId, zoneId),
      'Ajustes de la Zona de Cría restablecidos a los heredados.',
    );
  };

  updateGlobalBreedingSettings = (patch: Partial<BreedingZoneSettings>): void => {
    const nextState = updateGlobalBreedingSettings(this.snapshot.state, patch);
    this.applyEngineResult({ ok: true, state: nextState }, 'Ajustes globales de cría actualizados.');
  };

  updateHabitatBreedingSettingsOverride = (
    habitatId: HabitatId,
    overridePatch: Partial<BreedingZoneSettings> | null,
  ): void => {
    const nextState = updateHabitatBreedingSettingsOverride(
      this.snapshot.state,
      habitatId,
      overridePatch,
    );
    const habName = getHabitatDisplayName(habitatId, this.snapshot.state.habitats[habitatId].level);
    this.applyEngineResult(
      { ok: true, state: nextState },
      overridePatch === null
        ? `${habName} vuelve a heredar los ajustes globales de cría.`
        : `Ajustes de cría personalizados para ${habName}.`,
    );
  };

  vacateBreedingZone = (habitatId: HabitatId, zoneId: string): boolean => {
    return this.applyEngineResult(
      vacateBreedingZone(this.snapshot.state, habitatId, zoneId),
      'Zona de Cría liberada; sus Pokémon volvieron al PC y sus objetos a la mochila.',
    );
  };

  assignFamilyToBreedingZone = (
    habitatId: HabitatId,
    zoneId: string,
    groupId: number,
    options: AssignFamilyToZoneOptions,
  ): boolean => {
    const res = assignFamilyToBreedingZone(
      this.snapshot.state,
      habitatId,
      zoneId,
      groupId,
      options,
    );
    if (!res.ok) {
      return this.applyEngineResult(res);
    }
    const sp = getSpeciesById(groupId);
    const parts: string[] = [
      `${res.state.assignedBreeders} en pareja`,
      ...(res.state.assignedQueue > 0 ? [`${res.state.assignedQueue} a cola`] : []),
      ...(res.state.sentToHabitat > 0 ? [`${res.state.sentToHabitat} al hábitat`] : []),
    ];
    return this.applyEngineResult(
      { ok: true, state: res.state.state },
      `${sp?.name ?? 'Familia'} asignada a Zona de Cría (${parts.join(' · ')}).`,
    );
  };

  sendFamilyPcToHabitats = (
    groupId: number,
    options?: SendFamilyToHabitatsOptions,
  ): boolean => {
    const res = sendFamilyPcToHabitats(this.snapshot.state, groupId, options);
    if (!res.ok) {
      return this.applyEngineResult(res);
    }
    const sp = getSpeciesById(groupId);
    return this.applyEngineResult(
      { ok: true, state: res.state.state },
      `${res.state.sentCount} ${sp?.name ?? 'Pokémon'} enviados al hábitat.`,
    );
  };

  executeBulkSendPcToHabitats = (approvedSpecialUids: readonly string[] = []): boolean => {
    const res = executeBulkSendPcToHabitats(this.snapshot.state, approvedSpecialUids);
    if (!res.ok) {
      return this.applyEngineResult(res);
    }
    return this.applyEngineResult(
      { ok: true, state: res.state.state },
      `Enviados ${res.state.movedCount} Pokémon excedentes del PC a hábitats compatibles.`,
    );
  };

  replaceBreeder = (
    candidateUid: string,
    replacedBreederUid: string,
    targetFamilyId?: number,
  ): boolean => {
    return this.applyEngineResult(
      replaceBreederInGroup(
        this.snapshot.state,
        candidateUid,
        replacedBreederUid,
        targetFamilyId,
      ),
      'Reproductor actualizado en la Zona de Cría.',
    );
  };

  moveToEvaluation = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      movePokemonToEvaluation(this.snapshot.state, pokemonUid),
      'Movido a Evaluación.',
    );
  };

  moveToPc = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      movePokemonToPc(this.snapshot.state, pokemonUid),
      'Guardado en la reserva.',
    );
  };

  releasePokemon = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      releasePokemon(this.snapshot.state, pokemonUid),
      'Pokémon liberado al Safari.',
    );
  };

  updateFamilyConfig = (
    familyId: number,
    patch: Partial<
      Pick<
        SpeciesBreedingConfig,
        | 'autoRelease'
        | 'autoReleaseShinies'
        | 'autoReleaseFinalStageOnly'
        | 'targetHabitatId'
        | 'autoEvolveBranch'
      >
    >,
  ): boolean => {
    return this.applyEngineResult(
      updateSpeciesBreedingConfig(this.snapshot.state, familyId, patch),
    );
  };

  chooseEvolutionBranch = (pokemonUid: string, targetSpeciesId: number): boolean => {
    const targetSpecies = getSpeciesById(targetSpeciesId);
    return this.applyEngineResult(
      chooseEvolutionBranch(this.snapshot.state, pokemonUid, targetSpeciesId),
      targetSpecies ? `¡Ha evolucionado a ${targetSpecies.name}!` : '¡Evolución completada!',
    );
  };

  buyShopItem = (itemId: import('../types').ShopItemId): boolean => {
    const item = getShopItemById(itemId);
    const result = buyShopItem(this.snapshot.state, itemId);
    const totalOwned = result.ok ? getOwnedItemCount(result.state, itemId) : 0;
    return this.applyEngineResult(
      result,
      item
        ? `${item.icon} ${item.name} comprado (Total: ${totalOwned}).`
        : '¡Objeto comprado!',
    );
  };

  applyNatureMint = (
    pokemonUid: string,
    targetNature: import('../types').NatureId,
  ): boolean => {
    const result = applyNatureMint(this.snapshot.state, pokemonUid, targetNature);
    return this.applyEngineResult(
      result,
      `🌿 Menta aplicada: ahora combate con naturaleza ${targetNature}.`,
    );
  };

  setBreederSlotEquippedSpecialItem = (
    habitatId: HabitatId,
    zoneId: string,
    slotIndex: 0 | 1,
    itemId: ZoneBreedingSpecialItemId | null,
  ): boolean => {
    const item = getBreedingItemById(itemId);
    return this.applyEngineResult(
      setBreederSlotEquippedSpecialItem(this.snapshot.state, habitatId, zoneId, slotIndex, itemId),
      item
        ? `${item.icon} ${item.name} equipado en el slot ${slotIndex === 0 ? '♂' : '♀'}.`
        : `Objeto retirado del slot ${slotIndex === 0 ? '♂' : '♀'}.`,
    );
  };

  setBreederEquippedSpecialItem = (
    habitatId: HabitatId,
    zoneId: string,
    breederUid: string,
    itemId: ZoneBreedingSpecialItemId | null,
  ): boolean => {
    const item = getBreedingItemById(itemId);
    return this.applyEngineResult(
      setBreederEquippedSpecialItem(this.snapshot.state, habitatId, zoneId, breederUid, itemId),
      item
        ? `${item.icon} ${item.name} equipado en el progenitor.`
        : 'Objeto retirado del progenitor.',
    );
  };

  setTrainingLuckyEgg = (pokemonUid: string, equip: boolean): boolean => {
    return this.applyEngineResult(
      setTrainingLuckyEgg(this.snapshot.state, pokemonUid, equip),
      equip
        ? '🥚 Huevo Suerte equipado (×2 XP en Entrenamiento de Nivel).'
        : '🥚 Huevo Suerte devuelto a la Mochila.',
    );
  };

  setBreedingZoneEquippedItem = (
    habitatId: HabitatId,
    zoneId: string,
    itemId: BreedingZoneItemId | null,
    slot?: BreedingZoneItemSlot,
  ): boolean => {
    const item = getBreedingItemById(itemId);
    return this.applyEngineResult(
      setBreedingZoneEquippedItem(this.snapshot.state, habitatId, zoneId, itemId, slot),
      item
        ? `${item.icon} ${item.name} equipado en esta Zona de Cría.`
        : 'Objeto retirado de esta Zona de Cría.',
    );
  };

  /** Herramienta exclusiva de desarrollo (`import.meta.env.DEV`): inyecta ₽ y/o PE para pruebas locales. */
  devAddResources = (moneyDelta: number, specialPointsDelta: number): boolean => {
    if (!import.meta.env.DEV) return false;
    const nextMoney = Math.max(0, this.snapshot.state.money + moneyDelta);
    const nextPe = Math.max(0, this.snapshot.state.specialPoints + specialPointsDelta);
    const parts: string[] = [];
    if (moneyDelta > 0) parts.push(`+${moneyDelta.toLocaleString('es-ES')} ₽`);
    if (specialPointsDelta > 0) parts.push(`+${specialPointsDelta} PE`);
    return this.applyEngineResult(
      {
        ok: true,
        state: {
          ...this.snapshot.state,
          money: nextMoney,
          specialPoints: nextPe,
        },
      },
      parts.length > 0 ? `🛠️ Dev: ${parts.join(' · ')} añadidos.` : undefined,
    );
  };

  /** Herramienta exclusiva de desarrollo (`import.meta.env.DEV`): añade un Pokémon al PC para pruebas locales. */
  devAddPokemon = (speciesId: number, level = 30): boolean => {
    if (!import.meta.env.DEV) return false;
    const sp = getSpeciesById(speciesId);
    if (!sp) return false;
    const mon = createPokemonInstance({
      speciesId,
      level,
      location: 'pc',
    });
    const nextDiscovered = this.snapshot.state.discoveredSpeciesIds.includes(speciesId)
      ? this.snapshot.state.discoveredSpeciesIds
      : [...this.snapshot.state.discoveredSpeciesIds, speciesId];
    return this.applyEngineResult(
      {
        ok: true,
        state: {
          ...this.snapshot.state,
          pokemon: [...this.snapshot.state.pokemon, mon],
          discoveredSpeciesIds: nextDiscovered,
        },
      },
      `🛠️ Dev: ${sp.name} Nv. ${level} añadido al PC.`,
    );
  };

  /** Herramienta exclusiva de desarrollo (`import.meta.env.DEV`): adelanta la simulación `seconds` segundos. */
  devFastForwardSeconds = (seconds: number): boolean => {
    if (!import.meta.env.DEV || seconds <= 0) return false;
    const nowIso = new Date().toISOString();
    const result = simulateTick(this.snapshot.state, seconds);
    const nextState: SaveState = {
      ...result.state,
      updatedAt: nowIso,
    };

    const newHatches = this.extractHatchEvents(result);
    const mergedHatches =
      newHatches.length > 0
        ? [...newHatches.reverse(), ...this.snapshot.recentHatches].slice(0, MAX_RECENT_HATCHES)
        : this.snapshot.recentHatches;

    const newReports = this.extractVisitorReportsFromTick(result, nowIso);
    const mergedVisitorReports = this.mergeVisitorReports(
      this.snapshot.visitorReports,
      newReports,
    );

    const hoursLabel =
      seconds >= 3600 && seconds % 3600 === 0
        ? `${seconds / 3600} h`
        : `${Math.round(seconds / 60)} min`;

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      recentHatches: mergedHatches,
      visitorReports: mergedVisitorReports,
      unreadVisitorReportsCount:
        newReports.length > 0
          ? Math.min(
              MAX_VISITOR_REPORTS,
              this.snapshot.unreadVisitorReportsCount + newReports.length,
            )
          : this.snapshot.unreadVisitorReportsCount,
      offlineSummary:
        seconds >= OFFLINE_SUMMARY_MIN_SECONDS
          ? this.buildOfflineSummary(result)
          : this.snapshot.offlineSummary,
      feedback: {
        kind: 'ok',
        text: `🛠️ Dev: +${hoursLabel} simuladas (${result.hatched.length} huevos, ${result.evolved.length} evos, ${result.visitorCaptures.length} capturas).`,
      },
    };
    this.dirtySinceLastSave = true;
    this.persistNow();
    this.emitMutation('debounced', 'dev_fast_forward', true);
    this.emit();
    return true;
  };

  exportJson = (): string => {
    return this.repository.exportJson(this.snapshot.state);
  };

  importJson = (jsonText: string): ImportSaveResult => {
    const result = this.repository.importJson(jsonText);
    if (!result.ok) {
      this.snapshot = {
        ...this.snapshot,
        feedback: { kind: 'error', text: result.error },
      };
      this.emit();
      return result;
    }

    const nextState: SaveState = ensureDailyChallengeForToday(
      closeAbandonedDailyChallengeOnBoot(
        ensureLeagueProgressMigrated(
          migrateBreedingItemsV2(
            detachBattleTeamFromBreedingZones(
              trimBreedingZoneQueuesToCap(
                migrateEconomyScaleToCurrent(
                  syncHabitatCapacitiesToCurve(
                    migrateSpeciesConfigsToFinalStage(result.state),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    this.repository.save(nextState);
    this.lastTickAtMs = Date.now();
    this.dirtySinceLastSave = false;
    this.snapshot = {
      state: nextState,
      needsStarterSelection: false,
      offlineSummary: null,
      recentHatches: [],
      visitorReports: [],
      unreadVisitorReportsCount: 0,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: `Partida importada (${Math.floor(nextState.money).toLocaleString('es-ES')} ₽).`,
      },
    };
    if (this.persistVisitorReports) {
      saveVisitorReportsToStorage([]);
    }
    this.emitMutation('immediate', 'import_save');
    this.emit();
    return result;
  };

  startNewGame = (
    starterSpeciesId: KantoStarterSpeciesId,
    rng?: Rng,
    options?: { skipTutorial?: boolean },
  ): void => {
    this.repository.clear();
    let fresh = createStarterSaveState(starterSpeciesId, rng);
    if (options?.skipTutorial) {
      fresh = skipTutorial(fresh, rng);
    }
    const choice =
      KANTO_STARTER_CHOICES.find((c) => c.speciesId === starterSpeciesId) ??
      KANTO_STARTER_CHOICES[0];
    const starterName = getSpeciesById(choice.speciesId)?.name ?? `#${choice.speciesId}`;

    this.repository.save(fresh);
    this.lastTickAtMs = Date.now();
    this.dirtySinceLastSave = false;
    this.snapshot = {
      state: fresh,
      needsStarterSelection: false,
      offlineSummary: null,
      recentHatches: [],
      visitorReports: [],
      unreadVisitorReportsCount: 0,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: options?.skipTutorial
          ? `¡Nueva partida iniciada con ${starterName} y Ditto!`
          : `¡Aventura iniciada con ${starterName}! Sigue la guía para empezar.`,
      },
    };
    if (this.persistVisitorReports) {
      saveVisitorReportsToStorage([]);
    }
    this.emitMutation('immediate', 'reset_save');
    this.emit();
  };

  resetSave = (starterSpeciesId: KantoStarterSpeciesId = 1): void => {
    this.startNewGame(starterSpeciesId);
  };

  /**
   * Devuelve el timestamp real de referencia para reconciliar con la nube
   * (evita que el tick offline al arrancar o volver de segundo plano haga parecer
   * "más nueva" una partida local antigua respecto a otra jugada más recientemente en otro dispositivo).
   */
  getSyncAnchorUpdatedAt = (): string => {
    if (this.resumeAnchorUpdatedAt) {
      return this.resumeAnchorUpdatedAt;
    }
    if (!this.hasSyncedCloudThisSession && this.bootLoadedUpdatedAt) {
      return this.bootLoadedUpdatedAt;
    }
    return this.snapshot.state.updatedAt;
  };

  isFreshUntouchedSave = (): boolean => {
    return this.isFreshStarterSave;
  };

  hasPendingCloudChanges = (): boolean => {
    return this.cloudDirty;
  };

  hasUserChangesSinceCloudSync = (): boolean => {
    return this.hasLocalUserChangesSinceCloudSync;
  };

  markCloudSynced = (): void => {
    this.hasSyncedCloudThisSession = true;
    this.bootLoadedUpdatedAt = null;
    this.resumeAnchorUpdatedAt = null;
    this.cloudDirty = false;
    this.hasLocalUserChangesSinceCloudSync = false;
    this.isFreshStarterSave = false;
  };

  replaceStateFromCloud = (remoteState: SaveState): void => {
    let nextState: SaveState = ensureDailyChallengeForToday(
      closeAbandonedDailyChallengeOnBoot(
        ensureLeagueProgressMigrated(
          migrateBreedingItemsV2(
            detachBattleTeamFromBreedingZones(
              trimBreedingZoneQueuesToCap(
                migrateEconomyScaleToCurrent(
                  syncHabitatCapacitiesToCurve(
                    migrateSpeciesConfigsToFinalStage(remoteState),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    let offlineSummary: OfflineSummary | null = null;
    let recentHatches: RecentHatchEvent[] = [];
    let visitorReports: StoredVisitorReport[] = [];
    let unreadVisitorReportsCount = 0;

    const elapsedSeconds = this.computeElapsedSecondsSince(remoteState.updatedAt);
    if (elapsedSeconds >= 2) {
      const tickResult = simulateTick(nextState, elapsedSeconds);
      nextState = {
        ...tickResult.state,
        updatedAt: new Date().toISOString(),
      };
      recentHatches = this.extractHatchEvents(tickResult);
      const tickReports = this.extractVisitorReportsFromTick(tickResult);
      if (tickReports.length > 0) {
        visitorReports = this.mergeVisitorReports(visitorReports, tickReports);
        unreadVisitorReportsCount = Math.min(
          MAX_VISITOR_REPORTS,
          unreadVisitorReportsCount + tickReports.length,
        );
      }
      if (elapsedSeconds >= OFFLINE_SUMMARY_MIN_SECONDS) {
        offlineSummary = this.buildOfflineSummary(tickResult);
      }
    }
    this.repository.save(nextState);
    this.lastTickAtMs = Date.now();
    this.dirtySinceLastSave = false;
    this.cloudDirty = false;
    this.hasLocalUserChangesSinceCloudSync = false;
    this.isFreshStarterSave = false;
    this.hasSyncedCloudThisSession = true;
    this.bootLoadedUpdatedAt = null;
    this.resumeAnchorUpdatedAt = null;
    this.snapshot = {
      state: nextState,
      needsStarterSelection: false,
      offlineSummary,
      recentHatches,
      visitorReports,
      unreadVisitorReportsCount,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: `☁️ Partida sincronizada desde la nube (${Math.floor(nextState.money).toLocaleString('es-ES')} ₽).`,
      },
    };
    this.emit();
  };

  markVisitorReportsRead = (): void => {
    if (this.snapshot.unreadVisitorReportsCount === 0) return;
    this.snapshot = {
      ...this.snapshot,
      unreadVisitorReportsCount: 0,
    };
    this.emit();
  };

  clearVisitorReports = (): void => {
    if (
      this.snapshot.visitorReports.length === 0 &&
      this.snapshot.unreadVisitorReportsCount === 0
    ) {
      return;
    }
    if (this.persistVisitorReports) {
      saveVisitorReportsToStorage([]);
    }
    this.snapshot = {
      ...this.snapshot,
      visitorReports: [],
      unreadVisitorReportsCount: 0,
    };
    this.emit();
  };

  dismissOfflineSummary = (): void => {
    if (!this.snapshot.offlineSummary) return;
    this.snapshot = {
      ...this.snapshot,
      offlineSummary: null,
    };
    this.emit();
  };

  clearFeedback = (): void => {
    if (!this.snapshot.feedback) return;
    this.snapshot = {
      ...this.snapshot,
      feedback: null,
    };
    this.emit();
  };

  togglePokemonFavorite = (pokemonUid: string): boolean => {
    const mon = this.snapshot.state.pokemon.find((p) => p.uid === pokemonUid);
    const willBeFav = !mon?.isFavorite;
    return this.applyEngineResult(
      togglePokemonFavorite(this.snapshot.state, pokemonUid),
      willBeFav ? 'Marcado como Favorito.' : 'Quitado de Favoritos.',
    );
  };

  addPokemonToBattleTeam = (
    pokemonUid: string,
    options?: { replacementBreederUid?: string | null },
  ): boolean => {
    return this.applyEngineResult(
      addBreederToBattleTeam(this.snapshot.state, pokemonUid, options),
      options?.replacementBreederUid
        ? 'Pokémon añadido al Equipo y pareja de cría reemplazada.'
        : 'Pokémon añadido al Equipo de Combate.',
    );
  };

  removePokemonFromBattleTeam = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      removePokemonFromBattleTeam(this.snapshot.state, pokemonUid),
      'Pokémon retirado del Equipo de Combate.',
    );
  };

  moveBattleTeamMember = (pokemonUid: string, delta: -1 | 1): boolean => {
    return this.applyEngineResult(
      moveBattleTeamMember(this.snapshot.state, pokemonUid, delta),
    );
  };

  swapBattleTeamMembers = (firstUid: string, secondUid: string): boolean => {
    return this.applyEngineResult(
      swapBattleTeamMembers(this.snapshot.state, firstUid, secondUid),
    );
  };

  assignPokemonToLevelTraining = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      assignPokemonToLevelTraining(this.snapshot.state, pokemonUid),
      'Pokémon enviado a Entrenamiento de Nivel (1× XP).',
    );
  };

  assignPokemonToEvTraining = (pokemonUid: string, stat: keyof Evs): boolean => {
    return this.applyEngineResult(
      assignPokemonToEvTraining(this.snapshot.state, pokemonUid, stat),
      'Pokémon enviado a Entrenamiento de EVs.',
    );
  };

  setTrainingEvStat = (pokemonUid: string, stat: keyof Evs): boolean => {
    return this.applyEngineResult(
      setTrainingEvStat(this.snapshot.state, pokemonUid, stat),
    );
  };

  removePokemonFromTraining = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      removePokemonFromTraining(this.snapshot.state, pokemonUid),
      'Pokémon retirado de Entrenamiento al PC.',
    );
  };

  resetPokemonEvStat = (pokemonUid: string, stat: keyof Evs): boolean => {
    return this.applyEngineResult(
      resetPokemonEvStat(this.snapshot.state, pokemonUid, stat),
      'EVs de la estadística reseteados a 0.',
    );
  };

  resetAllPokemonEvs = (pokemonUid: string): boolean => {
    return this.applyEngineResult(
      resetAllPokemonEvs(this.snapshot.state, pokemonUid),
      'Todos los EVs del Pokémon han sido reseteados a 0.',
    );
  };

  setPokemonMoves = (pokemonUid: string, moveIds: number[]): boolean => {
    return this.applyEngineResult(
      setPokemonMoves(this.snapshot.state, pokemonUid, moveIds),
      'Movimientos de combate actualizados.',
    );
  };

  applyFreeEvolutionItem = (
    itemId: EvolutionShopItemId,
    pokemonUid: string,
    targetSpeciesId?: number,
  ): boolean => {
    const targetSp = targetSpeciesId ? getSpeciesById(targetSpeciesId) : undefined;
    return this.applyEngineResult(
      applyFreeEvolutionItemToPokemon(this.snapshot.state, itemId, pokemonUid, targetSpeciesId),
      targetSp ? `¡Ha evolucionado a ${targetSp.name}!` : '¡Evolución completada!',
    );
  };

  /**
   * Reconcilia las automatizaciones de una Zona de Cría al abrirla o cerrarla.
   * No hace nada (sin guardar ni emitir) si el estado ya estaba sincronizado.
   */
  reconcileBreedingZone = (habitatId: HabitatId, zoneId: string): void => {
    const nextState = reconcileBreedingZoneAutomation(this.snapshot.state, habitatId, zoneId);
    if (nextState === this.snapshot.state) return;
    this.applyEngineResult({ ok: true, state: nextState });
  };

  setBreedingZoneSupplySource = (
    targetHabitatId: HabitatId,
    targetZoneId: string,
    source: { habitatId: HabitatId; zoneId: string } | null,
  ): boolean => {
    return this.applyEngineResult(
      setBreedingZoneSupplySource(this.snapshot.state, targetHabitatId, targetZoneId, source),
      source
        ? 'Enlace de abastecimiento de pareja activado.'
        : 'Enlace de abastecimiento desactivado.',
    );
  };

  startLeagueBattle = (regionId: RegionId): StartLeagueBattleResult => {
    const res = startLeagueBattle(this.snapshot.state, regionId);
    if (!res.ok) {
      this.applyEngineResult({ ok: false, error: res.message });
      return res;
    }
    if (res.state !== this.snapshot.state) {
      this.applyEngineResult({ ok: true, state: res.state });
    }
    return res;
  };

  completeLeagueBattle = (
    regionId: RegionId,
    outcome: BattleOutcome,
  ): CompleteLeagueBattleResult => {
    const res = completeLeagueBattle(this.snapshot.state, regionId, outcome);
    if (!res.ok) {
      this.applyEngineResult({ ok: false, error: res.message });
      return res;
    }
    this.applyEngineResult({ ok: true, state: res.state }, res.message);
    return res;
  };

  abandonLeagueGauntlet = (): boolean => {
    const res = abandonActiveLeagueGauntlet(this.snapshot.state);
    return this.applyEngineResult(
      res,
      'Reto de Liga abandonado. Se conserva el daño recibido.',
    );
  };

  ensureDailyChallengeToday = (): void => {
    const next = ensureDailyChallengeForToday(this.snapshot.state);
    if (next === this.snapshot.state) return;
    this.snapshot = {
      ...this.snapshot,
      state: next,
    };
    this.dirtySinceLastSave = true;
    this.persistNow({ passive: true });
    this.emit();
  };

  startDailyChallengeBattle = (): StartDailyChallengeResult => {
    const res = startDailyChallengeBattle(this.snapshot.state);
    if (!res.ok) {
      this.applyEngineResult({ ok: false, error: res.message });
      return res;
    }
    const stamped: SaveState = {
      ...res.state,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();
    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      feedback: null,
    };
    this.emitMutation('immediate', 'daily_challenge_start');
    this.emit();
    return { ...res, state: stamped };
  };

  completeDailyChallengeBattle = (
    outcome: BattleOutcome,
  ): CompleteDailyChallengeResult => {
    const res = completeDailyChallengeBattle(this.snapshot.state, outcome);
    if (!res.ok) {
      this.applyEngineResult({ ok: false, error: res.message });
      return res;
    }
    const stamped: SaveState = {
      ...res.state,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();
    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      feedback: { kind: res.won ? 'ok' : 'error', text: res.message },
    };
    this.emitMutation('immediate', 'daily_challenge_complete');
    this.emit();
    return { ...res, state: stamped };
  };

  declineDailyChallenge = (): boolean => {
    const res = declineDailyChallenge(this.snapshot.state);
    if (!res.ok) {
      this.applyEngineResult(res);
      return false;
    }
    const stamped: SaveState = {
      ...res.state,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();
    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      feedback: {
        kind: 'ok',
        text: 'Retador Diario rechazado. Volverá mañana con un nuevo desafío.',
      },
    };
    this.emitMutation('immediate', 'daily_challenge_decline');
    this.emit();
    return true;
  };

  markTutorialStarterMovesReviewed = (): void => {
    const next = markTutorialStarterMovesReviewed(this.snapshot.state);
    if (next === this.snapshot.state) return;
    this.applyEngineResult({ ok: true, state: next });
  };

  claimTutorialDitto = (): boolean => {
    const next = grantTutorialDitto(this.snapshot.state);
    return this.applyEngineResult(
      { ok: true, state: next },
      '¡Has recibido al único Ditto conocido! Guardado en tu PC.',
    );
  };

  completeTutorial = (): boolean => {
    const next = completeTutorial(this.snapshot.state);
    return this.applyEngineResult(
      { ok: true, state: next },
      '¡Tutorial completado! Ya tienes libertad total en PKFary.',
    );
  };

  skipTutorial = (): boolean => {
    const next = skipTutorial(this.snapshot.state);
    return this.applyEngineResult(
      { ok: true, state: next },
      'Tutorial omitido. Ditto ha sido guardado en tu PC y tu 1.er hábitat es gratis.',
    );
  };
}

let singletonStore: GameStore | null = null;

export function getGameStore(): GameStore {
  if (!singletonStore) {
    singletonStore = new GameStore();
  }
  return singletonStore;
}

export function useGameStore(): GameStoreSnapshot & { store: GameStore } {
  const store = getGameStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { ...snapshot, store };
}
