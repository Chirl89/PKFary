import { describe, expect, it } from 'vitest';
import {
  calculateIvTotal,
  createSeededRng,
  DITTO_SPECIES_ID,
  STARTER_INITIAL_LEVEL,
  STARTER_IV_SUM_MAX,
  STARTER_IV_SUM_MIN,
} from '../../src/engine';
import {
  DEFAULT_STORAGE_KEY,
  LocalSaveRepository,
  type StorageLike,
} from '../../src/persistence/localSaveRepository';
import {
  createPlayableInitialSaveState,
  createStarterSaveState,
  GameStore,
  OFFLINE_SUMMARY_MIN_SECONDS,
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
  it('pide elegir inicial en arranque vacío y crea nueva partida con inicial de Kanto, 0 hábitats y tutorial activo (o Ditto si se omite)', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const store = new GameStore(repo);
    expect(store.getSnapshot().needsStarterSelection).toBe(true);
    expect(store.getSnapshot().state.pokemon).toHaveLength(0);

    // Elegir Charmander (#4 -> 0 hábitats iniciales, tutorial activo y sin Ditto hasta recompensa)
    store.startNewGame(4, createSeededRng(40));
    const snap = store.getSnapshot();
    expect(snap.needsStarterSelection).toBe(false);
    expect(snap.state.pokemon).toHaveLength(1);
    expect(snap.state.starterSpeciesId).toBe(4);
    expect(snap.state.tutorial?.completed).toBe(false);
    expect(snap.state.tutorial?.step).toBe('train_starter');
    expect(Object.values(snap.state.habitats).filter((h) => h.unlocked)).toHaveLength(0);

    const starter = snap.state.pokemon.find((p) => p.speciesId === 4);
    expect(starter?.location).toBe('pc');
    expect(starter?.level).toBe(STARTER_INITIAL_LEVEL);
    expect(calculateIvTotal(starter!.ivs)).toBeGreaterThanOrEqual(STARTER_IV_SUM_MIN);
    expect(calculateIvTotal(starter!.ivs)).toBeLessThanOrEqual(STARTER_IV_SUM_MAX);
    expect(snap.state.discoveredSpeciesIds).toEqual([4]);

    // Si se inicia omitiendo el tutorial, entrega a Ditto automáticamente en el PC
    store.startNewGame(1, createSeededRng(41), { skipTutorial: true });
    const skippedSnap = store.getSnapshot();
    expect(skippedSnap.state.tutorial?.completed).toBe(true);
    expect(skippedSnap.state.tutorial?.skipped).toBe(true);
    const ditto = skippedSnap.state.pokemon.find((p) => p.speciesId === DITTO_SPECIES_ID);
    expect(ditto?.location).toBe('pc');
    expect(ditto?.level).toBe(STARTER_INITIAL_LEVEL);
    expect(ditto?.gender).toBeNull();
    expect(calculateIvTotal(ditto!.ivs)).toBeGreaterThanOrEqual(STARTER_IV_SUM_MIN);
    expect(calculateIvTotal(ditto!.ivs)).toBeLessThanOrEqual(STARTER_IV_SUM_MAX);
    expect(skippedSnap.state.discoveredSpeciesIds).toEqual(
      expect.arrayContaining([1, DITTO_SPECIES_ID]),
    );

    // Verificar también Squirtle (#7)
    const squirtleSave = createStarterSaveState(7, createSeededRng(42));
    expect(squirtleSave.starterSpeciesId).toBe(7);
    expect(Object.values(squirtleSave.habitats).filter((h) => h.unlocked)).toHaveLength(0);
  });

  it('simula progreso offline sin mostrar popup si la ausencia es menor a 1 hora (< 3600 s)', () => {
    expect(OFFLINE_SUMMARY_MIN_SECONDS).toBe(3600);
    const repo = new LocalSaveRepository(createMemoryStorage());
    const pastIso = new Date(Date.now() - 2_700_000).toISOString(); // 45 minutos (< 1 h)
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: pastIso,
    };
    repo.save(seeded);

    const raw = JSON.parse(repo.exportJson(seeded)) as SaveState;
    raw.updatedAt = pastIso;
    const storage = createMemoryStorage();
    storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify(raw));

    const offlineRepo = new LocalSaveRepository(storage);
    const store = new GameStore(offlineRepo);
    const { state, offlineSummary } = store.getSnapshot();

    expect(state.money).toBeGreaterThan(seeded.money);
    expect(offlineSummary).toBeNull();
  });

  it('genera offlineSummary completo con desglose cuando la ausencia es >= 1 hora (>= 3600 s)', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    const pastIso = new Date(Date.now() - 7_200_000).toISOString(); // 2 horas
    const seeded: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: pastIso,
    };
    repo.save(seeded);

    const raw = JSON.parse(repo.exportJson(seeded)) as SaveState;
    raw.updatedAt = pastIso;
    const storage = createMemoryStorage();
    storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify(raw));

    const offlineRepo = new LocalSaveRepository(storage);
    const store = new GameStore(offlineRepo);
    const { state, offlineSummary } = store.getSnapshot();

    expect(offlineSummary).not.toBeNull();
    expect(offlineSummary!.elapsedSeconds).toBeGreaterThanOrEqual(7100);
    expect(offlineSummary!.wasClamped).toBe(false);
    expect(offlineSummary!.moneyEarned).toBeGreaterThan(0);
    expect(offlineSummary!.capturesMoneyEarned).toBe(
      Math.max(0, offlineSummary!.moneyEarned - offlineSummary!.entryFeesEarned),
    );
    expect(offlineSummary!.hatchedShiniesCount).toBeGreaterThanOrEqual(0);
    expect(offlineSummary!.hatchedPerfectsCount).toBeGreaterThanOrEqual(0);
    expect(state.money).toBeGreaterThan(seeded.money);

    store.dismissOfflineSummary();
    expect(store.getSnapshot().offlineSummary).toBeNull();
  });

  it('delega acciones al motor y persiste cambios de cría y configuración', () => {
    const repo = new LocalSaveRepository(createMemoryStorage());
    repo.save(createPlayableInitialSaveState());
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
      money: 25_000,
    };
    repo.save(seeded);
    const store = new GameStore(repo);

    // Con 25.000 ₽ en saldo puede mejorar Claro de los Insectos (18.000 ₽: 6 -> 12 plazas)
    expect(store.upgradeHabitat('bicho')).toBe(true);
    expect(store.getSnapshot().state.habitats.bicho.level).toBe(2);
    expect(store.getSnapshot().state.habitats.bicho.capacity).toBe(12);

    // Iniciar expedición en Kanto · Bosque Verde usando pase gratuito (6 -> 5)
    expect(store.startExpedition('kanto-bosque-verde')).toBe(true);
    expect(store.getSnapshot().state.starterExpeditionPasses).toBe(5);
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

  it('registra reportes detallados de visitantes y permite marcarlos leídos o limpiarlos', () => {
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
    storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify(raw));

    const store = new GameStore(new LocalSaveRepository(storage));
    const snap = store.getSnapshot();

    // Las visitas durante el periodo offline generan un reporte detallado por visitante
    expect(snap.visitorReports.length).toBeGreaterThan(0);
    expect(snap.unreadVisitorReportsCount).toBe(snap.visitorReports.length);
    const firstReport = snap.visitorReports[0];
    expect(firstReport.entryFee).toBeGreaterThan(0);
    expect(firstReport.totalMoney).toBe(firstReport.entryFee + firstReport.capturesMoney);
    expect(firstReport.encounters.length).toBeGreaterThan(0);

    store.markVisitorReportsRead();
    expect(store.getSnapshot().unreadVisitorReportsCount).toBe(0);

    store.clearVisitorReports();
    expect(store.getSnapshot().visitorReports).toHaveLength(0);
    expect(store.getSnapshot().unreadVisitorReportsCount).toBe(0);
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

    // 1) Partida nueva en dispositivo vacío empieza marcada como virgen y esperando inicial
    const freshRepo = new LocalSaveRepository(createMemoryStorage());
    const freshStore = new GameStore(freshRepo);
    expect(freshStore.isFreshUntouchedSave()).toBe(true);
    expect(freshStore.getSnapshot().needsStarterSelection).toBe(true);

    const receivedEvents: Array<{ priority: string; reason: string }> = [];
    const unsubscribe = freshStore.subscribeMutations((ev) => {
      receivedEvents.push({ priority: ev.priority, reason: ev.reason });
    });

    // Elegir inicial emite 'immediate' y desmarca virgen
    freshStore.startNewGame(1, createSeededRng(7));
    expect(freshStore.isFreshUntouchedSave()).toBe(false);
    expect(freshStore.hasUserChangesSinceCloudSync()).toBe(true);
    expect(freshStore.hasPendingCloudChanges()).toBe(true);
    expect(receivedEvents[0]?.priority).toBe('immediate');

    // Acción de gestión (desbloquear 1.er hábitat gratis y alojar inicial) emite 'debounced'
    expect(freshStore.unlockHabitat('planta')).toBe(true);
    const starter = freshStore.getSnapshot().state.pokemon.find((p) => p.speciesId === 1)!;
    expect(freshStore.assignToHabitat(starter.uid, 'planta')).toBe(true);
    expect(receivedEvents[1]?.priority).toBe('debounced');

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

    // Al recibir una partida de la nube de hace 45 minutos, simula progreso pero NO abre popup (< 1 h)
    const remoteShortIso = new Date(Date.now() - 2_700_000).toISOString();
    const remoteShortState: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: remoteShortIso,
      money: 4000,
    };
    store.replaceStateFromCloud(remoteShortState);

    const shortSnap = store.getSnapshot();
    expect(shortSnap.state.money).toBeGreaterThan(4000);
    expect(shortSnap.offlineSummary).toBeNull();

    // Al recibir una partida de la nube de hace 90 minutos (>= 1 h), sí muestra el resumen offline
    const remoteLongIso = new Date(Date.now() - 5_400_000).toISOString();
    const remoteLongState: SaveState = {
      ...createPlayableInitialSaveState(),
      updatedAt: remoteLongIso,
      money: 4000,
    };
    store.replaceStateFromCloud(remoteLongState);

    const snap = store.getSnapshot();
    expect(snap.state.money).toBeGreaterThan(4000);
    expect(snap.offlineSummary).not.toBeNull();
    expect(snap.offlineSummary!.elapsedSeconds).toBeGreaterThanOrEqual(5300);
  });
});
