import type { PokemonType } from '../types';
import { REGIONS, type RegionId } from './regions';

export interface ExpeditionRarityWeights {
  common: number;
  uncommon: number;
  rare: number;
  special: number;
}

export type BiomeId = 'pradera' | 'costa' | 'montana' | 'mistico';

export interface BiomeTemplate {
  id: BiomeId;
  label: string;
  icon: string;
  accentColor: string;
  types: readonly PokemonType[];
  costMultiplier: number;
  safariBalls: number;
  encountersPerRun: number;
  rarityWeights: ExpeditionRarityWeights;
}

/**
 * 4 sub-biomas por región que cubren entre sí los 18 tipos del juego,
 * garantizando 0 especies ni Legendarios huérfanos en ninguna región.
 */
export const BIOME_TEMPLATES: readonly BiomeTemplate[] = [
  {
    id: 'pradera',
    label: 'Pradera y Bosque',
    icon: '🌿',
    accentColor: '#22c55e',
    types: ['Bicho', 'Normal', 'Planta', 'Veneno', 'Volador'],
    costMultiplier: 1.0,
    safariBalls: 10,
    encountersPerRun: 6,
    rarityWeights: { common: 54, uncommon: 28, rare: 12, special: 6 },
  },
  {
    id: 'costa',
    label: 'Costa y Glaciar',
    icon: '🌊',
    accentColor: '#38bdf8',
    types: ['Agua', 'Hielo'],
    costMultiplier: 1.15,
    safariBalls: 10,
    encountersPerRun: 6,
    rarityWeights: { common: 48, uncommon: 30, rare: 14, special: 8 },
  },
  {
    id: 'montana',
    label: 'Montaña y Caverna',
    icon: '🌋',
    accentColor: '#f59e0b',
    types: ['Tierra', 'Roca', 'Fuego', 'Eléctrico', 'Lucha', 'Acero'],
    costMultiplier: 1.25,
    safariBalls: 10,
    encountersPerRun: 6,
    rarityWeights: { common: 46, uncommon: 30, rare: 16, special: 8 },
  },
  {
    id: 'mistico',
    label: 'Santuario Místico',
    icon: '🔮',
    accentColor: '#a855f7',
    types: ['Psíquico', 'Fantasma', 'Siniestro', 'Hada', 'Dragón'],
    costMultiplier: 1.4,
    safariBalls: 12,
    encountersPerRun: 6,
    rarityWeights: { common: 40, uncommon: 30, rare: 20, special: 10 },
  },
] as const;

export interface ExpeditionZone {
  id: string;
  regionId: RegionId;
  biomeId: BiomeId;
  name: string;
  biomeLabel: string;
  icon: string;
  accentColor: string;
  description: string;
  entryCost: number;
  safariBalls: number;
  encountersPerRun: number;
  levelRange: readonly [number, number];
  types: readonly PokemonType[];
  shinyRateMultiplier: number;
  rarityWeights: ExpeditionRarityWeights;
}

export const EXPEDITION_ZONES: readonly ExpeditionZone[] = REGIONS.flatMap((region) =>
  BIOME_TEMPLATES.map((biome): ExpeditionZone => {
    const id = `${region.id}-${biome.id}`;
    const isStarter = id === 'kanto-pradera';
    const entryCost = isStarter
      ? region.baseCost
      : Math.round((region.baseCost * biome.costMultiplier) / 10) * 10;

    return {
      id,
      regionId: region.id,
      biomeId: biome.id,
      name: `${region.name} · ${biome.label}`,
      biomeLabel: biome.label,
      icon: biome.icon,
      accentColor: biome.accentColor,
      description: isStarter
        ? `Ruta inicial de ${region.name} (${biome.types.join(', ')}). Cuesta ${entryCost} ₽ o 1 pase gratuito (recargas 1 cada 4 h, máx. 6).`
        : `Explora ${biome.label.toLowerCase()} de ${region.name} (${biome.types.join(', ')}).`,
      entryCost,
      safariBalls: isStarter ? 8 : biome.safariBalls,
      encountersPerRun: isStarter ? 5 : biome.encountersPerRun,
      levelRange: region.levelRange,
      types: biome.types,
      shinyRateMultiplier: 1 + region.order * 0.05,
      rarityWeights: biome.rarityWeights,
    };
  }),
);

export const EXPEDITION_ZONE_MAP: Readonly<Record<string, ExpeditionZone>> =
  Object.fromEntries(EXPEDITION_ZONES.map((zone) => [zone.id, zone]));

export function getExpeditionZoneById(zoneId: string): ExpeditionZone | undefined {
  return EXPEDITION_ZONE_MAP[zoneId];
}

export function getExpeditionZonesByRegion(regionId: RegionId): ExpeditionZone[] {
  return EXPEDITION_ZONES.filter((z) => z.regionId === regionId);
}
