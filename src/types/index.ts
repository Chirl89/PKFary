export const POKEMON_TYPES = [
  'Normal',
  'Fuego',
  'Agua',
  'Planta',
  'Eléctrico',
  'Hielo',
  'Lucha',
  'Veneno',
  'Tierra',
  'Volador',
  'Psíquico',
  'Bicho',
  'Roca',
  'Fantasma',
  'Dragón',
  'Siniestro',
  'Acero',
  'Hada',
] as const;

export type PokemonType = (typeof POKEMON_TYPES)[number];

export const NATURES = [
  'Fuerte',
  'Huraña',
  'Firme',
  'Pícara',
  'Audaz',
  'Osada',
  'Dócil',
  'Agitada',
  'Floja',
  'Plácida',
  'Modesta',
  'Afable',
  'Tímida',
  'Alocada',
  'Mansa',
  'Serena',
  'Amable',
  'Cauta',
  'Rara',
  'Grosera',
  'Miedosa',
  'Activa',
  'Alegre',
  'Ingenua',
  'Seria',
] as const;

export type NatureId = (typeof NATURES)[number];

export type GrowthTier = 'fast' | 'normal' | 'slow' | 'special' | 'legendary';

export type SpeciesGenderMode = 'both' | 'male_only' | 'female_only' | 'genderless';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
  total: number;
}

export interface EvolutionOption {
  id: number;
  level: number;
  originalCondition: string;
}

export interface Species {
  id: number;
  rawId: string;
  isRegionalForm: boolean;
  name: string;
  slug: string;
  types: [PokemonType] | [PokemonType, PokemonType];
  stats: BaseStats;
  abilities: string[];
  evolvesTo: EvolutionOption[];
  isBranchedEvolution: boolean;
  baseStageId: number;
  isFinalStage: boolean;
  isLegendary: boolean;
  isDitto: boolean;
  hasGender: boolean;
  genderMode?: SpeciesGenderMode;
  bestNatures: NatureId[];
  bestAbilities: string[];
  growthTier: GrowthTier;
  /** Ratio oficial de captura de PokéAPI (3..255). */
  captureRate?: number;
}

export interface Ivs {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export type Evs = Ivs;

export interface CalculatedBattleStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
  total: number;
}

export type PokemonGender = 'M' | 'F' | null;

export type PokemonLocation = 'breeding' | 'evaluation' | 'habitat' | 'pc' | 'training';

export type TrainingMode = 'level' | 'ev';

export type HabitatId =
  | 'bicho'
  | 'normal'
  | 'planta'
  | 'volador'
  | 'veneno'
  | 'agua'
  | 'fuego'
  | 'tierra'
  | 'roca'
  | 'electrico'
  | 'lucha'
  | 'psiquico'
  | 'hielo'
  | 'fantasma'
  | 'siniestro'
  | 'acero'
  | 'hada'
  | 'dragon';

export interface HabitatConfig {
  id: HabitatId;
  name: string;
  type: PokemonType;
  cost: number;
  unlockOrder: number;
  hm: string | null;
  description: string;
  accentColor: string;
  icon: string;
  isStarter: boolean;
}

export interface HabitatCaptureRecord {
  id: string;
  speciesId: number;
  level: number;
  isShiny: boolean;
  geneticScore: number;
  moneyEarned: number;
  specialPointsEarned: number;
}

export interface BreedingZoneSettings {
  autoRelease: boolean;
  autoReleaseShinies: boolean;
  /** @deprecated Legacy de Pasos 19–79; sustituido por `reserveBestForTeam` en Paso 80. */
  autoReleaseFinalStageOnly?: boolean;
  autoReleaseKeepUpgrades: boolean;
  autoReplaceBreeders: boolean;
  /** Si es `true`, reserva 1 hueco dedicado entre Pareja y Rancho para el mejor candidato de equipo. */
  reserveBestForTeam?: boolean;
  /** Subopción de `reserveBestForTeam`: si es `true`, el mejor ejemplar absoluto va al slot de equipo antes que a los padres. */
  prioritizeTeamOverBreeders?: boolean;
}

