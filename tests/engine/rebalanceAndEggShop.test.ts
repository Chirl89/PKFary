import { describe, expect, it } from 'vitest';
import {
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  BASE_SHINY_CHANCE,
  BOTH_SHINY_PARENTS_CHANCE,
  buyEggFromShop,
  calculateVisitorCaptureReward,
  createEggFromParents,
  createEggShopState,
  createPokemonInstance,
  createSeededRng,
  EGG_SHOP_MANUAL_REFRESH_COST,
  EGG_SHOP_SIZE,
  getSecondsForNextLevel,
  movePokemonToPc,
  processEconomyTick,
  refreshEggShop,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('Rebalanceo de Economía, Capturas de Visitantes, XP, Shiny y Tienda de Huevos', () => {
  it('tasa shiny clásica 1/8192 base y 1/4096 únicamente cuando ambos padres son shiny', () => {
    expect(BASE_SHINY_CHANCE).toBeCloseTo(1 / 8192, 10);
    expect(BOTH_SHINY_PARENTS_CHANCE).toBeCloseTo(1 / 4096, 10);

    const rng = createSeededRng(101);
    const shinyM = createPokemonInstance({ speciesId: 12, gender: 'M', isShiny: true }, rng);
    const normalF = createPokemonInstance({ speciesId: 12, gender: 'F', isShiny: false }, rng);
    const shinyF = createPokemonInstance({ speciesId: 12, gender: 'F', isShiny: true }, rng);

    // RNG fijo justo entre 1/8192 (0.00012207) y 1/4096 (0.00024414):
    // Con 1 solo padre shiny -> NO sale shiny; con ambos padres shiny -> SÍ sale shiny.
    const fixedMidRng = { next: () => 0.00018 };
    const oneShinyEgg = createEggFromParents(shinyM, normalF, fixedMidRng);
    const twoShinyEgg = createEggFromParents(shinyM, shinyF, fixedMidRng);

    expect(oneShinyEgg.isShiny).toBe(false);
    expect(twoShinyEgg.isShiny).toBe(true);
  });

  it('curva de XP progresiva: niveles altos cuestan mucho más tiempo que niveles iniciales', () => {
    const lv1Sec = getSecondsForNextLevel(1, 'fast');
    const lv50Sec = getSecondsForNextLevel(50, 'fast');
    const lv99Sec = getSecondsForNextLevel(99, 'fast');

    expect(lv1Sec).toBeGreaterThan(40);
    expect(lv50Sec).toBeGreaterThan(lv1Sec * 15);
    expect(lv99Sec).toBeGreaterThan(lv50Sec * 2);
  });

  it('visitantes capturan Pokémon sueltos en hábitat pagando más por shiny/calidad y protegen PC y Cría', () => {
    const rng = createSeededRng(505);
    const habitatShiny = createPokemonInstance(
      {
        speciesId: 12,
        level: 20,
        isShiny: true,
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        uid: 'hab_shiny',
      },
      rng,
    );
    const habitatNormal = createPokemonInstance(
      {
        speciesId: 12,
        level: 20,
        isShiny: false,
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        uid: 'hab_normal',
      },
      rng,
    );
    const pcProtected = createPokemonInstance({ speciesId: 12, uid: 'pc_mon' }, rng);
    const breederProtected = createPokemonInstance({ speciesId: 12, uid: 'breed_mon' }, rng);

    const shinyReward = calculateVisitorCaptureReward(habitatShiny);
    const normalReward = calculateVisitorCaptureReward(habitatNormal);
    expect(shinyReward.money).toBeGreaterThan(normalReward.money * 5);
    expect(shinyReward.specialPoints).toBeGreaterThan(normalReward.specialPoints);

    let state: SaveState = {
      ...createInitialSaveState(),
      satisfaction: 85,
      pokemon: [habitatShiny, pcProtected, breederProtected],
    };
    const r1 = assignPokemonToHabitat(state, 'hab_shiny', 'bicho');
    if (r1.ok) state = r1.state;
    const r2 = movePokemonToPc(state, 'pc_mon');
    if (r2.ok) state = r2.state;
    const r3 = assignPokemonToBreeding(state, 'breed_mon');
    if (r3.ok) state = r3.state;

    const eco = processEconomyTick(state, 360, rng);
    expect(eco.visitorCaptures).toHaveLength(1);
    expect(eco.visitorCaptures[0].pokemonUid).toBe('hab_shiny');
    expect(eco.visitorCaptures[0].moneyEarned).toBe(shinyReward.money);
    // El shiny suelto en el hábitat fue capturado, mientras PC y Cría permanecen intactos
    expect(eco.state.habitats.bicho.pokemonUids).toHaveLength(0);
    expect(eco.state.pokemon.some((p) => p.uid === 'pc_mon')).toBe(true);
    expect(eco.state.pokemon.some((p) => p.uid === 'breed_mon')).toBe(true);
  });

  it('Tienda de Huevos estilo PokéFarm Q genera ofertas, permite comprar y renovar', () => {
    const rng = createSeededRng(808);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      discoveredSpeciesIds: [10],
    };
    state = {
      ...state,
      eggShop: createEggShopState(state, rng),
    };

    expect(state.eggShop?.offers).toHaveLength(EGG_SHOP_SIZE);
    const firstOffer = state.eggShop!.offers[0];

    const buyRes = buyEggFromShop(state, firstOffer.id, rng);
    expect(buyRes.ok).toBe(true);
    if (!buyRes.ok) return;
    state = buyRes.state;

    expect(state.eggs).toHaveLength(1);
    expect(state.eggs[0].source).toBe('shop');
    expect(state.eggs[0].speciesId).toBe(firstOffer.speciesId);
    expect(state.money).toBe(5000 - firstOffer.priceMoney);
    expect(state.eggShop!.offers[0].purchased).toBe(true);

    // No se puede volver a comprar el mismo huevo
    expect(buyEggFromShop(state, firstOffer.id, rng).ok).toBe(false);

    // Renovar tienda cuesta EGG_SHOP_MANUAL_REFRESH_COST y regenera ofertas sin comprar
    const moneyBeforeRefresh = state.money;
    const refRes = refreshEggShop(state, rng);
    expect(refRes.ok).toBe(true);
    if (!refRes.ok) return;
    expect(refRes.state.money).toBe(moneyBeforeRefresh - EGG_SHOP_MANUAL_REFRESH_COST);
    expect(refRes.state.eggShop?.offers.every((o) => !o.purchased)).toBe(true);
  });
});
