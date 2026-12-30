import { describe, expect, it } from 'vitest';
import {
  addPokemonToBattleTeam,
  applyAutoReplaceBreedersForZone,
  assignPokemonToBreedingZone,
  assignPokemonToHabitat,
  BREEDING_XP_RATE_FACTOR,
  calculatePokemonBattleStats,
  createPokemonInstance,
  enforceAutoReleaseForBreedingZone,
  executeBulkSendPcToHabitats,
  getBattleTeamUids,
  HABITAT_XP_RATE_FACTOR,
  isPokemonProtectedFromHabitat,
  MAX_BATTLE_TEAM_SIZE,
  moveBattleTeamMember,
  previewBulkSendPcToHabitats,
  processLevelingAndEvolutionTick,
  releasePokemon,
  removePokemonFromBattleTeam,
  swapBattleTeamMembers,
  togglePokemonFavorite,
  updateBreedingZoneOptions,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function makeMon(
  speciesId: number,
  overrides: Partial<Parameters<typeof createPokemonInstance>[0]> = {},
) {
  return createPokemonInstance({
    speciesId,
    level: 10,
    gender: 'M',
    ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
    isShiny: false,
    location: 'pc',
    habitatId: null,
    ...overrides,
  });
}

describe('Favoritos, Equipo de Combate y XP 0,1x (Paso 78)', () => {
  it('permite marcar/desmarcar Favorito en ubicaciones protegidas y bloquea su envío a hábitat o liberación', () => {
    const mon = makeMon(10); // Caterpie (Bicho)
    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [mon],
      discoveredSpeciesIds: [10],
    };

    const favRes = togglePokemonFavorite(state, mon.uid);
    expect(favRes.ok).toBe(true);
    if (!favRes.ok) return;
    state = favRes.state;
    expect(state.pokemon[0].isFavorite).toBe(true);
    expect(isPokemonProtectedFromHabitat(state, state.pokemon[0])).toBe(true);

    // Bloquea envío manual a hábitat
    const habRes = assignPokemonToHabitat(state, mon.uid, 'bicho');
    expect(habRes.ok).toBe(false);

    // Bloquea liberación manual
    const relRes = releasePokemon(state, mon.uid);
    expect(relRes.ok).toBe(false);

    // Al desmarcar Favorito vuelve a permitirse
    const unfavRes = togglePokemonFavorite(state, mon.uid);
    expect(unfavRes.ok).toBe(true);
    if (!unfavRes.ok) return;
    const habRes2 = assignPokemonToHabitat(unfavRes.state, mon.uid, 'bicho');
    expect(habRes2.ok).toBe(true);
  });

  it('gestiona el Equipo de Combate (máx. 6, reordenación y convivencia con Zona de Cría) bloqueando suelta a hábitat', () => {
    const mons = Array.from({ length: 7 }, (_, i) =>
      makeMon(10, { level: 10 + i, gender: i % 2 === 0 ? 'M' : 'F' }),
    );
    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: mons,
      discoveredSpeciesIds: [10],
    };

    // Añadir 6 miembros
    for (let i = 0; i < MAX_BATTLE_TEAM_SIZE; i += 1) {
      const res = addPokemonToBattleTeam(state, mons[i].uid);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }
    expect(getBattleTeamUids(state)).toHaveLength(6);

    // El 7.º se rechaza por tope 6/6
    const seventh = addPokemonToBattleTeam(state, mons[6].uid);
    expect(seventh.ok).toBe(false);

    // Reordenar posición 2 → 1
    const moveRes = moveBattleTeamMember(state, mons[1].uid, -1);
    expect(moveRes.ok).toBe(true);
    if (moveRes.ok) state = moveRes.state;
    expect(getBattleTeamUids(state)[0]).toBe(mons[1].uid);
    expect(getBattleTeamUids(state)[1]).toBe(mons[0].uid);

    // Intercambio directo posición 1 ↔ 6 (arrastrar y soltar)
    const swapRes = swapBattleTeamMembers(state, mons[1].uid, mons[5].uid);
    expect(swapRes.ok).toBe(true);
    if (swapRes.ok) state = swapRes.state;
    expect(getBattleTeamUids(state)[0]).toBe(mons[5].uid);
    expect(getBattleTeamUids(state)[5]).toBe(mons[1].uid);

    // Un miembro del equipo puede estar a la vez en Zona de Cría
    const zoneId = state.habitats.bicho.breedingZones![0].id;
    const breedRes = assignPokemonToBreedingZone(state, 'bicho', zoneId, mons[0].uid, 'breeder');
    expect(breedRes.ok).toBe(true);
    if (breedRes.ok) state = breedRes.state;
    expect(getBattleTeamUids(state)).toContain(mons[0].uid);

    // Pero NO puede soltarse en hábitat ni liberarse
    expect(assignPokemonToHabitat(state, mons[0].uid, 'bicho').ok).toBe(false);
    expect(releasePokemon(state, mons[1].uid).ok).toBe(false);

    // Al quitarlo del equipo ya puede enviarse al hábitat
    const remRes = removePokemonFromBattleTeam(state, mons[1].uid);
    expect(remRes.ok).toBe(true);
    if (remRes.ok) state = remRes.state;
    expect(assignPokemonToHabitat(state, mons[1].uid, 'bicho').ok).toBe(true);
  });

  it('protege Favoritos y Equipo frente a envío masivo del PC, autosuelta del Rancho y autosustitución de padres', () => {
    const maleParent = makeMon(12, {
      gender: 'M',
      ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
    });
    const femaleParent = makeMon(12, {
      gender: 'F',
      ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
    });
    const betterMale = makeMon(12, {
      gender: 'M',
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    });
    const favExtraInQueue = {
      ...makeMon(12, {
        gender: 'F',
        ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
      }),
      isFavorite: true,
    };
    const pcBestM = makeMon(10, {
      gender: 'M',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
    });
    const pcWeakFavM = {
      ...makeMon(10, {
        gender: 'M',
        ivs: { hp: 2, atk: 2, def: 2, spa: 2, spd: 2, spe: 2 },
      }),
      isFavorite: true,
    };
    const pcWeakTeamM = makeMon(10, {
      gender: 'M',
      ivs: { hp: 3, atk: 3, def: 3, spa: 3, spd: 3, spe: 3 },
    });

    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [
        maleParent,
        femaleParent,
        betterMale,
        favExtraInQueue,
        pcBestM,
        pcWeakFavM,
        pcWeakTeamM,
      ],
      discoveredSpeciesIds: [10, 12],
      battleTeamUids: [maleParent.uid, pcWeakTeamM.uid],
    };

    // 1. Asignamos la pareja y cola a la Zona de Cría (solo quedan pcBestM, pcWeakFavM y pcWeakTeamM en PC)
    const zoneId = state.habitats.bicho.breedingZones![0].id;
    const r1 = assignPokemonToBreedingZone(state, 'bicho', zoneId, maleParent.uid, 'breeder');
    if (r1.ok) state = r1.state;
    const r2 = assignPokemonToBreedingZone(state, 'bicho', zoneId, femaleParent.uid, 'breeder');
    if (r2.ok) state = r2.state;
    const r3 = assignPokemonToBreedingZone(state, 'bicho', zoneId, favExtraInQueue.uid, 'queue');
    if (r3.ok) state = r3.state;
    const r4 = assignPokemonToBreedingZone(state, 'bicho', zoneId, betterMale.uid, 'queue');
    if (r4.ok) state = r4.state;

    // 2. Envío masivo del PC no debe tocar pcWeakFavM ni pcWeakTeamM (y pcBestM es el mejor ♂, así que 0 candidatos)
    const preview = previewBulkSendPcToHabitats(state);
    const bulkUids = [...preview.normalCandidates, ...preview.specialCandidates].map((c) => c.uid);
    expect(bulkUids).not.toContain(pcWeakFavM.uid);
    expect(bulkUids).not.toContain(pcWeakTeamM.uid);
    expect(executeBulkSendPcToHabitats(state).ok).toBe(false);

    // 3. En Zona de Cría: autosuelta no expulsa a favExtraInQueue y autosustitución protege a maleParent (Equipo)
    const optRes = updateBreedingZoneOptions(state, 'bicho', zoneId, {
      autoRelease: true,
      autoReplaceBreeders: true,
    });
    expect(optRes.ok).toBe(true);
    if (optRes.ok) state = optRes.state;

    // Forzamos autosustitución y barrido
    state = applyAutoReplaceBreedersForZone(state, 'bicho', zoneId).state;
    state = enforceAutoReleaseForBreedingZone(state, 'bicho', zoneId).state;

    // favExtraInQueue permanece protegido (no en hábitat)
    const favAfter = state.pokemon.find((p) => p.uid === favExtraInQueue.uid);
    expect(favAfter?.location).not.toBe('habitat');

    // maleParent (en Equipo de Combate) fue sustituido por betterMale pero enviado seguro al PC, NO al hábitat
    const oldMaleAfter = state.pokemon.find((p) => p.uid === maleParent.uid);
    expect(oldMaleAfter?.location).toBe('pc');
    expect(state.habitats.bicho.pokemonUids).not.toContain(maleParent.uid);
  });

  it('aplica 0,1x XP en Zona de Cría y en Hábitats (manteniendo 0x en PC)', () => {
    expect(BREEDING_XP_RATE_FACTOR).toBe(0.1);
    expect(HABITAT_XP_RATE_FACTOR).toBe(0.1);

    const inHab = makeMon(10, { level: 1, location: 'habitat', habitatId: 'bicho' });
    const inPc = makeMon(10, { level: 1, location: 'pc', habitatId: null });
    const state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [inHab, inPc],
      discoveredSpeciesIds: [10],
      habitats: {
        ...createInitialSaveState('bicho').habitats,
        bicho: {
          ...createInitialSaveState('bicho').habitats.bicho,
          pokemonUids: [inHab.uid],
        },
      },
    };

    // En 100 s a 0,1x XP = 10 s efectivos (< 33,92 s que cuesta Caterpie Nv. 1 -> 2), no sube de nivel aún
    const tick100 = processLevelingAndEvolutionTick(state, 100);
    const habAfter100 = tick100.state.pokemon.find((p) => p.uid === inHab.uid)!;
    const pcAfter100 = tick100.state.pokemon.find((p) => p.uid === inPc.uid)!;
    expect(habAfter100.level).toBe(1);
    expect((habAfter100.xpProgress ?? 0)).toBeGreaterThan(0);
    expect((habAfter100.xpProgress ?? 0)).toBeLessThan(0.5);
    expect(pcAfter100.level).toBe(1);
    expect(pcAfter100.xpProgress ?? 0).toBe(0);

    // En 400 s a 0,1x XP = 40 s efectivos -> sube a Nv. 2
    const tick400 = processLevelingAndEvolutionTick(state, 400);
    const habAfter400 = tick400.state.pokemon.find((p) => p.uid === inHab.uid)!;
    expect(habAfter400.level).toBe(2);
  });

  it('calcula las estadísticas reales de combate según base, nivel, IVs, EVs y naturaleza (incl. Shedinja 1 PS)', () => {
    // Charizard (#6, Base: 78/84/78/109/85/100) Nv. 50, 6x31 IVs, 4 PS / 252 AtE / 252 Vel, Miedosa (+Vel / -Atq)
    const charizard = {
      ...makeMon(6, {
        level: 50,
        nature: 'Miedosa',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      }),
      evs: { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 },
    };
    const stats = calculatePokemonBattleStats(charizard)!;
    expect(stats.hp).toBe(154);
    expect(stats.atk).toBe(93); // floor(104 * 0.9) = 93
    expect(stats.def).toBe(98);
    expect(stats.spa).toBe(161);
    expect(stats.spd).toBe(105);
    expect(stats.spe).toBe(167); // floor(152 * 1.1) = 167
    expect(stats.total).toBe(154 + 93 + 98 + 161 + 105 + 167);

    // Shedinja (#292) siempre tiene 1 PS
    const shedinja = makeMon(292, { level: 50 });
    expect(calculatePokemonBattleStats(shedinja)?.hp).toBe(1);
  });
});
