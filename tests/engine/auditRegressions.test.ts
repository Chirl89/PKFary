import { describe, expect, it } from 'vitest';
import {
  areBreedersCompatible,
  assignPokemonToBreedingZone,
  calculateVisitorCaptureReward,
  chooseEvolutionBranch,
  createPokemonInstance,
  createSeededRng,
  drainPendingAutoReleaseToHabitats,
  enforceAutoReleaseForBreedingZone,
  evaluateBreedingZoneStatus,
  getBreederEquippedSpecialItemId,
  getBreedingTargetsForPokemon,
  processBreedingTick,
  replaceBreederInBreedingZone,
  setBreedingZoneEquippedItem,
  updateGlobalBreedingSettings,
} from '../../src/engine';
import {
  createInitialSaveState,
  exportSaveJson,
  importSaveJson,
} from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function makeUnlockedState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    money: 500_000,
    specialPoints: 500,
    habitats: {
      ...base.habitats,
      planta: { ...base.habitats.planta, unlocked: true, capacity: 6 },
      fuego: { ...base.habitats.fuego, unlocked: true, capacity: 6 },
      agua: { ...base.habitats.agua, unlocked: true, capacity: 6 },
      veneno: { ...base.habitats.veneno, unlocked: true, capacity: 6 },
      tierra: { ...base.habitats.tierra, unlocked: true, capacity: 6 },
      psiquico: { ...base.habitats.psiquico, unlocked: true, capacity: 6 },
      normal: { ...base.habitats.normal, unlocked: true, capacity: 6 },
      electrico: { ...base.habitats.electrico, unlocked: true, capacity: 6 },
    },
  };
}

