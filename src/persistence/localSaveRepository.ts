import { HABITATS } from '../data/habitats';
import {
  ECONOMY_SCALE,
  HABITAT_CAPACITY_BY_LEVEL,
  INITIAL_BREEDING_ZONES_PER_HABITAT,
  INITIAL_INCUBATORS_PER_HABITAT,
  INITIAL_MONEY,
  STARTER_EXPEDITION_INITIAL_PASSES,
} from '../engine/constants';
import type {
  BreedingZoneState,
  HabitatId,
  HabitatState,
  ImportSaveResult,
  SaveRepository,
  SaveState,
} from '../types';

export const CURRENT_SAVE_VERSION = 2;
export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.45.0';
export const DEFAULT_STORAGE_KEY = 'pkfary_save_v2';

export function createEmptyBreedingZone(habitatId: HabitatId, index: number): BreedingZoneState {
  return {
    id: `${habitatId}-zone-${index}`,
    groupId: null,
    breederUids: [],
    queueUids: [],
    breedingProgress: 0,
    affinityEstablished: false,
    autoRelease: false,
    autoReleaseShinies: false,
    autoReleaseFinalStageOnly: false,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createInitialSaveState(starterHabitatId?: HabitatId | null): SaveState {
  const initialUnlockedId: HabitatId | null =
    starterHabitatId === null
      ? null
      : (starterHabitatId ?? HABITATS.find((h) => h.isStarter)?.id ?? 'bicho');

  const habitats = Object.fromEntries(
    HABITATS.map((habitat): [HabitatId, HabitatState] => [
      habitat.id,
      {
        id: habitat.id,
        unlocked: initialUnlockedId !== null && habitat.id === initialUnlockedId,
        level: 1,
        capacity: HABITAT_CAPACITY_BY_LEVEL[0],
        pokemonUids: [],
        breedingZones: Array.from(
          { length: INITIAL_BREEDING_ZONES_PER_HABITAT },
          (_, idx) => createEmptyBreedingZone(habitat.id, idx + 1),
        ),
        incubatorCount: INITIAL_INCUBATORS_PER_HABITAT,
      },
    ]),
  ) as Record<HabitatId, HabitatState>;

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    appVersion: APP_VERSION,
    updatedAt: new Date().toISOString(),
    economyScale: ECONOMY_SCALE,
    breedingItemsV2Migrated: true,
    money: INITIAL_MONEY,
    specialPoints: 0,
    satisfaction: 50,
    starterExpeditionPasses: STARTER_EXPEDITION_INITIAL_PASSES,
    starterExpeditionPassProgress: 0,
    habitats,
    habitatOrder: initialUnlockedId ? [initialUnlockedId] : [],
    pokemon: [],
    eggs: [],
    speciesConfigs: {},
    unlockedHms: [],
    discoveredSpeciesIds: [],
    leagueProgress: {
      byRegion: {},
      activeGauntlet: null,
    },
  };
}

export function isValidSaveState(value: unknown): value is SaveState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.saveVersion !== 'number' || candidate.saveVersion < 1) return false;
  if (typeof candidate.appVersion !== 'string') return false;
  if (typeof candidate.updatedAt !== 'string') return false;
  if (typeof candidate.money !== 'number' || !Number.isFinite(candidate.money)) return false;
  if (typeof candidate.specialPoints !== 'number' || !Number.isFinite(candidate.specialPoints)) return false;
  if (typeof candidate.satisfaction !== 'number' || !Number.isFinite(candidate.satisfaction)) return false;
  if (!candidate.habitats || typeof candidate.habitats !== 'object') return false;
  if (!Array.isArray(candidate.pokemon)) return false;
  if (!Array.isArray(candidate.eggs)) return false;
  if (!candidate.speciesConfigs || typeof candidate.speciesConfigs !== 'object') return false;
  if (!Array.isArray(candidate.unlockedHms)) return false;
  if (!Array.isArray(candidate.discoveredSpeciesIds)) return false;

  const habitatsObj = candidate.habitats as Record<string, unknown>;
  for (const habitat of HABITATS) {
    const hState = habitatsObj[habitat.id];
    if (!hState || typeof hState !== 'object') return false;
    const hRecord = hState as Record<string, unknown>;
    if (hRecord.id !== habitat.id) return false;
    if (typeof hRecord.unlocked !== 'boolean') return false;
    if (typeof hRecord.level !== 'number') return false;
    if (typeof hRecord.capacity !== 'number') return false;
    if (!Array.isArray(hRecord.pokemonUids)) return false;
  }

  return true;
}

export function exportSaveJson(
  state: SaveState,
  options?: { preserveUpdatedAt?: boolean; compact?: boolean },
): string {
  const snapshot: SaveState = {
    ...state,
    saveVersion: CURRENT_SAVE_VERSION,
    updatedAt:
      options?.preserveUpdatedAt && state.updatedAt
        ? state.updatedAt
        : new Date().toISOString(),
  };
  return options?.compact ? JSON.stringify(snapshot) : JSON.stringify(snapshot, null, 2);
}

export function importSaveJson(jsonText: string): ImportSaveResult {
  if (typeof jsonText !== 'string' || jsonText.trim().length === 0) {
    return { ok: false, error: 'El texto de guardado está vacío.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'El JSON de guardado tiene un formato inválido.' };
  }

  if (!isValidSaveState(parsed)) {
    return { ok: false, error: 'El archivo no cumple el esquema válido de partida de PKFary.' };
  }

  if (parsed.saveVersion < CURRENT_SAVE_VERSION) {
    return {
      ok: false,
      error: `Versión de guardado (${parsed.saveVersion}) obsoleta; esta versión requiere partidas v${CURRENT_SAVE_VERSION}.`,
    };
  }

  if (parsed.saveVersion > CURRENT_SAVE_VERSION) {
    return {
      ok: false,
      error: `Versión de guardado (${parsed.saveVersion}) superior a la soportada (${CURRENT_SAVE_VERSION}).`,
    };
  }

  return { ok: true, state: parsed };
}

export class LocalSaveRepository implements SaveRepository {
  private readonly storage: StorageLike;
  private readonly storageKey: string;

  constructor(storage?: StorageLike, storageKey = DEFAULT_STORAGE_KEY) {
    this.storage = storage ?? window.localStorage;
    this.storageKey = storageKey;
  }

  load(): SaveState | null {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) return null;
    const result = importSaveJson(raw);
    return result.ok ? result.state : null;
  }

  save(state: SaveState): void {
    const serialized = exportSaveJson(state, { preserveUpdatedAt: true, compact: true });
    this.storage.setItem(this.storageKey, serialized);
  }

  clear(): void {
    this.storage.removeItem(this.storageKey);
  }

  exportJson(state: SaveState): string {
    return exportSaveJson(state);
  }

  importJson(jsonText: string): ImportSaveResult {
    const result = importSaveJson(jsonText);
    if (result.ok) {
      this.save(result.state);
    }
    return result;
  }
}