export interface BreedingZoneSupplySource {
  habitatId: HabitatId;
  zoneId: string;
}

export interface BreedingZoneState {
  id: string;
  /** Grupo de especie asignado a esta Zona de Cría (etapa final o base sin rama), o `null` si está libre. */
  groupId: number | null;
  /** Enlace 1:1 opcional para recibir el primer ♂ y la primera ♀ excedentes desde otra Zona de Cría compatible. */
  supplySource?: BreedingZoneSupplySource | null;
  /** Hasta 2 Pokémon en la zona de cría (pareja ♂/♀ o Ditto; admite pre-evoluciones en crecimiento). */
  breederUids: string[];
  /** Slot dedicado (entre Pareja y Rancho) para el mejor candidato reservado para equipo cuando `reserveBestForTeam` está activo. */
  teamCandidateUid?: string | null;
  /** Hasta 4 Pokémon en la cola de evaluación/crecimiento de esta Zona de Cría. */
  queueUids: string[];
  /** Progreso acumulado (segundos) del ciclo actual (Afinidad 60 % + Cría 40 %). */
  breedingProgress: number;
  /** `true` si la pareja natural actual ya completó su Afinidad (Ditto nunca la conserva). */
  affinityEstablished: boolean;
  /** Clave ordenada de UIDs de la pareja que estableció afinidad. */
  affinityPairKey?: string;
  /** Si es `true`, esta zona usa sus propios ajustes; si es `false`, hereda de Hábitat → Global. */
  useCustomSettings?: boolean;
  /** Opciones de autosuelta locales de esta Zona de Cría (destino = propio hábitat + fallback). */
  autoRelease: boolean;
  autoReleaseShinies: boolean;
  /** @deprecated Legacy de Pasos 19–79; sustituido por `reserveBestForTeam` en Paso 80. */
  autoReleaseFinalStageOnly: boolean;
  /** Si es `false`, la autosuelta no conserva en cola las crías mejores que los padres (default `true`). */
  autoReleaseKeepUpgrades?: boolean;
  /** Si es `true`, sustituye automáticamente a los padres por crías mejores en etapa final (reinicia afinidad). */
  autoReplaceBreeders?: boolean;
  /** Si es `true`, reserva 1 hueco dedicado entre Pareja y Rancho para el mejor candidato de equipo. */
  reserveBestForTeam?: boolean;
  /** Subopción de `reserveBestForTeam`: si es `true`, el mejor ejemplar absoluto va al slot de equipo antes que a los padres. */
  prioritizeTeamOverBreeders?: boolean;
  /** Naturaleza objetivo opcional en esta Zona de Cría (`null` / `undefined` = cualquiera). */
  targetNature?: NatureId | null;
  /** Habilidad objetivo opcional en esta Zona de Cría (`null` / `undefined` = cualquiera). */
  targetAbility?: string | null;
  /** Objetos especiales equipados en los 2 slots de progenitores (`[slotIzq ♂, slotDer ♀]`); solo se vacían al vaciar la Zona de Cría. */
  slotSpecialItems?: [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null];
  /** @deprecated Legacy intermedio: usar `slotSpecialItems`. */
  breederSpecialItems?: Partial<Record<string, SpecialBreedingItemId>>;
  /** @deprecated Legacy pre-v0.97: sustituido por piedras consumibles desde Mochila. */
  equippedEvolutionItemId?: EvolutionShopItemId | null;
  /** @deprecated Legacy pre-v0.97: migrado a `breederSpecialItems` (1 por progenitor). */
  equippedSpecialItemId?: SpecialBreedingItemId | null;
  /** @deprecated Campo legacy de v0.48.0 (1 slot único); mantenido para retrocompatibilidad de lectura. */
  equippedItemId?: BreedingZoneItemId | null;
}

