import type { Evs, NatureId, PokemonType } from './index';

/** Nivel competitivo fijo para el cálculo de estadísticas en todos los combates. */
export const BATTLE_FLAT_LEVEL = 50;

export type MoveCategory = 'physical' | 'special' | 'status';

/**
 * Arquetipos espaciales deterministas para el motor y la Arena 2D (Paso 81).
 */
export type MoveArchetype2D =
  | 'melee_dash'
  | 'projectile'
  | 'beam'
  | 'aoe_pulse'
  | 'buff_self'
  | 'debuff_target'
  | 'heal';

export type BattleStatusAilment =
  | 'paralysis'
  | 'burn'
  | 'poison'
  | 'bad_poison'
  | 'sleep'
  | 'freeze'
  | 'confusion'
  | 'flinch';

export type StatStageKey = 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export interface MoveStatChange {
  stat: StatStageKey;
  change: number;
  target: 'self' | 'opponent';
  chance: number;
}

export interface MoveDefinition {
  id: number;
  slug: string;
  name: string;
  type: PokemonType;
  category: MoveCategory;
  power: number | null;
  accuracy: number | null;
  pp: number;
  priority: number;
  archetype2D: MoveArchetype2D;
  ailment?: BattleStatusAilment;
  ailmentChance?: number;
  statChange?: MoveStatChange;
  /** Porcentaje de PS recuperados respecto al PS máx. del usuario (ej. 50 = 50 %). */
  healPercent?: number;
  /** Porcentaje de drenaje (+) o retroceso (-) respecto al daño infligido. */
  drainPercent?: number;
  /** Rango de golpes para movimientos multi-golpe (ej. [2, 5] o [2, 2]). */
  hits?: [number, number];
}

/** Tupla compacta `[moveId, learnLevel]` para `learnsets.json` (solo subida de nivel). */
export type LearnsetTuple = readonly [moveId: number, level: number];

export interface LearnsetEntry {
  moveId: number;
  level: number;
}

export type LeagueTrainerRole = 'intro' | 'gym_trainer' | 'gym' | 'elite4' | 'champion';

export interface LeaguePokemonSpec {
  speciesId: number;
  /** Nivel efectivo de moveset para seleccionar movimientos del learnset (combate siempre a Nv. 50). */
  moveLevel: number;
  /** Valor uniforme de los 6 IVs (0..31). */
  ivValue: number;
  /** Reparto de EVs (total ≤ 510). */
  evs: Evs;
  nature: NatureId;
  /** Opcional: si se omite, se resuelve determinísticamente con `pickDefaultMovesForSpecies`. */
  moves?: number[];
}

export interface GymPreTrainer {
  id: string;
  name: string;
  trainerClass: string;
  team: LeaguePokemonSpec[];
  rewardMoney: number;
}

export interface RouteCheckpointConfig {
  /** Identificador estable del tramo de ruta posterior al gimnasio. */
  id: string;
  routeName: string;
  /** Número de combates aleatorios de transición que frenan el acceso al siguiente gimnasio. */
  battleCount: number;
  /** Número de Pokémon por entrenador de ruta. */
  pokemonCount: number;
  moveLevel: number;
  ivValue: number;
  evTotal: number;
  rewardMoney: number;
}

export interface GymChallengeConfig {
  id: string;
  regionId: string;
  /** 1..8 dentro de la región. */
  order: number;
  name: string;
  title: string;
  cityName: string;
  specialtyType: PokemonType;
  badgeName: string;
  /** Reglas del gauntlet interno del gimnasio: sin curar ni cambiar de equipo entre entrenadores previos y el Líder. */
  allowHealBetweenBattles: false;
  allowTeamChange: false;
  allowAbandon: true;
  preTrainers: GymPreTrainer[];
  /** Equipo del Líder (siempre 6 Pokémon). */
  leaderTeam: LeaguePokemonSpec[];
  rewardMoney: number;
  rewardPe: number;
  /** Combates de transición tras ganar este gimnasio (null en el 8.º antes de la Calle Victoria / Alto Mando). */
  routeCheckpointAfter: RouteCheckpointConfig | null;
}

export interface EliteTrainerConfig {
  id: string;
  regionId: string;
  /** 1..4 para Alto Mando, 5 para Campeón. */
  order: number;
  role: 'elite4' | 'champion';
  name: string;
  title: string;
  specialtyType: PokemonType | 'Variado';
  /** Siempre 6 Pokémon. */
  team: LeaguePokemonSpec[];
  rewardMoney: number;
  rewardPe: number;
  /** Configuración para la Revancha del Alto Mando (al 100 % Pokédex regional). */
  rematchMoveLevel: number;
  rematchIvValue: number;
  rematchEvTotal: number;
  rematchRewardMoney: number;
  rematchRewardPe: number;
}

