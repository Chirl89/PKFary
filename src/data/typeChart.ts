import { POKEMON_TYPES, type PokemonType } from '../types';

/**
 * Tabla oficial de efectividad de tipos Pokémon Gen 6–9 (18×18).
 * Solo se declaran los multiplicadores distintos de 1×; cualquier par omitido es 1× (neutro).
 */
const TYPE_CHART_SPARSE: Readonly<Record<PokemonType, Partial<Record<PokemonType, number>>>> = {
  Normal: {
    Roca: 0.5,
    Fantasma: 0,
    Acero: 0.5,
  },
  Fuego: {
    Fuego: 0.5,
    Agua: 0.5,
    Planta: 2,
    Hielo: 2,
    Bicho: 2,
    Roca: 0.5,
    Dragón: 0.5,
    Acero: 2,
  },
  Agua: {
    Fuego: 2,
    Agua: 0.5,
    Planta: 0.5,
    Tierra: 2,
    Roca: 2,
    Dragón: 0.5,
  },
  Planta: {
    Fuego: 0.5,
    Agua: 2,
    Planta: 0.5,
    Veneno: 0.5,
    Tierra: 2,
    Volador: 0.5,
    Bicho: 0.5,
    Roca: 2,
    Dragón: 0.5,
    Acero: 0.5,
  },
  Eléctrico: {
    Agua: 2,
    Planta: 0.5,
    Eléctrico: 0.5,
    Tierra: 0,
    Volador: 2,
    Dragón: 0.5,
  },
  Hielo: {
    Fuego: 0.5,
    Agua: 0.5,
    Planta: 2,
    Hielo: 0.5,
    Tierra: 2,
    Volador: 2,
    Dragón: 2,
    Acero: 0.5,
  },
  Lucha: {
    Normal: 2,
    Hielo: 2,
    Veneno: 0.5,
    Volador: 0.5,
    Psíquico: 0.5,
    Bicho: 0.5,
    Roca: 2,
    Fantasma: 0,
    Siniestro: 2,
    Acero: 2,
    Hada: 0.5,
  },
  Veneno: {
    Planta: 2,
    Veneno: 0.5,
    Tierra: 0.5,
    Roca: 0.5,
    Fantasma: 0.5,
    Acero: 0,
    Hada: 2,
  },
  Tierra: {
    Fuego: 2,
    Planta: 0.5,
    Eléctrico: 2,
    Veneno: 2,
    Volador: 0,
    Bicho: 0.5,
    Roca: 2,
    Acero: 2,
  },
  Volador: {
    Planta: 2,
    Eléctrico: 0.5,
    Lucha: 2,
    Bicho: 2,
    Roca: 0.5,
    Acero: 0.5,
  },
  Psíquico: {
    Lucha: 2,
    Veneno: 2,
    Psíquico: 0.5,
    Siniestro: 0,
    Acero: 0.5,
  },
  Bicho: {
    Fuego: 0.5,
    Planta: 2,
    Lucha: 0.5,
    Veneno: 0.5,
    Volador: 0.5,
    Psíquico: 2,
    Fantasma: 0.5,
    Siniestro: 2,
    Acero: 0.5,
    Hada: 0.5,
  },
  Roca: {
    Fuego: 2,
    Hielo: 2,
    Lucha: 0.5,
    Tierra: 0.5,
    Volador: 2,
    Bicho: 2,
    Acero: 0.5,
  },
  Fantasma: {
    Normal: 0,
    Psíquico: 2,
    Fantasma: 2,
    Siniestro: 0.5,
  },
  Dragón: {
    Dragón: 2,
    Acero: 0.5,
    Hada: 0,
  },
  Siniestro: {
    Lucha: 0.5,
    Psíquico: 2,
    Fantasma: 2,
    Siniestro: 0.5,
    Hada: 0.5,
  },
  Acero: {
    Fuego: 0.5,
    Agua: 0.5,
    Eléctrico: 0.5,
    Hielo: 2,
    Roca: 2,
    Acero: 0.5,
    Hada: 2,
  },
  Hada: {
    Fuego: 0.5,
    Lucha: 2,
    Veneno: 0.5,
    Dragón: 2,
    Siniestro: 2,
    Acero: 0.5,
  },
};

/**
 * Matriz densa completa 18×18 para consulta O(1) directa.
 */
export const TYPE_CHART: Readonly<Record<PokemonType, Readonly<Record<PokemonType, number>>>> =
  Object.fromEntries(
    POKEMON_TYPES.map((atkType) => [
      atkType,
      Object.fromEntries(
        POKEMON_TYPES.map((defType) => [defType, TYPE_CHART_SPARSE[atkType][defType] ?? 1]),
      ),
    ]),
  ) as Record<PokemonType, Record<PokemonType, number>>;

/**
 * Calcula el multiplicador de efectividad de un movimiento contra 1 o 2 tipos defensores.
 * Posibles valores: `0`, `0.25`, `0.5`, `1`, `2`, `4`.
 */
export function getTypeEffectiveness(
  moveType: PokemonType,
  defenderTypes: readonly PokemonType[],
): number {
  let multiplier = 1;
  const row = TYPE_CHART[moveType];
  for (const defType of defenderTypes) {
    multiplier *= row[defType] ?? 1;
  }
  return multiplier;
}
