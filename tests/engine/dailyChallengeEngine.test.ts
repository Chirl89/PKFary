import { describe, expect, it } from 'vitest';
import { getRegionSpecies } from '../../src/data/regions';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  closeAbandonedDailyChallengeOnBoot,
  completeDailyChallengeBattle,
  createPokemonInstance,
  createSeededRng,
  DAILY_ELITE_CHANCE,
  DAILY_ELITE_SPECIAL_ITEM_CHANCE,
  declineDailyChallenge,
  DITTO_SPECIES_ID,
  ensureDailyChallengeForToday,
  getDailyChallengeForToday,
  getEligibleMissingGenderSpeciesForDailyReward,
  getEligibleNewLineSpeciesForDailyReward,
  getOwnedItemCount,
  hasPendingDailyChallenge,
  isDailyChallengeUnlocked,
  startDailyChallengeBattle,
  type BattleOutcome,
  type Rng,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function makeUnlockedStateWithTeam(badgesKanto = 1): SaveState {
  const base = createInitialSaveState();
  const charizard = createPokemonInstance(
    {
      speciesId: 6, // Charizard
      level: 50,
      gender: 'M',
      location: 'pc',
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      isShiny: false,
    },
    createSeededRng(101),
  );

  return {
    ...base,
    pokemon: [charizard],
    battleTeamUids: [charizard.uid],
    discoveredSpeciesIds: [4, 5, 6],
    seenSpeciesIds: [4, 5, 6],
    leagueProgress: {
      byRegion: {
        kanto: {
          introClearedCount: 1,
          badgesEarned: badgesKanto,
          routeBattlesCleared: 0,
          championCleared: false,
          rematchClears: 0,
        },
      },
      activeGauntlet: null,
    },
  };
}

function makeOutcome(
  winner: 'player' | 'enemy',
  teamUid: string,
  hpRemaining = 80,
): BattleOutcome {
  return {
    winner,
    reason: 'all_fainted',
    elapsedSeconds: 42,
    playerResults: [
      {
        uid: teamUid,
        speciesId: 6,
        speciesName: 'Charizard',
        hpRemaining: winner === 'player' ? hpRemaining : 0,
        maxHp: 153,
        fainted: winner !== 'player',
        damageDealt: 210,
        kos: winner === 'player' ? 3 : 1,
      },
    ],
    enemyRemainingCount: winner === 'player' ? 0 : 2,
    enemyTotalCount: 3,
  };
}

function fixedRng(values: number[]): Rng {
  let idx = 0;
  return {
    next: () => {
      const val = values[Math.min(idx, values.length - 1)] ?? 0.5;
      idx += 1;
      return val;
    },
  };
}

