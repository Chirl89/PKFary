import type { PokemonType } from '../types';

export type ArenaBackdropId =
  | 'roca'
  | 'agua'
  | 'electrico'
  | 'planta'
  | 'veneno'
  | 'psiquico'
  | 'fuego'
  | 'tierra'
  | 'bicho'
  | 'volador'
  | 'normal'
  | 'lucha'
  | 'hielo'
  | 'fantasma'
  | 'siniestro'
  | 'acero'
  | 'hada'
  | 'dragon'
  | 'ruta'
  | 'liga';

export type ArenaChallengeKind =
  | 'intro'
  | 'route'
  | 'gym'
  | 'elite'
  | 'rematch'
  | 'practice';

export const ARENA_BACKDROP_WIDTH = 560;
export const ARENA_BACKDROP_HEIGHT = 420;

export const ALL_ARENA_BACKDROP_IDS: readonly ArenaBackdropId[] = [
  'roca',
  'agua',
  'electrico',
  'planta',
  'veneno',
  'psiquico',
  'fuego',
  'tierra',
  'bicho',
  'volador',
  'normal',
  'lucha',
  'hielo',
  'fantasma',
  'siniestro',
  'acero',
  'hada',
  'dragon',
  'ruta',
  'liga',
] as const;

/**
 * Arenas pixel-art SoulSilver actualmente integradas en `public/arenas/<id>.webp`.
 * `#20 liga` queda temporalmente en fallback procedural hasta generarse en la siguiente tanda.
 */
export const AVAILABLE_ARENA_BACKDROPS: ReadonlySet<ArenaBackdropId> = new Set<ArenaBackdropId>([
  'roca',
  'agua',
  'electrico',
  'planta',
  'veneno',
  'psiquico',
  'fuego',
  'tierra',
  'bicho',
  'volador',
  'normal',
  'lucha',
  'hielo',
  'fantasma',
  'siniestro',
  'acero',
  'hada',
  'dragon',
  'ruta',
]);

const TYPE_TO_ARENA_ID: Readonly<Record<PokemonType, ArenaBackdropId>> = {
  Roca: 'roca',
  Agua: 'agua',
  Eléctrico: 'electrico',
  Planta: 'planta',
  Veneno: 'veneno',
  Psíquico: 'psiquico',
  Fuego: 'fuego',
  Tierra: 'tierra',
  Bicho: 'bicho',
  Volador: 'volador',
  Normal: 'normal',
  Lucha: 'lucha',
  Hielo: 'hielo',
  Fantasma: 'fantasma',
  Siniestro: 'siniestro',
  Acero: 'acero',
  Hada: 'hada',
  Dragón: 'dragon',
};

/**
 * Hook extensible por `gymId` para sobrescribir estadios específicos en el futuro
 * sin tocar `BattleArenaScene`.
 */
const GYM_ARENA_OVERRIDES: Readonly<Record<string, ArenaBackdropId>> = {};

export interface ResolveArenaBackdropInput {
  arenaTheme: PokemonType | 'Variado';
  challengeKind?: ArenaChallengeKind;
  gymId?: string | null;
}

/**
 * Resuelve el identificador temático ideal (`gymId ?? challengeKind / arenaTheme`).
 */
export function resolveArenaBackdropId({
  arenaTheme,
  challengeKind,
  gymId,
}: ResolveArenaBackdropInput): ArenaBackdropId {
  if (gymId && gymId in GYM_ARENA_OVERRIDES) {
    return GYM_ARENA_OVERRIDES[gymId];
  }
  if (challengeKind === 'intro' || challengeKind === 'route') {
    return 'ruta';
  }
  if (challengeKind === 'elite' || challengeKind === 'rematch') {
    return 'liga';
  }
  if (arenaTheme === 'Variado') {
    return 'ruta';
  }
  return TYPE_TO_ARENA_ID[arenaTheme] ?? 'normal';
}

/**
 * Devuelve el `<id>` de arena solo si su `.webp` está empaquetado en `public/arenas/`;
 * en caso contrario devuelve `null` para usar el estadio procedural HGSS como fallback.
 */
export function resolveAvailableArenaBackdropId(
  input: ResolveArenaBackdropInput,
): ArenaBackdropId | null {
  const target = resolveArenaBackdropId(input);
  return AVAILABLE_ARENA_BACKDROPS.has(target) ? target : null;
}
