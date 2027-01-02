import { describe, expect, it } from 'vitest';
import { SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreedingZone,
  assignPokemonToHabitat,
  BABY_GROWTH_SECONDS,
  chooseEvolutionBranch,
  createPokemonInstance,
  createSeededRng,
  getEvaluationSpecies,
  getHabitatBreedingZones,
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

    // Con curva de XP progresiva y 0,1× XP en hábitat, ~9.600 s evolucionan Caterpie -> Metapod (Nv.7) -> Butterfree (Nv.10)
    const evoTick = processLevelingAndEvolutionTick(state, 9600);
    expect(evoTick.state.pokemon[0].speciesId).toBe(12);
    expect(evoTick.evolved.map((e) => e.toSpeciesId)).toEqual([11, 12]);
    expect(evoTick.state.discoveredSpeciesIds).toContain(11);
    expect(evoTick.state.discoveredSpeciesIds).toContain(12);
  });

  it('en evolución ramificada evoluciona por hábitat (Nincada -> Shedinja) y espera piedra en Pikachu/Eevee sin piedra', () => {
    const rng = createSeededRng(404);
    const nincada = {
      ...createPokemonInstance(
        {
          speciesId: 290,
          level: 25,
          uid: 'nincada_fantasma',
          location: 'habitat',
        },
        rng,
      ),
      xpProgress: 0.999,
      habitatId: 'fantasma' as const,
    };
    const pikachu = {
      ...createPokemonInstance(
        {
          speciesId: 25,
          level: 40,
          uid: 'pika_kanto',
          location: 'habitat',
        },
        rng,
      ),
      xpProgress: 0.999,
      habitatId: 'electrico' as const,
    };

    const allDiscovered = SPECIES_LIST.map((s) => s.id);
    const state = {
      ...createInitialSaveState(),
      discoveredSpeciesIds: allDiscovered,
      pokemon: [nincada, pikachu],
    };

    const res = processLevelingAndEvolutionTick(state, 10, rng);
    expect(res.state.pokemon.find((p) => p.uid === 'nincada_fantasma')?.speciesId).toBe(292);
    // Sin Piedratrueno equipada, Pikachu espera sin marcarse como evolución manual
    expect(res.state.pokemon.find((p) => p.uid === 'pika_kanto')?.speciesId).toBe(25);
    expect(res.state.pokemon.find((p) => p.uid === 'pika_kanto')?.pendingEvolution).toBeFalsy();
  });

  it('marca pendingEvolution si no hay rama heredada y saca del hábitat si la rama elegida cambia de tipo', () => {
    const rng = createSeededRng(808);
    let state = {
      ...createInitialSaveState(),
      money: 5000,
      discoveredSpeciesIds: SPECIES_LIST.map((s) => s.id),
    };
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

  it('sube de nivel a 0,1x en Hábitat y 0x en PC, Evaluación y Zona de Cría (Paso 97)', () => {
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

    const res = processLevelingAndEvolutionTick(state, 9600);
    const pcAfter = res.state.pokemon.find((p) => p.uid === 'cat_pc');
    const evalAfter = res.state.pokemon.find((p) => p.uid === 'cat_eval');
    const breedAfter = res.state.pokemon.find((p) => p.uid === 'bf_breed');
    const habAfter = res.state.pokemon.find((p) => p.uid === 'bf_hab');

    expect(pcAfter?.speciesId).toBe(10); // PC general: 0× XP
    expect(evalAfter?.speciesId).toBe(10); // Rancho/Evaluación: 0× XP en Paso 97
    expect(evalAfter?.level).toBe(1);
    expect(breedAfter?.level).toBe(14); // Zona de Cría: 0× XP en Paso 97
    expect(habAfter?.level).toBeGreaterThan(14); // Hábitat Safari: 0,1× XP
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

    const allDiscovered = SPECIES_LIST.map((s) => s.id);
    for (let i = 0; i < 400; i += 1) {
      const gender = i % 2 === 0 ? 'M' : 'F';
      const tyrogue = createPokemonInstance(
        { speciesId: 236, level: 1, gender, uid: `ty_${i}`, location: 'evaluation' },
        rng,
      );
      const res = processLevelingAndEvolutionTick(
        { ...createInitialSaveState(), discoveredSpeciesIds: allDiscovered, pokemon: [tyrogue] },
        BABY_GROWTH_SECONDS.normal,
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

    // Cosmoem de día (14:00) -> Solgaleo ♂; de noche (23:00) -> Lunala ♀ (al subir a Nv. 53 en Entrenamiento)
    const cosmoemDay = {
      ...createPokemonInstance(
        { speciesId: 840, level: 52, uid: 'cosmo_day', location: 'training' },
        rng,
      ),
      trainingMode: 'level' as const,
      xpProgress: 0.999,
    };
    const cosmoemNight = {
      ...createPokemonInstance(
        { speciesId: 840, level: 52, uid: 'cosmo_night', location: 'training' },
        rng,
      ),
      trainingMode: 'level' as const,
      xpProgress: 0.999,
    };
    const resDay = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), discoveredSpeciesIds: allDiscovered, pokemon: [cosmoemDay] },
      20,
      rng,
      14,
    );
    const resNight = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), discoveredSpeciesIds: allDiscovered, pokemon: [cosmoemNight] },
      20,
      rng,
      23,
    );
    expect(resDay.state.pokemon[0].speciesId).toBe(841);
    expect(resDay.state.pokemon[0].gender).toBe('M');
    expect(resNight.state.pokemon[0].speciesId).toBe(842);
    expect(resNight.state.pokemon[0].gender).toBe('F');
  });

  it('congela completamente el PC: ni gana XP ni evoluciona aunque entre con nivel suficiente (Weedle Nv. 8)', () => {
    const rng = createSeededRng(5501);
    const weedleLv8InPc = createPokemonInstance(
      { speciesId: 13, level: 8, uid: 'weedle_pc_8', location: 'pc' },
      rng,
    );
    const weedleLv10InPc = createPokemonInstance(
      { speciesId: 13, level: 10, uid: 'weedle_pc_10', location: 'pc' },
      rng,
    );

    const state = {
      ...createInitialSaveState(),
      pokemon: [weedleLv8InPc, weedleLv10InPc],
    };

    // Tras 1 hora en PC siguen siendo Weedle en su nivel exacto y con xpProgress = 0
    const afterPc = processLevelingAndEvolutionTick(state, 3600, rng);
    const w8 = afterPc.state.pokemon.find((p) => p.uid === 'weedle_pc_8');
    const w10 = afterPc.state.pokemon.find((p) => p.uid === 'weedle_pc_10');
    expect(w8?.speciesId).toBe(13);
    expect(w8?.level).toBe(8);
    expect(w8?.xpProgress ?? 0).toBe(0);
    expect(w10?.speciesId).toBe(13);
    expect(w10?.level).toBe(10);
    expect(afterPc.evolved).toHaveLength(0);

    // Al soltar a hábitat sigue siendo Weedle Nv. 8 hasta subir de nivel
    const assigned = assignPokemonToHabitat(afterPc.state, 'weedle_pc_8', 'bicho');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    const afterHabitat1s = processLevelingAndEvolutionTick(assigned.state, 1, rng);
    expect(afterHabitat1s.state.pokemon.find((p) => p.uid === 'weedle_pc_8')?.speciesId).toBe(13);

    // Al ganar 1 nivel (Nv. 8 -> 9 a 0,1× XP en hábitat) evoluciona a Kakuna (#14)
    const afterLevelUp = processLevelingAndEvolutionTick(afterHabitat1s.state, 800, rng);
    expect(afterLevelUp.state.pokemon.find((p) => p.uid === 'weedle_pc_8')?.speciesId).toBe(14);
  });

  it('evoluciona por nivel exactamente 1 etapa por subida (Weedle Nv. 70 -> 71 Kakuna -> 72 Beedrill; Nv. 100 no evoluciona)', () => {
    const rng = createSeededRng(5503);
    const weedle70 = {
      ...createPokemonInstance(
        { speciesId: 13, level: 70, uid: 'weedle_70', location: 'habitat', habitatId: 'bicho' },
        rng,
      ),
      xpProgress: 0.999,
    };
    const weedle100 = createPokemonInstance(
      { speciesId: 13, level: 100, uid: 'weedle_100', location: 'habitat', habitatId: 'bicho' },
      rng,
    );
    const base = createInitialSaveState();
    let state = {
      ...base,
      pokemon: [weedle70, weedle100],
      habitats: {
        ...base.habitats,
        bicho: {
          ...base.habitats.bicho,
          pokemonUids: ['weedle_70', 'weedle_100'],
        },
      },
    };

    // Sin subir de nivel (dt pequeño que no completa Nv. 70->71): sigue Weedle Nv. 70
    const beforeUp = processLevelingAndEvolutionTick(state, 0.5, rng);
    expect(beforeUp.state.pokemon.find((p) => p.uid === 'weedle_70')?.speciesId).toBe(13);
    expect(beforeUp.state.pokemon.find((p) => p.uid === 'weedle_70')?.level).toBe(70);

    // Al subir a Nv. 71 evoluciona SOLO a Kakuna (#14), no encadena a Beedrill
    const up71 = processLevelingAndEvolutionTick(beforeUp.state, 100, rng);
    const mon71 = up71.state.pokemon.find((p) => p.uid === 'weedle_70')!;
    expect(mon71.level).toBe(71);
    expect(mon71.speciesId).toBe(14);

    // Al subir a Nv. 72 evoluciona a Beedrill (#15)
    state = {
      ...up71.state,
      pokemon: up71.state.pokemon.map((p) =>
        p.uid === 'weedle_70' ? { ...p, xpProgress: 0.999 } : p,
      ),
    };
    const up72 = processLevelingAndEvolutionTick(state, 100, rng);
    const mon72 = up72.state.pokemon.find((p) => p.uid === 'weedle_70')!;
    expect(mon72.level).toBe(72);
    expect(mon72.speciesId).toBe(15);

    // Weedle Nv. 100 nunca sube de nivel, así que no evoluciona
    const mon100 = up72.state.pokemon.find((p) => p.uid === 'weedle_100')!;
    expect(mon100.speciesId).toBe(13);
    expect(mon100.level).toBe(100);
  });

  it('usa el growthTier de la línea evolutiva (getLineGrowthTier) en la ganancia de XP', () => {
    const rng = createSeededRng(5502);
    // Weedle (#13, línea fast) vs Bulbasaur (#1, etapa base fast pero línea slow por Venusaur)
    const weedle = {
      ...createPokemonInstance(
        { speciesId: 13, level: 1, uid: 'weedle_xp', location: 'training' },
        rng,
      ),
      trainingMode: 'level' as const,
    };
    const bulbasaur = {
      ...createPokemonInstance(
        { speciesId: 1, level: 1, uid: 'bulba_xp', location: 'training' },
        rng,
      ),
      trainingMode: 'level' as const,
    };

    const state = {
      ...createInitialSaveState(),
      pokemon: [weedle, bulbasaur],
    };

    const res = processLevelingAndEvolutionTick(state, 3000, rng);
    const weedleAfter = res.state.pokemon.find((p) => p.uid === 'weedle_xp')!;
    const bulbaAfter = res.state.pokemon.find((p) => p.uid === 'bulba_xp')!;

    const weedleScore = weedleAfter.level + (weedleAfter.xpProgress ?? 0);
    const bulbaScore = bulbaAfter.level + (bulbaAfter.xpProgress ?? 0);
    expect(weedleScore).toBeGreaterThan(bulbaScore + 1);
  });

  it('Paso 61: enruta huevos huérfanos al hábitat compatible, protege Shinies/Legendarios en PC y respeta cría cruzada', () => {
    const rng = createSeededRng(6103);
    let state = {
      ...createInitialSaveState(),
      money: 50_000,
    };
    const uVeneno = unlockHabitat(state, 'veneno');
    expect(uVeneno.ok).toBe(true);
    if (!uVeneno.ok) return;
    state = uVeneno.state;

    const [bichoZone] = getHabitatBreedingZones(state.habitats.bicho);
    const [venenoZone] = getHabitatBreedingZones(state.habitats.veneno);

    // 1. Zona vaciada (`groupId === null`): huevo huérfano normal de Caterpie (#10) va directo a hábitat Bicho
    const orphanEmptyEgg: Egg = {
      uid: 'egg_orphan_empty',
      speciesId: 10,
      ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
      nature: 'Seria',
      ability: 'Polvo Escudo',
      gender: 'M',
      isShiny: false,
      ticksRemaining: 10,
      totalTicks: 10,
      source: 'breeding',
      isLegendary: false,
      habitatId: 'bicho',
      breedingZoneId: bichoZone.id,
    };
    const resEmpty = processIncubationTick({ ...state, eggs: [orphanEmptyEgg] }, 20, rng);
    expect(resEmpty.hatched).toHaveLength(1);
    expect(resEmpty.hatched[0].outcome).toBe('habitat');
    expect(resEmpty.hatched[0].pokemon.location).toBe('habitat');
    expect(resEmpty.hatched[0].pokemon.habitatId).toBe('bicho');
    expect(resEmpty.state.habitats.bicho.pokemonUids).toContain(resEmpty.hatched[0].pokemon.uid);

    // 2. Zona ocupada por OTRA especie (Beedrill #15): huevo huérfano de Caterpie (#10) NO se cuela en la cola de Beedrill
    const beedrillM = createPokemonInstance(
      { speciesId: 15, gender: 'M', level: 20, uid: 'bee_m' },
      rng,
    );
    let stateOtherSpecies = { ...state, pokemon: [beedrillM] };
    const assignedBee = assignPokemonToBreedingZone(
      stateOtherSpecies,
      'bicho',
      bichoZone.id,
      'bee_m',
      'breeder',
    );
    expect(assignedBee.ok).toBe(true);
    if (!assignedBee.ok) return;
    stateOtherSpecies = { ...assignedBee.state, eggs: [{ ...orphanEmptyEgg, uid: 'egg_orphan_diff' }] };

    const resDiff = processIncubationTick(stateOtherSpecies, 20, rng);
    expect(resDiff.hatched[0].outcome).toBe('habitat');
    expect(resDiff.hatched[0].pokemon.habitatId).toBe('bicho');
    const bichoZoneAfter = getHabitatBreedingZones(resDiff.state.habitats.bicho)[0];
    expect(bichoZoneAfter.queueUids).toHaveLength(0);

    // 3. Huevo huérfano Shiny y Legendario van directos al PC protegidos aunque haya hueco en el hábitat
    const orphanShinyEgg: Egg = {
      ...orphanEmptyEgg,
      uid: 'egg_orphan_shiny',
      isShiny: true,
    };
    const orphanLegEgg: Egg = {
      ...orphanEmptyEgg,
      uid: 'egg_orphan_leg',
      speciesId: 150, // Mewtwo (Legendario)
      isLegendary: true,
    };
    const resProtected = processIncubationTick(
      { ...state, eggs: [orphanShinyEgg, orphanLegEgg] },
      20,
      rng,
    );
    expect(resProtected.hatched).toHaveLength(2);
    for (const rec of resProtected.hatched) {
      expect(rec.outcome).toBe('pc');
      expect(rec.pokemon.location).toBe('pc');
      expect(rec.pokemon.habitatId).toBeNull();
    }
    expect(resProtected.state.habitats.bicho.pokemonUids).toHaveLength(0);

    // 4. Huevo huérfano normal con hábitat principal lleno usa fallback a 2.º hábitat compatible (Weedle Bicho/Veneno -> Veneno)
    const fillers = Array.from({ length: 6 }, (_, i) =>
      createPokemonInstance({ speciesId: 10, uid: `fill_${i}`, level: 5 }, rng),
    );
    let fullBichoState = { ...state, pokemon: fillers };
    for (const f of fillers) {
      const r = assignPokemonToHabitat(fullBichoState, f.uid, 'bicho');
      if (r.ok) fullBichoState = r.state;
    }
    const orphanFallbackEgg: Egg = {
      ...orphanEmptyEgg,
      uid: 'egg_orphan_fallback',
      speciesId: 13, // Weedle (Bicho/Veneno)
      ability: 'Polvo Escudo',
    };
    const resFallback = processIncubationTick(
      { ...fullBichoState, eggs: [orphanFallbackEgg] },
      20,
      rng,
    );
    expect(resFallback.hatched[0].outcome).toBe('habitat');
    expect(resFallback.hatched[0].pokemon.habitatId).toBe('veneno');

    // 5. Cría cruzada activa (Nidoking #34 en zona Veneno + huevo Nidoran♀ #29): SÍ entra en la cola de su zona
    const nidoking = createPokemonInstance({ speciesId: 34, level: 40, uid: 'nido_k' }, rng);
    const crossState = { ...state, pokemon: [nidoking] };
    const assignedNido = assignPokemonToBreedingZone(
      crossState,
      'veneno',
      venenoZone.id,
      'nido_k',
      'breeder',
    );
    expect(assignedNido.ok).toBe(true);
    if (!assignedNido.ok) return;
    const crossEgg: Egg = {
      uid: 'egg_cross_nido',
      speciesId: 29, // Nidoran♀ (grupo 31, pareja cruzada con 34)
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      nature: 'Firme',
      ability: 'Punto Tóxico',
      gender: 'F',
      isShiny: false,
      ticksRemaining: 10,
      totalTicks: 10,
      source: 'breeding',
      isLegendary: false,
      habitatId: 'veneno',
      breedingZoneId: venenoZone.id,
    };
    const resCross = processIncubationTick(
      { ...assignedNido.state, eggs: [crossEgg] },
      20,
      rng,
    );
    expect(resCross.hatched[0].outcome).toBe('evaluation');
    expect(resCross.hatched[0].pokemon.location).toBe('evaluation');
    expect(resCross.hatched[0].pokemon.breedingZoneId).toBe(venenoZone.id);
    const venenoZoneAfter = getHabitatBreedingZones(resCross.state.habitats.veneno)[0];
    expect(venenoZoneAfter.queueUids).toContain(resCross.hatched[0].pokemon.uid);
  });
});
