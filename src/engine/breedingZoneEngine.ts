import { getHabitatDisplayName, HABITATS, HABITAT_MAP } from '../data/habitats';
import {
  getBreedingItemById,
  isEvolutionShopItemId,
  isSpecialBreedingItemId,
  isZoneBreedingSpecialItemId,
} from '../data/items';
import {
  isEffectiveFinalStage,
  isSpeciesRegionUnlocked,
} from '../data/regions';
import {
  areSpeciesCrossBreedable,
  getCrossSpeciesBreedingPair,
  getEvolutionStageIndex,
  getLineGrowthTier,
  getSpeciesById,
  getSpeciesGenderMode,
  getSpeciesGroupId,
  isBabySpecies,
} from '../data/speciesCatalog';
import {
  NATURES,
  type BreedingZoneItemId,
  type BreedingZoneSettings,
  type BreedingZoneState,
  type BreedingZoneSupplySource,
  type Egg,
  type EvolutionShopItemId,
  type HabitatId,
  type HabitatState,
  type LeagueProgressState,
  type NatureId,
  type PokemonGender,
  type PokemonInstance,
  type SaveState,
  type SpecialBreedingItemId,
  type Species,
  type ZoneBreedingSpecialItemId,
} from '../types';
import {
  BREEDING_AFFINITY_RATIO,
  BREEDING_CYCLE_SECONDS,
  BREEDING_PRODUCTION_RATIO,
  BREEDING_ZONE_UNLOCK_COSTS,
  HABITAT_EVOLUTION_RULES,
  INCUBATORS_PER_BREEDING_ZONE,
  INCUBATOR_UNLOCK_COSTS,
  INITIAL_BREEDING_ZONES_PER_HABITAT,
  INITIAL_INCUBATORS_PER_HABITAT,
  ITEM_EVOLUTION_RULES,
  MAX_BACKLOG_PER_GROUP,
  MAX_BATTLE_TEAM_SIZE,
  MAX_BREEDERS_PER_SPECIES,
  MAX_BREEDING_ZONES_BY_LEVEL,
  MAX_INCUBATORS_BY_LEVEL,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
  type ActionResult,
  type ItemEvolutionRule,
  type ItemEvolutionRuleEntry,
} from './constants';
import { calculateVisitorCaptureReward } from './economyEngine';
import {
  addPokemonToBattleTeam,
  evictSoloDittoFromBreedingZones,
  getBattleTeamUids,
  isPokemonInBattleTeam,
  isPokemonProtectedFromHabitat,
  replaceOrDetachBattleTeamMember,
} from './teamEngine';
import {
  areBreedersCompatible,
  getCompatibleHabitatIds,
  getOrderedUnlockedHabitatIds,
  getPokemonGroupId,
  isPokemonProtectedLineageBackup,
  isSpeciesCompatibleWithHabitat,
  type BreederUpgradeInfo,
  type NewPokemonRouteOutcome,
} from './habitatEngine';
import {
  calculateGeneticScore,
  comparePokemonQualityDesc,
  comparePokemonQualityForZoneDesc,
  evaluateBreedingTargetMatch,
  isCandidateBetterBreederForZone,
  isPerfectPokemon,
  type BreedingZoneTargets,
} from './pokemonFactory';

export const DEFAULT_BREEDING_ZONE_SETTINGS: Readonly<BreedingZoneSettings> = {
  autoRelease: false,
  autoReleaseShinies: false,
  autoReleaseFinalStageOnly: false,
  autoReleaseKeepUpgrades: true,
  autoReplaceBreeders: false,
  reserveBestForTeam: false,
  prioritizeTeamOverBreeders: false,
};

export function normalizeBreedingZoneSettings(
  partial?: Partial<BreedingZoneSettings> | null,
): BreedingZoneSettings {
  const reserveBestForTeam =
    partial?.reserveBestForTeam ?? Boolean(DEFAULT_BREEDING_ZONE_SETTINGS.reserveBestForTeam);
  return {
    autoRelease: partial?.autoRelease ?? DEFAULT_BREEDING_ZONE_SETTINGS.autoRelease,
    autoReleaseShinies:
      partial?.autoReleaseShinies ?? DEFAULT_BREEDING_ZONE_SETTINGS.autoReleaseShinies,
    autoReleaseFinalStageOnly: false,
    autoReleaseKeepUpgrades:
      partial?.autoReleaseKeepUpgrades ?? DEFAULT_BREEDING_ZONE_SETTINGS.autoReleaseKeepUpgrades,
    autoReplaceBreeders:
      partial?.autoReplaceBreeders ?? DEFAULT_BREEDING_ZONE_SETTINGS.autoReplaceBreeders,
    reserveBestForTeam,
    prioritizeTeamOverBreeders:
      reserveBestForTeam && Boolean(partial?.prioritizeTeamOverBreeders),
  };
}

export function getGlobalBreedingSettings(state: SaveState): BreedingZoneSettings {
  return normalizeBreedingZoneSettings(state.globalBreedingSettings);
}

export function getHabitatEffectiveBreedingSettings(
  state: SaveState,
  habitatId: HabitatId,
): { settings: BreedingZoneSettings; isCustom: boolean } {
  const habitat = state.habitats[habitatId];
  if (habitat?.breedingSettingsOverride) {
    return {
      settings: normalizeBreedingZoneSettings(habitat.breedingSettingsOverride),
      isCustom: true,
    };
  }
  return {
    settings: getGlobalBreedingSettings(state),
    isCustom: false,
  };
}

/**
 * Determina si una Zona de Cría usa ajustes personalizados propios o hereda de Hábitat → Global.
 * En partidas previas al Paso 64 (`useCustomSettings === undefined`), cualquier zona que difiera
 * del default inicial conserva automáticamente `true` para no pisar ajustes previos del jugador.
 */
export function isZoneUsingCustomSettings(zone: BreedingZoneState): boolean {
  if (zone.useCustomSettings !== undefined) {
    return zone.useCustomSettings;
  }
  return (
    zone.autoRelease !== DEFAULT_BREEDING_ZONE_SETTINGS.autoRelease ||
    zone.autoReleaseShinies !== DEFAULT_BREEDING_ZONE_SETTINGS.autoReleaseShinies ||
    (zone.autoReleaseKeepUpgrades ?? true) !==
      DEFAULT_BREEDING_ZONE_SETTINGS.autoReleaseKeepUpgrades ||
    Boolean(zone.autoReplaceBreeders) !== DEFAULT_BREEDING_ZONE_SETTINGS.autoReplaceBreeders ||
    Boolean(zone.reserveBestForTeam) !== Boolean(DEFAULT_BREEDING_ZONE_SETTINGS.reserveBestForTeam) ||
    Boolean(zone.prioritizeTeamOverBreeders) !==
      Boolean(DEFAULT_BREEDING_ZONE_SETTINGS.prioritizeTeamOverBreeders)
  );
}

export type EffectiveSettingsSource = 'zone' | 'habitat' | 'global';

export function resolveEffectiveZoneSettings(
  state: SaveState,
  habitatId: HabitatId,
  zone: BreedingZoneState,
): { settings: BreedingZoneSettings; source: EffectiveSettingsSource } {
  if (isZoneUsingCustomSettings(zone)) {
    return {
      settings: normalizeBreedingZoneSettings(zone),
      source: 'zone',
    };
  }
  const hab = getHabitatEffectiveBreedingSettings(state, habitatId);
  return {
    settings: hab.settings,
    source: hab.isCustom ? 'habitat' : 'global',
  };
}

export function makeDefaultBreedingZone(habitatId: HabitatId, index: number): BreedingZoneState {
  return {
    id: `${habitatId}-zone-${index}`,
    groupId: null,
    supplySource: null,
    breederUids: [],
    queueUids: [],
    breedingProgress: 0,
    affinityEstablished: false,
    useCustomSettings: false,
    autoRelease: false,
    autoReleaseShinies: false,
    autoReleaseFinalStageOnly: false,
    autoReleaseKeepUpgrades: true,
    autoReplaceBreeders: false,
    targetNature: null,
    targetAbility: null,
    slotSpecialItems: [null, null],
    breederSpecialItems: {},
    equippedEvolutionItemId: null,
    equippedSpecialItemId: null,
    equippedItemId: null,
  };
}

/**
 * Organiza los progenitores actuales de una Zona de Cría en sus 2 slots fijos:
 * - Slot `0` (izquierda): `♂`, sin género, o `Ditto` si la derecha está ocupada por `♀`.
 * - Slot `1` (derecha): `♀`, o `Ditto` si la izquierda es `♂`/sin género/vacía.
 */
export function resolveZoneBreederSlots(
  breeders: readonly PokemonInstance[],
): {
  leftBreeder: PokemonInstance | null;
  rightBreeder: PokemonInstance | null;
  dittoIsLeft: boolean;
  dittoIsRight: boolean;
} {
  const male = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M') ?? null;
  const female = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F') ?? null;
  const genderless =
    breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null) ?? null;
  const ditto = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto) ?? null;

  if (genderless) {
    return {
      leftBreeder: genderless,
      rightBreeder: ditto,
      dittoIsLeft: false,
      dittoIsRight: Boolean(ditto),
    };
  }
  if (male && female) {
    return { leftBreeder: male, rightBreeder: female, dittoIsLeft: false, dittoIsRight: false };
  }
  if (male && ditto) {
    return { leftBreeder: male, rightBreeder: ditto, dittoIsLeft: false, dittoIsRight: true };
  }
  if (female && ditto) {
    return { leftBreeder: ditto, rightBreeder: female, dittoIsLeft: true, dittoIsRight: false };
  }
  if (male) {
    return { leftBreeder: male, rightBreeder: null, dittoIsLeft: false, dittoIsRight: false };
  }
  if (female) {
    return { leftBreeder: null, rightBreeder: female, dittoIsLeft: false, dittoIsRight: false };
  }
  if (ditto) {
    return { leftBreeder: null, rightBreeder: ditto, dittoIsLeft: false, dittoIsRight: true };
  }
  return { leftBreeder: null, rightBreeder: null, dittoIsLeft: false, dittoIsRight: false };
}

/** Devuelve el índice de slot (`0` izq / `1` der) que ocupa `breederUid`, o `null` si no está en la pareja. */
export function getBreederSlotIndex(
  zone: Pick<BreedingZoneState, 'breederUids'>,
  pokemonList: readonly PokemonInstance[],
  breederUid: string,
): 0 | 1 | null {
  if (!zone.breederUids.includes(breederUid)) return null;
  const byUid = new Map(pokemonList.map((p) => [p.uid, p]));
  const breeders = zone.breederUids
    .map((uid) => byUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));
  const { leftBreeder, rightBreeder } = resolveZoneBreederSlots(breeders);
  if (leftBreeder?.uid === breederUid) return 0;
  if (rightBreeder?.uid === breederUid) return 1;
  return zone.breederUids[0] === breederUid ? 0 : 1;
}

/**
 * Devuelve la tupla `[slot0, slot1]` de objetos especiales equipados en los 2 slots de progenitores.
 * Solo se vacía al vaciar la Zona de Cría; si un progenitor sale dejando el slot vacío, el objeto permanece.
 */
export function getZoneSlotSpecialItems(
  zone:
    | Pick<
        BreedingZoneState,
        | 'breederUids'
        | 'slotSpecialItems'
        | 'breederSpecialItems'
        | 'equippedSpecialItemId'
        | 'equippedItemId'
      >
    | null
    | undefined,
): [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null] {
  if (!zone) return [null, null];
  if (Array.isArray(zone.slotSpecialItems)) {
    const s0 = isZoneBreedingSpecialItemId(zone.slotSpecialItems[0])
      ? zone.slotSpecialItems[0]
      : null;
    const s1 = isZoneBreedingSpecialItemId(zone.slotSpecialItems[1])
      ? zone.slotSpecialItems[1]
      : null;
    return [s0, s1];
  }
  if (zone.breederSpecialItems) {
    const vals = Object.values(zone.breederSpecialItems).filter(
      (v): v is ZoneBreedingSpecialItemId => isZoneBreedingSpecialItemId(v),
    );
    return [vals[0] ?? null, vals[1] ?? null];
  }
  const legacy =
    zone.equippedSpecialItemId !== undefined
      ? zone.equippedSpecialItemId
      : isSpecialBreedingItemId(zone.equippedItemId)
        ? zone.equippedItemId
        : null;
  if (isZoneBreedingSpecialItemId(legacy)) {
    return [legacy, null];
  }
  return [null, null];
}

/**
 * Devuelve el objeto evolutivo legacy equipado en la Zona de Cría (solo para lectura en migración v0.97).
 * En v0.97+ las piedras evolutivas son consumibles y no se equipan en Zonas de Cría.
 */
export function getZoneEquippedEvolutionItemId(
  zone: Pick<BreedingZoneState, 'equippedEvolutionItemId' | 'equippedItemId'> | null | undefined,
): EvolutionShopItemId | null {
  if (!zone) return null;
  if (zone.equippedEvolutionItemId !== undefined) {
    return zone.equippedEvolutionItemId ?? null;
  }
  return isEvolutionShopItemId(zone.equippedItemId) ? zone.equippedItemId : null;
}

/**
 * Devuelve el objeto especial equipado en un progenitor concreto (`breederUid`) de la Zona de Cría.
 * Si se pasa `pokemonList`, resuelve el slot real (`0` izq / `1` der); si no, usa el índice en `breederUids`.
 */
export function getBreederEquippedSpecialItemId(
  zone:
    | Pick<
        BreedingZoneState,
        | 'breederUids'
        | 'slotSpecialItems'
        | 'breederSpecialItems'
        | 'equippedSpecialItemId'
        | 'equippedItemId'
      >
    | null
    | undefined,
  breederUid: string | null | undefined,
  pokemonList?: readonly PokemonInstance[],
): ZoneBreedingSpecialItemId | null {
  if (!zone || !breederUid) return null;
  if (!zone.breederUids.includes(breederUid)) return null;
  const slots = getZoneSlotSpecialItems(zone);
  if (pokemonList) {
    const idx = getBreederSlotIndex(zone, pokemonList, breederUid);
    return idx !== null ? slots[idx] : null;
  }
  const byMap = zone.breederSpecialItems?.[breederUid];
  if (isZoneBreedingSpecialItemId(byMap)) return byMap;
  const rawIdx = zone.breederUids.indexOf(breederUid);
  return rawIdx === 0 ? slots[0] : rawIdx === 1 ? slots[1] : null;
}

/**
 * Devuelve la lista de objetos especiales actualmente equipados en los 2 slots de una Zona de Cría.
 */
export function getZoneEquippedSpecialItemIds(
  zone:
    | Pick<
        BreedingZoneState,
        | 'breederUids'
        | 'slotSpecialItems'
        | 'breederSpecialItems'
        | 'equippedSpecialItemId'
        | 'equippedItemId'
      >
    | null
    | undefined,
): ZoneBreedingSpecialItemId[] {
  const [s0, s1] = getZoneSlotSpecialItems(zone);
  const result: ZoneBreedingSpecialItemId[] = [];
  if (s0) result.push(s0);
  if (s1) result.push(s1);
  return result;
}

/** Comprueba si alguno de los 2 slots de la Zona de Cría lleva equipado `itemId`. */
export function zoneHasEquippedSpecialItem(
  zone:
    | Pick<
        BreedingZoneState,
        | 'breederUids'
        | 'slotSpecialItems'
        | 'breederSpecialItems'
        | 'equippedSpecialItemId'
        | 'equippedItemId'
      >
    | null
    | undefined,
  itemId: ZoneBreedingSpecialItemId,
): boolean {
  return getZoneEquippedSpecialItemIds(zone).includes(itemId);
}

/** Devuelve el primer objeto especial de cría equipado en la Zona de Cría (compatibilidad). */
export function getZoneEquippedSpecialItemId(
  zone:
    | Pick<
        BreedingZoneState,
        | 'breederUids'
        | 'slotSpecialItems'
        | 'breederSpecialItems'
        | 'equippedSpecialItemId'
        | 'equippedItemId'
      >
    | null
    | undefined,
): SpecialBreedingItemId | null {
  if (!zone) return null;
  const fromSlots = getZoneEquippedSpecialItemIds(zone);
  if (fromSlots.length > 0) return fromSlots[0];
  if (zone.equippedSpecialItemId !== undefined) {
    return zone.equippedSpecialItemId ?? null;
  }
  return isSpecialBreedingItemId(zone.equippedItemId) ? zone.equippedItemId : null;
}

/**
 * Resuelve la especie objetivo efectiva de una Zona de Cría para listar sus habilidades objetivo
 * y proyectar las habilidades de pre-evoluciones:
 * 1. Si el grupo ya es una etapa final, devuelve esa especie.
 * 2. Si es una pre-evolución con evolución determinada por objeto evolutivo o entorno del hábitat
 *    (ej. Eevee en Fuego -> Flareon), devuelve esa evolución prevista.
 * 3. En caso contrario, devuelve `groupSpecies`.
 */
export function resolveZoneTargetSpecies(
  zone: Pick<BreedingZoneState, 'groupId' | 'equippedEvolutionItemId' | 'equippedItemId'>,
  habitatId: HabitatId,
): Species | null {
  if (zone.groupId === null) return null;
  const groupSpecies = getSpeciesById(zone.groupId);
  if (!groupSpecies) return null;

  if (!groupSpecies.isFinalStage) {
    const equippedEvo = getZoneEquippedEvolutionItemId(zone);
    const itemTargetId = getItemEvolutionTarget(groupSpecies.id, equippedEvo, undefined, habitatId);
    if (itemTargetId !== null) {
      const targetSp = getSpeciesById(itemTargetId);
      if (targetSp) return targetSp;
    }
    const habitatTargetId = getHabitatEvolutionTarget(groupSpecies.id, habitatId);
    if (habitatTargetId !== null) {
      const targetSp = getSpeciesById(habitatTargetId);
      if (targetSp) return targetSp;
    }
  }

  return groupSpecies;
}

/**
 * Construye el descriptor de objetivos estratégicos (`targetNature`, `targetAbility`, `targetSpecies`)
 * de una Zona de Cría. Si `targetAbility` ya no existe en `targetSpecies` (p. ej. al cambiar de piedra),
 * se ignora de forma segura.
 */
export function getZoneBreedingTargets(
  zone: Pick<
    BreedingZoneState,
    'groupId' | 'equippedEvolutionItemId' | 'equippedItemId' | 'targetNature' | 'targetAbility'
  >,
  habitatId: HabitatId,
): BreedingZoneTargets {
  const targetSpecies = resolveZoneTargetSpecies(zone, habitatId);
  const rawAbility = zone.targetAbility ?? null;
  const validAbility =
    rawAbility && targetSpecies && targetSpecies.abilities.includes(rawAbility) ? rawAbility : null;
  return {
    targetNature: zone.targetNature ?? null,
    targetAbility: validAbility,
    targetSpecies,
  };
}

