import { LruCache } from './lruCache';
import {
  getArenaBackdropUrl,
  getBreedingBackdropUrl,
  getFollowerSpriteUrl,
  getHabitatBackdropUrl,
  getSpriteUrl,
} from './sprites';

const MAX_CACHED_BACKDROPS = 6;
const MAX_CACHED_SPRITES = 140;

export interface CachedBackdropEntry {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
}

export interface CachedSpriteEntry {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
  isFollowerSheet: boolean;
}

const backdropImageCache = new LruCache<string, CachedBackdropEntry>(
  MAX_CACHED_BACKDROPS,
  (_key, evicted) => {
    evicted.img.onload = null;
    evicted.img.onerror = null;
    evicted.img.src = '';
  },
);

const spriteImageCache = new LruCache<string, CachedSpriteEntry>(
  MAX_CACHED_SPRITES,
  (_key, evicted) => {
    evicted.img.onload = null;
    evicted.img.onerror = null;
    evicted.img.src = '';
  },
);

/**
 * Carga y cachea con política LRU (máx. 6 mapas en memoria para iOS Safari)
 * los mapas SoulSilver ilustrados (`public/habitats/<type>[_<variant>].webp`).
 */
export function getOrLoadHabitatBackdrop(
  habitatId: string,
  variantSuffix?: string | null,
): CachedBackdropEntry {
  const cacheKey = variantSuffix ? `${habitatId}:${variantSuffix}` : habitatId;
  const existing = backdropImageCache.get(cacheKey);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedBackdropEntry = { img, status: 'loading' };
  backdropImageCache.set(cacheKey, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = getHabitatBackdropUrl(habitatId, variantSuffix);
  return entry;
}

/**
 * Carga y cachea con política LRU los fondos dedicados de Zona de Cría
 * (`public/breeding/<type>.webp`, 480×160 SoulSilver).
 */
export function getOrLoadBreedingBackdrop(habitatId: string): CachedBackdropEntry {
  const cacheKey = `breeding:${habitatId}`;
  const existing = backdropImageCache.get(cacheKey);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedBackdropEntry = { img, status: 'loading' };
  backdropImageCache.set(cacheKey, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = getBreedingBackdropUrl(habitatId);
  return entry;
}

/**
 * Carga y cachea con política LRU los fondos temáticos de arena de combate
 * (`public/arenas/<id>.webp`, 560×420 SoulSilver).
 */
export function getOrLoadArenaBackdrop(arenaId: string): CachedBackdropEntry {
  const cacheKey = `arena:${arenaId}`;
  const existing = backdropImageCache.get(cacheKey);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedBackdropEntry = { img, status: 'loading' };
  backdropImageCache.set(cacheKey, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = getArenaBackdropUrl(arenaId);
  return entry;
}

/**
 * Carga y cachea con política LRU (máx. 140 hojas en memoria)
 * los sprites acompañantes ChirlGold con fallback al sprite Gen 5.
 */
export function getOrLoadFollowerSprite(
  speciesId: number,
  slug: string,
  isShiny: boolean,
): CachedSpriteEntry {
  const key = `${speciesId}:${isShiny ? 's' : 'n'}`;
  const existing = spriteImageCache.get(key);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedSpriteEntry = {
    img,
    status: 'loading',
    isFollowerSheet: true,
  };
  spriteImageCache.set(key, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    if (entry.isFollowerSheet) {
      entry.isFollowerSheet = false;
      img.src = getSpriteUrl(slug, isShiny);
    } else {
      entry.status = 'error';
    }
  };
  img.src = getFollowerSpriteUrl(speciesId, isShiny);
  return entry;
}
