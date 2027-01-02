import { describe, expect, it } from 'vitest';
import { getExpeditionZoneById } from '../../src/data/expeditions';
import { REGIONS } from '../../src/data/regions';
import {
  applyNatureMint,
  areWildDittosUnlocked,
  assignPokemonToBreedingZone,
  assignPokemonToHabitat,
  BREEDING_XP_RATE_FACTOR,
  buyShopItem,
  calculatePokemonBattleStats,
  clearBreedingZone,
  countProtectedDittos,
  createPokemonInstance,
  createSeededRng,
  DITTO_ENDGAME_ZONE_IDS,
  DITTO_SPECIES_ID,
  getEffectiveBattleNature,
  getHabitatBreedingZones,
  getOwnedConsumableCount,
  getZoneEncounterPool,
  grantSecondDittoIfEligible,
  HABITAT_XP_RATE_FACTOR,
  movePokemonToPc,
  releasePokemon,
  TRAINING_XP_RATE_FACTOR,
  updateBreedingZoneOptions,
  updateBreedingZoneTargets,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { RegionLeagueProgress, SaveState } from '../../src/types';

function makeCompletedLeagueState(completedCount: number): SaveState {
  const base = createInitialSaveState();
  const byRegion: Record<string, RegionLeagueProgress> = {};
  for (let i = 0; i < Math.min(completedCount, REGIONS.length); i += 1) {
    byRegion[REGIONS[i].id] = {
      introClearedCount: 1,
      badgesEarned: 8,
      routeBattlesCleared: 0,
      championCleared: true,
      rematchClears: 0,
    };
  }
  return {
    ...base,
    leagueProgress: {
      byRegion,
      activeGauntlet: null,
    },
  };
}

describe('Paso 91 — QoL de Cría, Ditto, EXP y Mentas de Naturaleza', () => {
  it('al vaciar una Zona de Cría resetea groupId, useCustomSettings, targetNature y targetAbility', () => {
    const rng = createSeededRng(9101);
    const mon = createPokemonInstance(
      {
        speciesId: 12, // Butterfree
        level: 20,
        gender: 'M',
        location: 'pc',
      },
      rng,
    );
    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [mon],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;
    const assigned = assignPokemonToBreedingZone(state, 'bicho', zoneId, mon.uid, 'breeder');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    const opts = updateBreedingZoneOptions(state, 'bicho', zoneId, { autoRelease: true });
    expect(opts.ok).toBe(true);
    if (!opts.ok) return;
    state = opts.state;

    const targets = updateBreedingZoneTargets(state, 'bicho', zoneId, {
      targetNature: 'Modesta',
      targetAbility: 'Ojo Compuesto',
    });
    expect(targets.ok).toBe(true);
    if (!targets.ok) return;
    state = targets.state;

    // 1) Retirar el último Pokémon al PC resetea por completo la zona
    const moved = movePokemonToPc(state, mon.uid);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    const zAfterMove = getHabitatBreedingZones(moved.state.habitats.bicho)[0];
    expect(zAfterMove.groupId).toBeNull();
    expect(zAfterMove.useCustomSettings).toBe(false);
    expect(zAfterMove.targetNature).toBeNull();
    expect(zAfterMove.targetAbility).toBeNull();

    // 2) clearBreedingZone también resetea useCustomSettings, targetNature y targetAbility
    const cleared = clearBreedingZone(state, 'bicho', zoneId);
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    const zAfterClear = getHabitatBreedingZones(cleared.state.habitats.bicho)[0];
    expect(zAfterClear.groupId).toBeNull();
    expect(zAfterClear.useCustomSettings).toBe(false);
    expect(zAfterClear.targetNature).toBeNull();
    expect(zAfterClear.targetAbility).toBeNull();
  });

  it('Menta de Naturaleza cuesta 15.000 ₽ + 2 PE, se consume y solo cambia stats de combate (no nature de cría)', () => {
    const rng = createSeededRng(9102);
    const mon = createPokemonInstance(
      {
        speciesId: 6, // Charizard
        level: 50,
        nature: 'Modesta', // +AtE / -Atq
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        location: 'pc',
      },
      rng,
    );
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 20_000,
      specialPoints: 5,
      pokemon: [mon],
    };

    const bought = buyShopItem(state, 'menta_naturaleza');
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    state = bought.state;
    expect(state.money).toBe(5_000);
    expect(state.specialPoints).toBe(3);
    expect(getOwnedConsumableCount(state, 'menta_naturaleza')).toBe(1);

    const beforeStats = calculatePokemonBattleStats(mon, 50)!;

    const minted = applyNatureMint(state, mon.uid, 'Firme'); // +Atq / -AtE
    expect(minted.ok).toBe(true);
    if (!minted.ok) return;
    state = minted.state;

    expect(getOwnedConsumableCount(state, 'menta_naturaleza')).toBe(0);
    const updatedMon = state.pokemon.find((p) => p.uid === mon.uid)!;
    // La naturaleza original (cría) se mantiene intacta; la de combate es Firme
    expect(updatedMon.nature).toBe('Modesta');
    expect(updatedMon.mintNature).toBe('Firme');
    expect(getEffectiveBattleNature(updatedMon)).toBe('Firme');

    const afterStats = calculatePokemonBattleStats(updatedMon, 50)!;
    expect(afterStats.atk).toBeGreaterThan(beforeStats.atk);
    expect(afterStats.spa).toBeLessThan(beforeStats.spa);
  });

  it('entrega 2.º Ditto al completar 4 Ligas, habilita Ditto salvaje tras 9 Ligas y protege el último Ditto', () => {
    const rng = createSeededRng(9103);
    const firstDitto = createPokemonInstance(
      {
        speciesId: DITTO_SPECIES_ID,
        level: 5,
        location: 'pc',
      },
      rng,
    );

    // Con 3 Ligas aún no se entrega el 2.º Ditto
    const state3: SaveState = {
      ...makeCompletedLeagueState(3),
      pokemon: [firstDitto],
    };
    const grant3 = grantSecondDittoIfEligible(state3, rng);
    expect(grant3.grantedDitto).toBeNull();
    expect(countProtectedDittos(grant3.state)).toBe(1);

    // Con 1 solo Ditto, soltarlo o exponerlo en hábitat Normal está bloqueado
    const state3NormalOpen: SaveState = {
      ...state3,
      habitats: {
        ...state3.habitats,
        normal: { ...state3.habitats.normal, unlocked: true },
      },
    };
    expect(releasePokemon(state3NormalOpen, firstDitto.uid).ok).toBe(false);
    expect(assignPokemonToHabitat(state3NormalOpen, firstDitto.uid, 'normal').ok).toBe(false);

    // Con 4 Ligas se entrega el 2.º Ditto una sola vez (idempotente)
    const state4: SaveState = {
      ...makeCompletedLeagueState(4),
      pokemon: [firstDitto],
    };
    const grant4 = grantSecondDittoIfEligible(state4, rng);
    expect(grant4.grantedDitto).not.toBeNull();
    expect(grant4.state.secondDittoRewardClaimed).toBe(true);
    expect(countProtectedDittos(grant4.state)).toBe(2);
    expect(grantSecondDittoIfEligible(grant4.state, rng).grantedDitto).toBeNull();

    // Con 2 Dittos protegidos, se puede soltar el excedente pero el último sigue protegido
    const releasedOne = releasePokemon(grant4.state, grant4.grantedDitto!.uid);
    expect(releasedOne.ok).toBe(true);
    if (releasedOne.ok) {
      expect(countProtectedDittos(releasedOne.state)).toBe(1);
      expect(releasePokemon(releasedOne.state, firstDitto.uid).ok).toBe(false);
    }

    // Ditto salvaje solo tras completar las 9 Ligas en las 9 zonas designadas (1 por región)
    const state8 = makeCompletedLeagueState(8);
    const state9 = makeCompletedLeagueState(9);
    expect(areWildDittosUnlocked(state8)).toBe(false);
    expect(areWildDittosUnlocked(state9)).toBe(true);
    expect(DITTO_ENDGAME_ZONE_IDS.length).toBe(9);

    for (const zoneId of DITTO_ENDGAME_ZONE_IDS) {
      const zone = getExpeditionZoneById(zoneId);
      expect(zone).toBeDefined();
      if (!zone) continue;
      const poolWithout = getZoneEncounterPool(zone, state8.discoveredSpeciesIds, {
        includeWildDitto: false,
      });
      const poolWith = getZoneEncounterPool(zone, state9.discoveredSpeciesIds, {
        includeWildDitto: true,
      });
      expect(poolWithout.all.some((s) => s.id === DITTO_SPECIES_ID)).toBe(false);
      expect(poolWith.special.some((s) => s.id === DITTO_SPECIES_ID)).toBe(true);
    }
  });

  it('fija la EXP de Entrenamiento en 0,5×, Hábitats en 0,1× y Cría en 0× (Paso 97)', () => {
    expect(TRAINING_XP_RATE_FACTOR).toBe(0.5);
    expect(BREEDING_XP_RATE_FACTOR).toBe(0);
    expect(HABITAT_XP_RATE_FACTOR).toBe(0.1);
  });
});
