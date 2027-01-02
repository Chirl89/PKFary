import type {
  BreedingZoneItemId,
  GrowthTier,
  HabitatId,
  Ivs,
  PokemonGender,
} from '../types';

export const IV_KEYS: readonly (keyof Ivs)[] = [
  'hp',
  'atk',
  'def',
  'spa',
  'spd',
  'spe',
] as const;

export const IV_MIN = 0;
export const IV_MAX = 31;
export const MAX_IV_TOTAL = IV_MAX * IV_KEYS.length; // 186

/** Límites de IVs aleatorios razonables para el inicial de Kanto y el Ditto inicial (media ~100). */
export const STARTER_IV_MIN = 4;
export const STARTER_IV_MAX = 30;
export const STARTER_IV_SUM_MIN = 88;
export const STARTER_IV_SUM_MAX = 112;
export const STARTER_INITIAL_LEVEL = 5;
export const DITTO_SPECIES_ID = 132;
/** Número de Ligas Regionales completadas para recibir el 2.º Ditto de recompensa. */
export const SECOND_DITTO_REQUIRED_LEAGUES = 4;
/** Número de Ligas Regionales completadas para habilitar Ditto salvaje en expediciones. */
export const WILD_DITTO_REQUIRED_LEAGUES = 9;
/** 1 zona de expedición por región donde Ditto aparece como encuentro raro tras completar las 9 Ligas. */
export const DITTO_ENDGAME_ZONE_IDS: readonly string[] = [
  'kanto-cueva-celeste',
  'johto-parque-nacional',
  'hoenn-cascada-meteoro',
  'sinnoh-cueva-extravio',
  'teselia-bahia-arenisca',
  'kalos-bosque-extraviado',
  'alola-monte-hokulani',
  'galar-area-silvestre',
  'paldea-lago-cazola',
] as const;

export interface KantoStarterChoice {
  speciesId: 1 | 4 | 7;
  habitatId: 'planta' | 'fuego' | 'agua';
  tagline: string;
}

export const KANTO_STARTER_CHOICES: readonly KantoStarterChoice[] = [
  {
    speciesId: 1,
    habitatId: 'planta',
    tagline: 'Equilibrado y resistente · Domina Planta y Veneno',
  },
  {
    speciesId: 4,
    habitatId: 'fuego',
    tagline: 'Ágil y ofensivo · Especialista en ataques de Fuego',
  },
  {
    speciesId: 7,
    habitatId: 'agua',
    tagline: 'Defensivo y versátil · Sólido en combate de Agua',
  },
] as const;

export type KantoStarterSpeciesId = (typeof KANTO_STARTER_CHOICES)[number]['speciesId'];

export const MAX_LEVEL = 100;
export const MAX_BATTLE_TEAM_SIZE = 6;
export const MAX_POKEMON_MOVES = 4;

/** Plazas de la Zona de Entrenamiento (6 de Nivel puro + 2 de EVs). */
export const MAX_TRAINING_LEVEL_SLOTS = 6;
export const MAX_TRAINING_EV_SLOTS = 2;

/** Límites y velocidad del entrenamiento de EVs (`252 EVs / 24 h = 10,5 EVs/h`). */
export const EV_MAX_PER_STAT = 252;
export const EV_MAX_TOTAL = 510;
export const TRAINING_EV_PER_HOUR = 10.5;
export const TRAINING_SECONDS_PER_EV = 3600 / TRAINING_EV_PER_HOUR;

/** Costes simbólicos en ₽ para resetear EVs. */
export const EV_RESET_ALL_COST = 10_000;
export const EV_RESET_STAT_COST = 6_000;
export const MAX_BREEDERS_PER_SPECIES = 2;
export const MAX_BACKLOG_PER_GROUP = 4;
export const MAX_CONCURRENT_EGGS_WHEN_BACKLOG_FULL = 1;
export const MAX_SHOP_INCUBATORS = 1;
export const DEFAULT_MAX_INCUBATORS = MAX_SHOP_INCUBATORS;
export const MAX_HABITAT_LEVEL = 10;
export const HABITAT_CAPACITY_BY_LEVEL: readonly number[] = [
  6, 12, 20, 30, 42, 55, 68, 80, 90, 100,
] as const;
export const HABITAT_CAPACITY_PER_UPGRADE = 6;
export const HABITAT_INCOME_BONUS_PER_LEVEL = 0.15;

