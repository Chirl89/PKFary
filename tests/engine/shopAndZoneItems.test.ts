import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_SHOP_ITEMS,
  BREEDING_ITEM_MAP,
  BREEDING_SHOP_ITEMS,
  EVOLUTION_CONSUMABLE_ITEMS,
} from '../../src/data/items';
import { areSpeciesCrossBreedable, SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  applyFreeEvolutionItemToPokemon,
  assignPokemonToBreedingZone,
  assignPokemonToLevelTraining,
  buyHabitatBreedingZone,
  buyShopItem,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  getAvailableItemCount,
  getBreederEquippedSpecialItemId,
  getEquippedItemCount,
  getFreeItemEvolutionTargets,
  getHabitatBreedingZones,
  getItemEquippedLocations,
  getOwnedItemCount,
  getSpeciesEvolutionGuide,
  getUnlockedItems,
  getZoneEquippedSpecialItemIds,
  INCUBATION_SECONDS,
  isItemUnlocked,
  processBreedingTick,
  processLevelingAndEvolutionTick,
  setBreederEquippedSpecialItem,
  setBreedingZoneEquippedItem,
  setTrainingLuckyEgg,
  movePokemonToPc,
  OVAL_CHARM_INCUBATION_FACTOR,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
  unlockHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function createRichState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    money: 500_000,
    specialPoints: 500,
    discoveredSpeciesIds: SPECIES_LIST.map((s) => s.id),
    leagueProgress: undefined,
    habitats: {
      ...base.habitats,
      agua: {
        ...base.habitats.agua,
        unlocked: true,
      },
    },
  };
}

