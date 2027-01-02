import { pickDefaultMovesForSpecies } from '../data/battleCatalog';
import { HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import {
  getSpeciesRegionId,
  isEffectiveFinalStage,
  isSpeciesRegionUnlocked,
  type RegionId,
} from '../data/regions';
import {
  BURMY_SPECIES_ID,
  CLAMPERL_SPECIES_ID,
  COSMOEM_SPECIES_ID,
  getLineGrowthTier,
  getSpeciesById,
  getSpeciesGenderMode,
  GOREBYSS_SPECIES_ID,
  HITMONCHAN_SPECIES_ID,
  HITMONLEE_SPECIES_ID,
  HITMONTOP_SPECIES_ID,
  HUNTAIL_SPECIES_ID,
  isBabySpecies,
  isUnbranchedPreEvoGroup,
  LUNALA_SPECIES_ID,
  MOTHIM_SPECIES_ID,
  resolveSingleFinalStageId,
  SOLGALEO_SPECIES_ID,
  SPECIES_LIST,
  TYROGUE_SPECIES_ID,
  WORMADAM_SPECIES_ID,
} from '../data/speciesCatalog';
import { defaultRng, type Rng } from './rng';
import type {
  BreedingZoneItemId,
  EvolutionOption,
  EvolutionShopItemId,
  HabitatId,
  LeagueProgressState,
  PokemonInstance,
  SaveState,
  Species,
} from '../types';
import {
  BABY_GROWTH_SECONDS,
  BREEDING_XP_RATE_FACTOR,
  HABITAT_EVOLUTION_RULES,
  HABITAT_XP_RATE_FACTOR,
  ITEM_EVOLUTION_RULES,
  LEVEL_XP_MULTIPLIER,
  LUCKY_EGG_XP_MULTIPLIER,
  MAX_LEVEL,
  PC_XP_RATE_FACTOR,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
  TRAINING_EV_XP_RATE_FACTOR,
  TRAINING_XP_RATE_FACTOR,
  type ActionResult,
  type ItemEvolutionRuleEntry,
} from './constants';
import {
  applyAutoReplaceBreedersForZone,
  enforceAutoReleaseForBreedingZone,
  findBreedingZone,
  findSupplyTargetForSource,
  getHabitatBreedingZones,
  getHabitatEvolutionTarget,
  getItemEvolutionTarget,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  normalizeItemEvolutionRules,
  processBreedingZoneSupplyForSource,
  resolveEffectiveZoneSettings,
} from './breedingZoneEngine';
import {
  drainPendingAutoReleaseToHabitats,
  enforceAutoReleaseForGroup,
  getPokemonGroupId,
  getSpeciesBreedingConfig,
  isSpeciesCompatibleWithHabitat,
  registerDiscoveredSpecies,
} from './habitatEngine';
import { remapAbilityForEvolution } from './pokemonFactory';
import { getAvailableItemCount } from './shopEngine';
import { isTutorialActive } from './tutorialEngine';

/**
 * Curva progresiva en 2 tramos de tiempo (en segundos) necesario para subir 1 nivel:
 * - Niveles 1..55: crecimiento equilibrado (`base 40 s`, `exp 1.35`) escalado por el
 *   `growthTier` real de la línea evolutiva (`getLineGrowthTier`), evitando evoluciones
 *   instantáneas sin atascar la cola de 5 huecos en Zona de Cría (`fast 1→10`: ~7,5 min,
 *   `slow 1→36`: ~2,2 h, `slow 1→55`: ~5,4 h).
 * - Niveles 56..100: tramo endurecido (`(nivel - 55)^1.9 * 0.14`) para que Nv. 100 sea un
 *   objetivo real de varios días (`38 h` fast → `104,5 h` legendary).
 */
export function getSecondsForNextLevel(
  currentLevel: number,
  growthTier: Species['growthTier'],
): number {
  const safeLevel = Math.max(1, Math.min(MAX_LEVEL, currentLevel));
  const tierMult = LEVEL_XP_MULTIPLIER[growthTier];
  const highLevelExtra =
    safeLevel > 55 ? Math.pow(safeLevel - 55, 1.9) * 0.14 : 0;
  return 40 * tierMult * (1 + Math.pow(safeLevel, 1.35) * 0.06 + highLevelExtra);
}

/** Devuelve el tiempo (segundos) requerido para que un Pokémon bebé evolucione automáticamente. */
export function getBabyGrowthRequiredSeconds(speciesId: number): number {
  return BABY_GROWTH_SECONDS[getLineGrowthTier(speciesId)];
}

export function getAvailableEvolutions(
  pokemon: PokemonInstance,
  discoveredSpeciesIds?: readonly number[],
): EvolutionOption[] {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species || species.evolvesTo.length === 0) {
    return [];
  }
  return species.evolvesTo.filter((evo) => {
    if (pokemon.level < evo.level) return false;
    if (discoveredSpeciesIds && !isSpeciesRegionUnlocked(evo.id, discoveredSpeciesIds)) {
      return false;
    }
    return true;
  });
}

/**
 * Comprueba recursivamente si `startSpeciesId` puede alcanzar `targetSpeciesId`
 * siguiendo su árbol evolutivo (soporta ramas de 1 o varios saltos).
 */
export function canReachEvolutionTarget(
  startSpeciesId: number,
  targetSpeciesId: number,
  visited: Set<number> = new Set(),
): boolean {
  if (startSpeciesId === targetSpeciesId) return true;
  if (visited.has(startSpeciesId)) return false;
  visited.add(startSpeciesId);

  const species = getSpeciesById(startSpeciesId);
  if (!species) return false;

  for (const evo of species.evolvesTo) {
    if (canReachEvolutionTarget(evo.id, targetSpeciesId, visited)) {
      return true;
    }
  }
  return false;
}

