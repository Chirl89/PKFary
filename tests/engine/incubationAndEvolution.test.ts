import { describe, expect, it } from 'vitest';
import {
  assignPokemonToHabitat,
  chooseEvolutionBranch,
  createPokemonInstance,
  createSeededRng,
  getEvaluationSpecies,
  getPokemonGroupId,
  migrateSpeciesConfigsToFinalStage,
  processIncubationTick,
  processLevelingAndEvolutionTick,
  unlockHabitat,
  updateSpeciesBreedingConfig,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { Egg } from '../../src/types';

describe('IncubationEngine y EvolutionEngine', () => {
  it('eclosiona huevos por delta dt y los envía a Evaluación cuando autoRelease=false aunque haya hábitat destino', () => {
    const rng = createSeededRng(500);
    const egg: Egg = {
      uid: 'egg_bug_1',
      speciesId: 10, // Caterpie (Bicho)
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      nature: 'Firme',
      ability: 'Polvo Escudo',
      gender: 'F',
      isShiny: false,
      ticksRemaining: 30,
      totalTicks: 30,
      source: 'breeding',
      isLegendary: false,
    };

    let state = { ...createInitialSaveState(), eggs: [egg] };
    const cfg = updateSpeciesBreedingConfig(state, 10, {
      autoRelease: false,
      targetHabitatId: 'bicho',
    });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    state = cfg.state;

    // 15s: aún no eclosiona
    const mid = processIncubationTick(state, 15, rng);
    expect(mid.hatched).toHaveLength(0);
    expect(mid.state.eggs[0].ticksRemaining).toBe(15);

    // +20s: eclosiona y entra directo al PC (no se suelta ni va al hábitat sin autoRelease)
    const done = processIncubationTick(mid.state, 20, rng);
    expect(done.hatched).toHaveLength(1);
    expect(done.hatched[0].outcome).toBe('pc');
    expect(done.state.eggs).toHaveLength(0);
    expect(done.state.habitats.bicho.pokemonUids).toHaveLength(0);
    expect(done.state.pokemon[0].location).toBe('pc');
    expect(done.state.discoveredSpeciesIds).toContain(10);
  });

  it('sube de nivel en hábitat y evoluciona automáticamente en líneas lineales (Caterpie -> Metapod -> Butterfree)', () => {
    const rng = createSeededRng(303);
    const caterpie = createPokemonInstance(
      { speciesId: 10, level: 1, uid: 'cat_1' },
      rng,
    );
    let state = { ...createInitialSaveState(), pokemon: [caterpie] };
    const assigned = assignPokemonToHabitat(state, 'cat_1', 'bicho');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    // Con curva de XP progresiva, ~16 min (960s) en hábitat (fast) evolucionan Caterpie -> Metapod (Nv.7) -> Butterfree (Nv.10)
    const evoTick = processLevelingAndEvolutionTick(state, 960);
    expect(evoTick.state.pokemon[0].speciesId).toBe(12);
    expect(evoTick.evolved.map((e) => e.toSpeciesId)).toEqual([11, 12]);
    expect(evoTick.state.discoveredSpeciesIds).toContain(11);
    expect(evoTick.state.discoveredSpeciesIds).toContain(12);
  });

  it('en evolución ramificada auto-evoluciona si hay inheritedBranchId (Eevee -> Umbreon y Pikachu -> Raichu de Alola)', () => {
    const rng = createSeededRng(404);
    const eevee = createPokemonInstance(
      {
        speciesId: 133,
        level: 30,
        uid: 'eevee_inherited',
        inheritedBranchId: 197,
        location: 'breeding',
      },
      rng,
    );
    const pikachu = createPokemonInstance(
      {
        speciesId: 25,
        level: 40,
        uid: 'pika_alola',
        inheritedBranchId: 10000,
        location: 'breeding',
      },
      rng,
    );

    const state = {
      ...createInitialSaveState(),
      pokemon: [eevee, pikachu],
    };

    const res = processLevelingAndEvolutionTick(state, 1);
    expect(res.state.pokemon.find((p) => p.uid === 'eevee_inherited')?.speciesId).toBe(197);
    expect(res.state.pokemon.find((p) => p.uid === 'pika_alola')?.speciesId).toBe(10000);
  });

  it('marca pendingEvolution si no hay rama heredada y saca del hábitat si la rama elegida cambia de tipo', () => {
    const rng = createSeededRng(808);
    let state = { ...createInitialSaveState(), money: 5000 };
    const unlocked = unlockHabitat(state, 'normal');
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;
    state = unlocked.state;

    const eevee = createPokemonInstance(
      { speciesId: 133, level: 30, uid: 'eevee_manual' },
      rng,
    );
    state = { ...state, pokemon: [eevee] };
    const placed = assignPokemonToHabitat(state, 'eevee_manual', 'normal');
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    state = placed.state;

    // Sin inheritedBranchId -> marca pendingEvolution y no auto-evoluciona
    const tick = processLevelingAndEvolutionTick(state, 1);
    expect(tick.pendingEvolutionUids).toContain('eevee_manual');
    expect(tick.state.pokemon[0].speciesId).toBe(133);
    expect(tick.state.pokemon[0].pendingEvolution).toBe(true);

    // El jugador elige Umbreon (#197, Siniestro): deja de ser compatible con hábitat 'normal'
    const chosen = chooseEvolutionBranch(tick.state, 'eevee_manual', 197);
    expect(chosen.ok).toBe(true);
    if (!chosen.ok) return;

    const evolved = chosen.state.pokemon[0];
    expect(evolved.speciesId).toBe(197);
    expect(evolved.pendingEvolution).toBe(false);
    expect(evolved.location).toBe('pc');
    expect(evolved.habitatId).toBeNull();
    expect(chosen.state.habitats.normal.pokemonUids).toEqual([]);
  });

  it('sube de nivel a 1x en PC, Evaluación y Zona de Cría', () => {
    const rng = createSeededRng(909);
    const inPc = createPokemonInstance(
      { speciesId: 10, level: 1, uid: 'cat_pc', location: 'pc' },
      rng,
    );
    const inEval = createPokemonInstance(
      { speciesId: 10, level: 1, uid: 'cat_eval', location: 'evaluation' },
      rng,
    );
    const inBreeding = createPokemonInstance(
      { speciesId: 12, level: 14, uid: 'bf_breed', location: 'breeding' },
      rng,
    );
    const inHabitatSameLevel = createPokemonInstance(
      {
        speciesId: 12,
        level: 14,
        uid: 'bf_hab',
        location: 'habitat',
        habitatId: 'bicho',
      },
      rng,
    );

    const state = {
      ...createInitialSaveState(),
      pokemon: [inPc, inEval, inBreeding, inHabitatSameLevel],
    };

    const res = processLevelingAndEvolutionTick(state, 960);
    const pcAfter = res.state.pokemon.find((p) => p.uid === 'cat_pc');
    const evalAfter = res.state.pokemon.find((p) => p.uid === 'cat_eval');
    const breedAfter = res.state.pokemon.find((p) => p.uid === 'bf_breed');
    const habAfter = res.state.pokemon.find((p) => p.uid === 'bf_hab');

    expect(pcAfter?.speciesId).toBe(12); // Caterpie -> Metapod -> Butterfree en PC
    expect(evalAfter?.speciesId).toBe(12); // Igual en Evaluación (1x)
    expect(breedAfter?.level).toBeGreaterThan(14); // Los reproductores suben de nivel en Zona de Cría
    expect(breedAfter?.level).toBe(habAfter?.level); // Mismo ritmo 1x que en Hábitat
    expect(breedAfter?.xpProgress ?? 0).toBeCloseTo(habAfter?.xpProgress ?? 0, 6);
  });

  it('separa Raichu y Raichu de Alola al evolucionar manualmente un Pikachu con rama heredada de Raichu', () => {
    const rng = createSeededRng(910);
    const pikachuFromRaichu = createPokemonInstance(
      {
        speciesId: 25, // Pikachu
        level: 30,
        uid: 'pika_from_raichu',
        inheritedBranchId: 26, // Heredó rama Raichu (#26)
        location: 'pc',
      },
      rng,
    );
    const raichu = createPokemonInstance(
      {
        speciesId: 26, // Raichu
        level: 35,
        uid: 'raichu_kanto',
        location: 'pc',
      },
      rng,
    );

    const state = {
      ...createInitialSaveState(),
      pokemon: [raichu, pikachuFromRaichu],
    };

    // Antes de evolucionar, el Pikachu heredado vive bajo el grupo de Raichu (#26)
    expect(getPokemonGroupId(pikachuFromRaichu)).toBe(26);

    // El jugador lo evoluciona manualmente a Raichu de Alola (#10000)
    const chosen = chooseEvolutionBranch(state, 'pika_from_raichu', 10000);
    expect(chosen.ok).toBe(true);
    if (!chosen.ok) return;

    const alolaRaichu = chosen.state.pokemon.find((p) => p.uid === 'pika_from_raichu');
    expect(alolaRaichu?.speciesId).toBe(10000);
    expect(alolaRaichu?.inheritedBranchId).toBeUndefined();
    expect(getPokemonGroupId(alolaRaichu!)).toBe(10000);
    expect(getEvaluationSpecies(alolaRaichu!)?.id).toBe(10000);
    expect(getPokemonGroupId(raichu)).toBe(26);
  });

  it('sanea partidas existentes con Raichu de Alola atrapado por un inheritedBranchId obsoleto de Raichu', () => {
    const rng = createSeededRng(911);
    const staleAlolaRaichu = createPokemonInstance(
      {
        speciesId: 10000, // Raichu de Alola
        level: 35,
        uid: 'stale_alola_raichu',
        inheritedBranchId: 26, // Residuo de bug previo
        location: 'breeding',
      },
      rng,
    );
    const kantoRaichu = createPokemonInstance(
      {
        speciesId: 26,
        level: 35,
        uid: 'kanto_raichu',
        location: 'breeding',
      },
      rng,
    );

    // Incluso antes de migrar, getPokemonGroupId prioriza la etapa final real (#10000)
    expect(getPokemonGroupId(staleAlolaRaichu)).toBe(10000);

    const base = createInitialSaveState();
    const state = {
      ...base,
      pokemon: [kantoRaichu, staleAlolaRaichu],
      speciesConfigs: {
        ...base.speciesConfigs,
        26: {
          speciesId: 26,
          breederUids: ['kanto_raichu', 'stale_alola_raichu'],
          autoRelease: false,
          autoReleaseShinies: false,
          autoReleaseFinalStageOnly: false,
          targetHabitatId: null,
          autoEvolveBranch: true,
          breedingProgress: 0,
        },
      },
    };

    const migrated = migrateSpeciesConfigsToFinalStage(state);
    const cleanedAlola = migrated.pokemon.find((p) => p.uid === 'stale_alola_raichu');
    expect(cleanedAlola?.inheritedBranchId).toBeUndefined();
    expect(migrated.speciesConfigs[26]?.breederUids).toEqual(['kanto_raichu']);
    expect(migrated.speciesConfigs[10000]?.breederUids).toEqual(['stale_alola_raichu']);
  });
});
