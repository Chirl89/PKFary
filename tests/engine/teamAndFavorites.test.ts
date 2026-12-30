import { describe, expect, it } from 'vitest';
import {
  addBreederToBattleTeam,
  addPokemonToBattleTeam,
  applyAutoReplaceBreedersForZone,
  assignFamilyToBreedingZone,
  assignPokemonToBreedingZone,
  assignPokemonToHabitat,
  BREEDING_XP_RATE_FACTOR,
  calculatePokemonBattleStats,
  createPokemonInstance,
  enforceAutoReleaseForBreedingZone,
  executeBulkSendPcToHabitats,
  getBattleTeamReplacementCandidates,
  getBattleTeamUids,
  getBreederReplacementInfo,
  HABITAT_XP_RATE_FACTOR,
  isPokemonProtectedFromHabitat,
  MAX_BATTLE_TEAM_SIZE,
  moveBattleTeamMember,
  movePokemonToPc,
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

    // Exclusividad Equipo ↔ Cría (Paso 80): un miembro del equipo NO puede asignarse a Zona de Cría
    const zoneId = state.habitats.bicho.breedingZones![0].id;
    const breedRes = assignPokemonToBreedingZone(state, 'bicho', zoneId, mons[0].uid, 'breeder');
    expect(breedRes.ok).toBe(false);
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

  it('ofrece sustitutos compatibles y permite reemplazar atómicamente un reproductor al añadirlo al Equipo', () => {
    const maleParent = makeMon(12, { gender: 'M', level: 20 });
    const femaleParent = makeMon(12, { gender: 'F', level: 20 });
    const queueMale = makeMon(12, {
      gender: 'M',
      level: 15,
      ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
    });
    const pcMale = makeMon(12, {
      gender: 'M',
      level: 18,
      ivs: { hp: 30, atk: 30, def: 30, spa: 30, spd: 30, spe: 30 },
    });
    const pcFemaleIncompat = makeMon(12, { gender: 'F', level: 25 });
    const pcDitto = makeMon(132, { gender: null, level: 10 });
    const teamMale = makeMon(12, { gender: 'M', level: 30 });

    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [
        maleParent,
        femaleParent,
        queueMale,
        pcMale,
        pcFemaleIncompat,
        pcDitto,
        teamMale,
      ],
      discoveredSpeciesIds: [12, 132],
      battleTeamUids: [teamMale.uid],
    };

    const zoneId = state.habitats.bicho.breedingZones![0].id;
    const r1 = assignPokemonToBreedingZone(state, 'bicho', zoneId, maleParent.uid, 'breeder');
    expect(r1.ok).toBe(true);
    if (r1.ok) state = r1.state;
    const r2 = assignPokemonToBreedingZone(state, 'bicho', zoneId, femaleParent.uid, 'breeder');
    expect(r2.ok).toBe(true);
    if (r2.ok) state = r2.state;
    const r3 = assignPokemonToBreedingZone(state, 'bicho', zoneId, queueMale.uid, 'queue');
    expect(r3.ok).toBe(true);
    if (r3.ok) state = r3.state;
    // Activamos autoRelease para comprobar que el reproductor saliente NO se manda al hábitat al ir al Equipo
    const rOpt = updateBreedingZoneOptions(state, 'bicho', zoneId, { autoRelease: true });
    expect(rOpt.ok).toBe(true);
    if (rOpt.ok) state = rOpt.state;

    // El Pokémon del Rancho no requiere modal de reemplazo de pareja
    expect(getBreederReplacementInfo(state, queueMale.uid)).toBeNull();

    const info = getBreederReplacementInfo(state, maleParent.uid);
    expect(info).not.toBeNull();
    expect(info!.partner?.uid).toBe(femaleParent.uid);
    const candUids = info!.candidates.map((c) => c.pokemon.uid);
    // Orden: Rancho primero, luego PC no-Ditto, luego Ditto; excluye hembra incompatible y miembro del Equipo
    expect(candUids).toEqual([queueMale.uid, pcMale.uid, pcDitto.uid]);
    expect(candUids).not.toContain(pcFemaleIncompat.uid);
    expect(candUids).not.toContain(teamMale.uid);

    // Reemplazo atómico: maleParent entra al Equipo y queueMale pasa a ser el nuevo padre
    const swapRes = addBreederToBattleTeam(state, maleParent.uid, {
      replacementBreederUid: queueMale.uid,
    });
    expect(swapRes.ok).toBe(true);
    if (!swapRes.ok) return;

    const nextZone = swapRes.state.habitats.bicho.breedingZones![0];
    expect(getBattleTeamUids(swapRes.state)).toEqual([teamMale.uid, maleParent.uid]);
    expect(nextZone.breederUids).toContain(femaleParent.uid);
    expect(nextZone.breederUids).toContain(queueMale.uid);
    expect(nextZone.breederUids).not.toContain(maleParent.uid);
    expect(nextZone.queueUids).not.toContain(queueMale.uid);
    // maleParent queda seguro en PC (no en hábitat)
    expect(swapRes.state.pokemon.find((p) => p.uid === maleParent.uid)?.location).toBe('pc');
    expect(swapRes.state.habitats.bicho.pokemonUids).not.toContain(maleParent.uid);
  });

  it('permite sacar un miembro del Equipo al enviarlo a Zona de Cría (con o sin sustituto en su misma plaza)', () => {
    const slot1 = makeMon(12, { gender: 'M', level: 40 });
    const slot2 = makeMon(12, { gender: 'F', level: 35 });
    const pcReplacement = makeMon(10, { gender: 'M', level: 28 });

    const base: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [slot1, slot2, pcReplacement],
      discoveredSpeciesIds: [10, 12],
      battleTeamUids: [slot1.uid, slot2.uid],
    };

    const zoneId = base.habitats.bicho.breedingZones![0].id;

    // Sin confirmar detachFromBattleTeam sigue bloqueado
    expect(assignPokemonToBreedingZone(base, 'bicho', zoneId, slot1.uid, 'breeder').ok).toBe(false);

    // Candidatos de reemplazo del equipo solo incluyen libres del PC
    const teamCands = getBattleTeamReplacementCandidates(base, slot1.uid);
    expect(teamCands.map((p) => p.uid)).toEqual([pcReplacement.uid]);

    // Con sustituto: reemplaza en Plaza #1 (mismo índice) y asigna slot1 a Pareja
    const withRep = assignPokemonToBreedingZone(base, 'bicho', zoneId, slot1.uid, 'breeder', {
      detachFromBattleTeam: true,
      teamReplacementUid: pcReplacement.uid,
    });
    expect(withRep.ok).toBe(true);
    if (!withRep.ok) return;
    expect(getBattleTeamUids(withRep.state)).toEqual([pcReplacement.uid, slot2.uid]);
    expect(withRep.state.habitats.bicho.breedingZones![0].breederUids).toEqual([slot1.uid]);

    // Sin sustituto: saca a slot2 del equipo y lo mete en Rancho
    const withoutRep = assignPokemonToBreedingZone(
      withRep.state,
      'bicho',
      zoneId,
      slot2.uid,
      'queue',
      { detachFromBattleTeam: true, teamReplacementUid: null },
    );
    expect(withoutRep.ok).toBe(true);
    if (!withoutRep.ok) return;
    expect(getBattleTeamUids(withoutRep.state)).toEqual([pcReplacement.uid]);
    expect(withoutRep.state.habitats.bicho.breedingZones![0].queueUids).toEqual([slot2.uid]);
  });

  it('bloquea sacar a un miembro del Equipo hacia Cría si hay un reto de Liga en curso', () => {
    const member = makeMon(12, { gender: 'M', level: 50 });
    const base: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [member],
      discoveredSpeciesIds: [12],
      battleTeamUids: [member.uid],
      leagueProgress: {
        byRegion: {},
        activeGauntlet: {
          kind: 'gym',
          regionId: 'kanto',
          targetId: 'kanto-gym-1',
          stepIndex: 0,
          lockedTeamUids: [member.uid],
        },
      },
    };
    const zoneId = base.habitats.bicho.breedingZones![0].id;
    const res = assignPokemonToBreedingZone(base, 'bicho', zoneId, member.uid, 'breeder', {
      detachFromBattleTeam: true,
      teamReplacementUid: null,
    });
    expect(res.ok).toBe(false);
  });

  it('permite asignar una familia del Equipo a Zona de Cría (assignFamilyToBreedingZone) al confirmar detachFromBattleTeam', () => {
    const charmander = makeMon(4, { gender: 'M', level: 12 });
    const replacement = makeMon(10, { gender: 'M', level: 10 });
    const base: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [charmander, replacement],
      discoveredSpeciesIds: [4, 10],
      battleTeamUids: [charmander.uid],
    };
    const zoneId = base.habitats.fuego.breedingZones![0].id;

    // Sin detachFromBattleTeam sigue sin incluir al miembro del equipo
    const blocked = assignFamilyToBreedingZone(base, 'fuego', zoneId, 6, {
      mode: 'single',
      overflowAction: 'leave_pc',
    });
    expect(blocked.ok).toBe(false);

    // Con confirmación y sustituto: saca a Charmander del equipo, mete al sustituto y asigna a Zona de Cría
    const ok = assignFamilyToBreedingZone(base, 'fuego', zoneId, 6, {
      mode: 'single',
      overflowAction: 'leave_pc',
      detachFromBattleTeam: true,
      teamReplacementsByUid: { [charmander.uid]: replacement.uid },
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(getBattleTeamUids(ok.state.state)).toEqual([replacement.uid]);
    expect(ok.state.state.habitats.fuego.breedingZones![0].breederUids).toEqual([charmander.uid]);
  });

  it('permite alojar un miembro del Equipo en un hábitat al confirmar detachFromBattleTeam, manteniendo Favorito protegido', () => {
    const charmander = makeMon(4, { gender: 'M', level: 12 });
    const favCharmander = { ...makeMon(4, { gender: 'F', level: 12 }), isFavorite: true };
    const replacement = makeMon(10, { gender: 'M', level: 10 });
    const base: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [charmander, favCharmander, replacement],
      discoveredSpeciesIds: [4, 10],
      battleTeamUids: [charmander.uid, favCharmander.uid],
    };

    // Sin detachFromBattleTeam bloquea
    expect(assignPokemonToHabitat(base, charmander.uid, 'fuego').ok).toBe(false);

    // Si además es Favorito sigue bloqueado aunque detachFromBattleTeam sea true
    const favBlocked = assignPokemonToHabitat(base, favCharmander.uid, 'fuego', {
      detachFromBattleTeam: true,
      teamReplacementUid: null,
    });
    expect(favBlocked.ok).toBe(false);

    // Miembro de equipo normal con confirmación: sale del equipo, entra sustituto y se aloja en Fuego
    const housed = assignPokemonToHabitat(base, charmander.uid, 'fuego', {
      detachFromBattleTeam: true,
      teamReplacementUid: replacement.uid,
    });
    expect(housed.ok).toBe(true);
    if (!housed.ok) return;
    expect(getBattleTeamUids(housed.state)).toEqual([replacement.uid, favCharmander.uid]);
    expect(housed.state.habitats.fuego.pokemonUids).toContain(charmander.uid);
    expect(housed.state.pokemon.find((p) => p.uid === charmander.uid)?.location).toBe('habitat');
  });

  it('devuelve automáticamente a Ditto al PC y limpia la zona si se retira a su único compañero (preservando la zona solo si hay huevos)', () => {
    const charmander = makeMon(4, { gender: 'M', level: 12 });
    const ditto = makeMon(132, { gender: null, level: 10 });
    let state: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [charmander, ditto],
      discoveredSpeciesIds: [4, 132],
    };
    const zoneId = state.habitats.fuego.breedingZones![0].id;

    const r1 = assignPokemonToBreedingZone(state, 'fuego', zoneId, charmander.uid, 'breeder');
    expect(r1.ok).toBe(true);
    if (r1.ok) state = r1.state;
    const r2 = assignPokemonToBreedingZone(state, 'fuego', zoneId, ditto.uid, 'breeder');
    expect(r2.ok).toBe(true);
    if (r2.ok) state = r2.state;

    // Sin huevos: al mandar a Charmander al PC, Ditto también vuelve al PC y la zona se resetea a groupId: null
    const movedPc = movePokemonToPc(state, charmander.uid);
    expect(movedPc.ok).toBe(true);
    if (!movedPc.ok) return;
    const zoneAfterPc = movedPc.state.habitats.fuego.breedingZones![0];
    expect(zoneAfterPc.breederUids).toEqual([]);
    expect(zoneAfterPc.groupId).toBeNull();
    expect(movedPc.state.pokemon.find((p) => p.uid === ditto.uid)?.location).toBe('pc');

    // Con huevos incubando: al mandar a Charmander al Equipo, Ditto vuelve al PC pero la zona conserva groupId hasta abrir huevos
    const stateWithEgg: SaveState = {
      ...state,
      eggs: [
        {
          uid: 'egg-fuego-1',
          speciesId: 4,
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          nature: 'Activa',
          ability: 'Mar Llamas',
          gender: 'M',
          isShiny: false,
          ticksRemaining: 600,
          totalTicks: 900,
          source: 'breeding',
          isLegendary: false,
          breedingZoneId: zoneId,
          habitatId: 'fuego',
        },
      ],
    };
    const toTeam = addBreederToBattleTeam(stateWithEgg, charmander.uid, {
      replacementBreederUid: null,
    });
    expect(toTeam.ok).toBe(true);
    if (!toTeam.ok) return;
    const zoneWithEggAfter = toTeam.state.habitats.fuego.breedingZones![0];
    expect(zoneWithEggAfter.breederUids).toEqual([]);
    expect(zoneWithEggAfter.groupId).toBe(6);
    expect(toTeam.state.pokemon.find((p) => p.uid === ditto.uid)?.location).toBe('pc');
  });
});
