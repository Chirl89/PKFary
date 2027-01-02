import { describe, expect, it } from 'vitest';
import {
  getSpeciesGroupId,
  isUnbranchedPreEvoGroup,
} from '../../src/data/speciesCatalog';
import {
  addPokemonAndRoute,
  assignPokemonToBreeding,
  BREEDING_CYCLE_SECONDS,
  createPokemonInstance,
  createSeededRng,
  evaluateGroupBreedingAttention,
  getGroupBacklogStats,
  getPokemonGroupId,
  INCUBATION_SECONDS,
  MAX_BACKLOG_PER_GROUP,
  migrateSpeciesConfigsToFinalStage,
  processBreedingTick,
  processIncubationTick,
  processLevelingAndEvolutionTick,
  releasePokemon,
  replaceBreederInGroup,
  unlockHabitat,
  updateSpeciesBreedingConfig,
  upgradeHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('Paso 9: Backlog 5, Rotación Top 5, Intocables y Grupos por Etapa Final', () => {
  it('pausa la cría en 0 % mientras incuba y al eclosionar bloquea si el backlog llega a 5 (sin contar hábitat ni reproductores)', () => {
    const rng = createSeededRng(901);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);
    // (MAX_BACKLOG_PER_GROUP - 1) en Evaluación/PC + 2 sueltos en Hábitat (los del hábitat NO cuentan en el cupo)
    const evalMons = Array.from({ length: MAX_BACKLOG_PER_GROUP - 1 }, (_, i) =>
      createPokemonInstance(
        { speciesId: 10, uid: `ev_${i}`, location: i === MAX_BACKLOG_PER_GROUP - 2 ? 'pc' : 'evaluation' },
        rng,
      ),
    );
    const habitatMons = Array.from({ length: 2 }, (_, i) =>
      createPokemonInstance(
        { speciesId: 12, uid: `hab_${i}`, location: 'habitat', habitatId: 'bicho' },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF, ...evalMons, ...habitatMons],
    };
    state.habitats.bicho.pokemonUids = habitatMons.map((m) => m.uid);

    const a1 = assignPokemonToBreeding(state, 'bf_m');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    // Pone exactamente 1 huevo y entra en modo incubación (cría bloqueada al 0 %)
    const tick1 = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 4, rng);
    expect(tick1.eggsCreated).toHaveLength(1);
    expect(tick1.state.speciesConfigs[12].breedingProgress ?? 0).toBe(0);
    const statsIncubating = getGroupBacklogStats(tick1.state, 12);
    expect(statsIncubating.backlogCount).toBe(MAX_BACKLOG_PER_GROUP - 1);
    expect(statsIncubating.eggCount).toBe(1);
    expect(statsIncubating.pauseReason).toBe('incubating');

    // Mientras incuba, el % de cría no sube ni genera otro huevo
    const tickWhileIncubating = processBreedingTick(
      tick1.state,
      BREEDING_CYCLE_SECONDS.fast * 2,
      rng,
    );
    expect(tickWhileIncubating.eggsCreated).toHaveLength(0);
    expect(tickWhileIncubating.state.speciesConfigs[12].breedingProgress ?? 0).toBe(0);

    // Al eclosionar el huevo, el backlog llega a 5 -> se pausa en backlog_full y no vuelve a criar
    const hatched = processIncubationTick(
      tickWhileIncubating.state,
      INCUBATION_SECONDS.fast + 10,
      rng,
    );
    expect(hatched.hatched).toHaveLength(1);
    const statsFull = getGroupBacklogStats(hatched.state, 12);
    expect(statsFull.backlogCount).toBe(MAX_BACKLOG_PER_GROUP);
    expect(statsFull.pauseReason).toBe('backlog_full');

    const tickAfterFull = processBreedingTick(
      hatched.state,
      BREEDING_CYCLE_SECONDS.fast * 3,
      rng,
    );
    expect(tickAfterFull.eggsCreated).toHaveLength(0);
    expect(tickAfterFull.state.speciesConfigs[12].breedingProgress ?? 0).toBe(0);
  });

  it('permite 1 incubadora por línea evolutiva en paralelo, 1 incubadora de tienda aparte y migra >2 reproductores al PC', () => {
    const rng = createSeededRng(909);
    // 3 líneas evolutivas distintas criando a la vez: Butterfree (#12), Beedrill (#15), Pidgeot (#18)
    const pairs = [
      createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng),
      createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng),
      createPokemonInstance({ speciesId: 15, gender: 'M', uid: 'bd_m' }, rng),
      createPokemonInstance({ speciesId: 15, gender: 'F', uid: 'bd_f' }, rng),
      createPokemonInstance({ speciesId: 18, gender: 'M', uid: 'pg_m' }, rng),
      createPokemonInstance({ speciesId: 18, gender: 'F', uid: 'pg_f' }, rng),
    ];

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      pokemon: pairs,
    };

    for (const mon of pairs) {
      const res = assignPokemonToBreeding(state, mon.uid);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }

    // Las 3 especies generan su huevo en paralelo sin bloquearse entre sí
    const tick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.normal + 10, rng);
    expect(tick.eggsCreated).toHaveLength(3);
    expect(tick.state.eggs).toHaveLength(3);

    // Migración de save antiguo con 4 reproductores en un grupo -> conserva 2 (pareja) y pasa 2 al PC
    const legacyMons = [
      createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'leg_1', location: 'breeding' }, rng),
      createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'leg_2', location: 'breeding' }, rng),
      createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'leg_3', location: 'breeding' }, rng),
      createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'leg_4', location: 'breeding' }, rng),
    ];
    const legacyState: SaveState = {
      ...createInitialSaveState(),
      pokemon: legacyMons,
      speciesConfigs: {
        12: {
          speciesId: 12,
          breederUids: ['leg_1', 'leg_2', 'leg_3', 'leg_4'],
          autoRelease: false,
          targetHabitatId: null,
          autoEvolveBranch: true,
        },
      },
    };
    const migrated = migrateSpeciesConfigsToFinalStage(legacyState);
    expect(migrated.speciesConfigs[12].breederUids).toHaveLength(2);
    const pcCount = migrated.pokemon.filter((p) => p.location === 'pc').length;
    expect(pcCount).toBe(2);
  });

  it('con autoRelease=false nunca envía automáticamente al hábitat destino aunque esté configurado', () => {
    const rng = createSeededRng(910);
    let state: SaveState = createInitialSaveState();
    const cfg = updateSpeciesBreedingConfig(state, 12, {
      autoRelease: false,
      targetHabitatId: 'bicho',
    });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    state = cfg.state;

    const newborn = createPokemonInstance({ speciesId: 10, uid: 'new_cat' }, rng);
    const routed = addPokemonAndRoute(state, newborn);

    expect(routed.outcome).toBe('pc');
    expect(routed.state.habitats.bicho.pokemonUids).toHaveLength(0);
    expect(routed.state.pokemon[0].location).toBe('pc');
  });

  it('con autoRelease=true conserva los 5 mejores rotando al alza y envía el 6º desplazado al hábitat destino si hay hueco', () => {
    const rng = createSeededRng(902);
    const backlog5 = [10, 12, 14, 16, 18].map((ivVal, i) =>
      createPokemonInstance(
        {
          speciesId: 10,
          uid: `b_${i}`,
          ivs: { hp: ivVal, atk: ivVal, def: ivVal, spa: ivVal, spd: ivVal, spe: ivVal },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          isShiny: false,
          location: 'evaluation',
        },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: backlog5,
    };
    const cfg = updateSpeciesBreedingConfig(state, 12, {
      autoRelease: true,
      targetHabitatId: 'bicho',
    });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    state = cfg.state;

    // Llega un ejemplar mejor (IVs 28x6) -> entra al Top 5 y desplaza a b_0 (IVs 10x6) al hábitat bicho
    const better = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'better_1',
        ivs: { hp: 28, atk: 28, def: 28, spa: 28, spd: 28, spe: 28 },
        nature: 'Seria',
        isShiny: false,
      },
      rng,
    );

    const routed = addPokemonAndRoute(state, better);
    expect(routed.outcome).toBe('pc');
    const backlogAfter = routed.state.pokemon.filter(
      (p) => p.location === 'pc' || p.location === 'evaluation',
    );
    expect(backlogAfter).toHaveLength(MAX_BACKLOG_PER_GROUP);
    expect(backlogAfter.some((p) => p.uid === 'better_1')).toBe(true);
    expect(backlogAfter.some((p) => p.uid === 'b_0')).toBe(false);
    // El desplazado b_0 fue enviado al hábitat destino para captura
    expect(routed.state.habitats.bicho.pokemonUids).toContain('b_0');
  });

  it('con autoRelease=true pausa la cría si hay 5 Shinies intocables, y la reanuda al activar autoReleaseShinies=true', () => {
    const rng = createSeededRng(903);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);
    const fiveShinies = Array.from({ length: 5 }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 10,
          uid: `sh_${i}`,
          gender: 'M',
          ivs: { hp: 10 + i * 2, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          isShiny: true,
          location: 'evaluation',
        },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF, ...fiveShinies],
    };
    const a1 = assignPokemonToBreeding(state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg1 = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      autoReleaseShinies: false,
    });
    if (!cfg1.ok) return;
    state = cfg1.state;

    // 5 Shinies intocables -> cría pausada
    expect(getGroupBacklogStats(state, 12).pauseReason).toBe('untouchables_full');
    const pausedTick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 2, rng);
    expect(pausedTick.eggsCreated).toHaveLength(0);

    // Al activar autoReleaseShinies=true -> limpia inmediatamente los Shinies que no mejoran a los padres y reanuda la cría
    const cfg2 = updateSpeciesBreedingConfig(state, 12, { autoReleaseShinies: true });
    if (!cfg2.ok) return;
    state = cfg2.state;
    expect(getGroupBacklogStats(state, 12).pauseReason).toBeNull();

    const resumedTick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 2, rng);
    expect(resumedTick.eggsCreated.length).toBeGreaterThan(0);

    // Un Shiny que SÍ mejora a los padres (31x6) se conserva en Reserva
    const betterShiny = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'sh_best',
        gender: 'M',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        isShiny: true,
      },
      rng,
    );
    const rotated = addPokemonAndRoute(state, betterShiny);
    expect(rotated.outcome).toBe('pc');
    const evalShinies = rotated.state.pokemon.filter(
      (p) => p.location === 'pc' || p.location === 'evaluation',
    );
    expect(evalShinies.some((p) => p.uid === 'sh_best')).toBe(true);
    expect(evalShinies.some((p) => p.uid === 'sh_0')).toBe(false);
  });

  it('permite autosuelta Top 5 en Legendarios y Ditto si el jugador lo activa explícitamente', () => {
    const rng = createSeededRng(904);
    const fiveMewtwos = Array.from({ length: 5 }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 150,
          uid: `m2_${i}`,
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          nature: 'Seria',
          isShiny: false,
          location: 'evaluation',
        },
        rng,
      ),
    );
    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: fiveMewtwos,
    };
    const cfg = updateSpeciesBreedingConfig(state, 150, { autoRelease: true });
    if (!cfg.ok) return;
    state = cfg.state;

    const weakMewtwo = createPokemonInstance(
      {
        speciesId: 150,
        uid: 'm2_weak',
        ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
        nature: 'Seria',
        isShiny: false,
      },
      rng,
    );
    const res = addPokemonAndRoute(state, weakMewtwo);
    expect(res.outcome).toBe('released');
    expect(res.state.pokemon.filter((p) => p.speciesId === 150)).toHaveLength(MAX_BACKLOG_PER_GROUP);
  });

  it('agrupa por etapa final (Caterpie->Butterfree, Flareon separado de Vaporeon, Eevee sin rama) y migra saves antiguos', () => {
    const rng = createSeededRng(905);
    expect(getSpeciesGroupId(10)).toBe(12); // Caterpie -> Butterfree
    expect(getSpeciesGroupId(11)).toBe(12); // Metapod -> Butterfree
    expect(getSpeciesGroupId(12)).toBe(12); // Butterfree -> Butterfree
    expect(getSpeciesGroupId(136)).toBe(136); // Flareon
    expect(getSpeciesGroupId(134)).toBe(134); // Vaporeon
    expect(getSpeciesGroupId(133)).toBe(133); // Eevee sin rama
    expect(isUnbranchedPreEvoGroup(133)).toBe(true);
    expect(isUnbranchedPreEvoGroup(136)).toBe(false);
    expect(getSpeciesGroupId(133, 136)).toBe(136); // Eevee con rama Flareon -> grupo Flareon

    const flareon = createPokemonInstance(
      { speciesId: 136, uid: 'fl_1', location: 'breeding' },
      rng,
    );
    const vaporeon = createPokemonInstance(
      { speciesId: 134, uid: 'va_1', location: 'breeding' },
      rng,
    );
    const bf = createPokemonInstance(
      { speciesId: 12, uid: 'bf_1', location: 'breeding' },
      rng,
    );
    expect(getPokemonGroupId(flareon)).toBe(136);
    expect(getPokemonGroupId(vaporeon)).toBe(134);

    // Simular save legado indexado por baseStageId (10 Caterpie y 133 Eevee mezclado)
    const legacyState: SaveState = {
      ...createInitialSaveState(),
      pokemon: [flareon, vaporeon, bf],
      speciesConfigs: {
        10: {
          speciesId: 10,
          breederUids: ['bf_1'],
          autoRelease: true,
          targetHabitatId: 'bicho',
          autoEvolveBranch: true,
        },
        133: {
          speciesId: 133,
          breederUids: ['fl_1', 'va_1'],
          autoRelease: false,
          targetHabitatId: null,
          autoEvolveBranch: true,
        },
      },
    };

    const migrated = migrateSpeciesConfigsToFinalStage(legacyState);
    expect(migrated.speciesConfigs[10]).toBeUndefined();
    expect(migrated.speciesConfigs[12].breederUids).toEqual(['bf_1']);
    expect(migrated.speciesConfigs[12].autoRelease).toBe(true);
    expect(migrated.speciesConfigs[136].breederUids).toEqual(['fl_1']);
    expect(migrated.speciesConfigs[134].breederUids).toEqual(['va_1']);
  });

  it('Paso 19: con autoRelease=true y pareja activa solo conserva en Reserva mejoras de padres y envía el resto al instante', () => {
    const rng = createSeededRng(1901);
    const bfM = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: 'Seria',
        ability: 'Ojo Compuesto',
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: 'Seria',
        ability: 'Ojo Compuesto',
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF],
    };
    const a1 = assignPokemonToBreeding(state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      autoReleaseFinalStageOnly: false,
      targetHabitatId: 'bicho',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    // Cría peor que el padre -> sale inmediatamente al hábitat destino (0 en Reserva)
    const weakerMale = createPokemonInstance(
      {
        speciesId: 10,
        gender: 'M',
        uid: 'weak_m',
        ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
        nature: 'Seria',
        ability: 'Polvo Escudo',
      },
      rng,
    );
    const resWeak = addPokemonAndRoute(state, weakerMale);
    expect(resWeak.outcome).toBe('habitat');
    expect(resWeak.state.habitats.bicho.pokemonUids).toContain('weak_m');
    expect(
      resWeak.state.pokemon.filter((p) => p.location === 'pc' || p.location === 'evaluation'),
    ).toHaveLength(0);

    // Cría mejor que la madre -> SÍ se conserva en Reserva
    const betterFemale = createPokemonInstance(
      {
        speciesId: 10,
        gender: 'F',
        uid: 'better_f',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: 'Seria',
        ability: 'Polvo Escudo',
      },
      rng,
    );
    const resBetter = addPokemonAndRoute(resWeak.state, betterFemale);
    expect(resBetter.outcome).toBe('pc');
    expect(
      resBetter.state.pokemon.some((p) => p.uid === 'better_f' && p.location === 'pc'),
    ).toBe(true);
  });

  it('Paso 19: autoReleaseFinalStageOnly retiene Caterpie/Metapod en Reserva y al evolucionar a Butterfree lo envía al hábitat Volador', () => {
    const rng = createSeededRng(1902);
    const bfM = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m',
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
        nature: 'Seria',
        ability: 'Ojo Compuesto',
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
        nature: 'Seria',
        ability: 'Ojo Compuesto',
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      pokemon: [bfM, bfF],
    };
    const u1 = unlockHabitat(state, 'volador');
    expect(u1.ok).toBe(true);
    if (!u1.ok) return;
    const a1 = assignPokemonToBreeding(u1.state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      autoReleaseFinalStageOnly: true,
      targetHabitatId: 'volador',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    // Llega un Caterpie peor que el padre: con autoReleaseFinalStageOnly=true se queda en Reserva esperando evolucionar
    const cat = createPokemonInstance(
      {
        speciesId: 10,
        gender: 'M',
        level: 6,
        uid: 'wait_cat',
        ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
        nature: 'Seria',
        ability: 'Polvo Escudo',
      },
      rng,
    );
    const routed = addPokemonAndRoute(state, cat);
    expect(routed.outcome).toBe('pc');
    expect(routed.state.habitats.volador.pokemonUids).toHaveLength(0);

    // En Paso 97, la Zona de Cría/Evaluación tiene 0× XP; la evolución al subir de nivel ocurre en Entrenamiento/Hábitat
    // o por subida de nivel externa (`forcedLevelUpUids`, ej. Caramelo). Simulamos subida de nivel 6->7->10:
    const stateLv7: SaveState = {
      ...routed.state,
      pokemon: routed.state.pokemon.map((p) =>
        p.uid === 'wait_cat' ? { ...p, level: 7, location: 'evaluation' as const } : p,
      ),
    };

    // Sube a Nv. 7 -> evoluciona a Metapod (#11): todavía NO es etapa final, sigue en Evaluación
    const toMetapod = processLevelingAndEvolutionTick(stateLv7, 1, rng, 12, undefined, new Set(['wait_cat']));
    const meta = toMetapod.state.pokemon.find((p) => p.uid === 'wait_cat');
    expect(meta?.speciesId).toBe(11);
    expect(meta?.location).toBe('evaluation');
    expect(toMetapod.state.habitats.volador.pokemonUids).toHaveLength(0);

    // Sube a Nv. 10 -> evoluciona a Butterfree (#12): al ser etapa final y no mejorar al padre, pasa al hábitat Volador
    const stateLv10: SaveState = {
      ...toMetapod.state,
      pokemon: toMetapod.state.pokemon.map((p) =>
        p.uid === 'wait_cat' ? { ...p, level: 10 } : p,
      ),
    };
    const toButterfree = processLevelingAndEvolutionTick(stateLv10, 1, rng, 12, undefined, new Set(['wait_cat']));
    const bf = toButterfree.state.pokemon.find((p) => p.uid === 'wait_cat');
    expect(bf?.speciesId).toBe(12);
    expect(bf?.location).toBe('habitat');
    expect(bf?.habitatId).toBe('volador');
    expect(toButterfree.state.habitats.volador.pokemonUids).toContain('wait_cat');
  });

  it('Paso 19: pausa en waiting_evolution al llenar 5 pre-evoluciones en Reserva (sin alerta crítica) y reanuda al evolucionar', () => {
    const rng = createSeededRng(1903);
    const bfM = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m',
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
        nature: 'Seria',
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
        nature: 'Seria',
      },
      rng,
    );
    const fiveWaiting = Array.from({ length: MAX_BACKLOG_PER_GROUP }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 10,
          gender: 'M',
          level: i === 0 ? 9 : 1,
          uid: `w_${i}`,
          ivs: { hp: 8, atk: 8, def: 8, spa: 8, spd: 8, spe: 8 },
          nature: 'Seria',
          location: 'evaluation',
        },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF, ...fiveWaiting],
    };
    const a1 = assignPokemonToBreeding(state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      autoReleaseFinalStageOnly: true,
      targetHabitatId: 'bicho',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    const statsPaused = getGroupBacklogStats(state, 12);
    expect(statsPaused.pauseReason).toBe('waiting_evolution');
    expect(statsPaused.waitingEvolutionCount).toBe(MAX_BACKLOG_PER_GROUP);
    expect(evaluateGroupBreedingAttention(state, 12).needsAttention).toBe(false);

    // La cría permanece en pausa mientras los 5 huecos están esperando evolución
    const pausedBreeding = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 2, rng);
    expect(pausedBreeding.eggsCreated).toHaveLength(0);

    // En cuanto w_0 (Nv. 9) sube a Nv. 10 y evoluciona a Metapod -> Butterfree, sale al hábitat y reanuda la cría
    const w0To10: SaveState = {
      ...state,
      pokemon: state.pokemon.map((p) => (p.uid === 'w_0' ? { ...p, speciesId: 11, level: 10 } : p)),
    };
    const afterEvo = processLevelingAndEvolutionTick(w0To10, 1, rng, 12, undefined, new Set(['w_0']));
    expect(afterEvo.state.habitats.bicho.pokemonUids).toContain('w_0');
    expect(getGroupBacklogStats(afterEvo.state, 12).pauseReason).toBeNull();
  });

  it('Paso 29 (Opción A): si el hábitat destino está lleno, usa el 2.º hábitat compatible o sustituye al más barato (sin tocar Shinies)', () => {
    const rng = createSeededRng(2902);
    // Pareja Butterfree (Bicho/Volador) con IVs altos
    const bfM = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );

    // Llenamos Bicho (6/6) con 5 Caterpies Nv.1 baratos + 1 Shiny Nv.1
    const fillers = Array.from({ length: 6 }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 10,
          level: 1,
          uid: `fill_${i}`,
          ivs: { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 },
          nature: 'Seria',
          isShiny: i === 0,
          location: 'habitat',
          habitatId: 'bicho',
        },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      pokemon: [bfM, bfF, ...fillers],
    };
    state.habitats.bicho.pokemonUids = fillers.map((f) => f.uid);
    const uVol = unlockHabitat(state, 'volador');
    if (!uVol.ok) return;
    const a1 = assignPokemonToBreeding(uVol.state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      targetHabitatId: 'bicho',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    // 1. Llega un Butterfree (Bicho/Volador) con Bicho lleno (6/6) y Volador vacío -> fallback automático a Volador
    const dualType = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        level: 20,
        uid: 'bf_dual',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      },
      rng,
    );
    const resDual = addPokemonAndRoute(state, dualType);
    expect(resDual.outcome).toBe('habitat');
    expect(resDual.state.habitats.volador.pokemonUids).toContain('bf_dual');
    expect(resDual.state.habitats.bicho.pokemonUids).toHaveLength(6);

    // 2. Llenamos también Volador (6/6) y llega un Butterfree Nv. 50 caro (más caro que los Caterpie Nv.1)
    //    -> debe sustituir a uno de los Caterpie normales de Bicho, preservando al Shiny fill_0
    let fullState = resDual.state;
    const volFillers = Array.from({ length: 5 }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 18,
          level: 10,
          uid: `vfill_${i}`,
          location: 'habitat',
          habitatId: 'volador',
        },
        rng,
      ),
    );
    fullState = {
      ...fullState,
      pokemon: [...fullState.pokemon, ...volFillers],
      habitats: {
        ...fullState.habitats,
        volador: {
          ...fullState.habitats.volador,
          pokemonUids: [...fullState.habitats.volador.pokemonUids, ...volFillers.map((v) => v.uid)],
        },
      },
    };

    const valuableBf = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        level: 50,
        uid: 'bf_rich',
        ivs: { hp: 28, atk: 28, def: 28, spa: 28, spd: 28, spe: 28 },
      },
      rng,
    );
    const resSwap = addPokemonAndRoute(fullState, valuableBf);
    expect(resSwap.outcome).toBe('habitat');
    expect(resSwap.state.habitats.bicho.pokemonUids).toContain('bf_rich');
    expect(resSwap.state.habitats.bicho.pokemonUids).toContain('fill_0'); // Shiny intacto
    expect(resSwap.state.habitats.bicho.pokemonUids).toHaveLength(6);
  });

  it('Paso 37: si el hábitat está lleno, el excedente queda en cola (pendingAutoRelease) hasta 5, libera al 6.º y drena al abrirse hueco', () => {
    const rng = createSeededRng(3701);
    const bfM = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    // Llenamos Bicho (6/6) con Butterfrees Nv. 50 caros para que Caterpies Nv. 1 no puedan reemplazarlos
    const blockers = Array.from({ length: 6 }, (_, i) =>
      createPokemonInstance(
        {
          speciesId: 12,
          level: 50,
          uid: `blk_${i}`,
          ivs: { hp: 30, atk: 30, def: 30, spa: 30, spd: 30, spe: 30 },
          location: 'habitat',
          habitatId: 'bicho',
        },
        rng,
      ),
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 10000,
      pokemon: [bfM, bfF, ...blockers],
    };
    state.habitats.bicho.pokemonUids = blockers.map((b) => b.uid);

    const a1 = assignPokemonToBreeding(state, 'bf_m');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      targetHabitatId: 'bicho',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    // Llegan MAX_BACKLOG_PER_GROUP Caterpies peores que los padres: como Bicho está lleno, quedan en cola con pendingAutoRelease
    for (let i = 0; i < MAX_BACKLOG_PER_GROUP; i += 1) {
      const cat = createPokemonInstance(
        {
          speciesId: 10,
          level: 1 + i,
          gender: 'M',
          uid: `q_${i}`,
          ivs: { hp: 5 + i, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 },
          nature: 'Seria',
        },
        rng,
      );
      const res = addPokemonAndRoute(state, cat);
      expect(res.outcome).toBe('pc');
      state = res.state;
    }

    const stats5 = getGroupBacklogStats(state, 12);
    expect(stats5.backlogCount).toBe(MAX_BACKLOG_PER_GROUP);
    expect(stats5.pendingAutoReleaseCount).toBe(MAX_BACKLOG_PER_GROUP);
    expect(stats5.pauseReason).toBeNull(); // No pausa la cría

    // Llega un Caterpie adicional aún más flojo -> la cola ya está llena, se libera inmediatamente
    const cat6 = createPokemonInstance(
      {
        speciesId: 10,
        level: 1,
        gender: 'M',
        uid: 'q_weak_6',
        ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
        nature: 'Seria',
      },
      rng,
    );
    const res6 = addPokemonAndRoute(state, cat6);
    expect(res6.outcome).toBe('released');
    state = res6.state;
    expect(getGroupBacklogStats(state, 12).pendingAutoReleaseCount).toBe(MAX_BACKLOG_PER_GROUP);

    // Al liberar 1 hueco en Bicho -> entra automáticamente el mejor de la cola y limpia su marca
    const bestQueuedUid = `q_${MAX_BACKLOG_PER_GROUP - 1}`;
    const rel = releasePokemon(state, 'blk_0');
    expect(rel.ok).toBe(true);
    if (!rel.ok) return;
    state = rel.state;
    expect(state.habitats.bicho.pokemonUids).toHaveLength(6);
    expect(state.habitats.bicho.pokemonUids).toContain(bestQueuedUid);
    const movedMon = state.pokemon.find((p) => p.uid === bestQueuedUid);
    expect(movedMon?.location).toBe('habitat');
    expect(movedMon?.pendingAutoRelease).toBeUndefined();
    expect(getGroupBacklogStats(state, 12).pendingAutoReleaseCount).toBe(MAX_BACKLOG_PER_GROUP - 1);

    // Al mejorar el hábitat Bicho (+6 plazas) -> drenan los restantes
    state = { ...state, money: 50_000 };
    const upg = upgradeHabitat(state, 'bicho');
    expect(upg.ok).toBe(true);
    if (!upg.ok) return;
    expect(getGroupBacklogStats(upg.state, 12).pendingAutoReleaseCount).toBe(0);
    expect(upg.state.habitats.bicho.pokemonUids).toHaveLength(6 + MAX_BACKLOG_PER_GROUP - 1);
  });

  it('Paso 37: al cambiar un miembro de la pareja con autoRelease activo va directo al hábitat (protegiendo Ditto y Shinies intocables)', () => {
    const rng = createSeededRng(3702);
    const bfOld = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_old',
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
      },
      rng,
    );
    const bfF = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      },
      rng,
    );
    const bfNew = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_new',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      },
      rng,
    );
    const bfShiny = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_shiny',
        isShiny: true,
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
      },
      rng,
    );
    const ditto = createPokemonInstance({ speciesId: 132, uid: 'dit_1' }, rng);

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfOld, bfF, bfNew, bfShiny, ditto],
    };
    const a1 = assignPokemonToBreeding(state, 'bf_old');
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    if (!a2.ok) return;
    const cfg = updateSpeciesBreedingConfig(a2.state, 12, {
      autoRelease: true,
      autoReleaseShinies: false,
      targetHabitatId: 'bicho',
    });
    if (!cfg.ok) return;
    state = cfg.state;

    // 1. Reemplazamos bf_old por bf_new -> bf_old va directo al hábitat Bicho
    const rep1 = replaceBreederInGroup(state, 'bf_new', 'bf_old');
    expect(rep1.ok).toBe(true);
    if (!rep1.ok) return;
    state = rep1.state;
    expect(state.habitats.bicho.pokemonUids).toContain('bf_old');
    expect(state.pokemon.find((p) => p.uid === 'bf_old')?.location).toBe('habitat');

    // 2. Reemplazamos bf_f por bf_shiny -> bf_f va directo a Bicho; luego reemplazamos bf_shiny por ditto -> bf_shiny queda protegido en PC
    const rep2 = replaceBreederInGroup(state, 'bf_shiny', 'bf_f');
    expect(rep2.ok).toBe(true);
    if (!rep2.ok) return;
    state = rep2.state;
    expect(state.habitats.bicho.pokemonUids).toContain('bf_f');

    const rep3 = replaceBreederInGroup(state, 'dit_1', 'bf_shiny', 12);
    expect(rep3.ok).toBe(true);
    if (!rep3.ok) return;
    state = rep3.state;
    const shinyAfter = state.pokemon.find((p) => p.uid === 'bf_shiny');
    expect(shinyAfter?.location).toBe('pc');
    expect(shinyAfter?.pendingAutoRelease).toBeUndefined();

    // 3. Reemplazamos ditto por bf_shiny -> ditto vuelve a salvo al PC (jamás se suelta por la autosuelta de Butterfree)
    const rep4 = replaceBreederInGroup(state, 'bf_shiny', 'dit_1');
    expect(rep4.ok).toBe(true);
    if (!rep4.ok) return;
    const dittoAfter = rep4.state.pokemon.find((p) => p.uid === 'dit_1');
    expect(dittoAfter?.location).toBe('pc');
    expect(dittoAfter?.pendingAutoRelease).toBeUndefined();
  });

  it('Paso 37: sin hábitat compatible desbloqueado guarda hasta 5 en espera y al construirlo reparte 1 de cada especie por cola más larga (6×5 → 6×4)', () => {
    const rng = createSeededRng(3703);
    // 6 especies puras de tipo Fuego (hábitat Fuego bloqueado inicialmente):
    // #38 Ninetales, #59 Arcanine, #78 Rapidash, #126 Magmar, #136 Flareon, #157 Typhlosion
    const fireSpeciesIds = [38, 59, 78, 126, 136, 157];
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 50000,
      pokemon: [],
    };

    for (const spId of fireSpeciesIds) {
      const pM = createPokemonInstance(
        {
          speciesId: spId,
          gender: 'M',
          uid: `m_${spId}`,
          ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        },
        rng,
      );
      const pF = createPokemonInstance(
        {
          speciesId: spId,
          gender: 'F',
          uid: `f_${spId}`,
          ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        },
        rng,
      );
      state = { ...state, pokemon: [...state.pokemon, pM, pF] };
      const r1 = assignPokemonToBreeding(state, pM.uid);
      if (!r1.ok) return;
      const r2 = assignPokemonToBreeding(r1.state, pF.uid);
      if (!r2.ok) return;
      const rc = updateSpeciesBreedingConfig(r2.state, spId, {
        autoRelease: true,
        targetHabitatId: null,
      });
      if (!rc.ok) return;
      state = rc.state;

      // Añadimos 6 excedentes por especie: 5 quedan en cola con pendingAutoRelease y el 6.º se libera
      for (let i = 0; i < 6; i += 1) {
        const extra = createPokemonInstance(
          {
            speciesId: spId,
            gender: 'M',
            uid: `q_${spId}_${i}`,
            ivs: { hp: 5 + i, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 },
          },
          rng,
        );
        state = addPokemonAndRoute(state, extra).state;
      }

      expect(getGroupBacklogStats(state, spId).pendingAutoReleaseCount).toBe(MAX_BACKLOG_PER_GROUP);
    }

    // Abrimos el hábitat Fuego (capacidad inicial 6): debe entrar exactamente 1 de cada una de las 6 especies y quedar todas con cola MAX_BACKLOG_PER_GROUP - 1
    const unlocked = unlockHabitat(state, 'fuego');
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;

    const fuegoUids = unlocked.state.habitats.fuego.pokemonUids;
    expect(fuegoUids).toHaveLength(6);

    const fuegoSpeciesSet = new Set(
      fuegoUids.map((uid) => unlocked.state.pokemon.find((p) => p.uid === uid)?.speciesId),
    );
    expect(fuegoSpeciesSet.size).toBe(6);

    for (const spId of fireSpeciesIds) {
      expect(fuegoSpeciesSet.has(spId)).toBe(true);
      expect(getGroupBacklogStats(unlocked.state, spId).pendingAutoReleaseCount).toBe(
        MAX_BACKLOG_PER_GROUP - 1,
      );
    }
  });
});