export function getHabitatBreedingZones(habitat: HabitatState): BreedingZoneState[] {
  if (Array.isArray(habitat.breedingZones) && habitat.breedingZones.length > 0) {
    return habitat.breedingZones;
  }
  return Array.from({ length: INITIAL_BREEDING_ZONES_PER_HABITAT }, (_, idx) =>
    makeDefaultBreedingZone(habitat.id, idx + 1),
  );
}

export function getHabitatIncubatorCount(habitat: HabitatState): number {
  return Math.max(
    INITIAL_INCUBATORS_PER_HABITAT,
    habitat.incubatorCount ?? INITIAL_INCUBATORS_PER_HABITAT,
  );
}

export function getMaxBreedingZonesForLevel(level: number): number {
  const idx = Math.max(0, Math.min(MAX_BREEDING_ZONES_BY_LEVEL.length - 1, Math.floor(level) - 1));
  return MAX_BREEDING_ZONES_BY_LEVEL[idx];
}

export function getMaxIncubatorsForLevel(level: number): number {
  const idx = Math.max(0, Math.min(MAX_INCUBATORS_BY_LEVEL.length - 1, Math.floor(level) - 1));
  return MAX_INCUBATORS_BY_LEVEL[idx];
}

export function getNextBreedingZoneCost(habitat: HabitatState): number | null {
  const current = getHabitatBreedingZones(habitat).length;
  const maxForLevel = getMaxBreedingZonesForLevel(habitat.level);
  if (current >= maxForLevel) return null;
  const costIdx = current - INITIAL_BREEDING_ZONES_PER_HABITAT;
  if (costIdx < 0 || costIdx >= BREEDING_ZONE_UNLOCK_COSTS.length) return null;
  return BREEDING_ZONE_UNLOCK_COSTS[costIdx];
}

export function getNextIncubatorCost(habitat: HabitatState): number | null {
  const current = getHabitatIncubatorCount(habitat);
  const maxForLevel = getMaxIncubatorsForLevel(habitat.level);
  if (current >= maxForLevel) return null;
  const costIdx = current - INITIAL_INCUBATORS_PER_HABITAT;
  if (costIdx < 0 || costIdx >= INCUBATOR_UNLOCK_COSTS.length) return null;
  return INCUBATOR_UNLOCK_COSTS[costIdx];
}

export function getHabitatBreedingEggs(state: SaveState, habitatId: HabitatId): Egg[] {
  return state.eggs.filter((egg) => egg.source === 'breeding' && egg.habitatId === habitatId);
}

/** Devuelve los huevos en incubación pertenecientes a una Zona de Cría concreta (máx. 2 fijas). */
export function getBreedingZoneEggs(state: SaveState, zoneId: string): Egg[] {
  return state.eggs.filter((egg) => egg.source === 'breeding' && egg.breedingZoneId === zoneId);
}

/**
 * Devuelve el ID de la evolución determinada por el entorno del hábitat, o `null`
 * si `speciesId` no tiene evolución por entorno en `habitatId`.
 */
export function getHabitatEvolutionTarget(
  speciesId: number,
  habitatId: HabitatId | null | undefined,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): number | null {
  if (!habitatId) return null;
  const rules = HABITAT_EVOLUTION_RULES[speciesId];
  if (!rules) return null;
  const targetId = rules[habitatId] ?? null;
  if (
    targetId !== null &&
    discoveredSpeciesIds &&
    !isSpeciesRegionUnlocked(targetId, discoveredSpeciesIds, leagueProgress)
  ) {
    return null;
  }
  return targetId;
}

export interface HabitatEvolutionPreview {
  targetSpeciesId: number;
  targetName: string;
  isDiscovered: boolean;
  source?: 'habitat' | 'item';
  itemName?: string;
}

export function normalizeItemEvolutionRules(
  entry: ItemEvolutionRuleEntry | undefined,
): readonly ItemEvolutionRule[] {
  if (!entry) return [];
  return Array.isArray(entry) ? entry : [entry as ItemEvolutionRule];
}

/**
 * Devuelve el ID de la evolución determinada por un objeto permanente equipado en la Zona de Cría,
 * o `null` si no aplica (por especie, género, hábitat o si la especie destino no está activa en catálogo).
 */
export function getItemEvolutionTarget(
  speciesId: number,
  equippedItemId: BreedingZoneItemId | null | undefined,
  gender?: PokemonGender,
  habitatId?: HabitatId | null,
  rulesTable: Readonly<
    Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRuleEntry>>>>
  > = ITEM_EVOLUTION_RULES,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): number | null {
  if (!equippedItemId) return null;
  const speciesRules = rulesTable[speciesId];
  if (!speciesRules) return null;
  const rules = normalizeItemEvolutionRules(speciesRules[equippedItemId]);
  if (rules.length === 0) return null;

  // Primero evaluamos reglas con `requiredHabitatId` específico (ej. Pikachu + Piedratrueno en Psíquico -> Raichu Alola)
  for (const rule of rules) {
    if (!rule.requiredHabitatId) continue;
    if (rule.requiredHabitatId !== habitatId) continue;
    if (rule.requiredGender && gender !== rule.requiredGender) continue;
    if (!getSpeciesById(rule.targetSpeciesId)) continue;
    if (
      discoveredSpeciesIds &&
      !isSpeciesRegionUnlocked(rule.targetSpeciesId, discoveredSpeciesIds, leagueProgress)
    ) {
      continue;
    }
    return rule.targetSpeciesId;
  }

  // Después reglas generales sin hábitat específico
  for (const rule of rules) {
    if (rule.requiredHabitatId) continue;
    if (rule.requiredGender && gender !== rule.requiredGender) continue;
    if (!getSpeciesById(rule.targetSpeciesId)) continue;
    if (
      discoveredSpeciesIds &&
      !isSpeciesRegionUnlocked(rule.targetSpeciesId, discoveredSpeciesIds, leagueProgress)
    ) {
      continue;
    }
    return rule.targetSpeciesId;
  }

  return null;
}

/**
 * Devuelve la vista previa sin spoilers de la evolución en una Zona de Cría,
 * respetando la prioridad explícita: objeto evolutivo equipado > entorno del hábitat,
 * y ocultando evoluciones de regiones aún bloqueadas.
 */
export function getZoneEvolutionPreview(
  speciesId: number,
  habitatId: HabitatId | null | undefined,
  equippedItemId: BreedingZoneItemId | null | undefined,
  discoveredSpeciesIds: readonly number[],
  gender?: PokemonGender,
): HabitatEvolutionPreview | null {
  const itemTargetId = getItemEvolutionTarget(
    speciesId,
    equippedItemId,
    gender,
    habitatId,
    ITEM_EVOLUTION_RULES,
    discoveredSpeciesIds,
  );
  if (itemTargetId !== null) {
    const targetSpecies = getSpeciesById(itemTargetId);
    if (targetSpecies) {
      return {
        targetSpeciesId: itemTargetId,
        targetName: targetSpecies.name,
        isDiscovered: discoveredSpeciesIds.includes(itemTargetId),
        source: 'item',
        itemName: getBreedingItemById(equippedItemId)?.name,
      };
    }
  }

  const habitatPreview = getHabitatEvolutionPreview(speciesId, habitatId, discoveredSpeciesIds);
  if (habitatPreview) {
    return {
      ...habitatPreview,
      source: 'habitat',
    };
  }

  return null;
}

export interface ZoneMissingEvolutionItemWarning {
  requiredItemIds: EvolutionShopItemId[];
  requiredItemNames: string[];
  message: string;
}

/**
 * Detecta si una Zona de Cría requiere un objeto evolutivo que NO está equipado para que sus
 * crías alcancen la última etapa evolutiva (útil para avisar al activar `autoReleaseFinalStageOnly`,
 * p. ej. Growlithe -> Arcanine sin Piedra Fuego).
 */
export function getZoneMissingEvolutionItemWarning(
  zone: Pick<BreedingZoneState, 'groupId' | 'equippedEvolutionItemId' | 'equippedItemId'>,
  habitatId: HabitatId,
): ZoneMissingEvolutionItemWarning | null {
  if (zone.groupId === null) return null;
  const groupSpecies = getSpeciesById(zone.groupId);
  if (!groupSpecies) return null;

  const equippedEvo = getZoneEquippedEvolutionItemId(zone);
  const startId = groupSpecies.baseStageId;
  const visited = new Set<number>();
  const queue: number[] = [startId];
  const requiredForTarget = new Set<EvolutionShopItemId>();

  const canReach = (fromId: number, targetId: number, seen: Set<number> = new Set()): boolean => {
    if (fromId === targetId) return true;
    if (seen.has(fromId)) return false;
    seen.add(fromId);
    const sp = getSpeciesById(fromId);
    if (!sp) return false;
    return sp.evolvesTo.some((e) => canReach(e.id, targetId, seen));
  };

  while (queue.length > 0) {
    const currId = queue.shift()!;
    if (visited.has(currId)) continue;
    visited.add(currId);

    const sp = getSpeciesById(currId);
    if (!sp || sp.evolvesTo.length === 0) continue;

    const itemRules = ITEM_EVOLUTION_RULES[sp.id];
    if (itemRules) {
      for (const evo of sp.evolvesTo) {
        // Si el grupo es una etapa final concreta, comprobamos solo las ramas que llevan a ese grupo
        if (groupSpecies.isFinalStage && !canReach(evo.id, groupSpecies.id)) {
          continue;
        }
        for (const [itemId, entry] of Object.entries(itemRules) as Array<
          [EvolutionShopItemId, ItemEvolutionRuleEntry]
        >) {
          const rules = normalizeItemEvolutionRules(entry);
          for (const rule of rules) {
            if (rule.targetSpeciesId !== evo.id) continue;
            if (rule.requiredHabitatId && rule.requiredHabitatId !== habitatId) continue;
            requiredForTarget.add(itemId);
          }
        }
      }
    }

    for (const evo of sp.evolvesTo) {
      if (!groupSpecies.isFinalStage || canReach(evo.id, groupSpecies.id)) {
        queue.push(evo.id);
      }
    }
  }

  if (requiredForTarget.size === 0) return null;
  if (equippedEvo && requiredForTarget.has(equippedEvo)) return null;

  const requiredItemIds = Array.from(requiredForTarget);
  const requiredItemNames = requiredItemIds.map(
    (id) => getBreedingItemById(id)?.name ?? id,
  );
  const itemsText =
    requiredItemNames.length === 1
      ? requiredItemNames[0]
      : `${requiredItemNames.slice(0, -1).join(', ')} o ${requiredItemNames[requiredItemNames.length - 1]}`;

  return {
    requiredItemIds,
    requiredItemNames,
    message: `Esta línea necesita ${itemsText} en el Slot Evolutivo para alcanzar su etapa final. Sin ese objeto equipado, las crías esperarán en la cola sin soltarse.`,
  };
}

/**
 * Devuelve la vista previa sin spoilers de la evolución por entorno para una especie
 * dentro de un hábitat concreto (ej. Eevee en Agua -> `?` o `Vaporeon`).
 */
export function getHabitatEvolutionPreview(
  speciesId: number,
  habitatId: HabitatId | null | undefined,
  discoveredSpeciesIds: readonly number[],
): HabitatEvolutionPreview | null {
  const targetId = getHabitatEvolutionTarget(speciesId, habitatId, discoveredSpeciesIds);
  if (targetId === null) return null;
  const targetSpecies = getSpeciesById(targetId);
  if (!targetSpecies) return null;
  return {
    targetSpeciesId: targetId,
    targetName: targetSpecies.name,
    isDiscovered: discoveredSpeciesIds.includes(targetId),
  };
}

/**
 * Comprueba si `speciesId` puede alojarse/criarse en la Zona de Cría de `habitatId`:
 * - Directamente si es compatible con el hábitat.
 * - Si tiene una regla de evolución por entorno en `habitatId` desbloqueada por región.
 * - Si alguna de sus evoluciones alcanzables (respetando región desbloqueada si se pasa
 *   `discoveredSpeciesIds`) es compatible con `habitatId` (ej. Charmander en Volador,
 *   Eevee en Agua/Eléctrico/Fuego en Kanto, pero NO en Hada hasta desbloquear Kalos/Sylveon).
 */
export function isSpeciesCompatibleWithHabitatBreeding(
  speciesId: number,
  habitatId: HabitatId,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
  visited: Set<number> = new Set(),
): boolean {
  if (visited.has(speciesId)) return false;
  visited.add(speciesId);

  const species = getSpeciesById(speciesId);
  if (!species || species.isDitto) return false;

  if (isSpeciesCompatibleWithHabitat(speciesId, habitatId)) {
    return true;
  }

  if (getHabitatEvolutionTarget(speciesId, habitatId, discoveredSpeciesIds, leagueProgress) !== null) {
    return true;
  }

  for (const evo of species.evolvesTo) {
    if (
      discoveredSpeciesIds &&
      !isSpeciesRegionUnlocked(evo.id, discoveredSpeciesIds, leagueProgress)
    ) {
      continue;
    }
    if (
      isSpeciesCompatibleWithHabitatBreeding(
        evo.id,
        habitatId,
        discoveredSpeciesIds,
        leagueProgress,
        visited,
      )
    ) {
      return true;
    }
  }

  return false;
}

export function getCompatibleBreedingHabitatIds(
  speciesId: number,
  discoveredSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): HabitatId[] {
  const result: HabitatId[] = [];
  for (const habitat of HABITATS) {
    if (
      isSpeciesCompatibleWithHabitatBreeding(
        speciesId,
        habitat.id,
        discoveredSpeciesIds,
        leagueProgress,
      )
    ) {
      result.push(habitat.id);
    }
  }
  return result;
}

export function findBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): BreedingZoneState | undefined {
  const habitat = state.habitats[habitatId];
  if (!habitat) return undefined;
  return getHabitatBreedingZones(habitat).find((z) => z.id === zoneId);
}

export function findPokemonBreedingZone(
  state: SaveState,
  pokemonUid: string,
): { habitatId: HabitatId; zone: BreedingZoneState; role: 'breeder' | 'queue' } | null {
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const zones = getHabitatBreedingZones(state.habitats[hId]);
    for (const zone of zones) {
      if (zone.breederUids.includes(pokemonUid)) {
        return { habitatId: hId, zone, role: 'breeder' };
      }
      if (zone.queueUids.includes(pokemonUid)) {
        return { habitatId: hId, zone, role: 'queue' };
      }
    }
  }
  return null;
}

export function findBreedingZonesForGroup(
  state: SaveState,
  groupId: number,
): Array<{ habitatId: HabitatId; zone: BreedingZoneState }> {
  const result: Array<{ habitatId: HabitatId; zone: BreedingZoneState }> = [];
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const zones = getHabitatBreedingZones(state.habitats[hId]);
    for (const zone of zones) {
      if (zone.groupId === groupId) {
        result.push({ habitatId: hId, zone });
      }
    }
  }
  return result;
}

export function computeBreedingPairKey(breederUids: readonly string[]): string | undefined {
  if (breederUids.length !== 2) return undefined;
  return [...breederUids].sort().join('|');
}

function updateHabitatZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  updater: (zone: BreedingZoneState) => BreedingZoneState,
): SaveState {
  const habitat = state.habitats[habitatId];
  if (!habitat) return state;
  const zones = getHabitatBreedingZones(habitat);
  const nextZones = zones.map((z) => (z.id === zoneId ? updater(z) : z));
  return {
    ...state,
    habitats: {
      ...state.habitats,
      [habitatId]: {
        ...habitat,
        breedingZones: nextZones,
      },
    },
  };
}

/**
 * Elimina un Pokémon de cualquier hábitat, zona de cría (pareja o cola) o config legacy.
 */
export function detachPokemonFromAllZonesAndHabitats(
  state: SaveState,
  pokemonUid: string,
): SaveState {
  let habitatsChanged = false;
  let anyZoneReset = false;
  const nextHabitats = { ...state.habitats };

  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const habitat = state.habitats[hId];
    let hChanged = false;
    let nextPokemonUids = habitat.pokemonUids;
    if (habitat.pokemonUids.includes(pokemonUid)) {
      nextPokemonUids = habitat.pokemonUids.filter((uid) => uid !== pokemonUid);
      hChanged = true;
    }

    const zones = getHabitatBreedingZones(habitat);
    let zonesChanged = false;
    let habitatZoneReset = false;
    const nextZones = zones.map((zone) => {
      const inBreeders = zone.breederUids.includes(pokemonUid);
      const inQueue = zone.queueUids.includes(pokemonUid);
      const isTeamCandidate = zone.teamCandidateUid === pokemonUid;
      if (!inBreeders && !inQueue && !isTeamCandidate) return zone;
      zonesChanged = true;
      const nextBreederUids = inBreeders
        ? zone.breederUids.filter((uid) => uid !== pokemonUid)
        : zone.breederUids;
      const nextQueueUids = inQueue
        ? zone.queueUids.filter((uid) => uid !== pokemonUid)
        : zone.queueUids;
      const nextTeamCandidateUid = isTeamCandidate ? null : (zone.teamCandidateUid ?? null);
      const isNowEmpty =
        nextBreederUids.length === 0 &&
        nextQueueUids.length === 0 &&
        nextTeamCandidateUid === null;
      const hasZoneEgg = state.eggs.some((egg) => egg.breedingZoneId === zone.id);
      const shouldResetZone = isNowEmpty && !hasZoneEgg;
      if (shouldResetZone) habitatZoneReset = true;
      return {
        ...zone,
        groupId: shouldResetZone ? null : zone.groupId,
        supplySource: shouldResetZone ? null : (zone.supplySource ?? null),
        useCustomSettings: shouldResetZone ? false : zone.useCustomSettings,
        targetNature: shouldResetZone ? null : (zone.targetNature ?? null),
        targetAbility: shouldResetZone ? null : (zone.targetAbility ?? null),
        slotSpecialItems: shouldResetZone
          ? ([null, null] as [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null])
          : getZoneSlotSpecialItems(zone),
        breederSpecialItems: {},
        equippedEvolutionItemId: null,
        equippedSpecialItemId: shouldResetZone ? null : zone.equippedSpecialItemId,
        equippedItemId: shouldResetZone ? null : zone.equippedItemId,
        breederUids: nextBreederUids,
        teamCandidateUid: nextTeamCandidateUid,
        queueUids: nextQueueUids,
        breedingProgress: inBreeders || isNowEmpty ? 0 : zone.breedingProgress,
        affinityEstablished: inBreeders || isNowEmpty ? false : zone.affinityEstablished,
        affinityPairKey: inBreeders || isNowEmpty ? undefined : zone.affinityPairKey,
      };
    });

    if (hChanged || zonesChanged) {
      nextHabitats[hId] = {
        ...habitat,
        pokemonUids: nextPokemonUids,
        breedingZones: zonesChanged ? nextZones : habitat.breedingZones,
      };
      habitatsChanged = true;
    }
    if (habitatZoneReset) {
      anyZoneReset = true;
    }
  }

  let configsChanged = false;
  const nextConfigs = { ...state.speciesConfigs };
  for (const key of Object.keys(state.speciesConfigs)) {
    const gId = Number(key);
    const cfg = state.speciesConfigs[gId];
    if (cfg && cfg.breederUids.includes(pokemonUid)) {
      nextConfigs[gId] = {
        ...cfg,
        breederUids: cfg.breederUids.filter((uid) => uid !== pokemonUid),
      };
      configsChanged = true;
    }
  }

  if (!habitatsChanged && !configsChanged) return state;
  const detached: SaveState = {
    ...state,
    habitats: habitatsChanged ? nextHabitats : state.habitats,
    speciesConfigs: configsChanged ? nextConfigs : state.speciesConfigs,
  };
  return anyZoneReset ? pruneInvalidSupplyLinks(detached) : detached;
}