describe('Tienda de Objetos Permanentes, Slot por Zona de Cría y SafariDex Evolutivo (Paso 47)', () => {
  it('valida precios (evolutivos solo ₽, especiales ₽ + PE), saldo insuficiente e idempotencia', () => {
    const evolutionItems = EVOLUTION_CONSUMABLE_ITEMS;
    const specialItems = BREEDING_SHOP_ITEMS.filter((i) => i.category === 'special');
    expect(evolutionItems.length).toBeGreaterThanOrEqual(7);
    expect(specialItems.length).toBeGreaterThanOrEqual(5);
    for (const item of evolutionItems) {
      expect(item.priceMoney).toBeGreaterThan(0);
      expect(item.priceSpecialPoints).toBe(0);
    }
    for (const item of specialItems) {
      expect(item.priceMoney).toBeGreaterThan(0);
      expect(item.priceSpecialPoints).toBeGreaterThan(0);
    }

    // Saldo insuficiente en ₽
    const poorMoneyState: SaveState = {
      ...createInitialSaveState(),
      money: 100,
      specialPoints: 100,
    };
    expect(buyShopItem(poorMoneyState, 'roca_del_rey').ok).toBe(false);

    // Saldo insuficiente en PE para objeto especial
    const poorPeState: SaveState = {
      ...createInitialSaveState(),
      money: 100_000,
      specialPoints: 5,
    };
    expect(buyShopItem(poorPeState, 'huevo_suerte').ok).toBe(false);

    // Compra válida y compra de una 2.ª unidad a precio fijo
    let state = createRichState();
    const res1 = buyShopItem(state, 'huevo_suerte');
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;
    state = res1.state;
    expect(isItemUnlocked(state, 'huevo_suerte')).toBe(true);
    expect(getOwnedItemCount(state, 'huevo_suerte')).toBe(1);
    expect(getAvailableItemCount(state, 'huevo_suerte')).toBe(1);
    expect(getUnlockedItems(state)).toEqual(['huevo_suerte']);
    expect(state.money).toBe(500_000 - BREEDING_ITEM_MAP.huevo_suerte.priceMoney);
    expect(state.specialPoints).toBe(500 - BREEDING_ITEM_MAP.huevo_suerte.priceSpecialPoints);

    // Comprar una 2.ª unidad incrementa el stock a 2 a precio fijo
    const res2 = buyShopItem(state, 'huevo_suerte');
    expect(res2.ok).toBe(true);
    if (!res2.ok) return;
    expect(getOwnedItemCount(res2.state, 'huevo_suerte')).toBe(2);
    expect(getAvailableItemCount(res2.state, 'huevo_suerte')).toBe(2);
    expect(res2.state.money).toBe(500_000 - BREEDING_ITEM_MAP.huevo_suerte.priceMoney * 2);
  });

  it('limita cada unidad especial a 1 progenitor a la vez y devuelve la unidad al inventario al vaciar la zona', () => {
    const rng = createSeededRng(42);
    let state = createRichState();
    const buyZone = buyHabitatBreedingZone(state, 'agua');
    expect(buyZone.ok).toBe(true);
    if (!buyZone.ok) return;
    state = buyZone.state;

    const [zone1, zone2] = getHabitatBreedingZones(state.habitats.agua);
    const sq1 = createPokemonInstance({ speciesId: 7, level: 5, gender: 'M', location: 'pc' }, rng);
    const sq2 = createPokemonInstance({ speciesId: 7, level: 5, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, sq1, sq2] };
    state = (assignPokemonToBreedingZone(state, 'agua', zone1.id, sq1.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'agua', zone2.id, sq2.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // No se puede equipar sin haberlo comprado antes
    expect(setBreederEquippedSpecialItem(state, 'agua', zone1.id, sq1.uid, 'lazo_destino').ok).toBe(false);

    // Compramos 1 sola unidad de Lazo Destino
    const b1 = buyShopItem(state, 'lazo_destino');
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;
    state = b1.state;
    expect(getOwnedItemCount(state, 'lazo_destino')).toBe(1);
    expect(getAvailableItemCount(state, 'lazo_destino')).toBe(1);

    // Equipamos Lazo Destino en sq1 (zone1); zone2 sigue vacío y quedan 0 libres
    const eq1 = setBreederEquippedSpecialItem(state, 'agua', zone1.id, sq1.uid, 'lazo_destino');
    expect(eq1.ok).toBe(true);
    if (!eq1.ok) return;
    state = eq1.state;

    expect(getEquippedItemCount(state, 'lazo_destino')).toBe(1);
    expect(getAvailableItemCount(state, 'lazo_destino')).toBe(0);
    expect(getBreederEquippedSpecialItemId(getHabitatBreedingZones(state.habitats.agua)[0], sq1.uid)).toBe('lazo_destino');

    // Con solo 1 unidad comprada, intentar equiparla también en sq2 debe fallar
    expect(setBreederEquippedSpecialItem(state, 'agua', zone2.id, sq2.uid, 'lazo_destino').ok).toBe(false);

    // Al comprar una 2.ª unidad, ya sí se puede equipar en sq2
    const b2 = buyShopItem(state, 'lazo_destino');
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;
    const eq2 = setBreederEquippedSpecialItem(state, 'agua', zone2.id, sq2.uid, 'lazo_destino');
    expect(eq2.ok).toBe(true);
    if (!eq2.ok) return;
    state = eq2.state;
    expect(getEquippedItemCount(state, 'lazo_destino')).toBe(2);
    expect(getAvailableItemCount(state, 'lazo_destino')).toBe(0);

    // Al retirar el último Pokémon de zone1 al PC, se libera su unidad (1 libre, 1 en uso en zone2)
    const movedBack = movePokemonToPc(state, sq1.uid);
    expect(movedBack.ok).toBe(true);
    if (!movedBack.ok) return;
    state = movedBack.state;

    const afterEmpty = getHabitatBreedingZones(state.habitats.agua);
    expect(afterEmpty[0].groupId).toBeNull();
    expect(getZoneEquippedSpecialItemIds(afterEmpty[0])).toEqual([]);
    expect(getOwnedItemCount(state, 'lazo_destino')).toBe(2);
    expect(getEquippedItemCount(state, 'lazo_destino')).toBe(1);
    expect(getAvailableItemCount(state, 'lazo_destino')).toBe(1);
  });

  it('aplica 2× XP con Huevo Suerte en Entrenamiento de Nivel (Paso 97)', () => {
    const rng = createSeededRng(101);
    let state = createRichState();
    const bl = buyShopItem(state, 'huevo_suerte');
    expect(bl.ok).toBe(true);
    if (!bl.ok) return;
    state = bl.state;

    const monLucky = createPokemonInstance({ speciesId: 7, level: 5, gender: 'M', location: 'pc' }, rng);
    const monPlain = createPokemonInstance({ speciesId: 7, level: 5, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, monLucky, monPlain] };

    state = (assignPokemonToLevelTraining(state, monLucky.uid) as { ok: true; state: SaveState }).state;
    state = (assignPokemonToLevelTraining(state, monPlain.uid) as { ok: true; state: SaveState }).state;

    const eqLucky = setTrainingLuckyEgg(state, monLucky.uid, true);
    expect(eqLucky.ok).toBe(true);
    if (!eqLucky.ok) return;
    state = eqLucky.state;

    const afterXp = processLevelingAndEvolutionTick(state, 120, rng, 12);
    const mLucky = afterXp.state.pokemon.find((p) => p.uid === monLucky.uid)!;
    const mPlain = afterXp.state.pokemon.find((p) => p.uid === monPlain.uid)!;
    const totalLucky = mLucky.level + (mLucky.xpProgress ?? 0);
    const totalPlain = mPlain.level + (mPlain.xpProgress ?? 0);
    expect(totalLucky).toBeGreaterThan(totalPlain);
  });

  it('aplica efectos de Piedra Eterna, Lazo Destino, Amuleto Oval y Campana Alivio en cría', () => {
    const rng = createSeededRng(777);
    const parentA = createPokemonInstance(
      {
        speciesId: 9,
        level: 50,
        gender: 'M',
        nature: 'Modesta',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    const parentB = createPokemonInstance(
      {
        speciesId: 9,
        level: 50,
        gender: 'F',
        nature: 'Miedosa',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );

    // Piedra Eterna: 100 % de las muestras heredan naturaleza de A o B (0 % aleatoria)
    for (let i = 0; i < 60; i += 1) {
      const egg = createEggFromParents(parentA, parentB, rng, 'piedra_eterna');
      expect(['Modesta', 'Miedosa']).toContain(egg.nature);
    }

    // Amuleto Oval: -25 % en totalTicks de incubación
    const normalEgg = createEggFromParents(parentA, parentB, rng, null);
    const ovalEgg = createEggFromParents(parentA, parentB, rng, 'amuleto_oval');
    expect(normalEgg.totalTicks).toBe(INCUBATION_SECONDS.slow);
    expect(ovalEgg.totalTicks).toBe(
      Math.round(INCUBATION_SECONDS.slow * OVAL_CHARM_INCUBATION_FACTOR),
    );

    // Lazo Destino: al menos 5 IVs a 31 garantizados cuando ambos padres son 6×31
    for (let i = 0; i < 50; i += 1) {
      const egg = createEggFromParents(parentA, parentB, rng, 'lazo_destino');
      const count31 = Object.values(egg.ivs).filter((v) => v === 31).length;
      expect(count31).toBeGreaterThanOrEqual(5);
    }

    // Campana Alivio: acelera ×1,5 el progreso de cría/afinidad en la zona equipada
    let state = createRichState();
    const buyBell = buyShopItem(state, 'campana_alivio');
    expect(buyBell.ok).toBe(true);
    if (!buyBell.ok) return;
    state = buyBell.state;
    state = { ...state, pokemon: [...state.pokemon, parentA, parentB] };
    const [zone] = getHabitatBreedingZones(state.habitats.agua);
    const a1 = assignPokemonToBreedingZone(state, 'agua', zone.id, parentA.uid, 'breeder');
    if (a1.ok) state = a1.state;
    const a2 = assignPokemonToBreedingZone(state, 'agua', zone.id, parentB.uid, 'breeder');
    if (a2.ok) state = a2.state;
    const eqBell = setBreedingZoneEquippedItem(state, 'agua', zone.id, 'campana_alivio');
    if (eqBell.ok) state = eqBell.state;

    const tick = processBreedingTick(state, 100, rng);
    const updatedZone = getHabitatBreedingZones(tick.state.habitats.agua)[0];
    expect(updatedZone.breedingProgress).toBeCloseTo(
      100 * SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
      5,
    );
  });

  it('genera guía evolutiva sin spoilers en SafariDex (nivel, hábitat, hora y género)', () => {
    // En Kanto, Eevee (#133) muestra solo sus 3 evoluciones de Kanto y oculta las regiones bloqueadas
    const eeveeKantoGuide = getSpeciesEvolutionGuide(133, [133, 134], [135]);
    expect(eeveeKantoGuide).toHaveLength(3);
    const vaporeon = eeveeKantoGuide.find((e) => e.targetSpeciesId === 134);
    const jolteon = eeveeKantoGuide.find((e) => e.targetSpeciesId === 135);
    const flareon = eeveeKantoGuide.find((e) => e.targetSpeciesId === 136);
    expect(vaporeon?.isRevealed).toBe(true);
    expect(vaporeon?.methodKind).toBe('item');
    expect(vaporeon?.methodLabel).toContain('Piedra Agua');
    expect(jolteon?.isRevealed).toBe(true);
    expect(flareon?.isRevealed).toBe(false);

    // Con todas las regiones desbloqueadas, aparecen los 8 hábitats de Eevee
    const eeveeFullGuide = getSpeciesEvolutionGuide(
      133,
      SPECIES_LIST.map((s) => s.id),
    );
    expect(eeveeFullGuide.length).toBeGreaterThanOrEqual(8);

    // Bulbasaur (#1): evolución por nivel
    const bulbaGuide = getSpeciesEvolutionGuide(1, [1]);
    expect(bulbaGuide).toHaveLength(1);
    expect(bulbaGuide[0].methodKind).toBe('level');
    expect(bulbaGuide[0].isRevealed).toBe(false);
    expect(bulbaGuide[0].methodLabel).toContain('Nivel');
  });

  it('soporta 2 slots especiales por progenitor en Zona de Cría y rechaza piedras evolutivas en Cría (Paso 97)', () => {
    const rng = createSeededRng(4801);
    let state = createRichState();
    const unlockFire = unlockHabitat(state, 'fuego');
    if (unlockFire.ok) state = unlockFire.state;

    const b1 = buyShopItem(state, 'piedra_eterna');
    const b2 = buyShopItem(b1.ok ? b1.state : state, 'lazo_destino');
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;

    const growlitheM = createPokemonInstance({ speciesId: 58, level: 30, gender: 'M', location: 'pc' }, rng);
    const growlitheF = createPokemonInstance({ speciesId: 58, level: 30, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, growlitheM, growlitheF] };

    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, growlitheM.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, growlitheF.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // Las piedras evolutivas ya no se equipan en Zona de Cría
    expect(setBreedingZoneEquippedItem(state, 'fuego', zone.id, 'piedra_fuego', 'evolution').ok).toBe(false);

    // Equipamos Piedra Eterna en macho y Lazo Destino en hembra simultáneamente
    const eq1 = setBreederEquippedSpecialItem(state, 'fuego', zone.id, growlitheM.uid, 'piedra_eterna');
    expect(eq1.ok).toBe(true);
    if (!eq1.ok) return;
    state = eq1.state;

    const eq2 = setBreederEquippedSpecialItem(state, 'fuego', zone.id, growlitheF.uid, 'lazo_destino');
    expect(eq2.ok).toBe(true);
    if (!eq2.ok) return;
    state = eq2.state;

    const zoneDual = getHabitatBreedingZones(state.habitats.fuego)[0];
    expect(getBreederEquippedSpecialItemId(zoneDual, growlitheM.uid)).toBe('piedra_eterna');
    expect(getBreederEquippedSpecialItemId(zoneDual, growlitheF.uid)).toBe('lazo_destino');

    // Retirar solo el objeto de la hembra mantiene intacto el del macho
    const clearF = setBreederEquippedSpecialItem(state, 'fuego', zone.id, growlitheF.uid, null);
    expect(clearF.ok).toBe(true);
    if (!clearF.ok) return;
    const zoneAfterClear = getHabitatBreedingZones(clearF.state.habitats.fuego)[0];
    expect(getBreederEquippedSpecialItemId(zoneAfterClear, growlitheM.uid)).toBe('piedra_eterna');
    expect(getBreederEquippedSpecialItemId(zoneAfterClear, growlitheF.uid)).toBeNull();
  });

  it('resuelve evoluciones por piedra consumible (Pikachu -> Raichu / Raichu Alola, Slowking, Gallade) y Variante A (Gardevoir/Gallade, Clamperl, Nincada, Wurmple)', () => {
    const rng = createSeededRng(4802);
    let state = createRichState();
    for (const h of ['electrico', 'psiquico', 'hielo', 'fantasma', 'veneno'] as const) {
      const u = unlockHabitat(state, h);
      if (u.ok) state = u.state;
    }

    for (const item of ['piedra_trueno', 'piedra_trueno', 'roca_del_rey', 'piedra_alba'] as const) {
      const b = buyShopItem(state, item);
      expect(b.ok).toBe(true);
      if (b.ok) state = b.state;
    }

    // 1. Pikachu con Piedratrueno consumible: permite elegir Raichu (#26) o Raichu de Alola (#10000) incluso a Nv. 100
    const pikaKanto = createPokemonInstance({ speciesId: 25, level: 100, gender: 'M', location: 'pc' }, rng);
    const pikaAlola = createPokemonInstance({ speciesId: 25, level: 30, gender: 'F', location: 'pc' }, rng);
    // 2. Slowpoke Nv. 36 + Roca del Rey -> Slowking (#199)
    const slowA = createPokemonInstance({ speciesId: 79, level: 36, gender: 'M', location: 'pc' }, rng);
    // 3. Kirlia ♂ + Piedra Alba -> Gallade (#475); Kirlia ♀ en Entrenamiento -> Gardevoir (#282) al subir de nivel
    const kirliaM = createPokemonInstance({ speciesId: 281, level: 30, gender: 'M', location: 'pc' }, rng);
    const kirliaF = {
      ...createPokemonInstance({ speciesId: 281, level: 29, gender: 'F', location: 'training' }, rng),
      trainingMode: 'level' as const,
      xpProgress: 0.999,
    };
    // 4. Clamperl ♂/♀ -> Huntail (#367) / Gorebyss (#368) al subir de nivel en Hábitat
    const clamM = {
      ...createPokemonInstance({ speciesId: 366, level: 35, gender: 'M', location: 'habitat', habitatId: 'agua' }, rng),
      xpProgress: 0.999,
    };
    const clamF = {
      ...createPokemonInstance({ speciesId: 366, level: 35, gender: 'F', location: 'habitat', habitatId: 'agua' }, rng),
      xpProgress: 0.999,
    };
    // 5. Nincada en Fantasma -> Shedinja (#292) y Wurmple en Veneno -> Cascoon (#268) al subir de nivel
    const nincada = {
      ...createPokemonInstance({ speciesId: 290, level: 19, gender: 'M', location: 'habitat', habitatId: 'fantasma' }, rng),
      xpProgress: 0.999,
    };
    const wurmple = {
      ...createPokemonInstance({ speciesId: 265, level: 6, gender: 'F', location: 'habitat', habitatId: 'veneno' }, rng),
      xpProgress: 0.999,
    };

    state = {
      ...state,
      discoveredSpeciesIds: SPECIES_LIST.map((s) => s.id),
      pokemon: [...state.pokemon, pikaKanto, pikaAlola, slowA, kirliaM, kirliaF, clamM, clamF, nincada, wurmple],
    };

    // Pikachu ofrece ambas opciones (Raichu + Raichu de Alola) sin necesidad de soltarlo en un hábitat
    const pikaTargets = getFreeItemEvolutionTargets(state, 'piedra_trueno');
    const pikaEntry = pikaTargets.find((t) => t.pokemon.uid === pikaKanto.uid);
    expect(pikaEntry?.options.map((o) => o.targetSpeciesId)).toContain(26);
    expect(pikaEntry?.options.map((o) => o.targetSpeciesId)).toContain(10000);

    state = (applyFreeEvolutionItemToPokemon(state, 'piedra_trueno', pikaKanto.uid, 26) as { ok: true; state: SaveState }).state;
    state = (applyFreeEvolutionItemToPokemon(state, 'piedra_trueno', pikaAlola.uid, 10000) as { ok: true; state: SaveState }).state;
    state = (applyFreeEvolutionItemToPokemon(state, 'roca_del_rey', slowA.uid, 199) as { ok: true; state: SaveState }).state;
    state = (applyFreeEvolutionItemToPokemon(state, 'piedra_alba', kirliaM.uid, 475) as { ok: true; state: SaveState }).state;

    const tick1 = processLevelingAndEvolutionTick(state, 10, rng);
    expect(tick1.state.pokemon.find((p) => p.uid === pikaKanto.uid)?.speciesId).toBe(26);
    expect(tick1.state.pokemon.find((p) => p.uid === pikaAlola.uid)?.speciesId).toBe(10000);
    expect(tick1.state.pokemon.find((p) => p.uid === slowA.uid)?.speciesId).toBe(199);
    expect(tick1.state.pokemon.find((p) => p.uid === kirliaM.uid)?.speciesId).toBe(475);
    expect(tick1.state.pokemon.find((p) => p.uid === kirliaF.uid)?.speciesId).toBe(282);
    expect(tick1.state.pokemon.find((p) => p.uid === clamM.uid)?.speciesId).toBe(367);
    expect(tick1.state.pokemon.find((p) => p.uid === clamF.uid)?.speciesId).toBe(368);
    expect(tick1.state.pokemon.find((p) => p.uid === nincada.uid)?.speciesId).toBe(292);
    expect(tick1.state.pokemon.find((p) => p.uid === wurmple.uid)?.speciesId).toBe(268);

    // Parejas cruzadas Variante A activas
    expect(areSpeciesCrossBreedable(475, 282)).toBe(true); // Gallade ↔ Gardevoir
    expect(areSpeciesCrossBreedable(362, 478)).toBe(true); // Glalie ↔ Froslass
    expect(areSpeciesCrossBreedable(367, 368)).toBe(true); // Huntail ↔ Gorebyss
    expect(areSpeciesCrossBreedable(414, 413)).toBe(true); // Mothim ↔ Wormadam
    expect(areSpeciesCrossBreedable(10023, 680)).toBe(true); // Braviary de Hisui ↔ Mandibuzz

    // Guía SafariDex de Pikachu con Alola desbloqueada
    const preAlolaIds = SPECIES_LIST.filter((s) => s.id < 772).map((s) => s.id);
    const pikaGuide = getSpeciesEvolutionGuide(25, preAlolaIds, []);
    const raichuEntry = pikaGuide.find((g) => g.targetSpeciesId === 26);
    const raichuAlolaEntry = pikaGuide.find((g) => g.targetSpeciesId === 10000);
    expect(raichuEntry?.isRevealed).toBe(true);
    expect(raichuEntry?.methodLabel).toContain('Piedratrueno');
    expect(raichuAlolaEntry?.isRevealed).toBe(false);
    expect(raichuAlolaEntry?.methodLabel).toContain('Piedratrueno');
  });

  it('devuelve ubicaciones equipadas exactas para la Mochila, textos evolutivos sin spoilers y 24 sprites PNG válidos', () => {
    // 1. Ningún objeto evolutivo menciona especies ni flechas de evolución (cero spoilers)
    const evolutionItems = EVOLUTION_CONSUMABLE_ITEMS;
    expect(evolutionItems).toHaveLength(19);
    for (const item of evolutionItems) {
      const combined = `${item.shortEffect} ${item.description}`;
      expect(combined).not.toContain('→');
      for (const sp of SPECIES_LIST) {
        if (sp.name.length < 4) continue;
        const escaped = sp.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}\\b`, 'i');
        expect(re.test(combined), `Spoiler de ${sp.name} detectado en ${item.id}`).toBe(false);
      }
    }

    // 2. Todos los 24 objetos con sprite (19 evolutivos + 5 especiales permanentes) tienen PNG 24×24 válido
    for (const item of ALL_SHOP_ITEMS.filter((i) => i.id !== 'menta_naturaleza')) {
      const spritePath = path.resolve('public', 'items', `${item.id}.png`);
      expect(fs.existsSync(spritePath), `Falta sprite ${spritePath}`).toBe(true);
      const buf = fs.readFileSync(spritePath);
      expect(buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
      expect(buf.readUInt32BE(16)).toBe(24);
      expect(buf.readUInt32BE(20)).toBe(24);
    }

    // 3. getItemEquippedLocations devuelve hábitat, zona y progenitor exactos y se actualiza al desequipar
    const rngLoc = createSeededRng(4903);
    let state = createRichState();
    const uFuego = unlockHabitat(state, 'fuego');
    if (uFuego.ok) state = uFuego.state;
    const b1 = buyShopItem(state, 'lazo_destino');
    const b2 = buyShopItem(b1.ok ? b1.state : state, 'lazo_destino');
    if (b2.ok) state = b2.state;

    const aguaZone1 = getHabitatBreedingZones(state.habitats.agua)[0];
    const fuegoZone1 = getHabitatBreedingZones(state.habitats.fuego)[0];
    const sq = createPokemonInstance({ speciesId: 7, level: 20, gender: 'M', location: 'pc' }, rngLoc);
    const ch = createPokemonInstance({ speciesId: 4, level: 20, gender: 'M', location: 'pc' }, rngLoc);
    state = { ...state, pokemon: [...state.pokemon, sq, ch] };
    state = (assignPokemonToBreedingZone(state, 'agua', aguaZone1.id, sq.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', fuegoZone1.id, ch.uid, 'breeder') as { ok: true; state: SaveState }).state;

    const eq1 = setBreederEquippedSpecialItem(state, 'agua', aguaZone1.id, sq.uid, 'lazo_destino');
    if (eq1.ok) state = eq1.state;
    const eq2 = setBreederEquippedSpecialItem(state, 'fuego', fuegoZone1.id, ch.uid, 'lazo_destino');
    if (eq2.ok) state = eq2.state;

    const locs = getItemEquippedLocations(state, 'lazo_destino');
    expect(locs).toHaveLength(2);
    expect(locs.map((l) => `${l.habitatId}:${l.zoneId}:#${l.zoneIndex}:${l.slot}`).sort()).toEqual(
      [
        `agua:${aguaZone1.id}:#1:special`,
        `fuego:${fuegoZone1.id}:#1:special`,
      ].sort(),
    );

    const uneq = setBreederEquippedSpecialItem(state, 'agua', aguaZone1.id, sq.uid, null);
    if (uneq.ok) state = uneq.state;
    const locsAfter = getItemEquippedLocations(state, 'lazo_destino');
    expect(locsAfter).toHaveLength(1);
    expect(locsAfter[0].habitatId).toBe('fuego');
  });
});