/** Zonas de Cría iniciales gratuitas al desbloquear cualquier hábitat (Nv. 1). */
export const INITIAL_BREEDING_ZONES_PER_HABITAT = 1;
/** Cada Zona de Cría dispone de 2 incubadoras fijas dedicadas integradas en el Rancho. */
export const INCUBATORS_PER_BREEDING_ZONE = 2;
/** @deprecated Conservado solo por retrocompatibilidad con partidas/helpers legacy. */
export const INITIAL_INCUBATORS_PER_HABITAT = 2;

/** Límite máximo de Zonas de Cría comprables en cada hábitat según su nivel (Nv. 1 → 10). */
export const MAX_BREEDING_ZONES_BY_LEVEL: readonly number[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 12,
] as const;

/** @deprecated Conservado solo por retrocompatibilidad; ahora cada Zona de Cría incluye 2 incubadoras fijas. */
export const MAX_INCUBATORS_BY_LEVEL: readonly number[] = [
  4, 6, 8, 10, 12, 14, 16, 18, 20, 24,
] as const;

/**
 * Coste de añadir una nueva Zona de Cría dentro de un hábitat (de la 2.ª a la 12.ª).
 * Incluye sus 2 incubadoras fijas dedicadas (~1,5× sobre el antiguo precio sin incubadoras),
 * manteniéndose siempre por debajo de la mejora de nivel equivalente del hábitat.
 */
export const BREEDING_ZONE_UNLOCK_COSTS: readonly number[] = [
  4000, 9000, 18000, 30000, 48000, 72000, 100000, 140000, 190000, 250000, 320000,
] as const;

/**
 * Coste de añadir una nueva Incubadora dentro de un hábitat (de la 3.ª a la 24.ª),
 * siempre más económica que una Zona de Cría equivalente.
 */
export const INCUBATOR_UNLOCK_COSTS: readonly number[] = [
  1000, 1500, 2500, 3500, 5000, 6500, 8500, 10500, 13500, 16500, 20000,
  24000, 29000, 34000, 40000, 47000, 55000, 64000, 75000, 88000, 100000, 115000,
] as const;

/**
 * Tabla genérica de evoluciones determinadas por el entorno del hábitat
 * (Eevee, formas regionales de evolución por nivel y ramas ambientales Nincada/Wurmple).
 */
export const HABITAT_EVOLUTION_RULES: Readonly<
  Record<number, Readonly<Partial<Record<HabitatId, number>>>>
> = {
  // Formas regionales de evolución por nivel + entorno
  104: { fantasma: 10014 }, // Cubone -> Marowak de Alola (en Fantasma; resto -> Marowak)
  109: { hada: 10015 }, // Koffing -> Weezing de Galar (en Hada; resto -> Weezing)
  156: { fantasma: 10016 }, // Quilava -> Typhlosion de Hisui (en Fantasma; resto -> Typhlosion)
  552: { siniestro: 10018 }, // Dewott -> Samurott de Hisui (en Siniestro; resto -> Samurott)
  677: { psiquico: 10023 }, // Rufflet -> Braviary de Hisui (en Psíquico; resto -> Braviary)
  754: { acero: 10024 }, // Goomy -> Sliggoo de Hisui (en Acero; resto -> Sliggoo)
  773: { lucha: 10026 }, // Dartrix -> Decidueye de Hisui (en Lucha; resto -> Decidueye)
  // Ramas ambientales
  265: { veneno: 268 }, // Wurmple -> Cascoon (en Veneno; resto -> Silcoon)
  290: { fantasma: 292 }, // Nincada -> Shedinja (en Fantasma; resto -> Ninjask)
} as const;

/**
 * Regla genérica de evolución por objeto permanente equipado en el Slot Evolutivo de una Zona de Cría.
 * Prioridad en `evolutionEngine.ts`: objeto equipado (+ hábitat si aplica) > hábitat/entorno > evolución lineal/por defecto.
 */