export function buyHabitatBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  const habitatName = getHabitatDisplayName(habitatId, habitat.level);
  if (!habitat.unlocked) {
    return { ok: false, error: `Desbloquea primero ${habitatName}.` };
  }
  const cost = getNextBreedingZoneCost(habitat);
  if (cost === null) {
    return {
      ok: false,
      error: `Has alcanzado el máximo de Zonas de Cría para ${habitatName} Nv.${habitat.level}.`,
    };
  }
  if (state.money < cost) {
    return {
      ok: false,
      error: `Saldo insuficiente (cuesta ${cost} ₽, disponible ${Math.floor(state.money)} ₽).`,
    };
  }

  const currentZones = getHabitatBreedingZones(habitat);
  const nextZone = makeDefaultBreedingZone(habitatId, currentZones.length + 1);

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - cost,
      habitats: {
        ...state.habitats,
        [habitatId]: {
          ...habitat,
          breedingZones: [...currentZones, nextZone],
        },
      },
    },
  };
}

export function buyHabitatIncubator(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  const habitatName = getHabitatDisplayName(habitatId, habitat.level);
  if (!habitat.unlocked) {
    return { ok: false, error: `Desbloquea primero ${habitatName}.` };
  }
  const cost = getNextIncubatorCost(habitat);
  if (cost === null) {
    return {
      ok: false,
      error: `Has alcanzado el máximo de Incubadoras para ${habitatName} Nv.${habitat.level}.`,
    };
  }
  if (state.money < cost) {
    return {
      ok: false,
      error: `Saldo insuficiente (cuesta ${cost} ₽, disponible ${Math.floor(state.money)} ₽).`,
    };
  }

  const currentCount = getHabitatIncubatorCount(habitat);

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - cost,
      habitats: {
        ...state.habitats,
        [habitatId]: {
          ...habitat,
          incubatorCount: currentCount + 1,
        },
      },
    },
  };
}

export function assignGroupToBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  groupId: number,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config || !habitat.unlocked) {
    return { ok: false, error: 'El hábitat seleccionado no está desbloqueado.' };
  }
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }
  if (zone.groupId !== null && (zone.breederUids.length > 0 || zone.queueUids.length > 0)) {
    return { ok: false, error: 'Vacía primero esta Zona de Cría antes de cambiar de especie.' };
  }
  const species = getSpeciesById(groupId);
  if (!species || species.isDitto) {
    return { ok: false, error: 'Especie no válida para asignar a una Zona de Cría.' };
  }
  if (
    !isSpeciesCompatibleWithHabitatBreeding(
      groupId,
      habitatId,
      state.discoveredSpeciesIds,
      state.leagueProgress,
    )
  ) {
    return {
      ok: false,
      error: `${species.name} no es compatible con la Zona de Cría de ${getHabitatDisplayName(habitatId, habitat.level)}.`,
    };
  }

  const normalizedGroupId = getSpeciesGroupId(groupId);
  const nextState = pruneInvalidSupplyLinks(
    updateHabitatZone(state, habitatId, zoneId, (z) => ({
      ...z,
      groupId: normalizedGroupId,
      supplySource: null,
      targetNature: null,
      targetAbility: null,
      breedingProgress: 0,
      affinityEstablished: false,
      affinityPairKey: undefined,
    })),
  );

  return { ok: true, state: nextState };
}

export interface ClearBreedingZoneOptions {
  /**
   * Si es `true` (por defecto), descarta los huevos en incubación de la zona y la libera al instante.
   * Si es `false` y quedan huevos en incubación en esta zona, devuelve los Pokémon al PC pero conserva
   * la zona reservada (`groupId`, objetos y objetivos) hasta que eclosionen.
   */
  discardEggs?: boolean;
}

export function clearBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  options?: ClearBreedingZoneOptions,
): ActionResult<SaveState> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  const discardEggs = options?.discardEggs ?? true;
  const hasZoneEggs = state.eggs.some(
    (egg) => egg.source === 'breeding' && egg.breedingZoneId === zoneId,
  );
  const keepZoneForEggs = !discardEggs && hasZoneEggs;

  const returnedUids = new Set([
    ...zone.breederUids,
    ...zone.queueUids,
    ...(zone.teamCandidateUid ? [zone.teamCandidateUid] : []),
  ]);
  const nextPokemon = state.pokemon.map((p) => {
    if (!returnedUids.has(p.uid)) return p;
    const copy: PokemonInstance = {
      ...p,
      location: 'pc',
      habitatId: null,
      breedingZoneId: null,
    };
    delete copy.pendingAutoRelease;
    return copy;
  });

  const nextEggs =
    discardEggs && hasZoneEggs
      ? state.eggs.filter((egg) => !(egg.source === 'breeding' && egg.breedingZoneId === zoneId))
      : state.eggs;

  const nextState = pruneInvalidSupplyLinks(
    updateHabitatZone(
      {
        ...state,
        pokemon: nextPokemon,
        eggs: nextEggs,
      },
      habitatId,
      zoneId,
      (z) => ({
        ...z,
        groupId: keepZoneForEggs ? z.groupId : null,
        supplySource: null,
        useCustomSettings: keepZoneForEggs ? z.useCustomSettings : false,
        targetNature: keepZoneForEggs ? (z.targetNature ?? null) : null,
        targetAbility: keepZoneForEggs ? (z.targetAbility ?? null) : null,
        slotSpecialItems: keepZoneForEggs
          ? getZoneSlotSpecialItems(z)
          : ([null, null] as [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null]),
        breederSpecialItems: {},
        equippedEvolutionItemId: null,
        equippedSpecialItemId: null,
        equippedItemId: null,
        breederUids: [],
        teamCandidateUid: null,
        queueUids: [],
        breedingProgress: 0,
        affinityEstablished: false,
        affinityPairKey: undefined,
      }),
    ),
  );

  return { ok: true, state: nextState };
}

export interface BreedingZoneSupplyTarget {
  habitatId: HabitatId;
  zone: BreedingZoneState;
}

export interface EligibleSupplySourceZone {
  habitatId: HabitatId;
  zone: BreedingZoneState;
  displaySpecies: Species;
}

/**
 * Devuelve la zona destino (si existe) que está enlazada 1:1 para recibir crías
 * desde `(sourceHabitatId, sourceZoneId)`.
 */
export function findSupplyTargetForSource(
  state: SaveState,
  sourceHabitatId: HabitatId,
  sourceZoneId: string,
): BreedingZoneSupplyTarget | null {
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const hab = state.habitats[hId];
    if (!hab?.unlocked) continue;
    for (const z of getHabitatBreedingZones(hab)) {
      if (
        z.supplySource &&
        z.supplySource.habitatId === sourceHabitatId &&
        z.supplySource.zoneId === sourceZoneId
      ) {
        return { habitatId: hId, zone: z };
      }
    }
  }
  return null;
}

/**
 * Comprueba si `(sourceHabitatId, sourceZone)` es elegible como zona origen de abastecimiento
 * 1:1 para una zona destino vacía ubicada en `targetHabitatId`:
 * - Debe ser distinta de la zona destino y estar activa (`groupId !== null` y con miembros).
 * - La especie del grupo debe poder tener ambos géneros (`♂` y `♀`) y no ser Ditto ni bebé.
 * - Su etapa final (o evolución por entorno) debe ser compatible con `targetHabitatId`.
 * - No puede estar abasteciendo ya a otra zona destino (enlace 1:1).
 */
export function canZoneActAsSupplySourceForHabitat(
  state: SaveState,
  sourceHabitatId: HabitatId,
  sourceZone: BreedingZoneState,
  targetHabitatId: HabitatId,
  targetZoneId: string,
): boolean {
  if (sourceZone.id === targetZoneId) return false;
  if (sourceZone.groupId === null) return false;
  if (sourceZone.breederUids.length === 0 && sourceZone.queueUids.length === 0) {
    return false;
  }
  const groupSpecies = getSpeciesById(sourceZone.groupId);
  if (!groupSpecies || groupSpecies.isDitto) {
    return false;
  }
  if (getSpeciesGenderMode(groupSpecies) !== 'both') {
    const crossPair = getCrossSpeciesBreedingPair(groupSpecies.id);
    const hasUnlockedCrossPair =
      crossPair !== undefined &&
      isSpeciesRegionUnlocked(
        crossPair.maleBaseId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      ) &&
      isSpeciesRegionUnlocked(
        crossPair.femaleBaseId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      );
    if (!hasUnlockedCrossPair) {
      return false;
    }
  }
  if (
    !isSpeciesCompatibleWithHabitatBreeding(
      sourceZone.groupId,
      targetHabitatId,
      state.discoveredSpeciesIds,
      state.leagueProgress,
    )
  ) {
    return false;
  }
  const existingTarget = findSupplyTargetForSource(state, sourceHabitatId, sourceZone.id);
  if (existingTarget && existingTarget.zone.id !== targetZoneId) {
    return false;
  }
  return true;
}

/**
 * Lista todas las Zonas de Cría activas elegibles como origen de abastecimiento 1:1
 * para la zona destino `(targetHabitatId, targetZoneId)`.
 */
export function getEligibleSupplySourceZones(
  state: SaveState,
  targetHabitatId: HabitatId,
  targetZoneId: string,
): EligibleSupplySourceZone[] {
  const results: EligibleSupplySourceZone[] = [];
  for (const hId of getOrderedUnlockedHabitatIds(state)) {
    const hab = state.habitats[hId];
    if (!hab?.unlocked) continue;
    for (const z of getHabitatBreedingZones(hab)) {
      if (!canZoneActAsSupplySourceForHabitat(state, hId, z, targetHabitatId, targetZoneId)) {
        continue;
      }
      const displaySpecies =
        resolveZoneTargetSpecies(z, hId) ??
        (z.groupId !== null ? getSpeciesById(z.groupId) ?? null : null);
      if (!displaySpecies) continue;
      results.push({ habitatId: hId, zone: z, displaySpecies });
    }
  }
  return results;
}

/**
 * Limpia cualquier enlace `supplySource` cuya zona origen se haya vaciado, haya cambiado
 * a una especie incompatible o cuya zona destino ya haya completado su pareja `2/2`.
 */
export function pruneInvalidSupplyLinks(state: SaveState): SaveState {
  let changed = false;
  const nextHabitats = { ...state.habitats };

  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const hab = state.habitats[hId];
    if (!hab?.breedingZones) continue;
    let habChanged = false;
    const nextZones = hab.breedingZones.map((zone) => {
      if (!zone.supplySource) return zone;
      const src = findBreedingZone(state, zone.supplySource.habitatId, zone.supplySource.zoneId);
      const isSourceValid =
        Boolean(src) &&
        src!.groupId !== null &&
        isSpeciesCompatibleWithHabitatBreeding(
          src!.groupId,
          hId,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        ) &&
        (zone.groupId === null ||
          zone.groupId === src!.groupId ||
          areSpeciesCrossBreedable(zone.groupId, src!.groupId));
      const isTargetOpen = zone.breederUids.length < MAX_BREEDERS_PER_SPECIES;
      if (isSourceValid && isTargetOpen) return zone;
      habChanged = true;
      return {
        ...zone,
        supplySource: null,
      };
    });
    if (habChanged) {
      nextHabitats[hId] = { ...hab, breedingZones: nextZones };
      changed = true;
    }
  }

  return changed ? { ...state, habitats: nextHabitats } : state;
}

/**
 * Transfiere automáticamente desde la cola (`queueUids`) de `(sourceHabitatId, sourceZoneId)`
 * el primer `♂` y/o la primera `♀` excedentes que falten en su zona destino enlazada 1:1.
 * Se ejecuta tras los checks de sustituir padres / equipo e independientemente de `autoRelease`.
 * - Excluye los 19 Pokémon bebé (Opción A: esperan a evolucionar en el Rancho), Shinies y Favoritos.
 * - Auto-desactiva `supplySource` al completarse `2/2` o si el enlace dejó de ser válido.
 */
export function processBreedingZoneSupplyForSource(
  state: SaveState,
  sourceHabitatId: HabitatId,
  sourceZoneId: string,
): { state: SaveState; transferredUids: string[] } {
  const target = findSupplyTargetForSource(state, sourceHabitatId, sourceZoneId);
  if (!target) {
    return { state, transferredUids: [] };
  }

  const sourceZone = findBreedingZone(state, sourceHabitatId, sourceZoneId);
  const targetZone = findBreedingZone(state, target.habitatId, target.zone.id);
  if (!sourceZone || !targetZone) {
    return { state: pruneInvalidSupplyLinks(state), transferredUids: [] };
  }

  // Validar que el enlace sigue vigente
  if (
    sourceZone.groupId === null ||
    targetZone.breederUids.length >= MAX_BREEDERS_PER_SPECIES ||
    !isSpeciesCompatibleWithHabitatBreeding(
      sourceZone.groupId,
      target.habitatId,
      state.discoveredSpeciesIds,
      state.leagueProgress,
    ) ||
    (targetZone.groupId !== null &&
      targetZone.groupId !== sourceZone.groupId &&
      !areSpeciesCrossBreedable(targetZone.groupId, sourceZone.groupId))
  ) {
    return {
      state: updateHabitatZone(state, target.habitatId, targetZone.id, (z) => ({
        ...z,
        supplySource: null,
      })),
      transferredUids: [],
    };
  }

  if (sourceZone.queueUids.length === 0) {
    return { state, transferredUids: [] };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const existingTargetBreeders = targetZone.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));

  const hasMale = existingTargetBreeders.some((b) => b.gender === 'M');
  const hasFemale = existingTargetBreeders.some((b) => b.gender === 'F');
  const neededGenders: Array<'M' | 'F'> = [];
  if (!hasMale) neededGenders.push('M');
  if (!hasFemale) neededGenders.push('F');

  if (neededGenders.length === 0) {
    return {
      state: updateHabitatZone(state, target.habitatId, targetZone.id, (z) => ({
        ...z,
        supplySource: null,
      })),
      transferredUids: [],
    };
  }

  const selected: PokemonInstance[] = [];
  const selectedUidSet = new Set<string>();
  for (const neededGender of neededGenders) {
    if (existingTargetBreeders.length + selected.length >= MAX_BREEDERS_PER_SPECIES) break;
    for (const uid of sourceZone.queueUids) {
      if (selectedUidSet.has(uid)) continue;
      const mon = pokemonByUid.get(uid);
      if (!mon) continue;
      if (mon.gender !== neededGender) continue;
      if (mon.isShiny || mon.isFavorite) continue;
      if (isPokemonProtectedFromHabitat(state, mon)) continue;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto || isBabySpecies(sp.id)) continue;
      if (targetZone.groupId !== null) {
        if (!canMemberBelongToZoneGroup(mon, targetZone.groupId)) continue;
      } else if (!isSpeciesCompatibleWithHabitatBreeding(mon.speciesId, target.habitatId)) {
        continue;
      }
      selected.push(mon);
      selectedUidSet.add(mon.uid);
      break;
    }
  }

  if (selected.length === 0) {
    return { state, transferredUids: [] };
  }

  const nextTargetGroupId = targetZone.groupId ?? getPokemonGroupId(selected[0]);
  const transferredUids = selected.map((m) => m.uid);
  const nextTargetBreederUids = [...targetZone.breederUids, ...transferredUids];
  const completedPair = nextTargetBreederUids.length >= MAX_BREEDERS_PER_SPECIES;

  const nextPokemon = state.pokemon.map((p) => {
    if (!selectedUidSet.has(p.uid)) return p;
    const copy: PokemonInstance = {
      ...p,
      location: 'breeding',
      habitatId: target.habitatId,
      breedingZoneId: targetZone.id,
    };
    delete copy.pendingAutoRelease;
    return copy;
  });

  let nextState: SaveState = {
    ...state,
    pokemon: nextPokemon,
  };

  nextState = updateHabitatZone(nextState, sourceHabitatId, sourceZoneId, (z) => ({
    ...z,
    queueUids: z.queueUids.filter((uid) => !selectedUidSet.has(uid)),
  }));

  nextState = updateHabitatZone(nextState, target.habitatId, targetZone.id, (z) => ({
    ...z,
    groupId: nextTargetGroupId,
    breederUids: nextTargetBreederUids,
    supplySource: completedPair ? null : z.supplySource,
    breedingProgress: 0,
    affinityEstablished: false,
    affinityPairKey: undefined,
  }));

  return { state: nextState, transferredUids };
}

/**
 * Configura o elimina el enlace 1:1 de abastecimiento de pareja en una Zona de Cría vacía.
 * Si se activa un enlace y la zona origen ya tiene excedentes válidos en su Rancho,
 * ejecuta inmediatamente la reconciliación de la zona origen para transferirlos.
 */
export function setBreedingZoneSupplySource(
  state: SaveState,
  targetHabitatId: HabitatId,
  targetZoneId: string,
  source: BreedingZoneSupplySource | null,
): ActionResult<SaveState> {
  const targetHabitat = state.habitats[targetHabitatId];
  if (!targetHabitat || !targetHabitat.unlocked) {
    return { ok: false, error: 'El hábitat destino no está desbloqueado.' };
  }
  const targetZone = findBreedingZone(state, targetHabitatId, targetZoneId);
  if (!targetZone) {
    return { ok: false, error: 'Zona de Cría destino no encontrada.' };
  }

  if (source === null) {
    if (!targetZone.supplySource) {
      return { ok: true, state };
    }
    return {
      ok: true,
      state: updateHabitatZone(state, targetHabitatId, targetZoneId, (z) => ({
        ...z,
        supplySource: null,
      })),
    };
  }

  const isTargetEmpty =
    targetZone.groupId === null &&
    targetZone.breederUids.length === 0 &&
    targetZone.queueUids.length === 0 &&
    !targetZone.teamCandidateUid &&
    getBreedingZoneEggs(state, targetZoneId).length === 0;
  if (!isTargetEmpty) {
    return {
      ok: false,
      error: 'Solo puedes vincular abastecimiento desde una Zona de Cría vacía.',
    };
  }

  const sourceHabitat = state.habitats[source.habitatId];
  const sourceZone = findBreedingZone(state, source.habitatId, source.zoneId);
  if (!sourceHabitat?.unlocked || !sourceZone) {
    return { ok: false, error: 'La Zona de Cría origen no existe o no está disponible.' };
  }

  if (
    !canZoneActAsSupplySourceForHabitat(
      state,
      source.habitatId,
      sourceZone,
      targetHabitatId,
      targetZoneId,
    )
  ) {
    return {
      ok: false,
      error: 'Esa Zona de Cría no es compatible o ya está abasteciendo a otra zona.',
    };
  }

  let nextState = updateHabitatZone(state, targetHabitatId, targetZoneId, (z) => ({
    ...z,
    supplySource: { habitatId: source.habitatId, zoneId: source.zoneId },
  }));

  nextState = reconcileBreedingZoneAutomation(nextState, source.habitatId, source.zoneId);
  return { ok: true, state: nextState };
}