export function applyEvolutionToInstance(
  pokemon: PokemonInstance,
  targetSpeciesId: number,
): PokemonInstance {
  const oldSpecies = getSpeciesById(pokemon.speciesId);
  const newSpecies = getSpeciesById(targetSpeciesId);
  if (!oldSpecies || !newSpecies) {
    throw new Error(
      `Evolución inválida: #${pokemon.speciesId} -> #${targetSpeciesId}.`,
    );
  }

  const nextAbility = remapAbilityForEvolution(pokemon.ability, oldSpecies, newSpecies);
  const newGenderMode = getSpeciesGenderMode(newSpecies);
  const nextGender =
    newGenderMode === 'male_only'
      ? 'M'
      : newGenderMode === 'female_only'
        ? 'F'
        : newGenderMode === 'genderless'
          ? null
          : pokemon.gender;
  const preservedMoves =
    pokemon.moves && pokemon.moves.length > 0
      ? pokemon.moves
      : pickDefaultMovesForSpecies(pokemon.speciesId, pokemon.level);
  const nextInstance: PokemonInstance = {
    ...pokemon,
    speciesId: newSpecies.id,
    gender: nextGender,
    ability: nextAbility,
    moves: preservedMoves,
    pendingEvolution: false,
  };
  if (nextInstance.babyGrowthProgress !== undefined) {
    delete nextInstance.babyGrowthProgress;
  }

  // Si ya alcanzó una etapa final, alcanzó la rama heredada o divergió a otra rama
  // desde la que ya no es alcanzable, limpiamos el marcador `inheritedBranchId`.
  if (
    nextInstance.inheritedBranchId !== undefined &&
    (nextInstance.inheritedBranchId === newSpecies.id ||
      newSpecies.isFinalStage ||
      !canReachEvolutionTarget(newSpecies.id, nextInstance.inheritedBranchId))
  ) {
    delete nextInstance.inheritedBranchId;
  }

  return nextInstance;
}

/**
 * Si un Pokémon alojado en un hábitat evoluciona y cambia de tipos perdiendo
 * compatibilidad con ese hábitat (ej. Eevee Normal -> Umbreon Siniestro),
 * lo retira de forma segura a 'evaluation' para no dejar estado inconsistente.
 */
function ensureHabitatCompatibilityAfterEvolution(
  state: SaveState,
  evolvedPokemon: PokemonInstance,
): SaveState {
  if (evolvedPokemon.location !== 'habitat' || !evolvedPokemon.habitatId) {
    return state;
  }

  if (isSpeciesCompatibleWithHabitat(evolvedPokemon.speciesId, evolvedPokemon.habitatId)) {
    return state;
  }

  const habitatId = evolvedPokemon.habitatId;
  const habitat = state.habitats[habitatId];

  const nextState: SaveState = {
    ...state,
    habitats: {
      ...state.habitats,
      [habitatId]: {
        ...habitat,
        pokemonUids: habitat.pokemonUids.filter((uid) => uid !== evolvedPokemon.uid),
      },
    },
    pokemon: state.pokemon.map((p) =>
      p.uid === evolvedPokemon.uid
        ? { ...evolvedPokemon, location: 'pc' as const, habitatId: null }
        : p,
    ),
  };

  return drainPendingAutoReleaseToHabitats(nextState, [habitatId]);
}

export function chooseEvolutionBranch(
  state: SaveState,
  pokemonUid: string,
  targetSpeciesId: number,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const available = getAvailableEvolutions(pokemon, state.discoveredSpeciesIds);
  const validOption = available.find((evo) => evo.id === targetSpeciesId);
  if (!validOption) {
    return {
      ok: false,
      error: `El ejemplar ${pokemonUid} (#${pokemon.speciesId}, Nv.${pokemon.level}) no puede evolucionar a #${targetSpeciesId}.`,
    };
  }

  const evolved = applyEvolutionToInstance(pokemon, targetSpeciesId);
  const discoveredSpeciesIds = registerDiscoveredSpecies(
    state.discoveredSpeciesIds,
    evolved.speciesId,
  );

  let nextState: SaveState = {
    ...state,
    discoveredSpeciesIds,
    pokemon: state.pokemon.map((p) => (p.uid === pokemonUid ? evolved : p)),
  };

  nextState = ensureHabitatCompatibilityAfterEvolution(nextState, evolved);

  const evolvedAfterCheck = nextState.pokemon.find((p) => p.uid === evolved.uid);
  if (
    evolvedAfterCheck &&
    evolvedAfterCheck.habitatId &&
    evolvedAfterCheck.breedingZoneId &&
    (evolvedAfterCheck.location === 'breeding' || evolvedAfterCheck.location === 'evaluation')
  ) {
    const zone = findBreedingZone(
      nextState,
      evolvedAfterCheck.habitatId,
      evolvedAfterCheck.breedingZoneId,
    );
    const nextSingleFinal = resolveSingleFinalStageId(evolvedAfterCheck.speciesId);
    if (
      zone &&
      zone.groupId !== null &&
      nextSingleFinal !== null &&
      (zone.groupId === pokemon.speciesId || isUnbranchedPreEvoGroup(zone.groupId))
    ) {
      const hab = nextState.habitats[evolvedAfterCheck.habitatId];
      nextState = {
        ...nextState,
        habitats: {
          ...nextState.habitats,
          [evolvedAfterCheck.habitatId]: {
            ...hab,
            breedingZones: getHabitatBreedingZones(hab).map((z) =>
              z.id === zone.id ? { ...z, groupId: nextSingleFinal } : z,
            ),
          },
        },
      };
    }
  }

  const targetSpecies = getSpeciesById(evolved.speciesId);
  const refreshed = nextState.pokemon.find((p) => p.uid === evolved.uid);
  if (refreshed) {
    if (refreshed.location === 'evaluation' && refreshed.habitatId && refreshed.breedingZoneId) {
      const zoneBefore = findBreedingZone(nextState, refreshed.habitatId, refreshed.breedingZoneId);
      const effBefore = zoneBefore
        ? resolveEffectiveZoneSettings(nextState, refreshed.habitatId, zoneBefore).settings
        : null;
      if (effBefore?.autoReplaceBreeders) {
        nextState = applyAutoReplaceBreedersForZone(
          nextState,
          refreshed.habitatId,
          refreshed.breedingZoneId,
        ).state;
      }
      nextState = processBreedingZoneSupplyForSource(
        nextState,
        refreshed.habitatId,
        refreshed.breedingZoneId,
      ).state;
      const zoneAfter = findBreedingZone(nextState, refreshed.habitatId, refreshed.breedingZoneId);
      const effAfter = zoneAfter
        ? resolveEffectiveZoneSettings(nextState, refreshed.habitatId, zoneAfter).settings
        : null;
      if (effAfter?.autoRelease) {
        nextState = enforceAutoReleaseForBreedingZone(
          nextState,
          refreshed.habitatId,
          refreshed.breedingZoneId,
        ).state;
      }
    } else if (
      targetSpecies?.isFinalStage &&
      (refreshed.location === 'pc' || refreshed.location === 'evaluation')
    ) {
      const groupId = getPokemonGroupId(refreshed);
      if (getSpeciesBreedingConfig(nextState, groupId).autoRelease) {
        nextState = enforceAutoReleaseForGroup(nextState, groupId).state;
      }
    }
  }

  return { ok: true, state: nextState };
}