export interface ItemEvolutionRule {
  targetSpeciesId: number;
  requiredGender?: Exclude<PokemonGender, null>;
  /** Si se indica, exige además estar en este hábitat (ej. Pikachu + Piedratrueno en Psíquico -> Raichu de Alola). */
  requiredHabitatId?: HabitatId;
}

export type ItemEvolutionRuleEntry = ItemEvolutionRule | readonly ItemEvolutionRule[];

export const ITEM_EVOLUTION_RULES: Readonly<
  Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRuleEntry>>>>
> = {
  // --- Piedras Clásicas (incluyendo regionales con piedra + hábitat) ---
  // Pikachu (#25) + Piedratrueno -> Raichu de Alola (en Psíquico) | Raichu (resto)
  25: {
    piedra_trueno: [
      { targetSpeciesId: 10000, requiredHabitatId: 'psiquico' },
      { targetSpeciesId: 26 },
    ],
  },
  // Nidorina (#30) / Nidorino (#33) / Clefairy (#35) / Jigglypuff (#39) + Piedra Lunar
  30: { piedra_lunar: { targetSpeciesId: 31 } },
  33: { piedra_lunar: { targetSpeciesId: 34 } },
  35: { piedra_lunar: { targetSpeciesId: 36 } },
  39: { piedra_lunar: { targetSpeciesId: 40 } },
  // Vulpix (#37) / Growlithe (#58) + Piedra Fuego
  37: { piedra_fuego: { targetSpeciesId: 38 } },
  58: { piedra_fuego: { targetSpeciesId: 59 } },
  // Gloom (#44) + Piedra Hoja -> Vileplume | + Piedra Solar -> Bellossom
  44: {
    piedra_hoja: { targetSpeciesId: 45 },
    piedra_solar: { targetSpeciesId: 182 },
  },
  // Poliwhirl (#61) + Piedra Agua -> Poliwrath | + Roca del Rey -> Politoed
  61: {
    piedra_agua: { targetSpeciesId: 62 },
    roca_del_rey: { targetSpeciesId: 186 },
  },
  // Kadabra (#64) / Machoke (#67) / Graveler (#75) / Haunter (#93) + Cordón Unión
  64: { cordon_union: { targetSpeciesId: 65 } },
  67: { cordon_union: { targetSpeciesId: 68 } },
  75: { cordon_union: { targetSpeciesId: 76 } },
  93: { cordon_union: { targetSpeciesId: 94 } },
  // Weepinbell (#70) + Piedra Hoja -> Victreebel
  70: { piedra_hoja: { targetSpeciesId: 71 } },
  // Slowpoke (#79) + Roca del Rey -> Slowking (sin objeto -> Slowbro en Nv. 37)
  79: { roca_del_rey: { targetSpeciesId: 199 } },
  // Magneton (#82) + Piedratrueno -> Magnezone
  82: { piedra_trueno: { targetSpeciesId: 462 } },
  // Shellder (#90) / Staryu (#120) + Piedra Agua
  90: { piedra_agua: { targetSpeciesId: 91 } },
  120: { piedra_agua: { targetSpeciesId: 121 } },
  // Onix (#95) + Revestimiento Metálico -> Steelix
  95: { revestimiento_metalico: { targetSpeciesId: 208 } },
  // Exeggcute (#102) + Piedra Hoja -> Exeggutor de Alola (en Dragón) | Exeggutor (resto)
  102: {
    piedra_hoja: [
      { targetSpeciesId: 10013, requiredHabitatId: 'dragon' },
      { targetSpeciesId: 103 },
    ],
  },
  // Scyther (#123) + Revestimiento Metálico -> Scizor | + Mineral Negro -> Kleavor
  123: {
    revestimiento_metalico: { targetSpeciesId: 212 },
    mineral_negro: { targetSpeciesId: 950 },
  },
  // Eevee (#133): 8 evoluciones por piedras evolutivas (respetando región desbloqueada)
  133: {
    piedra_agua: { targetSpeciesId: 134 }, // Vaporeon (Kanto)
    piedra_trueno: { targetSpeciesId: 135 }, // Jolteon (Kanto)
    piedra_fuego: { targetSpeciesId: 136 }, // Flareon (Kanto)
    piedra_solar: { targetSpeciesId: 196 }, // Espeon (Johto)
    piedra_noche: { targetSpeciesId: 197 }, // Umbreon (Johto)
    piedra_hoja: { targetSpeciesId: 470 }, // Leafeon (Sinnoh)
    piedra_hielo: { targetSpeciesId: 471 }, // Glaceon (Sinnoh)
    piedra_dia: { targetSpeciesId: 750 }, // Sylveon (Kalos)
  },
  // Togetic (#176) + Piedra Día -> Togekiss
  176: { piedra_dia: { targetSpeciesId: 468 } },
  // Sunkern (#191) + Piedra Solar -> Sunflora
  191: { piedra_solar: { targetSpeciesId: 192 } },
  // Murkrow (#198) / Misdreavus (#200) + Piedra Noche
  198: { piedra_noche: { targetSpeciesId: 430 } },
  200: { piedra_noche: { targetSpeciesId: 429 } },
  // Lombre (#271) + Piedra Agua -> Ludicolo
  271: { piedra_agua: { targetSpeciesId: 272 } },
  // Nuzleaf (#274) + Piedra Hoja -> Shiftry
  274: { piedra_hoja: { targetSpeciesId: 275 } },
  // Kirlia (#281) + Piedra Alba (♂) -> Gallade (♀ -> Gardevoir por nivel)
  281: { piedra_alba: { targetSpeciesId: 475, requiredGender: 'M' } },
  // Nosepass (#299) + Piedratrueno -> Probopass
  299: { piedra_trueno: { targetSpeciesId: 476 } },
  // Skitty (#300) + Piedra Lunar -> Delcatty
  300: { piedra_lunar: { targetSpeciesId: 301 } },
  // Roselia (#315) + Piedra Día -> Roserade
  315: { piedra_dia: { targetSpeciesId: 407 } },
  // Snorunt (#361) + Piedra Alba (♀) -> Froslass (♂ -> Glalie por nivel)
  361: { piedra_alba: { targetSpeciesId: 478, requiredGender: 'F' } },
  // Pansage (#561) / Pansear (#563) / Panpour (#565)
  561: { piedra_hoja: { targetSpeciesId: 562 } },
  563: { piedra_fuego: { targetSpeciesId: 564 } },
  565: { piedra_agua: { targetSpeciesId: 566 } },
  // Munna (#567) + Piedra Lunar -> Musharna
  567: { piedra_lunar: { targetSpeciesId: 568 } },
  // Boldore (#575) / Gurdurr (#583) + Cordón Unión
  575: { cordon_union: { targetSpeciesId: 576 } },
  583: { cordon_union: { targetSpeciesId: 584 } },
  // Cottonee (#596) + Piedra Solar -> Whimsicott
  596: { piedra_solar: { targetSpeciesId: 597 } },
  // Petilil (#598) + Piedra Solar -> Lilligant de Hisui (en Lucha) | Lilligant (resto)
  598: {
    piedra_solar: [
      { targetSpeciesId: 10019, requiredHabitatId: 'lucha' },
      { targetSpeciesId: 599 },
    ],
  },
  // Minccino (#622) + Piedra Día -> Cinccino
  622: { piedra_dia: { targetSpeciesId: 623 } },
  // Eelektrik (#653) + Piedratrueno -> Eelektross
  653: { piedra_trueno: { targetSpeciesId: 654 } },
  // Lampent (#658) / Bisharp (#675) / Doublade (#730) + Piedra Noche
  658: { piedra_noche: { targetSpeciesId: 659 } },
  675: { piedra_noche: { targetSpeciesId: 1033 } },
  730: { piedra_noche: { targetSpeciesId: 731 } },
  // Floette (#720) + Piedra Día -> Florges
  720: { piedra_dia: { targetSpeciesId: 721 } },
  // Helioptile (#744) + Piedra Solar -> Heliolisk
  744: { piedra_solar: { targetSpeciesId: 745 } },
  // Phantump (#758) / Pumpkaboo (#760) + Cordón Unión
  758: { cordon_union: { targetSpeciesId: 759 } },
  760: { cordon_union: { targetSpeciesId: 761 } },
  // Charjabug (#787) + Piedratrueno -> Vikavolt
  787: { piedra_trueno: { targetSpeciesId: 788 } },
  // Applin (#890) + Manzana Ácida -> Flapple | + Dulce -> Appletun | + Melosa -> Dipplin
  890: {
    manzana_acida: { targetSpeciesId: 891 },
    manzana_dulce: { targetSpeciesId: 892 },
    manzana_melosa: { targetSpeciesId: 1061 },
  },
  // Charcadet (#985) + Armadura Auspiciosa -> Armarouge | + Armadura Maldita -> Ceruledge
  985: {
    armadura_auspiciosa: { targetSpeciesId: 986 },
    armadura_maldita: { targetSpeciesId: 987 },
  },
  // Tadbulb (#988) + Piedratrueno -> Bellibolt
  988: { piedra_trueno: { targetSpeciesId: 989 } },
  // Capsakid (#1001) + Piedra Fuego -> Scovillain
  1001: { piedra_fuego: { targetSpeciesId: 1002 } },
  // Cetoddle (#1024) + Piedra Hielo -> Cetitan
  1024: { piedra_hielo: { targetSpeciesId: 1025 } },
  // Formas regionales base con piedra / Cordón Unión
  10001: { piedra_hielo: { targetSpeciesId: 10002 } }, // Sandshrew de Alola -> Sandslash de Alola
  10003: { piedra_hielo: { targetSpeciesId: 10004 } }, // Vulpix de Alola -> Ninetales de Alola
  10005: { piedra_fuego: { targetSpeciesId: 10006 } }, // Growlithe de Hisui -> Arcanine de Hisui
  10008: { cordon_union: { targetSpeciesId: 10009 } }, // Graveler de Alola -> Golem de Alola
  10011: { piedra_hoja: { targetSpeciesId: 10012 } }, // Voltorb de Hisui -> Electrode de Hisui
} as const;

