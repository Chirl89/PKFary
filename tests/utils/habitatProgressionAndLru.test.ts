import { describe, expect, it } from 'vitest';
import { getIllustratedCollisionMask } from '../../src/data/habitatCollisions';
import {
  assignPokemonToBreedingZone,
  createPokemonInstance,
  createSeededRng,
  getBreedingTargetsForPokemon,
  getGroupActiveBreedingZones,
  movePokemonToPc,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';
import { pickSpacedSpawnTiles } from '../../src/utils/habitatShowcase';
import { LruCache } from '../../src/utils/lruCache';

describe('LruCache', () => {
  it('desaloja la entrada menos usada recientemente y dispara onEvict', () => {
    const evicted: Array<[string, number]> = [];
    const cache = new LruCache<string, number>(3, (k, v) => evicted.push([k, v]));

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.size).toBe(3);

    // Refrescar 'a' para que 'b' pase a ser el más antiguo
    expect(cache.get('a')).toBe(1);
    cache.set('d', 4);

    expect(cache.size).toBe(3);
    expect(cache.has('b')).toBe(false);
    expect(cache.has('a')).toBe(true);
    expect(cache.has('c')).toBe(true);
    expect(cache.has('d')).toBe(true);
    expect(evicted).toEqual([['b', 2]]);

    cache.clear();
    expect(cache.size).toBe(0);
    expect(evicted).toHaveLength(4);
  });
});

describe('pickSpacedSpawnTiles', () => {
  it('distribuye hasta 40 Pokémon sin casillas duplicadas en el mapa completo', () => {
    const baseMask = getIllustratedCollisionMask('planta');
    expect(baseMask).not.toBeNull();
    if (!baseMask) return;

    const occupied = new Set<string>();
    const tiles = pickSpacedSpawnTiles(baseMask.walkable, occupied, 40, 12345);

    expect(tiles).toHaveLength(40);
    const uniqueKeys = new Set(tiles.map((t) => `${t.col},${t.row}`));
    expect(uniqueKeys.size).toBe(40);
  });
});

describe('getBreedingTargetsForPokemon y getGroupActiveBreedingZones', () => {
  it('lista hábitats compatibles con slots libres y soporta Ditto en zonas ocupadas', () => {
    const rng = createSeededRng(777);
    let state: SaveState = createInitialSaveState('fuego');
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        volador: { ...state.habitats.volador, unlocked: true },
      },
    };

    const charizardM = createPokemonInstance(
      { speciesId: 6, level: 40, gender: 'M', location: 'pc' },
      rng,
    );
    const charizardM2 = createPokemonInstance(
      { speciesId: 6, level: 42, gender: 'M', location: 'pc' },
      rng,
    );
    const ditto = createPokemonInstance(
      { speciesId: 132, level: 25, gender: null, location: 'pc' },
      rng,
    );

    state = { ...state, pokemon: [charizardM, charizardM2, ditto] };

    // Antes de asignar nada, Charizard (Fuego/Volador) ve Fuego y Volador con 1/1 zonas vacías
    const targetsBefore = getBreedingTargetsForPokemon(state, charizardM);
    expect(targetsBefore.map((t) => t.habitatId).sort()).toEqual(['fuego', 'volador']);
    expect(targetsBefore[0].freeZonesCount).toBe(1);
    expect(targetsBefore[0].zones[0].canAssignAsBreeder).toBe(true);
    expect(targetsBefore[0].zones[0].breederFreeSlots).toBe(2);

    // Ditto no tiene zonas ocupadas todavía
    expect(getBreedingTargetsForPokemon(state, ditto)).toHaveLength(0);

    // Enviamos Charizard ♂ a Fuego · Zona #1
    const assignRes = assignPokemonToBreedingZone(
      state,
      'fuego',
      'fuego-zone-1',
      charizardM.uid,
      'breeder',
    );
    expect(assignRes.ok).toBe(true);
    if (!assignRes.ok) return;
    state = assignRes.state;

    // Resumen de zonas activas del grupo Charizard (#6)
    const activeZones = getGroupActiveBreedingZones(state, 6);
    expect(activeZones).toHaveLength(1);
    expect(activeZones[0].habitatId).toBe('fuego');
    expect(activeZones[0].breederCount).toBe(1);

    // Otro Charizard ♂ no puede entrar como pareja en Fuego Zona #1 (mismo género), sí en cola o en Volador
    const targetsM2 = getBreedingTargetsForPokemon(state, charizardM2);
    const fuegoTarget = targetsM2.find((t) => t.habitatId === 'fuego');
    expect(fuegoTarget?.zones[0].canAssignAsBreeder).toBe(false);
    expect(fuegoTarget?.zones[0].canAssignAsQueue).toBe(true);
    expect(fuegoTarget?.zones[0].breederFreeSlots).toBe(1);

    // Ahora Ditto sí puede entrar en Fuego · Zona #1 como pareja (no como cola)
    const dittoTargets = getBreedingTargetsForPokemon(state, ditto);
    expect(dittoTargets).toHaveLength(1);
    expect(dittoTargets[0].habitatId).toBe('fuego');
    expect(dittoTargets[0].zones[0].canAssignAsBreeder).toBe(true);
    expect(dittoTargets[0].zones[0].canAssignAsQueue).toBe(false);

    // Al devolver el último Pokémon de la Zona de Cría al PC, la zona queda libre (groupId === null)
    const backRes = movePokemonToPc(state, charizardM.uid);
    expect(backRes.ok).toBe(true);
    if (!backRes.ok) return;
    expect(backRes.state.habitats.fuego.breedingZones?.[0].groupId).toBeNull();
    expect(getGroupActiveBreedingZones(backRes.state, 6)).toHaveLength(0);
  });
});
