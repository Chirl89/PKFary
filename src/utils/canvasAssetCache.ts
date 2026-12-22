import { LruCache } from './lruCache';
import { getFollowerSpriteUrl, getHabitatBackdropUrl, getSpriteUrl } from './sprites';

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
 * los mapas SoulSilver ilustrados (`public/habitats/<type>.webp`).
 */
export function getOrLoadHabitatBackdrop(
  habitatId: string,
  tier?: 1 | 2 | 3 | null,
): CachedBackdropEntry {
  const cacheKey = tier === 1 || tier === 2 ? `${habitatId}:t${tier}` : habitatId;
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
  img.src = getHabitatBackdropUrl(habitatId, tier);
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
