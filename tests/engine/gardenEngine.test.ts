import { describe, expect, it } from 'vitest';
import {
  craftRecipe,
  createPokemonInstance,
  createSeededRng,
  FOOD_BUFF_DURATION_SECONDS,
  getActiveBuffs,
  getGardenPlots,
  getInventoryCount,
  harvestAllReadyPlots,
  harvestPlot,
  isPlotReady,
  plantCrop,
  processGardenAndBuffsTick,
  unlockGardenPlot,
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

describe('gardenEngine — Módulo puro de Huerto (desactivado en UI/bucle principal desde Paso 11)', () => {
  it('permite plantar, crecer con processGardenAndBuffsTick, cosechar y desbloquear parcelas', () => {
    const rng = createSeededRng(42);
    let state: SaveState = createBaseStateWithMoney(10_000);

    expect(getGardenPlots(state).filter((p) => p.unlocked)).toHaveLength(4);

    const p1 = plantCrop(state, 0, 'oran_berry');
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    state = p1.state;

    const p2 = plantCrop(state, 1, 'red_apricorn');
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    state = p2.state;
    expect(state.money).toBe(9550);

    const mid = processGardenAndBuffsTick(state, 30);
    state = mid.state;
    expect(isPlotReady(getGardenPlots(state)[0])).toBe(false);

    const done = processGardenAndBuffsTick(state, 35);
    state = done.state;
    expect(done.plotsMaturedCount).toBe(2);
    expect(isPlotReady(getGardenPlots(state)[0])).toBe(true);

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

    const unlocked = unlockGardenPlot(state, 4);
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    expect(getGardenPlots(unlocked.state).filter((p) => p.unlocked)).toHaveLength(5);
  });

  it('valida ingredientes al craftear y gestiona decaimiento de buffs en processGardenAndBuffsTick', () => {
    let state: SaveState = {
      ...createBaseStateWithMoney(500),
      inventory: {
        oran_berry: 3,
        safari_pokeblock: 1,
      },
    };

    const failBall = craftRecipe(state, 'ultra_safari_ball');
    expect(failBall.ok).toBe(false);

    const foodRes = applyHabitatFood(state, 'bicho');
    expect(foodRes.ok).toBe(true);
    if (!foodRes.ok) return;
    state = foodRes.state;
    expect(getActiveBuffs(state)).toHaveLength(1);

    const decayed = processGardenAndBuffsTick(state, FOOD_BUFF_DURATION_SECONDS * 2);
    expect(getActiveBuffs(decayed.state)).toHaveLength(0);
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

    const tonicRes = applyIncubatorTonic(state, rng);
    expect(tonicRes.ok).toBe(true);
    if (!tonicRes.ok) return;
    expect(tonicRes.hatched).toHaveLength(1);
    state = tonicRes.state;
    expect(state.eggs).toHaveLength(0);

    const candyRes = applySafariCandyOnHabitat(state, 'bicho');
    expect(candyRes.ok).toBe(true);
    if (!candyRes.ok) return;
    state = candyRes.state;
    expect(state.pokemon[0].speciesId).toBe(11);
    expect(state.pokemon[0].level).toBe(8);
  });
});