export function canMemberBelongToZoneGroup(
  mon: PokemonInstance,
  zoneGroupId: number,
): boolean {
  const monSpecies = getSpeciesById(mon.speciesId);
  if (!monSpecies) return false;
  if (monSpecies.isDitto) return true;
  const monGroupId = getPokemonGroupId(mon);
  if (monGroupId === zoneGroupId) return true;
  if (areSpeciesCrossBreedable(monGroupId, zoneGroupId)) return true;
  if (areSpeciesCrossBreedable(monSpecies.id, zoneGroupId)) return true;
  return false;
}

function areZoneBreedersSlotCompatible(
  existing: PokemonInstance,
  candidate: PokemonInstance,
): string | null {
  if (existing.uid === candidate.uid) {
    return 'Ese Pokémon ya está en esta Zona de Cría.';
  }
  const spA = getSpeciesById(existing.speciesId);
  const spB = getSpeciesById(candidate.speciesId);
  if (!spA || !spB) return 'Especie desconocida.';
  if (spA.isDitto && spB.isDitto) {
    return 'No puedes poner dos Ditto en la misma Zona de Cría.';
  }
  if (spA.isDitto || spB.isDitto) {
    return null;
  }
  if (!areSpeciesCrossBreedable(spA.id, spB.id)) {
    return 'No se permiten parejas mixtas de ramas o formas regionales distintas.';
  }
  if (existing.gender !== null && candidate.gender !== null && existing.gender === candidate.gender) {
    const sym = candidate.gender === 'M' ? '♂' : '♀';
    return `Ya hay un ejemplar ${sym} en la pareja. Necesitas el género contrario o Ditto.`;
  }
  return null;
}

/**
 * Reconcilia las automatizaciones activas de una Zona de Cría (candidato para equipo,
 * autosustitución de padres y autosuelta al hábitat). Devuelve la misma referencia `state`
 * si no hubo ningún cambio (no-op seguro al abrir/cerrar una Zona de Cría).
 */
export function reconcileBreedingZoneAutomation(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  newcomerUid?: string,
): SaveState {
  const initialZone = findBreedingZone(state, habitatId, zoneId);
  if (!initialZone || initialZone.groupId === null) return state;
  if (initialZone.queueUids.length === 0 && !initialZone.teamCandidateUid) return state;

  let nextState = state;
  const effective = resolveEffectiveZoneSettings(nextState, habitatId, initialZone).settings;

  if (effective.reserveBestForTeam && effective.prioritizeTeamOverBreeders) {
    nextState = syncZoneTeamCandidate(nextState, habitatId, zoneId);
    if (effective.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
  } else {
    if (effective.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
    if (effective.reserveBestForTeam || initialZone.teamCandidateUid) {
      nextState = syncZoneTeamCandidate(nextState, habitatId, zoneId);
    }
  }

  // Abastecimiento 1:1 a otra Zona de Cría vinculada (tras checks de padres/equipo e independiente de `autoRelease`)
  nextState = processBreedingZoneSupplyForSource(nextState, habitatId, zoneId).state;

  const afterAutoZone = findBreedingZone(nextState, habitatId, zoneId);
  const afterEffective = afterAutoZone
    ? resolveEffectiveZoneSettings(nextState, habitatId, afterAutoZone).settings
    : null;
  if (afterEffective?.autoRelease) {
    nextState = enforceAutoReleaseForBreedingZone(
      nextState,
      habitatId,
      zoneId,
      newcomerUid,
    ).state;
  }

  return nextState;
}

export function assignPokemonToBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  pokemonUid: string,
  role: 'breeder' | 'queue',
  options?: {
    skipAutomation?: boolean;
    detachFromBattleTeam?: boolean;
    detachFromTraining?: boolean;
    teamReplacementUid?: string | null;
  },
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config || !habitat.unlocked) {
    return { ok: false, error: 'El hábitat seleccionado no está desbloqueado.' };
  }
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: 'Pokémon no encontrado.' };
  }
  const species = getSpeciesById(pokemon.speciesId);
  if (!species) {
    return { ok: false, error: 'Especie desconocida.' };
  }
  let workingState = state;
  if (pokemon.location === 'training') {
    if (!options?.detachFromTraining) {
      return {
        ok: false,
        error: 'Este Pokémon está en la Zona de Entrenamiento. Retíralo primero de Entrenamiento para asignarlo a una Zona de Cría.',
      };
    }
    workingState = {
      ...workingState,
      pokemon: workingState.pokemon.map((p) => {
        if (p.uid !== pokemonUid) return p;
        const next: PokemonInstance = { ...p, location: 'pc', habitatId: null };
        delete next.trainingMode;
        delete next.trainingEvStat;
        return next;
      }),
    };
  }
  if (isPokemonInBattleTeam(workingState, pokemonUid)) {
    if (!options?.detachFromBattleTeam) {
      return {
        ok: false,
        error: 'Este Pokémon forma parte de tu Equipo de Combate. Quítalo del equipo para asignarlo a una Zona de Cría.',
      };
    }
    const teamRes = replaceOrDetachBattleTeamMember(
      workingState,
      pokemonUid,
      options.teamReplacementUid ?? null,
    );
    if (!teamRes.ok) {
      return teamRes;
    }
    workingState = teamRes.state;
  }

  const initialZone = findBreedingZone(workingState, habitatId, zoneId);
  if (!initialZone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  let targetGroupId = initialZone.groupId;
  if (targetGroupId === null) {
    if (species.isDitto) {
      return { ok: false, error: 'Asigna primero una especie a la Zona de Cría antes de añadir a Ditto.' };
    }
    if (
      !isSpeciesCompatibleWithHabitatBreeding(
        pokemon.speciesId,
        habitatId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      )
    ) {
      return {
        ok: false,
        error: `${species.name} no es compatible con la Zona de Cría de ${config.name}.`,
      };
    }
    targetGroupId = getPokemonGroupId(pokemon);
  } else {
    if (species.isDitto && role === 'queue') {
      return { ok: false, error: 'Ditto solo puede ocupar un slot de pareja, no la cola de evaluación.' };
    }
    if (!canMemberBelongToZoneGroup(pokemon, targetGroupId)) {
      const zoneSp = getSpeciesById(targetGroupId);
      return {
        ok: false,
        error: `${species.name} no pertenece a la línea de ${zoneSp?.name ?? `#${targetGroupId}`}.`,
      };
    }
  }

  // No-op: si el Pokémon ya ocupa exactamente el mismo rol en esta misma Zona de Cría,
  // evitamos desvincularlo y reiniciar afinidad/progreso innecesariamente.
  if (
    (role === 'breeder' && initialZone.breederUids.includes(pokemonUid)) ||
    (role === 'queue' && initialZone.queueUids.includes(pokemonUid))
  ) {
    return { ok: true, state };
  }

  // Si se mueve dentro de la MISMA Zona de Cría (pareja <-> cola), conservamos sus objetos equipados
  // incluso si era el último Pokémon de la zona (la zona no queda vacía).
  const isSameZone =
    initialZone.breederUids.includes(pokemonUid) ||
    initialZone.queueUids.includes(pokemonUid) ||
    initialZone.teamCandidateUid === pokemonUid;
  const preservedSlotItems = isSameZone ? getZoneSlotSpecialItems(initialZone) : undefined;

  // Limpiamos de cualquier contenedor previo
  const detachedState = detachPokemonFromAllZonesAndHabitats(workingState, pokemonUid);
  const currentZone = findBreedingZone(detachedState, habitatId, zoneId);
  if (!currentZone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  if (role === 'breeder') {
    if (currentZone.breederUids.length >= MAX_BREEDERS_PER_SPECIES) {
      return { ok: false, error: 'La pareja de esta Zona de Cría ya está completa (2/2).' };
    }
    if (currentZone.breederUids.length === 1) {
      const existing = detachedState.pokemon.find((p) => p.uid === currentZone.breederUids[0]);
      if (existing) {
        const incompatibility = areZoneBreedersSlotCompatible(existing, pokemon);
        if (incompatibility) {
          return { ok: false, error: incompatibility };
        }
      }
    }
  } else {
    if (currentZone.queueUids.length >= MAX_BACKLOG_PER_GROUP) {
      return {
        ok: false,
        error: `La cola de esta Zona de Cría está llena (${MAX_BACKLOG_PER_GROUP}/${MAX_BACKLOG_PER_GROUP}).`,
      };
    }
  }

  const nextPokemon = detachedState.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    const copy: PokemonInstance = {
      ...p,
      location: role === 'breeder' ? 'breeding' : 'evaluation',
      habitatId,
      breedingZoneId: zoneId,
    };
    delete copy.pendingAutoRelease;
    return copy;
  });

  let nextState = updateHabitatZone(
    {
      ...detachedState,
      pokemon: nextPokemon,
    },
    habitatId,
    zoneId,
    (z) => ({
      ...z,
      groupId: targetGroupId,
      supplySource: null,
      ...(isSameZone && preservedSlotItems
        ? {
            slotSpecialItems: preservedSlotItems,
          }
        : {}),
      breederUids: role === 'breeder' ? [...z.breederUids, pokemonUid] : z.breederUids,
      queueUids: role === 'queue' ? [...z.queueUids, pokemonUid] : z.queueUids,
      breedingProgress: role === 'breeder' ? 0 : z.breedingProgress,
      affinityEstablished: role === 'breeder' ? false : z.affinityEstablished,
      affinityPairKey: role === 'breeder' ? undefined : z.affinityPairKey,
    }),
  );

  // Si entra un Pokémon al Rancho (`queue`), aplicamos las automatizaciones activas de la zona:
  // candidato para equipo, autosustitución de padres y autosuelta al hábitat.
  if (role === 'queue' && !options?.skipAutomation) {
    nextState = reconcileBreedingZoneAutomation(nextState, habitatId, zoneId, pokemonUid);
  }

  // Si mover este Pokémon dejó a Ditto solo en otra Zona de Cría (o en esta al pasarlo al Rancho), Ditto vuelve al PC
  nextState = evictSoloDittoFromBreedingZones(nextState);

  return { ok: true, state: nextState };
}

function trySendPokemonToHabitatDirectly(
  state: SaveState,
  preferredHabitatId: HabitatId,
  pokemonUid: string,
): { state: SaveState; placed: boolean } {
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const mon = pokemonByUid.get(pokemonUid);
  if (!mon) return { state, placed: false };
  const sp = getSpeciesById(mon.speciesId);
  if (!sp || sp.isDitto) return { state, placed: false };

  // 1. Intentar plaza libre en el propio hábitat o en un 2.º hábitat compatible (doble tipo)
  let openId: HabitatId | null = null;
  const own = state.habitats[preferredHabitatId];
  if (
    own?.unlocked &&
    own.pokemonUids.length < own.capacity &&
    isSpeciesCompatibleWithHabitat(mon.speciesId, preferredHabitatId)
  ) {
    openId = preferredHabitatId;
  } else {
    const compat = getCompatibleHabitatIds(sp).filter((id) => id !== preferredHabitatId);
    let lowestFill = Infinity;
    for (const hId of compat) {
      const h = state.habitats[hId];
      if (!h?.unlocked || h.capacity <= 0 || h.pokemonUids.length >= h.capacity) continue;
      const fill = h.pokemonUids.length / h.capacity;
      if (fill < lowestFill) {
        lowestFill = fill;
        openId = hId;
      }
    }
  }

  if (openId) {
    const target = state.habitats[openId];
    return {
      placed: true,
      state: {
        ...state,
        habitats: {
          ...state.habitats,
          [openId]: {
            ...target,
            pokemonUids: [...target.pokemonUids, pokemonUid],
          },
        },
        pokemon: state.pokemon.map((p) => {
          if (p.uid !== pokemonUid) return p;
          const copy: PokemonInstance = {
            ...p,
            location: 'habitat',
            habitatId: openId,
            breedingZoneId: null,
          };
          delete copy.pendingAutoRelease;
          return copy;
        }),
      },
    };
  }

  // 2. Si todos los hábitats compatibles están llenos, competir contra el ocupante más barato (no Shiny / no Legendario)
  const compat = getCompatibleHabitatIds(sp);
  const checkOrder: HabitatId[] = compat.includes(preferredHabitatId)
    ? [preferredHabitatId, ...compat.filter((id) => id !== preferredHabitatId)]
    : compat;
  const monValue = calculateVisitorCaptureReward(mon).money;

  for (const hId of checkOrder) {
    const h = state.habitats[hId];
    if (!h?.unlocked || h.capacity <= 0) continue;
    let cheapestUid: string | null = null;
    let cheapestMoney = Infinity;
    for (const occUid of h.pokemonUids) {
      const occ = pokemonByUid.get(occUid);
      if (!occ || occ.isShiny) continue;
      if (getSpeciesById(occ.speciesId)?.isLegendary) continue;
      const money = calculateVisitorCaptureReward(occ).money;
      if (money < cheapestMoney) {
        cheapestMoney = money;
        cheapestUid = occUid;
      }
    }
    if (cheapestUid && monValue > cheapestMoney) {
      return {
        placed: true,
        state: {
          ...state,
          habitats: {
            ...state.habitats,
            [hId]: {
              ...h,
              pokemonUids: [...h.pokemonUids.filter((u) => u !== cheapestUid), pokemonUid],
            },
          },
          pokemon: state.pokemon
            .filter((p) => p.uid !== cheapestUid)
            .map((p) => {
              if (p.uid !== pokemonUid) return p;
              const copy: PokemonInstance = {
                ...p,
                location: 'habitat',
                habitatId: hId,
                breedingZoneId: null,
              };
              delete copy.pendingAutoRelease;
              return copy;
            }),
        },
      };
    }
  }

  return { state, placed: false };
}

export function replaceBreederInBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  candidateUid: string,
  replacedUid: string,
  options?: { sendReplacedToHabitat?: boolean; keepReplacedInPc?: boolean },
): ActionResult<SaveState> {
  if (candidateUid === replacedUid) {
    return { ok: false, error: 'Ese Pokémon ya está en ese slot.' };
  }
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone || !zone.breederUids.includes(replacedUid)) {
    return { ok: false, error: 'El reproductor a sustituir no está en esta Zona de Cría.' };
  }
  const replaced = state.pokemon.find((p) => p.uid === replacedUid);
  if (!replaced) {
    return { ok: false, error: 'Reproductor no encontrado.' };
  }
  const isReplacedDitto = Boolean(getSpeciesById(replaced.speciesId)?.isDitto);
  const preservedGroupId = zone.groupId;
  const preservedUseCustomSettings = zone.useCustomSettings;
  const preservedTargetNature = zone.targetNature;
  const preservedTargetAbility = zone.targetAbility;
  const preservedSlotItems = getZoneSlotSpecialItems(zone);

  // 1. Retiramos al sustituido temporalmente al PC
  const detached = detachPokemonFromAllZonesAndHabitats(state, replacedUid);
  let stateWithRetired: SaveState = {
    ...detached,
    pokemon: detached.pokemon.map((p) =>
      p.uid === replacedUid
        ? { ...p, location: 'pc' as const, habitatId: null, breedingZoneId: null }
        : p,
    ),
  };

  // Si al retirar al sustituido la zona se quedó momentáneamente vacía, restauramos su configuración
  // y objetos de slot (y `groupId` si el candidato no es Ditto solitario) para no perder nada durante el swap.
  const zoneAfterDetach = findBreedingZone(stateWithRetired, habitatId, zoneId);
  const candidate = stateWithRetired.pokemon.find((p) => p.uid === candidateUid);
  const candidateIsDitto = Boolean(candidate && getSpeciesById(candidate.speciesId)?.isDitto);
  if (
    zoneAfterDetach &&
    zoneAfterDetach.groupId === null &&
    preservedGroupId !== null &&
    (!candidateIsDitto || zoneAfterDetach.breederUids.length > 0)
  ) {
    const habAfterDetach = stateWithRetired.habitats[habitatId];
    stateWithRetired = {
      ...stateWithRetired,
      habitats: {
        ...stateWithRetired.habitats,
        [habitatId]: {
          ...habAfterDetach,
          breedingZones: getHabitatBreedingZones(habAfterDetach).map((z) =>
            z.id === zoneId
              ? {
                  ...z,
                  groupId: preservedGroupId,
                  useCustomSettings: preservedUseCustomSettings,
                  targetNature: preservedTargetNature ?? null,
                  targetAbility: preservedTargetAbility ?? null,
                  slotSpecialItems: preservedSlotItems,
                  breederSpecialItems: {},
                  equippedEvolutionItemId: null,
                  equippedSpecialItemId: null,
                  equippedItemId: null,
                }
              : z,
          ),
        },
      },
    };
  }

  // 2. Asignamos al candidato al slot de pareja
  const assignedRes = assignPokemonToBreedingZone(
    stateWithRetired,
    habitatId,
    zoneId,
    candidateUid,
    'breeder',
  );
  if (!assignedRes.ok) {
    return assignedRes;
  }

  // 3. Si la zona tiene autoRelease o se solicitó envío al hábitat (autosustitución),
  //    enviamos al padre anterior al hábitat protegiendo siempre Ditto y Shinies intocables (van al PC).
  const updatedZone = findBreedingZone(assignedRes.state, habitatId, zoneId);
  const effectiveUpdated = updatedZone
    ? resolveEffectiveZoneSettings(assignedRes.state, habitatId, updatedZone).settings
    : null;
  const shouldSendToHabitat =
    !options?.keepReplacedInPc &&
    Boolean(effectiveUpdated?.autoRelease || options?.sendReplacedToHabitat);
  if (!isReplacedDitto && updatedZone && effectiveUpdated && shouldSendToHabitat) {
    const isUntouchableShiny = replaced.isShiny && !effectiveUpdated.autoReleaseShinies;
    const isProtectedByTeamOrFavorite = isPokemonProtectedFromHabitat(assignedRes.state, replaced);
    if (!isUntouchableShiny && !isProtectedByTeamOrFavorite) {
      const direct = trySendPokemonToHabitatDirectly(assignedRes.state, habitatId, replacedUid);
      if (direct.placed) {
        return { ok: true, state: direct.state };
      }
      if (effectiveUpdated.autoRelease && updatedZone.queueUids.length < MAX_BACKLOG_PER_GROUP) {
        const queued = assignPokemonToBreedingZone(
          assignedRes.state,
          habitatId,
          zoneId,
          replacedUid,
          'queue',
          { skipAutomation: true },
        );
        if (queued.ok) {
          const swept = enforceAutoReleaseForBreedingZone(
            queued.state,
            habitatId,
            zoneId,
            replacedUid,
            {
              forceDisplaceUids: [replacedUid],
            },
          );
          return { ok: true, state: swept.state };
        }
      }
    }
  }

  return assignedRes;
}