/** Multiplicadores de los objetos especiales permanentes equipables en Zonas de Cría. */
export const LUCKY_EGG_XP_MULTIPLIER = 2;
export const SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER = 1.5;
export const OVAL_CHARM_INCUBATION_FACTOR = 0.75;
export const BREEDING_BASE_INHERITED_IVS = 3;
export const DESTINY_KNOT_INHERITED_IVS = 5;

/** Factor de escala global de la economía en ₽ (10 = resolución ×10 respecto a v0.8–v0.34). */
export const ECONOMY_SCALE = 10;
/** Dinero inicial en ₽ de una partida nueva. */
export const INITIAL_MONEY = 150 * ECONOMY_SCALE;

/**
 * Coste progresivo de desbloqueo de hábitats según el número de hábitats ya
 * desbloqueados (del 2.º al 18.º), totalmente independiente del tipo elegido.
 * Incluso el 18.º hábitat (15.500 ₽) es más barato que la primera mejora de nivel (18.000 ₽)
 * para fomentar desbloquear todas las áreas antes de ampliar capacidad según necesidad.
 */
export const HABITAT_UNLOCK_COSTS: readonly number[] = [
  500, 750, 1000, 1400, 1800, 2300, 2900, 3600, 4400, 5300, 6300, 7500,
  8800, 10200, 11800, 13500, 15500,
] as const;

