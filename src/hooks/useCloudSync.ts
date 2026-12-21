import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  compareLocalAndRemoteSave,
  FirebaseCloudSaveRepository,
  type CloudConflict,
  type CloudSaveRepository,
  type CloudSyncStatus,
  type CloudUser,
} from '../persistence/cloudSaveRepository';
import type { GameStore } from '../store/gameStore';

const AUTO_CLOUD_PUSH_INTERVAL_MS = 60_000;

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

  useEffect(() => {
    hasConflictRef.current = conflict !== null;
  }, [conflict]);

  useEffect(() => {
    if (!isConfigured) return;
    return repository.subscribeAuth((nextUser) => {
      setUser(nextUser);
      setConflict(null);
      setErrorMessage(null);
      setStatus(nextUser ? 'idle' : 'signed_out');
    });
  }, [isConfigured, repository]);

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
    setErrorMessage(null);
    setConflict(null);
    await repository.signOut();
    setUser(null);
    setStatus('signed_out');
  }, [isConfigured, repository]);

  const pushNow = useCallback(async () => {
    if (!isConfigured || !user || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setErrorMessage(null);
    setStatus('syncing');
    try {
      store.persistNow();
      const localState = store.getSnapshot().state;
      const saved = await repository.push(user.uid, localState);
      store.markCloudSynced();
      setLastSyncedAt(saved.updatedAt);
      setConflict(null);
      setStatus('synced');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al subir la partida a la nube.';
      setErrorMessage(msg);
      setStatus('error');
    } finally {
      syncInFlightRef.current = false;
    }
  }, [isConfigured, repository, store, user]);

  const runSync = useCallback(
    async (preferNewer: boolean) => {
      if (!isConfigured || !user || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setErrorMessage(null);
      setStatus('syncing');
      try {
        const anchorUpdatedAt = store.getSyncAnchorUpdatedAt();
        store.persistNow();
        const localState = store.getSnapshot().state;
        const remote = await repository.pull(user.uid);

        if (!remote) {
          const saved = await repository.push(user.uid, localState);
          store.markCloudSynced();
          setLastSyncedAt(saved.updatedAt);
          setConflict(null);
          setStatus('synced');
          return;
        }

        const comparison = compareLocalAndRemoteSave(localState, remote.state, {
          preferNewer,
          localUpdatedAtOverride: anchorUpdatedAt,
        });
        if (comparison === 'equal') {
          store.markCloudSynced();
          setLastSyncedAt(remote.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else if (comparison === 'local_newer') {
          const saved = await repository.push(user.uid, localState);
          store.markCloudSynced();
          setLastSyncedAt(saved.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else if (comparison === 'remote_newer') {
          store.replaceStateFromCloud(remote.state);
          setLastSyncedAt(remote.updatedAt);
          setConflict(null);
          setStatus('synced');
        } else {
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
      }
    },
    [isConfigured, repository, store, user],
  );

  const syncNow = useCallback(async () => {
    await runSync(false);
  }, [runSync]);

  // Auto-sync real entre dispositivos (iOS <-> PC):
  // 1) Al hidratarse la sesión, reconcilia automáticamente adoptando la partida más reciente.
  // 2) Al volver a primer plano (visibilitychange -> visible), reconcilia desde la nube.
  // 3) Al pasar a segundo plano (hidden / pagehide) y cada 60 s activo, sube a la nube.
  useEffect(() => {
    if (!isConfigured || !user) return;

    void runSync(true);

    const handleVisibility = () => {
      if (hasConflictRef.current) return;
      if (document.visibilityState === 'hidden') {
        void pushNow();
      } else if (document.visibilityState === 'visible') {
        void runSync(true);
      }
    };

    const handlePageHide = () => {
      if (!hasConflictRef.current) {
        void pushNow();
      }
    };

    const periodicTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !hasConflictRef.current) {
        void pushNow();
      }
    }, AUTO_CLOUD_PUSH_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(periodicTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isConfigured, pushNow, runSync, user]);

  const resolveConflictUseLocal = useCallback(async () => {
    await pushNow();
  }, [pushNow]);

  const resolveConflictUseRemote = useCallback(() => {
    if (!conflict) return;
    store.replaceStateFromCloud(conflict.remoteState);
    setLastSyncedAt(conflict.remoteUpdatedAt);
    setConflict(null);
    setStatus('synced');
  }, [conflict, store]);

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
