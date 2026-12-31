import { describe, expect, it } from 'vitest';
import { getAllAbilityDescriptions } from '../../src/data/abilities';
import { MOVES_LIST } from '../../src/data/battleCatalog';
import { SPECIES_LIST } from '../../src/data/speciesCatalog';

function getMoveBySlug(slug: string) {
  return MOVES_LIST.find((m) => m.slug === slug);
}
import {
  BATTLE_FIXED_DT,
  BATTLE_WEATHER_DURATION_SECONDS,
  REGISTERED_BATTLE_ABILITIES,
  checkAbilityMoveImmunity,
  createBattleState,
  createSeededRng,
  getWeatherDamageMultiplier,
  getWeatherDefenseMultiplier,
  isChargeBypassedByWeather,
  isGuaranteedAccuracyByWeather,
  resolveBattleToCompletion,
  resolveEffectiveArchetype2D,
  stepBattle,
} from '../../src/engine';
import type { LeaguePokemonSpec, PokemonInstance } from '../../src/types';

function makePokemon(
  uid: string,
  speciesId: number,
  ability: string,
  moveIds: number[],
): PokemonInstance {
  return {
    uid,
    speciesId,
    gender: 'M',
    isShiny: false,
    nature: 'Seria',
    ability,
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    level: 50,
    location: 'pc',
    habitatId: null,
    moves: moveIds,
  };
}

function makeEnemySpec(speciesId: number, moves: number[]): LeaguePokemonSpec {
  return {
    speciesId,
    nature: 'Seria',
    ivValue: 31,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    moveLevel: 50,
    moves,
  };
}

