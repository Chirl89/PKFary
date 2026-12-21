import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreeding,
  BREEDING_CYCLE_SECONDS,
  canPairBreed,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  inheritAbility,
  inheritIvs,
  inheritNature,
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

    // Umbreon + Espeon -> ramas finales distintas no pueden mezclarse en cría
    expect(canPairBreed(umbreonM, espeonF)).toBe(false);
    expect(resolveInheritedBranchId(umbreonM, espeonF)).toBeUndefined();

    // Raichu de Alola + Ditto -> hereda rama 10000
    expect(resolveInheritedBranchId(raichuAlola, ditto)).toBe(10000);
    const eggAlola = createEggFromParents(raichuAlola, ditto, rng);
    expect(eggAlola.inheritedBranchId).toBe(10000);
  });

  it('genera 1 huevo por ciclo de growthTier y pausa la cría al 0 % mientras incuba', () => {
    const rng = createSeededRng(2026);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF],
    };

    const a1 = assignPokemonToBreeding(state, 'bf_m');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    // Aunque avancen varios ciclos, cada línea evolutiva pone 1 huevo y pasa a incubarlo (progreso 0)
    const tick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 5, rng);
    expect(tick.eggsCreated).toHaveLength(1);
    expect(tick.state.eggs).toHaveLength(1);
    expect(tick.state.eggs[0].speciesId).toBe(10); // Caterpie (baseStageId)
    expect(tick.state.speciesConfigs[12].breedingProgress ?? 0).toBe(0);
  });

  it('hereda naturaleza con reparto 40 % padre A / 40 % padre B / 20 % aleatoria pura', () => {
    const rng = createSeededRng(404020);
    const parentA = createPokemonInstance({ speciesId: 12, gender: 'M', nature: 'Firme' }, rng);
    const parentB = createPokemonInstance({ speciesId: 12, gender: 'F', nature: 'Modesta' }, rng);

    const samples = 4000;
    let countA = 0;
    let countB = 0;
    const distinctNewNatures = new Set<string>();

    for (let i = 0; i < samples; i += 1) {
      const nature = inheritNature(parentA, parentB, rng);
      if (nature === 'Firme') {
        countA += 1;
      } else if (nature === 'Modesta') {
        countB += 1;
      } else {
        distinctNewNatures.add(nature);
      }
    }

    const rateA = countA / samples;
    const rateB = countB / samples;
    const newRate = (samples - countA - countB) / samples;

    // 40 % + (20 % / 25) = 40.8 % por padre; 20 % * 23/25 = 18.4 % nuevas naturalezas
    expect(rateA).toBeGreaterThan(0.37);
    expect(rateA).toBeLessThan(0.45);
    expect(rateB).toBeGreaterThan(0.37);
    expect(rateB).toBeLessThan(0.45);
    expect(newRate).toBeGreaterThan(0.15);
    expect(newRate).toBeLessThan(0.22);
    expect(distinctNewNatures.size).toBeGreaterThanOrEqual(15);
  });

  it('hereda habilidad 40/40/20 mapeando slots entre etapa final y base, y 40/60 con Ditto', () => {
    const rng = createSeededRng(9001);
    const caterpie = getSpeciesById(10)!; // ['Polvo Escudo', 'Cromolente']
    // Butterfree (#12) tiene ['Ojo Compuesto', 'Cromolente'] -> slot 0 mapea a 'Polvo Escudo'
    const bfSlot0M = createPokemonInstance(
      { speciesId: 12, gender: 'M', ability: 'Ojo Compuesto' },
      rng,
    );
    const bfSlot0F = createPokemonInstance(
      { speciesId: 12, gender: 'F', ability: 'Ojo Compuesto' },
      rng,
    );
    const ditto = createPokemonInstance({ speciesId: 132, ability: 'Flexibilidad' }, rng);

    const samples = 4000;

    // 1. Ambos padres con slot 0 ('Ojo Compuesto' -> 'Polvo Escudo'):
    // 80 % heredado + 10 % (mitad del 20 % aleatorio) = ~90 % 'Polvo Escudo', ~10 % 'Cromolente'
    let unlockedHiddenCount = 0;
    for (let i = 0; i < samples; i += 1) {
      const ab = inheritAbility(bfSlot0M, bfSlot0F, caterpie, rng);
      expect(caterpie.abilities).toContain(ab);
      if (ab === 'Cromolente') {
        unlockedHiddenCount += 1;
      }
    }
    const unlockedRate = unlockedHiddenCount / samples;
    expect(unlockedRate).toBeGreaterThan(0.07);
    expect(unlockedRate).toBeLessThan(0.13);

    // 2. Pareja con Ditto (Opción B: 40 % padre especie / 60 % aleatoria pura):
    // En 2 habilidades: 40 % + 30 % = ~70 % 'Polvo Escudo', ~30 % 'Cromolente' (simétrico A/B)
    for (const [pA, pB] of [
      [bfSlot0M, ditto],
      [ditto, bfSlot0M],
    ] as const) {
      let otherCount = 0;
      for (let i = 0; i < samples; i += 1) {
        const ab = inheritAbility(pA, pB, caterpie, rng);
        expect(caterpie.abilities).toContain(ab);
        if (ab === 'Cromolente') {
          otherCount += 1;
        }
      }
      const otherRate = otherCount / samples;
      expect(otherRate).toBeGreaterThan(0.26);
      expect(otherRate).toBeLessThan(0.34);
    }
  });
});
