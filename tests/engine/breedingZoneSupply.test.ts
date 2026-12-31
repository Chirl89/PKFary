import { describe, expect, it } from 'vitest';
import {
  assignPokemonToBreedingZone,
  clearBreedingZone,
  createPokemonInstance,
  createSeededRng,
  findBreedingZone,
  findSupplyTargetForSource,
  getEligibleSupplySourceZones,
  MAX_OFFLINE_DT_SECONDS,
  processLevelingAndEvolutionTick,
  reconcileBreedingZoneAutomation,
  setBreedingZoneSupplySource,
  simulateTick,
  updateBreedingZoneOptions,
  type ActionResult,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { Ivs, SaveState } from '../../src/types';

function unwrap(res: ActionResult<SaveState>): SaveState {
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.state;
}

function makeIvs(val: number): Ivs {
  return { hp: val, atk: val, def: val, spa: val, spd: val, spe: val };
}

function createStateWithHabitats(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    discoveredSpeciesIds: [4, 5, 6, 25, 26, 81, 82, 133, 134, 172],
    habitats: {
      ...base.habitats,
      fuego: { ...base.habitats.fuego, unlocked: true },
      volador: { ...base.habitats.volador, unlocked: true },
      electrico: { ...base.habitats.electrico, unlocked: true },
      agua: { ...base.habitats.agua, unlocked: true },
      normal: { ...base.habitats.normal, unlocked: true },
    },
  };
}