export interface HabitatState {
  id: HabitatId;
  unlocked: boolean;
  level: number;
  capacity: number;
  pokemonUids: string[];
  /** Zonas de Cría compradas/activas en este hábitat (Nv. 1 empieza con 1). */
  breedingZones?: BreedingZoneState[];
  /** Override opcional en bloque de ajustes de cría para las zonas heredadas de este hábitat. */
  breedingSettingsOverride?: BreedingZoneSettings | null;
  /** Número de incubadoras compradas/activas en este hábitat (Nv. 1 empieza con 2). */
  incubatorCount?: number;
  /** 10 últimas capturas de visitantes en este hábitat (más reciente primero). */
  recentVisitorCaptures?: HabitatCaptureRecord[];
  /** Top 10 capturas más caras de visitantes en este hábitat. */
  topVisitorCaptures?: HabitatCaptureRecord[];
}

export interface PokemonInstance {
  uid: string;
  speciesId: number;
  level: number;
  xpProgress?: number;
  /** Tiempo acumulado (segundos) para la evolución automática por tiempo de los 19 Pokémon bebé (Nv. 1). */
  babyGrowthProgress?: number;
  gender: PokemonGender;
  ivs: Ivs;
  nature: NatureId;
  /** Naturaleza efectiva aplicada por Menta de Naturaleza (solo combate; no altera herencia de cría). */
  mintNature?: NatureId;
  ability: string;
  isShiny: boolean;
  location: PokemonLocation;
  habitatId: HabitatId | null;
  /** ID de la Zona de Cría si está en `breeding` o en la cola `evaluation` de esa zona. */
  breedingZoneId?: string | null;
  inheritedBranchId?: number;
  pendingEvolution?: boolean;
  /** ID de la zona de expedición donde fue capturado (opcional). */
  capturedZoneId?: string;
  /** Marcado en cola de Reserva esperando hueco o desbloqueo de un hábitat compatible. */
  pendingAutoRelease?: boolean;
  /** Marcado como Favorito: protegido contra envío/suelta a hábitats Safari. */
  isFavorite?: boolean;
  /** Puntos de esfuerzo (EVs, 0..252 por stat, máx. 510 total; entrenables desde Paso 80). */
  evs?: Evs;
  /** Modo de entrenamiento cuando `location === 'training'` (`'level'` = nivel puro, `'ev'` = EVs sin XP). */
  trainingMode?: TrainingMode | null;
  /** Objeto permanente equipado en Entrenamiento de Nivel (ej. `huevo_suerte` para ×2 XP). */
  equippedTrainingItemId?: 'huevo_suerte' | null;
  /** Estadística entrenada cuando `location === 'training'` y `trainingMode === 'ev'`. */
  trainingEvStat?: keyof Evs | null;
  /** Acumulador fraccional (`0..<1`) de ganancia de EVs para invarianza a saltos offline `dt`. */
  evProgress?: number;
  /** Hasta 4 IDs de movimientos de combate asignados (`MoveDefinition.id`). */
  moves?: number[];
  /** `true` si el jugador personalizó manualmente sus movimientos (evita sobrescritura automática al subir de nivel). */
  movesCustomized?: boolean;
  /** PS actuales de combate a Nv. 50 (`undefined` = 100 % sano). */
  battleCurrentHp?: number;
  /** Acumulador fraccional (`0..<360` s) de recuperación pasiva (`10 %` cada `6 min`). */
  battleRecoveryProgress?: number;
  /** `true` si cayó KO (`0 PS`); queda bloqueado para combatir hasta completar el `100 %` (`60 min`). */
  battleIsKo?: boolean;
}

export interface SpeciesBreedingConfig {
  speciesId: number;
  breederUids: string[];
  autoRelease: boolean;
  autoReleaseShinies?: boolean;
  autoReleaseFinalStageOnly?: boolean;
  targetHabitatId: HabitatId | null;
  autoEvolveBranch: boolean;
  breedingProgress?: number;
}