/**
 * Coste uniforme de mejora de área por nivel (Nv. 1→2 hasta Nv. 9→10),
 * posicionado como progresión de medio/largo plazo una vez abiertos los hábitats.
 */
export const HABITAT_UPGRADE_COSTS: readonly number[] = [
  18000, 30000, 48000, 72000, 105000, 150000, 210000, 290000, 400000,
] as const;

/** Tope máximo de progreso offline por llamada a simulateTick (24 horas). */
export const MAX_OFFLINE_DT_SECONDS = 86_400;

/** Sub-paso máximo interno de simulación para mantener determinismo y evitar saltos bruscos. */
export const SIMULATION_STEP_SECONDS = 60;

/** Tasa shiny: 1/8192 base, 1/4096 con 1 progenitor shiny y 1/2048 con ambos progenitores shiny. */
export const BASE_SHINY_CHANCE = 1 / 8192;
export const ONE_SHINY_PARENT_CHANCE = 1 / 4096;
export const BOTH_SHINY_PARENTS_CHANCE = 1 / 2048;

/** Probabilidad de heredar naturaleza de cada progenitor sin Piedra Eterna (20 % A / 20 % B / 60 % azar). */
export const BREEDING_NATURE_PARENT_INHERIT_CHANCE = 0.2;
/** Probabilidad de heredar habilidad de cada progenitor (40 % A / 40 % B / 20 % azar; 40/60 con Ditto). */
export const BREEDING_ABILITY_PARENT_INHERIT_CHANCE = 0.4;

