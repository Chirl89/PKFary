import { describe, expect, it } from 'vitest';
import {
  createPokemonInstance,
  createSeededRng,
  HABITAT_CAPACITY_BY_LEVEL,
} from '../../src/engine';
import {
  getMaxVisibleHabitatPokemon,
  selectHabitatShowcasePokemon,
  VISIBLE_HABITAT_POKEMON_BY_LEVEL,
} from '../../src/utils/habitatShowcase';

function makeMon(
  speciesId: number,
  seed: number,
  overrides: { level?: number; isShiny?: boolean; uid?: string } = {},
) {
  const rng = createSeededRng(seed);
  const mon = createPokemonInstance(
    {
      speciesId,
      level: overrides.level ?? 15,
      isShiny: overrides.isShiny ?? false,
      location: 'habitat',
      habitatId: 'bicho',
    },
    rng,
  );
  if (overrides.uid) {
    mon.uid = overrides.uid;
  }
  return mon;
}

describe('selectHabitatShowcasePokemon', () => {
  it('muestra hasta 10 especies únicas priorizando las más caras cuando hay más de 10 especies', () => {
    // 12 especies distintas (10 comunes de nivel bajo + 2 raras/shiny caras)
    const speciesIds = [10, 11, 12, 13, 14, 15, 46, 48, 123, 127, 212, 214];
    const list = speciesIds.map((id, i) =>
      makeMon(id, 100 + i, {
        level: id === 212 || id === 214 ? 80 : 5,
        isShiny: id === 212,
        uid: `mon-${id}`,
      }),
    );

    const page0 = selectHabitatShowcasePokemon(list, 0, 10);
    expect(page0.visible).toHaveLength(10);
    expect(page0.uniqueSpeciesCount).toBe(12);
    expect(page0.totalPages).toBe(2);
    // Scizor Shiny Nv.80 debe ir primero
    expect(page0.visible[0].speciesId).toBe(212);
    expect(new Set(page0.visible.map((m) => m.speciesId)).size).toBe(10);

    const page1 = selectHabitatShowcasePokemon(list, 1, 10);
    expect(page1.visible).toHaveLength(2);
    expect(page1.safePage).toBe(1);
  });

  it('rellena hasta 10 ejemplares más caros cuando hay menos de 10 especies distintas pero >= 10 Pokémon', () => {
    // Solo 3 especies distintas, 5 copias cada una = 15 Pokémon en total
    const list = [
      ...Array.from({ length: 5 }, (_, i) =>
        makeMon(12, 200 + i, { level: 10 + i * 10, uid: `bf-${i}` }),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        makeMon(123, 300 + i, { level: 10 + i * 10, uid: `scy-${i}` }),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        makeMon(212, 400 + i, { level: 10 + i * 10, uid: `scz-${i}` }),
      ),
    ];

    const result = selectHabitatShowcasePokemon(list, 0, 10);
    expect(result.uniqueSpeciesCount).toBe(3);
    expect(result.totalPages).toBe(1);
    expect(result.visible).toHaveLength(10);

    // Las 3 especies únicas están presentes
    const shownSpecies = new Set(result.visible.map((m) => m.speciesId));
    expect(shownSpecies.has(12)).toBe(true);
    expect(shownSpecies.has(123)).toBe(true);
    expect(shownSpecies.has(212)).toBe(true);

    // Sin duplicados de UID
    expect(new Set(result.visible.map((m) => m.uid)).size).toBe(10);
  });

  it('devuelve todos los ejemplares si hay menos de 10 en total', () => {
    const list = [
      makeMon(12, 1, { level: 14, uid: 'a' }),
      makeMon(12, 2, { level: 14, uid: 'b' }),
      makeMon(10, 3, { level: 5, uid: 'c' }),
    ];
    const result = selectHabitatShowcasePokemon(list, 0, 10);
    expect(result.visible).toHaveLength(3);
    expect(result.uniqueSpeciesCount).toBe(2);
    expect(result.totalPages).toBe(1);
  });

  it('escala el tope de Pokémon visibles de Nv. 1 (6) a Nv. 10 (40) sin superar la capacidad del hábitat', () => {
    expect(VISIBLE_HABITAT_POKEMON_BY_LEVEL).toHaveLength(10);
    expect(getMaxVisibleHabitatPokemon(1)).toBe(6);
    expect(getMaxVisibleHabitatPokemon(10)).toBe(40);
    expect(getMaxVisibleHabitatPokemon(0)).toBe(6);
    expect(getMaxVisibleHabitatPokemon(99)).toBe(40);

    for (let lvl = 1; lvl <= 10; lvl += 1) {
      const cap = HABITAT_CAPACITY_BY_LEVEL[lvl - 1];
      const maxVis = getMaxVisibleHabitatPokemon(lvl, cap);
      expect(maxVis).toBeLessThanOrEqual(cap);
      if (lvl > 1) {
        expect(getMaxVisibleHabitatPokemon(lvl)).toBeGreaterThan(
          getMaxVisibleHabitatPokemon(lvl - 1),
        );
      }
    }

    // Respeta un tope de capacidad explícito menor
    expect(getMaxVisibleHabitatPokemon(10, 12)).toBe(12);
  });
});
