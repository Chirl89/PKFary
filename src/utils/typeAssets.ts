import type { PokemonType } from '../types';

const TYPE_ASSET_SLUGS: Readonly<Record<PokemonType, string>> = {
  Normal: 'normal',
  Fuego: 'fuego',
  Agua: 'agua',
  Planta: 'planta',
  Eléctrico: 'electrico',
  Hielo: 'hielo',
  Lucha: 'lucha',
  Veneno: 'veneno',
  Tierra: 'tierra',
  Volador: 'volador',
  Psíquico: 'psiquico',
  Bicho: 'bicho',
  Roca: 'roca',
  Fantasma: 'fantasma',
  Dragón: 'dragon',
  Siniestro: 'siniestro',
  Acero: 'acero',
  Hada: 'hada',
};

export function getTypeBadgeUrl(type: PokemonType): string {
  return `${import.meta.env.BASE_URL}types/${TYPE_ASSET_SLUGS[type]}.png`;
}

export function getTypeIconUrl(type: PokemonType): string {
  return `${import.meta.env.BASE_URL}types/icons/${TYPE_ASSET_SLUGS[type]}.svg`;
}