describe('Paso 93.0: Habilidades y Climas en Combate 2D', () => {
  it('100 % de las habilidades registradas existen con grafía exacta en abilityDescriptions y species.json', () => {
    const allDescriptions = getAllAbilityDescriptions();
    const allSpeciesAbilities = new Set<string>();
    for (const sp of SPECIES_LIST) {
      for (const ab of sp.abilities) {
        allSpeciesAbilities.add(ab);
      }
    }

    const missingDesc = REGISTERED_BATTLE_ABILITIES.filter((ab) => !(ab in allDescriptions));
    const missingSpecies = REGISTERED_BATTLE_ABILITIES.filter((ab) => !allSpeciesAbilities.has(ab));

    expect(missingDesc).toEqual([]);
    expect(missingSpecies).toEqual([]);
  });

  it('unifica Granizo/Paisaje Nevado en Nieve Gen 9 y aplica multiplicadores/sinergias climáticas', () => {
    const hail = getMoveBySlug('hail');
    const snowscape = getMoveBySlug('snowscape');
    const sunnyDay = getMoveBySlug('sunny-day');
    const rainDance = getMoveBySlug('rain-dance');
    const sandstorm = getMoveBySlug('sandstorm');

    for (const mv of [hail, snowscape, sunnyDay, rainDance, sandstorm]) {
      expect(mv).toBeDefined();
      expect(resolveEffectiveArchetype2D(mv!)).toBe('buff_self');
    }

    expect(getWeatherDamageMultiplier('sun', 'Fuego', 'flamethrower')).toBeCloseTo(1.35);
    expect(getWeatherDamageMultiplier('sun', 'Agua', 'surf')).toBeCloseTo(0.65);
    expect(getWeatherDamageMultiplier('rain', 'Agua', 'surf')).toBeCloseTo(1.35);
    expect(getWeatherDamageMultiplier('rain', 'Fuego', 'flamethrower')).toBeCloseTo(0.65);
    expect(getWeatherDamageMultiplier('rain', 'Planta', 'solar-beam')).toBeCloseTo(0.5);

    expect(isChargeBypassedByWeather('sun', 'solar-beam')).toBe(true);
    expect(isChargeBypassedByWeather('sun', 'solar-blade')).toBe(true);
    expect(isChargeBypassedByWeather('rain', 'solar-beam')).toBe(false);

    expect(isGuaranteedAccuracyByWeather('rain', 'thunder')).toBe(true);
    expect(isGuaranteedAccuracyByWeather('rain', 'hurricane')).toBe(true);
    expect(isGuaranteedAccuracyByWeather('snow', 'blizzard')).toBe(true);
    expect(isGuaranteedAccuracyByWeather('sun', 'blizzard')).toBe(false);

    expect(getWeatherDefenseMultiplier('sandstorm', ['Roca'], false)).toBeCloseTo(1.35);
    expect(getWeatherDefenseMultiplier('sandstorm', ['Roca'], true)).toBe(1);
    expect(getWeatherDefenseMultiplier('snow', ['Hielo'], true)).toBeCloseTo(1.35);
    expect(getWeatherDefenseMultiplier('snow', ['Hielo'], false)).toBe(1);
  });

  it('activa habilidades climáticas al entrar, daña con Tormenta de Arena (no con Nieve) y expira a los 15 s', () => {
    const tackle = getMoveBySlug('tackle')!.id;
    // Tyranitar (#248, Chorro Arena) vs Pikachu (#25)
    const state = createBattleState({
      playerTeam: [makePokemon('p_tyr', 248, 'Chorro Arena', [tackle])],
      enemyTeam: [makeEnemySpec(25, [tackle])],
      enemyTrainerName: 'Rival Arena',
    });

    expect(state.weather?.kind).toBe('sandstorm');
    expect(state.weather?.remainingSeconds).toBe(BATTLE_WEATHER_DURATION_SECONDS);

    const rng = createSeededRng(9301);
    // Avanzar 3 segundos -> debe ocurrir al menos 1 tick de arena dañando a Pikachu (Eléctrico) y no a Tyranitar (Roca/Siniestro)
    const pikachuInitialHp = state.enemyTeam[0].currentHp;
    for (let i = 0; i < Math.ceil(3 / BATTLE_FIXED_DT); i += 1) {
      stepBattle(state, BATTLE_FIXED_DT, rng);
    }
    expect(state.enemyTeam[0].currentHp).toBeLessThan(pikachuInitialHp);

    // Probar Nieve (sin daño residual a Pikachu)
    const snowState = createBattleState({
      playerTeam: [makePokemon('p_abo', 460, 'Nevada', [tackle])],
      enemyTeam: [makeEnemySpec(25, [tackle])],
      enemyTrainerName: 'Rival Nieve',
    });
    expect(snowState.weather?.kind).toBe('snow');
    // Forzar separación larga para que no haya golpes directos y verificar expiración limpia
    snowState.playerActive.globalCooldown = 99;
    snowState.enemyActive.globalCooldown = 99;
    snowState.playerActive.basicAttackCooldown = 99;
    snowState.enemyActive.basicAttackCooldown = 99;
    const rngSnow = createSeededRng(9302);
    const pikaHpBefore = snowState.enemyTeam[0].currentHp;
    for (let i = 0; i < Math.ceil((BATTLE_WEATHER_DURATION_SECONDS + 0.5) / BATTLE_FIXED_DT); i += 1) {
      stepBattle(snowState, BATTLE_FIXED_DT, rngSnow);
    }
    expect(snowState.weather).toBeNull();
    expect(snowState.enemyTeam[0].currentHp).toBe(pikaHpBefore);
  });

  it('activa Intimidación al entrar (bloqueada por Cuerpo Puro) y protege inmunidades elementales', () => {
    const tackle = getMoveBySlug('tackle')!.id;
    // Gyarados (#130, Intimidación) vs Charizard (#6)
    const state1 = createBattleState({
      playerTeam: [makePokemon('p_gyara', 130, 'Intimidación', [tackle])],
      enemyTeam: [makeEnemySpec(6, [tackle])],
      enemyTrainerName: 'Rival Normal',
    });
    expect(state1.enemyTeam[0].statStages.atk).toBe(-1);

    // Gyarados (#130, Intimidación) vs Metagross (#376, Cuerpo Puro)
    const state2 = createBattleState({
      playerTeam: [makePokemon('p_gyara2', 130, 'Intimidación', [tackle])],
      enemyTeam: [makeEnemySpec(376, [tackle])],
      enemyTrainerName: 'Rival Metagross',
    });
    expect(state2.enemyTeam[0].statStages.atk).toBe(0);

    expect(checkAbilityMoveImmunity('Levitación', 'Tierra', false)?.kind).toBe('immune');
    expect(checkAbilityMoveImmunity('Absorbe Agua', 'Agua', false)?.kind).toBe('heal');
    expect(checkAbilityMoveImmunity('Pararrayos', 'Eléctrico', false)?.kind).toBe('boost_stat');
    expect(checkAbilityMoveImmunity('Absorbe Fuego', 'Fuego', false)?.kind).toBe('flash_fire');
  });

  it('Robustez evita un KO de un golpe con PS llenos dejando 1 PS y el combate es 100 % determinista', () => {
    const hydroPump = getMoveBySlug('hydro-pump')!.id;
    const tackle = getMoveBySlug('tackle')!.id;

    // Geodude (#74, Robustez) frente a Kyogre (#382, Llovizna + Hidrobomba)
    const opts = {
      playerTeam: [makePokemon('p_geo', 74, 'Robustez', [tackle])],
      enemyTeam: [makeEnemySpec(382, [hydroPump])],
      enemyTrainerName: 'Kyogre Test',
    };

    const stateA = createBattleState(opts);
    // Evitar golpes básicos previos para que el primer impacto sobre PS llenos sea Hidrobomba
    stateA.enemyActive.basicAttackCooldown = 99;
    const rngA = createSeededRng(424242);
    let sawSturdy = false;
    let sawOneHp = false;
    while (!stateA.finished && stateA.tickCount < 600) {
      stepBattle(stateA, BATTLE_FIXED_DT, rngA);
      if (stateA.log.some((l) => l.text.includes('Robustez'))) {
        sawSturdy = true;
        if (stateA.playerTeam[0].currentHp === 1) {
          sawOneHp = true;
        }
        break;
      }
    }
    expect(sawSturdy).toBe(true);
    expect(sawOneHp).toBe(true);

    // Determinismo bit-a-bit: simulación completa con misma seed
    const stateB1 = createBattleState({ ...opts, initialWeather: 'rain' });
    const stateB2 = createBattleState({ ...opts, initialWeather: 'rain' });
    const out1 = resolveBattleToCompletion(stateB1, createSeededRng(7777));
    const out2 = resolveBattleToCompletion(stateB2, createSeededRng(7777));
    expect(out1).toEqual(out2);
  });
});