/**
 * Si `zone.autoReplaceBreeders` está activo, promociona automáticamente a los mejores candidatos
 * en etapa final de la cola para sustituir a los padres actuales (o a Ditto por pareja natural),
 * enviando al padre sustituido al hábitat (protegiendo Ditto y Shinies intocables hacia el PC).
 */
export function applyAutoReplaceBreedersForZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): { state: SaveState; replacedCount: number } {
  let nextState = state;
  let replacedCount = 0;

  for (let pass = 0; pass < MAX_BREEDERS_PER_SPECIES; pass += 1) {
    const zone = findBreedingZone(nextState, habitatId, zoneId);
    if (!zone || zone.groupId === null || zone.queueUids.length === 0) {
      break;
    }
    const effective = resolveEffectiveZoneSettings(nextState, habitatId, zone).settings;
    if (!effective.autoReplaceBreeders) {
      break;
    }

    const status = evaluateBreedingZoneStatus(nextState, habitatId, zone);
    const candidates = [
      status.betterMaleCandidate,
      status.betterFemaleCandidate,
      status.betterGenderlessCandidate,
    ].filter((c): c is BreederUpgradeInfo => Boolean(c && c.replacesUid));

    if (candidates.length === 0) break;

    // Priorizamos sustituir a Ditto por una pareja natural; después más objetivos cumplidos; luego mayor delta de score
    const dittoUid =
      status.breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto)?.uid ?? null;
    candidates.sort((a, b) => {
      const aReplacesDitto = dittoUid !== null && a.replacesUid === dittoUid ? 1 : 0;
      const bReplacesDitto = dittoUid !== null && b.replacesUid === dittoUid ? 1 : 0;
      if (aReplacesDitto !== bReplacesDitto) return bReplacesDitto - aReplacesDitto;
      const matchDiff = (b.matchDelta ?? 0) - (a.matchDelta ?? 0);
      if (matchDiff !== 0) return matchDiff;
      return b.delta - a.delta;
    });

    const chosen = candidates[0];
    const replacedRes = replaceBreederInBreedingZone(
      nextState,
      habitatId,
      zoneId,
      chosen.uid,
      chosen.replacesUid!,
      { sendReplacedToHabitat: true },
    );
    if (!replacedRes.ok) break;
    nextState = replacedRes.state;
    replacedCount += 1;
  }

  return { state: nextState, replacedCount };
}

/**
 * Sincroniza el slot dedicado `teamCandidateUid` (entre Pareja y Rancho) de una Zona de Cría:
 * - Si `reserveBestForTeam` está desactivado y había un candidato, lo devuelve a la cola (si cabe) o al PC.
 * - Si `reserveBestForTeam` está activo, selecciona el mejor candidato (no Ditto) entre el actual
 *   `teamCandidateUid` y `queueUids` según objetivos de la zona (`comparePokemonQualityForZoneDesc`).
 *   El anterior candidato reemplazado baja a `queueUids` para que pueda promocionar a padre o autosoltarse.
 */
export function syncZoneTeamCandidate(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): SaveState {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone || zone.groupId === null) return state;

  const effective = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const currentCandidate =
    zone.teamCandidateUid ? (pokemonByUid.get(zone.teamCandidateUid) ?? null) : null;

  if (!effective.reserveBestForTeam) {
    if (!zone.teamCandidateUid) return state;
    if (!currentCandidate) {
      return updateHabitatZone(state, habitatId, zoneId, (z) => ({
        ...z,
        teamCandidateUid: null,
      }));
    }
    const canReturnToQueue = zone.queueUids.length < MAX_BACKLOG_PER_GROUP;
    const nextState = updateHabitatZone(state, habitatId, zoneId, (z) => ({
      ...z,
      teamCandidateUid: null,
      queueUids: canReturnToQueue ? [...z.queueUids, currentCandidate.uid] : z.queueUids,
    }));
    if (canReturnToQueue) {
      return nextState;
    }
    return {
      ...nextState,
      pokemon: nextState.pokemon.map((p) =>
        p.uid === currentCandidate.uid
          ? { ...p, location: 'pc' as const, habitatId: null, breedingZoneId: null }
          : p,
      ),
    };
  }

  const zoneTargets = getZoneBreedingTargets(zone, habitatId);
  const queueMons = zone.queueUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p && !getSpeciesById(p.speciesId)?.isDitto));

  const contenders: PokemonInstance[] = [
    ...(currentCandidate ? [currentCandidate] : []),
    ...queueMons,
  ];
  if (contenders.length === 0) return state;

  contenders.sort((a, b) => comparePokemonQualityForZoneDesc(a, b, zoneTargets));
  const best = contenders[0];

  if (currentCandidate && best.uid === currentCandidate.uid) {
    return state;
  }

  const nextQueueUids = zone.queueUids.filter((uid) => uid !== best.uid);
  if (currentCandidate) {
    nextQueueUids.push(currentCandidate.uid);
  }

  const nextState = updateHabitatZone(state, habitatId, zoneId, (z) => ({
    ...z,
    teamCandidateUid: best.uid,
    queueUids: nextQueueUids,
  }));

  return {
    ...nextState,
    pokemon: nextState.pokemon.map((p) => {
      if (p.uid !== best.uid) return p;
      const copy: PokemonInstance = {
        ...p,
        location: 'evaluation',
        habitatId,
        breedingZoneId: zoneId,
      };
      delete copy.pendingAutoRelease;
      return copy;
    }),
  };
}

function applySettingsChangeSideEffectsForZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  prevSettings: BreedingZoneSettings,
  nextSettings: BreedingZoneSettings,
): SaveState {
  let nextState = state;
  const zone = findBreedingZone(nextState, habitatId, zoneId);
  if (!zone) return nextState;

  if (!nextSettings.autoRelease && prevSettings.autoRelease) {
    const queueSet = new Set(zone.queueUids);
    nextState = {
      ...nextState,
      pokemon: nextState.pokemon.map((p) => {
        if (!queueSet.has(p.uid) || !p.pendingAutoRelease) return p;
        const copy = { ...p };
        delete copy.pendingAutoRelease;
        return copy;
      }),
    };
  }

  const reserveChanged =
    Boolean(nextSettings.reserveBestForTeam) !== Boolean(prevSettings.reserveBestForTeam) ||
    Boolean(nextSettings.prioritizeTeamOverBreeders) !==
      Boolean(prevSettings.prioritizeTeamOverBreeders);

  if (nextSettings.reserveBestForTeam && nextSettings.prioritizeTeamOverBreeders) {
    nextState = syncZoneTeamCandidate(nextState, habitatId, zoneId);
    if (nextSettings.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
  } else {
    if (nextSettings.autoReplaceBreeders && !prevSettings.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
    if (reserveChanged || nextSettings.reserveBestForTeam) {
      nextState = syncZoneTeamCandidate(nextState, habitatId, zoneId);
    }
  }

  const shouldSweep =
    nextSettings.autoRelease &&
    (!prevSettings.autoRelease ||
      reserveChanged ||
      (!prevSettings.autoReleaseShinies && nextSettings.autoReleaseShinies) ||
      (prevSettings.autoReleaseKeepUpgrades && !nextSettings.autoReleaseKeepUpgrades) ||
      (!prevSettings.autoReplaceBreeders && nextSettings.autoReplaceBreeders));

  if (shouldSweep) {
    nextState = enforceAutoReleaseForBreedingZone(nextState, habitatId, zoneId).state;
  }

  return nextState;
}

export function updateBreedingZoneTargets(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  patch: { targetNature?: NatureId | null; targetAbility?: string | null },
): ActionResult<SaveState> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  const nextNature =
    patch.targetNature !== undefined ? patch.targetNature : (zone.targetNature ?? null);
  if (nextNature !== null && !NATURES.includes(nextNature)) {
    return { ok: false, error: `Naturaleza no válida: ${nextNature}.` };
  }

  const targetSpecies = resolveZoneTargetSpecies(zone, habitatId);
  const nextAbility =
    patch.targetAbility !== undefined ? patch.targetAbility : (zone.targetAbility ?? null);
  if (
    nextAbility !== null &&
    targetSpecies &&
    !targetSpecies.abilities.includes(nextAbility)
  ) {
    return {
      ok: false,
      error: `${nextAbility} no es una habilidad válida para ${targetSpecies.name}.`,
    };
  }

  let nextState = updateHabitatZone(state, habitatId, zoneId, (z) => ({
    ...z,
    targetNature: nextNature,
    targetAbility: nextAbility,
  }));

  const updatedZone = findBreedingZone(nextState, habitatId, zoneId);
  if (updatedZone) {
    const effective = resolveEffectiveZoneSettings(nextState, habitatId, updatedZone).settings;
    if (effective.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
    if (effective.autoRelease) {
      nextState = enforceAutoReleaseForBreedingZone(nextState, habitatId, zoneId).state;
    }
  }

  return { ok: true, state: nextState };
}

export function updateBreedingZoneOptions(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  patch: Partial<BreedingZoneSettings>,
): ActionResult<SaveState> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  const prevEffective = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  const nextEffective = normalizeBreedingZoneSettings({ ...prevEffective, ...patch });

  let nextState = updateHabitatZone(state, habitatId, zoneId, (z) => ({
    ...z,
    ...nextEffective,
    useCustomSettings: true,
  }));

  nextState = applySettingsChangeSideEffectsForZone(
    nextState,
    habitatId,
    zoneId,
    prevEffective,
    nextEffective,
  );

  return { ok: true, state: nextState };
}

export function resetBreedingZoneOptionsToInherited(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): ActionResult<SaveState> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  const prevEffective = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  const inherited = getHabitatEffectiveBreedingSettings(state, habitatId).settings;

  let nextState = updateHabitatZone(state, habitatId, zoneId, (z) => ({
    ...z,
    ...inherited,
    useCustomSettings: false,
  }));

  nextState = applySettingsChangeSideEffectsForZone(
    nextState,
    habitatId,
    zoneId,
    prevEffective,
    inherited,
  );

  return { ok: true, state: nextState };
}

export function updateGlobalBreedingSettings(
  state: SaveState,
  patch: Partial<BreedingZoneSettings>,
): SaveState {
  const prevGlobal = getGlobalBreedingSettings(state);
  const nextGlobal = normalizeBreedingZoneSettings({ ...prevGlobal, ...patch });

  // Capturamos qué zonas heredan realmente de global antes de actualizar
  const affectedZones: Array<{
    habitatId: HabitatId;
    zoneId: string;
    prev: BreedingZoneSettings;
  }> = [];

  for (const hab of HABITATS) {
    const habitat = state.habitats[hab.id];
    if (!habitat || !habitat.unlocked) continue;
    for (const zone of getHabitatBreedingZones(habitat)) {
      const resolved = resolveEffectiveZoneSettings(state, hab.id, zone);
      if (resolved.source === 'global') {
        affectedZones.push({ habitatId: hab.id, zoneId: zone.id, prev: resolved.settings });
      }
    }
  }

  let nextState: SaveState = {
    ...state,
    globalBreedingSettings: nextGlobal,
  };

  for (const item of affectedZones) {
    nextState = applySettingsChangeSideEffectsForZone(
      nextState,
      item.habitatId,
      item.zoneId,
      item.prev,
      nextGlobal,
    );
  }

  return nextState;
}

export function updateHabitatBreedingSettingsOverride(
  state: SaveState,
  habitatId: HabitatId,
  overridePatch: Partial<BreedingZoneSettings> | null,
): SaveState {
  const habitat = state.habitats[habitatId];
  if (!habitat) return state;

  const prevEffectiveHab = getHabitatEffectiveBreedingSettings(state, habitatId).settings;
  const nextOverride: BreedingZoneSettings | null =
    overridePatch === null
      ? null
      : normalizeBreedingZoneSettings({ ...prevEffectiveHab, ...overridePatch });
  const nextEffectiveHab = nextOverride ?? getGlobalBreedingSettings(state);

  const affectedZones: Array<{ zoneId: string; prev: BreedingZoneSettings }> = [];
  for (const zone of getHabitatBreedingZones(habitat)) {
    if (!isZoneUsingCustomSettings(zone)) {
      affectedZones.push({
        zoneId: zone.id,
        prev: resolveEffectiveZoneSettings(state, habitatId, zone).settings,
      });
    }
  }

  let nextState: SaveState = {
    ...state,
    habitats: {
      ...state.habitats,
      [habitatId]: {
        ...habitat,
        breedingSettingsOverride: nextOverride,
      },
    },
  };

  for (const item of affectedZones) {
    nextState = applySettingsChangeSideEffectsForZone(
      nextState,
      habitatId,
      item.zoneId,
      item.prev,
      nextEffectiveHab,
    );
  }

  return nextState;
}

export interface BreedingZoneAutoReleaseResult {
  state: SaveState;
  movedToHabitatUids: string[];
  releasedUids: string[];
  newcomerOutcome: NewPokemonRouteOutcome;
}

/**
 * Aplica las reglas de autosuelta sobre la cola (`queueUids`) de una Zona de Cría concreta:
 * - Destino prioritario: el propio hábitat `habitatId` donde vive esta Zona de Cría.
 * - Espera automática de evolución en doble tipo: si un Pokémon en cola aún no es compatible
 *   con `habitatId` (ej. Charmander creciendo en Volador), espera en cola hasta evolucionar.
 * - Conserva Shinies intocables y mejoras reales respecto a los reproductores actuales de la zona.
 */
