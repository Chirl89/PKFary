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

  it('nunca permite que una partida virgen recién creada pise una partida existente en la nube', () => {
    const base = createPlayableInitialSaveState();
    const freshLocal = {
      ...base,
      updatedAt: '2026-12-21T12:00:00.000Z',
      money: 150,
    };
    const existingRemote = {
      ...base,
      updatedAt: '2026-12-21T11:55:00.000Z',
      money: 25_000,
    };

    expect(
      compareLocalAndRemoteSave(freshLocal, existingRemote, {
        preferNewer: true,
        localIsFreshStarter: true,
      }),
    ).toBe('remote_newer');
  });

  it('detecta escrituras de otro dispositivo y solo abre conflicto si hubo acciones locales divergentes', () => {
    const base = createPlayableInitialSaveState();
    const lastKnown = '2026-12-21T10:00:00.000Z';
    const remoteFromOtherDevice = {
      ...base,
      updatedAt: '2026-12-21T10:05:00.000Z',
      money: 8000,
    };
    const localWithTicksOnly = {
      ...base,
      updatedAt: '2026-12-21T10:06:00.000Z',
      money: 1200,
    };

    // Sin acciones locales del usuario, adopta los cambios del otro dispositivo
    expect(
      compareLocalAndRemoteSave(localWithTicksOnly, remoteFromOtherDevice, {
        preferNewer: true,
        lastKnownRemoteUpdatedAt: lastKnown,
        localHasUserChanges: false,
      }),
    ).toBe('remote_newer');

    // Con acciones locales reales divergentes, exige resolución manual para no perder cambios
    expect(
      compareLocalAndRemoteSave(localWithTicksOnly, remoteFromOtherDevice, {
        preferNewer: true,
        lastKnownRemoteUpdatedAt: lastKnown,
        localHasUserChanges: true,
      }),
    ).toBe('conflict');
  });

  it('detecta cambios en la nube incluso menores a 5 s tras F5 si local solo avanzó con ticks pasivos', () => {
    const base = createPlayableInitialSaveState();
    const lastSynced = '2026-12-21T10:00:00.000Z';
    const remote2sLater = {
      ...base,
      updatedAt: '2026-12-21T10:00:02.000Z',
      // Mismo dinero y cantidad de Pokémon, pero otro dispositivo subió un cambio real (ej. cría)
    };
    const localAfterF5 = {
      ...base,
      updatedAt: '2026-12-21T10:05:00.000Z',
    };

    expect(
      compareLocalAndRemoteSave(localAfterF5, remote2sLater, {
        preferNewer: true,
        lastKnownRemoteUpdatedAt: lastSynced,
        localHasUserChanges: false,
      }),
    ).toBe('remote_newer');

    expect(
      compareLocalAndRemoteSave(localAfterF5, remote2sLater, {
        preferNewer: true,
        lastKnownRemoteUpdatedAt: lastSynced,
        localHasUserChanges: true,
      }),
    ).toBe('conflict');
  });
});
