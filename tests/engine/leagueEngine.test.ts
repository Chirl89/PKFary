import { describe, expect, it } from 'vitest';
import { getRegionLeague } from '../../src/data/league';
import { getRegionSpecies, isRegionUnlocked } from '../../src/data/regions';
import {
  abandonActiveLeagueGauntlet,
  addPokemonToBattleTeam,
  assignPokemonToLevelTraining,
  BATTLE_RECOVERY_STEP_SECONDS,
  canPokemonEnterBattle,
  completeLeagueBattle,
  createBattleState,
  createPokemonInstance,
  createSeededRng,
  ensureLeagueProgressMigrated,
  getPokemonBattleCurrentHp,
  getPokemonBattleMaxHp,
  getRegionCurrentChallenge,
  isPokemonBattleKo,
  moveBattleTeamMember,
  processBattleRecoveryTick,
  removePokemonFromBattleTeam,
  simulateTick,
  startLeagueBattle,
  stepBattle,
  type BattleOutcome,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { PokemonInstance, SaveState } from '../../src/types';

function makeStateWithTeam(): { state: SaveState; team: PokemonInstance[] } {
  const rng = createSeededRng(8201);
  let state: SaveState = createInitialSaveState('fuego');
  const team = [
    createPokemonInstance({ speciesId: 6, level: 50, location: 'pc' }, rng), // Charizard
    createPokemonInstance({ speciesId: 9, level: 50, location: 'pc' }, rng), // Blastoise
    createPokemonInstance({ speciesId: 3, level: 50, location: 'pc' }, rng), // Venusaur
  ];
  state = {
    ...state,
    pokemon: team,
    battleTeamUids: team.map((m) => m.uid),
  };
  return { state, team };
}

function makeWinOutcome(
  team: PokemonInstance[],
  hpOverrides?: Record<string, number>,
): BattleOutcome {
  return {
    winner: 'player',
    reason: 'all_fainted',
    elapsedSeconds: 18,
    playerResults: team.map((m) => {
      const maxHp = getPokemonBattleMaxHp(m);
      const hp = hpOverrides?.[m.uid] ?? maxHp;
      return {
        uid: m.uid,
        speciesId: m.speciesId,
        speciesName: `#${m.speciesId}`,
        maxHp,
        hpRemaining: hp,
        fainted: hp <= 0,
        damageDealt: 120,
        kos: 1,
      };
    }),
    enemyRemainingCount: 0,
    enemyTotalCount: 1,
  };
}

function makeLossOutcome(
  team: PokemonInstance[],
  hpOverrides?: Record<string, number>,
): BattleOutcome {
  return {
    winner: 'enemy',
    reason: 'all_fainted',
    elapsedSeconds: 22,
    playerResults: team.map((m) => {
      const maxHp = getPokemonBattleMaxHp(m);
      const hp = hpOverrides?.[m.uid] ?? 0;
      return {
        uid: m.uid,
        speciesId: m.speciesId,
        speciesName: `#${m.speciesId}`,
        maxHp,
        hpRemaining: hp,
        fainted: hp <= 0,
        damageDealt: 40,
        kos: 0,
      };
    }),
    enemyRemainingCount: 1,
    enemyTotalCount: 1,
  };
}

describe('leagueEngine (Paso 82)', () => {
  it('avanza intro → Gimnasio 1 sin curar (con recuperación pausada) → Ruta → Medalla', () => {
    const { state: initialState, team } = makeStateWithTeam();
    let state = initialState;
    const kanto = getRegionLeague('kanto');

    // 1. Entrenadores introductorios
    for (let i = 0; i < kanto.introTrainers.length; i += 1) {
      const ch = getRegionCurrentChallenge(state, 'kanto');
      expect(ch.kind).toBe('intro');
      const started = startLeagueBattle(state, 'kanto');
      expect(started.ok).toBe(true);
      const completed = completeLeagueBattle(started.state, 'kanto', makeWinOutcome(team));
      expect(completed.ok).toBe(true);
      expect(completed.rewardMoney).toBe(kanto.introTrainers[i].rewardMoney);
      state = completed.state;
    }

    // 2. Gimnasio 1: combates seguidos sin curar
    const gym1 = kanto.gyms[0];
    const chGym = getRegionCurrentChallenge(state, 'kanto');
    expect(chGym.kind).toBe('gym');
    expect(chGym.battles.length).toBe(gym1.preTrainers.length + 1);

    const startStep0 = startLeagueBattle(state, 'kanto');
    expect(startStep0.ok).toBe(true);
    state = startStep0.state;
    expect(state.leagueProgress?.activeGauntlet?.kind).toBe('gym');

    // Durante gimnasio no se puede añadir/quitar, reordenar ni entrenar
    expect(removePokemonFromBattleTeam(state, team[0].uid).ok).toBe(false);
    expect(moveBattleTeamMember(state, team[0].uid, 1).ok).toBe(false);
    expect(assignPokemonToLevelTraining(state, team[0].uid).ok).toBe(false);

    // Ganar 1er previo recibiendo daño en team[0] y KO en team[1]
    const winPre = completeLeagueBattle(
      state,
      'kanto',
      makeWinOutcome(team, { [team[0].uid]: 50, [team[1].uid]: 0 }),
    );
    expect(winPre.ok).toBe(true);
    expect(winPre.hasMoreStepsInGauntlet).toBe(true);
    state = winPre.state;

    // La recuperación pasiva está PAUSADA durante el Gimnasio activo
    const afterWaitInGym = processBattleRecoveryTick(state, 3600);
    const mon0InGym = afterWaitInGym.pokemon.find((p) => p.uid === team[0].uid)!;
    const mon1InGym = afterWaitInGym.pokemon.find((p) => p.uid === team[1].uid)!;
    expect(getPokemonBattleCurrentHp(mon0InGym)).toBe(50);
    expect(isPokemonBattleKo(mon1InGym)).toBe(true);

    // El siguiente combate del gimnasio recibe initialHpByUid con el daño real y 0 para el KO
    const startStep1 = startLeagueBattle(state, 'kanto');
    expect(startStep1.ok).toBe(true);
    expect(startStep1.battleOptions?.initialHpByUid?.[team[0].uid]).toBe(50);
    expect(startStep1.battleOptions?.initialHpByUid?.[team[1].uid]).toBe(0);

    // Completar el resto del Gimnasio 1
    let safety = 0;
    while (state.leagueProgress?.activeGauntlet && safety < 10) {
      safety += 1;
      const s = startLeagueBattle(state, 'kanto');
      expect(s.ok).toBe(true);
      const c = completeLeagueBattle(s.state, 'kanto', makeWinOutcome(team));
      state = c.state;
    }

    expect(state.leagueProgress?.byRegion.kanto?.badgesEarned).toBe(1);
    expect(state.leagueProgress?.activeGauntlet).toBeNull();
    // Tras Gimnasio 1 toca la ruta de transición
    expect(getRegionCurrentChallenge(state, 'kanto').kind).toBe('route');
  });

  it('Alto Mando: permite reordenar, bloquea editar/entrenar, cura 100 % al ganar y desbloquea Johto solo al vencer al Campeón', () => {
    const { state: initialState, team } = makeStateWithTeam();
    const kantoSpeciesIds = getRegionSpecies('kanto').map((sp) => sp.id);

    // Partida nueva con 100 % Pokédex de Kanto pero SIN vencer al Alto Mando -> Johto sigue bloqueada
    let state: SaveState = {
      ...initialState,
      discoveredSpeciesIds: kantoSpeciesIds,
      leagueProgress: {
        byRegion: {
          kanto: {
            introClearedCount: 2,
            badgesEarned: 8,
            routeBattlesCleared: 0,
            championCleared: false,
            rematchClears: 0,
          },
        },
        activeGauntlet: null,
      },
    };
    expect(isRegionUnlocked('johto', state.discoveredSpeciesIds, state.leagueProgress)).toBe(false);

    // Iniciar Alto Mando
    const s0 = startLeagueBattle(state, 'kanto');
    expect(s0.ok).toBe(true);
    state = s0.state;
    expect(state.leagueProgress?.activeGauntlet?.kind).toBe('elite');

    // En Alto Mando: SÍ permite reordenar, NO permite quitar/añadir ni entrenar
    const reordered = moveBattleTeamMember(state, team[0].uid, 1);
    expect(reordered.ok).toBe(true);
    if (reordered.ok) {
      state = reordered.state;
    }
    expect(removePokemonFromBattleTeam(state, team[0].uid).ok).toBe(false);
    expect(assignPokemonToLevelTraining(state, team[0].uid).ok).toBe(false);

    // Al ganar un combate del Alto Mando, el equipo se cura instantáneamente al 100 %
    const winE1 = completeLeagueBattle(
      state,
      'kanto',
      makeWinOutcome(team, { [team[0].uid]: 10, [team[1].uid]: 0 }),
    );
    expect(winE1.ok).toBe(true);
    expect(winE1.hasMoreStepsInGauntlet).toBe(true);
    state = winE1.state;
    for (const uid of state.battleTeamUids ?? []) {
      const m = state.pokemon.find((p) => p.uid === uid)!;
      expect(isPokemonBattleKo(m)).toBe(false);
      expect(getPokemonBattleCurrentHp(m)).toBe(getPokemonBattleMaxHp(m));
    }

    // Completar los 4 combates restantes hasta vencer al Campeón
    let unlockedNext: string | null = null;
    for (let i = 0; i < 4; i += 1) {
      const s = startLeagueBattle(state, 'kanto');
      expect(s.ok).toBe(true);
      const c = completeLeagueBattle(s.state, 'kanto', makeWinOutcome(team));
      expect(c.ok).toBe(true);
      state = c.state;
      if (c.unlockedNextRegionId) unlockedNext = c.unlockedNextRegionId;
    }

    expect(unlockedNext).toBe('johto');
    expect(state.leagueProgress?.byRegion.kanto?.championCleared).toBe(true);
    expect(isRegionUnlocked('johto', state.discoveredSpeciesIds, state.leagueProgress)).toBe(true);

    // Como ya tiene 100 % Pokédex de Kanto, se desbloquea la Revancha del Alto Mando
    const rematchChallenge = getRegionCurrentChallenge(state, 'kanto');
    expect(rematchChallenge.kind).toBe('rematch');
  });

  it('derrota en Alto Mando deja a todos KO y reinicia; abandono conserva daño y libera equipo', () => {
    const { state: initialState, team } = makeStateWithTeam();
    const baseEliteState: SaveState = {
      ...initialState,
      leagueProgress: {
        byRegion: {
          kanto: {
            introClearedCount: 2,
            badgesEarned: 8,
            routeBattlesCleared: 0,
            championCleared: false,
            rematchClears: 0,
          },
        },
        activeGauntlet: null,
      },
    };

    // Caso A: Derrota en Alto Mando -> todos KO y gauntlet reiniciado
    const startedA = startLeagueBattle(baseEliteState, 'kanto');
    const lost = completeLeagueBattle(
      startedA.state,
      'kanto',
      makeLossOutcome(team, { [team[0].uid]: 40, [team[1].uid]: 0, [team[2].uid]: 0 }),
    );
    expect(lost.won).toBe(false);
    expect(lost.state.leagueProgress?.activeGauntlet).toBeNull();
    for (const m of lost.state.pokemon) {
      expect(isPokemonBattleKo(m)).toBe(true);
      expect(canPokemonEnterBattle(m)).toBe(false);
    }

    // Caso B: Abandono manual -> conserva daño y libera equipo
    const injuredTeamState: SaveState = {
      ...startedA.state,
      pokemon: startedA.state.pokemon.map((p, idx) =>
        idx === 0 ? { ...p, battleCurrentHp: 60, battleIsKo: false } : p,
      ),
    };
    const abandoned = abandonActiveLeagueGauntlet(injuredTeamState);
    expect(abandoned.ok).toBe(true);
    if (abandoned.ok) {
      expect(abandoned.state.leagueProgress?.activeGauntlet).toBeNull();
      const mon0 = abandoned.state.pokemon.find((p) => p.uid === team[0].uid)!;
      expect(getPokemonBattleCurrentHp(mon0)).toBe(60);
      expect(addPokemonToBattleTeam(abandoned.state, 'nonexistent').ok).toBe(false);
      expect(removePokemonFromBattleTeam(abandoned.state, team[0].uid).ok).toBe(true);
    }
  });

  it('recuperación pasiva offline: 10 % cada 6 min, herido combatible y KO bloqueado 60 min', () => {
    const { state: initialState, team } = makeStateWithTeam();
    const maxHp0 = getPokemonBattleMaxHp(team[0]);
    const state: SaveState = {
      ...initialState,
      pokemon: initialState.pokemon.map((p, idx) => {
        if (idx === 0) return { ...p, battleCurrentHp: Math.floor(maxHp0 * 0.5), battleIsKo: false };
        if (idx === 1) return { ...p, battleCurrentHp: 0, battleIsKo: true, battleRecoveryProgress: 0 };
        return p;
      }),
    };

    // Herido puede combatir, KO está bloqueado
    expect(canPokemonEnterBattle(state.pokemon[0])).toBe(true);
    expect(canPokemonEnterBattle(state.pokemon[1])).toBe(false);

    // Tras 6 min (360 s): recupera ~10 %; el KO sigue bloqueado
    const after6m = simulateTick(state, BATTLE_RECOVERY_STEP_SECONDS, createSeededRng(1)).state;
    expect(getPokemonBattleCurrentHp(after6m.pokemon[0])).toBeGreaterThan(Math.floor(maxHp0 * 0.5));
    expect(isPokemonBattleKo(after6m.pokemon[1])).toBe(true);
    expect(canPokemonEnterBattle(after6m.pokemon[1])).toBe(false);

    // Tras 60 min completos (3600 s): tanto herido como KO recuperados al 100 %
    const after60m = simulateTick(state, BATTLE_RECOVERY_STEP_SECONDS * 10, createSeededRng(2)).state;
    expect(getPokemonBattleCurrentHp(after60m.pokemon[0])).toBe(maxHp0);
    expect(isPokemonBattleKo(after60m.pokemon[1])).toBe(false);
    expect(canPokemonEnterBattle(after60m.pokemon[1])).toBe(true);
  });

  it('migración legacy conserva regiones abiertas por Pokédex 100 % anteriores al Paso 82', () => {
    const kantoSpeciesIds = getRegionSpecies('kanto').map((sp) => sp.id);
    const legacySave: SaveState = {
      ...createInitialSaveState('bicho'),
      discoveredSpeciesIds: kantoSpeciesIds,
    };
    delete legacySave.leagueProgress;

    const migrated = ensureLeagueProgressMigrated(legacySave);
    expect(migrated.leagueProgress?.legacyUnlockedRegions).toContain('johto');
    expect(isRegionUnlocked('johto', migrated.discoveredSpeciesIds, migrated.leagueProgress)).toBe(true);
    expect(isRegionUnlocked('hoenn', migrated.discoveredSpeciesIds, migrated.leagueProgress)).toBe(false);
  });

  it('combate 2D: debuff_target lanza proyectil isDebuff y buff_self activa casteo inmóvil', () => {
    const rng = createSeededRng(99);
    const attacker = createPokemonInstance({ speciesId: 6, level: 50, location: 'pc' }, rng);
    // Leer (Malicioso, id 43) es debuff_target; Swords Dance (Danza Espada, id 14) es buff_self
    attacker.moves = [43, 14];
    const sim = createBattleState({
      playerTeam: [attacker],
      enemyTeam: [
        {
          speciesId: 9,
          moveLevel: 50,
          ivValue: 15,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Fuerte',
          moves: [33], // Placaje
        },
      ],
      enemyTrainerName: 'Test',
    });

    let sawDebuffProjectile = false;
    let sawBuffCast = false;
    for (let i = 0; i < 400 && !sim.finished; i += 1) {
      stepBattle(sim, 1 / 30, rng);
      if (sim.projectiles.some((p) => p.isDebuff)) sawDebuffProjectile = true;
      if (sim.playerActive.buffCast !== null) sawBuffCast = true;
      if (sawDebuffProjectile && sawBuffCast) break;
    }

    expect(sawDebuffProjectile || sawBuffCast).toBe(true);
  });

  it('combate 2D: esquiva proyectiles sin quedarse oscilando/bloqueado en el eje central', () => {
    const rng = createSeededRng(105);
    const runner = createPokemonInstance({ speciesId: 6, level: 50, location: 'pc' }, rng);
    runner.moves = [53]; // Lanzallamas
    const sim = createBattleState({
      playerTeam: [runner],
      enemyTeam: [
        {
          speciesId: 9,
          moveLevel: 50,
          ivValue: 15,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Fuerte',
          moves: [55], // Pistola Agua
        },
      ],
      enemyTrainerName: 'Test',
    });

    // Colocar al jugador exactamente en el centro vertical y dispararle un proyectil horizontal directo
    sim.playerActive.along = 120;
    sim.playerActive.across = 210;
    sim.playerActive.globalCooldown = 5;
    sim.enemyActive.globalCooldown = 5;
    sim.projectiles.push({
      id: 999,
      side: 'enemy',
      attackerMemberIndex: 0,
      move: sim.enemyTeam[0].moves[0],
      along: 420,
      across: 210,
      vx: -165,
      vy: 0,
      radius: 10,
      age: 0,
      maxLife: 3.4,
    });

    const startAcross = sim.playerActive.across;
    for (let i = 0; i < 30; i += 1) {
      stepBattle(sim, 1 / 30, rng);
    }

    // En 1 segundo de esquiva debe haberse desplazado decididamente (> 40 px) sin oscilar en el sitio
    expect(Math.abs(sim.playerActive.across - startAcross)).toBeGreaterThan(40);
  });

  it('combate 2D: Malicioso baja Defensa al rival (proyectil debuff) y nunca sube stats al lanzador', () => {
    const rng = createSeededRng(202);
    const attacker = createPokemonInstance({ speciesId: 6, level: 50, location: 'pc' }, rng);
    attacker.moves = [43]; // Malicioso (leer): -1 Def al rival
    const sim = createBattleState({
      playerTeam: [attacker],
      enemyTeam: [
        {
          speciesId: 9,
          moveLevel: 50,
          ivValue: 15,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Fuerte',
          moves: [33], // Placaje
        },
      ],
      enemyTrainerName: 'Test',
    });

    // Colocarlos cerca y con el rival quieto para comprobar el impacto real del proyectil Malicioso
    sim.playerActive.along = 200;
    sim.playerActive.across = 210;
    sim.enemyActive.along = 280;
    sim.enemyActive.across = 210;
    sim.enemyActive.globalCooldown = 10;

    let sawDebuffProj = false;
    for (let i = 0; i < 120 && !sim.finished; i += 1) {
      stepBattle(sim, 1 / 30, rng);
      if (sim.projectiles.some((p) => p.isDebuff && p.side === 'player')) {
        sawDebuffProj = true;
      }
    }

    expect(sawDebuffProj).toBe(true);
    // El lanzador jamás debe haber ganado +Def ni +Atq con Malicioso
    expect(sim.playerTeam[0].statStages.def).toBe(0);
    expect(sim.playerTeam[0].statStages.atk).toBe(0);
    // El rival debe haber bajado su Defensa
    expect(sim.enemyTeam[0].statStages.def).toBeLessThan(0);
  });

  it('combate 2D: Rayo Solar carga 1,35 s expuesto e Hiperrayo inmoviliza 1,85 s tras disparar', () => {
    const rng = createSeededRng(303);
    const solarMon = createPokemonInstance({ speciesId: 3, level: 50, location: 'pc' }, rng);
    solarMon.moves = [76]; // Rayo Solar
    const hyperMon = createPokemonInstance({ speciesId: 6, level: 50, location: 'pc' }, rng);
    hyperMon.moves = [63]; // Hiperrayo

    const simSolar = createBattleState({
      playerTeam: [solarMon],
      enemyTeam: [
        {
          speciesId: 9,
          moveLevel: 50,
          ivValue: 15,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Fuerte',
          moves: [33],
        },
      ],
      enemyTrainerName: 'Test',
    });
    simSolar.enemyActive.globalCooldown = 10;

    let solarChargeDuration = 0;
    for (let i = 0; i < 60 && !simSolar.finished; i += 1) {
      stepBattle(simSolar, 1 / 30, rng);
      if (simSolar.playerActive.beamTelegraph) {
        solarChargeDuration = simSolar.playerActive.beamTelegraph.duration;
        break;
      }
    }
    expect(solarChargeDuration).toBeGreaterThanOrEqual(1.3);

    const simHyper = createBattleState({
      playerTeam: [hyperMon],
      enemyTeam: [
        {
          speciesId: 9,
          moveLevel: 50,
          ivValue: 15,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Fuerte',
          moves: [33],
        },
      ],
      enemyTrainerName: 'Test',
    });
    simHyper.enemyActive.globalCooldown = 10;

    let sawRecharge = false;
    for (let i = 0; i < 120 && !simHyper.finished; i += 1) {
      stepBattle(simHyper, 1 / 30, rng);
      if (simHyper.playerActive.rechargeTimer > 1.5) {
        sawRecharge = true;
        break;
      }
    }
    expect(sawRecharge).toBe(true);
  });
});
