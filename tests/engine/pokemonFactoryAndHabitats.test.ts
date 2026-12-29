import { describe, expect, it } from 'vitest';
import { getSearchableSpeciesForGroup, getSpeciesById, SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  addPokemonAndRoute,
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  calculateGeneticScore,
  calculateIvPercent,
  calculateIvTotal,
  comparePokemonQualityDesc,
  countGroupsNeedingAttention,
  createPokemonInstance,
  createSeededRng,
  evaluateGroupBreedingAttention,
  getCompatibleHabitatIds,
  getDisplaySpeciesForGroup,
  getHabitatCapacityForLevel,
  getHabitatUnlockCost,
  getHabitatUpgradeCost,
  getNextHabitatUnlockCost,
  getOrderedHabitatIds,
  getOrderedUnlockedHabitatIds,
  getPokemonExposureWarning,
  HABITAT_UNLOCK_COSTS,
  HABITAT_UPGRADE_COSTS,
  isBestNatureForEvaluation,
  isPerfectPokemon,
  MAX_HABITAT_LEVEL,
  migrateSpeciesConfigsToFinalStage,
  moveHabitatOrder,
  movePokemonToEvaluation,
  releasePokemon,
  replaceBreederInGroup,
  rollReasonableStarterIvs,
  STARTER_IV_MAX,
  STARTER_IV_MIN,
  STARTER_IV_SUM_MAX,
  STARTER_IV_SUM_MIN,
  syncHabitatCapacitiesToCurve,
  unlockHabitat,
  updateSpeciesBreedingConfig,
  upgradeHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';

describe('RNG, PokemonFactory y HabitatEngine', () => {
  it('genera instancias 100% deterministas con la misma semilla y respeta género 50/50 salvo Ditto', () => {
    const p1 = createPokemonInstance({ speciesId: 10 }, createSeededRng(42));
    const p2 = createPokemonInstance({ speciesId: 10 }, createSeededRng(42));
    expect(p1).toEqual(p2);
    expect(['M', 'F']).toContain(p1.gender);

    const ditto = createPokemonInstance({ speciesId: 132 }, createSeededRng(42));
    expect(ditto.gender).toBeNull();
  });

  it('calcula puntuación genética proyectada a la última etapa evolutiva (Caterpie evaluado como Butterfree)', () => {
    const butterfree = getSpeciesById(12)!;
    const caterpie = getSpeciesById(10)!;
    const sameIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    // Caterpie con la mejor naturaleza de Butterfree (ej. Modesta) recibe +18 ★
    const caterpieModest = createPokemonInstance(
      {
        speciesId: 10,
        ivs: sameIvs,
        nature: butterfree.bestNatures[0],
        ability: caterpie.bestAbilities[0],
        isShiny: true,
      },
      createSeededRng(7),
    );

    expect(calculateIvTotal(caterpieModest.ivs)).toBe(186);
    expect(calculateIvPercent(caterpieModest.ivs)).toBe(100);
    expect(isBestNatureForEvaluation(caterpieModest)).toBe(true);
    // 186 IVs + 18 naturaleza ★ (de Butterfree) + 18 habilidad ★ (proyectada a Butterfree) + 40 shiny = 262
    expect(calculateGeneticScore(caterpieModest)).toBe(262);

    // Caterpie Firme (física, NO es mejor naturaleza de Butterfree) NO suma +18 y queda por debajo de Butterfree Modesto
    const caterpieAdamant = createPokemonInstance(
      {
        speciesId: 10,
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: 'Firme',
        ability: caterpie.abilities[0],
        isShiny: false,
      },
      createSeededRng(8),
    );
    const butterfreeModest = createPokemonInstance(
      {
        speciesId: 12,
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: false,
      },
      createSeededRng(9),
    );
    expect(isBestNatureForEvaluation(caterpieAdamant)).toBe(false);
    expect(calculateGeneticScore(caterpieAdamant)).toBeLessThan(
      calculateGeneticScore(butterfreeModest),
    );
  });

  it('desbloquea hábitats por cantidad (no por tipo) con 6 plazas iniciales y mejoras uniformes hasta 100', () => {
    const initial = createInitialSaveState();
    // 2.º hábitat cuesta HABITAT_UNLOCK_COSTS[0] (500 ₽) independientemente del tipo
    expect(initial.habitats.bicho.capacity).toBe(6);
    expect(getNextHabitatUnlockCost(initial)).toBe(HABITAT_UNLOCK_COSTS[0]);
    expect(getHabitatUnlockCost(initial, 'dragon')).toBe(HABITAT_UNLOCK_COSTS[0]);
    expect(getHabitatUnlockCost(initial, 'normal')).toBe(HABITAT_UNLOCK_COSTS[0]);

    // Regla de progresión: incluso el 18.º hábitat es más barato que la primera mejora (Nv. 1→2)
    expect(HABITAT_UNLOCK_COSTS[HABITAT_UNLOCK_COSTS.length - 1]).toBeLessThan(
      HABITAT_UPGRADE_COSTS[0],
    );

    const brokeState = { ...initial, money: HABITAT_UNLOCK_COSTS[0] - 1 };
    const failRes = unlockHabitat(brokeState, 'dragon');
    expect(failRes.ok).toBe(false);

    // Desbloquear Dragón como 2.º hábitat cuesta 500 ₽ (mismo precio que Normal)
    const richState = { ...initial, money: 50_000 };
    const okRes = unlockHabitat(richState, 'dragon');
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;

    expect(okRes.state.habitats.dragon.unlocked).toBe(true);
    expect(okRes.state.habitats.dragon.capacity).toBe(6);
    expect(okRes.state.money).toBe(50_000 - HABITAT_UNLOCK_COSTS[0]);
    expect(okRes.state.unlockedHms).toEqual([]);

    // El 3.º hábitat (cualquier tipo, ej. Planta) sube al siguiente tramo (750 ₽)
    expect(getNextHabitatUnlockCost(okRes.state)).toBe(HABITAT_UNLOCK_COSTS[1]);
    const okRes2 = unlockHabitat(okRes.state, 'planta');
    expect(okRes2.ok).toBe(true);
    if (!okRes2.ok) return;
    expect(okRes2.state.money).toBe(50_000 - HABITAT_UNLOCK_COSTS[0] - HABITAT_UNLOCK_COSTS[1]);

    // Costes de mejora uniformes entre tipos y progresión 6 -> 100 en Nv. 10
    expect(getHabitatUpgradeCost('dragon', 1)).toBe(HABITAT_UPGRADE_COSTS[0]);
    expect(getHabitatUpgradeCost('bicho', 1)).toBe(HABITAT_UPGRADE_COSTS[0]);
    expect(getHabitatCapacityForLevel(1)).toBe(6);
    expect(getHabitatCapacityForLevel(MAX_HABITAT_LEVEL)).toBe(100);

    let upgradedState = { ...okRes2.state, money: 2_000_000 };
    for (let lvl = 1; lvl < MAX_HABITAT_LEVEL; lvl += 1) {
      const up = upgradeHabitat(upgradedState, 'dragon');
      expect(up.ok).toBe(true);
      if (!up.ok) return;
      upgradedState = up.state;
    }
    expect(upgradedState.habitats.dragon.level).toBe(MAX_HABITAT_LEVEL);
    expect(upgradedState.habitats.dragon.capacity).toBe(100);
    expect(getHabitatUpgradeCost('dragon', MAX_HABITAT_LEVEL)).toBeNull();
  });

  it('rollReasonableStarterIvs genera IVs aleatorios razonables (media ~100, nunca 6×31 ni 6×1)', () => {
    const rng = createSeededRng(4040);
    const SAMPLES = 4000;
    let sumTotals = 0;

    for (let i = 0; i < SAMPLES; i += 1) {
      const ivs = rollReasonableStarterIvs(rng);
      const values = [ivs.hp, ivs.atk, ivs.def, ivs.spa, ivs.spd, ivs.spe];
      for (const v of values) {
        expect(v).toBeGreaterThanOrEqual(STARTER_IV_MIN);
        expect(v).toBeLessThanOrEqual(STARTER_IV_MAX);
      }
      const total = calculateIvTotal(ivs);
      expect(total).toBeGreaterThanOrEqual(STARTER_IV_SUM_MIN);
      expect(total).toBeLessThanOrEqual(STARTER_IV_SUM_MAX);
      expect(total).not.toBe(186);
      expect(total).not.toBe(6);
      sumTotals += total;
    }

    const avgTotal = sumTotals / SAMPLES;
    expect(avgTotal).toBeGreaterThanOrEqual(98);
    expect(avgTotal).toBeLessThanOrEqual(103);
  });

  it('syncHabitatCapacitiesToCurve ajusta partidas antiguas (12 -> 6) y devuelve excedentes al PC sin pérdida', () => {
    const rng = createSeededRng(77);
    const mons = Array.from({ length: 8 }, (_, idx) =>
      createPokemonInstance(
        {
          speciesId: 10,
          uid: `old_bug_${idx}`,
          location: 'habitat',
          habitatId: 'bicho',
        },
        rng,
      ),
    );
    const legacyState = {
      ...createInitialSaveState(),
      pokemon: mons,
      habitats: {
        ...createInitialSaveState().habitats,
        bicho: {
          ...createInitialSaveState().habitats.bicho,
          level: 1,
          capacity: 12,
          pokemonUids: mons.map((m) => m.uid),
        },
      },
    };

    const synced = syncHabitatCapacitiesToCurve(legacyState);
    expect(synced.habitats.bicho.capacity).toBe(6);
    expect(synced.habitats.bicho.pokemonUids).toHaveLength(6);
    expect(synced.pokemon).toHaveLength(8);
    expect(synced.pokemon.filter((p) => p.location === 'pc')).toHaveLength(2);
    expect(
      synced.pokemon
        .filter((p) => p.location === 'pc')
        .every((p) => p.habitatId === null),
    ).toBe(true);
  });

  it('soporta doble tipo al alojar en hábitats y mantiene consistencia atómica al reubicar', () => {
    const bulbasaurSpecies = getSpeciesById(1)!; // Planta / Veneno
    expect(getCompatibleHabitatIds(bulbasaurSpecies)).toEqual(['planta', 'veneno']);

    let state = { ...createInitialSaveState(), money: 10000 };
    const u1 = unlockHabitat(state, 'planta');
    expect(u1.ok).toBe(true);
    if (!u1.ok) return;
    state = u1.state;

    const u2 = unlockHabitat(state, 'veneno');
    expect(u2.ok).toBe(true);
    if (!u2.ok) return;
    state = u2.state;

    const bulba = createPokemonInstance({ speciesId: 1, uid: 'bulba_1' }, createSeededRng(1));
    state = { ...state, pokemon: [bulba] };

    // Incompatible con Bicho
    expect(assignPokemonToHabitat(state, 'bulba_1', 'bicho').ok).toBe(false);

    // Compatible con Planta
    const toPlanta = assignPokemonToHabitat(state, 'bulba_1', 'planta');
    expect(toPlanta.ok).toBe(true);
    if (!toPlanta.ok) return;
    expect(toPlanta.state.habitats.planta.pokemonUids).toEqual(['bulba_1']);

    // Reubicar a Veneno lo elimina automáticamente de Planta (cero desincronización)
    const toVeneno = assignPokemonToHabitat(toPlanta.state, 'bulba_1', 'veneno');
    expect(toVeneno.ok).toBe(true);
    if (!toVeneno.ok) return;
    expect(toVeneno.state.habitats.planta.pokemonUids).toEqual([]);
    expect(toVeneno.state.habitats.veneno.pokemonUids).toEqual(['bulba_1']);
    expect(toVeneno.state.pokemon[0].habitatId).toBe('veneno');
  });

  it('respeta límite de 2 reproductores (1 pareja), impide mismo género/Ditto duplicado y bloquea soltar reproductores activos', () => {
    let state = createInitialSaveState();
    const rng = createSeededRng(10);
    const bfMale1 = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_0' }, rng);
    const bfFemale1 = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_1' }, rng);
    const bfMale2 = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_2' }, rng);
    const ditto1 = createPokemonInstance({ speciesId: 132, uid: 'ditto_1' }, rng);
    const ditto2 = createPokemonInstance({ speciesId: 132, uid: 'ditto_2' }, rng);
    state = { ...state, pokemon: [bfMale1, bfFemale1, bfMale2, ditto1, ditto2] };

    // Asignamos primero un macho
    const a0 = assignPokemonToBreeding(state, 'bf_0');
    expect(a0.ok).toBe(true);
    if (!a0.ok) return;
    state = a0.state;

    // Intentar añadir un segundo macho en la misma Zona de Cría debe fallar
    const sameGenderRes = assignPokemonToBreeding(state, 'bf_2');
    expect(sameGenderRes.ok).toBe(false);

    // Añadir la hembra sí forma pareja válida
    const a1 = assignPokemonToBreeding(state, 'bf_1');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    state = a1.state;

    // El 3er reproductor en la misma línea evolutiva (#12) debe ser rechazado
    expect(assignPokemonToBreeding(state, 'bf_2').ok).toBe(false);

    // Reemplazar en 1 clic al macho actual por bf_2 sí funciona
    const replaced = replaceBreederInGroup(state, 'bf_2', 'bf_0');
    expect(replaced.ok).toBe(true);
    if (!replaced.ok) return;
    expect(replaced.state.speciesConfigs[12].breederUids).toEqual(['bf_1', 'bf_2']);
    expect(replaced.state.pokemon.find((p) => p.uid === 'bf_0')?.location).toBe('pc');

    // No se puede soltar un reproductor activo
    expect(releasePokemon(state, 'bf_0').ok).toBe(false);

    // Retirar a evaluación y luego soltar sí funciona
    const moved = movePokemonToEvaluation(state, 'bf_0');
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    const released = releasePokemon(moved.state, 'bf_0');
    expect(released.ok).toBe(true);
    if (!released.ok) return;
    expect(released.state.pokemon.some((p) => p.uid === 'bf_0')).toBe(false);

    // Ditto solo puede estar en 1 grupo de etapa final a la vez: moverlo de Butterfree (#12) a Flareon (#136)
    const d1 = assignPokemonToBreeding(released.state, 'ditto_1', 12);
    expect(d1.ok).toBe(true);
    if (!d1.ok) return;
    expect(d1.state.speciesConfigs[12].breederUids).toContain('ditto_1');

    // No se puede asignar Ditto a un grupo ramificado sin rama (Eevee #133)
    expect(assignPokemonToBreeding(d1.state, 'ditto_1', 133).ok).toBe(false);

    const d2 = assignPokemonToBreeding(d1.state, 'ditto_1', 136);
    expect(d2.ok).toBe(true);
    if (!d2.ok) return;
    expect(d2.state.speciesConfigs[12].breederUids).not.toContain('ditto_1');
    expect(d2.state.speciesConfigs[136].breederUids).toContain('ditto_1');

    // No se pueden poner 2 Dittos en la misma Zona de Cría (#136)
    expect(assignPokemonToBreeding(d2.state, 'ditto_2', 136).ok).toBe(false);
  });

  it('autoRelease mantiene Top 5 en backlog, rota excedentes inferiores y protege shinies por defecto', () => {
    const rng = createSeededRng(99);
    const strongBreeder = createPokemonInstance(
      {
        speciesId: 12,
        uid: 'breeder_strong',
        ivs: { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 },
        isShiny: false,
      },
      rng,
    );

    // Llenamos el backlog inicial con 5 ejemplares medios (IVs 15x6)
    const initialBacklog = Array.from({ length: 5 }, (_, idx) =>
      createPokemonInstance(
        {
          speciesId: 10,
          uid: `mid_${idx}`,
          ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
          isShiny: false,
          location: 'evaluation',
        },
        rng,
      ),
    );

    let state = { ...createInitialSaveState(), pokemon: [strongBreeder, ...initialBacklog] };
    const assigned = assignPokemonToBreeding(state, 'breeder_strong');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    const cfg = updateSpeciesBreedingConfig(state, 12, { autoRelease: true });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    state = cfg.state;

    // 1. Cría débil no shiny -> con el hábitat Bicho libre entra en modo automático al hábitat
    const weakChild = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'weak_1',
        ivs: { hp: 2, atk: 2, def: 2, spa: 2, spd: 2, spe: 2 },
        isShiny: false,
      },
      rng,
    );
    const rWeak = addPokemonAndRoute(state, weakChild);
    expect(rWeak.outcome).toBe('habitat');
    expect(rWeak.state.habitats.bicho.pokemonUids).toContain('weak_1');

    // 2. Cría débil pero SHINY -> intocable por defecto (entra y desplaza uno de los 5 normales)
    const shinyChild = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'shiny_1',
        ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
        isShiny: true,
      },
      rng,
    );
    const rShiny = addPokemonAndRoute(rWeak.state, shinyChild);
    expect(rShiny.outcome).toBe('pc');
    expect(rShiny.state.pokemon.some((p) => p.uid === 'shiny_1')).toBe(true);

    // 3. Cría con IVs 31x6 -> entra al Top 5 desplazando al peor rotable
    const superiorChild = createPokemonInstance(
      {
        speciesId: 10,
        uid: 'top_1',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        isShiny: false,
      },
      rng,
    );
    const rTop = addPokemonAndRoute(rShiny.state, superiorChild);
    expect(rTop.outcome).toBe('pc');
    expect(rTop.state.pokemon.some((p) => p.uid === 'top_1')).toBe(true);
  });

  it('evalúa mejoras de cría y suelta automática estrictamente por género y migra parejas del mismo género', () => {
    const rng = createSeededRng(1601);
    const butterfree = getSpeciesById(12)!;

    // Pareja actual: Macho fuerte (IVs 28x6) y Hembra media (IVs 12x6)
    const maleBreeder = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m_strong',
        ivs: { hp: 28, atk: 28, def: 28, spa: 28, spd: 28, spe: 28 },
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );
    const femaleBreeder = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f_mid',
        ivs: { hp: 12, atk: 12, def: 12, spa: 12, spd: 12, spe: 12 },
        nature: 'Seria',
        ability: butterfree.abilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );

    // Candidato macho de IVs 22x6: es MEJOR que la hembra (12x6), pero PEOR que el macho (28x6) -> NO debe disparar alerta
    const maleWorseThanMale = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'M',
        uid: 'bf_m_cand',
        ivs: { hp: 22, atk: 22, def: 22, spa: 22, spd: 22, spe: 22 },
        nature: 'Seria',
        ability: butterfree.abilities[0],
        isShiny: false,
        location: 'pc',
      },
      rng,
    );

    let state = {
      ...createInitialSaveState(),
      pokemon: [maleBreeder, femaleBreeder, maleWorseThanMale],
      speciesConfigs: {
        12: {
          speciesId: 12,
          breederUids: ['bf_m_strong', 'bf_f_mid'],
          autoRelease: true,
          autoReleaseShinies: false,
          targetHabitatId: null,
          autoEvolveBranch: true,
        },
      },
    };

    const att1 = evaluateGroupBreedingAttention(state, 12);
    expect(att1.betterMaleCandidate).toBeNull();
    expect(att1.betterFemaleCandidate).toBeNull();
    expect(att1.needsAttention).toBe(false);
    expect(countGroupsNeedingAttention(state)).toBe(0);

    // Una pre-evolución Caterpie ♀ con IVs 31x6 NO dispara alerta "Mejor para criar" hasta evolucionar
    const caterpieFemaleTop = createPokemonInstance(
      {
        speciesId: 10,
        gender: 'F',
        uid: 'cat_f_top',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: butterfree.bestNatures[0],
        isShiny: false,
        location: 'pc',
      },
      rng,
    );
    state = { ...state, pokemon: [...state.pokemon, caterpieFemaleTop] };
    expect(evaluateGroupBreedingAttention(state, 12).needsAttention).toBe(false);

    // Una Butterfree ♀ de IVs 16x6 SÍ supera a la hembra actual (12x6) -> dispara alerta de hembra
    const femaleUpgrade = createPokemonInstance(
      {
        speciesId: 12,
        gender: 'F',
        uid: 'bf_f_up',
        ivs: { hp: 16, atk: 16, def: 16, spa: 16, spd: 16, spe: 16 },
        nature: 'Seria',
        ability: butterfree.abilities[0],
        isShiny: false,
        location: 'pc',
      },
      rng,
    );
    state = { ...state, pokemon: [...state.pokemon, femaleUpgrade] };
    const att2 = evaluateGroupBreedingAttention(state, 12);
    expect(att2.betterMaleCandidate).toBeNull();
    expect(att2.betterFemaleCandidate?.uid).toBe('bf_f_up');
    expect(att2.betterFemaleCandidate?.replacesUid).toBe('bf_f_mid');
    expect(att2.needsAttention).toBe(true);
    expect(countGroupsNeedingAttention(state)).toBe(1);

    // En autoRelease (Top 5): 5 machos de IVs 22x6 (peores que el macho 28x6) NO deben expulsar
    // a una hembra de IVs 16x6 que SÍ mejora a la hembra actual (12x6)
    const fiveMales = Array.from({ length: 5 }, (_, idx) =>
      createPokemonInstance(
        {
          speciesId: 10,
          gender: 'M',
          uid: `m_pool_${idx}`,
          ivs: { hp: 22, atk: 22, def: 22, spa: 22, spd: 22, spe: 22 },
          nature: 'Seria',
          isShiny: false,
          location: 'pc',
        },
        rng,
      ),
    );
    const poolState = {
      ...state,
      pokemon: [maleBreeder, femaleBreeder, ...fiveMales],
    };
    const routedFemale = addPokemonAndRoute(poolState, femaleUpgrade);
    expect(routedFemale.outcome).toBe('pc');
    expect(routedFemale.state.pokemon.some((p) => p.uid === 'bf_f_up')).toBe(true);

    // Migración defensiva: si un save antiguo tenía 2 machos en cría, conserva solo el mejor y retira el otro a PC
    const badPairState = {
      ...createInitialSaveState(),
      pokemon: [
        maleBreeder,
        { ...maleWorseThanMale, location: 'breeding' as const },
      ],
      speciesConfigs: {
        12: {
          speciesId: 12,
          breederUids: ['bf_m_strong', 'bf_m_cand'],
          autoRelease: false,
          targetHabitatId: null,
          autoEvolveBranch: true,
        },
      },
    };
    const cleaned = migrateSpeciesConfigsToFinalStage(badPairState);
    expect(cleaned.speciesConfigs[12].breederUids).toEqual(['bf_m_strong']);
    expect(cleaned.pokemon.find((p) => p.uid === 'bf_m_cand')?.location).toBe('pc');
  });

  it('getPokemonExposureWarning avisa si es el último Pokémon o el último de su género protegido', () => {
    const rng = createSeededRng(777);
    const onlyMale = createPokemonInstance(
      { speciesId: 12, uid: 'm1', gender: 'M', location: 'pc' },
      rng,
    );
    const onlyFemale = createPokemonInstance(
      { speciesId: 12, uid: 'f1', gender: 'F', location: 'pc' },
      rng,
    );
    const extraMale = createPokemonInstance(
      { speciesId: 12, uid: 'm2', gender: 'M', location: 'pc' },
      rng,
    );
    const inHabitatMale = createPokemonInstance(
      { speciesId: 12, uid: 'm_hab', gender: 'M', location: 'habitat', habitatId: 'bicho' },
      rng,
    );
    const articuno = createPokemonInstance(
      { speciesId: 144, uid: 'leg_1', gender: null, location: 'pc' },
      rng,
    );

    // 1. Único ejemplar del grupo -> avisa 'last_pokemon' tanto al enviar a hábitat como al soltar
    const singleState = { ...createInitialSaveState(), pokemon: [onlyMale] };
    expect(getPokemonExposureWarning(singleState, 'm1', 'habitat')?.kind).toBe('last_pokemon');
    expect(getPokemonExposureWarning(singleState, 'm1', 'release')?.kind).toBe('last_pokemon');

    // 2. Solo 1 macho y 1 hembra protegidos -> ambos avisan 'last_of_gender' (pérdida de opción de cría)
    const pairState = { ...createInitialSaveState(), pokemon: [onlyMale, onlyFemale] };
    expect(getPokemonExposureWarning(pairState, 'm1', 'habitat')?.kind).toBe('last_of_gender');
    expect(getPokemonExposureWarning(pairState, 'f1', 'habitat')?.kind).toBe('last_of_gender');

    // 3. Con 2 machos y 1 hembra protegidos -> mover 1 macho no avisa, mover la única hembra sí avisa
    const trioState = { ...createInitialSaveState(), pokemon: [onlyMale, extraMale, onlyFemale] };
    expect(getPokemonExposureWarning(trioState, 'm1', 'habitat')).toBeNull();
    expect(getPokemonExposureWarning(trioState, 'f1', 'habitat')?.kind).toBe('last_of_gender');

    // 4. Un ejemplar ya en hábitat no cuenta como protegido ni dispara aviso al cambiar de hábitat
    const mixedState = { ...createInitialSaveState(), pokemon: [onlyMale, inHabitatMale] };
    expect(getPokemonExposureWarning(mixedState, 'm1', 'habitat')?.kind).toBe('last_pokemon');
    expect(getPokemonExposureWarning(mixedState, 'm_hab', 'habitat')).toBeNull();

    // 5. Legendarios también son capturables en hábitat, así que avisan tanto al alojar como al soltar
    const legState = { ...createInitialSaveState(), pokemon: [articuno] };
    expect(getPokemonExposureWarning(legState, 'leg_1', 'habitat')?.kind).toBe('last_pokemon');
    expect(getPokemonExposureWarning(legState, 'leg_1', 'release')?.kind).toBe('last_pokemon');
  });

  it('isPerfectPokemon evalúa 6×31 + Naturaleza ★ + Habilidad ★ ignorando Shiny y contempla Magearna y pre-evos ramificadas', () => {
    const rng = createSeededRng(888);
    const butterfree = getSpeciesById(12)!;
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    const perfectNormal = createPokemonInstance(
      {
        speciesId: 12,
        ivs: perfectIvs,
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    const perfectShiny = createPokemonInstance(
      {
        speciesId: 12,
        ivs: perfectIvs,
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    const missingOneIv = createPokemonInstance(
      {
        speciesId: 12,
        ivs: { ...perfectIvs, spe: 30 },
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    const wrongNature = createPokemonInstance(
      {
        speciesId: 12,
        ivs: perfectIvs,
        nature: 'Seria',
        ability: butterfree.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    const unbranchedEevee = createPokemonInstance(
      {
        speciesId: 133,
        ivs: perfectIvs,
        nature: getSpeciesById(133)!.bestNatures[0],
        ability: getSpeciesById(133)!.bestAbilities[0],
        isShiny: false,
      },
      rng,
    );
    const magearnaSpecies = getSpeciesById(851)!;
    const perfectMagearna = createPokemonInstance(
      {
        speciesId: 851,
        ivs: perfectIvs,
        nature: magearnaSpecies.bestNatures[0],
        isShiny: false,
      },
      rng,
    );

    expect(isPerfectPokemon(perfectNormal)).toBe(true);
    expect(isPerfectPokemon(perfectShiny)).toBe(true);
    expect(isPerfectPokemon(missingOneIv)).toBe(false);
    expect(isPerfectPokemon(wrongNature)).toBe(false);
    expect(isPerfectPokemon(unbranchedEevee)).toBe(false);
    expect(isPerfectPokemon(perfectMagearna)).toBe(true);
  });

  it('comparePokemonQualityDesc desempata dos Shinies perfectos por etapa evolutiva y luego por mayor nivel', () => {
    const rng = createSeededRng(889);
    const butterfree = getSpeciesById(12)!;
    const caterpie = getSpeciesById(10)!;
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    const shinyCaterpieLv90 = createPokemonInstance(
      {
        uid: 'a_cat',
        speciesId: 10,
        level: 90,
        ivs: perfectIvs,
        nature: butterfree.bestNatures[0],
        ability: caterpie.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    const shinyButterfreeLv20 = createPokemonInstance(
      {
        uid: 'b_bf20',
        speciesId: 12,
        level: 20,
        ivs: perfectIvs,
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );
    const shinyButterfreeLv80 = createPokemonInstance(
      {
        uid: 'c_bf80',
        speciesId: 12,
        level: 80,
        ivs: perfectIvs,
        nature: butterfree.bestNatures[0],
        ability: butterfree.bestAbilities[0],
        isShiny: true,
      },
      rng,
    );

    expect(calculateGeneticScore(shinyCaterpieLv90)).toBe(262);
    expect(calculateGeneticScore(shinyButterfreeLv20)).toBe(262);
    expect(calculateGeneticScore(shinyButterfreeLv80)).toBe(262);

    const sorted = [shinyCaterpieLv90, shinyButterfreeLv20, shinyButterfreeLv80].sort(
      comparePokemonQualityDesc,
    );
    expect(sorted.map((p) => p.uid)).toEqual(['c_bf80', 'b_bf20', 'a_cat']);
  });

  it('autoRelease con destino Volador en Charizard envía a Charmander a Fuego (con hueco y reemplazando al más barato si Fuego está lleno)', () => {
    const rng = createSeededRng(3101);
    const charizard = getSpeciesById(6)!;
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const zeroIvs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

    const breederM = createPokemonInstance(
      {
        uid: 'char_m',
        speciesId: 6,
        gender: 'M',
        level: 50,
        ivs: perfectIvs,
        nature: charizard.bestNatures[0],
        ability: charizard.bestAbilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );
    const breederF = createPokemonInstance(
      {
        uid: 'char_f',
        speciesId: 6,
        gender: 'F',
        level: 50,
        ivs: perfectIvs,
        nature: charizard.bestNatures[0],
        ability: charizard.bestAbilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );

    const baseState = createInitialSaveState();
    const stateWithHabitats = {
      ...baseState,
      habitats: {
        ...baseState.habitats,
        volador: { ...baseState.habitats.volador, unlocked: true, capacity: 2, pokemonUids: [] },
        fuego: { ...baseState.habitats.fuego, unlocked: true, capacity: 2, pokemonUids: [] },
      },
      pokemon: [breederM, breederF],
      speciesConfigs: {
        6: {
          speciesId: 6,
          breederUids: ['char_m', 'char_f'],
          autoRelease: true,
          autoReleaseShinies: false,
          autoReleaseFinalStageOnly: false,
          targetHabitatId: 'volador' as const,
          autoEvolveBranch: true,
        },
      },
    };

    // 1. Fuego con hueco libre -> Charmander (solo Fuego) cae a Fuego aunque Charizard apunte a Volador
    const charmander1 = createPokemonInstance(
      {
        uid: 'charm_1',
        speciesId: 4,
        gender: 'M',
        level: 5,
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        nature: 'Seria',
        isShiny: false,
      },
      rng,
    );
    const resOpen = addPokemonAndRoute(stateWithHabitats, charmander1);
    expect(resOpen.outcome).toBe('habitat');
    expect(resOpen.state.habitats.fuego.pokemonUids).toContain('charm_1');
    expect(resOpen.state.pokemon.find((p) => p.uid === 'charm_1')?.habitatId).toBe('fuego');

    // 2. Fuego lleno (2/2) con 1 Shiny barato (intocable) + 1 común barato -> Charmander más caro sustituye al común
    const shinyVulpix = createPokemonInstance(
      {
        uid: 'vulpix_shiny',
        speciesId: 37,
        level: 1,
        ivs: zeroIvs,
        nature: 'Seria',
        isShiny: true,
        location: 'habitat',
        habitatId: 'fuego',
      },
      rng,
    );
    const cheapVulpix = createPokemonInstance(
      {
        uid: 'vulpix_cheap',
        speciesId: 37,
        level: 1,
        ivs: zeroIvs,
        nature: 'Seria',
        isShiny: false,
        location: 'habitat',
        habitatId: 'fuego',
      },
      rng,
    );
    const stateFullFire = {
      ...stateWithHabitats,
      habitats: {
        ...stateWithHabitats.habitats,
        fuego: {
          ...stateWithHabitats.habitats.fuego,
          pokemonUids: ['vulpix_shiny', 'vulpix_cheap'],
        },
      },
      pokemon: [breederM, breederF, shinyVulpix, cheapVulpix],
    };

    const valuableCharmander = createPokemonInstance(
      {
        uid: 'charm_val',
        speciesId: 4,
        gender: 'M',
        level: 15,
        ivs: { hp: 28, atk: 28, def: 28, spa: 28, spd: 28, spe: 28 },
        nature: charizard.bestNatures[0],
        isShiny: false,
      },
      rng,
    );
    const resReplace = addPokemonAndRoute(stateFullFire, valuableCharmander);
    expect(resReplace.outcome).toBe('habitat');
    expect(resReplace.state.habitats.fuego.pokemonUids).toContain('vulpix_shiny');
    expect(resReplace.state.habitats.fuego.pokemonUids).toContain('charm_val');
    expect(resReplace.state.habitats.fuego.pokemonUids).not.toContain('vulpix_cheap');

    // 3. Fuego lleno solo con Shiny + Legendario -> no sustituye a ninguno y queda en cola de espera (pendingAutoRelease)
    const moltres = createPokemonInstance(
      {
        uid: 'moltres_leg',
        speciesId: 146,
        level: 50,
        ivs: zeroIvs,
        nature: 'Seria',
        isShiny: false,
        location: 'habitat',
        habitatId: 'fuego',
      },
      rng,
    );
    const stateProtectedFire = {
      ...stateWithHabitats,
      habitats: {
        ...stateWithHabitats.habitats,
        fuego: {
          ...stateWithHabitats.habitats.fuego,
          pokemonUids: ['vulpix_shiny', 'moltres_leg'],
        },
      },
      pokemon: [breederM, breederF, shinyVulpix, moltres],
    };
    const resBlocked = addPokemonAndRoute(stateProtectedFire, valuableCharmander);
    expect(resBlocked.outcome).toBe('pc');
    expect(resBlocked.state.habitats.fuego.pokemonUids).toEqual(['vulpix_shiny', 'moltres_leg']);
    expect(
      resBlocked.state.pokemon.find((p) => p.uid === 'charm_val')?.pendingAutoRelease,
    ).toBe(true);
  });

  it('autoRelease en doble tipo (Charizard) con destino Volador lleno de ejemplares más caros sustituye al más barato en Fuego', () => {
    const rng = createSeededRng(3102);
    const charizard = getSpeciesById(6)!;
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const zeroIvs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

    const breederM = createPokemonInstance(
      {
        uid: 'ch_m',
        speciesId: 6,
        gender: 'M',
        level: 50,
        ivs: perfectIvs,
        nature: charizard.bestNatures[0],
        ability: charizard.bestAbilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );
    const breederF = createPokemonInstance(
      {
        uid: 'ch_f',
        speciesId: 6,
        gender: 'F',
        level: 50,
        ivs: perfectIvs,
        nature: charizard.bestNatures[0],
        ability: charizard.bestAbilities[0],
        isShiny: false,
        location: 'breeding',
      },
      rng,
    );
    const articuno = createPokemonInstance(
      {
        uid: 'art_vol',
        speciesId: 144,
        level: 70,
        ivs: perfectIvs,
        isShiny: false,
        location: 'habitat',
        habitatId: 'volador',
      },
      rng,
    );
    const cheapVulpix = createPokemonInstance(
      {
        uid: 'vulp_cheap',
        speciesId: 37,
        level: 1,
        ivs: zeroIvs,
        nature: 'Seria',
        isShiny: false,
        location: 'habitat',
        habitatId: 'fuego',
      },
      rng,
    );

    const baseState = createInitialSaveState();
    const state = {
      ...baseState,
      habitats: {
        ...baseState.habitats,
        volador: {
          ...baseState.habitats.volador,
          unlocked: true,
          capacity: 1,
          pokemonUids: ['art_vol'],
        },
        fuego: {
          ...baseState.habitats.fuego,
          unlocked: true,
          capacity: 1,
          pokemonUids: ['vulp_cheap'],
        },
      },
      pokemon: [breederM, breederF, articuno, cheapVulpix],
      speciesConfigs: {
        6: {
          speciesId: 6,
          breederUids: ['ch_m', 'ch_f'],
          autoRelease: true,
          autoReleaseShinies: false,
          autoReleaseFinalStageOnly: false,
          targetHabitatId: 'volador' as const,
          autoEvolveBranch: true,
        },
      },
    };

    const surplusCharizard = createPokemonInstance(
      {
        uid: 'ch_surplus',
        speciesId: 6,
        gender: 'M',
        level: 36,
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        nature: 'Seria',
        isShiny: false,
      },
      rng,
    );

    const res = addPokemonAndRoute(state, surplusCharizard);
    expect(res.outcome).toBe('habitat');
    expect(res.state.habitats.volador.pokemonUids).toEqual(['art_vol']);
    expect(res.state.habitats.fuego.pokemonUids).toEqual(['ch_surplus']);
    expect(res.state.pokemon.find((p) => p.uid === 'ch_surplus')?.habitatId).toBe('fuego');
    expect(res.state.pokemon.some((p) => p.uid === 'vulp_cheap')).toBe(false);
  });

  it('ordena hábitats por orden de compra por defecto y permite reordenar solo los desbloqueados', () => {
    let state = { ...createInitialSaveState('fuego'), money: 50_000 };
    expect(getOrderedUnlockedHabitatIds(state)).toEqual(['fuego']);
    expect(getOrderedHabitatIds(state)[0]).toBe('fuego');

    const u1 = unlockHabitat(state, 'agua');
    expect(u1.ok).toBe(true);
    if (!u1.ok) return;
    state = u1.state;

    const u2 = unlockHabitat(state, 'planta');
    expect(u2.ok).toBe(true);
    if (!u2.ok) return;
    state = u2.state;

    // Por defecto: orden de compra
    expect(getOrderedUnlockedHabitatIds(state)).toEqual(['fuego', 'agua', 'planta']);
    expect(getOrderedHabitatIds(state).slice(0, 3)).toEqual(['fuego', 'agua', 'planta']);

    // Reordenar Planta hacia arriba (-1)
    const moved = moveHabitatOrder(state, 'planta', -1);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(getOrderedUnlockedHabitatIds(moved.state)).toEqual(['fuego', 'planta', 'agua']);

    // No permite ordenar un hábitat bloqueado
    expect(moveHabitatOrder(moved.state, 'dragon', -1).ok).toBe(false);

    // Compatibilidad con partidas legacy sin `habitatOrder`
    const legacyState = { ...moved.state };
    delete legacyState.habitatOrder;
    const legacyUnlocked = getOrderedUnlockedHabitatIds(legacyState);
    expect(legacyUnlocked).toHaveLength(3);
    expect(new Set(legacyUnlocked)).toEqual(new Set(['fuego', 'agua', 'planta']));
  });

  it('muestra en Zona de Cría la etapa evolutiva más alta poseída en Cría/Reserva (ignorando hábitats) y busca toda la línea', () => {
    const rng = createSeededRng(41);
    const charmander = createPokemonInstance(
      { uid: 'c_1', speciesId: 4, location: 'pc', habitatId: null },
      rng,
    );
    const charmeleon = createPokemonInstance(
      { uid: 'c_2', speciesId: 5, location: 'pc', habitatId: null },
      rng,
    );
    const charizardInHabitat = createPokemonInstance(
      { uid: 'c_hab', speciesId: 6, location: 'habitat', habitatId: 'fuego' },
      rng,
    );
    const charizardInBreeding = createPokemonInstance(
      { uid: 'c_breed', speciesId: 6, location: 'breeding', habitatId: null },
      rng,
    );

    const base = createInitialSaveState('fuego');

    // Solo Charmander en PC -> muestra Charmander (#4)
    const s1 = { ...base, pokemon: [charmander] };
    expect(getDisplaySpeciesForGroup(s1, 6)?.id).toBe(4);

    // Charmander en PC + Charizard en Hábitat -> sigue mostrando Charmander (#4) (Opción B)
    const s2 = { ...base, pokemon: [charmander, charizardInHabitat] };
    expect(getDisplaySpeciesForGroup(s2, 6)?.id).toBe(4);

    // Al evolucionar a Charmeleon en Reserva -> muestra Charmeleon (#5)
    const s3 = { ...base, pokemon: [charmander, charmeleon, charizardInHabitat] };
    expect(getDisplaySpeciesForGroup(s3, 6)?.id).toBe(5);

    // Al tener Charizard en Cría/Reserva -> muestra Charizard (#6)
    const s4 = { ...base, pokemon: [charmander, charizardInBreeding] };
    expect(getDisplaySpeciesForGroup(s4, 6)?.id).toBe(6);

    // Si sueltas el Charizard y solo queda Charmander -> vuelve a mostrar Charmander (#4)
    const s5 = { ...base, pokemon: [charmander] };
    expect(getDisplaySpeciesForGroup(s5, 6)?.id).toBe(4);

    // El buscador de línea evolutiva incluye Charmander, Charmeleon y Charizard
    const lineIds = getSearchableSpeciesForGroup(6).map((s) => s.id);
    expect(lineIds).toContain(4);
    expect(lineIds).toContain(5);
    expect(lineIds).toContain(6);
  });

  it('garantiza exactamente 1 única habilidad ★ por especie con habilidades (tier > oculta oficial > slot 2)', () => {
    for (const sp of SPECIES_LIST) {
      if (sp.abilities.length === 0) {
        expect(sp.bestAbilities).toEqual([]);
      } else {
        expect(sp.bestAbilities).toHaveLength(1);
        expect(sp.abilities).toContain(sp.bestAbilities[0]);
      }
    }

    // Empates resueltos por Habilidad Oculta oficial
    expect(getSpeciesById(4)?.bestAbilities).toEqual(['Poder Solar']);
    expect(getSpeciesById(12)?.bestAbilities).toEqual(['Cromolente']);
    expect(getSpeciesById(214)?.bestAbilities).toEqual(['Autoestima']);
    expect(getSpeciesById(286)?.bestAbilities).toEqual(['Experto']);

    // Habilidad de mayor tier prevalece frente a oculta más floja
    expect(getSpeciesById(130)?.bestAbilities).toEqual(['Intimidación']);
    expect(getSpeciesById(248)?.bestAbilities).toEqual(['Chorro Arena']);

    // #851 Magearna ahora dispone de su habilidad oficial Gen 9 ('Coránima') desde PokéAPI
    expect(getSpeciesById(851)?.abilities).toEqual(['Coránima']);
    expect(getSpeciesById(851)?.bestAbilities).toEqual(['Coránima']);
  });
});
