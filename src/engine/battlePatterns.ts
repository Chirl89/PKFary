import type { MoveDefinition, PokemonType } from '../types';

export type BattleAttackPattern =
  | 'standard'
  | 'fan_barrage'
  | 'ground_hazard'
  | 'homing_orb'
  | 'boomerang'
  | 'blink_strike'
  | 'cone_breath';

export type BlinkSubStyle = 'dig' | 'dive' | 'fly' | 'phantom' | 'quick';

export interface ResolvedAttackPattern {
  pattern: BattleAttackPattern;
  /** Número de proyectiles en abanico (`3..5`) para `fan_barrage`. */
  fanCount?: number;
  /** Semiángulo total de apertura en radianes para `fan_barrage` o `cone_breath`. */
  spreadRad?: number;
  /** Escala de daño por impacto individual (p. ej. `0.46` por proyectil en abanico de 3). */
  damageScale: number;
  /** Velocidad de giro (rad/s) para proyectiles `homing_orb`. */
  homingTurnRate?: number;
  /** Tiempo de ida antes de volver para `boomerang`. */
  boomerangReturnTime?: number;
  /** Duración de invulnerabilidad / desplazamiento en `blink_strike`. */
  blinkDuration?: number;
  /** Estilo visual para `blink_strike`. */
  blinkStyle?: BlinkSubStyle;
  /** Radio de zona persistente para `ground_hazard`. */
  hazardRadius?: number;
  /** Duración total en segundos para `ground_hazard`. */
  hazardDuration?: number;
  /** Intervalo entre ticks de daño en `ground_hazard`. */
  hazardTickInterval?: number;
  /** Factor de ralentización dentro del hazard (`0.6..1`). */
  hazardSlowFactor?: number;
  /** Alcance máximo del cono en `cone_breath`. */
  coneRange?: number;
  /** Duración total del aliento en `cone_breath`. */
  coneDuration?: number;
  /** Número de pulsos de daño durante `cone_breath`. */
  coneTicks?: number;
}

const FAN_BARRAGE_SLUGS = new Set<string>([
  'bullet-seed',
  'pin-missile',
  'rock-blast',
  'icicle-spear',
  'spike-cannon',
  'barrage',
  'water-shuriken',
  'scale-shot',
  'twineedle',
  'signal-beam',
  'double-beam',
  'swift',
  'magical-leaf',
  'dazzling-gleam',
  'rock-slide',
  'air-cutter',
  'razor-leaf',
  'petal-blizzard',
  'discharge',
  'muddy-water',
  'acid',
  'bubble',
  'twister',
  'powder-snow',
  'icy-wind',
]);

const GROUND_HAZARD_SLUGS = new Set<string>([
  'fire-spin',
  'whirlpool',
  'sand-tomb',
  'infestation',
  'magma-storm',
  'clamp',
  'snap-trap',
  'thunder-cage',
  'stealth-rock',
  'spikes',
  'toxic-spikes',
  'sticky-web',
  'earth-power',
  'lava-plume',
  'eruption',
  'fissure',
  'magnitude',
  'bulldoze',
  'mud-shot',
  'sludge-wave',
  'grassy-terrain',
  'electric-terrain',
  'misty-terrain',
  'psychic-terrain',
  'leech-seed',
]);

const HOMING_ORB_SLUGS = new Set<string>([
  'aura-sphere',
  'shock-wave',
  'aerial-ace',
  'feint-attack',
  'shadow-ball',
  'energy-ball',
  'dark-pulse',
  'dragon-pulse',
  'water-pulse',
  'moonblast',
  'disarming-voice',
  'psybeam',
  'psychic',
  'psyshock',
  'electro-ball',
  'gyro-ball',
  'weather-ball',
  'focus-blast',
  'sludge-bomb',
  'seed-bomb',
  'mist-ball',
  'luster-purge',
]);

const BOOMERANG_SLUGS = new Set<string>([
  'bonemerang',
  'bone-club',
  'bone-rush',
  'boomerang',
  'air-slash',
  'razor-wind',
  'leaf-blade',
  'x-scissor',
  'dual-chop',
  'double-hit',
  'dragon-darts',
  'gear-grind',
  'twin-beam',
]);

const BLINK_DIG_SLUGS = new Set<string>(['dig']);
const BLINK_DIVE_SLUGS = new Set<string>(['dive']);
const BLINK_FLY_SLUGS = new Set<string>(['fly', 'bounce', 'sky-drop', 'brave-bird', 'acrobatics']);
const BLINK_PHANTOM_SLUGS = new Set<string>([
  'phantom-force',
  'shadow-force',
  'shadow-sneak',
  'astonish',
  'teleport',
  'hyperspace-hole',
  'hyperspace-fury',
  'sucker-punch',
  'first-impression',
]);
const BLINK_QUICK_SLUGS = new Set<string>([
  'quick-attack',
  'extreme-speed',
  'aqua-jet',
  'mach-punch',
  'bullet-punch',
  'ice-shard',
  'vacuum-wave',
  'accelerock',
  'jet-punch',
  'feint',
  'fake-out',
  'agility',
]);

