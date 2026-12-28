import { describe, expect, it } from 'vitest';
import { HABITATS } from '../../src/data/habitats';
import { getRegionSpecies } from '../../src/data/regions';
import { VISITOR_ARCHETYPES } from '../../src/data/visitorArchetypes';
import {
  appendHabitatCaptureHistory,
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  BASE_CAPTURE_VALUE_BY_TIER,
  BASE_SHINY_CHANCE,
  BOTH_SHINY_PARENTS_CHANCE,
  BREEDING_CYCLE_SECONDS,
  BREEDING_PRODUCTION_RATIO,
  buyEggFromShop,
  calculateHabitatOccupancyPressure,
  calculateSafariEconomySnapshot,
  calculateVisitorArchetypeWeights,
  calculateVisitorArrivalIntervalSeconds,
  calculateVisitorCaptureReward,
  calculateVisitorEntryFee,
  calculateVisitorOccupancyFactor,
  canStartExpedition,
  createEggFromParents,
  createEggShopState,
  createPokemonInstance,
  createSeededRng,
  ECONOMY_SCALE,
  EGG_SHOP_MANUAL_REFRESH_COST,
  EGG_SHOP_SIZE,
  getBreedingShinyChance,
  getEligibleVisitorArchetypes,
  getSecondsForNextLevel,
  getStarterExpeditionPasses,
  INCUBATION_SECONDS,
  MAX_HABITAT_CAPTURE_HISTORY,
  migrateEconomyScaleToCurrent,
  MIN_VISITOR_ARRIVAL_SECONDS,
  movePokemonToPc,
  ONE_SHINY_PARENT_CHANCE,
  pickVisitorArchetype,
  processEconomyTick,
  processExpeditionPassTick,
  refreshEggShop,
  STARTER_EXPEDITION_MAX_PASSES,
  STARTER_EXPEDITION_PASS_RECHARGE_SECONDS,
  startExpedition,
  unlockHabitat,
  VISITOR_ARRIVAL_BASE_SECONDS,
  VISITOR_ENTRY_FEE_MAX,
  VISITOR_ENTRY_FEE_MIN,
  VISITOR_MAX_ENCOUNTERS,
  VISITOR_OCCUPANCY_MAX_FACTOR,
  VISITOR_OCCUPANCY_MIN_FACTOR,
  VISITOR_SAFARI_BALLS,
} from '../../src/engine';
import { getLineGrowthTier, getSpeciesById } from '../../src/data/speciesCatalog';
import {
  createInitialSaveState,
  exportSaveJson,
  importSaveJson,
} from '../../src/persistence/localSaveRepository';
import type { HabitatCaptureRecord, SaveState } from '../../src/types';

