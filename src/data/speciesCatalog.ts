import rawSpecies from './species.json';
import type { Species } from '../types';

export const SPECIES_LIST: readonly Species[] = rawSpecies as Species[];

export const SPECIES_BY_ID: ReadonlyMap<number, Species> = new Map(
  SPECIES_LIST.map((species) => [species.id, species]),
);

export function getSpeciesById(id: number): Species | undefined {
  return SPECIES_BY_ID.get(id);
}
