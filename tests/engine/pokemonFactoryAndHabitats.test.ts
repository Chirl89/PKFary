import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  addPokemonAndRoute,
  assignPokemonToBreeding,
  assignPokemonToHabitat,
  calculateGeneticScore,
  calculateIvPercent,
  calculateIvTotal,
  createPokemonInstance,
  createSeededRng,
  getCompatibleHabitatIds,
  getHabitatCapacityForLevel,
  getHabitatUnlockCost,
  getHabitatUpgradeCost,
  getNextHabitatUnlockCost,
  HABITAT_UNLOCK_COSTS,
  HABITAT_UPGRADE_COSTS,
  MAX_HABITAT_LEVEL,
  movePokemonToEvaluation,
  releasePokemon,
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

  it('calcula puntuación genética con bonos de IVs, naturaleza ★, habilidad ★ y shiny', () => {
    const caterpie = getSpeciesById(10)!;
    const baseMon = createPokemonInstance(
      {
        speciesId: 10,
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: caterpie.bestNatures[0],
        ability: caterpie.bestAbilities[0],
        isShiny: true,
      },
      createSeededRng(7),
    );

    expect(calculateIvTotal(baseMon.ivs)).toBe(186);
    expect(calculateIvPercent(baseMon.ivs)).toBe(100);
    // 186 IVs + 18 naturaleza ★ + 18 habilidad ★ + 40 shiny = 262
    expect(calculateGeneticScore(baseMon)).toBe(262);
  });

  it('desbloquea hábitats por cantidad (no por tipo) con 6 plazas iniciales y mejoras uniformes hasta 100', () => {
    const initial = createInitialSaveState();
    // 2.º hábitat cuesta HABITAT_UNLOCK_COSTS[0] (200 ₽) independientemente del tipo; inicio tiene 150 ₽
    expect(initial.habitats.bicho.capacity).toBe(6);
    expect(getNextHabitatUnlockCost(initial)).toBe(HABITAT_UNLOCK_COSTS[0]);
    expect(getHabitatUnlockCost(initial, 'dragon')).toBe(HABITAT_UNLOCK_COSTS[0]);
    expect(getHabitatUnlockCost(initial, 'normal')).toBe(HABITAT_UNLOCK_COSTS[0]);

    const failRes = unlockHabitat(initial, 'dragon');
    expect(failRes.ok).toBe(false);

    // Desbloquear Dragón como 2.º hábitat cuesta 200 ₽ (mismo precio que Normal)
    const richState = { ...initial, money: 5000 };
    const okRes = unlockHabitat(richState, 'dragon');
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;

    expect(okRes.state.habitats.dragon.unlocked).toBe(true);
    expect(okRes.state.habitats.dragon.capacity).toBe(6);
    expect(okRes.state.money).toBe(5000 - HABITAT_UNLOCK_COSTS[0]);
    expect(okRes.state.unlockedHms).toEqual([]);

    // El 3.º hábitat (cualquier tipo, ej. Planta) sube al siguiente tramo (320 ₽)
    expect(getNextHabitatUnlockCost(okRes.state)).toBe(HABITAT_UNLOCK_COSTS[1]);
    const okRes2 = unlockHabitat(okRes.state, 'planta');
    expect(okRes2.ok).toBe(true);
    if (!okRes2.ok) return;
    expect(okRes2.state.money).toBe(5000 - HABITAT_UNLOCK_COSTS[0] - HABITAT_UNLOCK_COSTS[1]);

    // Costes de mejora uniformes entre tipos y progresión 6 -> 100 en Nv. 10
    expect(getHabitatUpgradeCost('dragon', 1)).toBe(HABITAT_UPGRADE_COSTS[0]);
    expect(getHabitatUpgradeCost('bicho', 1)).toBe(HABITAT_UPGRADE_COSTS[0]);
    expect(getHabitatCapacityForLevel(1)).toBe(6);
    expect(getHabitatCapacityForLevel(MAX_HABITAT_LEVEL)).toBe(100);

    let upgradedState = { ...okRes2.state, money: 100_000 };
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

  it('respeta límite de 2 reproductores (1 pareja), impide Ditto duplicado y bloquea soltar reproductores activos', () => {
    let state = createInitialSaveState();
    const rng = createSeededRng(10);
    const mons = Array.from({ length: 3 }, (_, i) =>
      createPokemonInstance({ speciesId: 12, uid: `bf_${i}` }, rng),
    );
    const ditto = createPokemonInstance({ speciesId: 132, uid: 'ditto_1' }, rng);
    state = { ...state, pokemon: [...mons, ditto] };

    for (let i = 0; i < 2; i += 1) {
      const res = assignPokemonToBreeding(state, `bf_${i}`);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }

    // El 3er reproductor en la misma línea evolutiva (#12) debe ser rechazado
    expect(assignPokemonToBreeding(state, 'bf_2').ok).toBe(false);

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

    // 1. Cría débil no shiny (6º peor) -> se suelta automáticamente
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
    expect(rWeak.outcome).toBe('released');
    expect(rWeak.state.pokemon.some((p) => p.uid === 'weak_1')).toBe(false);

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
});