describe('Regresiones de auditoría v0.68.1', () => {
  it('drainPendingAutoReleaseToHabitats respeta autoRelease heredado de Global', () => {
    const rng = createSeededRng(101);
    let state = makeUnlockedState();
    state = updateGlobalBreedingSettings(state, { autoRelease: true });

    const zoneId = state.habitats.planta.breedingZones![0].id;
    const filler1 = createPokemonInstance(
      { speciesId: 1, level: 5, gender: 'M', location: 'habitat', habitatId: 'planta' },
      rng,
    );
    const pendingMon = {
      ...createPokemonInstance(
        { speciesId: 3, level: 36, gender: 'M', location: 'evaluation' },
        rng,
      ),
      habitatId: 'planta' as const,
      breedingZoneId: zoneId,
      pendingAutoRelease: true,
    };

    state = {
      ...state,
      pokemon: [filler1, pendingMon],
      habitats: {
        ...state.habitats,
        planta: {
          ...state.habitats.planta,
          capacity: 6,
          pokemonUids: [filler1.uid],
          breedingZones: state.habitats.planta.breedingZones!.map((z) =>
            z.id === zoneId
              ? { ...z, groupId: 3, useCustomSettings: false, autoRelease: false, queueUids: [pendingMon.uid] }
              : z,
          ),
        },
      },
    };

    const drained = drainPendingAutoReleaseToHabitats(state, ['planta']);
    const moved = drained.pokemon.find((p) => p.uid === pendingMon.uid);
    expect(moved?.location).toBe('habitat');
    expect(moved?.habitatId).toBe('planta');
    expect(moved?.pendingAutoRelease).toBeFalsy();
  });

  it('cría cruzada (Nidoking ♂ + Nidoqueen ♀) es compatible en areBreedersCompatible y evaluateBreedingZoneStatus', () => {
    const rng = createSeededRng(202);
    let state = makeUnlockedState();
    const nidoking = createPokemonInstance({ speciesId: 34, level: 40, gender: 'M', location: 'pc' }, rng);
    const nidoqueen = createPokemonInstance({ speciesId: 31, level: 40, gender: 'F', location: 'pc' }, rng);

    expect(areBreedersCompatible(nidoking, nidoqueen)).toBe(true);

    const zoneId = state.habitats.veneno.breedingZones![0].id;
    state = { ...state, pokemon: [nidoking, nidoqueen] };
    const r1 = assignPokemonToBreedingZone(state, 'veneno', zoneId, nidoking.uid, 'breeder');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const r2 = assignPokemonToBreedingZone(r1.state, 'veneno', zoneId, nidoqueen.uid, 'breeder');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;

    const zone = r2.state.habitats.veneno.breedingZones!.find((z) => z.id === zoneId)!;
    const status = evaluateBreedingZoneStatus(r2.state, 'veneno', zone);
    expect(status.hasValidPair).toBe(true);
    expect(status.isNaturalPair).toBe(true);
    expect(status.phase).toBe('affinity');
  });

  it('no pausa falsamente con waiting_evolution cuando hay 3 Shinies pre-evolucionados en cola de 5', () => {
    const rng = createSeededRng(303);
    let state = makeUnlockedState();
    const zoneId = state.habitats.planta.breedingZones![0].id;
    const dad = {
      ...createPokemonInstance({ speciesId: 3, level: 40, gender: 'M', location: 'breeding', habitatId: 'planta' }, rng),
      breedingZoneId: zoneId,
    };
    const mom = {
      ...createPokemonInstance({ speciesId: 3, level: 40, gender: 'F', location: 'breeding', habitatId: 'planta' }, rng),
      breedingZoneId: zoneId,
    };
    const shinyBabies = [0, 1, 2].map(() => ({
      ...createPokemonInstance(
        { speciesId: 1, level: 5, gender: 'M', isShiny: true, location: 'evaluation', habitatId: 'planta' },
        rng,
      ),
      breedingZoneId: zoneId,
    }));

    state = {
      ...state,
      pokemon: [dad, mom, ...shinyBabies],
      habitats: {
        ...state.habitats,
        planta: {
          ...state.habitats.planta,
          breedingZones: state.habitats.planta.breedingZones!.map((z) =>
            z.id === zoneId
              ? {
                  ...z,
                  groupId: 3,
                  breederUids: [dad.uid, mom.uid],
                  queueUids: shinyBabies.map((b) => b.uid),
                  useCustomSettings: true,
                  autoRelease: true,
                  autoReleaseShinies: false,
                  autoReleaseFinalStageOnly: true,
                }
              : z,
          ),
        },
      },
    };

    const zone = state.habitats.planta.breedingZones!.find((z) => z.id === zoneId)!;
    const status = evaluateBreedingZoneStatus(state, 'planta', zone);
    expect(status.pauseReason).toBeNull();
  });

  it('Legendarios se pueden enviar a Zona de Cría desde PC y último macho/hembra nunca se autosueltan', () => {
    const rng = createSeededRng(404);
    let state = makeUnlockedState();
    const mewtwo = createPokemonInstance({ speciesId: 150, level: 70, gender: null, location: 'pc' }, rng);
    const targets = getBreedingTargetsForPokemon(state, mewtwo);
    expect(targets.some((t) => t.habitatId === 'psiquico')).toBe(true);

    // Última hembra en cola nunca se autosuelta aunque autoReleaseKeepUpgrades sea false
    const zoneId = state.habitats.fuego.breedingZones![0].id;
    const dad = {
      ...createPokemonInstance({ speciesId: 6, level: 50, gender: 'M', location: 'breeding', habitatId: 'fuego' }, rng),
      breedingZoneId: zoneId,
    };
    const ditto = {
      ...createPokemonInstance({ speciesId: 132, level: 20, gender: null, location: 'breeding', habitatId: 'fuego' }, rng),
      breedingZoneId: zoneId,
    };
    const onlyFemale = {
      ...createPokemonInstance({ speciesId: 6, level: 36, gender: 'F', location: 'evaluation', habitatId: 'fuego' }, rng),
      breedingZoneId: zoneId,
    };
    const extraMale = {
      ...createPokemonInstance({ speciesId: 6, level: 36, gender: 'M', location: 'evaluation', habitatId: 'fuego' }, rng),
      breedingZoneId: zoneId,
    };

    state = {
      ...state,
      pokemon: [dad, ditto, onlyFemale, extraMale],
      habitats: {
        ...state.habitats,
        fuego: {
          ...state.habitats.fuego,
          breedingZones: state.habitats.fuego.breedingZones!.map((z) =>
            z.id === zoneId
              ? {
                  ...z,
                  groupId: 6,
                  breederUids: [dad.uid, ditto.uid],
                  queueUids: [onlyFemale.uid, extraMale.uid],
                  useCustomSettings: true,
                  autoRelease: true,
                  autoReleaseKeepUpgrades: false,
                  autoReleaseFinalStageOnly: false,
                }
              : z,
          ),
        },
      },
    };

    const res = enforceAutoReleaseForBreedingZone(state, 'fuego', zoneId);
    const femaleAfter = res.state.pokemon.find((p) => p.uid === onlyFemale.uid);
    const maleAfter = res.state.pokemon.find((p) => p.uid === extraMale.uid);
    expect(femaleAfter?.location).toBe('evaluation');
    expect(maleAfter?.location).toBe('habitat');
  });

  it('chooseEvolutionBranch actualiza zone.groupId en Zona de Cría v2', () => {
    const rng = createSeededRng(505);
    let state = makeUnlockedState();
    const zoneId = state.habitats.normal.breedingZones![0].id;
    const eevee = {
      ...createPokemonInstance({ speciesId: 133, level: 30, gender: 'M', location: 'breeding' }, rng),
      habitatId: 'normal' as const,
      breedingZoneId: zoneId,
    };

    state = {
      ...state,
      pokemon: [eevee],
      habitats: {
        ...state.habitats,
        normal: {
          ...state.habitats.normal,
          breedingZones: state.habitats.normal.breedingZones!.map((z) =>
            z.id === zoneId ? { ...z, groupId: 133, breederUids: [eevee.uid] } : z,
          ),
        },
      },
    };

    const evoRes = chooseEvolutionBranch(state, eevee.uid, 134); // Vaporeon
    expect(evoRes.ok).toBe(true);
    if (!evoRes.ok) return;
    const updatedZone = evoRes.state.habitats.normal.breedingZones!.find((z) => z.id === zoneId)!;
    expect(updatedZone.groupId).toBe(134);
  });

  it('preserva excedente de dt en breedingEngine, objetos en replaceBreederInBreedingZone y no-op en assignPokemonToBreedingZone', () => {
    const rng = createSeededRng(606);
    let state = makeUnlockedState();
    state = { ...state, ownedZoneItems: { lazo_destino: 1 } };

    const zoneId = state.habitats.bicho.breedingZones![0].id;
    const dad1 = createPokemonInstance({ speciesId: 12, level: 30, gender: 'M', location: 'pc' }, rng);
    const dad2 = createPokemonInstance({ speciesId: 12, level: 35, gender: 'M', location: 'pc' }, rng);
    const mom = createPokemonInstance({ speciesId: 12, level: 30, gender: 'F', location: 'pc' }, rng);

    state = { ...state, pokemon: [dad1, dad2, mom] };
    const a1 = assignPokemonToBreedingZone(state, 'bicho', zoneId, dad1.uid, 'breeder');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;

    const eq = setBreedingZoneEquippedItem(a1.state, 'bicho', zoneId, 'lazo_destino');
    expect(eq.ok).toBe(true);
    if (!eq.ok) return;

    // Sustituir el único reproductor no debe desequipar Lazo Destino (se transfiere al sustituto)
    const rep = replaceBreederInBreedingZone(eq.state, 'bicho', zoneId, dad2.uid, dad1.uid);
    expect(rep.ok).toBe(true);
    if (!rep.ok) return;
    const zAfterSwap = rep.state.habitats.bicho.breedingZones!.find((z) => z.id === zoneId)!;
    expect(getBreederEquippedSpecialItemId(zAfterSwap, dad2.uid)).toBe('lazo_destino');

    // Añadir madre y probar conservación de excedente dt + no-op al reasignar el mismo rol
    const a2 = assignPokemonToBreedingZone(rep.state, 'bicho', zoneId, mom.uid, 'breeder');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;

    const tick1 = processBreedingTick(a2.state, 1155, rng); // 1125 s ciclo fast + 30 s sobrantes
    expect(tick1.eggsCreated.length).toBe(1);
    const zAfterEgg = tick1.state.habitats.bicho.breedingZones!.find((z) => z.id === zoneId)!;
    expect(zAfterEgg.breedingProgress).toBe(30);
    expect(zAfterEgg.affinityEstablished).toBe(true);

    const noop = assignPokemonToBreedingZone(tick1.state, 'bicho', zoneId, mom.uid, 'breeder');
    expect(noop.ok).toBe(true);
    if (!noop.ok) return;
    const zAfterNoop = noop.state.habitats.bicho.breedingZones!.find((z) => z.id === zoneId)!;
    expect(zAfterNoop.breedingProgress).toBe(30);
    expect(zAfterNoop.affinityEstablished).toBe(true);
  });

  it('calculateVisitorCaptureReward trata igual todas las naturalezas/habilidades y exportSaveJson soporta formato compacto', () => {
    const rng = createSeededRng(707);
    const caterpieModest = createPokemonInstance(
      {
        speciesId: 10,
        level: 5,
        nature: 'Modesta',
        ability: 'Polvo Escudo',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    const caterpieAdamant = createPokemonInstance(
      {
        speciesId: 10,
        level: 5,
        nature: 'Firme',
        ability: 'Fuga',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    expect(calculateVisitorCaptureReward(caterpieModest).money).toBe(
      calculateVisitorCaptureReward(caterpieAdamant).money,
    );

    const state = makeUnlockedState();
    const compact = exportSaveJson(state, { preserveUpdatedAt: true, compact: true });
    const pretty = exportSaveJson(state, { preserveUpdatedAt: true });
    expect(compact.includes('\n')).toBe(false);
    expect(compact.length).toBeLessThan(pretty.length);
    const imported = importSaveJson(compact);
    expect(imported.ok).toBe(true);
  });
});
