import { describe, expect, it } from 'vitest';
import {
  LocalSaveRepository,
  type StorageLike,
} from '../../src/persistence/localSaveRepository';
import {
  createPlayableInitialSaveState,
  GameStore,
} from '../../src/store/gameStore';
import type { SaveState } from '../../src/types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('GameStore (Paso 3)', () => {
  it('inicializa una partida nueva con el seed jugable en Claro de los Insectos', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const store = new GameStore(repo);
    const { state } = store.getSnapshot();

    expect(state.pokemon).toHaveLength(3);
    expect(state.habitats.bicho.unlocked).toBe(true);
    expect(state.habitats.bicho.pokemonUids).toHaveLength(3);
    expect(state.discoveredSpeciesIds).toEqual(expect.arrayContaining([10, 12]));
  });

  it('calcula progreso offline al cargar una partida antigua (>= 60 s)', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const pastIso = new Date(Date.now() - 1_800_000).toISOString();
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: pastIso,
    };
    repo.save(seeded);

    // Sobrescribir updatedAt directamente en storage porque exportSaveJson estampa Date.now()
    const raw = JSON.parse(repo.exportJson(seeded)) as SaveState;
    raw.updatedAt = pastIso;
    const storage = createMemoryStorage();
    storage.setItem('pkfary_save_v1', JSON.stringify(raw));

    const offlineRepo = new LocalSaveRepository(storage);
    const store = new GameStore(offlineRepo);
    const { state, offlineSummary } = store.getSnapshot();

    expect(offlineSummary).not.toBeNull();
    expect(offlineSummary!.elapsedSeconds).toBeGreaterThanOrEqual(1700);
    expect(offlineSummary!.moneyEarned).toBeGreaterThan(0);
    expect(state.money).toBeGreaterThan(seeded.money);
  });

  it('delega acciones al motor y persiste cambios de cría y configuración', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const store = new GameStore(repo);
    const [firstMon] = store.getSnapshot().state.pokemon;

    const assigned = store.assignToBreeding(firstMon.uid);
    expect(assigned).toBe(true);
    expect(store.getSnapshot().state.pokemon[0].location).toBe('breeding');

    const updated = store.updateFamilyConfig(12, {
      autoRelease: true,
      targetHabitatId: 'bicho',
    });
    expect(updated).toBe(true);
    expect(store.getSnapshot().state.speciesConfigs[12].autoRelease).toBe(true);
    expect(store.getSnapshot().state.speciesConfigs[12].targetHabitatId).toBe('bicho');

    const reloaded = repo.load();
    expect(reloaded?.speciesConfigs[12].autoRelease).toBe(true);
  });

  it('soporta mejoras de área de hábitat y ciclo completo de expedición en el store', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      money: 10_000,
    };
    repo.save(seeded);
    const store = new GameStore(repo);

    // Con 10.000 ₽ en saldo puede mejorar Claro de los Insectos (2.500 ₽: 6 -> 12 plazas)
    expect(store.upgradeHabitat('bicho')).toBe(true);
    expect(store.getSnapshot().state.habitats.bicho.level).toBe(2);
    expect(store.getSnapshot().state.habitats.bicho.capacity).toBe(12);

    // Iniciar expedición en Kanto · Bosque Verde usando pase gratuito (2 -> 1)
    expect(store.startExpedition('kanto-bosque-verde')).toBe(true);
    expect(store.getSnapshot().state.starterExpeditionPasses).toBe(1);
    expect(store.getSnapshot().activeExpedition).not.toBeNull();
    expect(store.getSnapshot().activeExpedition?.currentEncounter?.status).toBe(
      'active',
    );

    // Huir y avanzar al siguiente encuentro
    expect(store.performSafariAction('flee')).toBe(true);
    expect(store.getSnapshot().activeExpedition?.currentEncounter?.status).toBe(
      'escaped',
    );
    store.nextExpeditionEncounter();
    expect(store.getSnapshot().activeExpedition?.currentEncounter?.status).toBe(
      'active',
    );

    store.exitExpedition();
    expect(store.getSnapshot().activeExpedition).toBeNull();
  });

  it('registra capturas de visitantes y acciones en el Log de Actividad y permite marcarlo leído o limpiarlo', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const pastIso = new Date(Date.now() - 3_600_000).toISOString();
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      money: 10_000,
      updatedAt: pastIso,
    };
    const raw = JSON.parse(repo.exportJson(seeded)) as SaveState;
    raw.updatedAt = pastIso;
    const storage = createMemoryStorage();
    storage.setItem('pkfary_save_v1', JSON.stringify(raw));

    const store = new GameStore(new LocalSaveRepository(storage));
    const snap = store.getSnapshot();

    // Las visitas y capturas de visitantes durante el periodo offline aparecen formateadas en el log
    expect(snap.activityLog.length).toBeGreaterThan(0);
    expect(snap.unreadActivityCount).toBeGreaterThan(0);
    expect(
      snap.activityLog.some(
        (e) =>
          (e.category === 'capture' && e.text.includes('capturado: +')) ||
          e.text.includes('visitante(s) en el Safari'),
      ),
    ).toBe(true);

    store.markActivityLogRead();
    expect(store.getSnapshot().unreadActivityCount).toBe(0);

    // Una acción del jugador (mejorar hábitat) también añade entrada al log
    expect(store.upgradeHabitat('bicho')).toBe(true);
    expect(store.getSnapshot().activityLog[0].text).toContain('mejorado');
    expect(store.getSnapshot().unreadActivityCount).toBe(1);

    store.clearActivityLog();
    expect(store.getSnapshot().activityLog).toHaveLength(0);
    expect(store.getSnapshot().unreadActivityCount).toBe(0);
  });

  it('registra en seenSpeciesIds cada encuentro salvaje en expedición aunque se huya', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const store = new GameStore(repo);

    expect(store.startExpedition('kanto-bosque-verde')).toBe(true);
    const firstId = store.getSnapshot().activeExpedition?.currentEncounter?.speciesId;
    expect(firstId).toBeDefined();
    if (firstId !== undefined) {
      const stateAfterStart = store.getSnapshot().state;
      const seenAfterStart = new Set([
        ...stateAfterStart.discoveredSpeciesIds,
        ...(stateAfterStart.seenSpeciesIds ?? []),
      ]);
      expect(seenAfterStart.has(firstId)).toBe(true);
    }

    // Huir y avanzar al segundo encuentro registra también la nueva especie como vista
    expect(store.performSafariAction('flee')).toBe(true);
    store.nextExpeditionEncounter();
    const secondId = store.getSnapshot().activeExpedition?.currentEncounter?.speciesId;
    expect(secondId).toBeDefined();
    if (secondId !== undefined) {
      const stateAfterNext = store.getSnapshot().state;
      const seenAfterNext = new Set([
        ...stateAfterNext.discoveredSpeciesIds,
        ...(stateAfterNext.seenSpeciesIds ?? []),
      ]);
      expect(seenAfterNext.has(secondId)).toBe(true);
    }
  });

  it('notifica mutaciones de nube por prioridad y preserva el ancla temporal al volver de segundo plano', () => {
    const storage = createMemoryStorage();
    const pastIso = new Date(Date.now() - 180_000).toISOString();
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: pastIso,
    };
    const repo = new LocalSaveRepository(storage);

    // 1) Partida nueva en dispositivo vacío empieza marcada como virgen
    const freshStore = new GameStore(new LocalSaveRepository(createMemoryStorage()));
    expect(freshStore.isFreshUntouchedSave()).toBe(true);

    const receivedEvents: Array<{ priority: string; reason: string }> = [];
    const unsubscribe = freshStore.subscribeMutations((ev) => {
      receivedEvents.push({ priority: ev.priority, reason: ev.reason });
    });

    // Acción de gestión (asignar cría) emite 'debounced' y desmarca virgen
    const [mon] = freshStore.getSnapshot().state.pokemon;
    expect(freshStore.assignToBreeding(mon.uid)).toBe(true);
    expect(freshStore.isFreshUntouchedSave()).toBe(false);
    expect(freshStore.hasUserChangesSinceCloudSync()).toBe(true);
    expect(freshStore.hasPendingCloudChanges()).toBe(true);
    expect(receivedEvents[0]?.priority).toBe('debounced');

    // Iniciar y salir de expedición emite 'immediate' al terminar
    expect(freshStore.startExpedition('kanto-bosque-verde')).toBe(true);
    freshStore.exitExpedition();
    expect(receivedEvents[receivedEvents.length - 1]).toEqual({
      priority: 'immediate',
      reason: 'expedition_end',
    });
    unsubscribe();

    // 2) Al reanudar tras segundo plano, el ancla conserva el timestamp previo al tick offline
    repo.save(seeded);
    const resumedStore = new GameStore(repo);
    resumedStore.markCloudSynced();

    // Simulamos que el estado guardado quedó 3 min atrás antes de volver a primer plano
    const beforeResumeIso = new Date(Date.now() - 180_000).toISOString();
    resumedStore.getSnapshot().state.updatedAt = beforeResumeIso;
    resumedStore.handleVisibilityResume();

    expect(resumedStore.getSyncAnchorUpdatedAt()).toBe(beforeResumeIso);
    expect(Date.parse(resumedStore.getSnapshot().state.updatedAt)).toBeGreaterThan(
      Date.parse(beforeResumeIso),
    );

    resumedStore.markCloudSynced();
    expect(resumedStore.getSyncAnchorUpdatedAt()).toBe(
      resumedStore.getSnapshot().state.updatedAt,
    );
  });

  it('no envenena el updatedAt de localStorage al arrancar y conserva/muestra el progreso offline al descargar desde la nube', () => {
    const storage = createMemoryStorage();
    const pastIso = new Date(Date.now() - 180_000).toISOString();
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: pastIso,
      money: 500,
    };
    const repo = new LocalSaveRepository(storage);
    repo.save(seeded);

    // Al instanciar GameStore, simula el progreso offline en memoria pero NO pisa localStorage.updatedAt
    const store = new GameStore(repo);
    expect(repo.load()?.updatedAt).toBe(pastIso);
    expect(store.getSyncAnchorUpdatedAt()).toBe(pastIso);

    // Al recibir una partida de la nube de hace 30 minutos, simula su tiempo offline y muestra el resumen
    const remotePastIso = new Date(Date.now() - 1_800_000).toISOString();
    const remoteState: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: remotePastIso,
      money: 4000,
    };
    store.replaceStateFromCloud(remoteState);

    const snap = store.getSnapshot();
    expect(snap.state.money).toBeGreaterThan(4000);
    expect(snap.offlineSummary).not.toBeNull();
    expect(snap.offlineSummary!.elapsedSeconds).toBeGreaterThanOrEqual(1700);
  });
});
