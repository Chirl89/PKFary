import { describe, expect, it } from 'vitest';
import {
  assignFamilyToBreedingZone,
  assignPokemonToBreedingZone,
  canMemberBelongToZoneGroup,
  createPokemonInstance,
  createSeededRng,
  evaluateBreedingZoneStatus,
  findBreedingZone,
  findMateSearchInfoForGroup,
  getBreedingTargetsForPokemon,
  getEligibleSupplySourceZones,
  type ActionResult,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { Ivs, SaveState } from '../../src/types';

function unwrap<T>(res: ActionResult<T>): T {
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.state;
}

function makeIvs(val: number): Ivs {
  return { hp: val, atk: val, def: val, spa: val, spd: val, spe: val };
}

function createBaseState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    discoveredSpeciesIds: [29, 32, 128, 282, 475],
    habitats: {
      ...base.habitats,
      veneno: { ...base.habitats.veneno, unlocked: true },
      tierra: { ...base.habitats.tierra, unlocked: true },
      normal: { ...base.habitats.normal, unlocked: true },
      lucha: { ...base.habitats.lucha, unlocked: true },
      psiquico: { ...base.habitats.psiquico, unlocked: true },
      hada: { ...base.habitats.hada, unlocked: true },
    },
  };
}

describe('Cría cruzada en Zonas de Cría (Nidoran♂/♀ y parejas cruzadas)', () => {
  it('permite asignar Nidoran♂ y Nidoran♀ a la misma Zona de Cría (directo y con best_pair)', () => {
    const rng = createSeededRng(701);
    let state = createBaseState();

    const nidoM = createPokemonInstance(
      { speciesId: 32, uid: 'nido_m', level: 10, gender: 'M', ivs: makeIvs(20), location: 'pc' },
      rng,
    );
    const nidoF = createPokemonInstance(
      { speciesId: 29, uid: 'nido_f', level: 10, gender: 'F', ivs: makeIvs(22), location: 'pc' },
      rng,
    );
    const extraM = createPokemonInstance(
      { speciesId: 32, uid: 'nido_m2', level: 5, gender: 'M', ivs: makeIvs(10), location: 'pc' },
      rng,
    );
    const extraF = createPokemonInstance(
      { speciesId: 29, uid: 'nido_f2', level: 5, gender: 'F', ivs: makeIvs(10), location: 'pc' },
      rng,
    );

    // canMemberBelongToZoneGroup reconoce ambas direcciones cruzadas
    expect(canMemberBelongToZoneGroup(nidoF, 34)).toBe(true);
    expect(canMemberBelongToZoneGroup(nidoM, 31)).toBe(true);

    // 1. Asignación manual paso a paso
    state = { ...state, pokemon: [nidoM, nidoF] };
    state = unwrap(assignPokemonToBreedingZone(state, 'veneno', 'veneno-zone-1', 'nido_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'veneno', 'veneno-zone-1', 'nido_f', 'breeder'));

    const zone = findBreedingZone(state, 'veneno', 'veneno-zone-1')!;
    expect(zone.breederUids).toEqual(['nido_m', 'nido_f']);
    const status = evaluateBreedingZoneStatus(state, 'veneno', zone);
    expect(status.hasValidPair).toBe(true);

    // 2. Asignación con assignFamilyToBreedingZone (best_pair) desde PC
    const freshState: SaveState = {
      ...createBaseState(),
      pokemon: [nidoM, nidoF, extraM, extraF],
    };
    const outcome = unwrap(
      assignFamilyToBreedingZone(freshState, 'veneno', 'veneno-zone-1', 34, {
        mode: 'best_pair',
        overflowAction: 'to_queue',
      }),
    );
    expect(outcome.assignedBreeders).toBe(2);
    // Solo el excedente del grupo seleccionado (Nidoking/Nidoran♂) entra en overflow; extraF sigue en PC
    expect(outcome.assignedQueue).toBe(1);
    const assignedZone = findBreedingZone(outcome.state, 'veneno', 'veneno-zone-1')!;
    expect(assignedZone.breederUids).toEqual(['nido_m', 'nido_f']);
    expect(assignedZone.queueUids).toEqual(['nido_m2']);
    expect(outcome.state.pokemon.find((p) => p.uid === 'nido_f2')?.location).toBe('pc');
  });

  it('muestra la Zona de Cría ocupada de Gallade (Lucha) como destino válido para Gardevoir (Psíquico/Hada)', () => {
    const rng = createSeededRng(702);
    let state = createBaseState();

    const gallade = createPokemonInstance(
      { speciesId: 475, uid: 'gallade_m', level: 30, gender: 'M', ivs: makeIvs(25), location: 'pc' },
      rng,
    );
    const gardevoir = createPokemonInstance(
      { speciesId: 282, uid: 'gardevoir_f', level: 30, gender: 'F', ivs: makeIvs(25), location: 'pc' },
      rng,
    );

    state = { ...state, pokemon: [gallade, gardevoir] };
    state = unwrap(assignPokemonToBreedingZone(state, 'lucha', 'lucha-zone-1', 'gallade_m', 'breeder'));

    const targets = getBreedingTargetsForPokemon(state, gardevoir);
    const luchaTarget = targets.find((t) => t.habitatId === 'lucha');
    expect(luchaTarget).toBeDefined();
    expect(luchaTarget?.freeZonesCount).toBe(0);
    expect(luchaTarget?.zones.map((z) => z.zoneId)).toEqual(['lucha-zone-1']);
    expect(luchaTarget?.zones[0].canAssignAsBreeder).toBe(true);

    // También funciona con assignFamilyToBreedingZone(best_pair) directamente en Hábitat Lucha
    const fresh: SaveState = { ...createBaseState(), pokemon: [gallade, gardevoir] };
    const outcome = unwrap(
      assignFamilyToBreedingZone(fresh, 'lucha', 'lucha-zone-1', 475, {
        mode: 'best_pair',
        overflowAction: 'leave_pc',
      }),
    );
    expect(outcome.assignedBreeders).toBe(2);
    expect(findBreedingZone(outcome.state, 'lucha', 'lucha-zone-1')?.breederUids).toEqual([
      'gallade_m',
      'gardevoir_f',
    ]);
  });

  it('apunta a la especie contraparte en findMateSearchInfoForGroup para parejas cruzadas', () => {
    const rng = createSeededRng(703);
    const base = createBaseState();

    const nidoM = createPokemonInstance(
      { speciesId: 32, uid: 'nido_m', level: 10, gender: 'M', ivs: makeIvs(15) },
      rng,
    );
    const stateOnlyMale: SaveState = { ...base, pokemon: [nidoM] };
    const infoForFemale = findMateSearchInfoForGroup(stateOnlyMale, 34);
    expect(infoForFemale).not.toBeNull();
    expect(infoForFemale?.missingGender).toBe('F');
    expect(infoForFemale?.targetWildSpeciesIds).toContain(29);
    expect(infoForFemale?.targetWildSpeciesIds).not.toContain(32);

    const nidoF = createPokemonInstance(
      { speciesId: 29, uid: 'nido_f', level: 10, gender: 'F', ivs: makeIvs(15) },
      rng,
    );
    const stateOnlyFemale: SaveState = { ...base, pokemon: [nidoF] };
    const infoForMale = findMateSearchInfoForGroup(stateOnlyFemale, 31);
    expect(infoForMale).not.toBeNull();
    expect(infoForMale?.missingGender).toBe('M');
    expect(infoForMale?.targetWildSpeciesIds).toContain(32);
    expect(infoForMale?.targetWildSpeciesIds).not.toContain(29);
  });

  it('habilita el abastecimiento 1:1 en especies cruzadas solo cuando ambos lados están desbloqueados por región', () => {
    const rng = createSeededRng(704);
    let state = createBaseState();

    const nidoM = createPokemonInstance(
      { speciesId: 32, uid: 'nido_m', level: 10, gender: 'M', ivs: makeIvs(15) },
      rng,
    );
    const nidoF = createPokemonInstance(
      { speciesId: 29, uid: 'nido_f', level: 10, gender: 'F', ivs: makeIvs(15) },
      rng,
    );
    const tauros = createPokemonInstance(
      { speciesId: 128, uid: 'tauros_m', level: 20, gender: 'M', ivs: makeIvs(15) },
      rng,
    );

    state = { ...state, pokemon: [nidoM, nidoF, tauros] };
    state = unwrap(assignPokemonToBreedingZone(state, 'veneno', 'veneno-zone-1', 'nido_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'veneno', 'veneno-zone-1', 'nido_f', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'normal', 'normal-zone-1', 'tauros_m', 'breeder'));

    // Nidoking/Nidoqueen están ambos en Kanto -> elegible para abastecer Tierra
    const eligibleForGround = getEligibleSupplySourceZones(state, 'tierra', 'tierra-zone-1');
    expect(eligibleForGround.map((e) => e.zone.id)).toEqual(['veneno-zone-1']);

    // Tauros está en Kanto pero Miltank es de Johto (aún bloqueada) -> NO elegible en Kanto
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        normal: {
          ...state.habitats.normal,
          breedingZones: [
            ...state.habitats.normal.breedingZones!,
            {
              ...state.habitats.normal.breedingZones![0],
              id: 'normal-zone-2',
              groupId: null,
              breederUids: [],
              queueUids: [],
              supplySource: null,
            },
          ],
        },
      },
    };
    const eligibleForNormal2 = getEligibleSupplySourceZones(state, 'normal', 'normal-zone-2');
    expect(eligibleForNormal2).toEqual([]);
  });
});
