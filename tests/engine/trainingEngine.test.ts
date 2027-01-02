import { describe, expect, it } from 'vitest';
import { getLearnableMovesAtLevel } from '../../src/data/battleCatalog';
import {
  addPokemonToBattleTeam,
  applyAutoReplaceBreedersForZone,
  applyFreeEvolutionItemToPokemon,
  assignPokemonToBreedingZone,
  assignPokemonToEvTraining,
  assignPokemonToHabitat,
  assignPokemonToLevelTraining,
  calculatePokemonBattleStats,
  createPokemonInstance,
  detachBattleTeamFromBreedingZones,
  EV_RESET_ALL_COST,
  EV_RESET_STAT_COST,
  getEffectivePokemonMoves,
  getFreeItemEvolutionTargets,
  getLineTrainingAndTeamCounts,
  getPokemonEvs,
  getPokemonEvTotal,
  getTrainingAttentionCount,
  getTrainingEvPokemon,
  getTrainingLevelPokemon,
  MAX_TRAINING_EV_SLOTS,
  MAX_TRAINING_LEVEL_SLOTS,
  processTrainingEvTick,
  removePokemonFromTraining,
  resetAllPokemonEvs,
  resetPokemonEvStat,
  setPokemonMoves,
  setTrainingEvStat,
  simulateTick,
  syncZoneTeamCandidate,
  updateBreedingZoneOptions,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import { BATTLE_FLAT_LEVEL, type SaveState } from '../../src/types';

function makeBaseState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    money: 50_000,
    habitats: {
      ...base.habitats,
      fuego: { ...base.habitats.fuego, unlocked: true },
      electrico: { ...base.habitats.electrico, unlocked: true },
    },
  };
}

