import { describe, expect, it } from 'vitest';
import { getAbilityDescription } from '../src/data/abilities';
import { HABITATS, HABITAT_BY_TYPE } from '../src/data/habitats';
import { formatNatureWithEffect, NATURE_MODIFIERS } from '../src/data/natures';
import { getSpeciesById, SPECIES_LIST } from '../src/data/speciesCatalog';
import { NATURES, POKEMON_TYPES } from '../src/types';

describe('Catálogo ChirlGold (species.json) y 18 Hábitats', () => {
  it('contiene los 18 hábitats con Bicho gratis de inicio y todos los tipos cubiertos', () => {
    expect(HABITATS).toHaveLength(18);
    expect(HABITATS[0].id).toBe('bicho');
    expect(HABITATS[0].cost).toBe(0);
    expect(HABITATS[0].isStarter).toBe(true);

    const starters = HABITATS.filter((h) => h.isStarter);
    expect(starters).toHaveLength(1);

    for (const type of POKEMON_TYPES) {
      expect(HABITAT_BY_TYPE[type]).toBeDefined();
    }
  });

  it('extrae las 1.052 especies activas con IDs únicos incluyendo las 27 formas regionales y todas las ramas', () => {
    expect(SPECIES_LIST.length).toBe(1052);

    const ids = new Set(SPECIES_LIST.map((s) => s.id));
    expect(ids.size).toBe(SPECIES_LIST.length);

    // Formas regionales y ramas secundarias reactivadas en Paso 48
    const regionals = SPECIES_LIST.filter((s) => s.isRegionalForm);
    expect(regionals.length).toBe(27);
    expect(getSpeciesById(10000)).toBeDefined(); // Raichu de Alola
    expect(getSpeciesById(182)).toBeDefined(); // Bellossom
    expect(getSpeciesById(950)).toBeDefined(); // Kleavor
    expect(getSpeciesById(954)).toBeDefined(); // Overqwil
    expect(getSpeciesById(212)).toBeDefined(); // Scizor
    expect(getSpeciesById(620)?.evolvesTo.map((e) => e.id)).toEqual([621]); // Zorua -> Zoroark
  });

  it('cumple la regla de género 50/50 para todas las especies salvo Ditto (#132)', () => {
    const ditto = getSpeciesById(132);
    expect(ditto).toBeDefined();
    expect(ditto?.isDitto).toBe(true);
    expect(ditto?.hasGender).toBe(false);

    for (const species of SPECIES_LIST) {
      if (species.id === 132) {
        expect(species.hasGender).toBe(false);
        expect(species.isDitto).toBe(true);
      } else {
        expect(species.hasGender).toBe(true);
        expect(species.isDitto).toBe(false);
      }
    }
  });

  it('valida tipos, naturalezas ★, habilidades ★, evoluciones numéricas y baseStageId', () => {
    const validTypes = new Set<string>(POKEMON_TYPES);
    const validNatures = new Set<string>(NATURES);

    for (const species of SPECIES_LIST) {
      expect(species.types.length).toBeGreaterThanOrEqual(1);
      expect(species.types.length).toBeLessThanOrEqual(2);
      for (const t of species.types) {
        expect(validTypes.has(t)).toBe(true);
      }

      expect(species.bestNatures.length).toBeGreaterThanOrEqual(1);
      expect(species.bestNatures.length).toBeLessThanOrEqual(2);
      for (const n of species.bestNatures) {
        expect(validNatures.has(n)).toBe(true);
      }

      if (species.abilities.length > 0) {
        expect(species.bestAbilities.length).toBeGreaterThanOrEqual(1);
        for (const ab of species.bestAbilities) {
          expect(species.abilities).toContain(ab);
        }
      }

      expect(getSpeciesById(species.baseStageId)).toBeDefined();
      expect(species.isFinalStage).toBe(species.evolvesTo.length === 0);
      expect(species.isBranchedEvolution).toBe(species.evolvesTo.length > 1);

      for (const ev of species.evolvesTo) {
        expect(Number.isInteger(ev.id)).toBe(true);
        expect(getSpeciesById(ev.id)).toBeDefined();
        expect(ev.level).toBeGreaterThanOrEqual(2);
        expect(ev.level).toBeLessThanOrEqual(100);
      }
    }
  });

  it('reactiva ramas evolutivas (Pikachu, Gloom, Eevee, Tyrogue, Cosmoem) y géneros exclusivos Variante A', () => {
    const eevee = getSpeciesById(133);
    expect(eevee?.isBranchedEvolution).toBe(true);
    expect(eevee?.evolvesTo.length).toBeGreaterThanOrEqual(8);

    const pikachu = getSpeciesById(25);
    expect(pikachu?.isBranchedEvolution).toBe(true);
    expect(pikachu?.evolvesTo.map((e) => e.id)).toEqual(expect.arrayContaining([26, 10000]));

    const gloom = getSpeciesById(44);
    expect(gloom?.isBranchedEvolution).toBe(true);
    expect(gloom?.evolvesTo.map((e) => e.id)).toEqual(expect.arrayContaining([45, 182]));

    // Géneros exclusivos en especies con pareja cruzada (incl. Variante A Paso 48)
    expect(getSpeciesById(34)?.genderMode).toBe('male_only'); // Nidoking
    expect(getSpeciesById(31)?.genderMode).toBe('female_only'); // Nidoqueen
    expect(getSpeciesById(107)?.genderMode).toBe('male_only'); // Hitmonchan
    expect(getSpeciesById(106)?.genderMode).toBe('female_only'); // Hitmonlee
    expect(getSpeciesById(475)?.genderMode).toBe('male_only'); // Gallade
    expect(getSpeciesById(282)?.genderMode).toBe('female_only'); // Gardevoir
    expect(getSpeciesById(362)?.genderMode).toBe('male_only'); // Glalie
    expect(getSpeciesById(478)?.genderMode).toBe('female_only'); // Froslass
    expect(getSpeciesById(367)?.genderMode).toBe('male_only'); // Huntail
    expect(getSpeciesById(368)?.genderMode).toBe('female_only'); // Gorebyss
    expect(getSpeciesById(414)?.genderMode).toBe('male_only'); // Mothim
    expect(getSpeciesById(413)?.genderMode).toBe('female_only'); // Wormadam
    expect(getSpeciesById(10023)?.genderMode).toBe('male_only'); // Braviary de Hisui
    expect(getSpeciesById(237)?.genderMode).toBe('both'); // Hitmontop
    expect(getSpeciesById(113)?.genderMode).toBe('both'); // Chansey
    expect(getSpeciesById(416)?.genderMode).toBe('both'); // Vespiquen
    expect(getSpeciesById(808)?.genderMode).toBe('both'); // Salazzle
  });

  it('excluye huevos internos NDS y normaliza slugs especiales (Nidoran, Flabébé)', () => {
    expect(getSpeciesById(494)).toBeUndefined();
    expect(getSpeciesById(495)).toBeUndefined();
    expect(getSpeciesById(29)?.slug).toBe('nidoranf');
    expect(getSpeciesById(32)?.slug).toBe('nidoranm');
    expect(getSpeciesById(719)?.slug).toBe('flabebe');
    expect(getSpeciesById(822)?.isLegendary).toBe(true);
    expect(getSpeciesById(1066)?.isLegendary).toBe(true);
  });

  it('sincroniza tipos y habilidades oficiales Gen 9 WikiDex ES desde PokéAPI para las 1.052 especies (Paso 71)', () => {
    const validTypes = new Set<string>(POKEMON_TYPES);

    for (const species of SPECIES_LIST) {
      // 1-2 tipos oficiales válidos sin duplicados
      expect(species.types.length).toBeGreaterThanOrEqual(1);
      expect(species.types.length).toBeLessThanOrEqual(2);
      expect(new Set(species.types).size).toBe(species.types.length);
      for (const t of species.types) {
        expect(validTypes.has(t)).toBe(true);
      }

      // 1-3 habilidades oficiales en español no vacías ni duplicadas
      expect(species.abilities.length).toBeGreaterThanOrEqual(1);
      expect(species.abilities.length).toBeLessThanOrEqual(3);
      expect(new Set(species.abilities).size).toBe(species.abilities.length);
      for (const ab of species.abilities) {
        expect(ab.trim().length).toBeGreaterThan(0);
      }

      // Consistencia temporal de bestAbilities hasta Paso 72
      expect(species.bestAbilities.length).toBeGreaterThanOrEqual(1);
      for (const best of species.bestAbilities) {
        expect(species.abilities).toContain(best);
      }
    }

    // Muestras representativas corregidas respecto a ChirlGold
    expect(getSpeciesById(9)?.types).toEqual(['Agua']); // Blastoise
    expect(getSpeciesById(9)?.abilities).toEqual(['Torrente', 'Cura Lluvia']);
    expect(getSpeciesById(10)?.abilities).toEqual(['Polvo Escudo', 'Fuga']); // Caterpie
    expect(getSpeciesById(38)?.types).toEqual(['Fuego']); // Ninetales
    expect(getSpeciesById(851)?.abilities).toEqual(['Coránima']); // Magearna
    expect(getSpeciesById(10000)?.types).toEqual(['Eléctrico', 'Psíquico']); // Raichu de Alola
    expect(getSpeciesById(10000)?.abilities).toEqual(['Cola Surf']);
    expect(getSpeciesById(10020)?.types).toEqual(['Agua']); // Basculin Raya Blanca
    expect(getSpeciesById(10020)?.abilities).toEqual(['Cobardía', 'Adaptable', 'Rompemoldes']);
  });

  it('dispone de modificadores para las 25/25 naturalezas y descripciones ES para el 100 % de las habilidades (Paso 72)', () => {
    expect(Object.keys(NATURE_MODIFIERS)).toHaveLength(25);
    let neutralCount = 0;
    for (const nat of NATURES) {
      const info = NATURE_MODIFIERS[nat];
      expect(info).toBeDefined();
      expect(info.shortLabel.length).toBeGreaterThan(0);
      if (info.up === null && info.down === null) {
        neutralCount += 1;
      } else {
        expect(info.up).not.toBeNull();
        expect(info.down).not.toBeNull();
        expect(info.up).not.toBe(info.down);
      }
    }
    expect(neutralCount).toBe(5);
    expect(formatNatureWithEffect('Firme')).toBe('Firme (+Atq / -AtE)');
    expect(formatNatureWithEffect('Seria')).toBe('Seria (Neutra)');

    const allAbilities = new Set<string>();
    for (const sp of SPECIES_LIST) {
      for (const ab of sp.abilities) {
        allAbilities.add(ab);
      }
    }
    expect(allAbilities.size).toBe(286);
    for (const ab of allAbilities) {
      const desc = getAbilityDescription(ab);
      expect(desc, `Falta descripción ES para ${ab}`).toBeTruthy();
    }
  });
});
