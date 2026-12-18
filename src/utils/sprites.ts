export function getSpriteUrl(slug: string, isShiny = false): string {
  const folder = isShiny ? 'gen5-shiny' : 'gen5';
  return `https://play.pokemonshowdown.com/sprites/${folder}/${slug}.png`;
}

export function getFallbackSpriteUrl(slug: string): string {
  return `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`;
}
