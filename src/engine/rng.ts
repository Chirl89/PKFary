export interface Rng {
  /** Devuelve un número pseudoaleatorio en el intervalo [0, 1). */
  next(): number;
}

/**
 * Generador determinista Mulberry32 para pruebas 100 % reproducibles.
 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export const defaultRng: Rng = {
  next: () => Math.random(),
};

export function randomInt(rng: Rng, minInclusive: number, maxInclusive: number): number {
  const min = Math.ceil(minInclusive);
  const max = Math.floor(maxInclusive);
  if (max <= min) return min;
  return min + Math.floor(rng.next() * (max - min + 1));
}

export function pickRandom<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('No se puede elegir un elemento de una lista vacía.');
  }
  const index = Math.min(items.length - 1, Math.floor(rng.next() * items.length));
  return items[index];
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export function generateUid(rng: Rng, prefix: string): string {
  const partA = Math.floor(rng.next() * 0xffffffff)
    .toString(36)
    .padStart(7, '0');
  const partB = Math.floor(rng.next() * 0xffffffff)
    .toString(36)
    .padStart(7, '0');
  return `${prefix}_${partA}${partB}`;
}
