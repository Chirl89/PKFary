import type { MoveArchetype2D, MoveDefinition, PokemonType } from '../types';
import { getWeatherFromMoveSlug } from './battleWeather';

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
  /** Arquetipo 2D efectivo tras la auditoría de los 691 movimientos (fuente única de verdad). */
  effectiveArchetype2D: MoveArchetype2D;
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

/**
 * Overrides explícitos de `archetype2D` derivados de la auditoría de los 691 movimientos
 * de `src/data/moves.json`:
 * - Evita que ataques físicos a distancia (Lanzarrocas, Roca Afilada, Picotazo Veneno,
 *   Esquirla Helada, Antiaéreo, Puntada Sombría, etc.) ejecuten embestidas cuerpo a cuerpo.
 * - Corrige ataques especiales mal clasificados en `aoe_pulse` o `cone_breath` (Ascuas,
 *   Impactrueno, Onda Vacío, Aerochorro, Rayo Hielo, Psicorrayo, etc.).
 * - Corrige golpes de contacto clasificados por error en `aoe_pulse` o `projectile`
 *   (Ataque Ala, Picotazo, Pico Taladro, Giro Bola, Hoja Aguda, Tijera X, etc.).
 */
const FORCE_PROJECTILE_SLUGS = new Set<string>([
  // Especiales que deben dispararse como proyectil claro
  'ember',
  'flame-burst',
  'freeze-dry',
  'brine',
  'scald',
  'venoshock',
  'mystical-fire',
  'thunder-shock',
  'vacuum-wave',
  // Físicos a distancia (sin embestida cuerpo a cuerpo)
  'poison-sting',
  'sacred-fire',
  'ice-shard',
  'smack-down',
  'spirit-shackle',
  'grav-apple',
  'order-up',
  'avalanche',
  'rock-throw',
  'rock-tomb',
  'stone-edge',
  'rock-wrecker',
  'fling',
  'present',
  'gunk-shot',
  'icicle-crash',
  'beak-blast',
  'pyro-ball',
  'aura-wheel',
  'psycho-cut',
  'aqua-cutter',
]);

const FORCE_BEAM_SLUGS = new Set<string>([
  'ice-beam',
  'aurora-beam',
  'bubble-beam',
  'fire-blast',
  'psybeam',
  'signal-beam',
  'aeroblast',
  'roar-of-time',
  'core-enforcer',
]);

const FORCE_MELEE_SLUGS = new Set<string>([
  'wing-attack',
  'peck',
  'drill-peck',
  'high-jump-kick',
  'pluck',
  'storm-throw',
  'flying-press',
  'wave-crash',
  'gyro-ball',
  'leaf-blade',
  'x-scissor',
  'dual-chop',
  'double-hit',
  'gear-grind',
  'stone-axe',
  'spin-out',
  'ice-spinner',
  'ivy-cudgel',
  'draining-kiss',
  'electro-drift',
]);

const FORCE_AOE_SLUGS = new Set<string>([
  'petal-dance',
  'earthquake',
  'self-destruct',
  'explosion',
  'lands-wrath',
  'brutal-swing',
  'breaking-swipe',
  'mortal-spin',
  'double-shock',
]);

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
  'double-beam',
  'swift',
  'magical-leaf',
  'dazzling-gleam',
  'rock-slide',
  'air-cutter',
  'razor-leaf',
  'petal-blizzard',
  'discharge',
  'acid',
  'bubble',
  'twister',
  'powder-snow',
  'icy-wind',
  // Físicos/especiales en ráfaga o abanico añadidos en auditoría
  'pay-day',
  'attack-order',
  'leafage',
  'barb-barrage',
  'triple-arrows',
  'population-bomb',
  'thousand-arrows',
  'diamond-storm',
  'leaf-storm',
  'searing-shot',
  'origin-pulse',
  'make-it-rain',
  'tera-starstorm',
  'fairy-wind',
  'silver-wind',
  'ominous-wind',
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
  // Añadidos en auditoría
  'drum-beating',
  'salt-cure',
  'electroweb',
  'thousand-waves',
  'precipice-blades',
  'future-sight',
  'doom-desire',
]);