export interface IntroTrainerConfig {
  id: string;
  regionId: string;
  order: number;
  name: string;
  trainerClass: string;
  isTutorialCandidate: boolean;
  team: LeaguePokemonSpec[];
  rewardMoney: number;
}

export interface RouteTrainerArchetype {
  id: string;
  trainerClass: string;
  preferredTypes: readonly PokemonType[];
}

export interface RegionLeagueConfig {
  regionId: string;
  regionName: string;
  leagueName: string;
  /** Entrenadores introductorios antes del Gimnasio 1 (ej. tutorial sencillo en Kanto). */
  introTrainers: IntroTrainerConfig[];
  /** 8 Gimnasios con entrenadores previos y Líder de 6 Pokémon. */
  gyms: GymChallengeConfig[];
  /** Reglas del reto del Alto Mando + Campeón (5 combates seguidos sin cambiar/entrenar equipo, permitiendo curar entre combates y abandonar). */
  eliteGauntletRules: {
    isLeagueGauntlet: true;
    allowHealBetweenBattles: true;
    allowTeamChange: false;
    allowTraining: false;
    allowAbandon: true;
  };
  /** 4 miembros del Alto Mando. */
  eliteFour: EliteTrainerConfig[];
  /** Campeón regional. */
  champion: EliteTrainerConfig;
}

export type ActiveLeagueGauntletKind = 'gym' | 'elite' | 'rematch';

export interface ActiveLeagueGauntlet {
  kind: ActiveLeagueGauntletKind;
  regionId: string;
  /** En `gym`: ID del gimnasio (`kanto-gym-1`); en `elite`/`rematch`: `${regionId}-elite`. */
  targetId: string;
  /** Índice del combate actual dentro del gauntlet (0-based). */
  stepIndex: number;
  /** UIDs del equipo bloqueado durante el reto (en Alto Mando/Revancha se permite reordenar, nunca cambiar miembros ni entrenar). */
  lockedTeamUids: string[];
}

export interface RegionLeagueProgress {
  /** Entrenadores introductorios vencidos en esta región (`0..introTrainers.length`). */
  introClearedCount: number;
  /** Medallas de gimnasio obtenidas en esta región (`0..8`). */
  badgesEarned: number;
  /** Combates de ruta superados en el `routeCheckpointAfter` del último gimnasio ganado. */
  routeBattlesCleared: number;
  /** `true` tras superar el Alto Mando + Campeón de esta región (desbloquea la región siguiente). */
  championCleared: boolean;
  /** Número de Revanchas del Alto Mando completadas en esta región. */
  rematchClears: number;
}

export interface LeagueProgressState {
  byRegion: Record<string, RegionLeagueProgress>;
  activeGauntlet: ActiveLeagueGauntlet | null;
  /** Regiones ya abiertas por Pokédex 100 % en partidas anteriores al Paso 82 (migración única). */
  legacyUnlockedRegions?: string[];
}

export type DailyChallengeTier = 'normal' | 'elite';

export type DailyChallengeStatus = 'pending' | 'in_progress' | 'won' | 'lost' | 'declined';

export type DailyChallengeRewardKind =
  | 'new_species'
  | 'missing_gender'
  | 'evolution_item'
  | 'special_item'
  | 'mint_pack'
  | 'currency_pack';

export interface DailyChallengeRewardSummary {
  kind: DailyChallengeRewardKind;
  money: number;
  pe: number;
  pokemonSpeciesId?: number;
  pokemonName?: string;
  pokemonSlug?: string;
  pokemonGender?: 'M' | 'F' | null;
  pokemonUid?: string;
  itemId?: import('./index').ShopItemId;
  itemName?: string;
  isSpecialItem?: boolean;
}

export interface DailyChallengeState {
  /** Fecha local `YYYY-MM-DD` a la que corresponde este retador. */
  dateKey: string;
  tier: DailyChallengeTier;
  status: DailyChallengeStatus;
  seed: number;
  trainerName: string;
  trainerTitle: string;
  archetypeLabel: string;
  specialtyType: PokemonType | 'Variado';
  aiDifficulty: number;
  team: LeaguePokemonSpec[];
  /** Resumen orientativo mostrado antes de aceptar (sin spoilear especie exacta ni 1 %). */
  potentialRewardHint: string;
  /** Recompensa real otorgada al ganar (solo cuando `status === 'won'`). */
  grantedReward?: DailyChallengeRewardSummary | null;
}
