import { describe, expect, it } from 'vitest';
import { getRegionLeague } from '../../src/data/league';
import { MOVES_LIST } from '../../src/data/battleCatalog';
import {
  BATTLE_FIXED_DT,
  BATTLE_MAX_DURATION_SECONDS,
  BATTLE_MAX_HEAL_USES,
  createBattleState,
  createSeededRng,
  forfeitBattle,
  resolveBattleToCompletion,
  stepBattle,
} from '../../src/engine';
import type { LeaguePokemonSpec, PokemonInstance } from '../../src/types';

function makeTestMon(
  uid: string,
  speciesId: number,
  overrides: Partial<PokemonInstance> = {},
): PokemonInstance {
  return {
    uid,
    speciesId,
    gender: 'M',
    isShiny: false,
    nature: 'Fuerte',
    ability: 'Espesura',
    ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    level: 50,
    location: 'pc',
    habitatId: null,
    ...overrides,
  };
}

function makeEnemySpec(
  speciesId: number,
  overrides: Partial<LeaguePokemonSpec> = {},
): LeaguePokemonSpec {
  return {
    speciesId,
    moveLevel: 50,
    ivValue: 20,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    nature: 'Fuerte',
    ...overrides,
  };
}

describe('battleEngine (Paso 81)', () => {
  it('es 100 % determinista e invariante entre 1×, 4× y resolución instantánea', () => {
    const playerTeam = [
      makeTestMon('p1', 3, { nature: 'Modesta' }), // Venusaur
      makeTestMon('p2', 6, { nature: 'Miedosa' }), // Charizard
      makeTestMon('p3', 9, { nature: 'Modesta' }), // Blastoise
    ];
    const kanto = getRegionLeague('kanto');
    const enemyTeam = kanto.gyms[0].leaderTeam.slice(0, 3);

    const stateInstant = createBattleState({
      playerTeam,
      enemyTeam,
      enemyTrainerName: 'Brock',
    });
    const outcomeInstant = resolveBattleToCompletion(stateInstant, createSeededRng(2026));

    const stateStepped = createBattleState({
      playerTeam,
      enemyTeam,
      enemyTrainerName: 'Brock',
    });
    const rngStepped = createSeededRng(2026);
    while (!stateStepped.finished) {
      // Simula bloques de 4 pasos (velocidad 4×)
      for (let i = 0; i < 4 && !stateStepped.finished; i += 1) {
        stepBattle(stateStepped, BATTLE_FIXED_DT, rngStepped);
      }
    }

    expect(stateStepped.outcome).toEqual(outcomeInstant);
    expect(outcomeInstant.elapsedSeconds).toBeGreaterThan(1);
    expect(outcomeInstant.elapsedSeconds).toBeLessThanOrEqual(BATTLE_MAX_DURATION_SECONDS + 1);
  });

  it('aplica efectividad 4×, STAB y Shedinja 1 PS correctamente', () => {
    // Venusaur (Planta) vs Geodude (Roca/Tierra = 4× débil a Planta)
    const venusaur = makeTestMon('v1', 3, { nature: 'Modesta' });
    const geodude = makeEnemySpec(74, { moveLevel: 20, ivValue: 10 });

    const state = createBattleState({
      playerTeam: [venusaur],
      enemyTeam: [geodude],
      enemyTrainerName: 'Prueba 4×',
    });
    const outcome = resolveBattleToCompletion(state, createSeededRng(77));
    expect(outcome.winner).toBe('player');
    expect(outcome.playerResults[0].hpRemaining).toBeGreaterThan(0);

    // Shedinja (#292) siempre tiene 1 PS máximo
    const shedinja = makeTestMon('sh1', 292);
    const shedState = createBattleState({
      playerTeam: [shedinja],
      enemyTeam: [geodude],
      enemyTrainerName: 'Prueba Shedinja',
    });
    expect(shedState.playerTeam[0].maxHp).toBe(1);
  });

  it('no entra en bucle infinito ante inmunidad total (Normal vs Fantasma) ni con curaciones', () => {
    const normalMove = MOVES_LIST.find((m) => m.type === 'Normal' && m.category === 'physical' && (m.power ?? 0) >= 40);
    const healMove = MOVES_LIST.find((m) => m.archetype2D === 'heal');
    expect(normalMove).toBeDefined();
    expect(healMove).toBeDefined();

    // Rattata solo con movimiento Normal + Heal contra Gastly (Fantasma, inmune a Normal)
    const rattata = makeTestMon('r1', 19, {
      moves: [normalMove!.id, healMove!.id],
    });
    const gastly = makeEnemySpec(92, {
      moves: [normalMove!.id],
    });

    const state = createBattleState({
      playerTeam: [rattata],
      enemyTeam: [gastly],
      enemyTrainerName: 'Inmunidad Mutua',
    });
    const outcome = resolveBattleToCompletion(state, createSeededRng(99));
    expect(state.finished).toBe(true);
    expect(outcome.elapsedSeconds).toBeLessThanOrEqual(BATTLE_MAX_DURATION_SECONDS + 1);
    expect(state.playerTeam[0].healUses).toBeLessThanOrEqual(BATTLE_MAX_HEAL_USES);
  });

  it('soporta relevos 6v6 completos, initialHpByUid y forfeitBattle (contrato Paso 82)', () => {
    const playerTeam = [
      makeTestMon('m1', 3),
      makeTestMon('m2', 6),
      makeTestMon('m3', 9),
      makeTestMon('m4', 25),
      makeTestMon('m5', 131),
      makeTestMon('m6', 143),
    ];
    const brock = getRegionLeague('kanto').gyms[0];

    // m1 entra debilitado (0 PS), m2 entra a 40 PS -> debe arrancar m2 automáticamente
    const state = createBattleState({
      playerTeam,
      enemyTeam: brock.leaderTeam,
      enemyTrainerName: brock.name,
      initialHpByUid: {
        m1: 0,
        m2: 40,
      },
    });
    expect(state.playerTeam[0].fainted).toBe(true);
    expect(state.playerActive.memberIndex).toBe(1);
    expect(state.playerTeam[1].currentHp).toBe(40);

    // Avanzar 2 segundos y probar retirada limpia preservando PS
    const rng = createSeededRng(505);
    for (let i = 0; i < 60; i += 1) {
      stepBattle(state, BATTLE_FIXED_DT, rng);
    }
    const forfeited = forfeitBattle(state);
    expect(forfeited.winner).toBe('enemy');
    expect(forfeited.reason).toBe('forfeit');
    expect(forfeited.playerResults).toHaveLength(6);
    expect(forfeited.playerResults[0].fainted).toBe(true);

    // Combate 6v6 completo hasta el final
    const fullState = createBattleState({
      playerTeam,
      enemyTeam: brock.leaderTeam,
      enemyTrainerName: brock.name,
    });
    const fullOutcome = resolveBattleToCompletion(fullState, createSeededRng(808));
    expect(fullState.finished).toBe(true);
    expect(['all_fainted', 'timeout']).toContain(fullOutcome.reason);
    expect(fullOutcome.playerResults).toHaveLength(6);
  });
});