/** Fracción del ciclo de cría dedicada a la Fase de Afinidad (60 % en 3 etapas) y a la Cría (40 %). */
export const BREEDING_AFFINITY_RATIO = 0.6;
export const BREEDING_PRODUCTION_RATIO = 0.4;
export const BREEDING_AFFINITY_STAGES = 3;

/**
 * Ciclos completos de cría (100 % = 60 % afinidad + 40 % cría = 1,25 × incubación):
 * - Con afinidad ganada (pareja natural establecida): solo recorre el 40 % (= 0,5 × incubación),
 *   manteniendo 2 incubadoras al 100 % de aprovechamiento continuo sin tiempos muertos.
 * - Primer huevo o pareja con Ditto: recorre el 100 % completo.
 */
export const BREEDING_CYCLE_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 1125, // 675 s afinidad + 450 s cría (½ de 900 s)
  normal: 2250, // 1350 s afinidad + 900 s cría (½ de 1800 s)
  slow: 4500, // 2700 s afinidad + 1800 s cría (½ de 3600 s)
  special: 6750, // 4050 s afinidad + 2700 s cría (½ de 5400 s)
  legendary: 27_000, // 16200 s afinidad + 10800 s cría (½ de 21600 s)
};

/** Tiempos de incubación calibrados (15 min fast → 90 min special → 6 h legendary). */
export const INCUBATION_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 900,
  normal: 1800,
  slow: 3600,
  special: 5400,
  legendary: 21_600,
};

/**
 * Tiempo de crecimiento acumulado (segundos) para que los 19 Pokémon bebé (Nv. 1)
 * evolucionen automáticamente, escalado por `getLineGrowthTier()` (acelerable ×1,5 con Campana Alivio,
 * pausado en PC).
 */
export const BABY_GROWTH_SECONDS: Readonly<Record<GrowthTier, number>> = {
  fast: 900, // 15 min
  normal: 1800, // 30 min
  slow: 3600, // 60 min
  special: 5400, // 90 min
  legendary: 5400,
};

/**
 * Valor base fijo de captura (₽) por nivel unificado de la línea evolutiva (`getLineGrowthTier`),
 * antes de aplicar multiplicadores de nivel, IVs, ★, Shiny y bono por etapa evolutiva (`+0/+10/+20 ₽`).
 */
export const BASE_CAPTURE_VALUE_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 18,
  normal: 32,
  slow: 70,
  special: 140,
  legendary: 500,
};

export const LEVEL_XP_MULTIPLIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.8,
  normal: 1.0,
  slow: 1.35,
  special: 1.6,
  legendary: 2.2,
};

/** Factor de velocidad de XP en Zona de Entrenamiento (Nivel puro `0,5×`, EVs `0×`). */
export const TRAINING_XP_RATE_FACTOR = 0.5;
export const TRAINING_EV_XP_RATE_FACTOR = 0;
/** Factor de velocidad de XP en Zona de Cría y su Rancho (`0×`; los 19 bebés crecen por tiempo). */
export const BREEDING_XP_RATE_FACTOR = 0;
/** Factor de velocidad de XP en hábitats Safari (`0,1×`; entrenamiento de nivel en Entrenamiento). */
export const HABITAT_XP_RATE_FACTOR = 0.1;
export const PC_XP_RATE_FACTOR = 0;

/** Unidades consumibles concedidas por cada piedra evolutiva permanente al migrar desde pre-v0.97.0. */
export const EVOLUTION_ITEM_MIGRATION_MULTIPLIER = 3;

