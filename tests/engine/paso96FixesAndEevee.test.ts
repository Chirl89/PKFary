import { describe, expect, it } from 'vitest';
import { MOVES_LIST } from '../../src/data/battleCatalog';
import { findNatureByModifiers, isNeutralNature, NEUTRAL_NATURES } from '../../src/data/natures';
import { REGIONS } from '../../src/data/regions';
import {
  addPokemonToBattleTeam,
  assignFamilyToBreedingZone,
  buyShopItem,
  createBattleState,
  createPokemonInstance,
  createSeededRng,
  getHabitatBreedingZones,
  getItemEvolutionTarget,
  getSelfSacrificeAiScoreFactor,
  getUnlockedEvolutionShopItems,
  HABITAT_EVOLUTION_RULES,
  isSelfSacrificeMove,
  isShopItemUnlockedByRegion,
  isSpeciesCompatibleWithHabitatBreeding,
  ITEM_EVOLUTION_RULES,
  sendFamilyPcToHabitats,
  stepBattle,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { LeaguePokemonSpec, LeagueProgressState, SaveState } from '../../src/types';

function makeEnemySpec(speciesId: number): LeaguePokemonSpec {
  return {
    speciesId,
    moveLevel: 50,
    nature: 'Seria',
    ivValue: 15,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  };
}

function createLeagueUnlockedUpTo(regionOrderInclusive: number): LeagueProgressState {
  const byRegion: LeagueProgressState['byRegion'] = {};
  for (const r of REGIONS) {
    if (r.order < regionOrderInclusive) {
      byRegion[r.id] = {
        introClearedCount: 0,
        badgesEarned: 8,
        routeBattlesCleared: 0,
        championCleared: true,
        rematchClears: 0,
      };
    }
  }
  return { byRegion, activeGauntlet: null };
}

describe('Paso 96.0 — Combate autodestructivo, Naturalezas 2-pasos, Eevee por piedras, Tienda regional y Reparto familia', () => {
  it('Explosion debilita al usuario incluso ante Fantasma inmune y en doble KO 1v1 gana el rival', () => {
    expect(isSelfSacrificeMove('explosion')).toBe(true);
    expect(isSelfSacrificeMove('self-destruct')).toBe(true);
    expect(isSelfSacrificeMove('tackle')).toBe(false);

    const explosionMove = MOVES_LIST.find((m) => m.slug === 'explosion');
    expect(explosionMove).toBeDefined();
    if (!explosionMove) return;

    // 1) Frente a un rival Fantasma (inmune a Normal), el lanzador cae a 0 PS
    const rng1 = createSeededRng(42);
    const electrode = createPokemonInstance({ speciesId: 101, level: 50, location: 'pc', habitatId: null }, rng1);
    const simGhost = createBattleState({
      playerTeam: [electrode],
      enemyTeam: [makeEnemySpec(94)], // Gengar (Fantasma/Veneno)
      enemyTrainerName: 'Agatha',
    });
    simGhost.playerTeam[0].moves = [explosionMove];
    simGhost.playerTeam[0].ppRemaining = [explosionMove.pp];
    simGhost.playerActive.along = 260;
    simGhost.enemyActive.along = 300;
    simGhost.playerActive.pulseTelegraph = {
      move: explosionMove,
      moveIndex: 0,
      radius: 130,
      elapsed: 0.21,
      duration: 0.22,
    };
    stepBattle(simGhost, 0.05, rng1);
    expect(simGhost.playerTeam[0].currentHp).toBe(0);
    expect(simGhost.playerTeam[0].fainted).toBe(true);
    expect(simGhost.enemyTeam[0].fainted).toBe(false);
    expect(simGhost.outcome?.winner).toBe('enemy');

    // 2) Doble KO último vs. último: quien usó Explosión pierde el desempate
    const rng2 = createSeededRng(77);
    const golem = createPokemonInstance({ speciesId: 76, level: 50, location: 'pc', habitatId: null }, rng2);
    const simDoubleKo = createBattleState({
      playerTeam: [golem],
      enemyTeam: [makeEnemySpec(19)], // Rattata
      enemyTrainerName: 'Chano',
    });
    simDoubleKo.playerTeam[0].moves = [explosionMove];
    simDoubleKo.playerTeam[0].ppRemaining = [explosionMove.pp];
    simDoubleKo.enemyTeam[0].currentHp = 20;
    simDoubleKo.playerActive.along = 260;
    simDoubleKo.enemyActive.along = 300;
    simDoubleKo.playerActive.pulseTelegraph = {
      move: explosionMove,
      moveIndex: 0,
      radius: 130,
      elapsed: 0.21,
      duration: 0.22,
    };
    stepBattle(simDoubleKo, 0.05, rng2);
    expect(simDoubleKo.playerTeam[0].fainted).toBe(true);
    expect(simDoubleKo.enemyTeam[0].fainted).toBe(true);
    expect(simDoubleKo.outcome?.winner).toBe('enemy');

    // 3) Doble KO pero atacante tiene reserva y rival no: gana el atacante
    const rng3 = createSeededRng(88);
    const golem2 = createPokemonInstance({ speciesId: 76, level: 50, location: 'pc', habitatId: null }, rng3);
    const pikachu = createPokemonInstance({ speciesId: 25, level: 50, location: 'pc', habitatId: null }, rng3);
    const simWithReserve = createBattleState({
      playerTeam: [golem2, pikachu],
      enemyTeam: [makeEnemySpec(19)],
      enemyTrainerName: 'Chano',
    });
    simWithReserve.playerTeam[0].moves = [explosionMove];
    simWithReserve.playerTeam[0].ppRemaining = [explosionMove.pp];
    simWithReserve.enemyTeam[0].currentHp = 20;
    simWithReserve.playerActive.along = 260;
    simWithReserve.enemyActive.along = 300;
    simWithReserve.playerActive.pulseTelegraph = {
      move: explosionMove,
      moveIndex: 0,
      radius: 130,
      elapsed: 0.21,
      duration: 0.22,
    };
    stepBattle(simWithReserve, 0.05, rng3);
    expect(simWithReserve.playerTeam[0].fainted).toBe(true);
    expect(simWithReserve.enemyTeam[0].fainted).toBe(true);
    expect(simWithReserve.outcome?.winner).toBe('player');

    // 4) Penalización IA no suicida con HP alto o siendo último Pokémon
    expect(getSelfSacrificeAiScoreFactor(1.0, 3, 2)).toBeLessThan(0.1);
    expect(getSelfSacrificeAiScoreFactor(0.2, 1, 1)).toBeLessThan(0.05);
    expect(getSelfSacrificeAiScoreFactor(0.2, 3, 1)).toBe(1.0);
  });

  it('Helpers de Naturalezas en 2 pasos resuelven todas las combinaciones', () => {
    expect(findNatureByModifiers('Atq', 'AtE')).toBe('Firme');
    expect(findNatureByModifiers('Vel', 'AtE')).toBe('Alegre');
    expect(findNatureByModifiers('AtE', 'Atq')).toBe('Modesta');
    expect(findNatureByModifiers('Atq', 'Atq')).toBeNull();
    expect(NEUTRAL_NATURES).toHaveLength(5);
    expect(isNeutralNature('Seria')).toBe(true);
    expect(isNeutralNature('Firme')).toBe(false);
  });

  it('Tienda filtra objetos evolutivos por región desbloqueada (Kanto vs Paldea)', () => {
    const kantoState: SaveState = {
      ...createInitialSaveState(),
      money: 500_000,
      discoveredSpeciesIds: [1, 4, 7],
      leagueProgress: { byRegion: {}, activeGauntlet: null },
    };

    const kantoUnlocked = getUnlockedEvolutionShopItems(kantoState);
    expect(kantoUnlocked).toEqual(
      expect.arrayContaining([
        'piedra_fuego',
        'piedra_agua',
        'piedra_hoja',
        'piedra_trueno',
        'piedra_lunar',
        'cordon_union',
      ]),
    );
    expect(isShopItemUnlockedByRegion(kantoState, 'armadura_auspiciosa')).toBe(false);
    expect(isShopItemUnlockedByRegion(kantoState, 'armadura_maldita')).toBe(false);
    expect(isShopItemUnlockedByRegion(kantoState, 'manzana_acida')).toBe(false);
    expect(isShopItemUnlockedByRegion(kantoState, 'mineral_negro')).toBe(false);
    expect(isShopItemUnlockedByRegion(kantoState, 'piedra_solar')).toBe(false);
    expect(isShopItemUnlockedByRegion(kantoState, 'piedra_dia')).toBe(false);

    const blockedBuy = buyShopItem(kantoState, 'armadura_auspiciosa');
    expect(blockedBuy.ok).toBe(false);

    const paldeaState: SaveState = {
      ...kantoState,
      leagueProgress: createLeagueUnlockedUpTo(8),
    };
    expect(isShopItemUnlockedByRegion(paldeaState, 'armadura_auspiciosa')).toBe(true);
    expect(isShopItemUnlockedByRegion(paldeaState, 'manzana_melosa')).toBe(true);
    expect(getUnlockedEvolutionShopItems(paldeaState)).toHaveLength(19);
  });

  it('Eevee evoluciona por las 8 piedras respetando región y no es compatible con Hábitat Hada en Kanto', () => {
    expect(HABITAT_EVOLUTION_RULES[133]).toBeUndefined();
    expect(ITEM_EVOLUTION_RULES[133]).toBeDefined();

    const kantoLeague: LeagueProgressState = { byRegion: {}, activeGauntlet: null };
    const kalosLeague = createLeagueUnlockedUpTo(5);
    const kantoDiscovered = [133];

    // En Kanto: Agua/Trueno/Fuego sí; Día (Sylveon #750) y Solar (Espeon) bloqueados
    expect(
      getItemEvolutionTarget(133, 'piedra_agua', 'M', 'normal', ITEM_EVOLUTION_RULES, kantoDiscovered, kantoLeague),
    ).toBe(134);
    expect(
      getItemEvolutionTarget(133, 'piedra_trueno', 'M', 'normal', ITEM_EVOLUTION_RULES, kantoDiscovered, kantoLeague),
    ).toBe(135);
    expect(
      getItemEvolutionTarget(133, 'piedra_fuego', 'M', 'normal', ITEM_EVOLUTION_RULES, kantoDiscovered, kantoLeague),
    ).toBe(136);
    expect(
      getItemEvolutionTarget(133, 'piedra_dia', 'M', 'normal', ITEM_EVOLUTION_RULES, kantoDiscovered, kantoLeague),
    ).toBeNull();
    expect(
      getItemEvolutionTarget(133, 'piedra_dia', 'M', 'normal', ITEM_EVOLUTION_RULES, kantoDiscovered, kalosLeague),
    ).toBe(750);

    // Fix del bug de Hábitat Hada en Kanto
    expect(isSpeciesCompatibleWithHabitatBreeding(133, 'hada', kantoDiscovered, kantoLeague)).toBe(
      false,
    );
    expect(isSpeciesCompatibleWithHabitatBreeding(133, 'agua', kantoDiscovered, kantoLeague)).toBe(
      true,
    );
    expect(isSpeciesCompatibleWithHabitatBreeding(133, 'hada', kantoDiscovered, kalosLeague)).toBe(
      true,
    );
  });

  it('Reparto rápido de familia: 5 Charmander -> 2 mejores a Cría + resto a Hábitat protegiendo Shiny/Equipo y Todos al Hábitat', () => {
    const rng = createSeededRng(101);
    let state: SaveState = createInitialSaveState();
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        fuego: { ...state.habitats.fuego, unlocked: true, capacity: 12 },
      },
    };

    const makeChar = (gender: 'M' | 'F', ivVal: number, isShiny = false) => {
      return createPokemonInstance(
        {
          speciesId: 4,
          level: 10,
          location: 'pc',
          gender,
          isShiny,
          ivs: { hp: ivVal, atk: ivVal, def: ivVal, spa: ivVal, spd: ivVal, spe: ivVal },
        },
        rng,
      );
    };

    const c1 = makeChar('M', 30);
    const c2 = makeChar('F', 29);
    const c3 = makeChar('M', 15);
    const c4 = makeChar('F', 12);
    const c5Shiny = makeChar('M', 10, true);
    const c6Team = makeChar('F', 25);

    state = {
      ...state,
      pokemon: [c1, c2, c3, c4, c5Shiny, c6Team],
    };
    const teamRes = addPokemonToBattleTeam(state, c6Team.uid);
    expect(teamRes.ok).toBe(true);
    if (!teamRes.ok) return;
    state = teamRes.state;

    const zone = getHabitatBreedingZones(state.habitats.fuego)[0];
    const assignRes = assignFamilyToBreedingZone(state, 'fuego', zone.id, 6, {
      mode: 'best_pair',
      overflowAction: 'to_habitat',
      habitatOverflowAllowSpecialUids: [],
    });
    expect(assignRes.ok).toBe(true);
    if (!assignRes.ok) return;

    expect(assignRes.state.assignedBreeders).toBe(2);
    expect(assignRes.state.sentToHabitat).toBe(2); // c3 y c4 al hábitat Fuego
    const after = assignRes.state.state;
    expect(after.pokemon.find((p) => p.uid === c5Shiny.uid)?.location).toBe('pc'); // Shiny protegido
    expect(after.pokemon.find((p) => p.uid === c6Team.uid)?.location).toBe('pc'); // Equipo protegido

    // Probar sendFamilyPcToHabitats con autorización explícita de Shiny
    const sendAllRes = sendFamilyPcToHabitats(after, 6, {
      allowSpecialUids: [c5Shiny.uid],
    });
    expect(sendAllRes.ok).toBe(true);
    if (!sendAllRes.ok) return;
    expect(sendAllRes.state.sentCount).toBe(1); // Solo el Shiny autorizado (c6Team sigue protegido)
    expect(sendAllRes.state.state.pokemon.find((p) => p.uid === c5Shiny.uid)?.location).toBe(
      'habitat',
    );
    expect(sendAllRes.state.state.pokemon.find((p) => p.uid === c6Team.uid)?.location).toBe('pc');
  });
});
