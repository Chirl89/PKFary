import { describe, expect, it } from 'vitest';
import {
  compareLocalAndRemoteSave,
  InMemoryCloudSaveRepository,
} from '../../src/persistence/cloudSaveRepository';
import { createPlayableInitialSaveState } from '../../src/store/gameStore';

describe('CloudSaveRepository & conflict detection', () => {
  it('detecta igualdad, superioridad local/remota y conflicto real entre partidas', () => {
    const base = createPlayableInitialSaveState();
    const t1 = '2026-12-18T10:00:00.000Z';
    const t2 = '2026-12-18T10:05:00.000Z';

    const local = { ...base, updatedAt: t1, money: 1000 };
    const remoteSame = { ...base, updatedAt: t1, money: 1000 };
    expect(compareLocalAndRemoteSave(local, remoteSame)).toBe('equal');

    const remoteDiverged = { ...base, updatedAt: t2, money: 3500 };
    expect(compareLocalAndRemoteSave(local, remoteDiverged)).toBe('conflict');

    const emptyRemote = { ...base, updatedAt: t2, pokemon: [] };
    expect(compareLocalAndRemoteSave(local, emptyRemote)).toBe('remote_newer');

    // En auto-sync entre dispositivos (preferNewer: true) con ancla anterior, adopta remoto sin conflicto
    expect(
      compareLocalAndRemoteSave(
        { ...base, updatedAt: '2026-12-18T10:10:00.000Z', money: 1000 },
        remoteDiverged,
        { preferNewer: true, localUpdatedAtOverride: t1 },
      ),
    ).toBe('remote_newer');
  });

  it('soporta push y pull aislados por uid en InMemoryCloudSaveRepository', async () => {
    const repo = new InMemoryCloudSaveRepository();
    const user = await repo.signInWithGoogle();
    expect(user).not.toBeNull();
    if (!user) return;

    const initial = await repo.pull(user.uid);
    expect(initial).toBeNull();

    const save = createPlayableInitialSaveState();
    save.money = 4200;
    await repo.push(user.uid, save);

    const downloaded = await repo.pull(user.uid);
    expect(downloaded).not.toBeNull();
    expect(downloaded?.state.money).toBe(4200);
  });
});