export interface Egg {
  uid: string;
  speciesId: number;
  inheritedBranchId?: number;
  /** Hábitat cuya incubadora aloja este huevo (cuando `source === 'breeding'`). */
  habitatId?: HabitatId | null;
  /** Zona de Cría de origen del huevo para enrutar la cría a su cola al eclosionar. */
  breedingZoneId?: string | null;
  ivs: Ivs;
  nature: NatureId;
  /** Naturaleza efectiva aplicada por Menta de Naturaleza (solo combate; no altera herencia de cría). */
  mintNature?: NatureId;
  ability: string;
  gender: PokemonGender;
  isShiny: boolean;
  ticksRemaining: number;
  totalTicks: number;
  source: 'breeding' | 'shop' | 'visitor_gift';
  isLegendary: boolean;
}

export interface EggShopOffer {
  id: string;
  speciesId: number;
  priceMoney: number;
  priceSpecialPoints: number;
  tier: GrowthTier;
  primaryType: PokemonType;
  secondaryType: PokemonType | null;
  purchased: boolean;
}

export interface EggShopState {
  offers: EggShopOffer[];
  refreshSecondsRemaining: number;
}

export type CropId =
  | 'red_apricorn'
  | 'blue_apricorn'
  | 'black_apricorn'
  | 'oran_berry'
  | 'vital_herb';

export type CraftableItemId =
  | 'ultra_safari_ball'
  | 'calm_ball'
  | 'heavy_ball'
  | 'safari_pokeblock'
  | 'gourmet_feast'
  | 'incubator_tonic'
  | 'safari_candy';

export type EvolutionShopItemId =
  | 'piedra_fuego'
  | 'piedra_agua'
  | 'piedra_hoja'
  | 'piedra_trueno'
  | 'piedra_lunar'
  | 'piedra_solar'
  | 'piedra_dia'
  | 'piedra_noche'
  | 'piedra_hielo'
  | 'piedra_alba'
  | 'cordon_union'
  | 'roca_del_rey'
  | 'revestimiento_metalico'
  | 'mineral_negro'
  | 'manzana_acida'
  | 'manzana_dulce'
  | 'manzana_melosa'
  | 'armadura_auspiciosa'
  | 'armadura_maldita';

export type SpecialBreedingItemId =
  | 'piedra_eterna'
  | 'huevo_suerte'
  | 'campana_alivio'
  | 'amuleto_oval'
  | 'lazo_destino';

/** Objetos especiales equipables en los progenitores de una Zona de Cría (excluye `huevo_suerte`, que va en Entrenamiento). */
export type ZoneBreedingSpecialItemId = Exclude<SpecialBreedingItemId, 'huevo_suerte'>;

export type BreedingZoneItemId = EvolutionShopItemId | SpecialBreedingItemId;

export type ConsumableShopItemId = 'menta_naturaleza' | EvolutionShopItemId;

export type ShopItemId = SpecialBreedingItemId | ConsumableShopItemId;

export type ItemId = CropId | CraftableItemId;

export interface GardenPlot {
  id: number;
  unlocked: boolean;
  cropId: CropId | null;
  elapsedSeconds: number;
  growthSeconds: number;
}

export type BuffKind = 'habitat_income' | 'global_income_satisfaction';

export interface ActiveBuff {
  id: string;
  itemId: CraftableItemId;
  kind: BuffKind;
  habitatId: HabitatId | null;
  incomeMultiplier: number;
  satisfactionBonus: number;
  remainingSeconds: number;
  totalSeconds: number;
}

export type TutorialStepId =
  | 'train_starter'
  | 'expedition_caterpies'
  | 'unlock_bug_habitat'
  | 'breed_caterpies'
  | 'retrieve_starter'
  | 'first_battle'
  | 'ditto_reward'
  | 'evolution_stones';

