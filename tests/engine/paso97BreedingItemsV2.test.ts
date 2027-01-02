import { describe, expect, it } from 'vitest';
import {
  EVOLUTION_CONSUMABLE_ITEMS,
  getShopItemById,
} from '../../src/data/items';
import { SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  applyAutoReplaceBreedersForZone,
  applyFreeEvolutionItemToPokemon,
  assignPokemonToBreedingZone,
  assignPokemonToLevelTraining,
  BABY_GROWTH_SECONDS,
  BREEDING_XP_RATE_FACTOR,
  buyShopItem,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  EVOLUTION_ITEM_MIGRATION_MULTIPLIER,
  getAvailableItemCount,
  getBreederEquippedSpecialItemId,
  getEquippedItemCount,
  getFreeItemEvolutionTargets,
  getHabitatBreedingZones,
  getItemEquippedLocations,
  getOwnedConsumableCount,
  getOwnedItemCount,
  getZoneSlotSpecialItems,
  migrateBreedingItemsV2,
  movePokemonToPc,
  processBreedingTick,
  processLevelingAndEvolutionTick,
  removePokemonFromTraining,
  replaceBreederInBreedingZone,
  setBreederEquippedSpecialItem,
  setTrainingLuckyEgg,
  unlockHabitat,
  updateBreedingZoneOptions,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function makeState(): SaveState {
  const base = createInitialSaveState('fuego');
  return {
    ...base,
    money: 500_000,
    specialPoints: 500,
    discoveredSpeciesIds: SPECIES_LIST.map((s) => s.id),
    leagueProgress: undefined,
  };
}

describe('Paso 97.0 — Cría 2.0: XP 0×, Piedras Consumibles, Objetos por Progenitor y Huevo Suerte en Entrenamiento', () => {
  it('congela la XP en Cría y Rancho (0× XP) pero mantiene el crecimiento por tiempo de los 19 bebés', () => {
    expect(BREEDING_XP_RATE_FACTOR).toBe(0);
    const rng = createSeededRng(9701);
    let state = makeState();
    const uElec = unlockHabitat(state, 'electrico');
    if (uElec.ok) state = uElec.state;

    const adult = createPokemonInstance({ speciesId: 4, level: 10, gender: 'M', location: 'pc' }, rng);
    const queueMon = createPokemonInstance({ speciesId: 4, level: 10, gender: 'F', location: 'pc' }, rng);
    const pichu = createPokemonInstance({ speciesId: 172, level: 1, gender: 'M', location: 'pc' }, rng);
    state = { ...state, pokemon: [adult, queueMon, pichu] };

    const fireZone = getHabitatBreedingZones(state.habitats.fuego)[0];
    const elecZone = getHabitatBreedingZones(state.habitats.electrico)[0];

    state = (assignPokemonToBreedingZone(state, 'fuego', fireZone.id, adult.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', fireZone.id, queueMon.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'electrico', elecZone.id, pichu.uid, 'queue') as { ok: true; state: SaveState }).state;

    const res = processLevelingAndEvolutionTick(state, BABY_GROWTH_SECONDS.normal + 600, rng);
    const adultAfter = res.state.pokemon.find((p) => p.uid === adult.uid)!;
    const queueAfter = res.state.pokemon.find((p) => p.uid === queueMon.uid)!;
    const pichuAfter = res.state.pokemon.find((p) => p.uid === pichu.uid)!;

    // Pareja y Rancho: 0× XP (no suben nivel ni xpProgress)
    expect(adultAfter.level).toBe(10);
    expect(adultAfter.xpProgress ?? 0).toBe(0);
    expect(queueAfter.level).toBe(10);
    expect(queueAfter.xpProgress ?? 0).toBe(0);
    // Bebé (Pichu #172) sí evoluciona por tiempo a Pikachu (#25)
    expect(pichuAfter.speciesId).toBe(25);
  });

  it('Piedra Eterna por progenitor hereda 100 % del padre equipado, 50/50 si ambos la llevan, y bloquea duplicados en otros especiales', () => {
    const rng = createSeededRng(9702);
    let state = makeState();
    for (const id of ['piedra_eterna', 'piedra_eterna', 'lazo_destino', 'lazo_destino'] as const) {
      const b = buyShopItem(state, id);
      expect(b.ok).toBe(true);
      if (b.ok) state = b.state;
    }

    const male = createPokemonInstance(
      { speciesId: 6, level: 40, gender: 'M', nature: 'Firme', location: 'pc' },
      rng,
    );
    const female = createPokemonInstance(
      { speciesId: 6, level: 40, gender: 'F', nature: 'Modesta', location: 'pc' },
      rng,
    );
    state = { ...state, pokemon: [male, female] };

    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, male.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, female.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // 1. Equipar Piedra Eterna SOLO en la madre (Modesta) y Lazo Destino en el padre
    const eqF = setBreederEquippedSpecialItem(state, 'fuego', zone.id, female.uid, 'piedra_eterna');
    expect(eqF.ok).toBe(true);
    if (!eqF.ok) return;
    state = eqF.state;

    const eqM = setBreederEquippedSpecialItem(state, 'fuego', zone.id, male.uid, 'lazo_destino');
    expect(eqM.ok).toBe(true);
    if (!eqM.ok) return;
    state = eqM.state;

    // No se permite duplicar Lazo Destino en el otro progenitor
    expect(setBreederEquippedSpecialItem(state, 'fuego', zone.id, female.uid, 'lazo_destino').ok).toBe(false);

    // 100 % de los huevos heredan la naturaleza de la madre (Modesta)
    for (let i = 0; i < 40; i += 1) {
      const egg = createEggFromParents(
        male,
        female,
        rng,
        { parentAItem: 'lazo_destino', parentBItem: 'piedra_eterna' },
        state.discoveredSpeciesIds,
      );
      expect(egg.nature).toBe('Modesta');
    }

    // 2. Equipar Piedra Eterna en ambos padres -> 50 % / 50 % entre Firme y Modesta
    const eqM2 = setBreederEquippedSpecialItem(state, 'fuego', zone.id, male.uid, 'piedra_eterna');
    expect(eqM2.ok).toBe(true);
    if (!eqM2.ok) return;
    state = eqM2.state;

    let firmeCount = 0;
    let modestaCount = 0;
    for (let i = 0; i < 100; i += 1) {
      const egg = createEggFromParents(
        male,
        female,
        rng,
        { parentAItem: 'piedra_eterna', parentBItem: 'piedra_eterna' },
        state.discoveredSpeciesIds,
      );
      if (egg.nature === 'Firme') firmeCount += 1;
      else if (egg.nature === 'Modesta') modestaCount += 1;
      else throw new Error(`Naturaleza inesperada con doble Piedra Eterna: ${egg.nature}`);
    }
    expect(firmeCount).toBeGreaterThan(25);
    expect(modestaCount).toBeGreaterThan(25);

    // 3. processBreedingTick usa los objetos de cada progenitor (comprobamos generación real de huevo)
    const tickRes = processBreedingTick(state, 10_000, rng);
    expect(tickRes.eggsCreated).toHaveLength(1);
    expect(['Firme', 'Modesta']).toContain(tickRes.eggsCreated[0].nature);
  });

  it('conserva el objeto equipado en el progenitor al ejecutarse replaceBreederInBreedingZone y autoReplaceBreeders', () => {
    const rng = createSeededRng(9703);
    let state = makeState();
    const b = buyShopItem(state, 'piedra_eterna');
    expect(b.ok).toBe(true);
    if (b.ok) state = b.state;

    const weakDad = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
        nature: 'Firme',
        location: 'pc',
      },
      rng,
    );
    const strongSon = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: 'Alegre',
        location: 'pc',
      },
      rng,
    );
    const swapDad = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: 'Modesta',
        location: 'pc',
      },
      rng,
    );
    state = { ...state, pokemon: [weakDad, strongSon, swapDad] };

    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, weakDad.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreederEquippedSpecialItem(state, 'fuego', zone.id, weakDad.uid, 'piedra_eterna') as { ok: true; state: SaveState }).state;

    // Sustitución manual transfiere Piedra Eterna a swapDad
    const manualSwap = replaceBreederInBreedingZone(state, 'fuego', zone.id, swapDad.uid, weakDad.uid);
    expect(manualSwap.ok).toBe(true);
    if (!manualSwap.ok) return;
    state = manualSwap.state;
    expect(getBreederEquippedSpecialItemId(getHabitatBreedingZones(state.habitats.fuego)[0], swapDad.uid)).toBe('piedra_eterna');

    // Autosustitución desde Rancho transfiere Piedra Eterna a strongSon
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, strongSon.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (updateBreedingZoneOptions(state, 'fuego', zone.id, { autoReplaceBreeders: true }) as { ok: true; state: SaveState }).state;
    const autoRep = applyAutoReplaceBreedersForZone(state, 'fuego', zone.id);
    const zFinal = getHabitatBreedingZones(autoRep.state.habitats.fuego)[0];
    expect(zFinal.breederUids).toContain(strongSon.uid);
    expect(getBreederEquippedSpecialItemId(zFinal, strongSon.uid, autoRep.state.pokemon)).toBe('piedra_eterna');
    expect(getEquippedItemCount(autoRep.state, 'piedra_eterna')).toBe(1);

    // Si retiramos al progenitor dejando el slot vacío (pero sigue habiendo alguien en Rancho/otra plaza),
    // el objeto PERMANECE en el slot y solo vuelve a la Mochila cuando se vacía la Zona de Cría entera.
    const momStay = createPokemonInstance({ speciesId: 6, level: 40, gender: 'F', location: 'pc' }, rng);
    let withMom: SaveState = { ...autoRep.state, pokemon: [...autoRep.state.pokemon, momStay] };
    withMom = (assignPokemonToBreedingZone(withMom, 'fuego', zone.id, momStay.uid, 'breeder') as { ok: true; state: SaveState }).state;
    const retiredMale = movePokemonToPc(withMom, strongSon.uid);
    expect(retiredMale.ok).toBe(true);
    if (!retiredMale.ok) return;
    const zMaleEmpty = getHabitatBreedingZones(retiredMale.state.habitats.fuego)[0];
    expect(getZoneSlotSpecialItems(zMaleEmpty)[0]).toBe('piedra_eterna');
    expect(getEquippedItemCount(retiredMale.state, 'piedra_eterna')).toBe(1);

    // Al retirar también al último Pokémon (vaciando la zona), ahora sí vuelve a la Mochila
    const retiredAll = movePokemonToPc(retiredMale.state, momStay.uid);
    expect(retiredAll.ok).toBe(true);
    if (!retiredAll.ok) return;
    const zEmpty = getHabitatBreedingZones(retiredAll.state.habitats.fuego)[0];
    expect(zEmpty.groupId).toBeNull();
    expect(getZoneSlotSpecialItems(zEmpty)).toEqual([null, null]);
    expect(getEquippedItemCount(retiredAll.state, 'piedra_eterna')).toBe(0);
  });

  it('reubica Huevo Suerte a Entrenamiento de Nivel (×2 XP) y lo devuelve a Mochila al retirar el Pokémon', () => {
    const rng = createSeededRng(9704);
    let state = makeState();
    const b = buyShopItem(state, 'huevo_suerte');
    expect(b.ok).toBe(true);
    if (b.ok) state = b.state;

    const monA = createPokemonInstance({ speciesId: 4, level: 10, gender: 'M', location: 'pc' }, rng);
    const monB = createPokemonInstance({ speciesId: 4, level: 10, gender: 'F', location: 'pc' }, rng);
    state = { ...state, pokemon: [monA, monB] };

    // Rechaza equipar Huevo Suerte en Zona de Cría
    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    state = (assignPokemonToBreedingZone(state, 'fuego', zone.id, monA.uid, 'breeder') as { ok: true; state: SaveState }).state;
    expect(
      setBreederEquippedSpecialItem(
        state,
        'fuego',
        zone.id,
        monA.uid,
        'huevo_suerte' as unknown as 'piedra_eterna',
      ).ok,
    ).toBe(false);

    // En Entrenamiento de Nivel se equipa y da ×2 XP frente a otro sin Huevo Suerte
    state = (assignPokemonToLevelTraining(state, monA.uid) as { ok: true; state: SaveState }).state;
    state = (assignPokemonToLevelTraining(state, monB.uid) as { ok: true; state: SaveState }).state;

    const eq = setTrainingLuckyEgg(state, monA.uid, true);
    expect(eq.ok).toBe(true);
    if (!eq.ok) return;
    state = eq.state;

    expect(getEquippedItemCount(state, 'huevo_suerte')).toBe(1);
    expect(getAvailableItemCount(state, 'huevo_suerte')).toBe(0);
    expect(getItemEquippedLocations(state, 'huevo_suerte')).toHaveLength(1);
    expect(getItemEquippedLocations(state, 'huevo_suerte')[0].kind).toBe('training');

    // No se puede equipar una 2.ª vez si solo tenemos 1 unidad
    expect(setTrainingLuckyEgg(state, monB.uid, true).ok).toBe(false);

    const ticked = processLevelingAndEvolutionTick(state, 200, rng);
    const afterA = ticked.state.pokemon.find((p) => p.uid === monA.uid)!;
    const afterB = ticked.state.pokemon.find((p) => p.uid === monB.uid)!;
    expect(afterA.level + (afterA.xpProgress ?? 0)).toBeGreaterThan(
      afterB.level + (afterB.xpProgress ?? 0),
    );

    // Al retirar al Pokémon de Entrenamiento, Huevo Suerte regresa automáticamente a la Mochila
    const removed = removePokemonFromTraining(ticked.state, monA.uid);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(getEquippedItemCount(removed.state, 'huevo_suerte')).toBe(0);
    expect(getAvailableItemCount(removed.state, 'huevo_suerte')).toBe(1);
  });

  it('convierte los 19 objetos evolutivos a consumibles con precios rebalanceados y migra v0.96.0 de forma idempotente (×3 unidades)', () => {
    expect(EVOLUTION_CONSUMABLE_ITEMS).toHaveLength(19);
    expect(getShopItemById('piedra_fuego')?.priceMoney).toBe(1000);
    expect(getShopItemById('manzana_acida')?.priceMoney).toBe(2500);

    const rng = createSeededRng(9705);
    const base = makeState();
    const dad = createPokemonInstance({ speciesId: 6, level: 40, gender: 'M', location: 'breeding', habitatId: 'fuego' }, rng);
    const fireZone = getHabitatBreedingZones(base.habitats.fuego)[0];

    const legacyV96: SaveState = {
      ...base,
      breedingItemsV2Migrated: undefined,
      pokemon: [dad],
      ownedZoneItems: {
        piedra_fuego: 2,
        piedra_trueno: 1,
        lazo_destino: 1,
        huevo_suerte: 1,
      },
      unlockedItems: ['piedra_fuego', 'piedra_trueno', 'lazo_destino', 'huevo_suerte'],
      habitats: {
        ...base.habitats,
        fuego: {
          ...base.habitats.fuego,
          breedingZones: [
            {
              ...fireZone,
              groupId: 6,
              breederUids: [dad.uid],
              equippedEvolutionItemId: 'piedra_fuego',
              equippedSpecialItemId: 'lazo_destino',
            },
          ],
        },
        agua: {
          ...base.habitats.agua,
          unlocked: true,
          breedingZones: [
            {
              ...getHabitatBreedingZones(base.habitats.agua)[0],
              equippedSpecialItemId: 'huevo_suerte',
            },
          ],
        },
      },
    };

    const migrated = migrateBreedingItemsV2(legacyV96);
    expect(migrated.breedingItemsV2Migrated).toBe(true);
    // 2 Piedras Fuego permanentes -> 6 consumibles; 1 Piedratrueno -> 3 consumibles
    expect(getOwnedConsumableCount(migrated, 'piedra_fuego')).toBe(2 * EVOLUTION_ITEM_MIGRATION_MULTIPLIER);
    expect(getOwnedConsumableCount(migrated, 'piedra_trueno')).toBe(1 * EVOLUTION_ITEM_MIGRATION_MULTIPLIER);
    expect(migrated.ownedZoneItems?.piedra_fuego).toBeUndefined();
    // Lazo Destino se transfiere al progenitor `dad`
    const migratedFireZone = getHabitatBreedingZones(migrated.habitats.fuego)[0];
    expect(migratedFireZone.equippedEvolutionItemId).toBeNull();
    expect(getBreederEquippedSpecialItemId(migratedFireZone, dad.uid)).toBe('lazo_destino');
    // Huevo Suerte se desequipa de Agua y queda 1 libre en Mochila para Entrenamiento
    expect(getOwnedItemCount(migrated, 'huevo_suerte')).toBe(1);
    expect(getAvailableItemCount(migrated, 'huevo_suerte')).toBe(1);

    // Idempotencia: volver a ejecutar no vuelve a multiplicar ×3
    const migratedTwice = migrateBreedingItemsV2(migrated);
    expect(getOwnedConsumableCount(migratedTwice, 'piedra_fuego')).toBe(6);

    // Usar 1 Piedratrueno sobre Pikachu Nv. 30 consume exactamente 1 unidad (3 -> 2) y permite elegir Raichu de Alola
    const pika = createPokemonInstance({ speciesId: 25, level: 30, gender: 'F', location: 'pc' }, rng);
    const withPika: SaveState = { ...migrated, pokemon: [...migrated.pokemon, pika] };
    const targets = getFreeItemEvolutionTargets(withPika, 'piedra_trueno');
    expect(targets[0].options.map((o) => o.targetSpeciesId)).toEqual(expect.arrayContaining([26, 10000]));

    const evolved = applyFreeEvolutionItemToPokemon(withPika, 'piedra_trueno', pika.uid, 10000);
    expect(evolved.ok).toBe(true);
    if (!evolved.ok) return;
    expect(evolved.state.pokemon.find((p) => p.uid === pika.uid)?.speciesId).toBe(10000);
    expect(getOwnedConsumableCount(evolved.state, 'piedra_trueno')).toBe(2);
  });
});
