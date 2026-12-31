export function getSpriteUrl(slug: string, isShiny = false): string {
  const folder = isShiny ? 'gen5-shiny' : 'gen5';
  return `https://play.pokemonshowdown.com/sprites/${folder}/${slug}.png`;
}

export function getFallbackSpriteUrl(slug: string): string {
  return `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`;
}

/**
 * URL local/PWA de la hoja de sprites acompañante estilo SoulSilver/ChirlGold
 * (8 frames horizontales: arriba×2, abajo×2, izquierda×2, derecha×2).
 * Respeta `import.meta.env.BASE_URL` para despliegue en GitHub Pages (`/PKFary/`).
 */
export function getFollowerSpriteUrl(speciesId: number, isShiny = false): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return isShiny
    ? `${normalizedBase}followers/shiny/${speciesId}.png`
    : `${normalizedBase}followers/${speciesId}.png`;
}

export const HABITAT_BACKDROP_VERSION = 3;
export const BREEDING_BACKDROP_VERSION = 2;
export const ARENA_BACKDROP_VERSION = 1;

export function getHabitatBackdropUrl(
  habitatId: string,
  variantSuffix?: string | null,
): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const suffix = variantSuffix ? `_${variantSuffix}` : '';
  return `${normalizedBase}habitats/${habitatId}${suffix}.webp?v=${HABITAT_BACKDROP_VERSION}`;
}

export function getBreedingBackdropUrl(habitatId: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}breeding/${habitatId}.webp?v=${BREEDING_BACKDROP_VERSION}`;
}

export function getArenaBackdropUrl(arenaId: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}arenas/${arenaId}.webp?v=${ARENA_BACKDROP_VERSION}`;
}

/**
 * URL local/PWA de la hoja de sprites frontales de combate de ChirlGold
 * (160×80 PNG = 2 frames de 80×80 en tira horizontal).
 */
export function getBattleSpriteUrl(speciesId: number, isShiny = false): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return isShiny
    ? `${normalizedBase}battle/shiny/${speciesId}.png`
    : `${normalizedBase}battle/${speciesId}.png`;
}

/**
 * URL local/PWA del icono pixel-art 24×24 de la Safari Ball extraído de ChirlGold.
 */
export function getSafariBallSpriteUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}battle/safari_ball.png`;
}
