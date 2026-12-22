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

export function getHabitatBackdropUrl(
  habitatId: string,
  tier?: 1 | 2 | 3 | null,
): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const suffix = tier === 1 || tier === 2 ? `_t${tier}` : '';
  return `${normalizedBase}habitats/${habitatId}${suffix}.webp?v=${HABITAT_BACKDROP_VERSION}`;
}