/** Probabilidades base de captura por Safari Ball (compartidas entre jugador y visitantes). */
export const BASE_CATCH_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 0.56,
  normal: 0.44,
  slow: 0.34,
  special: 0.24,
  legendary: 0.14,
};

/** Probabilidades base de huida tras fallar una Safari Ball (compartidas entre jugador y visitantes). */
export const BASE_FLEE_BY_RARITY: Readonly<
  Record<'common' | 'uncommon' | 'rare' | 'special', number>
> = {
  common: 0.14,
  uncommon: 0.18,
  rare: 0.23,
  special: 0.28,
};

/** Intervalo base de llegada de un visitante al Safari (30 min base, modulado por felicidad, población y ocupación global). */
export const VISITOR_ARRIVAL_BASE_SECONDS = 1800;
/** Ocupación global objetivo del modulador de visitantes (55 % = 1.0×). */
export const VISITOR_TARGET_OCCUPANCY = 0.55;
/** Modulador mínimo y máximo de afluencia por ocupación global (0.65× vacío → 1.0× en 55 % → 1.75× lleno). */
export const VISITOR_OCCUPANCY_MIN_FACTOR = 0.65;
export const VISITOR_OCCUPANCY_MAX_FACTOR = 1.75;
/** Suelo mínimo de intervalo entre visitantes (3 min) para evitar saturación en endgame masivo. */
export const MIN_VISITOR_ARRIVAL_SECONDS = 180;
/** Alias retrocompatible del umbral de progreso de visita. */
export const VISITOR_CAPTURE_THRESHOLD = VISITOR_ARRIVAL_BASE_SECONDS;
/** Techos globales absolutos para el cálculo de Felicidad del Safari (0..100). */
export const SATISFACTION_POPULATION_CAP = 1000;
export const SATISFACTION_VARIETY_CAP = 1000;
export const SATISFACTION_SPECIALS_CAP = 50;
/** Número de Safari Balls que trae cada visitante al entrar al Safari. */
export const VISITOR_SAFARI_BALLS = 10;
/** Número máximo de encuentros por visita al Safari (paridad con expediciones). */
export const VISITOR_MAX_ENCOUNTERS = 6;
/** Número estándar de Safari Balls y encuentros en todas las expediciones. */
export const EXPEDITION_SAFARI_BALLS = 10;
export const EXPEDITION_ENCOUNTERS_PER_RUN = 6;
/** Tasa de entrada fija escalada por variedad de especies exhibidas (10 ₽ → 200 ₽ sobre 1.000 especies). */
export const VISITOR_ENTRY_FEE_MIN = 10;
export const VISITOR_ENTRY_FEE_MAX = 200;
export const VISITOR_ENTRY_FEE_VARIETY_CAP = 1000;
/** Número máximo de registros por lista en el historial de capturas de cada hábitat. */
export const MAX_HABITAT_CAPTURE_HISTORY = 10;

/** Pases gratuitos válidos para cualquier zona desbloqueada (1 cada 4 h, máx. 6). */
export const STARTER_EXPEDITION_PASS_RECHARGE_SECONDS = 14_400; // 4 horas
export const STARTER_EXPEDITION_MAX_PASSES = 6;
export const STARTER_EXPEDITION_INITIAL_PASSES = 6;

/** Impulso opcional de Radar Legendario en expediciones (coste en PE y multiplicador de peso). */
export const LEGENDARY_RADAR_PE_COST = 10;
export const LEGENDARY_RADAR_WEIGHT_MULTIPLIER = 5;

/** Impulso opcional con PE para buscar pareja de una especie en expediciones. */
export const MATE_SEARCH_PE_COST = 5;
export const MATE_SEARCH_SPECIES_CHANCE = 0.45;
export const MATE_SEARCH_GENDER_CHANCE = 0.85;

/** Configuración de la Tienda de Huevos estilo PokéFarm Q. */
export const EGG_SHOP_SIZE = 6;
export const EGG_SHOP_REFRESH_SECONDS = 1200; // 20 minutos
export const EGG_SHOP_MANUAL_REFRESH_COST = 2500;

export type ActionResult<T> =
  | { ok: true; state: T }
  | { ok: false; error: string };
