import { describe, expect, it } from 'vitest';
import { POKEMON_TYPES, BATTLE_FLAT_LEVEL } from '../../src/types';
import { TYPE_CHART, getTypeEffectiveness } from '../../src/data/typeChart';
import {
  MOVES_LIST,
  MOVE_MAP,
  getSpeciesLearnset,
  getLearnableMovesAtLevel,
  pickDefaultMovesForSpecies,
} from '../../src/data/battleCatalog';
import { REGION_LEAGUES, ROUTE_TRAINER_ARCHETYPES } from '../../src/data/league';
import { REGIONS } from '../../src/data/regions';
import { SPECIES_LIST, getSpeciesById } from '../../src/data/speciesCatalog';

describe('Datos de Combate — Paso 79.0', () => {
  it('tabla de tipos 18×18 completa con inmunidades, dobles resistencias y 4×', () => {
    expect(Object.keys(TYPE_CHART)).toHaveLength(18);
    for (const atk of POKEMON_TYPES) {
      expect(Object.keys(TYPE_CHART[atk])).toHaveLength(18);
    }

    // Inmunidades clásicas
    expect(getTypeEffectiveness('Normal', ['Fantasma'])).toBe(0);
    expect(getTypeEffectiveness('Lucha', ['Fantasma'])).toBe(0);
    expect(getTypeEffectiveness('Eléctrico', ['Tierra'])).toBe(0);
    expect(getTypeEffectiveness('Tierra', ['Volador'])).toBe(0);
    expect(getTypeEffectiveness('Psíquico', ['Siniestro'])).toBe(0);
    expect(getTypeEffectiveness('Dragón', ['Hada'])).toBe(0);
    expect(getTypeEffectiveness('Veneno', ['Acero'])).toBe(0);

    // Dobles tipos: 4×, 0.25×, 1× (2× * 0.5×) y Gen 6+ Acero neutro a Fantasma/Siniestro
    expect(getTypeEffectiveness('Agua', ['Fuego', 'Tierra'])).toBe(4);
    expect(getTypeEffectiveness('Planta', ['Fuego', 'Volador'])).toBe(0.25);
    expect(getTypeEffectiveness('Eléctrico', ['Agua', 'Planta'])).toBe(1);
    expect(getTypeEffectiveness('Fantasma', ['Acero'])).toBe(1);
    expect(getTypeEffectiveness('Siniestro', ['Acero'])).toBe(1);
  });

  it('catálogo de movimientos ES y arquetipos 2D íntegros', () => {
    expect(MOVES_LIST.length).toBeGreaterThan(500);
    const validArchetypes = new Set([
      'melee_dash',
      'projectile',
      'beam',
      'aoe_pulse',
      'buff_self',
      'debuff_target',
      'heal',
    ]);
    const validTypes = new Set<string>(POKEMON_TYPES);

    for (const move of MOVES_LIST) {
      expect(move.id).toBeGreaterThan(0);
      expect(move.name.trim().length).toBeGreaterThan(0);
      expect(validTypes.has(move.type)).toBe(true);
      expect(validArchetypes.has(move.archetype2D)).toBe(true);
      expect(MOVE_MAP.get(move.id)).toBe(move);
    }
  });

  it('1.052/1.052 especies tienen learnset por nivel válido con referencias en moves.json', () => {
    expect(SPECIES_LIST).toHaveLength(1052);

    for (const sp of SPECIES_LIST) {
      const learnset = getSpeciesLearnset(sp.id);
      expect(learnset.length).toBeGreaterThan(0);

      let prevLevel = 1;
      for (const entry of learnset) {
        expect(entry.level).toBeGreaterThanOrEqual(1);
        expect(entry.level).toBeGreaterThanOrEqual(prevLevel);
        prevLevel = entry.level;
        expect(MOVE_MAP.has(entry.moveId)).toBe(true);
      }

      const picked = pickDefaultMovesForSpecies(sp.id, 50);
      expect(picked.length).toBeGreaterThanOrEqual(1);
      expect(picked.length).toBeLessThanOrEqual(4);
    }
  });

  it('respeta estrictamente el nivel de aprendizaje en getLearnableMovesAtLevel', () => {
    // Charmander (#4): aprende Lanzallamas/Furia Dragón/Envite Ígneo más allá de Nv. 10
    const atLv5 = getLearnableMovesAtLevel(4, 5);
    const atLv50 = getLearnableMovesAtLevel(4, 50);
    expect(atLv5.length).toBeGreaterThan(0);
    expect(atLv50.length).toBeGreaterThan(atLv5.length);
    for (const entry of atLv5) {
      expect(entry.level).toBeLessThanOrEqual(5);
    }
  });

  it('9 Ligas Regionales completas: 8 gimnasios con pre-entrenadores + Líder 6 Pokémon + Alto Mando + Campeón', () => {
    expect(BATTLE_FLAT_LEVEL).toBe(50);
    expect(REGION_LEAGUES).toHaveLength(REGIONS.length);
    expect(ROUTE_TRAINER_ARCHETYPES.length).toBeGreaterThanOrEqual(10);

    // Kanto incluye los 2 entrenadores de introducción/tutorial antes del Gimnasio 1
    const kanto = REGION_LEAGUES[0];
    expect(kanto.regionId).toBe('kanto');
    expect(kanto.introTrainers).toHaveLength(2);
    expect(kanto.introTrainers[0].team).toHaveLength(1);
    expect(kanto.introTrainers[1].team).toHaveLength(2);

    const seenTrainerIds = new Set<string>();

    for (const league of REGION_LEAGUES) {
      expect(league.gyms).toHaveLength(8);
      expect(league.eliteFour).toHaveLength(4);
      expect(league.champion.role).toBe('champion');

      // Reglas del Alto Mando + Campeón
      expect(league.eliteGauntletRules.isLeagueGauntlet).toBe(true);
      expect(league.eliteGauntletRules.allowHealBetweenBattles).toBe(true);
      expect(league.eliteGauntletRules.allowTeamChange).toBe(false);
      expect(league.eliteGauntletRules.allowTraining).toBe(false);
      expect(league.eliteGauntletRules.allowAbandon).toBe(true);

      let prevGymMoveLevel = 0;
      for (const gym of league.gyms) {
        expect(seenTrainerIds.has(gym.id)).toBe(false);
        seenTrainerIds.add(gym.id);

        // Reglas del Gimnasio: sin curar ni cambiar entre previos y líder, con abandono
        expect(gym.allowHealBetweenBattles).toBe(false);
        expect(gym.allowTeamChange).toBe(false);
        expect(gym.allowAbandon).toBe(true);
        expect(gym.preTrainers.length).toBeGreaterThanOrEqual(1);

        // Líder siempre con 6 Pokémon
        expect(gym.leaderTeam).toHaveLength(6);
        expect(gym.rewardMoney).toBeGreaterThan(0);
        expect(gym.rewardPe).toBeGreaterThan(0);

        // Progresión creciente de moveLevel dentro de la región
        const gymMoveLevel = gym.leaderTeam[0].moveLevel;
        expect(gymMoveLevel).toBeGreaterThan(prevGymMoveLevel);
        prevGymMoveLevel = gymMoveLevel;

        // Transición entre gimnasios (1..7 tienen checkpoint de ruta; 8 apunta a la Liga)
        if (gym.order < 8) {
          expect(gym.routeCheckpointAfter).not.toBeNull();
          expect(gym.routeCheckpointAfter!.battleCount).toBeGreaterThanOrEqual(1);
        } else {
          expect(gym.routeCheckpointAfter).toBeNull();
        }

        // Validar especies, EVs ≤ 510 y movimientos resolubles en previos y líder
        for (const pre of gym.preTrainers) {
          expect(pre.team.length).toBeGreaterThanOrEqual(1);
          for (const mon of pre.team) {
            expect(getSpeciesById(mon.speciesId)).toBeDefined();
            const evSum = mon.evs.hp + mon.evs.atk + mon.evs.def + mon.evs.spa + mon.evs.spd + mon.evs.spe;
            expect(evSum).toBeLessThanOrEqual(510);
            expect(pickDefaultMovesForSpecies(mon.speciesId, mon.moveLevel).length).toBeGreaterThanOrEqual(1);
          }
        }
        for (const mon of gym.leaderTeam) {
          expect(getSpeciesById(mon.speciesId)).toBeDefined();
          const evSum = mon.evs.hp + mon.evs.atk + mon.evs.def + mon.evs.spa + mon.evs.spd + mon.evs.spe;
          expect(evSum).toBeLessThanOrEqual(510);
          expect(pickDefaultMovesForSpecies(mon.speciesId, mon.moveLevel).length).toBeGreaterThanOrEqual(1);
        }
      }

      // Validar Alto Mando (4) + Campeón (1): siempre 6 Pokémon y moveLevel ≥ último gimnasio
      for (const elite of [...league.eliteFour, league.champion]) {
        expect(seenTrainerIds.has(elite.id)).toBe(false);
        seenTrainerIds.add(elite.id);
        expect(elite.team).toHaveLength(6);
        expect(elite.team[0].moveLevel).toBeGreaterThan(prevGymMoveLevel);
        expect(elite.rematchMoveLevel).toBeGreaterThanOrEqual(elite.team[0].moveLevel);
        expect(elite.rematchRewardMoney).toBeGreaterThan(elite.rewardMoney);
        expect(elite.rematchRewardPe).toBeGreaterThan(elite.rewardPe);
        for (const mon of elite.team) {
          expect(getSpeciesById(mon.speciesId)).toBeDefined();
          const evSum = mon.evs.hp + mon.evs.atk + mon.evs.def + mon.evs.spa + mon.evs.spd + mon.evs.spe;
          expect(evSum).toBeLessThanOrEqual(510);
          expect(pickDefaultMovesForSpecies(mon.speciesId, mon.moveLevel).length).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });
});
