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
  movePokemonToEvaluation,
  releasePokemon,
  unlockHabitat,
  updateSpeciesBreedingConfig,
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

  it('desbloquea hábitats validando saldo y activa su MO en unlockedHms', () => {
    const initial = createInitialSaveState();
    // Bosque Esmeralda (planta) cuesta 1200 y da MO01 Corte; inicio tiene 1000
    const failRes = unlockHabitat(initial, 'planta');
    expect(failRes.ok).toBe(false);

    const richState = { ...initial, money: 5000 };
    const okRes = unlockHabitat(richState, 'planta');
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;

    expect(okRes.state.habitats.planta.unlocked).toBe(true);
    expect(okRes.state.money).toBe(3800);
    expect(okRes.state.unlockedHms).toContain('MO01 Corte');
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

  it('respeta límite de 4 reproductores, impide Ditto duplicado y bloquea soltar reproductores activos', () => {
    let state = createInitialSaveState();
    const rng = createSeededRng(10);
    const mons = Array.from({ length: 5 }, (_, i) =>
      createPokemonInstance({ speciesId: 12, uid: `bf_${i}` }, rng),
    );
    const ditto = createPokemonInstance({ speciesId: 132, uid: 'ditto_1' }, rng);
    state = { ...state, pokemon: [...mons, ditto] };

    for (let i = 0; i < 4; i += 1) {
      const res = assignPokemonToBreeding(state, `bf_${i}`);
      expect(res.ok).toBe(true);
      if (res.ok) state = res.state;
    }

    // El 5º reproductor en la misma familia (baseStageId 10) debe ser rechazado
    expect(assignPokemonToBreeding(state, 'bf_4').ok).toBe(false);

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

    // Ditto solo puede estar en 1 familia a la vez: moverlo de familia #10 a #133 lo quita de #10
    const d1 = assignPokemonToBreeding(released.state, 'ditto_1', 10);
    expect(d1.ok).toBe(true);
    if (!d1.ok) return;
    expect(d1.state.speciesConfigs[10].breederUids).toContain('ditto_1');

    const d2 = assignPokemonToBreeding(d1.state, 'ditto_1', 133);
    expect(d2.ok).toBe(true);
    if (!d2.ok) return;
    expect(d2.state.speciesConfigs[10].breederUids).not.toContain('ditto_1');
    expect(d2.state.speciesConfigs[133].breederUids).toContain('ditto_1');
  });

  it('autoRelease suelta excedentes inferiores pero protege shinies y ejemplares genéticamente superiores', () => {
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

    let state = { ...createInitialSaveState(), pokemon: [strongBreeder] };
    const assigned = assignPokemonToBreeding(state, 'breeder_strong');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    const cfg = updateSpeciesBreedingConfig(state, 10, { autoRelease: true });
    expect(cfg.ok).toBe(true);
    if (!cfg.ok) return;
    state = cfg.state;

    // 1. Cría débil no shiny -> se suelta automáticamente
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

    // 2. Cría débil pero SHINY -> protegida (va a evaluación)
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
    expect(rShiny.outcome).toBe('evaluation');
    expect(rShiny.state.pokemon.some((p) => p.uid === 'shiny_1')).toBe(true);

    // 3. Cría con IVs 31x6 (superior al reproductor) -> protegida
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
    expect(rTop.outcome).toBe('evaluation');
    expect(rTop.state.pokemon.some((p) => p.uid === 'top_1')).toBe(true);
  });
});
