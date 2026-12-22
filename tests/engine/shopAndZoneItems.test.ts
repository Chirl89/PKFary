import { describe, expect, it } from 'vitest';
import { BREEDING_ITEM_MAP, BREEDING_SHOP_ITEMS } from '../../src/data/items';
import {
  assignPokemonToBreedingZone,
  buyHabitatBreedingZone,
  buyShopItem,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  getAvailableItemCount,
  getEquippedItemCount,
  getHabitatBreedingZones,
  getItemEvolutionTarget,
  getOwnedItemCount,
  getSpeciesEvolutionGuide,
  getUnlockedItems,
  INCUBATION_SECONDS,
  isItemUnlocked,
  movePokemonToPc,
  OVAL_CHARM_INCUBATION_FACTOR,
  processBreedingTick,
  processLevelingAndEvolutionTick,
  setBreedingZoneEquippedItem,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
  unlockHabitat,
  type ItemEvolutionRule,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { BreedingZoneItemId, SaveState } from '../../src/types';

function createRichState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    money: 500_000,
    specialPoints: 500,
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
    const evolutionItems = BREEDING_SHOP_ITEMS.filter((i) => i.category === 'evolution');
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

  it('limita cada unidad a 1 Zona de Cría a la vez y devuelve la unidad al inventario al vaciar la zona', () => {
    let state = createRichState();
    // Compramos una 2.ª Zona de Cría en Agua
    const buyZone = buyHabitatBreedingZone(state, 'agua');
    expect(buyZone.ok).toBe(true);
    if (!buyZone.ok) return;
    state = buyZone.state;

    const zones = getHabitatBreedingZones(state.habitats.agua);
    expect(zones).toHaveLength(2);
    const [zone1, zone2] = zones;

    // No se puede equipar sin haberlo comprado antes
    expect(setBreedingZoneEquippedItem(state, 'agua', zone1.id, 'roca_del_rey').ok).toBe(false);

    // Compramos 1 sola unidad de Roca del Rey
    const b1 = buyShopItem(state, 'roca_del_rey');
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;
    state = b1.state;
    expect(getOwnedItemCount(state, 'roca_del_rey')).toBe(1);
    expect(getAvailableItemCount(state, 'roca_del_rey')).toBe(1);

    // Equipamos Roca del Rey en zone1; zone2 sigue en null y quedan 0 libres
    const eq1 = setBreedingZoneEquippedItem(state, 'agua', zone1.id, 'roca_del_rey');
    expect(eq1.ok).toBe(true);
    if (!eq1.ok) return;
    state = eq1.state;

    expect(getEquippedItemCount(state, 'roca_del_rey')).toBe(1);
    expect(getAvailableItemCount(state, 'roca_del_rey')).toBe(0);
    expect(getHabitatBreedingZones(state.habitats.agua)[0].equippedItemId).toBe('roca_del_rey');
    expect(getHabitatBreedingZones(state.habitats.agua)[1].equippedItemId).toBeNull();

    // Con solo 1 unidad comprada, intentar equiparla también en zone2 debe fallar
    expect(setBreedingZoneEquippedItem(state, 'agua', zone2.id, 'roca_del_rey').ok).toBe(false);

    // Al comprar una 2.ª unidad de Roca del Rey, ya sí se puede equipar en zone2
    const b2 = buyShopItem(state, 'roca_del_rey');
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;
    const eq2 = setBreedingZoneEquippedItem(state, 'agua', zone2.id, 'roca_del_rey');
    expect(eq2.ok).toBe(true);
    if (!eq2.ok) return;
    state = eq2.state;
    expect(getEquippedItemCount(state, 'roca_del_rey')).toBe(2);
    expect(getAvailableItemCount(state, 'roca_del_rey')).toBe(0);

    // Al asignar y retirar el último Pokémon de zone1, se resetea groupId y equippedItemId,
    // devolviendo esa 1 unidad al stock disponible (1 libre, 1 en uso en zone2)
    const rng = createSeededRng(42);
    const squirtle = createPokemonInstance({ speciesId: 7, level: 5, gender: 'M', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, squirtle] };
    const assigned = assignPokemonToBreedingZone(state, 'agua', zone1.id, squirtle.uid, 'breeder');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    const movedBack = movePokemonToPc(state, squirtle.uid);
    expect(movedBack.ok).toBe(true);
    if (!movedBack.ok) return;
    state = movedBack.state;

    const afterEmpty = getHabitatBreedingZones(state.habitats.agua);
    expect(afterEmpty[0].groupId).toBeNull();
    expect(afterEmpty[0].equippedItemId).toBeNull();
    expect(afterEmpty[1].equippedItemId).toBe('roca_del_rey');
    expect(getOwnedItemCount(state, 'roca_del_rey')).toBe(2);
    expect(getEquippedItemCount(state, 'roca_del_rey')).toBe(1);
    expect(getAvailableItemCount(state, 'roca_del_rey')).toBe(1);
  });

  it('aplica prioridad objeto > hábitat > lineal en evolutionEngine y 2× XP con Huevo Suerte', () => {
    const rng = createSeededRng(101);
    let state = createRichState();
    const unlockHab = unlockHabitat(state, 'electrico');
    if (unlockHab.ok) state = unlockHab.state;

    const buyZone = buyHabitatBreedingZone(state, 'agua');
    expect(buyZone.ok).toBe(true);
    if (!buyZone.ok) return;
    state = buyZone.state;

    const buyItem1 = buyShopItem(state, 'roca_del_rey');
    const buyItem2 = buyShopItem(buyItem1.ok ? buyItem1.state : state, 'huevo_suerte');
    expect(buyItem2.ok).toBe(true);
    if (!buyItem2.ok) return;
    state = buyItem2.state;

    const [zone1, zone2] = getHabitatBreedingZones(state.habitats.agua);

    // Dos Eevee Nv. 30 en el mismo hábitat Agua:
    // - zone1 con Roca del Rey y regla custom Eevee+Roca del Rey -> Jolteon (#135) (prioridad sobre Hábitat Agua -> Vaporeon #134)
    // - zone2 sin objeto -> evoluciona por Hábitat Agua a Vaporeon (#134)
    const eevee1 = createPokemonInstance({ speciesId: 133, level: 30, gender: 'M', location: 'pc' }, rng);
    const eevee2 = createPokemonInstance({ speciesId: 133, level: 30, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, eevee1, eevee2] };

    const a1 = assignPokemonToBreedingZone(state, 'agua', zone1.id, eevee1.uid, 'breeder');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    state = a1.state;

    const a2 = assignPokemonToBreedingZone(state, 'agua', zone2.id, eevee2.uid, 'breeder');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    const eq1 = setBreedingZoneEquippedItem(state, 'agua', zone1.id, 'roca_del_rey');
    expect(eq1.ok).toBe(true);
    if (!eq1.ok) return;
    state = eq1.state;

    const customItemRules: Readonly<
      Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRule>>>>
    > = {
      133: { roca_del_rey: { targetSpeciesId: 135 } },
    };

    expect(getItemEvolutionTarget(133, 'roca_del_rey', 'M', customItemRules)).toBe(135);

    const evoTick = processLevelingAndEvolutionTick(state, 1, rng, 12, customItemRules);
    const evolved1 = evoTick.state.pokemon.find((p) => p.uid === eevee1.uid);
    const evolved2 = evoTick.state.pokemon.find((p) => p.uid === eevee2.uid);
    expect(evolved1?.speciesId).toBe(135); // Jolteon por objeto (gana al hábitat Agua)
    expect(evolved2?.speciesId).toBe(134); // Vaporeon por hábitat Agua

    // Huevo Suerte: 2× XP en la zona equipada frente a 1× en la otra zona
    const monLucky = createPokemonInstance({ speciesId: 7, level: 5, gender: 'M', location: 'pc' }, rng);
    const monPlain = createPokemonInstance({ speciesId: 7, level: 5, gender: 'F', location: 'pc' }, rng);
    let xpState = createRichState();
    const bz = buyHabitatBreedingZone(xpState, 'agua');
    if (bz.ok) xpState = bz.state;
    const bl = buyShopItem(xpState, 'huevo_suerte');
    if (bl.ok) xpState = bl.state;
    xpState = { ...xpState, pokemon: [...xpState.pokemon, monLucky, monPlain] };

    const [zA, zB] = getHabitatBreedingZones(xpState.habitats.agua);
    const azA = assignPokemonToBreedingZone(xpState, 'agua', zA.id, monLucky.uid, 'breeder');
    if (azA.ok) xpState = azA.state;
    const azB = assignPokemonToBreedingZone(xpState, 'agua', zB.id, monPlain.uid, 'breeder');
    if (azB.ok) xpState = azB.state;
    const eqLucky = setBreedingZoneEquippedItem(xpState, 'agua', zA.id, 'huevo_suerte');
    if (eqLucky.ok) xpState = eqLucky.state;

    const afterXp = processLevelingAndEvolutionTick(xpState, 120, rng, 12);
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
    // Eevee (#133): muestra sus 8 hábitats y oculta los nombres no descubiertos
    const eeveeGuide = getSpeciesEvolutionGuide(133, [133, 134], [135]);
    expect(eeveeGuide.length).toBeGreaterThanOrEqual(8);
    const vaporeon = eeveeGuide.find((e) => e.targetSpeciesId === 134);
    const jolteon = eeveeGuide.find((e) => e.targetSpeciesId === 135);
    const flareon = eeveeGuide.find((e) => e.targetSpeciesId === 136);
    expect(vaporeon?.isRevealed).toBe(true);
    expect(vaporeon?.methodKind).toBe('habitat');
    expect(vaporeon?.methodLabel).toContain('Agua');
    expect(jolteon?.isRevealed).toBe(true);
    expect(flareon?.isRevealed).toBe(false);

    // Bulbasaur (#1): evolución por nivel
    const bulbaGuide = getSpeciesEvolutionGuide(1, [1]);
    expect(bulbaGuide).toHaveLength(1);
    expect(bulbaGuide[0].methodKind).toBe('level');
    expect(bulbaGuide[0].isRevealed).toBe(false);
    expect(bulbaGuide[0].methodLabel).toContain('Nivel');
  });
});
