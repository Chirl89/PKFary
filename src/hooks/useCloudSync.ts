import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  compareLocalAndRemoteSave,
  FirebaseCloudSaveRepository,
  type CloudConflict,
  type CloudSaveRepository,
  type CloudSyncStatus,
  type CloudUser,
} from '../persistence/cloudSaveRepository';
import type { GameStore } from '../store/gameStore';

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
    if (!isConfigured || !user) return;
    setErrorMessage(null);
    setStatus('syncing');
    try {
      store.persistNow();
      const localState = store.getSnapshot().state;
      const saved = await repository.push(user.uid, localState);
      setLastSyncedAt(saved.updatedAt);
      setConflict(null);
      setStatus('synced');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al subir la partida a la nube.';
      setErrorMessage(msg);
      setStatus('error');
    }
  }, [isConfigured, repository, store, user]);

  const syncNow = useCallback(async () => {
    if (!isConfigured || !user) return;
    setErrorMessage(null);
    setStatus('syncing');
    try {
      store.persistNow();
      const localState = store.getSnapshot().state;
      const remote = await repository.pull(user.uid);

      if (!remote) {
        const saved = await repository.push(user.uid, localState);
        setLastSyncedAt(saved.updatedAt);
        setConflict(null);
        setStatus('synced');
        return;
      }

      const comparison = compareLocalAndRemoteSave(localState, remote.state);
      if (comparison === 'equal') {
        setLastSyncedAt(remote.updatedAt);
        setConflict(null);
        setStatus('synced');
      } else if (comparison === 'local_newer') {
        const saved = await repository.push(user.uid, localState);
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
          localUpdatedAt: localState.updatedAt,
          remoteUpdatedAt: remote.updatedAt,
        });
        setStatus('conflict');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de sincronización con Firebase.';
      setErrorMessage(msg);
      setStatus('error');
    }
  }, [isConfigured, repository, store, user]);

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
