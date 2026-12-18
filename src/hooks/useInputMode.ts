import { useSyncExternalStore } from 'react';
import { getInputManager, type InputModeSnapshot } from '../input';

export function useInputMode(): InputModeSnapshot {
  const manager = getInputManager();
  return useSyncExternalStore(
    manager.subscribeMode,
    manager.getSnapshot,
    manager.getSnapshot,
  );
}