const HOMING_ORB_SLUGS = new Set<string>([
  'aura-sphere',
  'shock-wave',
  'shadow-ball',
  'energy-ball',
  'dark-pulse',
  'dragon-pulse',
  'water-pulse',
  'moonblast',
  'disarming-voice',
  'psychic',
  'psyshock',
  'electro-ball',
  'weather-ball',
  'focus-blast',
  'sludge-bomb',
  'seed-bomb',
  'mist-ball',
  'luster-purge',
  'magnet-bomb',
  'flower-trick',
]);

const BOOMERANG_SLUGS = new Set<string>([
  'bonemerang',
  'bone-club',
  'bone-rush',
  'boomerang',
  'air-slash',
  'razor-wind',
  'dragon-darts',
  'twin-beam',
  'anchor-shot',
  'shadow-bone',
  'psycho-cut',
  'aqua-cutter',
]);

const BLINK_DIG_SLUGS = new Set<string>(['dig']);
const BLINK_DIVE_SLUGS = new Set<string>(['dive']);
const BLINK_FLY_SLUGS = new Set<string>([
  'fly',
  'bounce',
  'sky-drop',
  'brave-bird',
  'acrobatics',
  'sky-attack',
  'dragon-ascent',
]);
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
  'feint-attack',
]);
const BLINK_QUICK_SLUGS = new Set<string>([
  'quick-attack',
  'extreme-speed',
  'aqua-jet',
  'mach-punch',
  'bullet-punch',
  'accelerock',
  'jet-punch',
  'feint',
  'fake-out',
  'agility',
  'aerial-ace',
]);

const CONE_BREATH_SLUGS = new Set<string>([
  'flamethrower',
  'heat-wave',
  'incinerate',
  'dragon-breath',
  'blizzard',
  'surf',
  'muddy-water',
  'water-spout',
  'poison-gas',
  'smog',
  'clear-smog',
  'gust',
  'hurricane',
  'hyper-voice',
  'uproar',
  'snarl',
  'bug-buzz',
  'boomburst',
  'overdrive',
  'frost-breath',
  'glaciate',
  'strange-steam',
  'steam-eruption',
  'belch',
  'sparkling-aria',
  'relic-song',
  'echoed-voice',
  'round',
  'clanging-scales',
  'bleakwind-storm',
  'sandsear-storm',
  'wildbolt-storm',
  'springtide-storm',
]);

/**
 * Devuelve el arquetipo 2D efectivo de cualquier movimiento tras la auditoría de los 691
 * movimientos de `moves.json`. Debe usarse siempre en lugar de `move.archetype2D`.
 */
export function resolveEffectiveArchetype2D(move: MoveDefinition): MoveArchetype2D {
  if (move.category === 'status') {
    if (getWeatherFromMoveSlug(move.slug) !== null) {
      return 'buff_self';
    }
    return move.archetype2D;
  }
  const slug = move.slug;
  if (FORCE_PROJECTILE_SLUGS.has(slug)) return 'projectile';
  if (FORCE_BEAM_SLUGS.has(slug)) return 'beam';
  if (FORCE_MELEE_SLUGS.has(slug)) return 'melee_dash';
  if (FORCE_AOE_SLUGS.has(slug)) return 'aoe_pulse';
  if (
    FAN_BARRAGE_SLUGS.has(slug) ||
    HOMING_ORB_SLUGS.has(slug) ||
    BOOMERANG_SLUGS.has(slug)
  ) {
    return 'projectile';
  }
  return move.archetype2D;
}

/**
 * Resuelve el patrón 2D enriquecido para un movimiento sin necesidad de modificar `moves.json`.
 * Mantiene `damageScale` calibrado para que los ataques multi-golpe o persistentes no rompan el balance.
 */
