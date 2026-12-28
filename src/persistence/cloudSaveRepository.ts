import { onAuthStateChanged, signOut as firebaseSignOut, type User } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, serverTimestamp, setDoc } from 'firebase/firestore';
import type { SaveState } from '../types';
import {
  getFirebaseServices,
  isFirebaseConfigured,
  resolvePendingGoogleRedirect,
  signInWithGoogleSmart,
  waitForAuthReady,
} from './firebaseClient';
import {
  APP_VERSION,
  CURRENT_SAVE_VERSION,
  exportSaveJson,
  importSaveJson,
} from './localSaveRepository';

export interface CloudUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface CloudSaveRecord {
  state: SaveState;
  updatedAt: string;
  appVersion: string;
}

export type CloudSyncStatus =
  | 'unconfigured'
  | 'signed_out'
  | 'idle'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'conflict'
  | 'error';

export interface CloudConflict {
  localState: SaveState;
  remoteState: SaveState;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
}

export interface CloudSyncMeta {
  uid: string | null;
  lastSyncedRemoteUpdatedAt: string | null;
  hasUnsyncedUserAction: boolean;
  lastUserActionAt: string | null;
}

export const CLOUD_SYNC_META_STORAGE_KEY = 'pkfary_cloud_meta_v1';

export function loadCloudSyncMeta(): CloudSyncMeta {
  const empty: CloudSyncMeta = {
    uid: null,
    lastSyncedRemoteUpdatedAt: null,
    hasUnsyncedUserAction: false,
    lastUserActionAt: null,
  };
  if (typeof globalThis.localStorage === 'undefined') return empty;
  try {
    const raw = globalThis.localStorage.getItem(CLOUD_SYNC_META_STORAGE_KEY);
    if (!raw) return empty;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const rec = parsed as Record<string, unknown>;
    return {
      uid: typeof rec.uid === 'string' && rec.uid.length > 0 ? rec.uid : null,
      lastSyncedRemoteUpdatedAt:
        typeof rec.lastSyncedRemoteUpdatedAt === 'string' && rec.lastSyncedRemoteUpdatedAt.length > 0
          ? rec.lastSyncedRemoteUpdatedAt
          : null,
      hasUnsyncedUserAction: rec.hasUnsyncedUserAction === true,
      lastUserActionAt:
        typeof rec.lastUserActionAt === 'string' && rec.lastUserActionAt.length > 0
          ? rec.lastUserActionAt
          : null,
    };
  } catch {
    return empty;
  }
}

export function saveCloudSyncMeta(meta: CloudSyncMeta): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  try {
    globalThis.localStorage.setItem(CLOUD_SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignorar errores de cuota o modo privado en Safari iOS
  }
}

