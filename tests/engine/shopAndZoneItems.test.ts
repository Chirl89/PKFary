import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BREEDING_ITEM_MAP, BREEDING_SHOP_ITEMS } from '../../src/data/items';
import { areSpeciesCrossBreedable, SPECIES_LIST } from '../../src/data/speciesCatalog';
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
  getItemEquippedLocations,
  getItemEvolutionTarget,
  getOwnedItemCount,
  getSpeciesEvolutionGuide,
  getUnlockedItems,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneMissingEvolutionItemWarning,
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
    expect(getZoneEquippedEvolutionItemId(getHabitatBreedingZones(state.habitats.agua)[0])).toBe('roca_del_rey');
    expect(getZoneEquippedEvolutionItemId(getHabitatBreedingZones(state.habitats.agua)[1])).toBeNull();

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
    expect(getZoneEquippedEvolutionItemId(afterEmpty[0])).toBeNull();
    expect(getZoneEquippedEvolutionItemId(afterEmpty[1])).toBe('roca_del_rey');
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

    // Dos Nincada Nv. 25 en el mismo hábitat Fantasma:
    // - zone1 con Roca del Rey y regla custom Nincada+Roca del Rey -> Ninjask (#291) (prioridad sobre Hábitat Fantasma -> Shedinja #292)
    // - zone2 sin objeto -> evoluciona por Hábitat Fantasma a Shedinja (#292)
    const unlockGhost = unlockHabitat(state, 'fantasma');
    if (unlockGhost.ok) state = unlockGhost.state;
    const buyGhostZone = buyHabitatBreedingZone(state, 'fantasma');
    expect(buyGhostZone.ok).toBe(true);
    if (!buyGhostZone.ok) return;
    state = buyGhostZone.state;

    const [zone1, zone2] = getHabitatBreedingZones(state.habitats.fantasma);

    const nincada1 = createPokemonInstance({ speciesId: 290, level: 25, gender: 'M', location: 'pc' }, rng);
    const nincada2 = createPokemonInstance({ speciesId: 290, level: 25, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, nincada1, nincada2] };

    const a1 = assignPokemonToBreedingZone(state, 'fantasma', zone1.id, nincada1.uid, 'breeder');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    state = a1.state;

    const a2 = assignPokemonToBreedingZone(state, 'fantasma', zone2.id, nincada2.uid, 'breeder');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    const eq1 = setBreedingZoneEquippedItem(state, 'fantasma', zone1.id, 'roca_del_rey');
    expect(eq1.ok).toBe(true);
    if (!eq1.ok) return;
    state = eq1.state;

    const customItemRules: Readonly<
      Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRule>>>>
    > = {
      290: { roca_del_rey: { targetSpeciesId: 291 } },
    };

    expect(getItemEvolutionTarget(290, 'roca_del_rey', 'M', 'fantasma', customItemRules)).toBe(291);

    // Objeto evolutivo (Piedra/Roca del Rey) evoluciona al instante sin esperar subida de nivel;
    // la evolución por hábitat (Shedinja) espera a subir 1 nivel.
    const evoTick = processLevelingAndEvolutionTick(state, 1, rng, 12, customItemRules);
    const evolved1 = evoTick.state.pokemon.find((p) => p.uid === nincada1.uid);
    const nincada2BeforeLevelUp = evoTick.state.pokemon.find((p) => p.uid === nincada2.uid);
    expect(evolved1?.speciesId).toBe(291); // Ninjask por objeto (inmediato, gana al hábitat Fantasma)
    expect(nincada2BeforeLevelUp?.speciesId).toBe(290); // Aún Nincada antes de subir de nivel

    const nincada2ReadyState: SaveState = {
      ...evoTick.state,
      pokemon: evoTick.state.pokemon.map((p) =>
        p.uid === nincada2.uid ? { ...p, xpProgress: 0.999 } : p,
      ),
    };
    const evoTick2 = processLevelingAndEvolutionTick(nincada2ReadyState, 10, rng, 12, customItemRules);
    const evolved2 = evoTick2.state.pokemon.find((p) => p.uid === nincada2.uid);
    expect(evolved2?.speciesId).toBe(292); // Shedinja por hábitat Fantasma al subir de nivel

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

  it('soporta 2 slots simultáneos por Zona de Cría (Evolutivo + Especial) y aviso de piedra faltante (Paso 48)', () => {
    const rng = createSeededRng(4801);
    let state = createRichState();
    const uFuego = unlockHabitat(state, 'fuego');
    if (uFuego.ok) state = uFuego.state;

    const b1 = buyShopItem(state, 'piedra_fuego');
    const b2 = buyShopItem(b1.ok ? b1.state : state, 'lazo_destino');
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;

    const growlithe = createPokemonInstance({ speciesId: 58, level: 30, gender: 'M', location: 'pc' }, rng);
    state = { ...state, pokemon: [...state.pokemon, growlithe] };

    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    const assigned = assignPokemonToBreedingZone(state, 'fuego', zone.id, growlithe.uid, 'breeder');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    // Sin Piedra Fuego: no evoluciona y genera aviso para autoReleaseFinalStageOnly
    const zoneBefore = getHabitatBreedingZones(state.habitats.fuego)[0];
    const warning = getZoneMissingEvolutionItemWarning(zoneBefore, 'fuego');
    expect(warning).not.toBeNull();
    expect(warning?.requiredItemIds).toContain('piedra_fuego');

    const tickNoStone = processLevelingAndEvolutionTick(state, 1, rng);
    expect(tickNoStone.state.pokemon.find((p) => p.uid === growlithe.uid)?.speciesId).toBe(58);

    // Equipamos Piedra Fuego + Lazo Destino a la vez en los 2 slots independientes
    const eqEvo = setBreedingZoneEquippedItem(state, 'fuego', zone.id, 'piedra_fuego', 'evolution');
    expect(eqEvo.ok).toBe(true);
    if (!eqEvo.ok) return;
    state = eqEvo.state;

    const eqSpec = setBreedingZoneEquippedItem(state, 'fuego', zone.id, 'lazo_destino', 'special');
    expect(eqSpec.ok).toBe(true);
    if (!eqSpec.ok) return;
    state = eqSpec.state;

    const zoneDual = getHabitatBreedingZones(state.habitats.fuego)[0];
    expect(getZoneEquippedEvolutionItemId(zoneDual)).toBe('piedra_fuego');
    expect(getZoneEquippedSpecialItemId(zoneDual)).toBe('lazo_destino');
    expect(getZoneMissingEvolutionItemWarning(zoneDual, 'fuego')).toBeNull();

    // Al tickear ahora sí evoluciona a Arcanine (#59)
    const tickWithStone = processLevelingAndEvolutionTick(state, 1, rng);
    expect(tickWithStone.state.pokemon.find((p) => p.uid === growlithe.uid)?.speciesId).toBe(59);

    // Retirar solo el slot especial mantiene Piedra Fuego intacta
    const clearSpec = setBreedingZoneEquippedItem(state, 'fuego', zone.id, null, 'special');
    expect(clearSpec.ok).toBe(true);
    if (!clearSpec.ok) return;
    const zoneAfterClear = getHabitatBreedingZones(clearSpec.state.habitats.fuego)[0];
    expect(getZoneEquippedEvolutionItemId(zoneAfterClear)).toBe('piedra_fuego');
    expect(getZoneEquippedSpecialItemId(zoneAfterClear)).toBeNull();
  });

  it('resuelve ramas por objeto + hábitat (Pikachu/Raichu Alola, Slowpoke/Slowking) y Variante A (Gardevoir/Gallade, Glalie/Froslass, Clamperl, Burmy)', () => {
    const rng = createSeededRng(4802);
    let state = createRichState();
    for (const h of ['electrico', 'psiquico', 'hielo', 'fantasma', 'veneno'] as const) {
      const u = unlockHabitat(state, h);
      if (u.ok) state = u.state;
    }
    const bzAgua = buyHabitatBreedingZone(state, 'agua');
    if (bzAgua.ok) state = bzAgua.state;
    const bzPsi = buyHabitatBreedingZone(state, 'psiquico');
    if (bzPsi.ok) state = bzPsi.state;

    for (const item of ['piedra_trueno', 'piedra_trueno', 'roca_del_rey', 'piedra_alba', 'piedra_alba'] as const) {
      const b = buyShopItem(state, item);
      expect(b.ok).toBe(true);
      if (b.ok) state = b.state;
    }

    // 1. Pikachu + Piedratrueno: en Eléctrico -> Raichu (#26), en Psíquico -> Raichu de Alola (#10000), incluso a Nv. 100
    const pikaElec = createPokemonInstance({ speciesId: 25, level: 100, gender: 'M', location: 'pc' }, rng);
    const pikaPsi = createPokemonInstance({ speciesId: 25, level: 30, gender: 'F', location: 'pc' }, rng);
    // 2. Slowpoke Nv. 36: sin Roca del Rey espera hasta Nv. 37 (Slowbro); con Roca del Rey -> Slowking (#199)
    const slowA = createPokemonInstance({ speciesId: 79, level: 36, gender: 'M', location: 'pc' }, rng);
    const slowB = createPokemonInstance({ speciesId: 79, level: 36, gender: 'F', location: 'pc' }, rng);
    // 3. Kirlia ♂ sin Piedra Alba espera; con Piedra Alba -> Gallade (#475); Kirlia ♀ -> Gardevoir (#282) al subir de nivel
    const kirliaM = {
      ...createPokemonInstance({ speciesId: 281, level: 30, gender: 'M', location: 'pc' }, rng),
      xpProgress: 0.999,
    };
    const kirliaF = {
      ...createPokemonInstance({ speciesId: 281, level: 29, gender: 'F', location: 'pc' }, rng),
      xpProgress: 0.999,
    };
    // 4. Clamperl ♂/♀ -> Huntail (#367) / Gorebyss (#368) al subir de nivel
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
      pokemon: [...state.pokemon, pikaElec, pikaPsi, slowA, slowB, kirliaM, kirliaF, clamM, clamF, nincada, wurmple],
    };

    const zElec = getHabitatBreedingZones(state.habitats.electrico)[0];
    const [zPsi1, zPsi2] = getHabitatBreedingZones(state.habitats.psiquico);
    const [zAgua1, zAgua2] = getHabitatBreedingZones(state.habitats.agua);

    state = (assignPokemonToBreedingZone(state, 'electrico', zElec.id, pikaElec.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'electrico', zElec.id, 'piedra_trueno', 'evolution') as { ok: true; state: SaveState }).state;

    state = (assignPokemonToBreedingZone(state, 'psiquico', zPsi1.id, pikaPsi.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'psiquico', zPsi1.id, 'piedra_trueno', 'evolution') as { ok: true; state: SaveState }).state;

    state = (assignPokemonToBreedingZone(state, 'agua', zAgua1.id, slowA.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'agua', zAgua1.id, 'roca_del_rey', 'evolution') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'agua', zAgua2.id, slowB.uid, 'breeder') as { ok: true; state: SaveState }).state;

    state = (assignPokemonToBreedingZone(state, 'psiquico', zPsi2.id, kirliaM.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'psiquico', zPsi2.id, kirliaF.uid, 'breeder') as { ok: true; state: SaveState }).state;

    const tick1 = processLevelingAndEvolutionTick(state, 10, rng);
    expect(tick1.state.pokemon.find((p) => p.uid === pikaElec.uid)?.speciesId).toBe(26);
    expect(tick1.state.pokemon.find((p) => p.uid === pikaPsi.uid)?.speciesId).toBe(10000);
    expect(getHabitatBreedingZones(tick1.state.habitats.psiquico)[0].groupId).toBe(10000);
    expect(tick1.state.pokemon.find((p) => p.uid === slowA.uid)?.speciesId).toBe(199); // Slowking
    expect(tick1.state.pokemon.find((p) => p.uid === slowB.uid)?.speciesId).toBe(79); // Espera Nv. 37 para Slowbro
    expect(tick1.state.pokemon.find((p) => p.uid === kirliaF.uid)?.speciesId).toBe(282); // Gardevoir ♀
    expect(tick1.state.pokemon.find((p) => p.uid === kirliaM.uid)?.speciesId).toBe(281); // Kirlia ♂ espera Piedra Alba
    expect(tick1.state.pokemon.find((p) => p.uid === clamM.uid)?.speciesId).toBe(367); // Huntail ♂
    expect(tick1.state.pokemon.find((p) => p.uid === clamF.uid)?.speciesId).toBe(368); // Gorebyss ♀
    expect(tick1.state.pokemon.find((p) => p.uid === nincada.uid)?.speciesId).toBe(292); // Shedinja
    expect(tick1.state.pokemon.find((p) => p.uid === wurmple.uid)?.speciesId).toBe(268); // Cascoon

    // Al equipar Piedra Alba en la zona de Kirlia ♂, evoluciona a Gallade (#475)
    const eqAlba = setBreedingZoneEquippedItem(tick1.state, 'psiquico', zPsi2.id, 'piedra_alba', 'evolution');
    expect(eqAlba.ok).toBe(true);
    if (!eqAlba.ok) return;
    const tick2 = processLevelingAndEvolutionTick(eqAlba.state, 1, rng);
    expect(tick2.state.pokemon.find((p) => p.uid === kirliaM.uid)?.speciesId).toBe(475);

    // Parejas cruzadas Variante A activas
    expect(areSpeciesCrossBreedable(475, 282)).toBe(true); // Gallade ↔ Gardevoir
    expect(areSpeciesCrossBreedable(362, 478)).toBe(true); // Glalie ↔ Froslass
    expect(areSpeciesCrossBreedable(367, 368)).toBe(true); // Huntail ↔ Gorebyss
    expect(areSpeciesCrossBreedable(414, 413)).toBe(true); // Mothim ↔ Wormadam
    expect(areSpeciesCrossBreedable(10023, 680)).toBe(true); // Braviary de Hisui ↔ Mandibuzz

    // Guía SafariDex de Pikachu con Alola desbloqueada: muestra Piedratrueno + Piedratrueno en Hábitat Psíquico sin spoilers
    const preAlolaIds = SPECIES_LIST.filter((s) => s.id < 772).map((s) => s.id);
    const pikaGuide = getSpeciesEvolutionGuide(25, preAlolaIds, []);
    const raichuEntry = pikaGuide.find((g) => g.targetSpeciesId === 26);
    const raichuAlolaEntry = pikaGuide.find((g) => g.targetSpeciesId === 10000);
    expect(raichuEntry?.isRevealed).toBe(true);
    expect(raichuEntry?.methodLabel).toContain('Piedratrueno');
    expect(raichuAlolaEntry?.isRevealed).toBe(false);
    expect(raichuAlolaEntry?.methodLabel).toContain('Piedratrueno');
    expect(raichuAlolaEntry?.methodLabel).toContain('Psíquico');
  });

  it('devuelve ubicaciones equipadas exactas para la Mochila, textos evolutivos sin spoilers y 24 sprites PNG válidos', () => {
    // 1. Ningún objeto evolutivo menciona especies ni flechas de evolución (cero spoilers)
    const evolutionItems = BREEDING_SHOP_ITEMS.filter((item) => item.category === 'evolution');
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

    // 2. Todos los 24 objetos tienen sprite PNG 24×24 válido en public/items/<id>.png
    for (const item of BREEDING_SHOP_ITEMS) {
      const spritePath = path.resolve('public', 'items', `${item.id}.png`);
      expect(fs.existsSync(spritePath), `Falta sprite ${spritePath}`).toBe(true);
      const buf = fs.readFileSync(spritePath);
      expect(buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
      expect(buf.readUInt32BE(16)).toBe(24);
      expect(buf.readUInt32BE(20)).toBe(24);
    }

    // 3. getItemEquippedLocations devuelve hábitat, zona y slot exactos y se actualiza al desequipar
    let state = createRichState();
    const uFuego = unlockHabitat(state, 'fuego');
    if (uFuego.ok) state = uFuego.state;
    const b1 = buyShopItem(state, 'piedra_fuego');
    const b2 = buyShopItem(b1.ok ? b1.state : state, 'piedra_fuego');
    if (b2.ok) state = b2.state;

    const aguaZone1 = getHabitatBreedingZones(state.habitats.agua)[0];
    const fuegoZone1 = getHabitatBreedingZones(state.habitats.fuego)[0];

    const eq1 = setBreedingZoneEquippedItem(state, 'agua', aguaZone1.id, 'piedra_fuego', 'evolution');
    if (eq1.ok) state = eq1.state;
    const eq2 = setBreedingZoneEquippedItem(state, 'fuego', fuegoZone1.id, 'piedra_fuego', 'evolution');
    if (eq2.ok) state = eq2.state;

    const locs = getItemEquippedLocations(state, 'piedra_fuego');
    expect(locs).toHaveLength(2);
    expect(locs.map((l) => `${l.habitatId}:${l.zoneId}:#${l.zoneIndex}:${l.slot}`).sort()).toEqual(
      [
        `agua:${aguaZone1.id}:#1:evolution`,
        `fuego:${fuegoZone1.id}:#1:evolution`,
      ].sort(),
    );

    const uneq = setBreedingZoneEquippedItem(state, 'agua', aguaZone1.id, null, 'evolution');
    if (uneq.ok) state = uneq.state;
    const locsAfter = getItemEquippedLocations(state, 'piedra_fuego');
    expect(locsAfter).toHaveLength(1);
    expect(locsAfter[0].habitatId).toBe('fuego');
  });
});