export function enforceAutoReleaseForBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  newcomerUid?: string,
  options?: { forceDisplaceUids?: readonly string[] },
): BreedingZoneAutoReleaseResult {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone || zone.queueUids.length === 0) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'evaluation',
    };
  }
  const effectiveSettings = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  if (!effectiveSettings.autoRelease) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'evaluation',
    };
  }

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const pool = zone.queueUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));

  if (pool.length === 0) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'evaluation',
    };
  }

  const forceDisplaceSet = new Set(options?.forceDisplaceUids ?? []);
  const breeders = zone.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));

  const maleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M');
  const femaleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F');
  const genderlessBreeder = breeders.find(
    (b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null,
  );
  const dittoBreeder = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  const zoneTargets = getZoneBreedingTargets(zone, habitatId);

  const isUntouchable = (mon: PokemonInstance) =>
    (mon.isShiny && !effectiveSettings.autoReleaseShinies) ||
    isPokemonProtectedFromHabitat(state, mon);

  const scoreByUid = new Map<string, number>();
  const matchCountByUid = new Map<string, number>();
  for (const mon of pool) {
    scoreByUid.set(mon.uid, calculateGeneticScore(mon));
    matchCountByUid.set(mon.uid, evaluateBreedingTargetMatch(mon, zoneTargets).matchCount);
  }

  // Si hay Ditto + 1 padre natural, el mejor ejemplar del género contrario en cola es mejora prioritaria (reemplaza a Ditto)
  let bestNaturalReplacementUid: string | null = null;
  if (dittoBreeder && (maleBreeder || femaleBreeder)) {
    const neededGender = maleBreeder ? 'F' : 'M';
    const eligibleNatural = pool
      .filter((mon) => !forceDisplaceSet.has(mon.uid) && mon.gender === neededGender)
      .sort((a, b) => comparePokemonQualityForZoneDesc(a, b, zoneTargets));
    if (eligibleNatural.length > 0) {
      bestNaturalReplacementUid = eligibleNatural[0].uid;
    }
  }

  const isUpgradeOverBreeders = (mon: PokemonInstance): boolean => {
    if (breeders.length === 0) return false;
    if (bestNaturalReplacementUid === mon.uid) return true;
    if (mon.gender === 'M') {
      if (maleBreeder) {
        return isCandidateBetterBreederForZone(mon, maleBreeder, zoneTargets).isBetter;
      }
      if (breeders.length === 1 && femaleBreeder) return true;
    } else if (mon.gender === 'F') {
      if (femaleBreeder) {
        return isCandidateBetterBreederForZone(mon, femaleBreeder, zoneTargets).isBetter;
      }
      if (breeders.length === 1 && maleBreeder) return true;
    } else if (genderlessBreeder) {
      return isCandidateBetterBreederForZone(mon, genderlessBreeder, zoneTargets).isBetter;
    }
    return false;
  };

  const compareWorstFirst = (a: PokemonInstance, b: PokemonInstance): number => {
    const matchDiff = (matchCountByUid.get(a.uid) ?? 0) - (matchCountByUid.get(b.uid) ?? 0);
    if (matchDiff !== 0) return matchDiff;
    const scDiff = (scoreByUid.get(a.uid) ?? 0) - (scoreByUid.get(b.uid) ?? 0);
    if (scDiff !== 0) return scDiff;
    const perfDiff = (isPerfectPokemon(a) ? 1 : 0) - (isPerfectPokemon(b) ? 1 : 0);
    if (perfDiff !== 0) return perfDiff;
    if (a.level !== b.level) return a.level - b.level;
    return a.uid.localeCompare(b.uid);
  };

  let surplus: PokemonInstance[] = [];
  if (breeders.length === 0) {
    const forced = pool.filter((p) => forceDisplaceSet.has(p.uid) && !isUntouchable(p));
    const remaining = pool.filter((p) => !forced.includes(p));
    let overflow: PokemonInstance[] = [];
    if (remaining.length > MAX_BACKLOG_PER_GROUP) {
      const rotatables = remaining.filter((p) => !isUntouchable(p)).sort(compareWorstFirst);
      overflow = rotatables.slice(0, Math.min(remaining.length - MAX_BACKLOG_PER_GROUP, rotatables.length));
    }
    surplus = [...forced, ...overflow];
  } else {
    const keepUpgrades = effectiveSettings.autoReleaseKeepUpgrades !== false;
    const untouchables: PokemonInstance[] = [];
    const forced: PokemonInstance[] = [];
    const upgrades: PokemonInstance[] = [];
    const nonUpgrades: PokemonInstance[] = [];

    for (const mon of pool) {
      if (isUntouchable(mon)) untouchables.push(mon);
      else if (forceDisplaceSet.has(mon.uid)) forced.push(mon);
      else if (keepUpgrades && isUpgradeOverBreeders(mon)) upgrades.push(mon);
      else nonUpgrades.push(mon);
    }

    // Si `autoReplaceBreeders` está activo, solo conservamos en cola el MEJOR candidato
    // pendiente de cada género (♂ / ♀ / sin género), liberando al hábitat los inferiores (ej. +3 vs +4).
    let keptUpgrades = upgrades;
    const demotedUpgrades: PokemonInstance[] = [];
    if (effectiveSettings.autoReplaceBreeders && upgrades.length > 1) {
      const bestByGender = new Map<string, PokemonInstance>();
      const sortedBestFirst = [...upgrades].sort((a, b) =>
        comparePokemonQualityForZoneDesc(a, b, zoneTargets),
      );
      for (const mon of sortedBestFirst) {
        const key = mon.gender ?? 'none';
        if (!bestByGender.has(key)) {
          bestByGender.set(key, mon);
        } else {
          demotedUpgrades.push(mon);
        }
      }
      keptUpgrades = Array.from(bestByGender.values());
    }

    const maxKeptUpgrades = Math.max(0, MAX_BACKLOG_PER_GROUP - untouchables.length);
    const overflowUpgrades =
      keptUpgrades.length > maxKeptUpgrades
        ? [...keptUpgrades]
            .sort(compareWorstFirst)
            .slice(0, keptUpgrades.length - maxKeptUpgrades)
        : [];

    surplus = [...forced, ...nonUpgrades, ...demotedUpgrades, ...overflowUpgrades].sort(
      compareWorstFirst,
    );
  }

  // Filtramos los que deben esperar evolución:
  // 1) Si `autoReleaseFinalStageOnly` está activo y no es etapa final.
  // 2) Espera automática de evolución en doble tipo: si aún no es compatible con `habitatId`
  //    y todavía puede evolucionar (ej. Charmander creciendo en Volador).
  // 3) Protección universal de último macho (`♂`), última hembra (`♀`) o último sin género
  //    de su línea protegida (`breeding` / `pc` / `evaluation`), respetando que las
  //    pre-evoluciones ramificadas (ej. Pikachu, Eevee) quedan respaldadas por sus etapas
  //    evolucionadas protegidas (ej. Raichu ♀ respalda a Pikachu ♀).
  const protectedPool = state.pokemon.filter((mon) => {
    if (
      mon.location !== 'breeding' &&
      mon.location !== 'pc' &&
      mon.location !== 'evaluation' &&
      mon.location !== 'training'
    ) {
      return false;
    }
    const sp = getSpeciesById(mon.speciesId);
    return Boolean(sp && !sp.isDitto);
  });
  const displacedUidSet = new Set<string>();

  const toDisplace: PokemonInstance[] = [];
  for (const mon of surplus) {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) continue;
    const hasProtectedBackup = protectedPool.some(
      (other) =>
        other.uid !== mon.uid &&
        !displacedUidSet.has(other.uid) &&
        other.gender === mon.gender &&
        isPokemonProtectedLineageBackup(mon, other),
    );
    if (!hasProtectedBackup) {
      // Último macho / última hembra / último ejemplar sin género: nunca se autosuelta.
      continue;
    }
    if (!forceDisplaceSet.has(mon.uid)) {
      const effectivelyFinal = isEffectiveFinalStage(
        mon.speciesId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      );
      if (!isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId) && !effectivelyFinal) {
        continue;
      }
    }
    displacedUidSet.add(mon.uid);
    toDisplace.push(mon);
  }

  if (toDisplace.length === 0) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'evaluation',
    };
  }

  const toDisplaceSorted = [...toDisplace].sort((a, b) => {
    const valDiff = calculateVisitorCaptureReward(b).money - calculateVisitorCaptureReward(a).money;
    if (valDiff !== 0) return valDiff;
    return comparePokemonQualityDesc(a, b);
  });

  let nextHabitats = state.habitats;
  const movedToHabitatMap = new Map<string, HabitatId>();
  const releasedUids = new Set<string>();
  const unplaced: PokemonInstance[] = [];

  const findOpenHabitatForMon = (
    habitats: Record<HabitatId, HabitatState>,
    mon: PokemonInstance,
  ): HabitatId | null => {
    // 1. Prioridad absoluta: el propio hábitat de esta Zona de Cría
    const own = habitats[habitatId];
    if (
      own?.unlocked &&
      own.pokemonUids.length < own.capacity &&
      isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId)
    ) {
      return habitatId;
    }
    // 2. Fallback: 2.º hábitat compatible desbloqueado con menor llenado (doble tipo)
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) return null;
    const compat = getCompatibleHabitatIds(sp).filter((id) => id !== habitatId);
    let bestId: HabitatId | null = null;
    let lowestFill = Infinity;
    for (const hId of compat) {
      const h = habitats[hId];
      if (!h?.unlocked || h.capacity <= 0 || h.pokemonUids.length >= h.capacity) continue;
      const fill = h.pokemonUids.length / h.capacity;
      if (fill < lowestFill) {
        lowestFill = fill;
        bestId = hId;
      }
    }
    return bestId;
  };

  for (const displaced of toDisplaceSorted) {
    const openId = findOpenHabitatForMon(nextHabitats, displaced);
    if (openId) {
      const target = nextHabitats[openId];
      nextHabitats = {
        ...nextHabitats,
        [openId]: {
          ...target,
          pokemonUids: [...target.pokemonUids, displaced.uid],
        },
      };
      movedToHabitatMap.set(displaced.uid, openId);
      continue;
    }

    // Reemplazo del ocupante más barato (no Shiny / no Legendario) en el hábitat propio o compatible
    const sp = getSpeciesById(displaced.speciesId);
    let replaced = false;
    if (sp) {
      const compat = getCompatibleHabitatIds(sp);
      const checkOrder: HabitatId[] = compat.includes(habitatId)
        ? [habitatId, ...compat.filter((id) => id !== habitatId)]
        : compat;
      const displacedValue = calculateVisitorCaptureReward(displaced).money;

      for (const hId of checkOrder) {
        const h = nextHabitats[hId];
        if (!h?.unlocked || h.capacity <= 0) continue;
        let cheapestUid: string | null = null;
        let cheapestMoney = Infinity;
        for (const occUid of h.pokemonUids) {
          const occ = pokemonByUid.get(occUid);
          if (!occ || occ.isShiny) continue;
          if (getSpeciesById(occ.speciesId)?.isLegendary) continue;
          const money = calculateVisitorCaptureReward(occ).money;
          if (money < cheapestMoney) {
            cheapestMoney = money;
            cheapestUid = occUid;
          }
        }
        if (cheapestUid && displacedValue > cheapestMoney) {
          nextHabitats = {
            ...nextHabitats,
            [hId]: {
              ...h,
              pokemonUids: [...h.pokemonUids.filter((u) => u !== cheapestUid), displaced.uid],
            },
          };
          movedToHabitatMap.delete(cheapestUid);
          releasedUids.add(cheapestUid);
          movedToHabitatMap.set(displaced.uid, hId);
          replaced = true;
          break;
        }
      }
    }
    if (!replaced) {
      unplaced.push(displaced);
    }
  }

  const protectedInPoolCount = pool.length - toDisplace.length;
  const availableQueueSlots = Math.max(0, MAX_BACKLOG_PER_GROUP - protectedInPoolCount);
  const queuedPendingSet = new Set<string>();
  for (let i = 0; i < unplaced.length; i += 1) {
    if (i < availableQueueSlots) {
      queuedPendingSet.add(unplaced[i].uid);
    } else {
      releasedUids.add(unplaced[i].uid);
    }
  }

  const removedFromQueue = new Set([...movedToHabitatMap.keys(), ...releasedUids]);
  const nextQueueUids = zone.queueUids.filter((uid) => !removedFromQueue.has(uid));

  const targetHabitat = nextHabitats[habitatId];
  const nextZones = getHabitatBreedingZones(targetHabitat).map((z) =>
    z.id === zoneId ? { ...z, queueUids: nextQueueUids } : z,
  );
  nextHabitats = {
    ...nextHabitats,
    [habitatId]: {
      ...targetHabitat,
      breedingZones: nextZones,
    },
  };

  const nextPokemon = state.pokemon
    .filter((p) => !releasedUids.has(p.uid))
    .map((p) => {
      const movedHId = movedToHabitatMap.get(p.uid);
      if (movedHId) {
        const copy: PokemonInstance = {
          ...p,
          location: 'habitat',
          habitatId: movedHId,
          breedingZoneId: null,
        };
        delete copy.pendingAutoRelease;
        return copy;
      }
      if (queuedPendingSet.has(p.uid)) {
        return p.pendingAutoRelease ? p : { ...p, pendingAutoRelease: true };
      }
      return p;
    });

  let newcomerOutcome: NewPokemonRouteOutcome = 'evaluation';
  if (newcomerUid) {
    if (releasedUids.has(newcomerUid)) newcomerOutcome = 'released';
    else if (movedToHabitatMap.has(newcomerUid)) newcomerOutcome = 'habitat';
  }

  return {
    state: {
      ...state,
      habitats: nextHabitats,
      pokemon: nextPokemon,
    },
    movedToHabitatUids: Array.from(movedToHabitatMap.keys()),
    releasedUids: Array.from(releasedUids),
    newcomerOutcome,
  };
}

export type BreedingZonePauseReason =
  | 'incubators_full'
  | 'backlog_full'
  | 'untouchables_full'
  | 'waiting_evolution'
  | null;

export type BreedingZonePhase = 'empty' | 'idle' | 'growing' | 'affinity' | 'breeding' | 'paused';

export interface BreedingZoneStatus {
  zoneId: string;
  habitatId: HabitatId;
  groupId: number | null;
  displaySpecies: Species | undefined;
  breeders: PokemonInstance[];
  teamCandidate: PokemonInstance | null;
  queue: PokemonInstance[];
  hasValidPair: boolean;
  hasDitto: boolean;
  isNaturalPair: boolean;
  hasNaturalMateAvailable: boolean;
  naturalMateCandidateUid: string | null;
  phase: BreedingZonePhase;
  affinityStage: 0 | 1 | 2 | 3;
  affinityEstablished: boolean;
  phaseProgressPct: number;
  totalProgressPct: number;
  secondsRemaining: number | null;
  pauseReason: BreedingZonePauseReason;
  betterMaleCandidate: BreederUpgradeInfo | null;
  betterFemaleCandidate: BreederUpgradeInfo | null;
  betterGenderlessCandidate: BreederUpgradeInfo | null;
  candidateUpgrades: Record<string, BreederUpgradeInfo>;
  canCompletePair: boolean;
  needsAttention: boolean;
}

export function evaluateBreedingZoneStatus(
  state: SaveState,
  habitatId: HabitatId,
  zone: BreedingZoneState,
): BreedingZoneStatus {
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const breeders = zone.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));
  const teamCandidate =
    zone.teamCandidateUid ? (pokemonByUid.get(zone.teamCandidateUid) ?? null) : null;
  const queue = zone.queueUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p));

  // Especie visible = etapa evolutiva más alta poseída dentro de esta zona (pareja + candidato + cola)
  let displaySpecies: Species | undefined;
  let bestDepth = -1;
  for (const mon of [...breeders, ...(teamCandidate ? [teamCandidate] : []), ...queue]) {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp || sp.isDitto) continue;
    const depth = getEvolutionStageIndex(sp.id);
    if (
      !displaySpecies ||
      depth > bestDepth ||
      (depth === bestDepth && sp.stats.total > displaySpecies.stats.total)
    ) {
      displaySpecies = sp;
      bestDepth = depth;
    }
  }
  if (!displaySpecies && zone.groupId !== null) {
    displaySpecies = getSpeciesById(zone.groupId);
  }

  if (zone.groupId === null) {
    return {
      zoneId: zone.id,
      habitatId,
      groupId: null,
      displaySpecies: undefined,
      breeders: [],
      teamCandidate: null,
      queue: [],
      hasValidPair: false,
      hasDitto: false,
      isNaturalPair: false,
      hasNaturalMateAvailable: false,
      naturalMateCandidateUid: null,
      phase: 'empty',
      affinityStage: 0,
      affinityEstablished: false,
      phaseProgressPct: 0,
      totalProgressPct: 0,
      secondsRemaining: null,
      pauseReason: null,
      betterMaleCandidate: null,
      betterFemaleCandidate: null,
      betterGenderlessCandidate: null,
      candidateUpgrades: {},
      canCompletePair: false,
      needsAttention: false,
    };
  }

  const hasValidPair = breeders.length === 2 && areBreedersCompatible(breeders[0], breeders[1]);
  const hasDitto = breeders.some((b) => getSpeciesById(b.speciesId)?.isDitto);
  const isNaturalPair = hasValidPair && !hasDitto;
  const pairKey = computeBreedingPairKey(zone.breederUids);
  const affinityEstablished =
    isNaturalPair && zone.affinityEstablished && zone.affinityPairKey === pairKey;

  const hasGrowingBreeder =
    breeders.some((b) => {
      const sp = getSpeciesById(b.speciesId);
      return sp && isBabySpecies(sp.id);
    });

  const effectiveSettings = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  // Pausas: 2 incubadoras fijas de esta Zona de Cría llenas o rancho lleno
  const zoneEggsCount = getBreedingZoneEggs(state, zone.id).length;
  const untouchableCount = queue.filter((m) => m.isShiny && !effectiveSettings.autoReleaseShinies).length;

  const groupSpecies = getSpeciesById(zone.groupId);
  const fullCycleSeconds = groupSpecies
    ? BREEDING_CYCLE_SECONDS[getLineGrowthTier(groupSpecies.id)]
    : BREEDING_CYCLE_SECONDS.normal;
  const affinityDuration = fullCycleSeconds * BREEDING_AFFINITY_RATIO;
  const breedingDuration = fullCycleSeconds * BREEDING_PRODUCTION_RATIO;
  const requiredSecondsForEgg = affinityEstablished ? breedingDuration : fullCycleSeconds;

  let pauseReason: BreedingZonePauseReason = null;
  if (hasValidPair) {
    if (!effectiveSettings.autoRelease && queue.length >= MAX_BACKLOG_PER_GROUP) {
      pauseReason = 'backlog_full';
    } else if (effectiveSettings.autoRelease && untouchableCount >= MAX_BACKLOG_PER_GROUP) {
      pauseReason = 'untouchables_full';
    } else if (
      zoneEggsCount >= INCUBATORS_PER_BREEDING_ZONE &&
      (zone.breedingProgress ?? 0) >= requiredSecondsForEgg
    ) {
      pauseReason = 'incubators_full';
    }
  }

  let phase: BreedingZonePhase = 'idle';
  let affinityStage: 0 | 1 | 2 | 3 = affinityEstablished ? 3 : 0;
  let phaseProgressPct = 0;
  let totalProgressPct = 0;
  let secondsRemaining: number | null = null;

  const speedMultiplier = zoneHasEquippedSpecialItem(zone, 'campana_alivio')
    ? SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER
    : 1;

  if (!hasValidPair) {
    phase = hasGrowingBreeder ? 'growing' : 'idle';
  } else if (affinityEstablished) {
    if (pauseReason !== null) {
      phase = 'paused';
    } else {
      phase = 'breeding';
      const progress = Math.max(0, Math.min(breedingDuration, zone.breedingProgress));
      phaseProgressPct = Math.round((progress / breedingDuration) * 100);
      totalProgressPct = phaseProgressPct;
      secondsRemaining = Math.max(0, (breedingDuration - progress) / speedMultiplier);
    }
  } else {
    const progress = Math.max(0, Math.min(fullCycleSeconds, zone.breedingProgress));
    if (progress < affinityDuration) {
      // La afinidad sigue avanzando aunque la puesta de huevo esté pausada (incubadoras o cola llena)
      phase = 'affinity';
      const ratio = progress / affinityDuration;
      affinityStage = ratio < 1 / 3 ? 1 : ratio < 2 / 3 ? 2 : 3;
      phaseProgressPct = Math.round(ratio * 100);
      if (pauseReason !== null) {
        totalProgressPct = phaseProgressPct;
        secondsRemaining = Math.max(0, (affinityDuration - progress) / speedMultiplier);
      } else {
        totalProgressPct = Math.round((progress / fullCycleSeconds) * 100);
        secondsRemaining = Math.max(0, (fullCycleSeconds - progress) / speedMultiplier);
      }
    } else if (pauseReason !== null) {
      phase = 'paused';
      affinityStage = 3;
    } else {
      phase = 'breeding';
      affinityStage = 3;
      phaseProgressPct = Math.round(((progress - affinityDuration) / breedingDuration) * 100);
      totalProgressPct = Math.round((progress / fullCycleSeconds) * 100);
      secondsRemaining = Math.max(0, (fullCycleSeconds - progress) / speedMultiplier);
    }
  }

  // Candidatos disponibles en la cola de esta zona y en PC para mejoras / pareja natural vs Ditto
  const maleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M');
  const femaleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F');
  const genderlessBreeder = breeders.find(
    (b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null,
  );
  const dittoBreeder = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  // Candidatos en la cola de ESTA Zona de Cría (solo esta zona) para evaluar mejoras de reproductores
  // (cualquier especie elegible para criar, es decir, cualquiera salvo los 19 bebés y Ditto)
  const queueReadyCandidates = queue.filter((m) => {
    const sp = getSpeciesById(m.speciesId);
    return sp && !isBabySpecies(sp.id) && !sp.isDitto;
  });

  // Para el aviso de pareja natural vs Ditto también revisamos el PC (sin tocar otras zonas de cría)
  const pcReadyCandidates = state.pokemon.filter((p) => {
    if (p.location !== 'pc' || !canMemberBelongToZoneGroup(p, zone.groupId!)) return false;
    const sp = getSpeciesById(p.speciesId);
    return sp && !isBabySpecies(sp.id) && !sp.isDitto;
  });

  const zoneTargets = getZoneBreedingTargets(zone, habitatId);
  const sortByZoneQuality = (a: PokemonInstance, b: PokemonInstance): number =>
    comparePokemonQualityForZoneDesc(a, b, zoneTargets);

  // Aviso de pareja natural disponible cuando Ditto está en la pareja
  let hasNaturalMateAvailable = false;
  let naturalMateCandidateUid: string | null = null;
  if (dittoBreeder && (maleBreeder || femaleBreeder)) {
    const neededGender = maleBreeder ? 'F' : 'M';
    const naturalMates = [...queueReadyCandidates, ...pcReadyCandidates]
      .filter((c) => c.gender === neededGender)
      .sort(sortByZoneQuality);
    if (naturalMates.length > 0) {
      hasNaturalMateAvailable = true;
      naturalMateCandidateUid = naturalMates[0].uid;
    }
  }

  let betterMaleCandidate: BreederUpgradeInfo | null = null;
  let betterFemaleCandidate: BreederUpgradeInfo | null = null;
  let betterGenderlessCandidate: BreederUpgradeInfo | null = null;
  let canCompletePair = false;
  const candidateUpgrades: Record<string, BreederUpgradeInfo> = {};

  const males = queueReadyCandidates.filter((c) => c.gender === 'M').sort(sortByZoneQuality);
  const females = queueReadyCandidates.filter((c) => c.gender === 'F').sort(sortByZoneQuality);
  const genderless = queueReadyCandidates
    .filter((c) => c.gender === null)
    .sort(sortByZoneQuality);

  const formatUpgradeLabel = (
    prefix: string,
    matchDelta: number,
    scoreDelta: number,
  ): string => {
    if (matchDelta > 0 && scoreDelta > 0) {
      return `${prefix} (🎯+${matchDelta}, +${scoreDelta})`;
    }
    if (matchDelta > 0) {
      return `${prefix} (🎯+${matchDelta})`;
    }
    return `${prefix} (+${scoreDelta})`;
  };

  if (breeders.length === 1) {
    const solo = breeders[0];
    for (const cand of queueReadyCandidates) {
      if (!areBreedersCompatible(solo, cand)) continue;
      canCompletePair = true;
      const sc = calculateGeneticScore(cand);
      const sym = cand.gender === 'M' ? '♂' : cand.gender === 'F' ? '♀' : '';
      candidateUpgrades[cand.uid] = {
        uid: cand.uid,
        score: sc,
        delta: sc,
        matchDelta: evaluateBreedingTargetMatch(cand, zoneTargets).matchCount,
        replacesUid: null,
        label: sym ? `Completa pareja ${sym}` : 'Completa pareja',
      };
    }
  }

  if (maleBreeder) {
    for (const cand of males) {
      const cmp = isCandidateBetterBreederForZone(cand, maleBreeder, zoneTargets);
      if (cmp.isBetter) {
        const sc = calculateGeneticScore(cand);
        const info: BreederUpgradeInfo = {
          uid: cand.uid,
          score: sc,
          delta: cmp.scoreDelta,
          matchDelta: cmp.matchDelta,
          replacesUid: maleBreeder.uid,
          label: formatUpgradeLabel('Mejor ♂', cmp.matchDelta, cmp.scoreDelta),
        };
        candidateUpgrades[cand.uid] = info;
        if (!betterMaleCandidate) {
          betterMaleCandidate = info;
        }
      }
    }
  } else if (dittoBreeder && femaleBreeder) {
    for (const cand of males) {
      const cmp = isCandidateBetterBreederForZone(cand, dittoBreeder, zoneTargets);
      const sc = calculateGeneticScore(cand);
      const info: BreederUpgradeInfo = {
        uid: cand.uid,
        score: sc,
        delta: cmp.scoreDelta,
        matchDelta: cmp.matchDelta,
        replacesUid: dittoBreeder.uid,
        label:
          cmp.matchDelta > 0
            ? `Pareja natural ♂ (🎯+${cmp.matchDelta})`
            : cmp.scoreDelta > 0
              ? `Mejor ♂ vs Ditto (+${cmp.scoreDelta})`
              : 'Pareja natural ♂ (vs Ditto)',
      };
      candidateUpgrades[cand.uid] = info;
      if (!betterMaleCandidate) {
        betterMaleCandidate = info;
      }
    }
  }

  if (femaleBreeder) {
    for (const cand of females) {
      const cmp = isCandidateBetterBreederForZone(cand, femaleBreeder, zoneTargets);
      if (cmp.isBetter) {
        const sc = calculateGeneticScore(cand);
        const info: BreederUpgradeInfo = {
          uid: cand.uid,
          score: sc,
          delta: cmp.scoreDelta,
          matchDelta: cmp.matchDelta,
          replacesUid: femaleBreeder.uid,
          label: formatUpgradeLabel('Mejor ♀', cmp.matchDelta, cmp.scoreDelta),
        };
        candidateUpgrades[cand.uid] = info;
        if (!betterFemaleCandidate) {
          betterFemaleCandidate = info;
        }
      }
    }
  } else if (dittoBreeder && maleBreeder) {
    for (const cand of females) {
      const cmp = isCandidateBetterBreederForZone(cand, dittoBreeder, zoneTargets);
      const sc = calculateGeneticScore(cand);
      const info: BreederUpgradeInfo = {
        uid: cand.uid,
        score: sc,
        delta: cmp.scoreDelta,
        matchDelta: cmp.matchDelta,
        replacesUid: dittoBreeder.uid,
        label:
          cmp.matchDelta > 0
            ? `Pareja natural ♀ (🎯+${cmp.matchDelta})`
            : cmp.scoreDelta > 0
              ? `Mejor ♀ vs Ditto (+${cmp.scoreDelta})`
              : 'Pareja natural ♀ (vs Ditto)',
      };
      candidateUpgrades[cand.uid] = info;
      if (!betterFemaleCandidate) {
        betterFemaleCandidate = info;
      }
    }
  }

  if (genderlessBreeder) {
    for (const cand of genderless) {
      const cmp = isCandidateBetterBreederForZone(cand, genderlessBreeder, zoneTargets);
      if (cmp.isBetter) {
        const sc = calculateGeneticScore(cand);
        const info: BreederUpgradeInfo = {
          uid: cand.uid,
          score: sc,
          delta: cmp.scoreDelta,
          matchDelta: cmp.matchDelta,
          replacesUid: genderlessBreeder.uid,
          label: formatUpgradeLabel('Mejor', cmp.matchDelta, cmp.scoreDelta),
        };
        candidateUpgrades[cand.uid] = info;
        if (!betterGenderlessCandidate) {
          betterGenderlessCandidate = info;
        }
      }
    }
  }

  const missingEvolutionItem = Boolean(
    effectiveSettings.autoRelease &&
      effectiveSettings.autoReleaseFinalStageOnly &&
      getZoneMissingEvolutionItemWarning(zone, habitatId) !== null,
  );
  const hasPendingEvolution = [...breeders, ...queue].some((m) => m.pendingEvolution === true);

  const needsAttention = Boolean(
    hasNaturalMateAvailable ||
      canCompletePair ||
      betterMaleCandidate ||
      betterFemaleCandidate ||
      betterGenderlessCandidate ||
      pauseReason === 'backlog_full' ||
      pauseReason === 'untouchables_full' ||
      missingEvolutionItem ||
      hasPendingEvolution,
  );

  return {
    zoneId: zone.id,
    habitatId,
    groupId: zone.groupId,
    displaySpecies,
    breeders,
    teamCandidate,
    queue,
    hasValidPair,
    hasDitto,
    isNaturalPair,
    hasNaturalMateAvailable,
    naturalMateCandidateUid,
    phase,
    affinityStage,
    affinityEstablished,
    phaseProgressPct,
    totalProgressPct,
    secondsRemaining,
    pauseReason,
    betterMaleCandidate,
    betterFemaleCandidate,
    betterGenderlessCandidate,
    candidateUpgrades,
    canCompletePair,
    needsAttention,
  };
}

