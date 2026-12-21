import { useSyncExternalStore } from 'react';
import { HABITAT_MAP } from '../data/habitats';
import { CROP_MAP, RECIPE_MAP } from '../data/recipes';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  advanceExpeditionEncounter,
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  buyEggFromShop,
  chooseEvolutionBranch,
  craftRecipe,
  createEggShopState,
  createPokemonInstance,
  ensureEggShopState,
  harvestAllReadyPlots,
  harvestPlot,
  markSpeciesSeen,
  migrateSpeciesConfigsToFinalStage,
  movePokemonToEvaluation,
  movePokemonToPc,
  performSafariAction,
  plantCrop,
  refreshEggShop,
  releasePokemon,
  replaceBreederInGroup,
  simulateTick,
  startExpedition,
  syncHabitatCapacitiesToCurve,
  unlockGardenPlot,
  unlockHabitat,
  updateSpeciesBreedingConfig,
  upgradeHabitat,
  applyGlobalFeast,
  applyHabitatFood,
  applyIncubatorTonic,
  applySafariCandyOnHabitat,
  type ActionResult,
  type ExpeditionSession,
  type NewPokemonRouteOutcome,
  type PokeballId,
  type SafariAction,
  type StartExpeditionOptions,
  type TickResult,
  type VisitorCaptureRecord,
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
  CraftableItemId,
  CropId,
  HabitatId,
  ImportSaveResult,
  SaveRepository,
  SaveState,
  SpeciesBreedingConfig,
} from '../types';

export interface OfflineSummary {
  elapsedSeconds: number;
  wasClamped: boolean;
  moneyEarned: number;
  specialPointsEarned: number;
  eggsCreatedCount: number;
  visitorCapturesCount: number;
  hatchedCount: number;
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

export interface RecentVisitorCaptureEvent extends VisitorCaptureRecord {
  id: string;
  timestamp: string;
}

export type ActivityLogCategory = 'capture' | 'egg' | 'evolution' | 'other';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category: ActivityLogCategory;
  icon: string;
  text: string;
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
  offlineSummary: OfflineSummary | null;
  recentHatches: RecentHatchEvent[];
  recentVisitorCaptures: RecentVisitorCaptureEvent[];
  activityLog: ActivityLogEntry[];
  unreadActivityCount: number;
  feedback: ActionFeedback | null;
  activeExpedition: ExpeditionSession | null;
}

const OFFLINE_BANNER_MIN_SECONDS = 60;
const MAX_RECENT_HATCHES = 20;
const MAX_RECENT_CAPTURES = 20;
export const MAX_ACTIVITY_LOG_ENTRIES = 100;
const ACTIVITY_LOG_STORAGE_KEY = 'pkfary_activity_log_v1';

function loadActivityLogFromStorage(): ActivityLogEntry[] {
  if (typeof globalThis.localStorage === 'undefined') return [];
  try {
    const raw = globalThis.localStorage.getItem(ACTIVITY_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ActivityLogEntry =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as ActivityLogEntry).id === 'string' &&
              typeof (item as ActivityLogEntry).timestamp === 'string' &&
              typeof (item as ActivityLogEntry).text === 'string',
          ),
      )
      .slice(0, MAX_ACTIVITY_LOG_ENTRIES);
  } catch {
    return [];
  }
}

function saveActivityLogToStorage(entries: readonly ActivityLogEntry[]): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  try {
    globalThis.localStorage.setItem(
      ACTIVITY_LOG_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_ACTIVITY_LOG_ENTRIES)),
    );
  } catch {
    // Ignorar errores de cuota o modo privado en Safari iOS
  }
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

  const starterState: SaveState = {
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

  return {
    ...starterState,
    eggShop: createEggShopState(starterState),
  };
}

