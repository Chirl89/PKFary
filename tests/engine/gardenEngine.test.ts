import { describe, expect, it } from 'vitest';
import {
  advanceExpeditionEncounter,
  calculateSafariEconomySnapshot,
  craftRecipe,
  createPokemonInstance,
  createSeededRng,
  FOOD_BUFF_DURATION_SECONDS,
  getActiveBuffs,
  getGardenPlots,
  getInventoryCount,
  HABITAT_POKEBLOCK_MULTIPLIER,
  harvestAllReadyPlots,
  harvestPlot,
  isPlotReady,
  MAX_BUFF_DURATION_SECONDS,
  performSafariAction,
  plantCrop,
  simulateTick,
  startExpedition,
  unlockGardenPlot,
  applyGlobalFeast,
  applyHabitatFood,
  applyIncubatorTonic,
  applySafariCandyOnHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { Egg, SaveState } from '../../src/types';

function createBaseStateWithMoney(money = 2000): SaveState {
  const base = createInitialSaveState();
  const caterpie = createPokemonInstance(
    {
      speciesId: 10,
      level: 6,
      gender: 'M',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      isShiny: false,
      location: 'habitat',
      habitatId: 'bicho',
    },
    createSeededRng(101),
  );

  return {
    ...base,
    money,
    pokemon: [caterpie],
    discoveredSpeciesIds: [10],
    habitats: {
      ...base.habitats,
      bicho: {
        ...base.habitats.bicho,
        pokemonUids: [caterpie.uid],
      },
    },
  };
}

describe('gardenEngine — Huerto, Crafteo, Buffs y Pokéballs Especiales', () => {
  it('permite plantar, crecer offline con simulateTick, cosechar y desbloquear parcelas', () => {
    const rng = createSeededRng(42);
    let state: SaveState = createBaseStateWithMoney(1000);

    expect(getGardenPlots(state).filter((p) => p.unlocked)).toHaveLength(4);

    // Plantar Baya Aranja (60 s, 20 ₽) y Bonguri Rojo (60 s, 25 ₽)
    const p1 = plantCrop(state, 0, 'oran_berry');
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    state = p1.state;

    const p2 = plantCrop(state, 1, 'red_apricorn');
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    state = p2.state;
    expect(state.money).toBe(955);

    // Tras 30 s aún no están listas
    const mid = simulateTick(state, 30, rng);
    state = mid.state;
    expect(isPlotReady(getGardenPlots(state)[0])).toBe(false);

    // Tras otros 35 s maduran ambas parcelas
    const done = simulateTick(state, 35, rng);
    state = done.state;
    expect(done.plotsMaturedCount).toBe(2);
    expect(isPlotReady(getGardenPlots(state)[0])).toBe(true);

    // Cosechar parcela 0 individualmente y luego cosechar todo el resto
    const h1 = harvestPlot(state, 0, rng);
    expect(h1.ok).toBe(true);
    if (!h1.ok) return;
    state = h1.state;
    expect(getInventoryCount(state, 'oran_berry')).toBeGreaterThanOrEqual(3);

    const hAll = harvestAllReadyPlots(state, rng);
    expect(hAll.ok).toBe(true);
    if (!hAll.ok) return;
    state = hAll.state;
    expect(getInventoryCount(state, 'red_apricorn')).toBeGreaterThanOrEqual(2);

    // Desbloquear parcela #5 (índice 4, cuesta 250 ₽)
    const unlocked = unlockGardenPlot(state, 4);
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    expect(getGardenPlots(unlocked.state).filter((p) => p.unlocked)).toHaveLength(5);
  });

  it('valida ingredientes al craftear y fabrica Pokéballs, comida y tónicos', () => {
    let state: SaveState = {
      ...createBaseStateWithMoney(500),
      inventory: {
        red_apricorn: 2,
        black_apricorn: 1,
      },
    };

    // Sin bayas no puede craftear Pokécubo
    const failFood = craftRecipe(state, 'safari_pokeblock');
    expect(failFood.ok).toBe(false);

    // Puede craftear Ultra Safari Ball (2 rojo + 1 negro + 25 ₽ -> 2 uds.)
    const okBall = craftRecipe(state, 'ultra_safari_ball');
    expect(okBall.ok).toBe(true);
    if (!okBall.ok) return;
    state = okBall.state;

    expect(getInventoryCount(state, 'ultra_safari_ball')).toBe(2);
    expect(getInventoryCount(state, 'red_apricorn')).toBe(0);
    expect(getInventoryCount(state, 'black_apricorn')).toBe(0);
    expect(state.money).toBe(475);
  });

  it('aplica buffs temporales de comida, extiende duración con tope y decae correctamente en saltos offline', () => {
    const rng = createSeededRng(7);
    let state: SaveState = {
      ...createBaseStateWithMoney(500),
      inventory: {
        safari_pokeblock: 8,
        gourmet_feast: 1,
      },
    };

    const baseEco = calculateSafariEconomySnapshot(state);

    // Aplicar Pokécubo en 'bicho' (+35% ingresos)
    const fed1 = applyHabitatFood(state, 'bicho');
    expect(fed1.ok).toBe(true);
    if (!fed1.ok) return;
    state = fed1.state;

    const boostedEco = calculateSafariEconomySnapshot(state);
    expect(boostedEco.byHabitat.bicho.buffMultiplier).toBeCloseTo(
      HABITAT_POKEBLOCK_MULTIPLIER,
      5,
    );
    expect(boostedEco.ticketIncomePerSec).toBeCloseTo(
      baseEco.ticketIncomePerSec * HABITAT_POKEBLOCK_MULTIPLIER,
      5,
    );

    // Reutilizar Pokécubo extiende duración pero NO apila multiplicador (tope 3600 s)
    for (let i = 0; i < 7; i += 1) {
      const next = applyHabitatFood(state, 'bicho');
      expect(next.ok).toBe(true);
      if (next.ok) state = next.state;
    }
    const buffsAfterExtend = getActiveBuffs(state);
    expect(buffsAfterExtend).toHaveLength(1);
    expect(buffsAfterExtend[0].remainingSeconds).toBe(MAX_BUFF_DURATION_SECONDS);
    expect(buffsAfterExtend[0].incomeMultiplier).toBe(HABITAT_POKEBLOCK_MULTIPLIER);

    // Activar Festín Gourmet y comprobar que el salto offline mayor a su duración lo expira limpiamente
    let freshState: SaveState = {
      ...createBaseStateWithMoney(500),
      inventory: { gourmet_feast: 1 },
    };
    const feastRes = applyGlobalFeast(freshState);
    expect(feastRes.ok).toBe(true);
    if (!feastRes.ok) return;
    freshState = feastRes.state;

    const feastEco = calculateSafariEconomySnapshot(freshState);
    expect(feastEco.targetSatisfaction).toBeGreaterThan(baseEco.targetSatisfaction);

    // Simular 20 min offline (buff dura 10 min = 600 s)
    const afterOffline = simulateTick(
      freshState,
      FOOD_BUFF_DURATION_SECONDS * 2,
      rng,
    );
    expect(getActiveBuffs(afterOffline.state)).toHaveLength(0);
  });

  it('acelera incubadoras con Tónico Incubador y sube nivel/evolución con Caramelo Safari', () => {
    const rng = createSeededRng(99);
    const egg: Egg = {
      uid: 'egg-test-1',
      speciesId: 10,
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      nature: 'Alegre',
      ability: 'Polvo Escudo',
      gender: 'F',
      isShiny: false,
      ticksRemaining: 100,
      totalTicks: 180,
      source: 'breeding',
      isLegendary: false,
    };

    let state: SaveState = {
      ...createBaseStateWithMoney(500),
      eggs: [egg],
      inventory: {
        incubator_tonic: 1,
        safari_candy: 1,
      },
    };

    // Tónico Incubador (-120 s) hace eclosionar inmediatamente el huevo de 100 s
    const tonicRes = applyIncubatorTonic(state, rng);
    expect(tonicRes.ok).toBe(true);
    if (!tonicRes.ok) return;
    expect(tonicRes.hatched).toHaveLength(1);
    state = tonicRes.state;
    expect(state.eggs).toHaveLength(0);
    expect(getInventoryCount(state, 'incubator_tonic')).toBe(0);

    // Caramelo Safari (+2 Nv.) sobre 'bicho': Caterpie Nv. 6 -> Nv. 8 -> evoluciona a Metapod (#11)
    const candyRes = applySafariCandyOnHabitat(state, 'bicho');
    expect(candyRes.ok).toBe(true);
    if (!candyRes.ok) return;
    state = candyRes.state;
    expect(state.pokemon[0].speciesId).toBe(11);
    expect(state.pokemon[0].level).toBe(8);
    expect(getInventoryCount(state, 'safari_candy')).toBe(0);
  });

  it('las Pokéballs especiales consumen inventario propio sin gastar Safari Balls y mantienen viva la expedición', () => {
    const rng = createSeededRng(1234);
    let state: SaveState = {
      ...createBaseStateWithMoney(500),
      inventory: {
        ultra_safari_ball: 2,
      },
    };

    const started = startExpedition(state, 'claro-inicial', rng);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    state = started.state;
    let session = started.session;
    const initialSafariBalls = session.ballsRemaining;

    // Lanzar una Ultra Safari Ball: resta 1 de inventario y mantiene intactas las Safari Balls
    const throwRes = performSafariAction(state, session, 'throw_ball', {
      ballId: 'ultra_safari_ball',
      rng,
    });
    expect(throwRes.ok).toBe(true);
    if (!throwRes.ok) return;
    state = throwRes.state;
    session = throwRes.session;

    expect(getInventoryCount(state, 'ultra_safari_ball')).toBe(1);
    expect(session.ballsRemaining).toBe(initialSafariBalls);

    // Si ballsRemaining llega a 0 pero aún queda 1 Ultra Safari Ball en inventario, puede avanzar al siguiente encuentro
    const zeroBaseBallsSession = {
      ...session,
      ballsRemaining: 0,
      encountersRemaining: 2,
      finished: false,
    };
    const nextEnc = advanceExpeditionEncounter(zeroBaseBallsSession, rng, state);
    expect(nextEnc.finished).toBe(false);
    expect(nextEnc.currentEncounter).not.toBeNull();

    // Intentar lanzar una Peso Ball sin stock devuelve error
    const noStock = performSafariAction(state, nextEnc, 'throw_ball', {
      ballId: 'heavy_ball',
      rng,
    });
    expect(noStock.ok).toBe(false);
  });
});
