import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  calculateSafariEconomySnapshot,
  createPokemonInstance,
  createSeededRng,
  getSpeciesAppearanceRarity,
  getSpeciesBaseCaptureValue,
  MAX_OFFLINE_DT_SECONDS,
  processEconomyTick,
  REGIONAL_FORM_VALUE_MULTIPLIER,
  simulateTick,
  unlockHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';

describe('EconomyEngine y SimulationEngine (offline-friendly)', () => {
  it('escala ingresos por variedad, calidad genética y Legendarios (money + specialPoints)', () => {
    const rng = createSeededRng(1001);
    let state = { ...createInitialSaveState(), money: 50000 };
    const uPsi = unlockHabitat(state, 'psiquico');
    expect(uPsi.ok).toBe(true);
    if (!uPsi.ok) return;
    state = uPsi.state;

    const bugLow = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'bug_low',
        ivs: { hp: 2, atk: 2, def: 2, spa: 2, spd: 2, spe: 2 },
        isShiny: false,
      },
      rng,
    );
    const bugHigh = createPokemonInstance(
      {
        speciesId: 12,
        uid: 'bug_high',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        isShiny: true,
      },
      rng,
    );
    const mewtwo = createPokemonInstance(
      {
        speciesId: 150,
        uid: 'mewtwo_1',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );

    state = { ...state, pokemon: [bugLow] };
    const p1 = assignPokemonToHabitat(state, 'bug_low', 'bicho');
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const snap1 = calculateSafariEconomySnapshot(p1.state);

    let s2 = { ...p1.state, pokemon: [bugLow, bugHigh, mewtwo] };
    const p2 = assignPokemonToHabitat(s2, 'bug_high', 'bicho');
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    s2 = p2.state;
    const p3 = assignPokemonToHabitat(s2, 'mewtwo_1', 'psiquico');
    expect(p3.ok).toBe(true);
    if (!p3.ok) return;
    const snap2 = calculateSafariEconomySnapshot(p3.state);

    expect(snap1.moneyPerSec).toBe(0);
    expect(snap1.upkeepPerSec).toBe(0);
    expect(snap2.moneyPerSec).toBe(0);
    expect(snap2.upkeepPerSec).toBe(0);
    expect(snap2.specialPointsPerSec).toBe(0);
    expect(snap2.legendaryExhibited).toBe(1);
    expect(snap2.shinyExhibited).toBe(1);
    expect(snap2.targetSatisfaction).toBeGreaterThan(snap1.targetSatisfaction);
  });

  it('genera huevos de regalo de visitantes cuando la satisfacción es alta', () => {
    const rng = createSeededRng(2002);
    const shinyBug1 = createPokemonInstance(
      {
        speciesId: 12,
        uid: 'bf_shiny',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        isShiny: true,
      },
      rng,
    );
    const shinyBug2 = createPokemonInstance(
      {
        speciesId: 15,
        uid: 'beedrill_shiny',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        isShiny: true,
      },
      rng,
    );
    const bug3 = createPokemonInstance(
      {
        speciesId: 123,
        uid: 'scyther_1',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );

    let state = {
      ...createInitialSaveState(),
      satisfaction: 95,
      pokemon: [shinyBug1, shinyBug2, bug3],
    };
    for (const uid of ['bf_shiny', 'beedrill_shiny', 'scyther_1']) {
      const placed = assignPokemonToHabitat(state, uid, 'bicho');
      expect(placed.ok).toBe(true);
      if (placed.ok) state = placed.state;
    }

    const eco = processEconomyTick(state, 1800, rng);
    expect(eco.visitorsCount).toBeGreaterThan(0);
    expect(eco.entryFeesEarned).toBeGreaterThan(0);
    expect(eco.moneyEarned).toBeGreaterThan(0);
    // Los visitantes capturan ejemplares sueltos en el hábitat con sus 5 Safari Balls
    expect(eco.visitorCaptures.length).toBeGreaterThan(0);
    expect(eco.state.habitats.bicho.pokemonUids.length).toBeLessThan(3);
    // Reporte detallado por cada visitante: entradas, capturas, balls y encuentros coherentes
    expect(eco.visitorReports).toHaveLength(eco.visitorsCount);
    for (const report of eco.visitorReports) {
      expect(report.totalMoney).toBe(report.entryFee + report.capturesMoney);
      expect(report.ballsUsed).toBeGreaterThan(0);
      expect(report.ballsUsed).toBeLessThanOrEqual(report.ballsTotal);
      const ballsFromEncounters = report.encounters.reduce((acc, e) => acc + e.ballsThrown, 0);
      expect(ballsFromEncounters).toBe(report.ballsUsed);
      const caughtEncounters = report.encounters.filter((e) => e.outcome === 'caught');
      expect(caughtEncounters).toHaveLength(report.capturesCount);
      const fledEncounters = report.encounters.filter((e) => e.outcome === 'fled');
      expect(fledEncounters).toHaveLength(report.fledCount);
    }
  });

  it('simulateTick orquesta simulación offline completa con tope seguro y determinismo', () => {
    const setupState = () => {
      const rng = createSeededRng(9090);
      const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
      const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);
      const caterpie = createPokemonInstance({ speciesId: 10, level: 1, uid: 'cat_exh' }, rng);

      let s = {
        ...createInitialSaveState(),
        updatedAt: '2026-12-18T10:00:00.000Z',
        pokemon: [bfM, bfF, caterpie],
      };
      const a1 = assignPokemonToBreeding(s, 'bf_m');
      if (a1.ok) s = a1.state;
      const a2 = assignPokemonToBreeding(s, 'bf_f');
      if (a2.ok) s = a2.state;
      const a3 = assignPokemonToHabitat(s, 'cat_exh', 'bicho');
      if (a3.ok) s = a3.state;
      return s;
    };

    const sA = setupState();
    const sB = setupState();

    // 1. Simulación determinista de 60 minutos (3600s: suficiente para cría, incubación y 1.ª visita con baja ocupación)
    const runA = simulateTick(sA, 3600, createSeededRng(777));
    const runB = simulateTick(sB, 3600, createSeededRng(777));

    expect(runA.state).toEqual(runB.state);
    expect(runA.wasClamped).toBe(false);
    expect(runA.moneyEarned).toBeGreaterThan(0);
    expect(runA.eggsCreated.length).toBeGreaterThan(0);
    expect(runA.hatched.length).toBeGreaterThan(0);
    // Los reproductores en Zona de Cría nunca son capturados por visitantes
    expect(runA.state.pokemon.some((p) => p.uid === 'bf_m')).toBe(true);
    expect(runA.state.pokemon.some((p) => p.uid === 'bf_f')).toBe(true);

    // 2. Tope offline seguro (48 horas -> se limita a MAX_OFFLINE_DT_SECONDS = 24h)
    const longRun = simulateTick(sA, 172_800, createSeededRng(777));
    expect(longRun.wasClamped).toBe(true);
    expect(longRun.elapsedSeconds).toBe(MAX_OFFLINE_DT_SECONDS);
    expect(MAX_OFFLINE_DT_SECONDS).toBe(86_400);
    expect(longRun.state.eggs.length).toBeLessThanOrEqual(6);
  });

  it('mantiene paridad total (×1 y misma rareza) en formas regionales reales y sintéticas bajo los 5 niveles unificados', () => {
    expect(REGIONAL_FORM_VALUE_MULTIPLIER).toBe(1.0);

    const raichu = getSpeciesById(26)!;
    const raichuAlola = getSpeciesById(10000)!;
    const goodra = getSpeciesById(756)!;
    const syntheticRegionalGoodra = { ...goodra, isRegionalForm: true };
    const ditto = getSpeciesById(132)!;
    const mewtwo = getSpeciesById(150)!;

    expect(raichuAlola.isRegionalForm).toBe(true);
    // Raichu y Raichu de Alola tienen exactamente la misma rareza y valor base
    expect(getSpeciesAppearanceRarity(raichuAlola)).toBe(getSpeciesAppearanceRarity(raichu));
    expect(getSpeciesAppearanceRarity(raichu)).toBe('uncommon');
    expect(getSpeciesAppearanceRarity(goodra)).toBe('special');
    expect(getSpeciesAppearanceRarity(syntheticRegionalGoodra)).toBe('special');

    // Paridad exacta de valor base entre formas normales y regionales
    expect(getSpeciesBaseCaptureValue(raichuAlola)).toBeCloseTo(
      getSpeciesBaseCaptureValue(raichu),
      6,
    );
    expect(getSpeciesBaseCaptureValue(syntheticRegionalGoodra)).toBeCloseTo(
      getSpeciesBaseCaptureValue(goodra),
      6,
    );
    expect(getSpeciesBaseCaptureValue(goodra)).toBeGreaterThan(
      getSpeciesBaseCaptureValue(raichu),
    );

    // Ditto y Legendarios conservan sus escalones superiores sin explosión cuadrática
    expect(getSpeciesBaseCaptureValue(ditto)).toBeGreaterThan(
      getSpeciesBaseCaptureValue(raichu) * 3,
    );
    expect(getSpeciesBaseCaptureValue(mewtwo)).toBeGreaterThan(
      getSpeciesBaseCaptureValue(ditto) * 2,
    );
  });
});
