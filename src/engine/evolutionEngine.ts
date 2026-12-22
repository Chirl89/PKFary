import { HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import {
  COSMOEM_SPECIES_ID,
  getSpeciesById,
  getSpeciesGenderMode,
  HITMONCHAN_SPECIES_ID,
  HITMONLEE_SPECIES_ID,
  HITMONTOP_SPECIES_ID,
  LUNALA_SPECIES_ID,
  SOLGALEO_SPECIES_ID,
  TYROGUE_SPECIES_ID,
} from '../data/speciesCatalog';
import { defaultRng, type Rng } from './rng';
import type {
  BreedingZoneItemId,
  EvolutionOption,
  HabitatId,
  PokemonInstance,
  SaveState,
  Species,
} from '../types';
import {
  BREEDING_XP_RATE_FACTOR,
  HABITAT_EVOLUTION_RULES,
  ITEM_EVOLUTION_RULES,
  LEVEL_XP_MULTIPLIER,
  LUCKY_EGG_XP_MULTIPLIER,
  MAX_LEVEL,
  PC_XP_RATE_FACTOR,
  type ActionResult,
  type ItemEvolutionRule,
} from './constants';
import {
  enforceAutoReleaseForBreedingZone,
  findBreedingZone,
  getHabitatBreedingZones,
  getHabitatEvolutionTarget,
  getItemEvolutionTarget,
} from './breedingZoneEngine';
import {
  enforceAutoReleaseForGroup,
  getPokemonGroupId,
  getSpeciesBreedingConfig,
  isSpeciesCompatibleWithHabitat,
  registerDiscoveredSpecies,
} from './habitatEngine';
import { remapAbilityForEvolution } from './pokemonFactory';

/**
 * Curva progresiva en 2 tramos de tiempo (en segundos) necesario para subir 1 nivel:
 * - Niveles 1..55: crecimiento ágil (`base 20 s`, `exp 1.35`) para evolucionar líneas
 *   iniciales y pseudo-legendarios sin atascar la Reserva de 5 huecos.
 * - Niveles 56..100: tramo endurecido (`(nivel - 55)^1.8`) para que Nv. 100 siga siendo
 *   un objetivo real de largo plazo (11 h fast → 31 h legendary).
 */
export function getSecondsForNextLevel(
  currentLevel: number,
  growthTier: Species['growthTier'],
): number {
  const safeLevel = Math.max(1, Math.min(MAX_LEVEL, currentLevel));
  const tierMult = LEVEL_XP_MULTIPLIER[growthTier];
  const highLevelExtra =
    safeLevel > 55 ? Math.pow(safeLevel - 55, 1.8) * 0.08 : 0;
  return 20 * tierMult * (1 + Math.pow(safeLevel, 1.35) * 0.06 + highLevelExtra);
}

export function getAvailableEvolutions(pokemon: PokemonInstance): EvolutionOption[] {
  const species = getSpeciesById(pokemon.speciesId);
  if (!species || species.evolvesTo.length === 0) {
    return [];
  }
  return species.evolvesTo.filter((evo) => pokemon.level >= evo.level);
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
  const nextInstance: PokemonInstance = {
    ...pokemon,
    speciesId: newSpecies.id,
    gender: nextGender,
    ability: nextAbility,
    pendingEvolution: false,
  };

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

  return {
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

  const available = getAvailableEvolutions(pokemon);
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

  const targetSpecies = getSpeciesById(evolved.speciesId);
  const evolvedAfterCheck = nextState.pokemon.find((p) => p.uid === evolved.uid);
  if (
    targetSpecies?.isFinalStage &&
    evolvedAfterCheck &&
    (evolvedAfterCheck.location === 'pc' || evolvedAfterCheck.location === 'evaluation')
  ) {
    const groupId = getPokemonGroupId(evolvedAfterCheck);
    if (getSpeciesBreedingConfig(nextState, groupId).autoRelease) {
      nextState = enforceAutoReleaseForGroup(nextState, groupId).state;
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
): SpeciesEvolutionGuideEntry[] {
  const species = getSpeciesById(speciesId);
  if (!species || species.evolvesTo.length === 0) return [];

  const revealedSet = new Set<number>(discoveredSpeciesIds);
  if (seenSpeciesIds) {
    for (const id of seenSpeciesIds) revealedSet.add(id);
  }

  const habitatRules = HABITAT_EVOLUTION_RULES[speciesId];
  const itemRules = ITEM_EVOLUTION_RULES[speciesId];

  return species.evolvesTo.map((evo) => {
    const targetSpecies = getSpeciesById(evo.id);
    const targetName = targetSpecies?.name ?? `#${evo.id}`;
    const isRevealed = revealedSet.has(evo.id);

    // 1. ¿Evolución por objeto equipado en Zona de Cría?
    if (itemRules) {
      for (const [itemId, rule] of Object.entries(itemRules) as Array<
        [BreedingZoneItemId, ItemEvolutionRule]
      >) {
        if (rule.targetSpeciesId === evo.id) {
          const item = getBreedingItemById(itemId);
          const genderSuffix =
            rule.requiredGender === 'M' ? ' (♂)' : rule.requiredGender === 'F' ? ' (♀)' : '';
          return {
            targetSpeciesId: evo.id,
            targetName,
            isRevealed,
            minLevel: evo.level,
            methodKind: 'item',
            methodLabel: `Objeto: ${item?.name ?? itemId}${genderSuffix} · Nv. ${evo.level}`,
          };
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
      if (evo.id === HITMONCHAN_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'gender_random',
          methodLabel: `♂ (80 %) · Nv. ${evo.level}`,
        };
      }
      if (evo.id === HITMONLEE_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'gender_random',
          methodLabel: `♀ (80 %) · Nv. ${evo.level}`,
        };
      }
      if (evo.id === HITMONTOP_SPECIES_ID) {
        return {
          targetSpeciesId: evo.id,
          targetName,
          isRevealed,
          minLevel: evo.level,
          methodKind: 'gender_random',
          methodLabel: `♂/♀ (20 %) · Nv. ${evo.level}`,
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
    Record<number, Readonly<Partial<Record<BreedingZoneItemId, ItemEvolutionRule>>>>
  > = ITEM_EVOLUTION_RULES,
): LevelingEvolutionTickResult {
  if (dtSeconds <= 0 || state.pokemon.length === 0) {
    return { state, evolved: [], pendingEvolutionUids: [] };
  }

  const evolvedRecords: EvolutionRecord[] = [];
  const pendingEvolutionUids: string[] = [];
  let discoveredSpeciesIds = state.discoveredSpeciesIds;
  let anyChanged = false;

  const updatedPokemonList: PokemonInstance[] = state.pokemon.map((original) => {
    const species = getSpeciesById(original.speciesId);
    if (!species) return original;

    let current = original;

    // 1. Ganancia orgánica de nivel:
    //    - Hábitat, Zona de Cría y Cola de Cría (`evaluation` con hábitat): 1× XP.
    //    - Con `Huevo Suerte` equipado en la Zona de Cría: 2× XP para pareja y cola.
    //    - PC general (`location === 'pc'`): almacenamiento en frío (`0× XP`).
    const pokemonZone =
      (current.location === 'breeding' || current.location === 'evaluation') &&
      current.habitatId &&
      current.breedingZoneId
        ? findBreedingZone(state, current.habitatId, current.breedingZoneId)
        : undefined;
    const equippedItemId = pokemonZone?.equippedItemId ?? null;

    const baseXpRateFactor =
      current.location === 'pc'
        ? PC_XP_RATE_FACTOR
        : current.location === 'breeding' || current.location === 'evaluation'
          ? BREEDING_XP_RATE_FACTOR
          : 1;
    const xpRateFactor =
      equippedItemId === 'huevo_suerte' && baseXpRateFactor > 0
        ? baseXpRateFactor * LUCKY_EGG_XP_MULTIPLIER
        : baseXpRateFactor;
    if (
      (current.location === 'habitat' ||
        current.location === 'pc' ||
        current.location === 'evaluation' ||
        current.location === 'breeding') &&
      xpRateFactor > 0 &&
      current.level < MAX_LEVEL
    ) {
      let remainingEffectiveSec = dtSeconds * xpRateFactor;
      let xpProgress = current.xpProgress ?? 0;
      let level = current.level;

      while (remainingEffectiveSec > 0 && level < MAX_LEVEL) {
        const secNeeded = getSecondsForNextLevel(level, species.growthTier);
        const secToFinishLevel = (1 - xpProgress) * secNeeded;
        if (remainingEffectiveSec >= secToFinishLevel) {
          remainingEffectiveSec -= secToFinishLevel;
          level += 1;
          xpProgress = 0;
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

    // 2. Comprobar evoluciones disponibles (bucle acotado para cadenas multi-etapa)
    for (let guard = 0; guard < 3; guard += 1) {
      const currSpecies = getSpeciesById(current.speciesId);
      if (!currSpecies) break;

      const available = getAvailableEvolutions(current);
      if (available.length === 0) break;

      // Prioridad 1: Evolución determinada por objeto equipado en la Zona de Cría
      const itemEvoTarget = getItemEvolutionTarget(
        currSpecies.id,
        equippedItemId,
        current.gender,
        itemEvolutionRules,
      );
      if (itemEvoTarget !== null) {
        if (available.some((evo) => evo.id === itemEvoTarget)) {
          const fromId = current.speciesId;
          current = applyEvolutionToInstance(current, itemEvoTarget);
          evolvedRecords.push({
            uid: current.uid,
            fromSpeciesId: fromId,
            toSpeciesId: itemEvoTarget,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, itemEvoTarget);
          anyChanged = true;
          continue;
        }
      }

      if (!currSpecies.isBranchedEvolution && available.length === 1) {
        const targetId = available[0].id;
        const fromId = current.speciesId;
        current = applyEvolutionToInstance(current, targetId);
        evolvedRecords.push({
          uid: current.uid,
          fromSpeciesId: fromId,
          toSpeciesId: targetId,
        });
        discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
        anyChanged = true;
        continue;
      }

      // Evolución especial automática de Tyrogue:
      // ♂ -> 80 % Hitmonchan ♂ / 20 % Hitmontop ♂ (40 % / 10 % global)
      // ♀ -> 80 % Hitmonlee ♀ / 20 % Hitmontop ♀ (40 % / 10 % global)
      if (currSpecies.id === TYROGUE_SPECIES_ID) {
        const targetId =
          current.gender === 'M'
            ? rng.next() < 0.8
              ? HITMONCHAN_SPECIES_ID
              : HITMONTOP_SPECIES_ID
            : rng.next() < 0.8
              ? HITMONLEE_SPECIES_ID
              : HITMONTOP_SPECIES_ID;
        if (available.some((evo) => evo.id === targetId)) {
          const fromId = current.speciesId;
          current = applyEvolutionToInstance(current, targetId);
          evolvedRecords.push({
            uid: current.uid,
            fromSpeciesId: fromId,
            toSpeciesId: targetId,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
          anyChanged = true;
          continue;
        }
      }

      // Evolución especial automática de Cosmoem según hora local:
      // 08:00–19:59 -> Solgaleo (♂) | 20:00–07:59 -> Lunala (♀)
      if (currSpecies.id === COSMOEM_SPECIES_ID) {
        const isDaytime = currentHour >= 8 && currentHour < 20;
        const targetId = isDaytime ? SOLGALEO_SPECIES_ID : LUNALA_SPECIES_ID;
        if (available.some((evo) => evo.id === targetId)) {
          const fromId = current.speciesId;
          current = applyEvolutionToInstance(current, targetId);
          evolvedRecords.push({
            uid: current.uid,
            fromSpeciesId: fromId,
            toSpeciesId: targetId,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, targetId);
          anyChanged = true;
          continue;
        }
      }

      // Evolución determinada por el entorno del hábitat (tabla genérica: Eevee en Paso 44, regionales/duales en Paso 47)
      const habitatEvoTarget = getHabitatEvolutionTarget(currSpecies.id, current.habitatId);
      if (habitatEvoTarget !== null) {
        if (available.some((evo) => evo.id === habitatEvoTarget)) {
          const fromId = current.speciesId;
          current = applyEvolutionToInstance(current, habitatEvoTarget);
          evolvedRecords.push({
            uid: current.uid,
            fromSpeciesId: fromId,
            toSpeciesId: habitatEvoTarget,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(discoveredSpeciesIds, habitatEvoTarget);
          anyChanged = true;
          continue;
        }
      } else if (currSpecies.id === 133 && current.habitatId === 'normal') {
        // Eevee en el hábitat Normal espera sin marcarse como evolución manual hasta moverse a un hábitat elemental
        break;
      }

      // Evolución ramificada
      const groupConfig = getSpeciesBreedingConfig(state, getPokemonGroupId(current));
      if (groupConfig.autoEvolveBranch && current.inheritedBranchId !== undefined) {
        const matchingOption = available.find((evo) =>
          canReachEvolutionTarget(evo.id, current.inheritedBranchId!),
        );
        if (matchingOption) {
          const fromId = current.speciesId;
          current = applyEvolutionToInstance(current, matchingOption.id);
          evolvedRecords.push({
            uid: current.uid,
            fromSpeciesId: fromId,
            toSpeciesId: matchingOption.id,
          });
          discoveredSpeciesIds = registerDiscoveredSpecies(
            discoveredSpeciesIds,
            matchingOption.id,
          );
          anyChanged = true;
          continue;
        }
      }

      // Sin rama heredada o autoEvolveBranch desactivado -> queda pendiente de elección manual
      if (!current.pendingEvolution) {
        current = {
          ...current,
          pendingEvolution: true,
        };
        anyChanged = true;
      }
      pendingEvolutionUids.push(current.uid);
      break;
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
        const evolvedSpecies = getSpeciesById(evolvedMon.speciesId);
        if (zone && evolvedSpecies?.isFinalStage && zone.groupId === record.fromSpeciesId) {
          const hab = nextState.habitats[evolvedMon.habitatId];
          nextState = {
            ...nextState,
            habitats: {
              ...nextState.habitats,
              [evolvedMon.habitatId]: {
                ...hab,
                breedingZones: getHabitatBreedingZones(hab).map((z) =>
                  z.id === zone.id ? { ...z, groupId: evolvedSpecies.id } : z,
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
          if (zone?.autoRelease) {
            zonesToSweep.set(`${afterCheck.habitatId}:${afterCheck.breedingZoneId}`, {
              habitatId: afterCheck.habitatId,
              zoneId: afterCheck.breedingZoneId,
            });
          }
        } else if (
          (afterCheck.location === 'pc' || afterCheck.location === 'evaluation') &&
          getSpeciesById(afterCheck.speciesId)?.isFinalStage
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
    nextState = enforceAutoReleaseForBreedingZone(nextState, habitatId, zoneId).state;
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