export interface BreedingZoneTargetOption {
  habitatId: HabitatId;
  zoneId: string;
  zoneIndex: number;
  zoneGroupId: number | null;
  zoneGroupName: string | null;
  isEmptyZone: boolean;
  canAssignAsBreeder: boolean;
  canAssignAsQueue: boolean;
  breederCount: number;
  breederFreeSlots: number;
  queueCount: number;
  queueFreeSlots: number;
  breederDisabledReason: string | null;
}

export interface HabitatBreedingTargets {
  habitatId: HabitatId;
  totalZones: number;
  freeZonesCount: number;
  zones: BreedingZoneTargetOption[];
}

/**
 * Devuelve los hábitats desbloqueados compatibles y sus Zonas de Cría disponibles
 * (con conteo de slots libres) para enviar un Pokémon concreto desde el PC.
 */
export function getBreedingTargetsForPokemon(
  state: SaveState,
  pokemon: PokemonInstance,
  options?: { excludeZoneId?: string },
): HabitatBreedingTargets[] {
  const sp = getSpeciesById(pokemon.speciesId);
  if (!sp) return [];

  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const result: HabitatBreedingTargets[] = [];
  const orderedUnlockedIds = getOrderedUnlockedHabitatIds(state);

  for (const hId of orderedUnlockedIds) {
    const hState = state.habitats[hId];
    if (!hState || !hState.unlocked) continue;

    const allZones = getHabitatBreedingZones(hState);
    const isHabitatDirectlyCompatible =
      !sp.isDitto &&
      isSpeciesCompatibleWithHabitatBreeding(
        sp.id,
        hId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      );

    const matchingZones: BreedingZoneTargetOption[] = [];
    let freeZonesCount = 0;

    allZones.forEach((zone, idx) => {
      const isEmptyZone = zone.groupId === null;
      if (isEmptyZone && isHabitatDirectlyCompatible) {
        freeZonesCount += 1;
      }

      if (options?.excludeZoneId && zone.id === options.excludeZoneId) {
        return;
      }

      if (sp.isDitto || !isHabitatDirectlyCompatible) {
        // Ditto o contraparte cruzada de otro tipo solo pueden entrar en zonas ya asignadas compatibles
        if (isEmptyZone) return;
        if (!sp.isDitto && !canMemberBelongToZoneGroup(pokemon, zone.groupId!)) return;
      } else if (!isEmptyZone && !canMemberBelongToZoneGroup(pokemon, zone.groupId!)) {
        return;
      }

      const breederCount = zone.breederUids.length;
      const breederFreeSlots = Math.max(0, MAX_BREEDERS_PER_SPECIES - breederCount);
      const queueCount = zone.queueUids.length;
      const queueFreeSlots = Math.max(0, MAX_BACKLOG_PER_GROUP - queueCount);

      let canAssignAsBreeder = breederFreeSlots > 0;
      let breederDisabledReason: string | null = breederFreeSlots === 0 ? 'Pareja llena (2/2)' : null;

      if (canAssignAsBreeder && breederCount === 1) {
        const existing = pokemonByUid.get(zone.breederUids[0]);
        if (existing) {
          const incompat = areZoneBreedersSlotCompatible(existing, pokemon);
          if (incompat) {
            canAssignAsBreeder = false;
            breederDisabledReason = incompat;
          }
        }
      }

      const canAssignAsQueue = !sp.isDitto && queueFreeSlots > 0;
      const zoneGroupSp = zone.groupId !== null ? getSpeciesById(zone.groupId) : undefined;

      matchingZones.push({
        habitatId: hId,
        zoneId: zone.id,
        zoneIndex: idx + 1,
        zoneGroupId: zone.groupId,
        zoneGroupName: zoneGroupSp?.name ?? null,
        isEmptyZone,
        canAssignAsBreeder,
        canAssignAsQueue,
        breederCount,
        breederFreeSlots,
        queueCount,
        queueFreeSlots,
        breederDisabledReason,
      });
    });

    if (
      (sp.isDitto || !isHabitatDirectlyCompatible || options?.excludeZoneId) &&
      matchingZones.length === 0
    ) {
      continue;
    }

    result.push({
      habitatId: hId,
      totalZones: allZones.length,
      freeZonesCount,
      zones: matchingZones,
    });
  }

  return result;
}

export interface GroupActiveBreedingZoneSummary {
  habitatId: HabitatId;
  zoneId: string;
  zoneIndex: number;
  breederCount: number;
  queueCount: number;
  hasValidPair: boolean;
  needsAttention: boolean;
}

/**
 * Resume las Zonas de Cría activas de todos los hábitats que actualmente alojan a un `groupId`
 * (incluyendo zonas donde participa Ditto si `groupId === 132`).
 */
export function getGroupActiveBreedingZones(
  state: SaveState,
  groupId: number,
): GroupActiveBreedingZoneSummary[] {
  const summaries: GroupActiveBreedingZoneSummary[] = [];
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));

  for (const habitat of HABITATS) {
    const hState = state.habitats[habitat.id];
    if (!hState || !hState.unlocked) continue;
    const zones = getHabitatBreedingZones(hState);

    zones.forEach((zone, idx) => {
      if (zone.groupId === null) return;
      const matchesGroup =
        zone.groupId === groupId ||
        zone.breederUids.some((uid) => {
          const mon = pokemonByUid.get(uid);
          return mon ? getPokemonGroupId(mon) === groupId : false;
        }) ||
        zone.queueUids.some((uid) => {
          const mon = pokemonByUid.get(uid);
          return mon ? getPokemonGroupId(mon) === groupId : false;
        });
      if (!matchesGroup) return;

      const status = evaluateBreedingZoneStatus(state, habitat.id, zone);
      summaries.push({
        habitatId: habitat.id,
        zoneId: zone.id,
        zoneIndex: idx + 1,
        breederCount: status.breeders.length,
        queueCount: status.queue.length,
        hasValidPair: status.hasValidPair,
        needsAttention: status.needsAttention,
      });
    });
  }

  return summaries;
}

/** Cuenta cuántas Zonas de Cría de un hábitat desbloqueado requieren atención. */
export function getHabitatBreedingAttentionCount(state: SaveState, habitatId: HabitatId): number {
  const habitat = state.habitats[habitatId];
  if (!habitat || !habitat.unlocked) return 0;
  let count = 0;
  for (const zone of getHabitatBreedingZones(habitat)) {
    if (zone.groupId === null) continue;
    if (evaluateBreedingZoneStatus(state, habitatId, zone).needsAttention) {
      count += 1;
    }
  }
  return count;
}

/** Cuenta el total de Zonas de Cría con atención pendiente en todos los hábitats desbloqueados. */
export function getTotalBreedingAttentionCount(state: SaveState): number {
  let total = 0;
  for (const habitat of HABITATS) {
    total += getHabitatBreedingAttentionCount(state, habitat.id);
  }
  return total;
}

export type GlobalBreedingZoneBucket = 'attention' | 'active' | 'inactive' | 'empty';

export interface GlobalBreedingZoneEntry {
  habitatId: HabitatId;
  habitatOrderIndex: number;
  zone: BreedingZoneState;
  zoneIndex: number;
  status: BreedingZoneStatus;
  bucket: GlobalBreedingZoneBucket;
}

const GLOBAL_BREEDING_BUCKET_ORDER: Readonly<Record<GlobalBreedingZoneBucket, number>> = {
  attention: 0,
  active: 1,
  inactive: 2,
  empty: 3,
};

/**
 * Devuelve todas las Zonas de Cría de los hábitats desbloqueados ordenadas en 4 bloques:
 * 1. Ocupadas que requieren atención (`status.needsAttention`)
 * 2. Ocupadas activas con pareja válida sin avisos (`status.hasValidPair`)
 * 3. Ocupadas sin criar (`!status.hasValidPair`: 1 solo progenitor, 0 progenitores o pre-evoluciones creciendo)
 * 4. Vacías (`zone.groupId === null`)
 * Dentro de cada bloque se respeta el orden personalizado de hábitats (`getOrderedUnlockedHabitatIds`)
 * y después el índice de zona dentro de cada hábitat.
 */
export function getOrderedGlobalBreedingZones(state: SaveState): GlobalBreedingZoneEntry[] {
  const orderedUnlockedIds = getOrderedUnlockedHabitatIds(state);
  const entries: GlobalBreedingZoneEntry[] = [];

  orderedUnlockedIds.forEach((habitatId, habitatOrderIndex) => {
    const habitat = state.habitats[habitatId];
    if (!habitat || !habitat.unlocked) return;
    const zones = getHabitatBreedingZones(habitat);

    zones.forEach((zone, zoneIndex) => {
      const status = evaluateBreedingZoneStatus(state, habitatId, zone);
      const bucket: GlobalBreedingZoneBucket =
        zone.groupId === null
          ? 'empty'
          : status.needsAttention
            ? 'attention'
            : status.hasValidPair
              ? 'active'
              : 'inactive';
      entries.push({
        habitatId,
        habitatOrderIndex,
        zone,
        zoneIndex,
        status,
        bucket,
      });
    });
  });

  entries.sort((a, b) => {
    const bucketDiff = GLOBAL_BREEDING_BUCKET_ORDER[a.bucket] - GLOBAL_BREEDING_BUCKET_ORDER[b.bucket];
    if (bucketDiff !== 0) return bucketDiff;
    if (a.habitatOrderIndex !== b.habitatOrderIndex) {
      return a.habitatOrderIndex - b.habitatOrderIndex;
    }
    return a.zoneIndex - b.zoneIndex;
  });

  return entries;
}

export interface ZoneVacateSummary {
  groupId: number;
  groupName: string;
  memberCount: number;
  hasAffinity: boolean;
  incubatingEggsCount: number;
  equippedItems: BreedingZoneItemId[];
}

export function getZoneVacateSummary(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): ZoneVacateSummary | null {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone || zone.groupId === null) return null;
  const groupSpecies = getSpeciesById(zone.groupId);
  const equippedItems: BreedingZoneItemId[] = [...getZoneEquippedSpecialItemIds(zone)];

  const incubatingEggsCount = state.eggs.filter(
    (egg) =>
      egg.source === 'breeding' && egg.habitatId === habitatId && egg.breedingZoneId === zoneId,
  ).length;

  return {
    groupId: zone.groupId,
    groupName: groupSpecies?.name ?? `#${zone.groupId}`,
    memberCount:
      zone.breederUids.length + zone.queueUids.length + (zone.teamCandidateUid ? 1 : 0),
    hasAffinity: Boolean(zone.affinityEstablished),
    incubatingEggsCount,
    equippedItems,
  };
}

/**
 * Libera completamente una Zona de Cría ocupada:
 * - Devuelve todos sus padres y cola al PC (`location: 'pc'`).
 * - Devuelve sus objetos equipados (Evolutivo y Especial) a la mochila.
 * - Deja `groupId: null` y reinicia progreso/afinidad (huevos ya incubando aplican regla de huérfanos).
 */
export function vacateBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
): ActionResult<SaveState> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }
  const memberSet = new Set([
    ...zone.breederUids,
    ...zone.queueUids,
    ...(zone.teamCandidateUid ? [zone.teamCandidateUid] : []),
  ]);
  const nextPokemon = state.pokemon.map((p) => {
    if (!memberSet.has(p.uid)) return p;
    const copy: PokemonInstance = {
      ...p,
      location: 'pc',
      habitatId: null,
      breedingZoneId: null,
    };
    delete copy.pendingAutoRelease;
    return copy;
  });

  const nextState = updateHabitatZone(
    { ...state, pokemon: nextPokemon },
    habitatId,
    zoneId,
    (z) => ({
      ...z,
      groupId: null,
      useCustomSettings: false,
      targetNature: null,
      targetAbility: null,
      breederUids: [],
      teamCandidateUid: null,
      queueUids: [],
      breedingProgress: 0,
      affinityEstablished: false,
      affinityPairKey: undefined,
      slotSpecialItems: [null, null] as [
        ZoneBreedingSpecialItemId | null,
        ZoneBreedingSpecialItemId | null,
      ],
      breederSpecialItems: {},
      equippedEvolutionItemId: null,
      equippedSpecialItemId: null,
      equippedItemId: null,
    }),
  );

  return { ok: true, state: nextState };
}

export type AssignFamilyPairMode = 'single' | 'best_pair' | 'pair_with_ditto';
export type AssignFamilyOverflowAction = 'leave_pc' | 'to_queue' | 'to_habitat';

export interface AssignFamilyToZoneOptions {
  mode: AssignFamilyPairMode;
  selectedUid?: string;
  overflowAction: AssignFamilyOverflowAction;
  allowVacateOccupied?: boolean;
  habitatOverflowAllowSpecialUids?: readonly string[];
  detachFromBattleTeam?: boolean;
  detachFromTraining?: boolean;
  teamReplacementsByUid?: Readonly<Record<string, string | null>>;
}

