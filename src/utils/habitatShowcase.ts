import { calculateVisitorCaptureReward } from '../engine';
import type { PokemonInstance } from '../types';

export const MAX_VISIBLE_HABITAT_POKEMON = 10;

export interface HabitatShowcaseResult {
  /** Hasta 10 Pokémon seleccionados para pasear por la ruta del hábitat. */
  visible: PokemonInstance[];
  /** Total de especies distintas presentes en el hábitat. */
  uniqueSpeciesCount: number;
  /** Número de páginas disponibles cuando hay más de 10 especies únicas. */
  totalPages: number;
  /** Página efectiva aplicada (0..totalPages-1). */
  safePage: number;
}

function compareByValueDesc(a: PokemonInstance, b: PokemonInstance): number {
  const rewA = calculateVisitorCaptureReward(a);
  const rewB = calculateVisitorCaptureReward(b);
  const moneyDiff = rewB.money - rewA.money;
  if (moneyDiff !== 0) return moneyDiff;
  const peDiff = rewB.specialPoints - rewA.specialPoints;
  if (peDiff !== 0) return peDiff;
  if (a.isShiny !== b.isShiny) return a.isShiny ? -1 : 1;
  if (a.level !== b.level) return b.level - a.level;
  return a.uid.localeCompare(b.uid);
}

/**
 * Selecciona los Pokémon visibles en la ruta SoulSilver de un hábitat (máximo 10):
 * 1. Toma el ejemplar más caro de cada especie única (ordenados de más caro a menos caro).
 * 2. Si hay más de 10 especies únicas, pagina de 10 en 10 según `pageOffset` para poder rotar.
 * 3. Si hay menos de 10 especies únicas pero más ejemplares en el hábitat, rellena
 *    los huecos restantes hasta 10 con los ejemplares más caros que queden.
 */
export function selectHabitatShowcasePokemon(
  pokemonList: PokemonInstance[],
  pageOffset = 0,
  maxVisible = MAX_VISIBLE_HABITAT_POKEMON,
): HabitatShowcaseResult {
  if (pokemonList.length === 0 || maxVisible <= 0) {
    return { visible: [], uniqueSpeciesCount: 0, totalPages: 1, safePage: 0 };
  }

  const sortedAll = [...pokemonList].sort(compareByValueDesc);

  const bestBySpecies = new Map<number, PokemonInstance>();
  for (const mon of sortedAll) {
    if (!bestBySpecies.has(mon.speciesId)) {
      bestBySpecies.set(mon.speciesId, mon);
    }
  }

  const uniqueReps = Array.from(bestBySpecies.values());
  const uniqueSpeciesCount = uniqueReps.length;
  const totalPages = Math.max(1, Math.ceil(uniqueSpeciesCount / maxVisible));
  const safePage = ((pageOffset % totalPages) + totalPages) % totalPages;

  if (uniqueSpeciesCount > maxVisible) {
    const start = safePage * maxVisible;
    return {
      visible: uniqueReps.slice(start, start + maxVisible),
      uniqueSpeciesCount,
      totalPages,
      safePage,
    };
  }

  const chosen = [...uniqueReps];
  if (chosen.length < maxVisible && sortedAll.length > chosen.length) {
    const chosenUids = new Set(chosen.map((m) => m.uid));
    for (const mon of sortedAll) {
      if (chosen.length >= maxVisible) break;
      if (!chosenUids.has(mon.uid)) {
        chosen.push(mon);
        chosenUids.add(mon.uid);
      }
    }
  }

  return {
    visible: chosen,
    uniqueSpeciesCount,
    totalPages: 1,
    safePage: 0,
  };
}
