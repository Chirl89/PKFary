import type { LeagueProgressState, Species } from '../types';
import { getSpeciesById, SPECIES_LIST } from './speciesCatalog';

export type RegionId =
  | 'kanto'
  | 'johto'
  | 'hoenn'
  | 'sinnoh'
  | 'teselia'
  | 'kalos'
  | 'alola'
  | 'galar'
  | 'paldea';

export interface RegionConfig {
  id: RegionId;
  name: string;
  generationLabel: string;
  accentColor: string;
  order: number;
  minId: number;
  maxId: number;
  regionalSuffixes?: readonly string[];
  unlockRequiresRegionId: RegionId | null;
  baseCost: number;
  levelRange: readonly [number, number];
}

/**
 * Rangos exactos del catálogo ChirlGold (`src/data/species.json`, 1.052 especies):
 * tras #493 (Arceus) existe el salto interno NDS (#494–#543), por lo que Teselia
 * comienza en #544 (Victini) y Paldea cierra en #1075 (Pecharunt).
 */
export const REGIONS: readonly RegionConfig[] = [
  {
    id: 'kanto',
    name: 'Kanto',
    generationLabel: 'Gen I',
    accentColor: '#22c55e',
    order: 0,
    minId: 1,
    maxId: 151,
    unlockRequiresRegionId: null,
    baseCost: 800,
    levelRange: [3, 10],
  },
  {
    id: 'johto',
    name: 'Johto',
    generationLabel: 'Gen II',
    accentColor: '#f59e0b',
    order: 1,
    minId: 152,
    maxId: 251,
    unlockRequiresRegionId: 'kanto',
    baseCost: 1400,
    levelRange: [6, 14],
  },
  {
    id: 'hoenn',
    name: 'Hoenn',
    generationLabel: 'Gen III',
    accentColor: '#0ea5e9',
    order: 2,
    minId: 252,
    maxId: 386,
    unlockRequiresRegionId: 'johto',
    baseCost: 2200,
    levelRange: [9, 17],
  },
  {
    id: 'sinnoh',
    name: 'Sinnoh',
    generationLabel: 'Gen IV',
    accentColor: '#6366f1',
    order: 3,
    minId: 387,
    maxId: 493,
    unlockRequiresRegionId: 'hoenn',
    baseCost: 3200,
    levelRange: [12, 20],
  },
  {
    id: 'teselia',
    name: 'Teselia',
    generationLabel: 'Gen V',
    accentColor: '#eab308',
    order: 4,
    minId: 544,
    maxId: 699,
    unlockRequiresRegionId: 'sinnoh',
    baseCost: 4500,
    levelRange: [14, 23],
  },
  {
    id: 'kalos',
    name: 'Kalos',
    generationLabel: 'Gen VI',
    accentColor: '#ec4899',
    order: 5,
    minId: 700,
    maxId: 771,
    unlockRequiresRegionId: 'teselia',
    baseCost: 6000,
    levelRange: [16, 26],
  },
  {
    id: 'alola',
    name: 'Alola',
    generationLabel: 'Gen VII',
    accentColor: '#f97316',
    order: 6,
    minId: 772,
    maxId: 859,
    regionalSuffixes: ['_alola'],
    unlockRequiresRegionId: 'kalos',
    baseCost: 7800,
    levelRange: [18, 28],
  },
  {
    id: 'galar',
    name: 'Galar y Hisui',
    generationLabel: 'Gen VIII',
    accentColor: '#8b5cf6',
    order: 7,
    minId: 860,
    maxId: 955,
    regionalSuffixes: ['_galar', '_hisui'],
    unlockRequiresRegionId: 'alola',
    baseCost: 9800,
    levelRange: [20, 31],
  },
  {
    id: 'paldea',
    name: 'Paldea',
    generationLabel: 'Gen IX',
    accentColor: '#14b8a6',
    order: 8,
    minId: 956,
    maxId: 1075,
    regionalSuffixes: ['_paldea'],
    unlockRequiresRegionId: 'galar',
    baseCost: 12000,
    levelRange: [22, 35],
  },
] as const;

export const REGION_MAP: Readonly<Record<RegionId, RegionConfig>> = Object.fromEntries(
  REGIONS.map((r) => [r.id, r]),
) as Record<RegionId, RegionConfig>;

export function getRegionById(regionId: RegionId): RegionConfig {
  return REGION_MAP[regionId];
}

export function getSpeciesRegionId(species: Species): RegionId {
  if (species.isRegionalForm) {
    for (const region of REGIONS) {
      if (region.regionalSuffixes?.some((suffix) => species.rawId.endsWith(suffix))) {
        return region.id;
      }
    }
    return 'galar';
  }
  for (const region of REGIONS) {
    if (species.id >= region.minId && species.id <= region.maxId) {
      return region.id;
    }
  }
  return 'paldea';
}

export function getRegionOrder(regionId: RegionId): number {
  return REGION_MAP[regionId].order;
}

const REGION_SPECIES_MAP: ReadonlyMap<RegionId, readonly Species[]> = (() => {
  const buckets = new Map<RegionId, Species[]>();
  for (const r of REGIONS) {
    buckets.set(r.id, []);
  }
  for (const species of SPECIES_LIST) {
    const rId = getSpeciesRegionId(species);
    buckets.get(rId)?.push(species);
  }
  return buckets;
})();