export interface AssignFamilyToZoneOutcome {
  state: SaveState;
  assignedBreeders: number;
  assignedQueue: number;
  sentToHabitat: number;
  keptInPc: number;
}

/**
 * Asigna una familia desde el PC a una Zona de Cría en un flujo completo:
 * - Opcionalmente desaloja primero la zona si está ocupada (`allowVacateOccupied`).
 * - Permite elegir `Solo uno` o `Mejor pareja` (`♂ + ♀`).
 * - Permite elegir qué hacer con los excedentes de la familia en PC:
 *   `leave_pc`, `to_queue` (hasta 5 huecos de cola) o `to_habitat` (protegiendo Shinies/Perfectos no autorizados).
 */
export function assignFamilyToBreedingZone(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  groupId: number,
  options: AssignFamilyToZoneOptions,
): ActionResult<AssignFamilyToZoneOutcome> {
  const zone = findBreedingZone(state, habitatId, zoneId);
  if (!zone) {
    return { ok: false, error: 'Zona de Cría no encontrada.' };
  }

  let nextState = state;
  if (zone.groupId !== null) {
    if (!options.allowVacateOccupied) {
      return { ok: false, error: 'Esta Zona de Cría ya está ocupada.' };
    }
    const vacated = vacateBreedingZone(nextState, habitatId, zoneId);
    if (!vacated.ok) return vacated;
    nextState = vacated.state;
  }

  const allowTeamMembers = Boolean(options.detachFromBattleTeam);
  const allowTrainingMembers = Boolean(options.detachFromTraining);
  const pcCandidates = nextState.pokemon
    .filter((p) => {
      if (p.location === 'training') {
        if (!allowTrainingMembers) return false;
      } else if (p.location !== 'pc') {
        return false;
      }
      if (!allowTeamMembers && isPokemonInBattleTeam(nextState, p.uid)) return false;
      const sp = getSpeciesById(p.speciesId);
      if (!sp || sp.isDitto) return false;
      if (
        !isSpeciesCompatibleWithHabitatBreeding(
          p.speciesId,
          habitatId,
          nextState.discoveredSpeciesIds,
          nextState.leagueProgress,
        )
      )
        return false;
      return getPokemonGroupId(p) === groupId;
    })
    .sort((a, b) => {
      const aPrio =
        a.location === 'training' ? 2 : isPokemonInBattleTeam(nextState, a.uid) ? 1 : 0;
      const bPrio =
        b.location === 'training' ? 2 : isPokemonInBattleTeam(nextState, b.uid) ? 1 : 0;
      if (aPrio !== bPrio) return aPrio - bPrio;
      return comparePokemonQualityDesc(a, b);
    });

  if (pcCandidates.length === 0) {
    return { ok: false, error: 'No hay ejemplares compatibles de esta familia en el PC.' };
  }

  const chosenBreederUids: string[] = [];
  if (options.mode === 'single') {
    const picked =
      (options.selectedUid
        ? pcCandidates.find((p) => p.uid === options.selectedUid)
        : undefined) ?? pcCandidates[0];
    chosenBreederUids.push(picked.uid);
  } else if (options.mode === 'pair_with_ditto') {
    chosenBreederUids.push(pcCandidates[0].uid);
    const freeDitto = nextState.pokemon.find(
      (p) =>
        p.location === 'pc' &&
        !isPokemonInBattleTeam(nextState, p.uid) &&
        Boolean(getSpeciesById(p.speciesId)?.isDitto),
    );
    if (freeDitto) {
      chosenBreederUids.push(freeDitto.uid);
    }
  } else {
    // Mejor pareja compatible (♂ + ♀ si existe —incluyendo pareja cruzada—, o mejor ejemplar)
    const bestMale = pcCandidates.find((p) => p.gender === 'M');
    const bestFemale = pcCandidates.find((p) => p.gender === 'F');
    if (bestMale && bestFemale) {
      chosenBreederUids.push(bestMale.uid, bestFemale.uid);
    } else {
      const primary = bestMale ?? bestFemale ?? pcCandidates[0];
      chosenBreederUids.push(primary.uid);
      const neededGender = primary.gender === 'M' ? 'F' : primary.gender === 'F' ? 'M' : null;
      if (neededGender) {
        const crossMate = nextState.pokemon
          .filter((p) => {
            if (p.uid === primary.uid) return false;
            if (p.location === 'training') {
              if (!allowTrainingMembers) return false;
            } else if (p.location !== 'pc') {
              return false;
            }
            if (!allowTeamMembers && isPokemonInBattleTeam(nextState, p.uid)) return false;
            if (p.gender !== neededGender) return false;
            const sp = getSpeciesById(p.speciesId);
            if (!sp || sp.isDitto) return false;
            if (getPokemonGroupId(p) === groupId) return false;
            return canMemberBelongToZoneGroup(p, groupId);
          })
          .sort((a, b) => {
            const aPrio =
              a.location === 'training' ? 2 : isPokemonInBattleTeam(nextState, a.uid) ? 1 : 0;
            const bPrio =
              b.location === 'training' ? 2 : isPokemonInBattleTeam(nextState, b.uid) ? 1 : 0;
            if (aPrio !== bPrio) return aPrio - bPrio;
            return comparePokemonQualityDesc(a, b);
          })[0];
        if (crossMate) {
          chosenBreederUids.push(crossMate.uid);
        }
      }
    }
  }

  let assignedBreeders = 0;
  for (const uid of chosenBreederUids) {
    const monBefore = nextState.pokemon.find((p) => p.uid === uid);
    const isTeamMember = isPokemonInBattleTeam(nextState, uid);
    const isTrainingMember = monBefore?.location === 'training';
    const res = assignPokemonToBreedingZone(
      nextState,
      habitatId,
      zoneId,
      uid,
      'breeder',
      isTeamMember || isTrainingMember
        ? {
            detachFromBattleTeam: isTeamMember,
            detachFromTraining: isTrainingMember,
            teamReplacementUid: isTeamMember ? (options.teamReplacementsByUid?.[uid] ?? null) : null,
          }
        : undefined,
    );
    if (!res.ok) {
      if (isTeamMember || isTrainingMember) {
        return res;
      }
      continue;
    }
    nextState = res.state;
    assignedBreeders += 1;
  }

  if (assignedBreeders === 0) {
    return { ok: false, error: 'No se pudo asignar ningún reproductor a la Zona de Cría.' };
  }

  const chosenSet = new Set(chosenBreederUids);
  const remaining = pcCandidates.filter(
    (p) =>
      !chosenSet.has(p.uid) &&
      p.location === 'pc' &&
      !p.isFavorite &&
      !isPokemonInBattleTeam(nextState, p.uid),
  );

  let assignedQueue = 0;
  let sentToHabitat = 0;

  if (options.overflowAction === 'to_queue' && remaining.length > 0) {
    // Priorizamos pre-evoluciones con mejor score proyectado y luego mejores ejemplares
    const sortedForQueue = [...remaining].sort((a, b) => {
      const aSp = getSpeciesById(a.speciesId);
      const bSp = getSpeciesById(b.speciesId);
      const aPre = aSp && !aSp.isFinalStage ? 1 : 0;
      const bPre = bSp && !bSp.isFinalStage ? 1 : 0;
      if (aPre !== bPre) return bPre - aPre;
      return comparePokemonQualityDesc(a, b);
    });
    for (const mon of sortedForQueue) {
      const currentZone = findBreedingZone(nextState, habitatId, zoneId);
      if (!currentZone || currentZone.queueUids.length >= MAX_BACKLOG_PER_GROUP) break;
      const res = assignPokemonToBreedingZone(nextState, habitatId, zoneId, mon.uid, 'queue');
      if (res.ok) {
        nextState = res.state;
        assignedQueue += 1;
      }
    }
  } else if (options.overflowAction === 'to_habitat' && remaining.length > 0) {
    const allowedSpecials = new Set(options.habitatOverflowAllowSpecialUids ?? []);
    // Peor score primero para dejar los mejores en PC si se llenan los hábitats
    const sortedWorstFirst = [...remaining].sort(
      (a, b) => calculateGeneticScore(a) - calculateGeneticScore(b) || a.uid.localeCompare(b.uid),
    );
    for (const mon of sortedWorstFirst) {
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto || sp.isLegendary || mon.pendingEvolution) continue;
      if ((mon.isShiny || isPerfectPokemon(mon)) && !allowedSpecials.has(mon.uid)) continue;
      const sent = trySendPokemonToHabitatDirectly(nextState, habitatId, mon.uid);
      if (sent.placed) {
        nextState = sent.state;
        sentToHabitat += 1;
      }
    }
  }

  const keptInPc = Math.max(0, remaining.length - assignedQueue - sentToHabitat);

  return {
    ok: true,
    state: {
      state: nextState,
      assignedBreeders,
      assignedQueue,
      sentToHabitat,
      keptInPc,
    },
  };
}

export interface SendFamilyToHabitatsOptions {
  preferredHabitatId?: HabitatId;
  allowSpecialUids?: readonly string[];
}

export interface SendFamilyToHabitatsOutcome {
  state: SaveState;
  sentCount: number;
  keptCount: number;
}

/**
 * Envía en bloque los ejemplares en PC de una familia (`groupId`) hacia hábitats compatibles
 * con huecos libres, protegiendo Equipo, Entrenamiento, Favoritos, Ditto, Legendarios y
 * (salvo autorización explícita en `allowSpecialUids`) Shinies y Perfectos.
 */
export function sendFamilyPcToHabitats(
  state: SaveState,
  groupId: number,
  options?: SendFamilyToHabitatsOptions,
): ActionResult<SendFamilyToHabitatsOutcome> {
  const allowedSpecials = new Set(options?.allowSpecialUids ?? []);
  const eligible = state.pokemon
    .filter((mon) => {
      if (mon.location !== 'pc') return false;
      if (getPokemonGroupId(mon) !== groupId) return false;
      if (mon.isFavorite || mon.pendingEvolution) return false;
      if (isPokemonInBattleTeam(state, mon.uid)) return false;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto || sp.isLegendary) return false;
      if ((mon.isShiny || isPerfectPokemon(mon)) && !allowedSpecials.has(mon.uid)) {
        return false;
      }
      return true;
    })
    .sort(
      (a, b) => calculateGeneticScore(a) - calculateGeneticScore(b) || a.uid.localeCompare(b.uid),
    );

  if (eligible.length === 0) {
    return {
      ok: false,
      error: 'No hay ejemplares libres en el PC que se puedan enviar a un hábitat.',
    };
  }

  let nextState = state;
  let sentCount = 0;
  const orderedHabitats = getOrderedUnlockedHabitatIds(state);
  const preferred = options?.preferredHabitatId;

  for (const mon of eligible) {
    const firstHab =
      preferred && state.habitats[preferred]?.unlocked
        ? preferred
        : orderedHabitats.find((hId) => isSpeciesCompatibleWithHabitat(mon.speciesId, hId));
    if (!firstHab) continue;
    const sent = trySendPokemonToHabitatDirectly(nextState, firstHab, mon.uid);
    if (sent.placed) {
      nextState = sent.state;
      sentCount += 1;
    }
  }

  if (sentCount === 0) {
    return {
      ok: false,
      error: 'No hay huecos libres en hábitats compatibles desbloqueados.',
    };
  }

  return {
    ok: true,
    state: {
      state: nextState,
      sentCount,
      keptCount: Math.max(0, eligible.length - sentCount),
    },
  };
}

/**
 * Migración idempotente: si alguna Zona de Cría tiene más Pokémon en su Rancho (`queueUids`)
 * que `MAX_BACKLOG_PER_GROUP` (4), devuelve automáticamente los excedentes al PC sin pérdida.
 */
export function trimBreedingZoneQueuesToCap(state: SaveState): SaveState {
  const overflowUids = new Set<string>();
  let changed = false;

  const nextHabitats = { ...state.habitats };
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const hState = state.habitats[hId];
    const zones = hState.breedingZones;
    if (!zones || zones.length === 0) continue;

    let habitatChanged = false;
    const nextZones = zones.map((zone) => {
      if (zone.queueUids.length <= MAX_BACKLOG_PER_GROUP) return zone;
      habitatChanged = true;
      const kept = zone.queueUids.slice(0, MAX_BACKLOG_PER_GROUP);
      for (const uid of zone.queueUids.slice(MAX_BACKLOG_PER_GROUP)) {
        overflowUids.add(uid);
      }
      return {
        ...zone,
        queueUids: kept,
      };
    });

    if (habitatChanged) {
      changed = true;
      nextHabitats[hId] = {
        ...hState,
        breedingZones: nextZones,
      };
    }
  }

  if (!changed) return state;

  const nextPokemon = state.pokemon.map((mon) => {
    if (!overflowUids.has(mon.uid)) return mon;
    return {
      ...mon,
      location: 'pc' as const,
      habitatId: null,
      breedingZoneId: null,
      pendingAutoRelease: false,
    };
  });

  return {
    ...state,
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };
}

export interface BreederReplacementCandidate {
  pokemon: PokemonInstance;
  source: 'queue' | 'team_candidate' | 'pc';
  isDitto: boolean;
}

export interface BreederReplacementInfo {
  habitatId: HabitatId;
  zoneId: string;
  zoneIndex: number;
  groupId: number | null;
  partner: PokemonInstance | null;
  hasAffinity: boolean;
  breedingProgress: number;
  incubatingEggsCount: number;
  willEmptyZone: boolean;
  candidates: BreederReplacementCandidate[];
}

/**
 * Devuelve información de la Zona de Cría y candidatos compatibles para sustituir a un
 * reproductor activo (`breederUids`) cuando el jugador quiere moverlo al Equipo de Combate.
 * Devuelve `null` si el Pokémon no está criando activamente en una pareja.
 */
export function getBreederReplacementInfo(
  state: SaveState,
  pokemonUid: string,
): BreederReplacementInfo | null {
  const found = findPokemonBreedingZone(state, pokemonUid);
  if (!found || !found.zone.breederUids.includes(pokemonUid)) {
    return null;
  }

  const { habitatId, zone } = found;
  const hab = state.habitats[habitatId];
  const zones = hab ? getHabitatBreedingZones(hab) : [];
  const zoneIndex = Math.max(1, zones.findIndex((z) => z.id === zone.id) + 1);
  const partnerUid = zone.breederUids.find((uid) => uid !== pokemonUid) ?? null;
  const partner = partnerUid
    ? (state.pokemon.find((p) => p.uid === partnerUid) ?? null)
    : null;
  const partnerIsDitto = Boolean(partner && getSpeciesById(partner.speciesId)?.isDitto);
  const incubatingEggsCount = getBreedingZoneEggs(state, zone.id).length;
  const willEmptyZone =
    zone.breederUids.length <= 1 &&
    zone.queueUids.length === 0 &&
    !zone.teamCandidateUid;

  const teamUidSet = new Set(getBattleTeamUids(state));
  const queueSet = new Set(zone.queueUids);
  const zoneTargets = getZoneBreedingTargets(zone, habitatId);

  const candidates: BreederReplacementCandidate[] = [];

  for (const mon of state.pokemon) {
    if (mon.uid === pokemonUid) continue;
    if (partner && mon.uid === partner.uid) continue;
    if (teamUidSet.has(mon.uid)) continue;
    if (mon.location === 'habitat' || mon.location === 'training') continue;

    let source: 'queue' | 'team_candidate' | 'pc' | null = null;
    if (queueSet.has(mon.uid)) {
      source = 'queue';
    } else if (zone.teamCandidateUid === mon.uid) {
      source = 'team_candidate';
    } else if (mon.location === 'pc') {
      source = 'pc';
    }
    if (!source) continue;

    const sp = getSpeciesById(mon.speciesId);
    if (!sp) continue;
    if (isBabySpecies(sp.id)) continue;

    if (sp.isDitto) {
      // Ditto solo puede entrar si queda un compañero no-Ditto en la pareja
      if (!partner || partnerIsDitto) continue;
    } else {
      if (zone.groupId !== null) {
        if (!canMemberBelongToZoneGroup(mon, zone.groupId)) continue;
      } else if (
        !isSpeciesCompatibleWithHabitatBreeding(
          mon.speciesId,
          habitatId,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        )
      ) {
        continue;
      }
    }

    if (partner) {
      const incompat = areZoneBreedersSlotCompatible(partner, mon);
      if (incompat) continue;
    }

    candidates.push({
      pokemon: mon,
      source,
      isDitto: Boolean(sp.isDitto),
    });
  }

  const bucketRank = (c: BreederReplacementCandidate): number => {
    if (c.source === 'queue') return 0;
    if (c.source === 'team_candidate') return 1;
    return c.isDitto ? 3 : 2;
  };

  candidates.sort((a, b) => {
    const rankDiff = bucketRank(a) - bucketRank(b);
    if (rankDiff !== 0) return rankDiff;
    return comparePokemonQualityForZoneDesc(a.pokemon, b.pokemon, zoneTargets);
  });

  return {
    habitatId,
    zoneId: zone.id,
    zoneIndex,
    groupId: zone.groupId,
    partner,
    hasAffinity: Boolean(zone.affinityEstablished),
    breedingProgress: zone.breedingProgress,
    incubatingEggsCount,
    willEmptyZone,
    candidates,
  };
}

/**
 * Añade un Pokémon al Equipo de Combate y, si estaba criando en pareja y se indica
 * `replacementBreederUid`, realiza la sustitución del reproductor y el alta en equipo
 * de forma 100 % atómica.
 */
export function addBreederToBattleTeam(
  state: SaveState,
  pokemonUid: string,
  options?: { replacementBreederUid?: string | null },
): ActionResult<SaveState> {
  if (state.leagueProgress?.activeGauntlet) {
    return {
      ok: false,
      error: 'No puedes cambiar los miembros del equipo mientras tienes un reto de Liga en curso.',
    };
  }

  const currentTeam = getBattleTeamUids(state);
  if (currentTeam.includes(pokemonUid)) {
    return { ok: false, error: 'Este Pokémon ya está en tu Equipo de Combate.' };
  }
  if (currentTeam.length >= MAX_BATTLE_TEAM_SIZE) {
    return {
      ok: false,
      error: `Tu Equipo de Combate ya está completo (${MAX_BATTLE_TEAM_SIZE}/${MAX_BATTLE_TEAM_SIZE}). Retira antes a un miembro.`,
    };
  }

  const replacementUid = options?.replacementBreederUid ?? null;
  if (!replacementUid) {
    return addPokemonToBattleTeam(state, pokemonUid);
  }

  const found = findPokemonBreedingZone(state, pokemonUid);
  if (!found || !found.zone.breederUids.includes(pokemonUid)) {
    return {
      ok: false,
      error: 'El Pokémon seleccionado ya no está criando en una pareja.',
    };
  }

  const replacedRes = replaceBreederInBreedingZone(
    state,
    found.habitatId,
    found.zone.id,
    replacementUid,
    pokemonUid,
    { keepReplacedInPc: true },
  );
  if (!replacedRes.ok) {
    return replacedRes;
  }

  return addPokemonToBattleTeam(replacedRes.state, pokemonUid);
}