export function resolveBattleAttackPattern(move: MoveDefinition): ResolvedAttackPattern {
  const slug = move.slug;
  const effectiveArchetype2D = resolveEffectiveArchetype2D(move);

  // 1) Zonas persistentes / hazards (incluye hazards de estado como Trampa Rocas / Púas)
  if (GROUND_HAZARD_SLUGS.has(slug)) {
    const isTrapStatus = move.category === 'status';
    return {
      pattern: 'ground_hazard',
      effectiveArchetype2D,
      damageScale: isTrapStatus ? 0.42 : 0.34,
      hazardRadius: isTrapStatus ? 54 : 48,
      hazardDuration: isTrapStatus ? 6.2 : 4.8,
      hazardTickInterval: 0.72,
      hazardSlowFactor:
        slug === 'sticky-web' ||
        slug === 'sand-tomb' ||
        slug === 'whirlpool' ||
        slug === 'mud-shot' ||
        slug === 'electroweb'
          ? 0.65
          : 0.86,
    };
  }

  // Si es movimiento de estado que no es hazard, sigue el flujo estándar de status
  if (move.category === 'status') {
    return { pattern: 'standard', effectiveArchetype2D, damageScale: 1 };
  }

  // 2) Saltos / inmersiones / blink
  if (BLINK_DIG_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      effectiveArchetype2D: 'melee_dash',
      blinkStyle: 'dig',
      blinkDuration: 0.78,
      damageScale: 1,
    };
  }
  if (BLINK_DIVE_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      effectiveArchetype2D: 'melee_dash',
      blinkStyle: 'dive',
      blinkDuration: 0.78,
      damageScale: 1,
    };
  }
  if (BLINK_FLY_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      effectiveArchetype2D: 'melee_dash',
      blinkStyle: 'fly',
      blinkDuration: 0.75,
      damageScale: 1,
    };
  }
  if (BLINK_PHANTOM_SLUGS.has(slug)) {
    return {
      pattern: 'blink_strike',
      effectiveArchetype2D: 'melee_dash',
      blinkStyle: 'phantom',
      blinkDuration: 0.68,
      damageScale: 1,
    };
  }
  if (
    BLINK_QUICK_SLUGS.has(slug) ||
    (move.priority > 0 && effectiveArchetype2D === 'melee_dash')
  ) {
    return {
      pattern: 'blink_strike',
      effectiveArchetype2D: 'melee_dash',
      blinkStyle: 'quick',
      blinkDuration: 0.32,
      damageScale: 1,
    };
  }

  // 3) Conos / alientos continuos
  if (CONE_BREATH_SLUGS.has(slug)) {
    return {
      pattern: 'cone_breath',
      effectiveArchetype2D,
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
      effectiveArchetype2D: 'projectile',
      boomerangReturnTime: 0.85,
      damageScale: 0.62,
    };
  }

  // 5) Ráfagas / abanicos multi-proyectil (slug curado o `move.hits` en proyectiles)
  if (
    FAN_BARRAGE_SLUGS.has(slug) ||
    (move.hits && move.hits[1] >= 2 && effectiveArchetype2D === 'projectile')
  ) {
    const count =
      move.hits && move.hits[1] >= 4 ? 5 : move.hits && move.hits[1] === 2 ? 3 : 3;
    return {
      pattern: 'fan_barrage',
      effectiveArchetype2D: 'projectile',
      fanCount: count,
      spreadRad: count >= 5 ? 0.52 : 0.38,
      damageScale: count >= 5 ? 0.34 : 0.48,
    };
  }

  // 6) Proyectiles teledirigidos suaves
  if (
    HOMING_ORB_SLUGS.has(slug) ||
    (move.accuracy === null && effectiveArchetype2D === 'projectile')
  ) {
    return {
      pattern: 'homing_orb',
      effectiveArchetype2D: 'projectile',
      homingTurnRate: 2.35,
      damageScale: 1,
    };
  }

  return { pattern: 'standard', effectiveArchetype2D, damageScale: 1 };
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
