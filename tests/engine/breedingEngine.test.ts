import { describe, expect, it } from 'vitest';
import {
  assignPokemonToBreeding,
  BREEDING_CYCLE_SECONDS,
  canPairBreed,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  inheritIvs,
  IV_KEYS,
  processBreedingTick,
  resolveInheritedBranchId,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('BreedingEngine: genética 3+3, Ditto, ramas heredables y ciclos', () => {
  it('aplica herencia 3+3 IVs con mutación controlada en como máximo 1 stat', () => {
    const parentA = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const parentB = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const rng = createSeededRng(12345);

    let mutationsObserved = 0;

    for (let i = 0; i < 60; i += 1) {
      const res = inheritIvs(parentA, parentB, rng);
      expect(res.fromParentA).toHaveLength(3);
      expect(res.fromParentB).toHaveLength(3);

      // Unión de los 6 stats sin repetidos
      expect(new Set([...res.fromParentA, ...res.fromParentB]).size).toBe(6);

      if (res.mutatedStat) {
        mutationsObserved += 1;
      }

      for (const key of IV_KEYS) {
        expect(res.ivs[key]).toBeGreaterThanOrEqual(0);
        expect(res.ivs[key]).toBeLessThanOrEqual(31);
        if (key !== res.mutatedStat) {
          const expected = res.fromParentA.includes(key) ? 31 : 0;
          expect(res.ivs[key]).toBe(expected);
        }
      }
    }

    expect(mutationsObserved).toBeGreaterThan(0);
  });

  it('valida reglas de emparejamiento: etapa final M+F, Ditto+especie, nunca Ditto+Ditto ni pre-evoluciones', () => {
    const rng = createSeededRng(11);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);
    const bfM2 = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m2' }, rng);
    const caterpieM = createPokemonInstance({ speciesId: 10, gender: 'M', uid: 'cat_m' }, rng);
    const caterpieF = createPokemonInstance({ speciesId: 10, gender: 'F', uid: 'cat_f' }, rng);
    const ditto1 = createPokemonInstance({ speciesId: 132, uid: 'd1' }, rng);
    const ditto2 = createPokemonInstance({ speciesId: 132, uid: 'd2' }, rng);
    const mewtwo = createPokemonInstance({ speciesId: 150, gender: 'M', uid: 'm2' }, rng);

    expect(canPairBreed(bfM, bfF)).toBe(true);
    expect(canPairBreed(bfM, bfM2)).toBe(false);
    expect(canPairBreed(caterpieM, caterpieF)).toBe(false); // No son etapa final
    expect(canPairBreed(ditto1, bfM)).toBe(true);
    expect(canPairBreed(ditto1, mewtwo)).toBe(true);
    expect(canPairBreed(ditto1, ditto2)).toBe(false); // Nunca Ditto + Ditto
  });

  it('hereda rama evolutiva en Eevee y Raichu de Alola cuando corresponde', () => {
    const rng = createSeededRng(77);
    const umbreonM = createPokemonInstance({ speciesId: 197, gender: 'M' }, rng);
    const umbreonF = createPokemonInstance({ speciesId: 197, gender: 'F' }, rng);
    const espeonF = createPokemonInstance({ speciesId: 196, gender: 'F' }, rng);
    const raichuAlola = createPokemonInstance({ speciesId: 10000, gender: 'F' }, rng);
    const ditto = createPokemonInstance({ speciesId: 132 }, rng);

    // 2 Umbreon -> hereda Umbreon (197)
    expect(resolveInheritedBranchId(umbreonM, umbreonF)).toBe(197);
    const eggUmbreon = createEggFromParents(umbreonM, umbreonF, rng);
    expect(eggUmbreon.speciesId).toBe(133); // Nace Eevee
    expect(eggUmbreon.inheritedBranchId).toBe(197);

    // Umbreon + Espeon -> sin rama heredada (elección manual)
    expect(resolveInheritedBranchId(umbreonM, espeonF)).toBeUndefined();
    const eggMixed = createEggFromParents(umbreonM, espeonF, rng);
    expect(eggMixed.speciesId).toBe(133);
    expect(eggMixed.inheritedBranchId).toBeUndefined();

    // Raichu de Alola + Ditto -> hereda rama 10000
    expect(resolveInheritedBranchId(raichuAlola, ditto)).toBe(10000);
    const eggAlola = createEggFromParents(raichuAlola, ditto, rng);
    expect(eggAlola.inheritedBranchId).toBe(10000);
  });

  it('genera huevos respetando el ciclo por growthTier y el tope de incubadoras', () => {
    const rng = createSeededRng(2026);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);

    let state: SaveState = {
      ...createInitialSaveState(),
      maxIncubators: 2,
      pokemon: [bfM, bfF],
    };

    const a1 = assignPokemonToBreeding(state, 'bf_m');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    // Avanzamos 5 ciclos completos de 'fast', pero el tope de incubadoras es 2
    const tick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 5, rng);
    expect(tick.eggsCreated).toHaveLength(2);
    expect(tick.state.eggs).toHaveLength(2);
    expect(tick.state.eggs[0].speciesId).toBe(10); // Caterpie (baseStageId)
  });
});