export function clearCloudSyncMeta(): void {
  if (typeof globalThis.localStorage === 'undefined') return;
  try {
    globalThis.localStorage.removeItem(CLOUD_SYNC_META_STORAGE_KEY);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export interface CloudSaveRepository {
  isConfigured(): boolean;
  getCurrentUser(): CloudUser | null;
  subscribeAuth(listener: (user: CloudUser | null) => void): () => void;
  signInWithGoogle(): Promise<CloudUser | null>;
  signOut(): Promise<void>;
  pull(uid: string): Promise<CloudSaveRecord | null>;
  push(uid: string, state: SaveState): Promise<CloudSaveRecord>;
}

function mapFirebaseUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export class FirebaseCloudSaveRepository implements CloudSaveRepository {
  isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  getCurrentUser(): CloudUser | null {
    const services = getFirebaseServices();
    if (!services) return null;
    return mapFirebaseUser(services.auth.currentUser);
  }

  subscribeAuth(listener: (user: CloudUser | null) => void): () => void {
    const services = getFirebaseServices();
    if (!services) {
      listener(null);
      return () => undefined;
    }

    let cancelled = false;
    void (async () => {
      await waitForAuthReady(services.auth);
      const redirectedUser = await resolvePendingGoogleRedirect(services.auth);
      if (!cancelled && redirectedUser) {
        listener(mapFirebaseUser(redirectedUser));
      }
    })();

    const unsubscribe = onAuthStateChanged(services.auth, (user) => {
      if (!cancelled) {
        listener(mapFirebaseUser(user));
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }

  async signInWithGoogle(): Promise<CloudUser | null> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase no está configurado (.env.local).');
    }
    const user = await signInWithGoogleSmart(services.auth);
    return mapFirebaseUser(user);
  }

  async signOut(): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    await firebaseSignOut(services.auth);
  }

  async pull(uid: string): Promise<CloudSaveRecord | null> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase no está configurado (.env.local).');
    }

    const ref = doc(services.db, 'saves', uid);
    let snap;
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      try {
        snap = await getDocFromServer(ref);
      } catch {
        snap = await getDoc(ref);
      }
    } else {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return null;

    const data = snap.data();
    const remoteSaveVersion = typeof data.saveVersion === 'number' ? data.saveVersion : 0;
    if (remoteSaveVersion > CURRENT_SAVE_VERSION) {
      throw new Error(
        `La partida en la nube usa una versión más reciente (v${remoteSaveVersion}). Actualiza PKFary antes de sincronizar.`,
      );
    }
    if (remoteSaveVersion < CURRENT_SAVE_VERSION) {
      // Partidas antiguas (< v2) se descartan limpiamente para iniciar en el esquema actual
      return null;
    }
    const payloadJson = typeof data.payloadJson === 'string' ? data.payloadJson : '';
    const parsed = importSaveJson(payloadJson);
    if (!parsed.ok) {
      throw new Error(
        `No se pudo leer la partida de la nube (${parsed.error}). Sincronización detenida para proteger tus datos.`,
      );
    }

    return {
      state: parsed.state,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : parsed.state.updatedAt,
      appVersion: typeof data.appVersion === 'string' ? data.appVersion : parsed.state.appVersion,
    };
  }

  async push(uid: string, state: SaveState): Promise<CloudSaveRecord> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase no está configurado (.env.local).');
    }

    const updatedAt = state.updatedAt || new Date().toISOString();
    const normalized: SaveState = {
      ...state,
      saveVersion: CURRENT_SAVE_VERSION,
      appVersion: APP_VERSION,
      updatedAt,
    };
    const payloadJson = exportSaveJson(normalized, { preserveUpdatedAt: true, compact: true });

    if (payloadJson.length > 800_000) {
      throw new Error('La partida supera el tamaño máximo seguro para Firestore (800 KB).');
    }

    const ref = doc(services.db, 'saves', uid);
    await setDoc(ref, {
      ownerUid: uid,
      saveVersion: CURRENT_SAVE_VERSION,
      appVersion: APP_VERSION,
      updatedAt,
      payloadJson,
      syncedAt: serverTimestamp(),
    });

    return {
      state: normalized,
      updatedAt,
      appVersion: APP_VERSION,
    };
  }
}

export type SaveComparison = 'equal' | 'local_newer' | 'remote_newer' | 'conflict';

const TIMESTAMP_TOLERANCE_MS = 5_000;

export interface CompareSaveOptions {
  /** Si true (auto-sync entre dispositivos), adopta la versión más reciente por timestamp sin bloquear con conflicto. */
  preferNewer?: boolean;
  /** Timestamp real de referencia local (ej. antes de simular el tick offline al arrancar o reanudar). */
  localUpdatedAtOverride?: string;
  /** Si true, la partida local es un seed inicial recién creado sin acciones del jugador: nunca pisa una partida en la nube. */
  localIsFreshStarter?: boolean;
  /** Si true, el jugador realizó acciones locales reales desde la última sincronización en la nube. */
  localHasUserChanges?: boolean;
  /** Último timestamp remoto conocido por este dispositivo en la sesión actual (detecta escrituras de otro dispositivo). */
  lastKnownRemoteUpdatedAt?: string | null;
}

/**
 * Compara la partida local y la remota para decidir si se sincronizan automáticamente
 * o requieren confirmación del usuario.
 */
