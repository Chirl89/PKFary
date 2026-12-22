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

  it('en evolución ramificada evoluciona por hábitat (Eevee -> Umbreon) y espera piedra en Pikachu sin Piedratrueno', () => {
    const rng = createSeededRng(404);
    const eevee = {
      ...createPokemonInstance(
        {
          speciesId: 133,
          level: 30,
          uid: 'eevee_siniestro',
          location: 'breeding',
        },
        rng,
      ),
      habitatId: 'siniestro' as const,
    };
    const pikachu = {
      ...createPokemonInstance(
        {
          speciesId: 25,
          level: 40,
          uid: 'pika_kanto',
          location: 'breeding',
        },
        rng,
      ),
      habitatId: 'electrico' as const,
    };

    const state = {
      ...createInitialSaveState(),
      pokemon: [eevee, pikachu],
    };

    const res = processLevelingAndEvolutionTick(state, 1, rng);
    expect(res.state.pokemon.find((p) => p.uid === 'eevee_siniestro')?.speciesId).toBe(197);
    // Sin Piedratrueno equipada, Pikachu espera sin marcarse como evolución manual
    expect(res.state.pokemon.find((p) => p.uid === 'pika_kanto')?.speciesId).toBe(25);
    expect(res.state.pokemon.find((p) => p.uid === 'pika_kanto')?.pendingEvolution).toBeFalsy();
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

    // En Paso 44, Eevee en el hábitat Normal espera sin marcar pendingEvolution hasta moverse a un hábitat elemental
    const tick = processLevelingAndEvolutionTick(state, 1);
    expect(tick.state.pokemon[0].speciesId).toBe(133);
    expect(tick.state.pokemon[0].pendingEvolution).toBeFalsy();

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

    expect(pcAfter?.speciesId).toBe(10); // PC general es almacenamiento en frío (0× XP en Paso 44)
    expect(evalAfter?.speciesId).toBe(12); // Cola de Evaluación (1× XP) evoluciona Caterpie -> Metapod -> Butterfree
    expect(breedAfter?.level).toBeGreaterThan(14); // Los reproductores suben de nivel en Zona de Cría
    expect(breedAfter?.level).toBe(habAfter?.level); // Mismo ritmo 1x que en Hábitat
    expect(breedAfter?.xpProgress ?? 0).toBeCloseTo(habAfter?.xpProgress ?? 0, 6);
  });

  it('separa ramas al evolucionar manualmente un Eevee con rama heredada distinta', () => {
    const rng = createSeededRng(910);
    const eeveeFromUmbreon = createPokemonInstance(
      {
        speciesId: 133, // Eevee
        level: 30,
        uid: 'eevee_from_umbreon',
        inheritedBranchId: 197, // Heredó rama Umbreon (#197)
        location: 'pc',
      },
      rng,
    );
    const umbreon = createPokemonInstance(
      {
        speciesId: 197,
        level: 35,
        uid: 'umbreon_main',
        location: 'pc',
      },
      rng,
    );

    const state = {
      ...createInitialSaveState(),
      pokemon: [umbreon, eeveeFromUmbreon],
    };

    expect(getPokemonGroupId(eeveeFromUmbreon)).toBe(197);

    // El jugador lo evoluciona manualmente a Flareon (#136)
    const chosen = chooseEvolutionBranch(state, 'eevee_from_umbreon', 136);
    expect(chosen.ok).toBe(true);
    if (!chosen.ok) return;

    const flareon = chosen.state.pokemon.find((p) => p.uid === 'eevee_from_umbreon');
    expect(flareon?.speciesId).toBe(136);
    expect(flareon?.inheritedBranchId).toBeUndefined();
    expect(getPokemonGroupId(flareon!)).toBe(136);
    expect(getEvaluationSpecies(flareon!)?.id).toBe(136);
    expect(getPokemonGroupId(umbreon)).toBe(197);
  });

  it('sanea partidas existentes con Flareon atrapado por un inheritedBranchId obsoleto de Umbreon', () => {
    const rng = createSeededRng(911);
    const staleFlareon = createPokemonInstance(
      {
        speciesId: 136, // Flareon
        level: 35,
        uid: 'stale_flareon',
        inheritedBranchId: 197, // Residuo de bug previo
        location: 'breeding',
      },
      rng,
    );
    const umbreon = createPokemonInstance(
      {
        speciesId: 197,
        level: 35,
        uid: 'umbreon_main',
        location: 'breeding',
      },
      rng,
    );

    expect(getPokemonGroupId(staleFlareon)).toBe(136);

    const base = createInitialSaveState();
    const state = {
      ...base,
      pokemon: [umbreon, staleFlareon],
      speciesConfigs: {
        ...base.speciesConfigs,
        197: {
          speciesId: 197,
          breederUids: ['umbreon_main', 'stale_flareon'],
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
    const cleanedFlareon = migrated.pokemon.find((p) => p.uid === 'stale_flareon');
    expect(cleanedFlareon?.inheritedBranchId).toBeUndefined();
    expect(migrated.speciesConfigs[197]?.breederUids).toEqual(['umbreon_main']);
    expect(migrated.speciesConfigs[136]?.breederUids).toEqual(['stale_flareon']);
  });

  it('evoluciona automáticamente Tyrogue (40/40/10/10 por género) y Cosmoem (8am-8pm Solgaleo ♂ / 8pm-8am Lunala ♀)', () => {
    const rng = createSeededRng(4200);
    let hitmonchanCount = 0;
    let hitmonleeCount = 0;
    let hitmontopMCount = 0;
    let hitmontopFCount = 0;

    for (let i = 0; i < 400; i += 1) {
      const gender = i % 2 === 0 ? 'M' : 'F';
      const tyrogue = createPokemonInstance(
        { speciesId: 236, level: 20, gender, uid: `ty_${i}`, location: 'pc' },
        rng,
      );
      const res = processLevelingAndEvolutionTick(
        { ...createInitialSaveState(), pokemon: [tyrogue] },
        1,
        rng,
      );
      const evo = res.state.pokemon[0];
      if (evo.speciesId === 107) {
        expect(evo.gender).toBe('M');
        hitmonchanCount += 1;
      } else if (evo.speciesId === 106) {
        expect(evo.gender).toBe('F');
        hitmonleeCount += 1;
      } else if (evo.speciesId === 237) {
        if (evo.gender === 'M') hitmontopMCount += 1;
        else hitmontopFCount += 1;
      }
    }

    expect(hitmonchanCount).toBeGreaterThan(130);
    expect(hitmonleeCount).toBeGreaterThan(130);
    expect(hitmontopMCount).toBeGreaterThan(20);
    expect(hitmontopFCount).toBeGreaterThan(20);

    // Cosmoem de día (14:00) -> Solgaleo ♂; de noche (23:00) -> Lunala ♀
    const cosmoemDay = createPokemonInstance(
      { speciesId: 840, level: 53, uid: 'cosmo_day', location: 'pc' },
      rng,
    );
    const cosmoemNight = createPokemonInstance(
      { speciesId: 840, level: 53, uid: 'cosmo_night', location: 'pc' },
      rng,
    );
    const resDay = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), pokemon: [cosmoemDay] },
      1,
      rng,
      14,
    );
    const resNight = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), pokemon: [cosmoemNight] },
      1,
      rng,
      23,
    );
    expect(resDay.state.pokemon[0].speciesId).toBe(841);
    expect(resDay.state.pokemon[0].gender).toBe('M');
    expect(resNight.state.pokemon[0].speciesId).toBe(842);
    expect(resNight.state.pokemon[0].gender).toBe('F');
  });
});