describe('Abastecimiento de pareja 1:1 entre Zonas de Cría y Tope Offline 24 h (Paso 95)', () => {
  it('valida elegibilidad 1:1 (compatibilidad por etapa final, ambos géneros y exclusividad 1:1)', () => {
    const rng = createSeededRng(101);
    let state = createStateWithHabitats();

    // Charmander (#4) en Fuego -> compatible con Volador por Charizard (#6)
    const charM = createPokemonInstance({ speciesId: 4, uid: 'char_m', level: 20, gender: 'M', ivs: makeIvs(15) }, rng);
    const charF = createPokemonInstance({ speciesId: 4, uid: 'char_f', level: 20, gender: 'F', ivs: makeIvs(15) }, rng);
    // Magnemite (#81) sin género en Eléctrico -> NO elegible (no puede producir ♂ y ♀)
    const mag = createPokemonInstance({ speciesId: 81, uid: 'mag_1', level: 20, gender: null, ivs: makeIvs(15) }, rng);

    state = { ...state, pokemon: [charM, charF, mag] };
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'char_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'char_f', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'electrico', 'electrico-zone-1', 'mag_1', 'breeder'));

    // Desde Volador (vacía), Fuego-zone-1 (Charmander -> Charizard) es elegible; Magnemite no
    const eligibleForFlying = getEligibleSupplySourceZones(state, 'volador', 'volador-zone-1');
    expect(eligibleForFlying.map((e) => e.zone.id)).toEqual(['fuego-zone-1']);

    // Enlazamos volador-zone-1 <- fuego-zone-1
    const linkRes = setBreedingZoneSupplySource(state, 'volador', 'volador-zone-1', {
      habitatId: 'fuego',
      zoneId: 'fuego-zone-1',
    });
    expect(linkRes.ok).toBe(true);
    state = unwrap(linkRes);
    expect(findSupplyTargetForSource(state, 'fuego', 'fuego-zone-1')?.zone.id).toBe('volador-zone-1');

    // Enlace estrictamente 1:1: otra zona vacía en Fuego ya no puede elegir fuego-zone-1
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        fuego: {
          ...state.habitats.fuego,
          breedingZones: [
            ...state.habitats.fuego.breedingZones!,
            {
              ...state.habitats.fuego.breedingZones![0],
              id: 'fuego-zone-2',
              groupId: null,
              breederUids: [],
              queueUids: [],
              supplySource: null,
            },
          ],
        },
      },
    };
    const eligibleForFire2 = getEligibleSupplySourceZones(state, 'fuego', 'fuego-zone-2');
    expect(eligibleForFire2).toEqual([]);
  });

  it('envía 1.er ♂ y 1.ª ♀ excedentes sin autoRelease, respeta padres/equipo, excluye Shinies/Favoritos y se auto-desactiva al completar 2/2', () => {
    const rng = createSeededRng(202);
    let state = createStateWithHabitats();

    const pM = createPokemonInstance({ speciesId: 4, uid: 'p_m', level: 20, gender: 'M', ivs: makeIvs(20) }, rng);
    const pF = createPokemonInstance({ speciesId: 4, uid: 'p_f', level: 20, gender: 'F', ivs: makeIvs(20) }, rng);
    const shinyM = createPokemonInstance({ speciesId: 4, uid: 'shiny_m', level: 1, gender: 'M', ivs: makeIvs(10), isShiny: true }, rng);
    const favF = createPokemonInstance({ speciesId: 4, uid: 'fav_f', level: 1, gender: 'F', ivs: makeIvs(10) }, rng);
    favF.isFavorite = true;
    const betterM = createPokemonInstance({ speciesId: 4, uid: 'better_m', level: 1, gender: 'M', ivs: makeIvs(31) }, rng);
    const surplusM = createPokemonInstance({ speciesId: 4, uid: 'surplus_m', level: 1, gender: 'M', ivs: makeIvs(12) }, rng);
    const surplusF = createPokemonInstance({ speciesId: 4, uid: 'surplus_f', level: 1, gender: 'F', ivs: makeIvs(12) }, rng);

    state = { ...state, pokemon: [pM, pF, shinyM, favF, betterM, surplusM, surplusF] };
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'p_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'p_f', 'breeder'));

    // autoRelease = false, autoReplaceBreeders = true
    state = unwrap(
      updateBreedingZoneOptions(state, 'fuego', 'fuego-zone-1', {
        autoRelease: false,
        autoReplaceBreeders: true,
      }),
    );

    // Vinculamos volador-zone-1 <- fuego-zone-1
    state = unwrap(
      setBreedingZoneSupplySource(state, 'volador', 'volador-zone-1', {
        habitatId: 'fuego',
        zoneId: 'fuego-zone-1',
      }),
    );

    // 1) Shiny y Favorito en cola NO se transfieren
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'shiny_m', 'queue'));
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'fav_f', 'queue'));
    expect(findBreedingZone(state, 'volador', 'volador-zone-1')?.breederUids).toEqual([]);
    expect(findBreedingZone(state, 'volador', 'volador-zone-1')?.supplySource).not.toBeNull();

    // 2) better_m (31 IVs) primero sustituye al padre p_m; el antiguo p_m va al hábitat/PC, y NO va better_m a destino
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'better_m', 'queue'));
    expect(findBreedingZone(state, 'fuego', 'fuego-zone-1')?.breederUids).toContain('better_m');
    expect(findBreedingZone(state, 'volador', 'volador-zone-1')?.breederUids).toEqual([]);

    // 3) surplus_m pasa automáticamente a volador-zone-1 (1/2, enlace sigue activo esperando ♀)
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'surplus_m', 'queue'));
    const midTarget = findBreedingZone(state, 'volador', 'volador-zone-1')!;
    expect(midTarget.breederUids).toEqual(['surplus_m']);
    expect(midTarget.supplySource).not.toBeNull();

    // 4) surplus_f completa 2/2 en volador-zone-1 y auto-desactiva supplySource
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'surplus_f', 'queue'));
    const fullTarget = findBreedingZone(state, 'volador', 'volador-zone-1')!;
    expect(fullTarget.breederUids).toEqual(['surplus_m', 'surplus_f']);
    expect(fullTarget.supplySource).toBeNull();
    // Shiny y Favorito siguen a salvo en el Rancho origen
    expect(findBreedingZone(state, 'fuego', 'fuego-zone-1')?.queueUids).toEqual(['shiny_m', 'fav_f']);
  });

  it('Opción A bebés: retiene a Pichu en Rancho mientras sea bebé y lo transfiere automáticamente al evolucionar a Pikachu', () => {
    const rng = createSeededRng(303);
    let state = createStateWithHabitats();

    const pikaM = createPokemonInstance({ speciesId: 25, uid: 'pika_m', level: 20, gender: 'M', ivs: makeIvs(20) }, rng);
    const pikaF = createPokemonInstance({ speciesId: 25, uid: 'pika_f', level: 20, gender: 'F', ivs: makeIvs(20) }, rng);
    const pichuM = createPokemonInstance({ speciesId: 172, uid: 'pichu_m', level: 1, gender: 'M', ivs: makeIvs(15) }, rng);

    state = { ...state, pokemon: [pikaM, pikaF, pichuM] };
    state = unwrap(assignPokemonToBreedingZone(state, 'electrico', 'electrico-zone-1', 'pika_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'electrico', 'electrico-zone-1', 'pika_f', 'breeder'));
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        electrico: {
          ...state.habitats.electrico,
          breedingZones: [
            ...state.habitats.electrico.breedingZones!,
            {
              ...state.habitats.electrico.breedingZones![0],
              id: 'electrico-zone-2',
              groupId: null,
              breederUids: [],
              queueUids: [],
              supplySource: null,
            },
          ],
        },
      },
    };
    const linkRes = setBreedingZoneSupplySource(state, 'electrico', 'electrico-zone-2', {
      habitatId: 'electrico',
      zoneId: 'electrico-zone-1',
    });
    expect(linkRes.ok).toBe(true);
    state = unwrap(linkRes);

    // Metemos al bebé Pichu en el Rancho origen -> NO se transfiere mientras sea bebé
    state = unwrap(assignPokemonToBreedingZone(state, 'electrico', 'electrico-zone-1', 'pichu_m', 'queue'));
    expect(findBreedingZone(state, 'electrico', 'electrico-zone-2')?.breederUids).toEqual([]);
    expect(findBreedingZone(state, 'electrico', 'electrico-zone-1')?.queueUids).toContain('pichu_m');

    // Avanzamos el tiempo de crecimiento de bebés (30 min = 1800s para tier normal) -> Pichu evoluciona a Pikachu y se transfiere
    const evoRes = processLevelingAndEvolutionTick(state, 3600);
    const evolvedMon = evoRes.state.pokemon.find((p) => p.uid === 'pichu_m')!;
    expect(evolvedMon.speciesId).toBe(25);
    expect(findBreedingZone(evoRes.state, 'electrico', 'electrico-zone-2')?.breederUids).toEqual(['pichu_m']);
  });

  it('auto-desactiva el enlace al asignar manualmente en destino o al vaciar la zona origen', () => {
    const rng = createSeededRng(404);
    let state = createStateWithHabitats();

    const charM = createPokemonInstance({ speciesId: 4, uid: 'c_m', level: 20, gender: 'M', ivs: makeIvs(15) }, rng);
    const charF = createPokemonInstance({ speciesId: 4, uid: 'c_f', level: 20, gender: 'F', ivs: makeIvs(15) }, rng);
    const manual = createPokemonInstance({ speciesId: 4, uid: 'manual_m', level: 15, gender: 'M', ivs: makeIvs(15) }, rng);

    state = { ...state, pokemon: [charM, charF, manual] };
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'c_m', 'breeder'));
    state = unwrap(assignPokemonToBreedingZone(state, 'fuego', 'fuego-zone-1', 'c_f', 'breeder'));
    state = unwrap(
      setBreedingZoneSupplySource(state, 'volador', 'volador-zone-1', {
        habitatId: 'fuego',
        zoneId: 'fuego-zone-1',
      }),
    );

    // 1) Asignar a mano en destino desactiva supplySource
    const afterManual = unwrap(
      assignPokemonToBreedingZone(state, 'volador', 'volador-zone-1', 'manual_m', 'breeder'),
    );
    expect(findBreedingZone(afterManual, 'volador', 'volador-zone-1')?.supplySource).toBeNull();

    // 2) Vaciar la zona origen también desactiva supplySource en destino
    const afterClear = unwrap(clearBreedingZone(state, 'fuego', 'fuego-zone-1'));
    expect(findBreedingZone(afterClear, 'volador', 'volador-zone-1')?.supplySource).toBeNull();
    expect(reconcileBreedingZoneAutomation(afterClear, 'fuego', 'fuego-zone-1')).toBe(afterClear);
  });

  it('amplía MAX_OFFLINE_DT_SECONDS a 24 h (86.400 s) y simula 24 h completas sin clamping', () => {
    expect(MAX_OFFLINE_DT_SECONDS).toBe(86_400);
    const state = createStateWithHabitats();
    const res24 = simulateTick(state, 86_400, createSeededRng(505));
    expect(res24.wasClamped).toBe(false);
    expect(res24.elapsedSeconds).toBe(86_400);

    const res30 = simulateTick(state, 30 * 3600, createSeededRng(505));
    expect(res30.wasClamped).toBe(true);
    expect(res30.elapsedSeconds).toBe(86_400);
  });
});