const CONE_BREATH_SLUGS = new Set<string>([
  'flamethrower',
  'fire-blast',
  'heat-wave',
  'ember',
  'incinerate',
  'flame-burst',
  'dragon-breath',
  'ice-beam',
  'blizzard',
  'aurora-beam',
  'freeze-dry',
  'bubble-beam',
  'scald',
  'surf',
  'brine',
  'venoshock',
  'poison-gas',
  'smog',
  'clear-smog',
  'gust',
  'hurricane',
  'ominous-wind',
  'silver-wind',
  'fairy-wind',
  'hyper-voice',
  'uproar',
  'snarl',
  'bug-buzz',
  'mystical-fire',
]);

/**
 * Resuelve el patrón 2D enriquecido para un movimiento sin necesidad de modificar `moves.json`.
 * Mantiene `damageScale` calibrado para que los ataques multi-golpe o persistentes no rompan el balance.
 */
export function resolveBattleAttackPattern(move: MoveDefinition): ResolvedAttackPattern {
  const slug = move.slug;

  // 1) Zonas persistentes / hazards (incluye hazards de estado como Trampa Rocas / Púas)
  if (GROUND_HAZARD_SLUGS.has(slug)) {
    const isTrapStatus = move.category === 'status';
    return {
      pattern: 'ground_hazard',
      damageScale: isTrapStatus ? 0.42 : 0.34,
      hazardRadius: isTrapStatus ? 54 : 48,
      hazardDuration: isTrapStatus ? 6.2 : 4.8,
      hazardTickInterval: 0.72,
      hazardSlowFactor:
        slug === 'sticky-web' || slug === 'sand-tomb' || slug === 'whirlpool' || slug === 'mud-shot'
          ? 0.65
          : 0.86,
    };
  }

  // Si es movimiento de estado que no es hazard, sigue el flujo estándar de status
  if (move.category === 'status') {
    return { pattern: 'standard', damageScale: 1 };
  }

  // 2) Saltos / inmersiones / blink
  if (BLINK_DIG_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      blinkStyle: 'dig',
      blinkDuration: 0.78,
      damageScale: 1,
    };
  }
  if (BLINK_DIVE_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      blinkStyle: 'dive',
      blinkDuration: 0.78,
      damageScale: 1,
    };
  }
  if (BLINK_FLY_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      blinkStyle: 'fly',
      blinkDuration: 0.75,
      damageScale: 1,
    };
  }
  if (BLINK_PHANTOM_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      blinkStyle: 'phantom',
      blinkDuration: 0.68,
      damageScale: 1,
    };
  }
  if (BLINK_QUICK_SLUGS.has(slug) || (move.priority > 0 && move.archetype2D === 'melee_dash')) {
    return {
      pattern: 'blink_strike',
      blinkStyle: 'quick',
      blinkDuration: 0.32,
      damageScale: 1,
    };
  }

  // 3) Conos / alientos continuos
  if (CONE_BREATH_SLUGS.has(slug)) {
    return {
      pattern: 'cone_breath',
      coneRange: 185,
      spreadRad: 0.44,
      coneDuration: 0.78,
      coneTicks: 3,
      damageScale: 0.4,
    };
  }

  // 4) Boomerang (ida y vuelta)
  if (BOOMERANG_SLUGS.has(slug)) {
    return {
      pattern: 'boomerang',
      boomerangReturnTime: 0.85,
      damageScale: 0.62,
    };
  }

  // 5) Ráfagas / abanicos multi-proyectil (slug curado o `move.hits` en proyectiles)
  if (
    FAN_BARRAGE_SLUGS.has(slug) ||
    (move.hits && move.hits[1] >= 2 && move.archetype2D === 'projectile')
  ) {
    const count =
      move.hits && move.hits[1] >= 4 ? 5 : move.hits && move.hits[1] === 2 ? 3 : 3;
    return {
      pattern: 'fan_barrage',
      fanCount: count,
      spreadRad: count >= 5 ? 0.52 : 0.38,
      damageScale: count >= 5 ? 0.34 : 0.48,
    };
  }

  // 6) Proyectiles teledirigidos suaves
  if (
    HOMING_ORB_SLUGS.has(slug) ||
    (move.accuracy === null && move.archetype2D === 'projectile')
  ) {
    return {
      pattern: 'homing_orb',
      homingTurnRate: 2.35,
      damageScale: 1,
    };
  }

  return { pattern: 'standard', damageScale: 1 };
}

/**
 * Crea un golpe básico rápido de relleno entre cooldowns para eliminar tiempos muertos.
 * Su potencia es intencionalmente baja (`20`) para nunca eclipsar movimientos reales.
 */
export function buildBasicStrikeMove(primaryType: PokemonType, isRanged: boolean): MoveDefinition {
  return {
    id: -1,
    slug: isRanged ? 'basic-spark' : 'basic-strike',
    name: isRanged ? 'Pulso rápido' : 'Golpe rápido',
    type: primaryType,
    category: isRanged ? 'special' : 'physical',
    power: 20,
    accuracy: 100,
    pp: 99,
    priority: 0,
    archetype2D: isRanged ? 'projectile' : 'melee_dash',
  };
}
