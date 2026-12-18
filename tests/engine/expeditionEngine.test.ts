import { describe, expect, it } from 'vitest';
import {
  EXPEDITION_ZONES,
  getExpeditionZoneById,
} from '../../src/data/expeditions';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  advanceExpeditionEncounter,
  calculateCaptureChance,
  calculateFleeChance,
  calculateHabitatIncomePerSecond,
  canStartExpedition,
  createPokemonInstance,
  createSeededRng,
  getHabitatIncomeMultiplier,
  getHabitatUpgradeCost,
  getZoneEncounterPool,
  HABITAT_CAPACITY_PER_UPGRADE,
  MAX_HABITAT_LEVEL,
  performSafariAction,
  startExpedition,
  unlockHabitat,
  upgradeHabitat,
  type Rng,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function createFixedRng(values: number[]): Rng {
  let idx = 0;
  return {
    next() {
      const value = values[idx % values.length];
      idx += 1;
      return value;
    },
  };
}

describe('expeditionEngine y mejoras de hábitat', () => {
  it('genera pools válidos y no vacíos para todas las zonas respetando reglas de rareza', () => {
    for (const zone of EXPEDITION_ZONES) {
      const pool = getZoneEncounterPool(zone);
      expect(pool.all.length).toBeGreaterThan(0);

      if (zone.legendaryOnly) {
        expect(pool.all.every((sp) => sp.isLegendary)).toBe(true);
      }
      if (!zone.allowLegendaries) {
        expect(pool.all.some((sp) => sp.isLegendary)).toBe(false);
      }
      if (!zone.allowDitto) {
        expect(pool.all.some((sp) => sp.isDitto)).toBe(false);
      }
      if (!zone.includeRegionalForms) {
        expect(pool.all.some((sp) => sp.isRegionalForm)).toBe(false);
      }
    }

    const vientoPool = getZoneEncounterPool(
      getExpeditionZoneById('risco-vientos')!,
    );
    expect(vientoPool.special.some((sp) => sp.isDitto)).toBe(true);
  });

  it('valida requisitos de MOs, dinero y puntos especiales al iniciar expediciones', () => {
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      specialPoints: 0,
    };

    // Ruta inicial gratuita siempre disponible
    expect(canStartExpedition(state, 'claro-inicial').ok).toBe(true);

    // Bosque Oculto requiere MO01 Corte
    const blocked = canStartExpedition(state, 'bosque-oculto');
    expect(blocked.ok).toBe(false);

    // Al comprar Bosque Esmeralda se desbloquea MO01 Corte
    const unlocked = unlockHabitat(state, 'planta');
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    state = unlocked.state;
    expect(state.unlockedHms).toContain('MO01 Corte');
    expect(canStartExpedition(state, 'bosque-oculto').ok).toBe(true);

    // Santuario Legendario requiere MOs + 15 PE
    const stateWithHms: SaveState = {
      ...state,
      money: 5000,
      specialPoints: 5,
      unlockedHms: ['MO03 Surf', 'MO07 Cascada', 'MO08 Treparrocas'],
    };
    expect(canStartExpedition(stateWithHms, 'santuario-legendario').ok).toBe(
      false,
    );

    const started = startExpedition(
      { ...stateWithHms, specialPoints: 20 },
      'santuario-legendario',
      createSeededRng(42),
    );
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.state.money).toBe(2500);
    expect(started.state.specialPoints).toBe(5);
    const encSpecies = getSpeciesById(started.session.currentEncounter!.speciesId);
    expect(encSpecies?.isLegendary).toBe(true);
  });

  it('aplica mecánicas clásicas de Cebo, Lodo, Pokéball y enruta capturas correctamente', () => {
    const state: SaveState = createInitialSaveState();
    const startRes = startExpedition(state, 'claro-inicial', createSeededRng(7));
    expect(startRes.ok).toBe(true);
    if (!startRes.ok) return;

    const initialEnc = startRes.session.currentEncounter!;
    const baseCatch = calculateCaptureChance(initialEnc);
    const baseFlee = calculateFleeChance(initialEnc);

    // Cebo: reduce huida y reduce captura (RNG alto evita huida)
    const afterBait = performSafariAction(
      startRes.state,
      startRes.session,
      'throw_bait',
      { rng: createFixedRng([0.99]) },
    );
    expect(afterBait.ok).toBe(true);
    if (!afterBait.ok) return;
    expect(calculateFleeChance(afterBait.session.currentEncounter!)).toBeLessThan(
      baseFlee,
    );
    expect(
      calculateCaptureChance(afterBait.session.currentEncounter!),
    ).toBeLessThan(baseCatch);

    // Lodo (x2): sube captura y sube huida
    const afterMud1 = performSafariAction(
      afterBait.state,
      afterBait.session,
      'throw_mud',
      { rng: createFixedRng([0.99]) },
    );
    expect(afterMud1.ok).toBe(true);
    if (!afterMud1.ok) return;
    const afterMud2 = performSafariAction(
      afterMud1.state,
      afterMud1.session,
      'throw_mud',
      { rng: createFixedRng([0.99]) },
    );
    expect(afterMud2.ok).toBe(true);
    if (!afterMud2.ok) return;
    expect(
      calculateCaptureChance(afterMud2.session.currentEncounter!),
    ).toBeGreaterThan(baseCatch);
    expect(
      calculateFleeChance(afterMud2.session.currentEncounter!),
    ).toBeGreaterThan(baseFlee);

    // Captura garantizada con RNG = 0.01
    const caughtRes = performSafariAction(
      afterMud2.state,
      afterMud2.session,
      'throw_ball',
      { rng: createFixedRng([0.01]) },
    );
    expect(caughtRes.ok).toBe(true);
    if (!caughtRes.ok) return;
    expect(caughtRes.session.caughtCount).toBe(1);
    expect(caughtRes.session.ballsRemaining).toBe(
      startRes.session.totalBalls - 1,
    );
    expect(caughtRes.session.currentEncounter?.status).toBe('caught');
    expect(caughtRes.state.pokemon.length).toBe(1);
    expect(caughtRes.state.discoveredSpeciesIds).toContain(
      initialEnc.speciesId,
    );

    // Avanzar al siguiente encuentro
    const nextSession = advanceExpeditionEncounter(
      caughtRes.session,
      createSeededRng(99),
    );
    expect(nextSession.finished).toBe(false);
    expect(nextSession.currentEncounter?.status).toBe('active');
    expect(nextSession.encountersRemaining).toBe(
      startRes.session.encountersRemaining - 1,
    );
  });

  it('permite mejorar áreas de hábitat aumentando capacidad e ingresos hasta el nivel máximo', () => {
    const mon = createPokemonInstance(
      {
        speciesId: 12,
        level: 15,
        location: 'habitat',
        habitatId: 'bicho',
      },
      createSeededRng(10),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 100_000,
      pokemon: [mon],
      habitats: {
        ...createInitialSaveState().habitats,
        bicho: {
          ...createInitialSaveState().habitats.bicho,
          pokemonUids: [mon.uid],
        },
      },
    };

    const baseCapacity = state.habitats.bicho.capacity;
    const baseIncome = calculateHabitatIncomePerSecond(state, 'bicho').ticketIncomePerSec;
    const lv1Cost = getHabitatUpgradeCost('bicho', 1);
    expect(lv1Cost).toBe(500);

    const upRes = upgradeHabitat(state, 'bicho');
    expect(upRes.ok).toBe(true);
    if (!upRes.ok) return;
    state = upRes.state;

    expect(state.habitats.bicho.level).toBe(2);
    expect(state.habitats.bicho.capacity).toBe(
      baseCapacity + HABITAT_CAPACITY_PER_UPGRADE,
    );
    expect(state.money).toBe(100_000 - 500);

    const upgradedIncome = calculateHabitatIncomePerSecond(
      state,
      'bicho',
    ).ticketIncomePerSec;
    expect(upgradedIncome).toBeCloseTo(
      baseIncome * getHabitatIncomeMultiplier(2),
      5,
    );

    // Subir hasta MAX_HABITAT_LEVEL y verificar tope
    for (let lv = 2; lv < MAX_HABITAT_LEVEL; lv += 1) {
      const res = upgradeHabitat(state, 'bicho');
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }
    expect(state.habitats.bicho.level).toBe(MAX_HABITAT_LEVEL);
    expect(getHabitatUpgradeCost('bicho', MAX_HABITAT_LEVEL)).toBeNull();
    expect(upgradeHabitat(state, 'bicho').ok).toBe(false);
  });
});