export function compareLocalAndRemoteSave(
  localState: SaveState,
  remoteState: SaveState,
  options?: CompareSaveOptions,
): SaveComparison {
  if (remoteState.saveVersion < CURRENT_SAVE_VERSION) {
    return 'local_newer';
  }
  if (localState.saveVersion < CURRENT_SAVE_VERSION) {
    return 'remote_newer';
  }

  // Protección crítica: una partida virgen recién creada en un dispositivo nuevo (o tras borrar caché)
  // jamás debe pisar una partida real existente en la nube.
  if (options?.localIsFreshStarter && remoteState.pokemon.length > 0) {
    return 'remote_newer';
  }

  const localMs = Date.parse(options?.localUpdatedAtOverride ?? localState.updatedAt);
  const remoteMs = Date.parse(remoteState.updatedAt);

  const localUnlockedHabitats = Object.values(localState.habitats).filter((h) => h.unlocked).length;
  const remoteUnlockedHabitats = Object.values(remoteState.habitats).filter((h) => h.unlocked).length;

  const sameProgress =
    Math.floor(localState.money) === Math.floor(remoteState.money) &&
    Math.floor(localState.specialPoints) === Math.floor(remoteState.specialPoints) &&
    localUnlockedHabitats === remoteUnlockedHabitats &&
    localState.pokemon.length === remoteState.pokemon.length &&
    localState.eggs.length === remoteState.eggs.length &&
    localState.discoveredSpeciesIds.length === remoteState.discoveredSpeciesIds.length;

  if (!Number.isFinite(localMs) || !Number.isFinite(remoteMs)) {
    return sameProgress ? 'equal' : 'conflict';
  }

  // Si otro dispositivo subió una versión posterior a la última conocida por este dispositivo
  // (incluso por menos de 5 s, y sobreviviendo a F5/reapertura gracias a pkfary_cloud_meta_v1):
  if (options?.lastKnownRemoteUpdatedAt) {
    const lastKnownMs = Date.parse(options.lastKnownRemoteUpdatedAt);
    const remoteChanged =
      remoteState.updatedAt !== options.lastKnownRemoteUpdatedAt &&
      (!Number.isFinite(lastKnownMs) || remoteMs > lastKnownMs);
    if (remoteChanged) {
      if (options.localHasUserChanges) {
        return 'conflict';
      }
      return 'remote_newer';
    }
  }

  const diffMs = localMs - remoteMs;
  if (Math.abs(diffMs) <= TIMESTAMP_TOLERANCE_MS && sameProgress) {
    return 'equal';
  }

  if (options?.preferNewer) {
    return diffMs >= 0 ? 'local_newer' : 'remote_newer';
  }

  // En sincronización manual, si ambos tienen partidas distintas y difieren en más de 5s,
  // marcamos conflicto para que el jugador elija conscientemente entre local o nube.
  if (
    Math.abs(diffMs) > TIMESTAMP_TOLERANCE_MS &&
    !sameProgress &&
    localState.pokemon.length > 0 &&
    remoteState.pokemon.length > 0
  ) {
    return 'conflict';
  }

  return diffMs >= 0 ? 'local_newer' : 'remote_newer';
}

export class InMemoryCloudSaveRepository implements CloudSaveRepository {
  private user: CloudUser | null = null;
  private readonly records = new Map<string, CloudSaveRecord>();
  private readonly authListeners = new Set<(user: CloudUser | null) => void>();

  constructor(initialUser: CloudUser | null = null) {
    this.user = initialUser;
  }

  isConfigured(): boolean {
    return true;
  }

  getCurrentUser(): CloudUser | null {
    return this.user;
  }

  subscribeAuth(listener: (user: CloudUser | null) => void): () => void {
    this.authListeners.add(listener);
    listener(this.user);
    return () => {
      this.authListeners.delete(listener);
    };
  }

  async signInWithGoogle(): Promise<CloudUser | null> {
    this.user = {
      uid: 'test-user-1',
      email: 'carlos@pkfary.test',
      displayName: 'Carlos Test',
      photoURL: null,
    };
    for (const cb of this.authListeners) cb(this.user);
    return this.user;
  }

  async signOut(): Promise<void> {
    this.user = null;
    for (const cb of this.authListeners) cb(null);
  }

  async pull(uid: string): Promise<CloudSaveRecord | null> {
    return this.records.get(uid) ?? null;
  }

  async push(uid: string, state: SaveState): Promise<CloudSaveRecord> {
    const record: CloudSaveRecord = {
      state: structuredClone(state),
      updatedAt: state.updatedAt,
      appVersion: state.appVersion,
    };
    this.records.set(uid, record);
    return record;
  }
}
