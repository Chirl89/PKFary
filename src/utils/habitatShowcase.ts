import { calculateVisitorCaptureReward } from '../engine';
import type { PokemonInstance } from '../types';

export const MAX_VISIBLE_HABITAT_POKEMON = 10;

/**
 * Escalado denso de Pokémon visibles simultáneamente en el mapa del hábitat
 * según su nivel (Nv. 1 → Nv. 10), manteniendo fluidez en iOS Safari PWA.
 * Capacidad real por nivel: [6, 12, 20, 30, 42, 55, 68, 80, 90, 100].
 */
export const VISIBLE_HABITAT_POKEMON_BY_LEVEL: readonly number[] = [
  6, 10, 14, 18, 22, 26, 30, 34, 37, 40,
] as const;

/**
 * Devuelve el tope de Pokémon visibles simultáneamente para un nivel de hábitat dado.
 * Nunca supera `capacity` si se proporciona.
 */
export function getMaxVisibleHabitatPokemon(level: number, capacity?: number): number {
  const safeLevel = Number.isFinite(level) ? Math.floor(level) : 1;
  const idx = Math.max(0, Math.min(VISIBLE_HABITAT_POKEMON_BY_LEVEL.length - 1, safeLevel - 1));
  const byLevel = VISIBLE_HABITAT_POKEMON_BY_LEVEL[idx] ?? VISIBLE_HABITAT_POKEMON_BY_LEVEL[0];
  if (typeof capacity === 'number' && Number.isFinite(capacity) && capacity > 0) {
    return Math.min(byLevel, Math.floor(capacity));
  }
  return byLevel;
}

export interface HabitatShowcaseResult {
  /** Hasta `maxVisible` Pokémon seleccionados para pasear por la ruta del hábitat. */
  visible: PokemonInstance[];
  /** Total de especies distintas presentes en el hábitat. */
  uniqueSpeciesCount: number;
  /** Número de páginas disponibles cuando hay más de `maxVisible` especies únicas. */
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

export interface SpawnGridCell {
  col: number;
  row: number;
}

/**
 * Selecciona `count` celdas libres bien espaciadas dentro de `walkable` usando
 * muestreo determinista de distancia máxima al punto más cercano (farthest-point),
 * evitando apilamientos visuales al mostrar hasta 40 Pokémon en 640×320.
 */
export function pickSpacedSpawnTiles(
  walkable: readonly SpawnGridCell[],
  occupiedKeys: Set<string>,
  count: number,
  seed: number,
): SpawnGridCell[] {
  if (count <= 0 || walkable.length === 0) return [];

  const available = walkable.filter((c) => !occupiedKeys.has(`${c.col},${c.row}`));
  const referencePoints: SpawnGridCell[] = [];
  for (const key of occupiedKeys) {
    const [cs, rs] = key.split(',');
    const col = Number(cs);
    const row = Number(rs);
    if (Number.isFinite(col) && Number.isFinite(row)) {
      referencePoints.push({ col, row });
    }
  }

  const picked: SpawnGridCell[] = [];

  for (let i = 0; i < count; i += 1) {
    if (available.length === 0) {
      picked.push(walkable[(seed + i) % walkable.length]);
      continue;
    }

    let chosenIdx = 0;
    if (referencePoints.length === 0) {
      chosenIdx = Math.abs(seed + i * 7) % available.length;
    } else {
      let bestMinDistSq = -1;
      for (let idx = 0; idx < available.length; idx += 1) {
        const cand = available[idx];
        let minDistSq = Number.POSITIVE_INFINITY;
        for (const ref of referencePoints) {
          const dc = cand.col - ref.col;
          const dr = cand.row - ref.row;
          const dSq = dc * dc + dr * dr;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq > bestMinDistSq) {
          bestMinDistSq = minDistSq;
          chosenIdx = idx;
        }
      }
    }

    const chosen = available.splice(chosenIdx, 1)[0];
    picked.push(chosen);
    referencePoints.push(chosen);
    occupiedKeys.add(`${chosen.col},${chosen.row}`);
  }

  return picked;
}
