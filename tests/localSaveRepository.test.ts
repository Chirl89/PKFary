import { describe, expect, it } from 'vitest';
import {
  createInitialSaveState,
  CURRENT_SAVE_VERSION,
  exportSaveJson,
  importSaveJson,
  LocalSaveRepository,
  type StorageLike,
} from '../src/persistence/localSaveRepository';

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }
}

describe('LocalSaveRepository', () => {
  it('crea estado inicial con hábitat Bicho desbloqueado y los demás bloqueados', () => {
    const initial = createInitialSaveState();
    expect(initial.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(initial.habitats.bicho.unlocked).toBe(true);
    expect(initial.habitats.dragon.unlocked).toBe(false);
    expect(initial.money).toBe(1500);
    expect(initial.economyScale).toBe(10);
    expect(initial.starterExpeditionPasses).toBe(2);
  });

  it('guarda, carga, exporta, importa y limpia correctamente', () => {
    const storage = new MemoryStorage();
    const repo = new LocalSaveRepository(storage);

    expect(repo.load()).toBeNull();

    const state = createInitialSaveState();
    state.money = 4250;
    state.discoveredSpeciesIds = [1, 132, 10000];
    repo.save(state);

    const loaded = repo.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.money).toBe(4250);
    expect(loaded?.discoveredSpeciesIds).toEqual([1, 132, 10000]);

    const exported = repo.exportJson(loaded!);
    repo.clear();
    expect(repo.load()).toBeNull();

    const imported = repo.importJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.money).toBe(4250);
      expect(repo.load()?.money).toBe(4250);
    }
  });

  it('rechaza JSON vacío, corrupto, incompleto o con versión futura', () => {
    expect(importSaveJson('').ok).toBe(false);
    expect(importSaveJson('{corrupto').ok).toBe(false);
    expect(importSaveJson('{"money": 500}').ok).toBe(false);

    const futureState = createInitialSaveState();
    const futureJson = JSON.stringify({
      ...futureState,
      saveVersion: CURRENT_SAVE_VERSION + 10,
    });
    const res = importSaveJson(futureJson);
    expect(res.ok).toBe(false);

    // Export/import round-trip helper test
    const validJson = exportSaveJson(futureState);
    expect(importSaveJson(validJson).ok).toBe(true);
  });
});