export function getRegionSpecies(regionId: RegionId): readonly Species[] {
  return REGION_SPECIES_MAP.get(regionId) ?? [];
}

export interface RegionDexProgress {
  regionId: RegionId;
  discovered: number;
  total: number;
  completed: boolean;
  percent: number;
  missingSpeciesIds: number[];
  nonLegendaryDiscovered: number;
  nonLegendaryTotal: number;
  legendariesUnlocked: boolean;
}

export function getRegionDexProgress(
  regionId: RegionId,
  discoveredSpeciesIds: readonly number[],
): RegionDexProgress {
  const discoveredSet = new Set(discoveredSpeciesIds);
  const regionSpecies = getRegionSpecies(regionId);
  const missingSpeciesIds: number[] = [];
  let discovered = 0;
  let nonLegendaryTotal = 0;
  let nonLegendaryDiscovered = 0;

  for (const sp of regionSpecies) {
    const isDiscovered = discoveredSet.has(sp.id);
    if (!sp.isLegendary) {
      nonLegendaryTotal += 1;
      if (isDiscovered) {
        nonLegendaryDiscovered += 1;
      }
    }
    if (isDiscovered) {
      discovered += 1;
    } else {
      missingSpeciesIds.push(sp.id);
    }
  }

  const total = regionSpecies.length;
  const completed = total > 0 && discovered >= total;
  const percent = total > 0 ? Math.round((discovered / total) * 100) : 100;
  const legendariesUnlocked =
    nonLegendaryTotal > 0 && nonLegendaryDiscovered >= nonLegendaryTotal;

  return {
    regionId,
    discovered,
    total,
    completed,
    percent,
    missingSpeciesIds,
    nonLegendaryDiscovered,
    nonLegendaryTotal,
    legendariesUnlocked,
  };
}

export function areRegionLegendariesUnlocked(
  regionId: RegionId,
  discoveredSpeciesIds: readonly number[],
): boolean {
  return getRegionDexProgress(regionId, discoveredSpeciesIds).legendariesUnlocked;
}

export function isRegionUnlocked(
  regionId: RegionId,
  discoveredSpeciesIds: readonly number[],
  leagueProgress?: LeagueProgressState,
): boolean {
  const region = REGION_MAP[regionId];
  if (!region.unlockRequiresRegionId) {
    return true;
  }
  const prevId = region.unlockRequiresRegionId;
  if (leagueProgress !== undefined) {
    if (leagueProgress.legacyUnlockedRegions?.includes(regionId)) {
      return true;
    }
    return (
      isRegionUnlocked(prevId, discoveredSpeciesIds, leagueProgress) &&
      Boolean(leagueProgress.byRegion?.[prevId]?.championCleared)
    );
  }
  // Fallback legacy cuando no se pasa `leagueProgress` (tests previos al Paso 82)
  return (
    isRegionUnlocked(prevId, discoveredSpeciesIds) &&
    getRegionDexProgress(prevId, discoveredSpeciesIds).completed
  );
}

/** Devuelve el orden numérico (0..8) de la mayor región desbloqueada por el jugador (mínimo 0 = Kanto). */
export function getMaxUnlockedRegionOrder(
  discoveredSpeciesIds: readonly number[],
  leagueProgress?: LeagueProgressState,
): number {
  let maxOrder = 0;
  for (const region of REGIONS) {
    if (isRegionUnlocked(region.id, discoveredSpeciesIds, leagueProgress)) {
      if (region.order > maxOrder) {
        maxOrder = region.order;
      }
    } else {
      break;
    }
  }
  return maxOrder;
}

/** Comprueba si la especie pertenece a una región ya desbloqueada por el jugador. */
export function isSpeciesRegionUnlocked(
  speciesId: number,
  discoveredSpeciesIds: readonly number[],
  leagueProgress?: LeagueProgressState,
): boolean {
  const species = getSpeciesById(speciesId);
  if (!species) return false;
  return (
    getRegionOrder(getSpeciesRegionId(species)) <=
    getMaxUnlockedRegionOrder(discoveredSpeciesIds, leagueProgress)
  );
}

/**
 * Determina si `speciesId` es etapa final efectiva dado el progreso regional del jugador:
 * - Si no se pasan `discoveredSpeciesIds`, devuelve `species.isFinalStage`.
 * - Si se pasan, devuelve `true` cuando no tiene ninguna evolución cuya región esté desbloqueada
 *   (ej. `Golbat`, `Onix` o `Scyther` en Kanto antes de desbloquear Johto).
 */
export function isEffectiveFinalStage(
  speciesId: number,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): boolean {
  const species = getSpeciesById(speciesId);
  if (!species) return true;
  if (species.isFinalStage || species.evolvesTo.length === 0) return true;
  if (!discoveredSpeciesIds && !leagueProgress) return false;
  const maxOrder = getMaxUnlockedRegionOrder(discoveredSpeciesIds ?? [], leagueProgress);
  return !species.evolvesTo.some((evo) => {
    const target = getSpeciesById(evo.id);
    if (!target) return false;
    return getRegionOrder(getSpeciesRegionId(target)) <= maxOrder;
  });
}