export class GameStore {
  private readonly repository: SaveRepository;
  private readonly persistActivityLog: boolean;
  private snapshot: GameStoreSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly mutationListeners = new Set<(event: CloudMutationEvent) => void>();
  private lastTickAtMs: number;
  private dirtySinceLastSave = false;
  private cloudDirty = false;
  private hasLocalUserChangesSinceCloudSync = false;
  private isFreshStarterSave = false;
  private activitySeq = 0;
  private mutationSeq = 0;
  private bootLoadedUpdatedAt: string | null = null;
  private resumeAnchorUpdatedAt: string | null = null;
  private hasSyncedCloudThisSession = false;

  constructor(repository?: SaveRepository) {
    this.repository = repository ?? new LocalSaveRepository();
    this.persistActivityLog = repository === undefined;
    this.lastTickAtMs = Date.now();

    const loaded = this.repository.load();
    let initialState: SaveState;
    let offlineSummary: OfflineSummary | null = null;
    let recentHatches: RecentHatchEvent[] = [];
    let recentVisitorCaptures: RecentVisitorCaptureEvent[] = [];
    let activityLog: ActivityLogEntry[] = this.persistActivityLog
      ? loadActivityLogFromStorage()
      : [];
    let unreadActivityCount = 0;

    if (this.persistActivityLog) {
      const cloudMeta = loadCloudSyncMeta();
      this.hasLocalUserChangesSinceCloudSync = cloudMeta.hasUnsyncedUserAction;
    }

    if (loaded) {
      this.bootLoadedUpdatedAt = loaded.updatedAt;
      const migrated = syncHabitatCapacitiesToCurve(
        migrateSpeciesConfigsToFinalStage(loaded),
      );
      initialState = {
        ...migrated,
        eggShop: ensureEggShopState(migrated),
      };
      const elapsedSeconds = this.computeElapsedSecondsSince(loaded.updatedAt);
      if (elapsedSeconds >= 2) {
        const tickResult = simulateTick(initialState, elapsedSeconds);
        initialState = {
          ...tickResult.state,
          updatedAt: new Date().toISOString(),
        };
        recentHatches = this.extractHatchEvents(tickResult);
        recentVisitorCaptures = this.extractCaptureEvents(tickResult);
        const tickActivities = this.extractActivityFromTick(tickResult);
        if (tickActivities.length > 0) {
          activityLog = [...tickActivities.reverse(), ...activityLog].slice(
            0,
            MAX_ACTIVITY_LOG_ENTRIES,
          );
          unreadActivityCount = tickActivities.length;
          if (this.persistActivityLog) {
            saveActivityLogToStorage(activityLog);
          }
        }
        if (elapsedSeconds >= OFFLINE_BANNER_MIN_SECONDS) {
          offlineSummary = this.buildOfflineSummary(tickResult);
        }
        // No sobrescribimos localStorage todavía para conservar el updatedAt real en disco
        // si el usuario refresca (F5) antes de completar la reconciliación inicial con la nube.
        this.dirtySinceLastSave = true;
        this.cloudDirty = true;
      }
      this.isFreshStarterSave = false;
    } else {
      initialState = createPlayableInitialSaveState();
      this.isFreshStarterSave = true;
      this.repository.save(initialState);
    }

    this.snapshot = {
      state: initialState,
      offlineSummary,
      recentHatches,
      recentVisitorCaptures,
      activityLog,
      unreadActivityCount,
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
    return {
      elapsedSeconds: result.elapsedSeconds,
      wasClamped: result.wasClamped,
      moneyEarned: result.moneyEarned,
      specialPointsEarned: result.specialPointsEarned,
      eggsCreatedCount: result.eggsCreated.length,
      visitorCapturesCount: result.visitorCaptures.length,
      hatchedCount: result.hatched.length,
      evolvedCount: result.evolved.length,
      plotsMaturedCount: result.plotsMaturedCount,
    };
  }

  private extractCaptureEvents(result: TickResult): RecentVisitorCaptureEvent[] {
    if (result.visitorCaptures.length === 0) return [];
    const nowIso = new Date().toISOString();
    return result.visitorCaptures.map((record, idx) => ({
      ...record,
      id: `${record.pokemonUid}-${nowIso}-${idx}`,
      timestamp: nowIso,
    }));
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

  private createActivityEntry(
    category: ActivityLogCategory,
    icon: string,
    text: string,
    timestamp = new Date().toISOString(),
  ): ActivityLogEntry {
    this.activitySeq += 1;
    return {
      id: `act-${Date.now()}-${this.activitySeq}`,
      timestamp,
      category,
      icon,
      text,
    };
  }

  private mergeActivityEntries(
    current: readonly ActivityLogEntry[],
    added: readonly ActivityLogEntry[],
  ): ActivityLogEntry[] {
    if (added.length === 0) return current as ActivityLogEntry[];
    const merged = [...[...added].reverse(), ...current].slice(0, MAX_ACTIVITY_LOG_ENTRIES);
    if (this.persistActivityLog) {
      saveActivityLogToStorage(merged);
    }
    return merged;
  }

  private extractActivityFromTick(result: TickResult): ActivityLogEntry[] {
    const entries: ActivityLogEntry[] = [];
    const nowIso = new Date().toISOString();

    for (const cap of result.visitorCaptures) {
      const shinyPrefix = cap.isShiny ? '✨ ' : '';
      const peSuffix = cap.specialPointsEarned > 0 ? ` · +${cap.specialPointsEarned} PE` : '';
      entries.push(
        this.createActivityEntry(
          'capture',
          '🎯',
          `${shinyPrefix}${cap.speciesName} capturado: +${cap.moneyEarned} ₽${peSuffix}`,
          nowIso,
        ),
      );
    }

    for (const egg of result.eggsCreated) {
      const sp = getSpeciesById(egg.speciesId);
      entries.push(
        this.createActivityEntry(
          'egg',
          '🥚',
          `Nuevo huevo de ${sp?.name ?? `#${egg.speciesId}`}`,
          nowIso,
        ),
      );
    }

    for (const record of result.hatched) {
      const sp = getSpeciesById(record.pokemon.speciesId);
      const shinyPrefix = record.pokemon.isShiny ? '✨ ' : '';
      const dest =
        record.outcome === 'habitat'
          ? 'Hábitat'
          : record.outcome === 'released'
            ? 'Suelta auto'
            : 'PC';
      entries.push(
        this.createActivityEntry(
          'egg',
          '🐣',
          `${shinyPrefix}${sp?.name ?? `#${record.pokemon.speciesId}`} eclosionado → ${dest}`,
          nowIso,
        ),
      );
    }

    for (const evo of result.evolved) {
      const fromSp = getSpeciesById(evo.fromSpeciesId);
      const toSp = getSpeciesById(evo.toSpeciesId);
      entries.push(
        this.createActivityEntry(
          'evolution',
          '✨',
          `${fromSp?.name ?? `#${evo.fromSpeciesId}`} evolucionó a ${toSp?.name ?? `#${evo.toSpeciesId}`}`,
          nowIso,
        ),
      );
    }

    return entries;
  }

  private appendSingleActivity(
    category: ActivityLogCategory,
    icon: string,
    text: string,
  ): void {
    const entry = this.createActivityEntry(category, icon, text);
    const merged = this.mergeActivityEntries(this.snapshot.activityLog, [entry]);
    this.snapshot = {
      ...this.snapshot,
      activityLog: merged,
      unreadActivityCount: Math.min(
        MAX_ACTIVITY_LOG_ENTRIES,
        this.snapshot.unreadActivityCount + 1,
      ),
    };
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
      if (this.persistActivityLog) {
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
      this.persistActivityLog &&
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

    const newCaptures = this.extractCaptureEvents(result);
    const mergedCaptures =
      newCaptures.length > 0
        ? [...newCaptures.reverse(), ...this.snapshot.recentVisitorCaptures].slice(
            0,
            MAX_RECENT_CAPTURES,
          )
        : this.snapshot.recentVisitorCaptures;

    const newActivities = this.extractActivityFromTick(result);
    const mergedActivityLog = this.mergeActivityEntries(
      this.snapshot.activityLog,
      newActivities,
    );

    const offlineSummary =
      dtSeconds >= OFFLINE_BANNER_MIN_SECONDS
        ? this.buildOfflineSummary(result)
        : this.snapshot.offlineSummary;

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      recentHatches: mergedHatches,
      recentVisitorCaptures: mergedCaptures,
      activityLog: mergedActivityLog,
      unreadActivityCount:
        newActivities.length > 0
          ? Math.min(
              MAX_ACTIVITY_LOG_ENTRIES,
              this.snapshot.unreadActivityCount + newActivities.length,
            )
          : this.snapshot.unreadActivityCount,
      offlineSummary,
    };
    this.dirtySinceLastSave = true;
    this.cloudDirty = true;

    if (
      newHatches.length > 0 ||
      result.evolved.length > 0 ||
      result.visitorCaptures.length > 0
    ) {
      this.persistNow();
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

    const newCaptures = this.extractCaptureEvents(result);
    const mergedCaptures =
      newCaptures.length > 0
        ? [...newCaptures.reverse(), ...this.snapshot.recentVisitorCaptures].slice(
            0,
            MAX_RECENT_CAPTURES,
          )
        : this.snapshot.recentVisitorCaptures;

    const newActivities = this.extractActivityFromTick(result);
    const mergedActivityLog = this.mergeActivityEntries(
      this.snapshot.activityLog,
      newActivities,
    );

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      recentHatches: mergedHatches,
      recentVisitorCaptures: mergedCaptures,
      activityLog: mergedActivityLog,
      unreadActivityCount:
        newActivities.length > 0
          ? Math.min(
              MAX_ACTIVITY_LOG_ENTRIES,
              this.snapshot.unreadActivityCount + newActivities.length,
            )
          : this.snapshot.unreadActivityCount,
      offlineSummary:
        dtSeconds >= OFFLINE_BANNER_MIN_SECONDS
          ? this.buildOfflineSummary(result)
          : this.snapshot.offlineSummary,
    };
    this.dirtySinceLastSave = true;
    this.cloudDirty = true;
    this.persistNow();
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

    const stamped: SaveState = {
      ...result.state,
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
    const ok = this.applyEngineResult(
      unlockHabitat(this.snapshot.state, habitatId),
      '¡Hábitat desbloqueado!',
    );
    if (ok) {
      const habitat = HABITAT_MAP[habitatId];
      this.appendSingleActivity(
        'other',
        '🏞️',
        `Hábitat desbloqueado: ${habitat?.name ?? habitatId}`,
      );
      this.emit();
    }
    return ok;
  };

  upgradeHabitat = (habitatId: HabitatId): boolean => {
    const ok = this.applyEngineResult(
      upgradeHabitat(this.snapshot.state, habitatId),
      '¡Área del hábitat mejorada!',
    );
    if (ok) {
      const habitat = HABITAT_MAP[habitatId];
      const level = this.snapshot.state.habitats[habitatId]?.level ?? 1;
      this.appendSingleActivity(
        'other',
        '⬆️',
        `${habitat?.name ?? habitatId} mejorado a Nv. ${level}`,
      );
      this.emit();
    }
    return ok;
  };

  unlockGardenPlot = (plotId: number): boolean => {
    return this.applyEngineResult(
      unlockGardenPlot(this.snapshot.state, plotId),
      `¡Parcela #${plotId + 1} del huerto desbloqueada!`,
    );
  };

  plantCrop = (plotId: number, cropId: CropId): boolean => {
    const crop = CROP_MAP[cropId];
    return this.applyEngineResult(
      plantCrop(this.snapshot.state, plotId, cropId),
      crop ? `${crop.icon} ${crop.name} plantado en parcela #${plotId + 1}.` : 'Cultivo plantado.',
    );
  };

  harvestPlot = (plotId: number): boolean => {
    const result = harvestPlot(this.snapshot.state, plotId);
    if (!result.ok) {
      return this.applyEngineResult(result);
    }
    const summary = Object.entries(result.harvested)
      .map(([id, qty]) => {
        const crop = CROP_MAP[id as CropId];
        return `${crop.icon} +${qty} ${crop.name}`;
      })
      .join(', ');
    const ok = this.applyEngineResult(
      { ok: true, state: result.state },
      `Cosechado: ${summary}.`,
    );
    if (ok) {
      this.appendSingleActivity('other', '🌱', `Cosecha: ${summary}`);
      this.emit();
    }
    return ok;
  };

  harvestAllPlots = (): boolean => {
    const result = harvestAllReadyPlots(this.snapshot.state);
    if (!result.ok) {
      return this.applyEngineResult(result);
    }
    const summary = Object.entries(result.harvested)
      .map(([id, qty]) => {
        const crop = CROP_MAP[id as CropId];
        return `${crop.icon} +${qty}`;
      })
      .join(' · ');
    const ok = this.applyEngineResult(
      { ok: true, state: result.state },
      `¡Cosecha completa! ${summary}`,
    );
    if (ok) {
      this.appendSingleActivity('other', '🌱', `Cosecha: ${summary}`);
      this.emit();
    }
    return ok;
  };

  craftRecipe = (recipeId: CraftableItemId): boolean => {
    const recipe = RECIPE_MAP[recipeId];
    return this.applyEngineResult(
      craftRecipe(this.snapshot.state, recipeId),
      recipe
        ? `Fabricado: ${recipe.icon} +${recipe.outputQty} ${recipe.name}.`
        : 'Objeto fabricado.',
    );
  };

  applyHabitatFood = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      applyHabitatFood(this.snapshot.state, habitatId),
      '🧁 Pokécubo Safari activado (+35 % ingresos durante 10 min).',
    );
  };

  applyGlobalFeast = (): boolean => {
    return this.applyEngineResult(
      applyGlobalFeast(this.snapshot.state),
      '🍱 ¡Festín Gourmet activado! (+25 % ingresos y +10 satisfacción).',
    );
  };

  applyIncubatorTonic = (): boolean => {
    const result = applyIncubatorTonic(this.snapshot.state);
    if (!result.ok) {
      return this.applyEngineResult(result);
    }

    const stamped: SaveState = {
      ...result.state,
      updatedAt: new Date().toISOString(),
    };
    this.repository.save(stamped);
    this.dirtySinceLastSave = false;
    this.lastTickAtMs = Date.now();

    const nowIso = new Date().toISOString();
    const newHatches: RecentHatchEvent[] = result.hatched.map((record) => {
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

    const mergedHatches =
      newHatches.length > 0
        ? [...newHatches.reverse(), ...this.snapshot.recentHatches].slice(
            0,
            MAX_RECENT_HATCHES,
          )
        : this.snapshot.recentHatches;

    const tonicHatchActivities: ActivityLogEntry[] = result.hatched.map((record) => {
      const sp = getSpeciesById(record.pokemon.speciesId);
      const shinyPrefix = record.pokemon.isShiny ? '✨ ' : '';
      const dest =
        record.outcome === 'habitat'
          ? 'Hábitat'
          : record.outcome === 'released'
            ? 'Suelta auto'
            : 'PC';
      return this.createActivityEntry(
        'egg',
        '🐣',
        `${shinyPrefix}${sp?.name ?? `#${record.pokemon.speciesId}`} eclosionado → ${dest}`,
        nowIso,
      );
    });
    const mergedActivityLog = this.mergeActivityEntries(
      this.snapshot.activityLog,
      tonicHatchActivities,
    );

    this.snapshot = {
      ...this.snapshot,
      state: stamped,
      recentHatches: mergedHatches,
      activityLog: mergedActivityLog,
      unreadActivityCount:
        tonicHatchActivities.length > 0
          ? Math.min(
              MAX_ACTIVITY_LOG_ENTRIES,
              this.snapshot.unreadActivityCount + tonicHatchActivities.length,
            )
          : this.snapshot.unreadActivityCount,
      feedback: {
        kind: 'ok',
        text:
          newHatches.length > 0
            ? `🧪 Tónico aplicado: ¡${newHatches.length} huevo(s) eclosionado(s)!`
            : '🧪 Tónico Incubador aplicado (-2 min a los huevos activos).',
      },
    };
    this.emitMutation('debounced', 'incubator_tonic');
    this.emit();
    return true;
  };

  applySafariCandyOnHabitat = (habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      applySafariCandyOnHabitat(this.snapshot.state, habitatId),
      '🍬 Caramelo Safari usado (+2 niveles a los Pokémon del hábitat).',
    );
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

    const stamped: SaveState = {
      ...result.state,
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

    const stateChanged = result.state !== this.snapshot.state;
    let nextState = result.state;
    if (stateChanged) {
      nextState = {
        ...result.state,
        updatedAt: new Date().toISOString(),
      };
      this.repository.save(nextState);
      this.dirtySinceLastSave = false;
      this.lastTickAtMs = Date.now();
    }

    this.snapshot = {
      ...this.snapshot,
      state: nextState,
      activeExpedition: result.session,
      feedback: result.caughtSpeciesName
        ? { kind: 'ok', text: `¡${result.caughtSpeciesName} capturado!` }
        : null,
    };
    if (result.caughtSpeciesName) {
      this.appendSingleActivity(
        'capture',
        '🧭',
        `${result.caughtSpeciesName} capturado en expedición`,
      );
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

  assignToHabitat = (pokemonUid: string, habitatId: HabitatId): boolean => {
    return this.applyEngineResult(
      assignPokemonToHabitat(this.snapshot.state, pokemonUid, habitatId),
      'Pokémon enviado al hábitat.',
    );
  };

  assignToBreeding = (pokemonUid: string, targetFamilyId?: number): boolean => {
    return this.applyEngineResult(
      assignPokemonToBreeding(this.snapshot.state, pokemonUid, targetFamilyId),
      'Asignado a la Zona de Cría.',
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
    const ok = this.applyEngineResult(
      chooseEvolutionBranch(this.snapshot.state, pokemonUid, targetSpeciesId),
      targetSpecies ? `¡Ha evolucionado a ${targetSpecies.name}!` : '¡Evolución completada!',
    );
    if (ok && targetSpecies) {
      this.appendSingleActivity('evolution', '✨', `Evolución completada: ${targetSpecies.name}`);
      this.emit();
    }
    return ok;
  };

  buyEggFromShop = (offerId: string): boolean => {
    const offer = this.snapshot.state.eggShop?.offers.find((o) => o.id === offerId);
    const wasDiscovered = offer
      ? this.snapshot.state.discoveredSpeciesIds.includes(offer.speciesId)
      : false;
    const ok = this.applyEngineResult(
      buyEggFromShop(this.snapshot.state, offerId),
      '🥚 ¡Huevo comprado y colocado en la incubadora de tienda!',
    );
    if (ok && offer) {
      const sp = getSpeciesById(offer.speciesId);
      const label = wasDiscovered
        ? `Huevo de ${sp?.name ?? `#${offer.speciesId}`}`
        : 'Huevo Misterioso';
      this.appendSingleActivity('egg', '🥚', `${label} comprado (-${offer.priceMoney} ₽)`);
      this.emit();
    }
    return ok;
  };

  refreshEggShop = (): boolean => {
    return this.applyEngineResult(
      refreshEggShop(this.snapshot.state),
      '🔄 Tienda de Huevos renovada con nuevas existencias.',
    );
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

    const migrated = migrateSpeciesConfigsToFinalStage(result.state);
    this.lastTickAtMs = Date.now();
    this.dirtySinceLastSave = false;
    this.snapshot = {
      state: {
        ...migrated,
        eggShop: ensureEggShopState(migrated),
      },
      offlineSummary: null,
      recentHatches: [],
      recentVisitorCaptures: [],
      activityLog: [],
      unreadActivityCount: 0,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: `Partida importada (${Math.floor(result.state.money).toLocaleString('es-ES')} ₽).`,
      },
    };
    if (this.persistActivityLog) {
      saveActivityLogToStorage([]);
    }
    this.emitMutation('immediate', 'import_save');
    this.emit();
    return result;
  };

  resetSave = (): void => {
    this.repository.clear();
    const fresh = createPlayableInitialSaveState();
    this.repository.save(fresh);
    this.lastTickAtMs = Date.now();
    this.dirtySinceLastSave = false;
    this.snapshot = {
      state: fresh,
      offlineSummary: null,
      recentHatches: [],
      recentVisitorCaptures: [],
      activityLog: [],
      unreadActivityCount: 0,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: 'Partida reiniciada en el Claro de los Insectos.',
      },
    };
    if (this.persistActivityLog) {
      saveActivityLogToStorage([]);
    }
    this.emitMutation('immediate', 'reset_save');
    this.emit();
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
    const migrated = syncHabitatCapacitiesToCurve(
      migrateSpeciesConfigsToFinalStage(remoteState),
    );
    let nextState: SaveState = {
      ...migrated,
      eggShop: ensureEggShopState(migrated),
    };
    let offlineSummary: OfflineSummary | null = null;
    let recentHatches: RecentHatchEvent[] = [];
    let recentVisitorCaptures: RecentVisitorCaptureEvent[] = [];
    let activityLog = this.snapshot.activityLog;
    let unreadActivityCount = this.snapshot.unreadActivityCount;

    const elapsedSeconds = this.computeElapsedSecondsSince(remoteState.updatedAt);
    if (elapsedSeconds >= 2) {
      const tickResult = simulateTick(nextState, elapsedSeconds);
      nextState = {
        ...tickResult.state,
        updatedAt: new Date().toISOString(),
      };
      recentHatches = this.extractHatchEvents(tickResult);
      recentVisitorCaptures = this.extractCaptureEvents(tickResult);
      const tickActivities = this.extractActivityFromTick(tickResult);
      if (tickActivities.length > 0) {
        activityLog = this.mergeActivityEntries(activityLog, tickActivities);
        unreadActivityCount = Math.min(
          MAX_ACTIVITY_LOG_ENTRIES,
          unreadActivityCount + tickActivities.length,
        );
      }
      if (elapsedSeconds >= OFFLINE_BANNER_MIN_SECONDS) {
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
      offlineSummary,
      recentHatches,
      recentVisitorCaptures,
      activityLog,
      unreadActivityCount,
      activeExpedition: null,
      feedback: {
        kind: 'ok',
        text: `☁️ Partida sincronizada desde la nube (${Math.floor(nextState.money).toLocaleString('es-ES')} ₽).`,
      },
    };
    this.emit();
  };

  markActivityLogRead = (): void => {
    if (this.snapshot.unreadActivityCount === 0) return;
    this.snapshot = {
      ...this.snapshot,
      unreadActivityCount: 0,
    };
    this.emit();
  };

  clearActivityLog = (): void => {
    if (this.snapshot.activityLog.length === 0 && this.snapshot.unreadActivityCount === 0) {
      return;
    }
    if (this.persistActivityLog) {
      saveActivityLogToStorage([]);
    }
    this.snapshot = {
      ...this.snapshot,
      activityLog: [],
      unreadActivityCount: 0,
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
