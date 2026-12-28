import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearCloudSyncMeta,
  compareLocalAndRemoteSave,
  FirebaseCloudSaveRepository,
  loadCloudSyncMeta,
  saveCloudSyncMeta,
  type CloudConflict,
  type CloudSaveRepository,
  type CloudSyncStatus,
  type CloudUser,
} from '../persistence/cloudSaveRepository';
import type { CloudMutationPriority, GameStore } from '../store/gameStore';

const AUTO_CLOUD_PUSH_INTERVAL_MS = 60_000;
const DEBOUNCED_MUTATION_PUSH_MS = 2_500;
const IMMEDIATE_MUTATION_PUSH_MS = 400;
const FOCUS_SYNC_COOLDOWN_MS = 5_000;

export interface CloudSyncController {
  isConfigured: boolean;
  user: CloudUser | null;
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  errorMessage: string | null;
  conflict: CloudConflict | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  pushNow: () => Promise<void>;
  resolveConflictUseLocal: () => Promise<void>;
  resolveConflictUseRemote: () => void;
}

export function useCloudSync(
  store: GameStore,
  repositoryOverride?: CloudSaveRepository,
): CloudSyncController {
  const repository = useMemo<CloudSaveRepository>(
    () => repositoryOverride ?? new FirebaseCloudSaveRepository(),
    [repositoryOverride],
  );
  const isConfigured = repository.isConfigured();

  const [user, setUser] = useState<CloudUser | null>(() =>
    isConfigured ? repository.getCurrentUser() : null,
  );
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    !isConfigured ? 'unconfigured' : repository.getCurrentUser() ? 'idle' : 'signed_out',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflict, setConflict] = useState<CloudConflict | null>(null);

  const syncInFlightRef = useRef(false);
  const hasConflictRef = useRef(false);
  const reconciledRef = useRef(false);
  const pendingPushRef = useRef(false);
  const lastKnownRemoteUpdatedAtRef = useRef<string | null>(null);
  const lastFocusSyncAtRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const scheduledPriorityRef = useRef<CloudMutationPriority | null>(null);

  const recordCloudSyncedMeta = useCallback((uid: string, remoteUpdatedAt: string) => {
    lastKnownRemoteUpdatedAtRef.current = remoteUpdatedAt;
    saveCloudSyncMeta({
      uid,
      lastSyncedRemoteUpdatedAt: remoteUpdatedAt,
      hasUnsyncedUserAction: false,
      lastUserActionAt: null,
    });
  }, []);

  const clearScheduledPush = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
      scheduledPriorityRef.current = null;
    }
  }, []);

  useEffect(() => {
    hasConflictRef.current = conflict !== null;
  }, [conflict]);

  useEffect(() => {
    if (!isConfigured) return;
    return repository.subscribeAuth((nextUser) => {
      setUser(nextUser);
      setConflict(null);
      setErrorMessage(null);
      reconciledRef.current = false;
      pendingPushRef.current = false;
      if (nextUser) {
        const persistedMeta = loadCloudSyncMeta();
        lastKnownRemoteUpdatedAtRef.current =
          persistedMeta.uid === nextUser.uid ? persistedMeta.lastSyncedRemoteUpdatedAt : null;
      } else {
        lastKnownRemoteUpdatedAtRef.current = null;
      }
      clearScheduledPush();
      setStatus(nextUser ? 'idle' : 'signed_out');
    });
  }, [clearScheduledPush, isConfigured, repository]);

  const signInWithGoogle = useCallback(async () => {
    if (!isConfigured) return;
    setErrorMessage(null);
    setStatus('syncing');
    try {
      const signedIn = await repository.signInWithGoogle();
      if (signedIn) {
        setUser(signedIn);
        setStatus('idle');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
      setErrorMessage(msg);
      setStatus('error');
    }
  }, [isConfigured, repository]);

  const signOut = useCallback(async () => {
    if (!isConfigured) return;
    clearScheduledPush();
    reconciledRef.current = false;
    pendingPushRef.current = false;
    lastKnownRemoteUpdatedAtRef.current = null;
    clearCloudSyncMeta();
    setErrorMessage(null);
    setConflict(null);
    await repository.signOut();
    setUser(null);
    setStatus('signed_out');
  }, [clearScheduledPush, isConfigured, repository]);

  const executePush = useCallback(
    async (options?: { force?: boolean }) => {
      if (!isConfigured || !user) return;
      const force = options?.force === true;

      if (!force && (hasConflictRef.current || !reconciledRef.current)) {
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('pending');
        return;
      }

      if (syncInFlightRef.current) {
        pendingPushRef.current = true;
        return;
      }

      if (!force && !store.hasPendingCloudChanges()) {
        return;
      }

      clearScheduledPush();
      syncInFlightRef.current = true;
      pendingPushRef.current = false;
      setErrorMessage(null);
      setStatus('syncing');

      try {
        store.persistNow();
        const localState = store.getSnapshot().state;
        const saved = await repository.push(user.uid, localState);
        store.markCloudSynced();
        reconciledRef.current = true;
        recordCloudSyncedMeta(user.uid, saved.updatedAt);
        setLastSyncedAt(saved.updatedAt);
        setConflict(null);
        setStatus('synced');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al subir la partida a la nube.';
        setErrorMessage(msg);
        setStatus('error');
      } finally {
        syncInFlightRef.current = false;
        if (pendingPushRef.current && !hasConflictRef.current && reconciledRef.current) {
          pendingPushRef.current = false;
          debounceTimerRef.current = window.setTimeout(() => {
            debounceTimerRef.current = null;
            scheduledPriorityRef.current = null;
            void executePush();
          }, IMMEDIATE_MUTATION_PUSH_MS);
          scheduledPriorityRef.current = 'immediate';
        }
      }
    },
    [clearScheduledPush, isConfigured, recordCloudSyncedMeta, repository, store, user],
  );

  const pushNow = useCallback(async () => {
    await executePush({ force: true });
  }, [executePush]);

  const runSync = useCallback(
    async (preferNewer: boolean) => {
      if (!isConfigured || !user || syncInFlightRef.current) return;

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus(store.hasPendingCloudChanges() ? 'pending' : 'idle');
        return;
      }

      clearScheduledPush();
      syncInFlightRef.current = true;
      pendingPushRef.current = false;
      setErrorMessage(null);
      setStatus('syncing');

      try {
        lastFocusSyncAtRef.current = Date.now();
        const anchorUpdatedAt = store.getSyncAnchorUpdatedAt();
        const localIsFreshStarter = store.isFreshUntouchedSave();
        const localHasUserChanges = store.hasUserChangesSinceCloudSync();
        if (lastKnownRemoteUpdatedAtRef.current === null) {
          const persistedMeta = loadCloudSyncMeta();
          if (persistedMeta.uid === user.uid && persistedMeta.lastSyncedRemoteUpdatedAt) {
            lastKnownRemoteUpdatedAtRef.current = persistedMeta.lastSyncedRemoteUpdatedAt;
          }
        }
        const localState = store.getSnapshot().state;
        const remote = await repository.pull(user.uid);

        if (!remote) {
          store.persistNow();
          const latestLocal = store.getSnapshot().state;
          const saved = await repository.push(user.uid, latestLocal);
          store.markCloudSynced();
          reconciledRef.current = true;
          recordCloudSyncedMeta(user.uid, saved.updatedAt);
          setLastSyncedAt(saved.updatedAt);
          setConflict(null);
          setStatus('synced');
          return;
        }

        const comparison = compareLocalAndRemoteSave(localState, remote.state, {
          preferNewer,
          localUpdatedAtOverride: anchorUpdatedAt,
          localIsFreshStarter,
          localHasUserChanges,
          lastKnownRemoteUpdatedAt: lastKnownRemoteUpdatedAtRef.current,
        });

        if (comparison === 'equal') {
          store.markCloudSynced();
          reconciledRef.current = true;
          recordCloudSyncedMeta(user.uid, remote.updatedAt);
          setLastSyncedAt(remote.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else if (comparison === 'local_newer') {
          store.persistNow();
          const latestLocal = store.getSnapshot().state;
          const saved = await repository.push(user.uid, latestLocal);
          store.markCloudSynced();
          reconciledRef.current = true;
          recordCloudSyncedMeta(user.uid, saved.updatedAt);
          setLastSyncedAt(saved.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else if (comparison === 'remote_newer') {
          store.replaceStateFromCloud(remote.state);
          reconciledRef.current = true;
          recordCloudSyncedMeta(user.uid, remote.updatedAt);
          setLastSyncedAt(remote.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else {
          reconciledRef.current = false;
          setConflict({
            localState,
            remoteState: remote.state,
            localUpdatedAt: anchorUpdatedAt,
            remoteUpdatedAt: remote.updatedAt,
          });
          setStatus('conflict');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error de sincronización con Firebase.';
        setErrorMessage(msg);
        setStatus('error');
      } finally {
        syncInFlightRef.current = false;
        if (pendingPushRef.current && !hasConflictRef.current && reconciledRef.current) {
          pendingPushRef.current = false;
          debounceTimerRef.current = window.setTimeout(() => {
            debounceTimerRef.current = null;
            scheduledPriorityRef.current = null;
            void executePush();
          }, IMMEDIATE_MUTATION_PUSH_MS);
          scheduledPriorityRef.current = 'immediate';
        }
      }
    },
    [clearScheduledPush, executePush, isConfigured, recordCloudSyncedMeta, repository, store, user],
  );

  const syncNow = useCallback(async () => {
    await runSync(false);
  }, [runSync]);

  const scheduleReactivePush = useCallback(
    (priority: CloudMutationPriority) => {
      if (!isConfigured || !user || hasConflictRef.current) return;

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('pending');
        return;
      }

      if (syncInFlightRef.current) {
        pendingPushRef.current = true;
        return;
      }

      if (!reconciledRef.current) {
        setStatus('pending');
        void runSync(true);
        return;
      }

      // Si ya hay un push inmediato programado, no degradarlo a debounce largo
      if (scheduledPriorityRef.current === 'immediate' && priority === 'debounced') {
        return;
      }

      clearScheduledPush();
      setStatus((prev) => (prev === 'syncing' || prev === 'conflict' ? prev : 'pending'));

      const delayMs =
        priority === 'immediate' ? IMMEDIATE_MUTATION_PUSH_MS : DEBOUNCED_MUTATION_PUSH_MS;
      scheduledPriorityRef.current = priority;
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        scheduledPriorityRef.current = null;
        void executePush();
      }, delayMs);
    },
    [clearScheduledPush, executePush, isConfigured, runSync, user],
  );

  // Auto-sync reactivo y blindado entre dispositivos (iOS <-> PC):
  // 1) Al abrir/autenticarse, reconcilia primero contra la nube antes de permitir pushes.
  // 2) Tras cada acción relevante del jugador, sube con debounce de 2,5 s (o 400 ms en hitos).
  // 3) Cada 60 s activo, sube respaldo periódico si hay cambios pendientes.
  // 4) Al volver a primer plano (visible) o recuperar red (online), reconcilia primero.
  // 5) Al pasar a segundo plano (hidden / pagehide), intenta volcar cambios pendientes.
  useEffect(() => {
    if (!isConfigured || !user) return;

    reconciledRef.current = false;
    void runSync(true);

    const unsubscribeMutations = store.subscribeMutations((event) => {
      scheduleReactivePush(event.priority);
    });

    const handleVisibility = () => {
      if (hasConflictRef.current) return;
      if (document.visibilityState === 'hidden') {
        if (reconciledRef.current && store.hasPendingCloudChanges()) {
          void executePush();
        }
      } else if (document.visibilityState === 'visible') {
        if (syncInFlightRef.current) return;
        reconciledRef.current = false;
        void runSync(true);
      }
    };

    const handlePageHide = () => {
      if (!hasConflictRef.current && reconciledRef.current && store.hasPendingCloudChanges()) {
        void executePush();
      }
    };

    const handleOnline = () => {
      if (!hasConflictRef.current && !syncInFlightRef.current) {
        reconciledRef.current = false;
        void runSync(true);
      }
    };

    const handleFocus = () => {
      if (hasConflictRef.current || document.visibilityState !== 'visible') return;
      if (syncInFlightRef.current) return;
      const now = Date.now();
      if (now - lastFocusSyncAtRef.current < FOCUS_SYNC_COOLDOWN_MS) return;
      lastFocusSyncAtRef.current = now;
      reconciledRef.current = false;
      void runSync(true);
    };

    const periodicTimer = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        !hasConflictRef.current &&
        reconciledRef.current &&
        store.hasPendingCloudChanges()
      ) {
        void executePush();
      }
    }, AUTO_CLOUD_PUSH_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);

    return () => {
      unsubscribeMutations();
      clearScheduledPush();
      window.clearInterval(periodicTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
    };
  }, [clearScheduledPush, executePush, isConfigured, runSync, scheduleReactivePush, store, user]);

  const resolveConflictUseLocal = useCallback(async () => {
    await executePush({ force: true });
  }, [executePush]);

  const resolveConflictUseRemote = useCallback(() => {
    if (!conflict) return;
    store.replaceStateFromCloud(conflict.remoteState);
    reconciledRef.current = true;
    if (user) {
      recordCloudSyncedMeta(user.uid, conflict.remoteUpdatedAt);
    } else {
      lastKnownRemoteUpdatedAtRef.current = conflict.remoteUpdatedAt;
    }
    setLastSyncedAt(conflict.remoteUpdatedAt);
    setConflict(null);
    setStatus('synced');
  }, [conflict, recordCloudSyncedMeta, store, user]);

  return {
    isConfigured,
    user,
    status,
    lastSyncedAt,
    errorMessage,
    conflict,
    signInWithGoogle,
    signOut,
    syncNow,
    pushNow,
    resolveConflictUseLocal,
    resolveConflictUseRemote,
  };
}