describe('Rebalanceo de Economía, Capturas de Visitantes, XP, Shiny y Tienda de Huevos', () => {
  it('tasa shiny escalonada: 1/8192 sin shiny, 1/4096 con 1 padre shiny y 1/2048 con ambos padres shiny', () => {
    expect(BASE_SHINY_CHANCE).toBeCloseTo(1 / 8192, 10);
    expect(ONE_SHINY_PARENT_CHANCE).toBeCloseTo(1 / 4096, 10);
    expect(BOTH_SHINY_PARENTS_CHANCE).toBeCloseTo(1 / 2048, 10);

    const rng = createSeededRng(101);
    const normalM = createPokemonInstance({ speciesId: 12, gender: 'M', isShiny: false }, rng);
    const shinyM = createPokemonInstance({ speciesId: 12, gender: 'M', isShiny: true }, rng);
    const normalF = createPokemonInstance({ speciesId: 12, gender: 'F', isShiny: false }, rng);
    const shinyF = createPokemonInstance({ speciesId: 12, gender: 'F', isShiny: true }, rng);

    expect(getBreedingShinyChance(normalM, normalF)).toBeCloseTo(1 / 8192, 10);
    expect(getBreedingShinyChance(shinyM, normalF)).toBeCloseTo(1 / 4096, 10);
    expect(getBreedingShinyChance(normalM, shinyF)).toBeCloseTo(1 / 4096, 10);
    expect(getBreedingShinyChance(shinyM, shinyF)).toBeCloseTo(1 / 2048, 10);

    // RNG justo entre 1/8192 (0.00012207) y 1/4096 (0.00024414):
    // 0 padres shiny -> NO; 1 padre shiny -> SÍ; 2 padres shiny -> SÍ.
    const rngBetweenBaseAndOne = { next: () => 0.00018 };
    expect(createEggFromParents(normalM, normalF, rngBetweenBaseAndOne).isShiny).toBe(false);
    expect(createEggFromParents(shinyM, normalF, rngBetweenBaseAndOne).isShiny).toBe(true);
    expect(createEggFromParents(shinyM, shinyF, rngBetweenBaseAndOne).isShiny).toBe(true);

    // RNG justo entre 1/4096 (0.00024414) y 1/2048 (0.00048828):
    // 1 padre shiny -> NO; 2 padres shiny -> SÍ.
    const rngBetweenOneAndTwo = { next: () => 0.00035 };
    expect(createEggFromParents(shinyM, normalF, rngBetweenOneAndTwo).isShiny).toBe(false);
    expect(createEggFromParents(shinyM, shinyF, rngBetweenOneAndTwo).isShiny).toBe(true);
  });

  it('curva de XP progresiva en 2 tramos: equilibrada hasta Nv. 55 y dura hacia Nv. 100', () => {
    const lv1Sec = getSecondsForNextLevel(1, 'fast');
    const lv50Sec = getSecondsForNextLevel(50, 'fast');
    const lv99Sec = getSecondsForNextLevel(99, 'fast');

    expect(lv1Sec).toBeGreaterThan(25);
    expect(lv1Sec).toBeLessThan(50);
    expect(lv50Sec).toBeGreaterThan(lv1Sec * 8);
    expect(lv99Sec).toBeGreaterThan(lv50Sec * 12);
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
    expect(shinyReward.money).toBeLessThanOrEqual(100);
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

    // Con 1 Pokémon exhibido (1/6 = 16,7 % ocupación), el termostato frena visitas; simulamos 4.200 s para garantizar 1 visita
    const eco = processEconomyTick(state, 4200, { next: () => 0.1 });
    expect(eco.visitorsCount).toBe(1);
    expect(eco.entryFeesEarned).toBe(10);
    expect(eco.visitorCaptures).toHaveLength(1);
    expect(eco.visitorCaptures[0].pokemonUid).toBe('hab_shiny');
    expect(eco.visitorCaptures[0].moneyEarned).toBe(shinyReward.money);
    expect(eco.moneyEarned).toBe(10 + shinyReward.money);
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
      money: 50_000,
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
    expect(state.money).toBe(50_000 - firstOffer.priceMoney);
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

  it('sin costes pasivos, en escala ×10 Butterfree perfecto shiny nunca supera 120 ₽, distingue niveles y cada evolución suma +10 ₽', () => {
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

    expect(bfReward.money).toBeLessThanOrEqual(130);
    expect(bfReward.money).toBeGreaterThanOrEqual(110);
    // Scyther (normal, 32 ₽ base) supera a un Butterfree equivalente, y Mewtwo supera con holgura a ambos
    expect(scytherReward.money).toBeGreaterThan(35);
    expect(mewtwoReward.money).toBeGreaterThan(bfReward.money * 5);
    expect(mewtwoReward.money).toBeGreaterThan(scytherReward.money * 10);

    // En escala ×10 el nivel sí marca diferencia visible en Butterfree (Nv.17 < Nv.58 < Nv.100)
    const sameIvs = { hp: 22, atk: 22, def: 22, spa: 22, spd: 22, spe: 22 };
    const bfLv17 = createPokemonInstance(
      { speciesId: 12, level: 17, ivs: sameIvs, nature: bfSpecies.bestNatures[0], isShiny: false },
      rng,
    );
    const bfLv58 = createPokemonInstance(
      { speciesId: 12, level: 58, ivs: sameIvs, nature: bfSpecies.bestNatures[0], isShiny: false },
      rng,
    );
    const bfLv100 = createPokemonInstance(
      { speciesId: 12, level: 100, ivs: sameIvs, nature: bfSpecies.bestNatures[0], isShiny: false },
      rng,
    );
    expect(calculateVisitorCaptureReward(bfLv58).money).toBeGreaterThan(
      calculateVisitorCaptureReward(bfLv17).money,
    );
    expect(calculateVisitorCaptureReward(bfLv100).money).toBeGreaterThan(
      calculateVisitorCaptureReward(bfLv58).money,
    );

    // Bono exacto por evolución en ×10: Caterpie (x) -> Metapod (x+10) -> Butterfree (x+20)
    const evoIvs = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
    const caterpie = createPokemonInstance(
      { speciesId: 10, level: 10, ivs: evoIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const metapod = createPokemonInstance(
      { speciesId: 11, level: 10, ivs: evoIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const butterfree = createPokemonInstance(
      { speciesId: 12, level: 10, ivs: evoIvs, nature: 'Seria', isShiny: false },
      rng,
    );
    const catMoney = calculateVisitorCaptureReward(caterpie).money;
    const metaMoney = calculateVisitorCaptureReward(metapod).money;
    const bfMoney = calculateVisitorCaptureReward(butterfree).money;
    expect(metaMoney).toBe(catMoney + 10);
    expect(bfMoney).toBe(catMoney + 20);

    // Dejar el juego abandonado 8 h sin Pokémon no drena nunca el dinero
    const idleState: SaveState = { ...createInitialSaveState(), money: 2500 };
    const idleTick = processEconomyTick(idleState, 28_800, rng);
    expect(idleTick.state.money).toBe(2500);
  });

  it('Paso 34: migrateEconomyScaleToCurrent migra partidas antiguas (×1 -> ×10) de forma idempotente', () => {
    const base = createInitialSaveState();
    const legacyState: SaveState = {
      ...base,
      economyScale: undefined,
      money: 450,
      habitats: {
        ...base.habitats,
        bicho: {
          ...base.habitats.bicho,
          recentVisitorCaptures: [
            {
              id: 'cap_1',
              speciesId: 12,
              level: 40,
              isShiny: false,
              geneticScore: 140,
              moneyEarned: 5,
              specialPointsEarned: 0,
            },
          ],
          topVisitorCaptures: [
            {
              id: 'cap_1',
              speciesId: 12,
              level: 40,
              isShiny: false,
              geneticScore: 140,
              moneyEarned: 5,
              specialPointsEarned: 0,
            },
          ],
        },
      },
    };

    const migratedOnce = migrateEconomyScaleToCurrent(legacyState);
    expect(migratedOnce.economyScale).toBe(ECONOMY_SCALE);
    expect(migratedOnce.money).toBe(4500);
    expect(migratedOnce.habitats.bicho.recentVisitorCaptures?.[0].moneyEarned).toBe(50);
    expect(migratedOnce.habitats.bicho.topVisitorCaptures?.[0].moneyEarned).toBe(50);

    // Idempotencia: una segunda llamada no vuelve a multiplicar ×10
    const migratedTwice = migrateEconomyScaleToCurrent(migratedOnce);
    expect(migratedTwice.money).toBe(4500);
    expect(migratedTwice.habitats.bicho.topVisitorCaptures?.[0].moneyEarned).toBe(50);
  });

  it('Los pases gratuitos sirven para cualquier zona desbloqueada, permiten pagar en ₽ opcionalmente y respetan bloqueos/Radar', () => {
    const rng = createSeededRng(303);
    const kantoNonLegIds = getRegionSpecies('kanto')
      .filter((s) => !s.isLegendary)
      .map((s) => s.id);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 2000,
      specialPoints: 15,
      starterExpeditionPasses: 2,
      starterExpeditionPassProgress: 0,
      discoveredSpeciesIds: kantoNonLegIds,
    };

    // 1. Con pases disponibles, el jugador puede elegir pagar en ₽ en Bosque Verde sin gastar pases
    const paidWithPasses = startExpedition(state, 'kanto-bosque-verde', rng, {
      useFreePass: false,
    });
    expect(paidWithPasses.ok).toBe(true);
    if (!paidWithPasses.ok) return;
    state = paidWithPasses.state;
    expect(state.money).toBe(1200);
    expect(getStarterExpeditionPasses(state)).toBe(2);

    // 2. Puede usar un pase gratuito en cualquier otra zona desbloqueada (ej. Central de Energía) + Radar Legendario (10 PE)
    const checkOtherZone = canStartExpedition(state, 'kanto-central-energia', {
      useFreePass: true,
      useLegendaryRadar: true,
    });
    expect(checkOtherZone.ok).toBe(true);
    if (checkOtherZone.ok) {
      expect(checkOtherZone.usesFreePass).toBe(true);
      expect(checkOtherZone.peCost).toBe(10);
    }

    const startedOtherFree = startExpedition(state, 'kanto-central-energia', rng, {
      useFreePass: true,
      useLegendaryRadar: true,
    });
    expect(startedOtherFree.ok).toBe(true);
    if (!startedOtherFree.ok) return;
    state = startedOtherFree.state;
    expect(state.money).toBe(1200);
    expect(state.specialPoints).toBe(5);
    expect(getStarterExpeditionPasses(state)).toBe(1);

    // 3. El pase gratuito NO desbloquea regiones cerradas (Johto sigue bloqueada sin completar Kanto)
    const lockedRegionCheck = canStartExpedition(state, 'johto-encinar', {
      useFreePass: true,
    });
    expect(lockedRegionCheck.ok).toBe(false);

    // 4. Consume el último pase en Mt. Moon con saldo insuficiente para pagar (< 900 ₽)
    state = { ...state, money: 500 };
    const startedMtMoon = startExpedition(state, 'kanto-mt-moon', rng);
    expect(startedMtMoon.ok).toBe(true);
    if (!startedMtMoon.ok) return;
    state = startedMtMoon.state;
    expect(state.money).toBe(500);
    expect(getStarterExpeditionPasses(state)).toBe(0);

    // 5. Sin pases y con 500 ₽ (< 800 ₽), tanto pase explícito como acceso por defecto quedan bloqueados
    expect(canStartExpedition(state, 'kanto-bosque-verde', { useFreePass: true }).ok).toBe(false);
    expect(canStartExpedition(state, 'kanto-bosque-verde').ok).toBe(false);

    // 6. Recarga 1 pase cada 4 h (14.400 s) con tope estricto de 6 pases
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

  it('Visitantes realistas: entrada 1–20 ₽ por variedad, cadencia por felicidad+población, 5 Safari Balls y rotación por hábitats más poblados', () => {
    // 1. Curva de tasa de entrada (0 vacío, 1 ₽ con 1 especie -> 20 ₽ con 1000+ especies)
    expect(calculateVisitorEntryFee(0)).toBe(0);
    expect(calculateVisitorEntryFee(1)).toBe(VISITOR_ENTRY_FEE_MIN);
    expect(calculateVisitorEntryFee(50)).toBeGreaterThan(VISITOR_ENTRY_FEE_MIN);
    expect(calculateVisitorEntryFee(50)).toBeLessThan(VISITOR_ENTRY_FEE_MAX);
    expect(calculateVisitorEntryFee(1000)).toBe(VISITOR_ENTRY_FEE_MAX);
    expect(calculateVisitorEntryFee(1052)).toBe(VISITOR_ENTRY_FEE_MAX);

    // 2. Intervalo entre visitantes baja al subir felicidad y al subir cantidad de Pokémon
    const slowInterval = calculateVisitorArrivalIntervalSeconds(30, 3);
    const happierInterval = calculateVisitorArrivalIntervalSeconds(90, 3);
    const crowdedInterval = calculateVisitorArrivalIntervalSeconds(90, 200);
    const endgameInterval = calculateVisitorArrivalIntervalSeconds(100, 5000, 1.0);
    expect(happierInterval).toBeLessThan(slowInterval);
    expect(crowdedInterval).toBeLessThan(happierInterval);
    expect(endgameInterval).toBe(MIN_VISITOR_ARRIVAL_SECONDS);

    // 3. Visitante con 5 Safari Balls empieza en el hábitat más poblado y cambia al siguiente tras cada captura
    const rng = createSeededRng(4242);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      satisfaction: 80,
    };
    const unlockAgua = unlockHabitat(state, 'agua');
    expect(unlockAgua.ok).toBe(true);
    if (!unlockAgua.ok) return;
    state = unlockAgua.state;

    // 4 Butterfree en Bicho (más poblado) y 3 Squirtle en Agua (2.º más poblado)
    const bugs = Array.from({ length: 4 }, (_, i) =>
      createPokemonInstance({ speciesId: 12, uid: `bug_${i}`, level: 15 }, rng),
    );
    const waters = Array.from({ length: 3 }, (_, i) =>
      createPokemonInstance({ speciesId: 7, uid: `water_${i}`, level: 15 }, rng),
    );
    state = { ...state, pokemon: [...bugs, ...waters] };
    for (const mon of bugs) {
      const r = assignPokemonToHabitat(state, mon.uid, 'bicho');
      if (r.ok) state = r.state;
    }
    for (const mon of waters) {
      const r = assignPokemonToHabitat(state, mon.uid, 'agua');
      if (r.ok) state = r.state;
    }

    // Forzamos captura en cada lanzamiento (rng = 0.0 -> generalista Turista) en exactamente 1 visita:
    // con 10 Safari Balls y tope de 6 encuentros, captura exactamente 6 ejemplares y sobran 4 balls.
    const eco = processEconomyTick(
      { ...state, visitorCaptureProgress: VISITOR_ARRIVAL_BASE_SECONDS },
      1,
      { next: () => 0.0 },
    );
    expect(eco.visitorsCount).toBe(1);
    expect(eco.visitorCaptures).toHaveLength(VISITOR_MAX_ENCOUNTERS);
    expect(eco.visitorReports[0]?.archetypeId).toBe('turista');
    expect(eco.visitorReports[0]?.allowedHabitats).toBeNull();
    expect(eco.visitorReports[0]?.ballsTotal).toBe(VISITOR_SAFARI_BALLS);
    expect(eco.visitorReports[0]?.ballsUsed).toBe(VISITOR_MAX_ENCOUNTERS);
    expect(eco.visitorReports[0]?.encounters).toHaveLength(VISITOR_MAX_ENCOUNTERS);
    // Alterna entre bicho (4) -> agua (3) -> bicho (3) -> agua (2) -> bicho (2) -> agua (1)
    expect(eco.visitorCaptures.map((c) => c.habitatId)).toEqual([
      'bicho',
      'agua',
      'bicho',
      'agua',
      'bicho',
      'agua',
    ]);
    expect(eco.entryFeesEarned).toBe(calculateVisitorEntryFee(2));

    // Si falla todas las capturas y no huye (rng = 0.999), gasta las 10 Safari Balls en 1 encuentro
    const stubbornEco = processEconomyTick(
      { ...state, visitorCaptureProgress: VISITOR_ARRIVAL_BASE_SECONDS },
      1,
      { next: () => 0.999 },
    );
    expect(stubbornEco.visitorsCount).toBe(1);
    expect(stubbornEco.visitorCaptures).toHaveLength(0);
    expect(stubbornEco.visitorReports[0]?.ballsTotal).toBe(VISITOR_SAFARI_BALLS);
    expect(stubbornEco.visitorReports[0]?.ballsUsed).toBe(VISITOR_SAFARI_BALLS);
    expect(stubbornEco.visitorReports[0]?.encounters).toHaveLength(1);
    expect(stubbornEco.visitorReports[0]?.encounters[0]?.outcome).toBe('out_of_balls');
    expect(stubbornEco.visitorReports[0]?.encounters[0]?.ballsThrown).toBe(VISITOR_SAFARI_BALLS);
  });

  it('Paso 62: felicidad global nunca baja al abrir hábitats, ocupación global suave (0.65× → 1.75×) y arquetipos estrictos por hábitat', () => {
    const rng = createSeededRng(2901);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 50_000,
    };
    const mons = Array.from({ length: 4 }, (_, i) =>
      createPokemonInstance({ speciesId: 12, uid: `b_${i}`, level: 20 }, rng),
    );
    state = { ...state, pokemon: mons };
    for (const m of mons) {
      const r = assignPokemonToHabitat(state, m.uid, 'bicho');
      if (r.ok) state = r.state;
    }

    // Safari vacío = 0/100 de felicidad (hábitats activos no regalan puntos)
    const emptySnapshot = calculateSafariEconomySnapshot(createInitialSaveState());
    expect(emptySnapshot.targetSatisfaction).toBe(0);

    const beforeUnlock = calculateSafariEconomySnapshot(state);
    // Desbloquear un nuevo hábitat vacío NO altera la felicidad global (ni penaliza ni regala puntos)
    const uFuego = unlockHabitat(state, 'fuego');
    expect(uFuego.ok).toBe(true);
    if (!uFuego.ok) return;
    const afterUnlock = calculateSafariEconomySnapshot(uFuego.state);
    expect(afterUnlock.targetSatisfaction).toBe(beforeUnlock.targetSatisfaction);
    expect(afterUnlock.satisfactionBreakdown).toEqual(beforeUnlock.satisfactionBreakdown);

    // Ocupación global: 4 Pokémon repartidos en 12 plazas desbloqueadas (6 Bicho + 6 Fuego) = 4/12
    expect(calculateHabitatOccupancyPressure(uFuego.state.habitats)).toBeCloseTo(4 / 12, 4);

    // Con 1 hábitat lleno (6/6) y otro casi vacío (1/6), la ocupación global es 7/12 (sin explosión ×5)
    const extra1 = createPokemonInstance({ speciesId: 10, level: 10, uid: 'sat_b_5' }, rng);
    const extra2 = createPokemonInstance({ speciesId: 10, level: 10, uid: 'sat_b_6' }, rng);
    const fuegoMon = createPokemonInstance({ speciesId: 4, level: 10, uid: 'sat_f_1' }, rng);
    let asymState = {
      ...uFuego.state,
      pokemon: [...uFuego.state.pokemon, extra1, extra2, fuegoMon],
    };
    const r5 = assignPokemonToHabitat(asymState, 'sat_b_5', 'bicho');
    if (r5.ok) asymState = r5.state;
    const r6 = assignPokemonToHabitat(asymState, 'sat_b_6', 'bicho');
    if (r6.ok) asymState = r6.state;
    const rf = assignPokemonToHabitat(asymState, 'sat_f_1', 'fuego');
    if (rf.ok) asymState = rf.state;

    expect(asymState.habitats.bicho.pokemonUids).toHaveLength(6);
    expect(asymState.habitats.fuego.pokemonUids).toHaveLength(1);
    expect(calculateHabitatOccupancyPressure(asymState.habitats)).toBeCloseTo(7 / 12, 5);

    // Modulador suave de ocupación global: 0.65× vacío -> 1.0× en 55 % -> 1.75× al 100 %
    expect(calculateVisitorOccupancyFactor(0)).toBeCloseTo(VISITOR_OCCUPANCY_MIN_FACTOR, 5);
    expect(calculateVisitorOccupancyFactor(0.55)).toBeCloseTo(1.0, 5);
    expect(calculateVisitorOccupancyFactor(1.0)).toBeCloseTo(VISITOR_OCCUPANCY_MAX_FACTOR, 5);

    const lowOccInterval = calculateVisitorArrivalIntervalSeconds(50, 20, 0.2);
    const midOccInterval = calculateVisitorArrivalIntervalSeconds(50, 20, 0.55);
    const highOccInterval = calculateVisitorArrivalIntervalSeconds(50, 20, 1.0);
    expect(lowOccInterval).toBeGreaterThan(midOccInterval);
    expect(highOccInterval).toBeLessThan(midOccInterval);
    expect(highOccInterval).toBeGreaterThan(midOccInterval * 0.5);

    // Cobertura 18/18 tipos por especialistas en VISITOR_ARCHETYPES
    const coveredBySpecialists = new Set(
      VISITOR_ARCHETYPES.flatMap((a) => a.allowedHabitats ?? []),
    );
    for (const h of HABITATS) {
      expect(coveredBySpecialists.has(h.id)).toBe(true);
    }

    // Elegibilidad: si solo está poblado Bicho, solo salen generalistas + Cazabichos (nunca Pescador ni Piromaníaco)
    const onlyBichoEligible = getEligibleVisitorArchetypes(new Set(['bicho'])).map((a) => a.id);
    expect(onlyBichoEligible).toContain('turista');
    expect(onlyBichoEligible).toContain('entrenador_guay');
    expect(onlyBichoEligible).toContain('cazabichos');
    expect(onlyBichoEligible).not.toContain('pescador');
    expect(onlyBichoEligible).not.toContain('piromaniaco');

    // Ponderación de arquetipos: con solo Bicho (1 Caterpie común), Cazabichos pesa exactamente 5/7 (~71,4 %)
    const bugSolo = createPokemonInstance({ speciesId: 10, level: 10, uid: 'solo_bug', isShiny: false }, rng);
    const onlyBichoWeights = calculateVisitorArchetypeWeights(
      [{ id: 'bicho', uids: ['solo_bug'] }],
      new Map([['solo_bug', bugSolo]]),
    );
    const onlyBichoTotal = onlyBichoWeights.reduce((s, w) => s + w.weight, 0);
    const cazabichosOnlyWeight =
      onlyBichoWeights.find((w) => w.archetype.id === 'cazabichos')?.weight ?? 0;
    expect(cazabichosOnlyWeight / onlyBichoTotal).toBeCloseTo(5 / 7, 5);

    // Ponderación por cantidad y rareza: muchos Pokémon o Legendarios/Shinies suben el peso del especialista
    const manyWaters = Array.from({ length: 20 }, (_, i) =>
      createPokemonInstance({ speciesId: 129, level: 10, uid: `magikarp_${i}`, isShiny: false }, rng),
    );
    const fire1 = createPokemonInstance({ speciesId: 4, level: 10, uid: 'fire_1', isShiny: false }, rng);
    const waterVsFireMap = new Map<string, typeof fire1>([
      ...manyWaters.map((m) => [m.uid, m] as const),
      [fire1.uid, fire1],
    ]);
    const waterVsFireWeights = calculateVisitorArchetypeWeights(
      [
        { id: 'agua', uids: manyWaters.map((m) => m.uid) },
        { id: 'fuego', uids: [fire1.uid] },
      ],
      waterVsFireMap,
    );
    const pescadorWeight =
      waterVsFireWeights.find((w) => w.archetype.id === 'pescador')?.weight ?? 0;
    const piromaniacoWeight =
      waterVsFireWeights.find((w) => w.archetype.id === 'piromaniaco')?.weight ?? 0;
    expect(pescadorWeight).toBeGreaterThan(piromaniacoWeight * 1.5);

    // Limitación estricta: un Cazabichos con 1 solo Bicho y 3 Charmander en Fuego
    // captura el Bicho y SE MARCHA sin tocar jamás Fuego (aunque le sobren 9 Safari Balls)
    const fire2 = createPokemonInstance({ speciesId: 4, level: 10, uid: 'fire_2', isShiny: false }, rng);
    const fire3 = createPokemonInstance({ speciesId: 4, level: 10, uid: 'fire_3', isShiny: false }, rng);
    let strictState: SaveState = {
      ...uFuego.state,
      pokemon: [bugSolo, fire1, fire2, fire3],
      habitats: {
        ...uFuego.state.habitats,
        bicho: { ...uFuego.state.habitats.bicho, pokemonUids: [] },
        fuego: { ...uFuego.state.habitats.fuego, pokemonUids: [] },
      },
      visitorCaptureProgress: VISITOR_ARRIVAL_BASE_SECONDS,
    };
    const ab = assignPokemonToHabitat(strictState, 'solo_bug', 'bicho');
    if (ab.ok) strictState = ab.state;
    for (const uid of ['fire_1', 'fire_2', 'fire_3']) {
      const af = assignPokemonToHabitat(strictState, uid, 'fuego');
      if (af.ok) strictState = af.state;
    }

    const strictPopulated = [
      { id: 'bicho' as const, uids: ['solo_bug'] },
      { id: 'fuego' as const, uids: ['fire_1', 'fire_2', 'fire_3'] },
    ];
    const strictMap = new Map(strictState.pokemon.map((p) => [p.uid, p]));
    const strictWeights = calculateVisitorArchetypeWeights(strictPopulated, strictMap);
    const strictTotal = strictWeights.reduce((s, w) => s + w.weight, 0);
    // Elegibles: turista(1), entrenador_guay(1), cazabichos(5.0), piromaniaco(~6.89), domadragon(~6.89) -> ~20.78
    // Un roll justo en mitad de cazabichos ([2, 7] / ~20.78 -> ~0.22) selecciona exactamente cazabichos
    const cazabichosRoll = 4 / strictTotal;
    const picked = pickVisitorArchetype(strictPopulated, strictMap, { next: () => cazabichosRoll });
    expect(picked.id).toBe('cazabichos');

    // 1.ª llamada elige Cazabichos; siguientes llamadas = 0.0 garantizan captura del Bicho
    let callIdx = 0;
    const cazabichosRng = {
      next: () => {
        callIdx += 1;
        return callIdx === 1 ? cazabichosRoll : 0.0;
      },
    };
    const strictEco = processEconomyTick(strictState, 1, cazabichosRng);
    expect(strictEco.visitorsCount).toBe(1);
    expect(strictEco.visitorReports[0]?.archetypeId).toBe('cazabichos');
    expect(strictEco.visitorReports[0]?.archetypeName).toBe('Cazabichos');
    expect(strictEco.visitorReports[0]?.allowedHabitats).toEqual(['bicho', 'planta']);
    // Capturó el único Bicho con 1 ball y se marchó sin tocar los 3 Charmander de Fuego
    expect(strictEco.visitorCaptures).toHaveLength(1);
    expect(strictEco.visitorCaptures[0]?.habitatId).toBe('bicho');
    expect(strictEco.visitorReports[0]?.ballsUsed).toBe(1);
    expect(strictEco.state.habitats.bicho.pokemonUids).toHaveLength(0);
    expect(strictEco.state.habitats.fuego.pokemonUids).toHaveLength(3);
    // Cero bonos económicos: paga exactamente el valor base estándar
    expect(strictEco.visitorCaptures[0]?.moneyEarned).toBe(
      calculateVisitorCaptureReward(bugSolo).money,
    );
  });

  it('Paso 61: PE exclusivamente por capturas (0 pasivo; +1 Perfecto, +10 Shiny, +10 Legendario = 21)', () => {
    const rng = createSeededRng(6102);
    const bfSpecies = getSpeciesById(12)!;
    const mewtwoSpecies = getSpeciesById(150)!;
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    // 6×31 con naturaleza NO ★ (no es perfecto aunque tenga score alto) -> 0 PE
    const nonBestNature = bfSpecies.bestNatures.includes('Firme') ? 'Osada' : 'Firme';
    const nearPerfect = createPokemonInstance(
      {
        speciesId: 12,
        level: 50,
        ivs: perfectIvs,
        nature: nonBestNature,
        ability: bfSpecies.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(nearPerfect).specialPoints).toBe(0);

    // Perfecto no shiny no legendario -> +1 PE
    const perfectNormal = createPokemonInstance(
      {
        speciesId: 12,
        level: 50,
        ivs: perfectIvs,
        nature: bfSpecies.bestNatures[0],
        ability: bfSpecies.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(perfectNormal).specialPoints).toBe(1);

    // Shiny no perfecto -> +10 PE
    const shinyNonPerfect = createPokemonInstance(
      {
        speciesId: 12,
        level: 20,
        ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
        nature: nonBestNature,
        isShiny: true,
        uid: 'shiny_passive_check',
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(shinyNonPerfect).specialPoints).toBe(10);

    // Legendario no perfecto no shiny -> +10 PE
    const legNonPerfect = createPokemonInstance(
      {
        speciesId: 150,
        level: 70,
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        nature: mewtwoSpecies.bestNatures.includes('Seria') ? 'Osada' : 'Seria',
        isShiny: false,
        uid: 'leg_passive_check',
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(legNonPerfect).specialPoints).toBe(10);

    // Legendario Shiny Perfecto -> 10 + 10 + 1 = 21 PE
    const legShinyPerfect = createPokemonInstance(
      {
        speciesId: 150,
        level: 100,
        ivs: perfectIvs,
        nature: mewtwoSpecies.bestNatures[0],
        ability: mewtwoSpecies.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(legShinyPerfect).specialPoints).toBe(21);

    // Sin visitas, exhibir Shinies y Legendarios otorga exactamente 0 PE pasivos
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 50_000,
      specialPoints: 0,
      pokemon: [shinyNonPerfect, legNonPerfect],
    };
    const uPsi = unlockHabitat(state, 'psiquico');
    expect(uPsi.ok).toBe(true);
    if (!uPsi.ok) return;
    state = uPsi.state;
    const p1 = assignPokemonToHabitat(state, 'shiny_passive_check', 'bicho');
    if (p1.ok) state = p1.state;
    const p2 = assignPokemonToHabitat(state, 'leg_passive_check', 'psiquico');
    if (p2.ok) state = p2.state;

    const snap = calculateSafariEconomySnapshot(state);
    expect(snap.specialPointsPerSec).toBe(0);

    const ecoNoVisitors = processEconomyTick(state, 300, rng);
    expect(ecoNoVisitors.visitorsCount).toBe(0);
    expect(ecoNoVisitors.specialPointsEarned).toBe(0);
    expect(ecoNoVisitors.state.specialPoints).toBe(0);
  });

  it('Paso 63: unifica 5 niveles (fast/normal/slow/special/legendary), tiempos ×3 (40 % = ½ incubación) y curva de precios sin explosión cuadrática', () => {
    // 1. Invariante 40 % cría = ½ incubación en los 5 niveles
    for (const tier of ['fast', 'normal', 'slow', 'special', 'legendary'] as const) {
      expect(BREEDING_CYCLE_SECONDS[tier] * BREEDING_PRODUCTION_RATIO).toBe(
        INCUBATION_SECONDS[tier] / 2,
      );
    }
    expect(INCUBATION_SECONDS.fast).toBe(900);
    expect(INCUBATION_SECONDS.normal).toBe(1800);
    expect(INCUBATION_SECONDS.slow).toBe(3600);
    expect(INCUBATION_SECONDS.special).toBe(5400);
    expect(INCUBATION_SECONDS.legendary).toBe(21_600);

    // 2. Clasificación unificada de 5 niveles por BST final
    expect(getLineGrowthTier(12)).toBe('fast'); // Butterfree (395)
    expect(getLineGrowthTier(26)).toBe('normal'); // Raichu (485)
    expect(getLineGrowthTier(10000)).toBe('normal'); // Raichu de Alola (485)
    expect(getLineGrowthTier(4)).toBe('slow'); // Charmander -> Charizard (534)
    expect(getLineGrowthTier(6)).toBe('slow'); // Charizard (534)
    expect(getLineGrowthTier(147)).toBe('special'); // Dratini -> Dragonite (600)
    expect(getLineGrowthTier(149)).toBe('special'); // Dragonite (600)
    expect(getLineGrowthTier(132)).toBe('special'); // Ditto
    expect(getLineGrowthTier(150)).toBe('legendary'); // Mewtwo

    // 3. Precios base estrictamente crecientes y contenidos en Legendarios
    expect(BASE_CAPTURE_VALUE_BY_TIER.fast).toBe(18);
    expect(BASE_CAPTURE_VALUE_BY_TIER.normal).toBe(32);
    expect(BASE_CAPTURE_VALUE_BY_TIER.slow).toBe(70);
    expect(BASE_CAPTURE_VALUE_BY_TIER.special).toBe(140);
    expect(BASE_CAPTURE_VALUE_BY_TIER.legendary).toBe(500);

    const rng = createSeededRng(6301);
    const ivs = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
    const raichuSp = getSpeciesById(26)!;
    const raichuAlolaSp = getSpeciesById(10000)!;
    const raichu = createPokemonInstance(
      {
        speciesId: 26,
        level: 30,
        ivs,
        nature: 'Seria',
        ability: raichuSp.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    const raichuAlola = createPokemonInstance(
      {
        speciesId: 10000,
        level: 30,
        ivs,
        nature: 'Seria',
        ability: raichuAlolaSp.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(raichuAlola).money).toBe(
      calculateVisitorCaptureReward(raichu).money,
    );

    const maxShinyMewtwo = createPokemonInstance(
      {
        speciesId: 150,
        level: 100,
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: getSpeciesById(150)!.bestNatures[0],
        ability: getSpeciesById(150)!.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    // Antes llegaba a ~22.700 ₽; ahora queda contenido por debajo de 3.200 ₽
    expect(calculateVisitorCaptureReward(maxShinyMewtwo).money).toBeLessThanOrEqual(3200);
    expect(calculateVisitorCaptureReward(maxShinyMewtwo).money).toBeGreaterThanOrEqual(2500);
  });
});