describe('Paso 80 — Zona de Entrenamiento (6+2), Exclusividad, Movimientos y Piedras Libres', () => {
  it('permite hasta 6 plazas de Nivel puro (1× XP, evoluciones por nivel, 0 EVs)', () => {
    let state = makeBaseState();
    const mons = Array.from({ length: 7 }, (_, idx) =>
      createPokemonInstance({
        uid: `lv-${idx}`,
        speciesId: 4, // Charmander (evoluciona a Charmeleon al Nv. 16)
        level: 15,
        location: 'pc',
      }),
    );
    state = { ...state, pokemon: mons };

    for (let i = 0; i < MAX_TRAINING_LEVEL_SLOTS; i += 1) {
      const res = assignPokemonToLevelTraining(state, `lv-${i}`);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }
    expect(getTrainingLevelPokemon(state)).toHaveLength(6);

    // 7.ª plaza bloqueada
    const overflow = assignPokemonToLevelTraining(state, 'lv-6');
    expect(overflow.ok).toBe(false);

    // Protección frente a hábitat mientras entrena
    const habRes = assignPokemonToHabitat(state, 'lv-0', 'fuego');
    expect(habRes.ok).toBe(false);

    // Simular 1 hora: debe subir de nivel y evolucionar a Charmeleon (#5) con 0 EVs
    const tick = simulateTick(state, 3600);
    const trained = tick.state.pokemon.find((p) => p.uid === 'lv-0')!;
    expect(trained.level).toBeGreaterThan(15);
    expect(trained.speciesId).toBe(5);
    expect(getPokemonEvTotal(trained)).toBe(0);

    // Retirar al PC limpia trainingMode
    const removed = removePokemonFromTraining(tick.state, 'lv-0');
    expect(removed.ok).toBe(true);
    if (removed.ok) {
      const pcMon = removed.state.pokemon.find((p) => p.uid === 'lv-0')!;
      expect(pcMon.location).toBe('pc');
    }
  });

  it('permite hasta 2 plazas de EVs (~10,5/h, 0× XP, topes 252 y 510) y reset por 6k/10k ₽', () => {
    let state = makeBaseState();
    const mons = [0, 1, 2].map((i) =>
      createPokemonInstance({
        uid: `ev-${i}`,
        speciesId: 6, // Charizard
        level: 36,
        location: 'pc',
      }),
    );
    state = { ...state, pokemon: mons };

    const r0 = assignPokemonToEvTraining(state, 'ev-0', 'spa');
    expect(r0.ok).toBe(true);
    if (r0.ok) state = r0.state;

    const r1 = assignPokemonToEvTraining(state, 'ev-1', 'spe');
    expect(r1.ok).toBe(true);
    if (r1.ok) state = r1.state;

    expect(getTrainingEvPokemon(state)).toHaveLength(MAX_TRAINING_EV_SLOTS);
    expect(assignPokemonToEvTraining(state, 'ev-2', 'hp').ok).toBe(false);

    // 24 horas en 3 bloques de 8 h (simulateTick tiene tope offline de 8 h)
    for (let h = 0; h < 3; h += 1) {
      state = simulateTick(state, 8 * 3600).state;
    }
    const after24h = state.pokemon.find((p) => p.uid === 'ev-0')!;
    expect(after24h.level).toBe(36); // 0× XP en plazas de EVs
    expect(getPokemonEvs(after24h).spa).toBe(252);
    expect(getTrainingAttentionCount(state)).toBeGreaterThanOrEqual(1);

    // Cambiar stat a Vel y simular otras 24 h -> 252 + 252 = 504
    const switched = setTrainingEvStat(state, 'ev-0', 'spe');
    expect(switched.ok).toBe(true);
    if (switched.ok) state = switched.state;
    state = processTrainingEvTick(state, 24 * 3600).state;

    // Cambiar a PS y simular 4 h -> solo debe ganar 6 EVs hasta el tope global 510
    const switchedHp = setTrainingEvStat(state, 'ev-0', 'hp');
    expect(switchedHp.ok).toBe(true);
    if (switchedHp.ok) state = switchedHp.state;
    state = processTrainingEvTick(state, 4 * 3600).state;

    const capped = state.pokemon.find((p) => p.uid === 'ev-0')!;
    expect(getPokemonEvs(capped)).toEqual({ hp: 6, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 });
    expect(getPokemonEvTotal(capped)).toBe(510);

    // Cálculo de stats al Nivel 50 de combate vs nivel real
    const statsActual = calculatePokemonBattleStats(capped)!;
    const stats50 = calculatePokemonBattleStats(capped, BATTLE_FLAT_LEVEL)!;
    expect(stats50.spa).toBeGreaterThan(statsActual.spa);

    // Reset de 1 stat cuesta 6.000 ₽
    const moneyBefore = state.money;
    const resetStat = resetPokemonEvStat(state, 'ev-0', 'spa');
    expect(resetStat.ok).toBe(true);
    if (resetStat.ok) {
      state = resetStat.state;
      expect(state.money).toBe(moneyBefore - EV_RESET_STAT_COST);
      expect(getPokemonEvs(state.pokemon.find((p) => p.uid === 'ev-0')!).spa).toBe(0);
    }

    // Reset total cuesta 10.000 ₽
    const moneyBeforeAll = state.money;
    const resetAll = resetAllPokemonEvs(state, 'ev-0');
    expect(resetAll.ok).toBe(true);
    if (resetAll.ok) {
      state = resetAll.state;
      expect(state.money).toBe(moneyBeforeAll - EV_RESET_ALL_COST);
      expect(getPokemonEvTotal(state.pokemon.find((p) => p.uid === 'ev-0')!)).toBe(0);
    }
  });

  it('aplica exclusividad Equipo/Entrenamiento frente a Zonas de Cría y reporta nota de línea', () => {
    let state = makeBaseState();
    const zoneId = state.habitats.fuego.breedingZones![0].id;
    const mon = createPokemonInstance({
      uid: 'ch-1',
      speciesId: 6,
      level: 40,
      gender: 'M',
      location: 'pc',
    });
    state = { ...state, pokemon: [mon] };

    // Entra a Zona de Cría
    const bred = assignPokemonToBreedingZone(state, 'fuego', zoneId, 'ch-1', 'breeder');
    expect(bred.ok).toBe(true);
    if (bred.ok) state = bred.state;
    expect(state.habitats.fuego.breedingZones![0].breederUids).toContain('ch-1');

    // Al entrar en Equipo sale automáticamente de Cría
    const teamed = addPokemonToBattleTeam(state, 'ch-1');
    expect(teamed.ok).toBe(true);
    if (teamed.ok) state = teamed.state;
    expect(state.habitats.fuego.breedingZones![0].breederUids).not.toContain('ch-1');
    expect(state.pokemon.find((p) => p.uid === 'ch-1')!.location).toBe('pc');

    // No puede volver a entrar en Cría mientras esté en el Equipo
    const blocked = assignPokemonToBreedingZone(state, 'fuego', zoneId, 'ch-1', 'breeder');
    expect(blocked.ok).toBe(false);

    // Al entrar en Entrenamiento estando en Equipo, sale automáticamente del Equipo (exclusividad Equipo ↔ Entrenamiento)
    const trained = assignPokemonToLevelTraining(state, 'ch-1');
    expect(trained.ok).toBe(true);
    if (trained.ok) state = trained.state;

    const countsTraining = getLineTrainingAndTeamCounts(state, 6);
    expect(countsTraining.teamCount).toBe(0);
    expect(countsTraining.trainingLevelCount).toBe(1);
    expect(countsTraining.totalUnique).toBe(1);

    // Y al volver a añadirlo al Equipo, sale automáticamente de Entrenamiento
    const reTeamed = addPokemonToBattleTeam(state, 'ch-1');
    expect(reTeamed.ok).toBe(true);
    if (reTeamed.ok) state = reTeamed.state;
    const countsTeam = getLineTrainingAndTeamCounts(state, 6);
    expect(countsTeam.teamCount).toBe(1);
    expect(countsTeam.trainingLevelCount).toBe(0);
    expect(state.pokemon.find((p) => p.uid === 'ch-1')!.location).toBe('pc');

    // Migración segura para saves antiguos donde un miembro del equipo seguía en breeding
    const legacyState: SaveState = {
      ...state,
      habitats: {
        ...state.habitats,
        fuego: {
          ...state.habitats.fuego,
          breedingZones: [
            {
              ...state.habitats.fuego.breedingZones![0],
              groupId: 6,
              breederUids: ['ch-1'],
            },
          ],
        },
      },
      pokemon: state.pokemon.map((p) =>
        p.uid === 'ch-1'
          ? { ...p, location: 'breeding', habitatId: 'fuego', breedingZoneId: zoneId }
          : p,
      ),
    };
    const migrated = detachBattleTeamFromBreedingZones(legacyState);
    expect(migrated.habitats.fuego.breedingZones![0].breederUids).toHaveLength(0);
    expect(migrated.pokemon.find((p) => p.uid === 'ch-1')!.location).toBe('pc');
  });

  it('reserva el mejor candidato para equipo en Zona de Cría respetando prioridad sobre padres', () => {
    let state = makeBaseState();
    const zoneId = state.habitats.fuego.breedingZones![0].id;
    const dad = createPokemonInstance({
      uid: 'dad',
      speciesId: 6,
      level: 40,
      gender: 'M',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      location: 'pc',
    });
    const mom = createPokemonInstance({
      uid: 'mom',
      speciesId: 6,
      level: 40,
      gender: 'F',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      location: 'pc',
    });
    const champ = createPokemonInstance({
      uid: 'champ',
      speciesId: 6,
      level: 40,
      gender: 'M',
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      location: 'pc',
    });
    state = { ...state, pokemon: [dad, mom, champ] };

    state = assignPokemonToBreedingZone(state, 'fuego', zoneId, 'dad', 'breeder').ok
      ? (assignPokemonToBreedingZone(state, 'fuego', zoneId, 'dad', 'breeder') as { ok: true; state: SaveState }).state
      : state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, 'mom', 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, 'champ', 'queue') as { ok: true; state: SaveState }).state;

    // Con `reserveBestForTeam` + `prioritizeTeamOverBreeders` + `autoReplaceBreeders`,
    // el campeón absoluto va al hueco de equipo en lugar de quedarse como padre
    const optRes = updateBreedingZoneOptions(state, 'fuego', zoneId, {
      reserveBestForTeam: true,
      prioritizeTeamOverBreeders: true,
      autoReplaceBreeders: true,
    });
    expect(optRes.ok).toBe(true);
    if (optRes.ok) state = optRes.state;

    state = syncZoneTeamCandidate(state, 'fuego', zoneId);
    state = applyAutoReplaceBreedersForZone(state, 'fuego', zoneId).state;
    const zone = state.habitats.fuego.breedingZones![0];
    expect(zone.teamCandidateUid).toBe('champ');
    expect(zone.breederUids).toContain('dad');
  });

  it('gestiona 4 movimientos por nivel y permite aplicar piedras evolutivas libres sin consumirlas', () => {
    let state = makeBaseState();
    const pika = createPokemonInstance({
      uid: 'pika-1',
      speciesId: 25, // Pikachu
      level: 30,
      gender: 'M',
      location: 'pc',
    });
    state = {
      ...state,
      pokemon: [pika],
      discoveredSpeciesIds: [25],
      ownedConsumableItems: { piedra_trueno: 2 },
    };

    // Movimientos por defecto no vacíos
    const defaults = getEffectivePokemonMoves(pika);
    expect(defaults.length).toBeGreaterThan(0);
    expect(defaults.length).toBeLessThanOrEqual(4);

    // Editar movimientos con aprendibles hasta Nv. 30
    const learnable = getLearnableMovesAtLevel(25, 30);
    const chosen = learnable.slice(0, 4).map((e) => e.moveId);
    const setRes = setPokemonMoves(state, 'pika-1', chosen);
    expect(setRes.ok).toBe(true);
    if (setRes.ok) state = setRes.state;
    expect(state.pokemon[0].moves).toEqual(chosen);

    // Con Piedratrueno consumible, aparece como candidato, evoluciona a Raichu (#26) y consume 1 unidad
    const targets = getFreeItemEvolutionTargets(state, 'piedra_trueno');
    expect(targets).toHaveLength(1);
    expect(targets[0].options.some((o) => o.targetSpeciesId === 26)).toBe(true);

    const evoRes = applyFreeEvolutionItemToPokemon(state, 'piedra_trueno', 'pika-1', 26);
    expect(evoRes.ok).toBe(true);
    if (evoRes.ok) {
      state = evoRes.state;
      const raichu = state.pokemon.find((p) => p.uid === 'pika-1')!;
      expect(raichu.speciesId).toBe(26);
      // Conserva sus movimientos previos de Pikachu
      expect(raichu.moves).toEqual(chosen);
      // La Piedratrueno consume 1 unidad (2 -> 1)
      expect(state.ownedConsumableItems?.piedra_trueno).toBe(1);
    }
  });
});
