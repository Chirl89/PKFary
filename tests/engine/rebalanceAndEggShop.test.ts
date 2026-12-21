import { describe, expect, it } from 'vitest';
import {
  appendHabitatCaptureHistory,
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  BASE_SHINY_CHANCE,
  BOTH_SHINY_PARENTS_CHANCE,
  buyEggFromShop,
  calculateVisitorCaptureReward,
  canStartExpedition,
  createEggFromParents,
  createEggShopState,
  createPokemonInstance,
  createSeededRng,
  EGG_SHOP_MANUAL_REFRESH_COST,
  EGG_SHOP_SIZE,
  getSecondsForNextLevel,
  getStarterExpeditionPasses,
  MAX_HABITAT_CAPTURE_HISTORY,
  movePokemonToPc,
  processEconomyTick,
  processExpeditionPassTick,
  refreshEggShop,
  STARTER_EXPEDITION_MAX_PASSES,
  STARTER_EXPEDITION_PASS_RECHARGE_SECONDS,
  startExpedition,
} from '../../src/engine';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  createInitialSaveState,
  exportSaveJson,
  importSaveJson,
} from '../../src/persistence/localSaveRepository';
import type { HabitatCaptureRecord, SaveState } from '../../src/types';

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
    expect(shinyReward.money).toBeGreaterThan(normalReward.money);
    expect(shinyReward.money).toBeLessThanOrEqual(10);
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
    // El historial del hábitat Bicho registra la captura en recientes y en top caras, sin afectar a otros hábitats
    expect(eco.state.habitats.bicho.recentVisitorCaptures).toHaveLength(1);
    expect(eco.state.habitats.bicho.recentVisitorCaptures?.[0].id).toBe('hab_shiny');
    expect(eco.state.habitats.bicho.topVisitorCaptures).toHaveLength(1);
    expect(eco.state.habitats.bicho.topVisitorCaptures?.[0].moneyEarned).toBe(shinyReward.money);
    expect(eco.state.habitats.fuego.recentVisitorCaptures).toBeUndefined();
  });

  it('historial por hábitat guarda 10 últimas y Top 10 más caras con desempate y persistencia en SaveState', () => {
    const baseState = createInitialSaveState();
    let habitat = baseState.habitats.bicho;

    // 1) Registramos primero una captura cara histórica (50 ₽) y luego 12 baratas (2..13 ₽)
    const expensiveRecord: HabitatCaptureRecord = {
      id: 'cap_expensive',
      speciesId: 123,
      level: 45,
      isShiny: true,
      geneticScore: 180,
      moneyEarned: 50,
      specialPointsEarned: 5,
    };
    habitat = { ...habitat, ...appendHabitatCaptureHistory(habitat, expensiveRecord) };

    for (let i = 1; i <= 12; i++) {
      const cheapRecord: HabitatCaptureRecord = {
        id: `cap_cheap_${i}`,
        speciesId: 10,
        level: i,
        isShiny: false,
        geneticScore: 60 + i,
        moneyEarned: 2 + (i % 5),
        specialPointsEarned: 0,
      };
      habitat = { ...habitat, ...appendHabitatCaptureHistory(habitat, cheapRecord) };
    }

    // Recientes: exactamente 10, la más nueva primero (cap_cheap_12 .. cap_cheap_3)
    expect(habitat.recentVisitorCaptures).toHaveLength(MAX_HABITAT_CAPTURE_HISTORY);
    expect(habitat.recentVisitorCaptures?.[0].id).toBe('cap_cheap_12');
    expect(habitat.recentVisitorCaptures?.[9].id).toBe('cap_cheap_3');
    expect(habitat.recentVisitorCaptures?.some((r) => r.id === 'cap_expensive')).toBe(false);

    // Top 10 más caras: conserva la captura cara histórica en #1 pese a las 12 baratas posteriores
    expect(habitat.topVisitorCaptures).toHaveLength(MAX_HABITAT_CAPTURE_HISTORY);
    expect(habitat.topVisitorCaptures?.[0].id).toBe('cap_expensive');
    expect(habitat.topVisitorCaptures?.[0].moneyEarned).toBe(50);

    // Desempate por PE y nivel al empatar en ₽
    const tieBetterPe: HabitatCaptureRecord = {
      id: 'cap_tie_pe',
      speciesId: 123,
      level: 30,
      isShiny: true,
      geneticScore: 150,
      moneyEarned: 50,
      specialPointsEarned: 10,
    };
    habitat = { ...habitat, ...appendHabitatCaptureHistory(habitat, tieBetterPe) };
    expect(habitat.topVisitorCaptures?.[0].id).toBe('cap_tie_pe');
    expect(habitat.topVisitorCaptures?.[1].id).toBe('cap_expensive');

    // Aislamiento por hábitat y persistencia intacta en export/import JSON (saveVersion 1)
    const stateToExport: SaveState = {
      ...baseState,
      habitats: {
        ...baseState.habitats,
        bicho: habitat,
      },
    };
    const imported = importSaveJson(exportSaveJson(stateToExport));
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.state.habitats.bicho.recentVisitorCaptures).toHaveLength(10);
    expect(imported.state.habitats.bicho.topVisitorCaptures?.[0].id).toBe('cap_tie_pe');
    expect(imported.state.habitats.agua.topVisitorCaptures).toBeUndefined();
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

  it('sin costes pasivos, Butterfree perfecto shiny nunca supera 12 ₽ (10 + 2 por evolución) y cada evolución suma +1 ₽', () => {
    const rng = createSeededRng(909);
    const bfSpecies = getSpeciesById(12)!;
    const perfectShinyButterfree = createPokemonInstance(
      {
        speciesId: 12,
        level: 100,
        isShiny: true,
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: bfSpecies.bestNatures[0],
        ability: bfSpecies.bestAbilities[0],
      },
      rng,
    );
    const scyther = createPokemonInstance(
      {
        speciesId: 123,
        level: 20,
        isShiny: false,
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      },
      rng,
    );
    const mewtwo = createPokemonInstance(
      {
        speciesId: 150,
        level: 50,
        isShiny: false,
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      },
      rng,
    );

    const bfReward = calculateVisitorCaptureReward(perfectShinyButterfree);
    const scytherReward = calculateVisitorCaptureReward(scyther);
    const mewtwoReward = calculateVisitorCaptureReward(mewtwo);

    expect(bfReward.money).toBeLessThanOrEqual(12);
    expect(bfReward.money).toBeGreaterThanOrEqual(10);
    expect(scytherReward.money).toBeGreaterThan(bfReward.money);
    expect(mewtwoReward.money).toBeGreaterThan(scytherReward.money * 10);

    // Bono exacto por evolución: Caterpie (x) -> Metapod (x+1) -> Butterfree (x+2)
    const sameIvs = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
    const caterpie = createPokemonInstance(
      { speciesId: 10, level: 10, ivs: sameIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const metapod = createPokemonInstance(
      { speciesId: 11, level: 10, ivs: sameIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const butterfree = createPokemonInstance(
      { speciesId: 12, level: 10, ivs: sameIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const catMoney = calculateVisitorCaptureReward(caterpie).money;
    const metaMoney = calculateVisitorCaptureReward(metapod).money;
    const bfMoney = calculateVisitorCaptureReward(butterfree).money;
    expect(metaMoney).toBe(catMoney + 1);
    expect(bfMoney).toBe(catMoney + 2);

    // Dejar el juego abandonado 8 h sin Pokémon no drena nunca el dinero
    const idleState: SaveState = { ...createInitialSaveState(), money: 250 };
    const idleTick = processEconomyTick(idleState, 28_800, rng);
    expect(idleTick.state.money).toBe(250);
  });

  it('Kanto · Bosque Verde cuesta 80 ₽ con 1 pase gratuito cada 4 h acumulable hasta 6 máx.', () => {
    const rng = createSeededRng(303);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 50,
      starterExpeditionPasses: 1,
      starterExpeditionPassProgress: 0,
    };

    // Con 1 pase gratuito y solo 50 ₽ (< 80 ₽), entra usando el pase sin gastar dinero
    const checkWithPass = canStartExpedition(state, 'kanto-bosque-verde');
    expect(checkWithPass.ok).toBe(true);
    if (checkWithPass.ok) expect(checkWithPass.usesFreePass).toBe(true);

    const startedFree = startExpedition(state, 'kanto-bosque-verde', rng);
    expect(startedFree.ok).toBe(true);
    if (!startedFree.ok) return;
    state = startedFree.state;
    expect(state.money).toBe(50);
    expect(getStarterExpeditionPasses(state)).toBe(0);

    // Sin pases y con 50 ₽ (< 80 ₽) queda bloqueado
    expect(canStartExpedition(state, 'kanto-bosque-verde').ok).toBe(false);

    // Con 100 ₽ y sin pases, paga 80 ₽
    state = { ...state, money: 100 };
    const startedPaid = startExpedition(state, 'kanto-bosque-verde', rng);
    expect(startedPaid.ok).toBe(true);
    if (!startedPaid.ok) return;
    state = startedPaid.state;
    expect(state.money).toBe(20);

    // Recarga 1 pase cada 4 h (14.400 s) con tope estricto de 6 pases
    state = processExpeditionPassTick(
      state,
      STARTER_EXPEDITION_PASS_RECHARGE_SECONDS * 2,
    );
    expect(getStarterExpeditionPasses(state)).toBe(2);

    state = processExpeditionPassTick(
      state,
      STARTER_EXPEDITION_PASS_RECHARGE_SECONDS * 20,
    );
    expect(getStarterExpeditionPasses(state)).toBe(STARTER_EXPEDITION_MAX_PASSES);
  });
});