describe('dailyChallengeEngine (Paso 94)', () => {
  it('se desbloquea solo tras ganar la 1.ª medalla y fuera del tutorial', () => {
    const noBadges = makeUnlockedStateWithTeam(0);
    expect(isDailyChallengeUnlocked(noBadges)).toBe(false);
    expect(hasPendingDailyChallenge(noBadges, '2026-12-31')).toBe(false);

    const withBadge = makeUnlockedStateWithTeam(1);
    expect(isDailyChallengeUnlocked(withBadge)).toBe(true);
    expect(hasPendingDailyChallenge(withBadge, '2026-12-31')).toBe(true);

    const inTutorial: SaveState = {
      ...withBadge,
      tutorial: { step: 'first_battle', completed: false },
    };
    expect(isDailyChallengeUnlocked(inTutorial)).toBe(false);
  });

  it('genera 1 reto por fecha local YYYY-MM-DD, bloquea con gauntlet activo y consume intento ante rechazo, derrota o recarga (anti-save-scum)', () => {
    const state = ensureDailyChallengeForToday(makeUnlockedStateWithTeam(2), '2026-12-31');
    const daily = getDailyChallengeForToday(state, '2026-12-31');
    expect(daily).not.toBeNull();
    expect(daily?.status).toBe('pending');
    expect(daily?.team.length).toBeGreaterThanOrEqual(3);

    // Bloqueo si hay un gauntlet activo (Gimnasio / Alto Mando)
    const withGauntlet: SaveState = {
      ...state,
      leagueProgress: {
        ...state.leagueProgress!,
        activeGauntlet: {
          kind: 'gym',
          regionId: 'kanto',
          targetId: 'kanto-gym-3',
          stepIndex: 0,
          lockedTeamUids: state.battleTeamUids ?? [],
        },
      },
    };
    const blockedRes = startDailyChallengeBattle(withGauntlet, '2026-12-31');
    expect(blockedRes.ok).toBe(false);

    // Rechazar consume el día
    const declinedRes = declineDailyChallenge(state, '2026-12-31');
    expect(declinedRes.ok).toBe(true);
    if (declinedRes.ok) {
      expect(declinedRes.state.dailyChallenge?.status).toBe('declined');
      expect(hasPendingDailyChallenge(declinedRes.state, '2026-12-31')).toBe(false);
      // Al día siguiente se genera uno nuevo
      expect(hasPendingDailyChallenge(declinedRes.state, '2027-01-01')).toBe(true);
    }

    // Aceptar marca in_progress inmediatamente y recargar cierra como lost (anti-save-scum)
    const started = startDailyChallengeBattle(state, '2026-12-31');
    expect(started.ok).toBe(true);
    expect(started.state.dailyChallenge?.status).toBe('in_progress');
    expect(started.battleOptions).toBeDefined();

    const afterReload = closeAbandonedDailyChallengeOnBoot(started.state);
    expect(afterReload.dailyChallenge?.status).toBe('lost');
    const retryAfterReload = startDailyChallengeBattle(afterReload, '2026-12-31');
    expect(retryAfterReload.ok).toBe(false);

    // Derrota aplica daño/KO y consume el día
    const lost = completeDailyChallengeBattle(
      started.state,
      makeOutcome('enemy', state.battleTeamUids![0]),
      createSeededRng(5),
    );
    expect(lost.ok).toBe(true);
    expect(lost.won).toBe(false);
    expect(lost.state.dailyChallenge?.status).toBe('lost');
    expect(lost.state.pokemon[0].battleIsKo).toBe(true);
  });

  it('excluye Legendarios, Ditto y regiones bloqueadas en recompensas de especies y detecta género faltante de Charizard ♂', () => {
    const state = makeUnlockedStateWithTeam(2); // Solo Kanto desbloqueada, posee Charizard ♂
    const newLines = getEligibleNewLineSpeciesForDailyReward(state);
    expect(newLines.length).toBeGreaterThan(0);

    const kantoIds = new Set(getRegionSpecies('kanto').map((s) => s.id));
    for (const sp of newLines) {
      expect(sp.isLegendary).toBe(false);
      expect(sp.id).not.toBe(DITTO_SPECIES_ID);
      expect(kantoIds.has(sp.id)).toBe(true);
      // No debe sugerir Charmander porque la línea (baseStageId=4) ya está descubierta
      expect(sp.baseStageId).not.toBe(4);
    }

    const missingGender = getEligibleMissingGenderSpeciesForDailyReward(state);
    expect(missingGender.length).toBe(1);
    expect(missingGender[0].species.id).toBe(4); // Charmander
    expect(missingGender[0].missingGender).toBe('F');
  });

  it('otorga objetos especiales de cría SOLO en retos Élite (5 % × 20 % = 1 % total global) y entrega premios atómicamente', () => {
    expect(Number((DAILY_ELITE_CHANCE * DAILY_ELITE_SPECIAL_ITEM_CHANCE).toFixed(4))).toBe(0.01);

    // Forzar reto NORMAL (rng = 0.9 >= 0.20)
    const normalState = ensureDailyChallengeForToday(
      makeUnlockedStateWithTeam(3),
      '2026-12-31',
      fixedRng([0.9, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]),
    );
    expect(normalState.dailyChallenge?.tier).toBe('normal');

    const startedNormal = startDailyChallengeBattle(normalState, '2026-12-31');
    expect(startedNormal.ok).toBe(true);

    // Incluso con rng = 0.0 (menor que 0.05), un reto NORMAL jamás da objeto especial
    const normalWin = completeDailyChallengeBattle(
      startedNormal.state,
      makeOutcome('player', normalState.battleTeamUids![0], 90),
      fixedRng([0.0, 0.0, 0.0, 0.5, 0.5, 0.5]),
    );
    expect(normalWin.ok).toBe(true);
    expect(normalWin.won).toBe(true);
    expect(normalWin.reward?.kind).not.toBe('special_item');
    expect(normalWin.reward?.isSpecialItem).not.toBe(true);
    expect(normalWin.state.money).toBeGreaterThan(normalState.money);
    expect(normalWin.state.specialPoints).toBeGreaterThan(normalState.specialPoints);
    // Verifica daño de PS aplicado (90 < 153)
    expect(normalWin.state.pokemon[0].battleCurrentHp).toBe(90);

    // Si tocó especie nueva, debe estar en PC, descubierta y no ser Legendario ni Ditto
    if (normalWin.reward?.pokemonSpeciesId) {
      const gifted = getSpeciesById(normalWin.reward.pokemonSpeciesId);
      expect(gifted?.isLegendary).toBe(false);
      expect(gifted?.id).not.toBe(DITTO_SPECIES_ID);
      expect(normalWin.state.discoveredSpeciesIds).toContain(normalWin.reward.pokemonSpeciesId);
    }

    // Forzar reto ÉLITE (rng = 0.05 < 0.20)
    const eliteState = ensureDailyChallengeForToday(
      makeUnlockedStateWithTeam(3),
      '2027-01-02',
      fixedRng([0.05, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]),
    );
    expect(eliteState.dailyChallenge?.tier).toBe('elite');

    const startedElite = startDailyChallengeBattle(eliteState, '2027-01-02');
    expect(startedElite.ok).toBe(true);

    // Con rng = 0.01 < 0.05 en Élite -> otorga Objeto Especial de cría
    const eliteWin = completeDailyChallengeBattle(
      startedElite.state,
      makeOutcome('player', eliteState.battleTeamUids![0], 110),
      fixedRng([0.01, 0.0]),
    );
    expect(eliteWin.ok).toBe(true);
    expect(eliteWin.won).toBe(true);
    expect(eliteWin.reward?.kind).toBe('special_item');
    expect(eliteWin.reward?.isSpecialItem).toBe(true);
    expect(eliteWin.reward?.itemId).toBeDefined();
    if (eliteWin.reward?.itemId) {
      expect(getOwnedItemCount(eliteWin.state, eliteWin.reward.itemId)).toBe(1);
    }
  });
});