export interface EvolutionRecord {
  uid: string;
  fromSpeciesId: number;
  toSpeciesId: number;
}

export interface LevelingEvolutionTickResult {
  state: SaveState;
  evolved: EvolutionRecord[];
  pendingEvolutionUids: string[];
}

export type EvolutionGuideMethodKind =
  | 'level'
  | 'habitat'
  | 'item'
  | 'time'
  | 'gender_random';

export interface SpeciesEvolutionGuideEntry {
  targetSpeciesId: number;
  targetName: string;
  isRevealed: boolean;
  minLevel: number;
  methodKind: EvolutionGuideMethodKind;
  methodLabel: string;
}

/**
 * Construye la guía evolutiva sin spoilers para `SafariDexView`:
 * - Siempre muestra el método real de evolución en PKFary (nivel, hábitat, objeto, hora, género).
 * - Solo revela el nombre del destino si esa especie ya ha sido vista o capturada.
 */
export function getSpeciesEvolutionGuide(
  speciesId: number,
  discoveredSpeciesIds: readonly number[],
  seenSpeciesIds?: readonly number[],
  leagueProgress?: LeagueProgressState,
): SpeciesEvolutionGuideEntry[] {
  const species = getSpeciesById(speciesId);
  if (!species || species.evolvesTo.length === 0) return [];

  const revealedSet = new Set<number>(discoveredSpeciesIds);
  if (seenSpeciesIds) {
    for (const id of seenSpeciesIds) revealedSet.add(id);
  }

  const habitatRules = HABITAT_EVOLUTION_RULES[speciesId];
  const itemRules = ITEM_EVOLUTION_RULES[speciesId];
  const unlockedEvolvesTo = species.evolvesTo.filter((evo) =>
    isSpeciesRegionUnlocked(evo.id, discoveredSpeciesIds, leagueProgress),
  );
  const babyTimeMinutes = isBabySpecies(speciesId)
    ? Math.round(getBabyGrowthRequiredSeconds(speciesId) / 60)
    : null;

  return unlockedEvolvesTo.map((evo) => {
    const targetSpecies = getSpeciesById(evo.id);
    const targetName = targetSpecies?.name ?? `#${evo.id}`;
    const isRevealed = revealedSet.has(evo.id);

    // 0. Bebé que evoluciona por tiempo (congelado en Nv. 1)
    if (babyTimeMinutes !== null && speciesId !== TYROGUE_SPECIES_ID) {
      return {
        targetSpeciesId: evo.id,
        targetName,
        isRevealed,
        minLevel: 1,
        methodKind: 'time',
        methodLabel: `Tiempo (${babyTimeMinutes} min)`,
      };
    }

    // 1. ¿Evolución por objeto equipado en Zona de Cría (opcionalmente + hábitat/género)?
    if (itemRules) {
      for (const [itemId, entry] of Object.entries(itemRules) as Array<
        [BreedingZoneItemId, ItemEvolutionRuleEntry]
      >) {
        const rules = normalizeItemEvolutionRules(entry);
        for (const rule of rules) {
          if (rule.targetSpeciesId === evo.id) {
            const item = getBreedingItemById(itemId);
            const genderSuffix =
              rule.requiredGender === 'M' ? ' (♂)' : rule.requiredGender === 'F' ? ' (♀)' : '';
            const habitatSuffix = rule.requiredHabitatId
              ? ` en Hábitat ${HABITAT_MAP[rule.requiredHabitatId]?.type ?? rule.requiredHabitatId}`
              : '';
            return {
              targetSpeciesId: evo.id,
              targetName,
              isRevealed,
              minLevel: evo.level,
              methodKind: 'item',
              methodLabel: `Objeto: ${item?.name ?? itemId}${genderSuffix}${habitatSuffix} · Nv. ${evo.level}`,
            };
          }
        }
      }
    }

    // 2. ¿Evolución por hábitat/entorno?
    if (habitatRules) {
      for (const [habId, targetId] of Object.entries(habitatRules) as Array<[HabitatId, number]>) {
        if (targetId === evo.id) {
          const habConfig = HABITAT_MAP[habId];
          return {
            targetSpeciesId: evo.id,
            targetName,
            isRevealed,
            minLevel: evo.level,
            methodKind: 'habitat',
            methodLabel: `Hábitat ${habConfig?.type ?? habId} · Nv. ${evo.level}`,
          };
        }
      }
    }

    // 3. Reglas especiales de hora (Cosmoem) y género/aleatorio (Tyrogue)
    if (speciesId === COSMOEM_SPECIES_ID) {
      if (evo.id === SOLGALEO_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'time',
          methodLabel: `Día (08:00–19:59) · Nv. ${evo.level}`,
        };
      }
      if (evo.id === LUNALA_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'time',
          methodLabel: `Noche (20:00–07:59) · Nv. ${evo.level}`,
        };
      }
    }

    if (speciesId === TYROGUE_SPECIES_ID) {
      const tyrogueTimeLabel = `Tiempo (${babyTimeMinutes ?? 15} min)`;
      if (evo.id === HITMONCHAN_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: 1,
          methodKind: 'gender_random',
          methodLabel: `♂ (80 %) · ${tyrogueTimeLabel}`,
        };
      }
      if (evo.id === HITMONLEE_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: 1,
          methodKind: 'gender_random',
          methodLabel: `♀ (80 %) · ${tyrogueTimeLabel}`,
        };
      }
      if (evo.id === HITMONTOP_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: 1,
          methodKind: 'gender_random',
          methodLabel: `♂/♀ (20 %) · ${tyrogueTimeLabel}`,
        };
      }
    }

    // 3b. Reglas exclusivas por género (Clamperl, Burmy, Gardevoir ♀, Glalie ♂)
    if (targetSpecies) {
      const targetGenderMode = getSpeciesGenderMode(targetSpecies);
      if (
        (speciesId === CLAMPERL_SPECIES_ID ||
          speciesId === BURMY_SPECIES_ID ||
          species.evolvesTo.length > 1) &&
        (targetGenderMode === 'male_only' || targetGenderMode === 'female_only')
      ) {
        const genderGlyph = targetGenderMode === 'male_only' ? '♂' : '♀';
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'gender_random',
          methodLabel: `${genderGlyph} · Nivel ${evo.level}`,
        };
      }
    }

    // 4. Evolución estándar por nivel
    return {
      targetSpeciesId: evo.id,
      targetName,
      isRevealed,
      minLevel: evo.level,
      methodKind: 'level',
      methodLabel: `Nivel ${evo.level}`,
    };
  });
}

export function processLevelingAndEvolutionTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
  currentHour: number = new Date().getHours(),
  itemEvolutionRules: Readonly<
    Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRuleEntry>>>>
  > = ITEM_EVOLUTION_RULES,
  forcedLevelUpUids?: ReadonlySet<string>,
): LevelingEvolutionTickResult {
  if (dtSeconds <= 0 || state.pokemon.length === 0 || isTutorialActive(state)) {
    return { state, evolved: [], pendingEvolutionUids: [] };
  }

  const evolvedRecords: EvolutionRecord[] = [];
  const pendingEvolutionUids: string[] = [];
  let discoveredSpeciesIds = state.discoveredSpeciesIds;
  let anyChanged = false;

  /**
   * Comprueba una única evolución por objeto evolutivo equipado (inmediata sin exigir
   * subida de nivel, siempre que el Pokémon cumpla el nivel mínimo del objeto y su región esté desbloqueada).
   */
  const trySingleItemEvolution = (
    mon: PokemonInstance,
    equippedEvolutionItemId: BreedingZoneItemId | null,
  ): { pokemon: PokemonInstance; evolved: boolean; blockedByItem: boolean } => {
    const currSpecies = getSpeciesById(mon.speciesId);
    if (!currSpecies) return { pokemon: mon, evolved: false, blockedByItem: false };

    const available = getAvailableEvolutions(mon, discoveredSpeciesIds);
    if (available.length === 0) return { pokemon: mon, evolved: false, blockedByItem: false };

    const itemEvoTarget = getItemEvolutionTarget(
      currSpecies.id,
      equippedEvolutionItemId,
      mon.gender,
      mon.habitatId,
      itemEvolutionRules,
      discoveredSpeciesIds,
    );
    if (itemEvoTarget === null) {
      return { pokemon: mon, evolved: false, blockedByItem: false };
    }

    if (available.some((evo) => evo.id === itemEvoTarget)) {
      const fromId = mon.speciesId;
      const evolvedMon = applyEvolutionToInstance(mon, itemEvoTarget);
      evolvedRecords.push({
        uid: evolvedMon.uid,
        fromSpeciesId: fromId,
        toSpeciesId: itemEvoTarget,
      });
      discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, itemEvoTarget);
      anyChanged = true;
      return { pokemon: evolvedMon, evolved: true, blockedByItem: false };
    }

    // El objeto equipado marca una evolución concreta de mayor nivel (p. ej. Poliwhirl Nv.30 esperando Politoed Nv.36)
    return { pokemon: mon, evolved: false, blockedByItem: true };
  };

  /**
   * Comprueba una única evolución al subir 1 nivel (nivel, hábitat, hora, género o rama).
   * Como en los juegos clásicos de Pokémon, cada subida de nivel dispara como máximo 1 evolución.
   */
  const trySingleLevelUpEvolution = (
    mon: PokemonInstance,
    equippedEvolutionItemId: BreedingZoneItemId | null,
  ): PokemonInstance => {
    const currSpecies = getSpeciesById(mon.speciesId);
    if (!currSpecies) return mon;

    const available = getAvailableEvolutions(mon, discoveredSpeciesIds);
    if (available.length === 0) return mon;

    // Prioridad 1: Objeto evolutivo equipado (si aplica, evoluciona o bloquea la rama por defecto)
    const itemStep = trySingleItemEvolution(mon, equippedEvolutionItemId);
    if (itemStep.evolved || itemStep.blockedByItem) {
      return itemStep.pokemon;
    }

    // Prioridad 2: Evoluciones especiales por género/aleatorio u hora (Tyrogue, Cosmoem, Clamperl, Burmy)
    if (currSpecies.id === TYROGUE_SPECIES_ID) {
      const targetId =
        mon.gender === 'M'
          ? rng.next() < 0.8
            ? HITMONCHAN_SPECIES_ID
            : HITMONTOP_SPECIES_ID
          : rng.next() < 0.8
            ? HITMONLEE_SPECIES_ID
            : HITMONTOP_SPECIES_ID;
      if (available.some((evo) => evo.id === targetId)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, targetId);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        return evolvedMon;
      }
      return mon;
    }

    if (currSpecies.id === COSMOEM_SPECIES_ID) {
      const isDaytime = currentHour >= 8 && currentHour < 20;
      const targetId = isDaytime ? SOLGALEO_SPECIES_ID : LUNALA_SPECIES_ID;
      if (available.some((evo) => evo.id === targetId)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, targetId);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        return evolvedMon;
      }
      return mon;
    }

    if (currSpecies.id === CLAMPERL_SPECIES_ID) {
      const targetId = mon.gender === 'F' ? GOREBYSS_SPECIES_ID : HUNTAIL_SPECIES_ID;
      if (available.some((evo) => evo.id === targetId)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, targetId);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        return evolvedMon;
      }
      return mon;
    }

    if (currSpecies.id === BURMY_SPECIES_ID) {
      const targetId = mon.gender === 'M' ? MOTHIM_SPECIES_ID : WORMADAM_SPECIES_ID;
      if (available.some((evo) => evo.id === targetId)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, targetId);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        return evolvedMon;
      }
      return mon;
    }

    // Prioridad 3: Evolución determinada por el entorno del hábitat (Eevee, formas regionales, Nincada, Wurmple)
    const habitatEvoTarget = getHabitatEvolutionTarget(
      currSpecies.id,
      mon.habitatId,
      discoveredSpeciesIds,
    );
    if (habitatEvoTarget !== null) {
      if (available.some((evo) => evo.id === habitatEvoTarget)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, habitatEvoTarget);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: habitatEvoTarget,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, habitatEvoTarget);
        anyChanged = true;
        return evolvedMon;
      }
      return mon;
    } else if (currSpecies.id === 133 && mon.habitatId === 'normal') {
      // Eevee en el hábitat Normal espera sin marcarse como evolución manual hasta moverse a un hábitat elemental
      return mon;
    }

    // Prioridad 4: Evolución por defecto (no bloqueada por objeto ni por hábitat, y compatible con el género)
    const itemGatedTargetIds = new Set<number>();
    const currItemRules = itemEvolutionRules[currSpecies.id];
    if (currItemRules) {
      for (const entry of Object.values(currItemRules)) {
        for (const rule of normalizeItemEvolutionRules(entry)) {
          itemGatedTargetIds.add(rule.targetSpeciesId);
        }
      }
    }
    const habitatGatedTargetIds = new Set<number>(
      Object.values(HABITAT_EVOLUTION_RULES[currSpecies.id] ?? {}).filter(
        (id): id is number => typeof id === 'number',
      ),
    );

    const defaultCandidates = currSpecies.evolvesTo.filter((evo) => {
      if (!isSpeciesRegionUnlocked(evo.id, discoveredSpeciesIds)) return false;
      if (itemGatedTargetIds.has(evo.id)) return false;
      if (habitatGatedTargetIds.has(evo.id)) return false;
      const targetSp = getSpeciesById(evo.id);
      if (!targetSp) return false;
      const targetGenderMode = getSpeciesGenderMode(targetSp);
      if (targetGenderMode === 'male_only' && mon.gender !== 'M') return false;
      if (targetGenderMode === 'female_only' && mon.gender !== 'F') return false;
      return true;
    });

    if (defaultCandidates.length === 1) {
      const targetId = defaultCandidates[0].id;
      if (available.some((evo) => evo.id === targetId)) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, targetId);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        return evolvedMon;
      }
      // Existe una única evolución por defecto pero aún no alcanza su nivel (ej. Slowpoke Nv.36 -> Slowbro Nv.37)
      return mon;
    }

    if (defaultCandidates.length === 0) {
      // Todas las evoluciones posibles requieren piedra/objeto o hábitat (ej. Growlithe sin Piedra Fuego, Kirlia ♂ sin Piedra Alba)
      return mon;
    }

    // Evolución ramificada genérica restante
    const groupConfig = getSpeciesBreedingConfig(state, getPokemonGroupId(mon));
    if (groupConfig.autoEvolveBranch && mon.inheritedBranchId !== undefined) {
      const matchingOption = available.find((evo) =>
        canReachEvolutionTarget(evo.id, mon.inheritedBranchId!),
      );
      if (matchingOption) {
        const fromId = mon.speciesId;
        const evolvedMon = applyEvolutionToInstance(mon, matchingOption.id);
        evolvedRecords.push({
          uid: evolvedMon.uid,
          fromSpeciesId: fromId,
          toSpeciesId: matchingOption.id,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(
          discoveredSpeciesIds,
          matchingOption.id,
        );
        anyChanged = true;
        return evolvedMon;
      }
    }

    // Sin rama heredada o autoEvolveBranch desactivado -> queda pendiente de elección manual
    if (!mon.pendingEvolution) {
      anyChanged = true;
      pendingEvolutionUids.push(mon.uid);
      return {
        ...mon,
        pendingEvolution: true,
      };
    }
    pendingEvolutionUids.push(mon.uid);
    return mon;
  };

  const updatedPokemonList: PokemonInstance[] = state.pokemon.map((original) => {
    const species = getSpeciesById(original.speciesId);
    if (!species) return original;

    let current = original;

    // 1. Ganancia orgánica de nivel + comprobación evolutiva 1:1 en cada subida de nivel:
    //    - Hábitat, Zona de Cría y Cola de Cría (`evaluation` con hábitat): 1× XP.
    //    - Con `Huevo Suerte` equipado en la Zona de Cría: 2× XP para pareja y cola.
    //    - PC general (`location === 'pc'`): almacenamiento en frío (`0× XP` y sin evoluciones).
    const pokemonZone =
      (current.location === 'breeding' || current.location === 'evaluation') &&
      current.habitatId &&
      current.breedingZoneId
        ? findBreedingZone(state, current.habitatId, current.breedingZoneId)
        : undefined;
    const equippedEvolutionItemId = getZoneEquippedEvolutionItemId(pokemonZone);
    const equippedSpecialItemId = getZoneEquippedSpecialItemId(pokemonZone);

    // 0. Los 19 Pokémon bebé permanecen congelados en Nv. 1 (sin XP normal) y evolucionan
    //    automáticamente tras acumular tiempo en Hábitat / Zona de Cría / Rancho (pausado en PC),
    //    acelerable ×1,5 con Campana Alivio equipada en la Zona de Cría.
    if (isBabySpecies(current.speciesId)) {
      if (
        current.location === 'pc' ||
        (current.location === 'training' && current.trainingMode === 'ev')
      ) {
        return current;
      }
      const speedMultiplier =
        equippedSpecialItemId === 'campana_alivio' ? SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER : 1;
      const requiredSec = getBabyGrowthRequiredSeconds(current.speciesId);
      const nextProgress = (current.babyGrowthProgress ?? 0) + dtSeconds * speedMultiplier;

      if (nextProgress >= requiredSec) {
        const unlockedTargets = species.evolvesTo.filter((evo) =>
          isSpeciesRegionUnlocked(evo.id, discoveredSpeciesIds),
        );
        let targetId: number | null = null;
        if (current.speciesId === TYROGUE_SPECIES_ID) {
          const hitmontopUnlocked = unlockedTargets.some((e) => e.id === HITMONTOP_SPECIES_ID);
          if (current.gender === 'M') {
            targetId =
              hitmontopUnlocked && rng.next() >= 0.8
                ? HITMONTOP_SPECIES_ID
                : HITMONCHAN_SPECIES_ID;
          } else {
            targetId =
              hitmontopUnlocked && rng.next() >= 0.8
                ? HITMONTOP_SPECIES_ID
                : HITMONLEE_SPECIES_ID;
          }
          if (!unlockedTargets.some((e) => e.id === targetId)) {
            targetId = unlockedTargets[0]?.id ?? null;
          }
        } else if (unlockedTargets.length > 0) {
          targetId = unlockedTargets[0].id;
        }

        if (targetId !== null) {
          const fromId = current.speciesId;
          const evolvedMon = applyEvolutionToInstance(current, targetId);
          evolvedRecords.push({
            uid: evolvedMon.uid,
            fromSpeciesId: fromId,
            toSpeciesId: targetId,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
          anyChanged = true;
          return evolvedMon;
        }
        // Si ninguna evolución estuviera desbloqueada, congelar al tope sin desbordar
        if ((current.babyGrowthProgress ?? 0) !== requiredSec) {
          anyChanged = true;
          return { ...current, babyGrowthProgress: requiredSec };
        }
        return current;
      }

      if (nextProgress !== (current.babyGrowthProgress ?? 0)) {
        anyChanged = true;
        return { ...current, babyGrowthProgress: nextProgress };
      }
      return current;
    }

    const baseXpRateFactor =
      current.location === 'pc'
        ? PC_XP_RATE_FACTOR
        : current.location === 'training'
          ? (current.trainingMode ?? 'level') === 'level'
            ? TRAINING_XP_RATE_FACTOR
            : TRAINING_EV_XP_RATE_FACTOR
          : current.location === 'breeding' || current.location === 'evaluation'
            ? BREEDING_XP_RATE_FACTOR
            : HABITAT_XP_RATE_FACTOR;
    const xpRateFactor =
      equippedSpecialItemId === 'huevo_suerte' && baseXpRateFactor > 0
        ? baseXpRateFactor * LUCKY_EGG_XP_MULTIPLIER
        : baseXpRateFactor;

    if (
      (current.location === 'habitat' ||
        current.location === 'pc' ||
        current.location === 'evaluation' ||
        current.location === 'breeding' ||
        current.location === 'training') &&
      xpRateFactor > 0 &&
      current.level < MAX_LEVEL
    ) {
      let remainingEffectiveSec = dtSeconds * xpRateFactor;
      let xpProgress = current.xpProgress ?? 0;
      let level = current.level;
      const lineGrowthTier = getLineGrowthTier(species.id);

      while (remainingEffectiveSec > 0 && level < MAX_LEVEL) {
        const secNeeded = getSecondsForNextLevel(level, lineGrowthTier);
        const secToFinishLevel = (1 - xpProgress) * secNeeded;
        if (remainingEffectiveSec >= secToFinishLevel) {
          remainingEffectiveSec -= secToFinishLevel;
          level += 1;
          xpProgress = 0;
          current = {
            ...current,
            level,
            xpProgress,
            ...(!current.movesCustomized
              ? { moves: pickDefaultMovesForSpecies(current.speciesId, level) }
              : {}),
          };
          anyChanged = true;
          if (current.location !== 'pc') {
            current = trySingleLevelUpEvolution(current, equippedEvolutionItemId);
          }
        } else {
          xpProgress += remainingEffectiveSec / secNeeded;
          remainingEffectiveSec = 0;
        }
      }

      if (level >= MAX_LEVEL) {
        xpProgress = 0;
      }

      if (level !== current.level || xpProgress !== (current.xpProgress ?? 0)) {
        current = {
          ...current,
          level,
          xpProgress,
        };
        anyChanged = true;
      }
    }

    // 1b. Subida de nivel externa (p. ej. Caramelo Safari): dispara el check de subida de nivel
    if (current.location !== 'pc' && forcedLevelUpUids?.has(current.uid)) {
      current = trySingleLevelUpEvolution(current, equippedEvolutionItemId);
    }

    // 2. Evoluciones por piedra / objeto evolutivo equipado:
    //    son inmediatas en cuanto se cumpla el nivel mínimo (incluso sin subir de nivel o en Nv. 100).
    if (current.location !== 'pc' && equippedEvolutionItemId !== null) {
      for (let guard = 0; guard < 2; guard += 1) {
        const itemStep = trySingleItemEvolution(current, equippedEvolutionItemId);
        current = itemStep.pokemon;
        if (!itemStep.evolved) break;
      }
    }

    return current;
  });

  if (!anyChanged) {
    return { state, evolved: [], pendingEvolutionUids };
  }

  let nextState: SaveState = {
    ...state,
    discoveredSpeciesIds,
    pokemon: updatedPokemonList,
  };

  const groupsToSweep = new Set<number>();
  const zonesToSweep = new Map<string, { habitatId: NonNullable<PokemonInstance['habitatId']>; zoneId: string }>();
  for (const record of evolvedRecords) {
    const evolvedMon = nextState.pokemon.find((p) => p.uid === record.uid);
    if (evolvedMon) {
      // Si un Pokémon sin rama (ej. Eevee #133) evolucionó dentro de una Zona de Cría cuya especie
      // era #133, actualizamos el `groupId` de la zona a la nueva etapa final (ej. Vaporeon #134).
      if (
        evolvedMon.habitatId &&
        evolvedMon.breedingZoneId &&
        (evolvedMon.location === 'breeding' || evolvedMon.location === 'evaluation')
      ) {
        const zone = findBreedingZone(nextState, evolvedMon.habitatId, evolvedMon.breedingZoneId);
        const nextSingleFinal = resolveSingleFinalStageId(evolvedMon.speciesId);
        if (
          zone &&
          zone.groupId !== null &&
          nextSingleFinal !== null &&
          (zone.groupId === record.fromSpeciesId || isUnbranchedPreEvoGroup(zone.groupId))
        ) {
          const hab = nextState.habitats[evolvedMon.habitatId];
          nextState = {
            ...nextState,
            habitats: {
              ...nextState.habitats,
              [evolvedMon.habitatId]: {
                ...hab,
                breedingZones: getHabitatBreedingZones(hab).map((z) =>
                  z.id === zone.id ? { ...z, groupId: nextSingleFinal } : z,
                ),
              },
            },
          };
        }
      }

      nextState = ensureHabitatCompatibilityAfterEvolution(nextState, evolvedMon);
      const afterCheck = nextState.pokemon.find((p) => p.uid === record.uid);
      if (afterCheck) {
        if (
          afterCheck.location === 'evaluation' &&
          afterCheck.habitatId &&
          afterCheck.breedingZoneId
        ) {
          const zone = findBreedingZone(nextState, afterCheck.habitatId, afterCheck.breedingZoneId);
          const effectiveZone = zone
            ? resolveEffectiveZoneSettings(nextState, afterCheck.habitatId, zone).settings
            : null;
          if (
            effectiveZone?.autoRelease ||
            effectiveZone?.autoReplaceBreeders ||
            findSupplyTargetForSource(nextState, afterCheck.habitatId, afterCheck.breedingZoneId) !==
              null
          ) {
            zonesToSweep.set(`${afterCheck.habitatId}:${afterCheck.breedingZoneId}`, {
              habitatId: afterCheck.habitatId,
              zoneId: afterCheck.breedingZoneId,
            });
          }
        } else if (
          (afterCheck.location === 'pc' || afterCheck.location === 'evaluation') &&
          isEffectiveFinalStage(
            afterCheck.speciesId,
            nextState.discoveredSpeciesIds,
            nextState.leagueProgress,
          )
        ) {
          const groupId = getPokemonGroupId(afterCheck);
          if (getSpeciesBreedingConfig(nextState, groupId).autoRelease) {
            groupsToSweep.add(groupId);
          }
        }
      }
    }
  }

  for (const { habitatId, zoneId } of zonesToSweep.values()) {
    const zBefore = findBreedingZone(nextState, habitatId, zoneId);
    const effBefore = zBefore
      ? resolveEffectiveZoneSettings(nextState, habitatId, zBefore).settings
      : null;
    if (effBefore?.autoReplaceBreeders) {
      nextState = applyAutoReplaceBreedersForZone(nextState, habitatId, zoneId).state;
    }
    nextState = processBreedingZoneSupplyForSource(nextState, habitatId, zoneId).state;
    const zAfter = findBreedingZone(nextState, habitatId, zoneId);
    const effAfter = zAfter
      ? resolveEffectiveZoneSettings(nextState, habitatId, zAfter).settings
      : null;
    if (effAfter?.autoRelease) {
      nextState = enforceAutoReleaseForBreedingZone(nextState, habitatId, zoneId).state;
    }
  }

  for (const groupId of groupsToSweep) {
    nextState = enforceAutoReleaseForGroup(nextState, groupId).state;
  }

  return {
    state: nextState,
    evolved: evolvedRecords,
    pendingEvolutionUids,
  };
}

export interface ObtainableMissingDexEntry {
  speciesId: number;
  regionId: RegionId;
  kind: 'evolution' | 'breeding';
  sourceSpeciesId: number;
  sourceSpeciesName: string;
  hintLabel: string;
}

/**
 * Devuelve las especies faltantes (no descubiertas ni vistas) que el jugador YA puede
 * obtener mediante evolución directa o cría a partir de especies ya descubiertas,
 * sin revelar nunca el nombre ni el sprite de la especie destino.
 */
export function getObtainableMissingDexEntries(
  discoveredSpeciesIds: readonly number[],
  seenSpeciesIds?: readonly number[],
): ObtainableMissingDexEntry[] {
  const discoveredSet = new Set<number>(discoveredSpeciesIds);
  const seenSet = new Set<number>(discoveredSpeciesIds);
  if (seenSpeciesIds) {
    for (const id of seenSpeciesIds) seenSet.add(id);
  }

  const results: ObtainableMissingDexEntry[] = [];
  const addedIds = new Set<number>();

  // 1. Evoluciones directas de especies ya descubiertas
  for (const parent of SPECIES_LIST) {
    if (!discoveredSet.has(parent.id) || parent.evolvesTo.length === 0) continue;
    const guide = getSpeciesEvolutionGuide(parent.id, discoveredSpeciesIds, seenSpeciesIds);
    for (const entry of guide) {
      if (seenSet.has(entry.targetSpeciesId) || addedIds.has(entry.targetSpeciesId)) continue;
      const targetSp = getSpeciesById(entry.targetSpeciesId);
      if (!targetSp) continue;
      addedIds.add(targetSp.id);
      results.push({
        speciesId: targetSp.id,
        regionId: getSpeciesRegionId(targetSp),
        kind: 'evolution',
        sourceSpeciesId: parent.id,
        sourceSpeciesName: parent.name,
        hintLabel: `Evoluciona de ${parent.name} · ${entry.methodLabel}`,
      });
    }
  }

  // 2. Pre-evoluciones / bebés obtenibles por cría a partir de algún miembro descubierto de su familia
  const discoveredByBaseStage = new Map<number, Species[]>();
  for (const sp of SPECIES_LIST) {
    if (!discoveredSet.has(sp.id)) continue;
    const list = discoveredByBaseStage.get(sp.baseStageId);
    if (list) list.push(sp);
    else discoveredByBaseStage.set(sp.baseStageId, [sp]);
  }

  for (const sp of SPECIES_LIST) {
    if (seenSet.has(sp.id) || addedIds.has(sp.id)) continue;
    if (sp.isLegendary || sp.id !== sp.baseStageId) continue;
    if (!isSpeciesRegionUnlocked(sp.id, discoveredSpeciesIds)) continue;
    const familyDiscovered = discoveredByBaseStage.get(sp.baseStageId);
    if (!familyDiscovered || familyDiscovered.length === 0) continue;
    const refMember = [...familyDiscovered].sort((a, b) => a.id - b.id)[0];
    addedIds.add(sp.id);
    results.push({
      speciesId: sp.id,
      regionId: getSpeciesRegionId(sp),
      kind: 'breeding',
      sourceSpeciesId: refMember.id,
      sourceSpeciesName: refMember.name,
      hintLabel: `Se obtiene por cría con la línea evolutiva de ${refMember.name}`,
    });
  }

  return results.sort((a, b) => a.speciesId - b.speciesId);
}

export interface FamilyMissingDexInfo {
  missingCount: number;
  hasHabitatSpecificMissing: boolean;
}

/**
 * Comprueba si a la línea evolutiva (`baseStageId`) de un grupo le falta alguna especie
 * por descubrir en la SafariDex (`discoveredSpeciesIds`), e indica si el `habitatId` actual
 * desbloquea además una evolución concreta pendiente (por hábitat o por objeto+hábitat).
 */
export function getFamilyMissingDexInfo(
  groupId: number,
  discoveredSpeciesIds: readonly number[],
  habitatId?: HabitatId,
): FamilyMissingDexInfo {
  const groupSpecies = getSpeciesById(groupId);
  if (!groupSpecies) {
    return { missingCount: 0, hasHabitatSpecificMissing: false };
  }
  const discoveredSet = new Set<number>(discoveredSpeciesIds);
  const familyMembers = SPECIES_LIST.filter(
    (sp) =>
      sp.baseStageId === groupSpecies.baseStageId &&
      isSpeciesRegionUnlocked(sp.id, discoveredSpeciesIds),
  );
  const missingMembers = familyMembers.filter((sp) => !discoveredSet.has(sp.id));

  let hasHabitatSpecificMissing = false;
  if (habitatId && missingMembers.length > 0) {
    for (const sp of familyMembers) {
      const habTarget = getHabitatEvolutionTarget(sp.id, habitatId, discoveredSpeciesIds);
      if (habTarget !== null && !discoveredSet.has(habTarget)) {
        hasHabitatSpecificMissing = true;
        break;
      }
      const itemRules = ITEM_EVOLUTION_RULES[sp.id];
      if (itemRules) {
        for (const entry of Object.values(itemRules)) {
          for (const rule of normalizeItemEvolutionRules(entry)) {
            if (
              rule.requiredHabitatId === habitatId &&
              isSpeciesRegionUnlocked(rule.targetSpeciesId, discoveredSpeciesIds) &&
              !discoveredSet.has(rule.targetSpeciesId)
            ) {
              hasHabitatSpecificMissing = true;
              break;
            }
          }
          if (hasHabitatSpecificMissing) break;
        }
      }
      if (hasHabitatSpecificMissing) break;
    }
  }

  return {
    missingCount: missingMembers.length,
    hasHabitatSpecificMissing,
  };
}

export interface FreeItemEvolutionOption {
  targetSpeciesId: number;
  targetName: string;
}

export interface FreeItemEvolutionCandidate {
  pokemon: PokemonInstance;
  options: FreeItemEvolutionOption[];
}

/**
 * Devuelve los Pokémon en ubicaciones protegidas fuera de Cría (`pc` o `training`,
 * incluyendo los del Equipo de Combate) que pueden evolucionar al instante aplicando
 * un objeto evolutivo **libre** (`available > 0`) desde la Mochila sin consumirlo.
 */
export function getFreeItemEvolutionTargets(
  state: SaveState,
  itemId: EvolutionShopItemId,
): FreeItemEvolutionCandidate[] {
  if (getAvailableItemCount(state, itemId) <= 0) {
    return [];
  }

  const results: FreeItemEvolutionCandidate[] = [];

  for (const mon of state.pokemon) {
    if (mon.location !== 'pc' && mon.location !== 'training') continue;
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) continue;

    const entry = ITEM_EVOLUTION_RULES[mon.speciesId]?.[itemId];
    if (!entry) continue;

    const rules = normalizeItemEvolutionRules(entry);
    const options: FreeItemEvolutionOption[] = [];
    const seenTargets = new Set<number>();

    for (const rule of rules) {
      if (seenTargets.has(rule.targetSpeciesId)) continue;
      if (rule.requiredGender && mon.gender !== rule.requiredGender) continue;
      if (
        !isSpeciesRegionUnlocked(
          rule.targetSpeciesId,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        )
      ) {
        continue;
      }
      const evoOpt = sp.evolvesTo.find((e) => e.id === rule.targetSpeciesId);
      if (!evoOpt || mon.level < evoOpt.level) continue;
      const targetSp = getSpeciesById(rule.targetSpeciesId);
      if (!targetSp) continue;
      seenTargets.add(rule.targetSpeciesId);
      options.push({
        targetSpeciesId: targetSp.id,
        targetName: targetSp.name,
      });
    }

    if (options.length > 0) {
      results.push({ pokemon: mon, options });
    }
  }

  return results;
}

/**
 * Aplica un objeto evolutivo libre (`available > 0`) desde la Mochila a un Pokémon
 * en Equipo, Entrenamiento o PC sin consumir el objeto.
 */
export function applyFreeEvolutionItemToPokemon(
  state: SaveState,
  itemId: EvolutionShopItemId,
  pokemonUid: string,
  targetSpeciesId?: number,
): ActionResult<SaveState> {
  const item = getBreedingItemById(itemId);
  if (!item || item.category !== 'evolution') {
    return { ok: false, error: 'Objeto evolutivo no válido.' };
  }
  if (getAvailableItemCount(state, itemId) <= 0) {
    return {
      ok: false,
      error: `No tienes ninguna unidad libre de ${item.name} en la Mochila (desequipa una de Cría o compra otra).`,
    };
  }

  const candidates = getFreeItemEvolutionTargets(state, itemId);
  const match = candidates.find((c) => c.pokemon.uid === pokemonUid);
  if (!match) {
    return {
      ok: false,
      error: `Este Pokémon no cumple los requisitos para evolucionar con ${item.name}.`,
    };
  }

  const chosenOption =
    targetSpeciesId !== undefined
      ? match.options.find((opt) => opt.targetSpeciesId === targetSpeciesId)
      : match.options[0];
  if (!chosenOption) {
    return { ok: false, error: 'Opción de evolución no válida para este objeto.' };
  }

  const evolvedMon = applyEvolutionToInstance(match.pokemon, chosenOption.targetSpeciesId);
  const nextDiscovered = registerDiscoveredSpecies(
    state.discoveredSpeciesIds,
    chosenOption.targetSpeciesId,
  );

  return {
    ok: true,
    state: {
      ...state,
      discoveredSpeciesIds: nextDiscovered,
      pokemon: state.pokemon.map((p) => (p.uid === pokemonUid ? evolvedMon : p)),
    },
  };
}