export interface TutorialState {
  step: TutorialStepId;
  completed: boolean;
  skipped?: boolean;
  /** True una vez el jugador ha abierto/confirmado el editor de 4 ataques de su inicial. */
  starterMovesReviewed?: boolean;
  /** True una vez entregado el Ditto único del tutorial (evita duplicados). */
  dittoGranted?: boolean;
  /** True una vez aplicado el salto scriptado del inicial a Nv. 12. */
  starterBoostedToLv12?: boolean;
}

export interface SaveState {
  saveVersion: number;
  appVersion: string;
  updatedAt: string;
  /** Escala económica aplicada a `money` e historiales (1 = legacy, 10 = escala actual ×10). */
  economyScale?: number;
  money: number;
  specialPoints: number;
  satisfaction: number;
  maxIncubators?: number;
  visitorGiftProgress?: number;
  visitorCaptureProgress?: number;
  starterExpeditionPasses?: number;
  starterExpeditionPassProgress?: number;
  eggShop?: EggShopState;
  habitats: Record<HabitatId, HabitatState>;
  /** Orden personalizado de los hábitats desbloqueados (por defecto, orden de compra). */
  habitatOrder?: HabitatId[];
  pokemon: PokemonInstance[];
  eggs: Egg[];
  speciesConfigs: Record<number, SpeciesBreedingConfig>;
  unlockedHms: string[];
  discoveredSpeciesIds: number[];
  /** Especies avistadas en expediciones (pueden no haber sido capturadas todavía). */
  seenSpeciesIds?: number[];
  gardenPlots?: GardenPlot[];
  inventory?: Partial<Record<ItemId, number>>;
  activeBuffs?: ActiveBuff[];
  /** Objetos permanentes (no consumibles) desbloqueados en la Tienda (compatibilidad). */
  unlockedItems?: BreedingZoneItemId[];
  /** Cantidad de unidades permanentes compradas por objeto (1 unidad = 1 Zona de Cría a la vez). */
  ownedZoneItems?: Partial<Record<BreedingZoneItemId, number>>;
  /** Cantidad de unidades consumibles en Mochila (piedras/objetos evolutivos y Menta de Naturaleza). */
  ownedConsumableItems?: Partial<Record<ConsumableShopItemId, number>>;
  /** Flag idempotente de migración v0.97.0 (piedras consumibles ×3, objetos por progenitor y Huevo Suerte a Mochila). */
  breedingItemsV2Migrated?: boolean;
  /** `true` una vez reclamado el 2.º Ditto de recompensa al completar 4 Ligas Regionales. */
  secondDittoRewardClaimed?: boolean;
  /** Ajustes globales por defecto de las Zonas de Cría (heredados por Hábitat → Zona). */
  globalBreedingSettings?: BreedingZoneSettings;
  /** UIDs ordenados (1..6) de los Pokémon que forman el Equipo de Combate. */
  battleTeamUids?: string[];
  /** Progreso persistente de la Liga Regional (Gimnasios, Rutas, Alto Mando y Revanchas). */
  leagueProgress?: import('./battle').LeagueProgressState;
  /** Retador Diario en Combate (1 intento por fecha local YYYY-MM-DD tras la 1.ª medalla). */
  dailyChallenge?: import('./battle').DailyChallengeState;
  /** Especie del inicial de Kanto elegido al crear la partida (`1` Bulbasaur, `4` Charmander, `7` Squirtle). */
  starterSpeciesId?: 1 | 4 | 7;
  /** Estado del tutorial guiado inicial (las partidas anteriores sin este campo se consideran completadas). */
  tutorial?: TutorialState;
}

export type ImportSaveResult =
  | { ok: true; state: SaveState }
  | { ok: false; error: string };

export interface SaveRepository {
  load(): SaveState | null;
  save(state: SaveState): void;
  clear(): void;
  exportJson(state: SaveState): string;
  importJson(jsonText: string): ImportSaveResult;
}

export * from './battle';
