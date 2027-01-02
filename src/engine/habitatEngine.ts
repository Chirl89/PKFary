import { getHabitatDisplayName, HABITATS, HABITAT_BY_TYPE, HABITAT_MAP } from '../data/habitats';
import { isEffectiveFinalStage } from '../data/regions';
import {
  areSpeciesCrossBreedable,
  canSpeciesReach,
  getEvolutionStageIndex,
  getSpeciesById,
  getSpeciesGroupId,
  isBabySpecies,
  isUnbranchedPreEvoGroup,
  resolveSingleFinalStageId,
} from '../data/speciesCatalog';
import type {
  Egg,
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
  Species,
  SpeciesBreedingConfig,
} from '../types';
import {
  HABITAT_CAPACITY_BY_LEVEL,
  HABITAT_INCOME_BONUS_PER_LEVEL,
  HABITAT_UNLOCK_COSTS,
  HABITAT_UPGRADE_COSTS,
  MAX_BACKLOG_PER_GROUP,
  MAX_BREEDERS_PER_SPECIES,
  MAX_HABITAT_LEVEL,
  type ActionResult,
} from './constants';
import { calculateVisitorCaptureReward } from './economyEngine';
import {
  calculateGeneticScore,
  comparePokemonQualityDesc,
  isPerfectPokemon,
} from './pokemonFactory';
import {
  evictSoloDittoFromBreedingZones,
  getPokemonHabitatProtectionReason,
  isPokemonInBattleTeam,
  isPokemonProtectedFromHabitat,
  replaceOrDetachBattleTeamMember,
} from './teamEngine';

/**
 * Devuelve los hábitats desbloqueados en el orden de compra / personalizado del jugador.
 * En partidas legacy sin `habitatOrder`, usa el orden de catálogo para los ya desbloqueados.
 */
export function getOrderedUnlockedHabitatIds(state: SaveState): HabitatId[] {
  const seen = new Set<HabitatId>();
  const ordered: HabitatId[] = [];

  if (Array.isArray(state.habitatOrder)) {
    for (const id of state.habitatOrder) {
      if (!seen.has(id) && state.habitats[id]?.unlocked) {
        seen.add(id);
        ordered.push(id);
      }
    }
  }

  for (const habitat of HABITATS) {
    if (!seen.has(habitat.id) && state.habitats[habitat.id]?.unlocked) {
      seen.add(habitat.id);
      ordered.push(habitat.id);
    }
  }

  return ordered;
}

/**
 * Devuelve todos los hábitats: primero los desbloqueados en su orden de compra/personalizado
 * y detrás los bloqueados en orden de catálogo.
 */
export function getOrderedHabitatIds(state: SaveState): HabitatId[] {
  const unlocked = getOrderedUnlockedHabitatIds(state);
  const unlockedSet = new Set<HabitatId>(unlocked);
  const locked = HABITATS.filter((h) => !unlockedSet.has(h.id)).map((h) => h.id);
  return [...unlocked, ...locked];
}

/**
 * Mueve un hábitat desbloqueado una posición hacia atrás (`-1`) o adelante (`+1`)
 * en el orden personalizado del jugador.
 */
export function moveHabitatOrder(
  state: SaveState,
  habitatId: HabitatId,
  delta: -1 | 1,
): ActionResult<SaveState> {
  if (!state.habitats[habitatId]?.unlocked) {
    return { ok: false, error: 'Solo se pueden ordenar hábitats desbloqueados.' };
  }

  const ordered = getOrderedUnlockedHabitatIds(state);
  const index = ordered.indexOf(habitatId);
  if (index === -1) {
    return { ok: false, error: 'Hábitat no encontrado en la lista de desbloqueados.' };
  }

  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= ordered.length) {
    return { ok: true, state: { ...state, habitatOrder: ordered } };
  }

  const nextOrder = [...ordered];
  const [moved] = nextOrder.splice(index, 1);
  nextOrder.splice(targetIndex, 0, moved);

  return {
    ok: true,
    state: {
      ...state,
      habitatOrder: nextOrder,
    },
  };
}

/**
 * Devuelve la especie de la etapa evolutiva más alta que el jugador posee actualmente
 * en Zona de Cría o Reserva (`location !== 'habitat'`) para un grupo `groupId`.
 * Si solo existe un huevo en ese grupo sin ejemplares nacidos, usa la especie del huevo.
 */
export function getDisplaySpeciesForGroup(
  state: SaveState,
  groupId: number,
): Species | undefined {
  let bestSpecies: Species | undefined;
  let bestDepth = -1;

  for (const mon of state.pokemon) {
    if (mon.location === 'habitat') continue;
    if (getPokemonGroupId(mon) !== groupId) continue;
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) continue;

    const depth = getEvolutionStageIndex(sp.id);
    if (
      !bestSpecies ||
      depth > bestDepth ||
      (depth === bestDepth &&
        (sp.stats.total > bestSpecies.stats.total ||
          (sp.stats.total === bestSpecies.stats.total && sp.id > bestSpecies.id)))
    ) {
      bestSpecies = sp;
      bestDepth = depth;
    }
  }

  if (bestSpecies) {
    return bestSpecies;
  }

  const egg = state.eggs.find((e) => getEggGroupId(e) === groupId);
  if (egg) {
    const eggSpecies = getSpeciesById(egg.speciesId);
    if (eggSpecies) {
      return eggSpecies;
    }
  }

  return getSpeciesById(groupId);
}

export function getCompatibleHabitatIds(species: Species): HabitatId[] {
  const result: HabitatId[] = [];
  for (const type of species.types) {
    const habitat = HABITAT_BY_TYPE[type];
    if (habitat && !result.includes(habitat.id)) {
      result.push(habitat.id);
    }
  }
  return result;
}

export function isSpeciesCompatibleWithHabitat(
  speciesId: number,
  habitatId: HabitatId,
): boolean {
  const species = getSpeciesById(speciesId);
  if (!species) return false;
  return getCompatibleHabitatIds(species).includes(habitatId);
}

export function getPokemonGroupId(
  pokemon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId'>,
): number {
  return getSpeciesGroupId(pokemon.speciesId, pokemon.inheritedBranchId);
}

export function getEggGroupId(
  egg: Pick<Egg, 'speciesId' | 'inheritedBranchId'>,
): number {
  return getSpeciesGroupId(egg.speciesId, egg.inheritedBranchId);
}

/** Alias retrocompatible: resuelve la clave de grupo (etapa final o base sin rama). */
export function getSpeciesFamilyId(speciesId: number): number {
  return getSpeciesGroupId(speciesId);
}

export function getSpeciesBreedingConfig(
  state: SaveState,
  speciesOrGroupId: number,
): SpeciesBreedingConfig {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const existing = state.speciesConfigs[groupId];
  if (existing) {
    return {
      ...existing,
      speciesId: groupId,
      autoReleaseShinies: existing.autoReleaseShinies ?? false,
      autoReleaseFinalStageOnly: existing.autoReleaseFinalStageOnly ?? false,
    };
  }
  return {
    speciesId: groupId,
    breederUids: [],
    autoRelease: false,
    autoReleaseShinies: false,
    autoReleaseFinalStageOnly: false,
    targetHabitatId: null,
    autoEvolveBranch: true,
    breedingProgress: 0,
  };
}

/**
 * Migra configuraciones antiguas indexadas por `baseStageId` (pre-v0.10.0)
 * al nuevo esquema indexado por etapa final (`finalStageId`), separando
 * reproductores si hubiese ramas distintas mezcladas (ej. Flareon + Vaporeon).
 */
export function migrateSpeciesConfigsToFinalStage(state: SaveState): SaveState {
  // Limpia cualquier `inheritedBranchId` obsoleto en Pokémon cuya especie ya tiene
  // una etapa final única (ej. Raichu de Alola evolucionado desde Pikachu con rama Raichu).
  let sanitizedPokemonChanged = false;
  const sanitizedPokemon = state.pokemon.map((p) => {
    if (p.inheritedBranchId !== undefined && resolveSingleFinalStageId(p.speciesId) !== null) {
      sanitizedPokemonChanged = true;
      const copy = { ...p };
      delete copy.inheritedBranchId;
      return copy;
    }
    return p;
  });

  const keys = Object.keys(state.speciesConfigs);
  if (keys.length === 0) {
    const baseRes = sanitizedPokemonChanged ? { ...state, pokemon: sanitizedPokemon } : state;
    return evictSoloDittoFromBreedingZones(baseRes);
  }

  const pokemonByUid = new Map(sanitizedPokemon.map((p) => [p.uid, p]));
  const nextConfigs: Record<number, SpeciesBreedingConfig> = {};
  const detachedExcessUids = new Set<string>();
  let changed = sanitizedPokemonChanged;

  const selectBestBreedersForLimit = (uids: string[]): string[] => {
    const uniqueUids = Array.from(new Set(uids));
    if (uniqueUids.length <= 1) {
      return uniqueUids;
    }

    const mons = uniqueUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p));

    if (mons.length <= 1) {
      return mons.map((m) => m.uid);
    }

    // Si ya hay exactamente 2 y forman pareja válida, no tocamos nada
    if (mons.length === MAX_BREEDERS_PER_SPECIES && areBreedersCompatible(mons[0], mons[1])) {
      return uniqueUids;
    }

    changed = true;

    // Priorizamos conservar una pareja válida (M+F o especie+Ditto) con mejor puntuación genética
    let bestPair: [string, string] | null = null;
    let bestScore = -1;

    for (let i = 0; i < mons.length; i += 1) {
      for (let j = i + 1; j < mons.length; j += 1) {
        const a = mons[i];
        const b = mons[j];
        if (!areBreedersCompatible(a, b)) continue;
        const score = calculateGeneticScore(a) + calculateGeneticScore(b);
        if (score > bestScore) {
          bestScore = score;
          bestPair = [a.uid, b.uid];
        }
      }
    }

    // Si no existe ninguna pareja válida (ej. 2 del mismo género), conservamos solo el de mayor puntuación
    const bestSingle = [...mons].sort(comparePokemonQualityDesc)[0];

    const kept = bestPair ? [...bestPair] : bestSingle ? [bestSingle.uid] : [];
    const keptSet = new Set(kept);
    for (const uid of uniqueUids) {
      if (!keptSet.has(uid)) {
        detachedExcessUids.add(uid);
      }
    }
    return kept;
  };

  const mergeIntoGroup = (
    targetGroupId: number,
    sourceConfig: SpeciesBreedingConfig,
    uidsToAdd: string[],
  ) => {
    const existing = nextConfigs[targetGroupId];
    if (!existing) {
      nextConfigs[targetGroupId] = {
        ...sourceConfig,
        speciesId: targetGroupId,
        breederUids: selectBestBreedersForLimit(uidsToAdd),
        autoReleaseShinies: sourceConfig.autoReleaseShinies ?? false,
        autoReleaseFinalStageOnly: sourceConfig.autoReleaseFinalStageOnly ?? false,
      };
      return;
    }
    const mergedUids = selectBestBreedersForLimit([...existing.breederUids, ...uidsToAdd]);
    nextConfigs[targetGroupId] = {
      ...existing,
      breederUids: mergedUids,
      autoRelease: existing.autoRelease || sourceConfig.autoRelease,
      autoReleaseShinies:
        (existing.autoReleaseShinies ?? false) || (sourceConfig.autoReleaseShinies ?? false),
      autoReleaseFinalStageOnly:
        (existing.autoReleaseFinalStageOnly ?? false) ||
        (sourceConfig.autoReleaseFinalStageOnly ?? false),
      targetHabitatId: existing.targetHabitatId ?? sourceConfig.targetHabitatId,
      breedingProgress: Math.max(
        existing.breedingProgress ?? 0,
        sourceConfig.breedingProgress ?? 0,
      ),
    };
  };

  for (const rawKey of keys) {
    const oldId = Number(rawKey);
    const config = state.speciesConfigs[oldId];
    if (!config) continue;

    const singleFinal = resolveSingleFinalStageId(oldId);
    if (singleFinal !== null) {
      if (singleFinal !== oldId || config.speciesId !== singleFinal) {
        changed = true;
      }
      const ownGroupUids: string[] = [];
      const misplacedByGroup = new Map<number, string[]>();
      for (const uid of config.breederUids) {
        const mon = pokemonByUid.get(uid);
        const sp = mon ? getSpeciesById(mon.speciesId) : undefined;
        if (mon && sp && !sp.isDitto) {
          const actualGroupId = getPokemonGroupId(mon);
          if (actualGroupId !== singleFinal) {
            changed = true;
            const list = misplacedByGroup.get(actualGroupId) ?? [];
            list.push(uid);
            misplacedByGroup.set(actualGroupId, list);
            continue;
          }
        }
        ownGroupUids.push(uid);
      }
      mergeIntoGroup(singleFinal, config, ownGroupUids);
      for (const [actualGroupId, misplacedUids] of misplacedByGroup.entries()) {
        mergeIntoGroup(
          actualGroupId,
          {
            ...config,
            speciesId: actualGroupId,
            breederUids: [],
            breedingProgress: 0,
          },
          misplacedUids,
        );
      }
      continue;
    }

    // Es una pre-evolución ramificada (ej. Eevee #133)
    const validBreeders = config.breederUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

    if (validBreeders.length === 0) {
      mergeIntoGroup(oldId, config, []);
      continue;
    }

    changed = true;
    const byFinalGroup = new Map<number, string[]>();
    const dittos: string[] = [];

    for (const mon of validBreeders) {
      const sp = getSpeciesById(mon.speciesId);
      if (!sp) continue;
      if (sp.isDitto) {
        dittos.push(mon.uid);
      } else {
        const gId = getPokemonGroupId(mon);
        const list = byFinalGroup.get(gId) ?? [];
        list.push(mon.uid);
        byFinalGroup.set(gId, list);
      }
    }

    const finalGroups = Array.from(byFinalGroup.keys());
    if (finalGroups.length === 0) {
      // Solo había Dittos en el grupo ramificado sin etapa final -> los pasamos al PC
      for (const uid of dittos) {
        detachedExcessUids.add(uid);
      }
      mergeIntoGroup(oldId, config, []);
    } else {
      const firstGroup = finalGroups[0];
      for (const gId of finalGroups) {
        const uids = [...(byFinalGroup.get(gId) ?? [])];
        if (gId === firstGroup && dittos.length > 0) {
          uids.push(...dittos);
        }
        mergeIntoGroup(gId, config, uids);
      }
    }
  }

  if (!changed && detachedExcessUids.size === 0) {
    return evictSoloDittoFromBreedingZones(state);
  }

  const nextPokemon =
    detachedExcessUids.size > 0
      ? sanitizedPokemon.map((p) =>
          detachedExcessUids.has(p.uid)
            ? { ...p, location: 'pc' as const, habitatId: null }
            : p,
        )
      : sanitizedPokemon;

  return evictSoloDittoFromBreedingZones({
    ...state,
    speciesConfigs: nextConfigs,
    pokemon: nextPokemon,
  });
}

export function registerDiscoveredSpecies(
  discoveredIds: readonly number[],
  speciesId: number,
): number[] {
  if (discoveredIds.includes(speciesId)) {
    return [...discoveredIds];
  }
  return [...discoveredIds, speciesId];
}

function clearPendingAutoReleaseFlag(p: PokemonInstance): PokemonInstance {
  if (!p.pendingAutoRelease) return p;
  const copy = { ...p };
  delete copy.pendingAutoRelease;
  return copy;
}

/**
 * Elimina cualquier referencia del Pokémon en hábitats y zonas de cría
 * para garantizar consistencia absoluta entre contenedores y PokemonInstance.
 */
function detachPokemonFromContainers(
  state: SaveState,
  pokemonUid: string,
): Pick<SaveState, 'habitats' | 'speciesConfigs'> {
  let habitatsChanged = false;
  const nextHabitats = { ...state.habitats };

  for (const key of Object.keys(state.habitats) as HabitatId[]) {
    const habitat = state.habitats[key];
    const inPokemonUids = habitat.pokemonUids.includes(pokemonUid);
    const hasZoneRef = Boolean(
      habitat.breedingZones?.some(
        (z) =>
          z.breederUids.includes(pokemonUid) ||
          z.queueUids.includes(pokemonUid) ||
          z.teamCandidateUid === pokemonUid,
      ),
    );
    if (inPokemonUids || hasZoneRef) {
      const nextZones = hasZoneRef
        ? habitat.breedingZones!.map((z) => {
            const inB = z.breederUids.includes(pokemonUid);
            const inQ = z.queueUids.includes(pokemonUid);
            const isTeamCand = z.teamCandidateUid === pokemonUid;
            if (!inB && !inQ && !isTeamCand) return z;
            const nextBreederUids = inB
              ? z.breederUids.filter((u) => u !== pokemonUid)
              : z.breederUids;
            const nextQueueUids = inQ
              ? z.queueUids.filter((u) => u !== pokemonUid)
              : z.queueUids;
            const nextTeamCandidateUid = isTeamCand ? null : (z.teamCandidateUid ?? null);
            const isNowEmpty =
              nextBreederUids.length === 0 &&
              nextQueueUids.length === 0 &&
              nextTeamCandidateUid === null;
            const hasZoneEgg = state.eggs.some((egg) => egg.breedingZoneId === z.id);
            const shouldResetZone = isNowEmpty && !hasZoneEgg;
            return {
              ...z,
              groupId: shouldResetZone ? null : z.groupId,
              useCustomSettings: shouldResetZone ? false : z.useCustomSettings,
              targetNature: shouldResetZone ? null : (z.targetNature ?? null),
              targetAbility: shouldResetZone ? null : (z.targetAbility ?? null),
              ...(shouldResetZone
                ? {
                    slotSpecialItems: [null, null] as [null, null],
                    breederSpecialItems: {},
                  }
                : {}),
              equippedEvolutionItemId: null,
              equippedSpecialItemId: shouldResetZone ? null : z.equippedSpecialItemId,
              equippedItemId: shouldResetZone ? null : z.equippedItemId,
              breederUids: nextBreederUids,
              teamCandidateUid: nextTeamCandidateUid,
              queueUids: nextQueueUids,
              breedingProgress: inB || isNowEmpty ? 0 : z.breedingProgress,
              affinityEstablished: inB || isNowEmpty ? false : z.affinityEstablished,
              affinityPairKey: inB || isNowEmpty ? undefined : z.affinityPairKey,
            };
          })
        : habitat.breedingZones;
      nextHabitats[key] = {
        ...habitat,
        pokemonUids: inPokemonUids
          ? habitat.pokemonUids.filter((uid) => uid !== pokemonUid)
          : habitat.pokemonUids,
        breedingZones: nextZones,
      };
      habitatsChanged = true;
    }
  }

  let configsChanged = false;
  const nextConfigs: Record<number, SpeciesBreedingConfig> = { ...state.speciesConfigs };

  for (const key of Object.keys(state.speciesConfigs)) {
    const familyId = Number(key);
    const config = state.speciesConfigs[familyId];
    if (config.breederUids.includes(pokemonUid)) {
      nextConfigs[familyId] = {
        ...config,
        breederUids: config.breederUids.filter((uid) => uid !== pokemonUid),
      };
      configsChanged = true;
    }
  }

  return {
    habitats: habitatsChanged ? nextHabitats : state.habitats,
    speciesConfigs: configsChanged ? nextConfigs : state.speciesConfigs,
  };
}

export function getUnlockedHabitatsCount(state: SaveState): number {
  let count = 0;
  for (const h of Object.values(state.habitats)) {
    if (h.unlocked) {
      count += 1;
    }
  }
  return count;
}

/**
 * Devuelve el precio del siguiente hábitat a desbloquear según cuántos hábitats
 * tenga ya activos el jugador (sin importar qué tipo elija).
 */
export function getNextHabitatUnlockCost(state: SaveState): number {
  const unlockedCount = getUnlockedHabitatsCount(state);
  if (unlockedCount <= 0) {
    return 0;
  }
  const idx = Math.min(unlockedCount - 1, HABITAT_UNLOCK_COSTS.length - 1);
  return HABITAT_UNLOCK_COSTS[idx];
}

export function getHabitatUnlockCost(
  state: SaveState,
  habitatId: HabitatId,
): number {
  const habitatState = state.habitats[habitatId];
  if (!habitatState || habitatState.unlocked) {
    return 0;
  }
  return getNextHabitatUnlockCost(state);
}

export function unlockHabitat(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const config = HABITAT_MAP[habitatId];
  const habitatState = state.habitats[habitatId];
  if (!config || !habitatState) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  const habitatName = getHabitatDisplayName(habitatId, habitatState.level);

  if (habitatState.unlocked) {
    return { ok: false, error: `El hábitat ${habitatName} ya está desbloqueado.` };
  }

  const unlockCost = getHabitatUnlockCost(state, habitatId);
  if (state.money < unlockCost) {
    return {
      ok: false,
      error: `Saldo insuficiente para desbloquear ${habitatName} (cuesta ${unlockCost}, disponible ${state.money}).`,
    };
  }

  const nextHabitat: HabitatState = {
    ...habitatState,
    unlocked: true,
    capacity: getHabitatCapacityForLevel(habitatState.level),
  };

  const unlockedState: SaveState = {
    ...state,
    money: state.money - unlockCost,
    habitats: {
      ...state.habitats,
      [habitatId]: nextHabitat,
    },
    habitatOrder: [...getOrderedUnlockedHabitatIds(state), habitatId],
  };

  return {
    ok: true,
    state: drainPendingAutoReleaseToHabitats(unlockedState, [habitatId]),
  };
}

export function getHabitatCapacityForLevel(level: number): number {
  const idx = Math.max(0, Math.min(HABITAT_CAPACITY_BY_LEVEL.length - 1, Math.floor(level) - 1));
  return HABITAT_CAPACITY_BY_LEVEL[idx];
}

export function syncHabitatCapacitiesToCurve(state: SaveState): SaveState {
  let changed = false;
  const nextHabitats = { ...state.habitats };
  const evictedToPc = new Set<string>();

  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const h = state.habitats[hId];
    if (!h) continue;
    const expectedCap = getHabitatCapacityForLevel(h.level);
    const hasExcess = h.pokemonUids.length > expectedCap;
    if (h.capacity !== expectedCap || hasExcess) {
      const keptUids = hasExcess ? h.pokemonUids.slice(0, expectedCap) : h.pokemonUids;
      if (hasExcess) {
        for (const uid of h.pokemonUids.slice(expectedCap)) {
          evictedToPc.add(uid);
        }
      }
      nextHabitats[hId] = {
        ...h,
        capacity: expectedCap,
        pokemonUids: keptUids,
      };
      changed = true;
    }
  }

  if (!changed) {
    return state;
  }

  const nextPokemon =
    evictedToPc.size > 0
      ? state.pokemon.map((p) =>
          evictedToPc.has(p.uid)
            ? { ...p, location: 'pc' as const, habitatId: null }
            : p,
        )
      : state.pokemon;

  return {
    ...state,
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };
}

export function getHabitatIncomeMultiplier(level: number): number {
  return 1 + Math.max(0, level - 1) * HABITAT_INCOME_BONUS_PER_LEVEL;
}

export function getHabitatUpgradeCost(
  habitatId: HabitatId,
  currentLevel: number,
): number | null {
  const config = HABITAT_MAP[habitatId];
  if (!config || currentLevel >= MAX_HABITAT_LEVEL) {
    return null;
  }
  const idx = Math.max(0, Math.min(HABITAT_UPGRADE_COSTS.length - 1, Math.floor(currentLevel) - 1));
  return HABITAT_UPGRADE_COSTS[idx];
}

export function upgradeHabitat(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const config = HABITAT_MAP[habitatId];
  const habitatState = state.habitats[habitatId];
  if (!config || !habitatState) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  const habitatName = getHabitatDisplayName(habitatId, habitatState.level);

  if (!habitatState.unlocked) {
    return {
      ok: false,
      error: `Debes desbloquear ${habitatName} antes de mejorarlo.`,
    };
  }

  const upgradeCost = getHabitatUpgradeCost(habitatId, habitatState.level);
  if (upgradeCost === null) {
    return {
      ok: false,
      error: `${habitatName} ya está al nivel máximo (Nv. ${MAX_HABITAT_LEVEL}).`,
    };
  }

  if (state.money < upgradeCost) {
    return {
      ok: false,
      error: `Saldo insuficiente para mejorar ${habitatName} (cuesta ${upgradeCost}, disponible ${Math.floor(state.money)}).`,
    };
  }

  const nextLevel = habitatState.level + 1;
  const nextHabitat: HabitatState = {
    ...habitatState,
    level: nextLevel,
    capacity: getHabitatCapacityForLevel(nextLevel),
  };

  const upgradedState: SaveState = {
    ...state,
    money: state.money - upgradeCost,
    habitats: {
      ...state.habitats,
      [habitatId]: nextHabitat,
    },
  };

  return {
    ok: true,
    state: drainPendingAutoReleaseToHabitats(upgradedState, [habitatId]),
  };
}

/**
 * Cuenta cuántos Ditto tiene el jugador en ubicaciones protegidas
 * (`pc`, `breeding`, `evaluation`, `training`), excluyendo opcionalmente un `uid`.
 */
export function countProtectedDittos(
  state: SaveState,
  excludeUid?: string,
): number {
  let count = 0;
  for (const mon of state.pokemon) {
    if (excludeUid && mon.uid === excludeUid) continue;
    if (mon.location === 'habitat') continue;
    if (getSpeciesById(mon.speciesId)?.isDitto) {
      count += 1;
    }
  }
  return count;
}

export function assignPokemonToHabitat(
  state: SaveState,
  pokemonUid: string,
  habitatId: HabitatId,
  options?: {
    detachFromBattleTeam?: boolean;
    teamReplacementUid?: string | null;
  },
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const habitatState = state.habitats[habitatId];
  const habitatConfig = HABITAT_MAP[habitatId];
  if (!habitatState || !habitatConfig) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }

  const habitatName = getHabitatDisplayName(habitatId, habitatState.level);

  if (!habitatState.unlocked) {
    return { ok: false, error: `El hábitat ${habitatName} está bloqueado.` };
  }

  const pokemonSpecies = getSpeciesById(pokemon.speciesId);
  if (pokemonSpecies?.isDitto && countProtectedDittos(state, pokemon.uid) < 1) {
    return {
      ok: false,
      error: 'Tu último Ditto está protegido y no puede exponerse en hábitats Safari.',
    };
  }

  let workingState = state;
  if (isPokemonInBattleTeam(state, pokemonUid) && options?.detachFromBattleTeam) {
    if (pokemon.isFavorite || pokemon.location === 'training') {
      const reason = getPokemonHabitatProtectionReason(state, pokemon);
      return {
        ok: false,
        error: reason ?? 'Este Pokémon está protegido.',
      };
    }
    const teamRes = replaceOrDetachBattleTeamMember(
      state,
      pokemonUid,
      options.teamReplacementUid ?? null,
    );
    if (!teamRes.ok) {
      return teamRes;
    }
    workingState = teamRes.state;
  }

  const protectionReason = getPokemonHabitatProtectionReason(workingState, pokemon);
  if (protectionReason) {
    return {
      ok: false,
      error: protectionReason,
    };
  }

  if (!isSpeciesCompatibleWithHabitat(pokemon.speciesId, habitatId)) {
    return {
      ok: false,
      error: `La especie #${pokemon.speciesId} no es compatible con el hábitat ${habitatName} (${habitatConfig.type}).`,
    };
  }

  const workingHabitatState = workingState.habitats[habitatId];
  const alreadyInTarget = workingHabitatState.pokemonUids.includes(pokemonUid);
  if (!alreadyInTarget && workingHabitatState.pokemonUids.length >= workingHabitatState.capacity) {
    return {
      ok: false,
      error: `El hábitat ${habitatName} está lleno (${workingHabitatState.capacity}/${workingHabitatState.capacity}).`,
    };
  }

  const prevHabitatId = pokemon.location === 'habitat' ? pokemon.habitatId : null;
  const { habitats, speciesConfigs } = detachPokemonFromContainers(workingState, pokemonUid);
  const targetHabitat = habitats[habitatId];

  const nextHabitats: Record<HabitatId, HabitatState> = {
    ...habitats,
    [habitatId]: {
      ...targetHabitat,
      pokemonUids: [...targetHabitat.pokemonUids, pokemonUid],
    },
  };

  const nextPokemon = workingState.pokemon.map((p) =>
    p.uid === pokemonUid
      ? clearPendingAutoReleaseFlag({
          ...p,
          location: 'habitat' as const,
          habitatId,
          breedingZoneId: null,
        })
      : p,
  );

  const updatedState: SaveState = evictSoloDittoFromBreedingZones({
    ...workingState,
    habitats: nextHabitats,
    speciesConfigs,
    pokemon: nextPokemon,
  });

  return {
    ok: true,
    state:
      prevHabitatId && prevHabitatId !== habitatId
        ? drainPendingAutoReleaseToHabitats(updatedState, [prevHabitatId])
        : updatedState,
  };
}

export function areBreedersCompatible(
  parentA: PokemonInstance,
  parentB: PokemonInstance,
): boolean {
  if (parentA.uid === parentB.uid) return false;
  const speciesA = getSpeciesById(parentA.speciesId);
  const speciesB = getSpeciesById(parentB.speciesId);
  if (!speciesA || !speciesB) return false;

  const eligibleA = !isBabySpecies(speciesA.id);
  const eligibleB = !isBabySpecies(speciesB.id);
  if (!eligibleA || !eligibleB) return false;

  if (speciesA.isDitto && speciesB.isDitto) return false;
  if (speciesA.isDitto || speciesB.isDitto) return true;

  if (!areSpeciesCrossBreedable(speciesA.id, speciesB.id)) return false;

  return (
    (parentA.gender === 'M' && parentB.gender === 'F') ||
    (parentA.gender === 'F' && parentB.gender === 'M')
  );
}

export function getBreederIncompatibilityReason(
  existingBreeder: PokemonInstance,
  candidate: PokemonInstance,
): string | null {
  if (areBreedersCompatible(existingBreeder, candidate)) {
    return null;
  }
  const existingSpecies = getSpeciesById(existingBreeder.speciesId);
  const candidateSpecies = getSpeciesById(candidate.speciesId);
  if (existingSpecies?.isDitto && candidateSpecies?.isDitto) {
    return 'No puedes poner dos Ditto en la misma Zona de Cría.';
  }
  if (
    existingBreeder.gender !== null &&
    candidate.gender !== null &&
    existingBreeder.gender === candidate.gender
  ) {
    const symbol = candidate.gender === 'M' ? '♂' : '♀';
    return `No puedes poner dos ejemplares del mismo género (${symbol}) en la Zona de Cría.`;
  }
  return 'Estos dos ejemplares no forman una pareja compatible para criar (necesitan ♂ + ♀ o Ditto).';
}

export function assignPokemonToBreeding(
  state: SaveState,
  pokemonUid: string,
  targetFamilyId?: number,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const species = getSpeciesById(pokemon.speciesId);
  if (!species) {
    return { ok: false, error: `Especie desconocida: ${pokemon.speciesId}.` };
  }

  let groupId: number;
  if (species.isDitto) {
    if (targetFamilyId === undefined) {
      return {
        ok: false,
        error: 'Ditto debe asignarse a la Zona de Cría de una especie objetivo.',
      };
    }
    const targetSpecies = getSpeciesById(targetFamilyId);
    if (!targetSpecies) {
      return { ok: false, error: `Especie objetivo desconocida: ${targetFamilyId}.` };
    }
    if (targetSpecies.isDitto) {
      return { ok: false, error: 'Ditto no puede criarse en la Zona de Cría de Ditto.' };
    }
    if (isUnbranchedPreEvoGroup(getSpeciesGroupId(targetFamilyId))) {
      return {
        ok: false,
        error: `Evoluciona primero a una etapa final antes de asignar a Ditto (no se puede criar en grupo sin rama).`,
      };
    }
    groupId = getSpeciesGroupId(targetFamilyId);
  } else {
    if (isBabySpecies(species.id)) {
      return {
        ok: false,
        error: `${species.name} es un Pokémon bebé y debe crecer antes de criar.`,
      };
    }
    groupId = getPokemonGroupId(pokemon);
    if (targetFamilyId !== undefined) {
      const targetGroupId = getSpeciesGroupId(targetFamilyId);
      if (targetGroupId !== groupId) {
        if (areSpeciesCrossBreedable(species.id, targetGroupId)) {
          groupId = targetGroupId;
        } else {
          return {
            ok: false,
            error: `El ejemplar #${species.id} solo puede asignarse a su propia línea evolutiva (#${groupId}).`,
          };
        }
      }
    }
  }

  const prevHabitatId = pokemon.location === 'habitat' ? pokemon.habitatId : null;
  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const currentConfig = speciesConfigs[groupId] ?? getSpeciesBreedingConfig(state, groupId);

  if (currentConfig.breederUids.length >= MAX_BREEDERS_PER_SPECIES) {
    return {
      ok: false,
      error: `La Zona de Cría de #${groupId} ya tiene ${MAX_BREEDERS_PER_SPECIES} reproductores.`,
    };
  }

  if (currentConfig.breederUids.length === 1) {
    const existingBreeder = state.pokemon.find((p) => p.uid === currentConfig.breederUids[0]);
    if (existingBreeder) {
      const reason = getBreederIncompatibilityReason(existingBreeder, pokemon);
      if (reason) {
        return { ok: false, error: reason };
      }
    }
  }

  const nextConfigs: Record<number, SpeciesBreedingConfig> = {
    ...speciesConfigs,
    [groupId]: {
      ...currentConfig,
      speciesId: groupId,
      breederUids: [...currentConfig.breederUids, pokemonUid],
    },
  };

  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? clearPendingAutoReleaseFlag({ ...p, location: 'breeding' as const, habitatId: null })
      : p,
  );

  const updatedState: SaveState = {
    ...state,
    habitats,
    speciesConfigs: nextConfigs,
    pokemon: nextPokemon,
  };

  return {
    ok: true,
    state: prevHabitatId
      ? drainPendingAutoReleaseToHabitats(updatedState, [prevHabitatId])
      : updatedState,
  };
}

/**
 * Reemplaza atómicamente a un reproductor actual por un candidato compatible.
 * Si el grupo tiene `autoRelease` activo y el reproductor sustituido no es Ditto
 * (ni Shiny intocable), se envía directamente al hábitat correspondiente (o a la
 * cola de espera si está lleno / sin área).
 */
export function replaceBreederInGroup(
  state: SaveState,
  candidateUid: string,
  replacedBreederUid: string,
  targetFamilyId?: number,
): ActionResult<SaveState> {
  if (candidateUid === replacedBreederUid) {
    return { ok: false, error: 'El ejemplar ya está en la Zona de Cría.' };
  }

  const replaced = state.pokemon.find((p) => p.uid === replacedBreederUid);
  if (!replaced || replaced.location !== 'breeding') {
    return { ok: false, error: 'El reproductor a sustituir ya no está en la Zona de Cría.' };
  }

  const isReplacedDitto = Boolean(getSpeciesById(replaced.speciesId)?.isDitto);

  const retiredRes = movePokemonToPc(state, replacedBreederUid);
  if (!retiredRes.ok) {
    return retiredRes;
  }

  const assignedRes = assignPokemonToBreeding(retiredRes.state, candidateUid, targetFamilyId);
  if (!assignedRes.ok) {
    return assignedRes;
  }

  if (!isReplacedDitto) {
    const groupId = getPokemonGroupId(replaced);
    const config = getSpeciesBreedingConfig(assignedRes.state, groupId);
    if (config.autoRelease) {
      const swept = enforceAutoReleaseForGroup(
        assignedRes.state,
        groupId,
        replacedBreederUid,
        { forceDisplaceUids: [replacedBreederUid] },
      );
      return {
        ok: true,
        state: swept.state,
      };
    }
  }

  return assignedRes;
}

export function movePokemonToEvaluation(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const prevHabitatId = pokemon.location === 'habitat' ? pokemon.habitatId : null;
  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? clearPendingAutoReleaseFlag({ ...p, location: 'evaluation' as const, habitatId: null })
      : p,
  );

  const updatedState: SaveState = {
    ...state,
    habitats,
    speciesConfigs,
    pokemon: nextPokemon,
  };

  return {
    ok: true,
    state: prevHabitatId
      ? drainPendingAutoReleaseToHabitats(updatedState, [prevHabitatId])
      : updatedState,
  };
}

export function movePokemonToPc(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const prevHabitatId = pokemon.location === 'habitat' ? pokemon.habitatId : null;
  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.map((p) =>
    p.uid === pokemonUid
      ? clearPendingAutoReleaseFlag({
          ...p,
          location: 'pc' as const,
          habitatId: null,
          breedingZoneId: null,
        })
      : p,
  );

  const updatedState: SaveState = evictSoloDittoFromBreedingZones({
    ...state,
    habitats,
    speciesConfigs,
    pokemon: nextPokemon,
  });

  return {
    ok: true,
    state: prevHabitatId
      ? drainPendingAutoReleaseToHabitats(updatedState, [prevHabitatId])
      : updatedState,
  };
}

export function releasePokemon(
  state: SaveState,
  pokemonUid: string,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  if (pokemon.location === 'breeding') {
    return {
      ok: false,
      error: 'No se puede soltar un reproductor activo. Retíralo primero de la Zona de Cría.',
    };
  }

  if (getSpeciesById(pokemon.speciesId)?.isDitto && countProtectedDittos(state, pokemon.uid) < 1) {
    return {
      ok: false,
      error: 'Tu último Ditto está protegido y no puede soltarse.',
    };
  }

  const protectionReason = getPokemonHabitatProtectionReason(state, pokemon);
  if (protectionReason) {
    return {
      ok: false,
      error: protectionReason,
    };
  }

  const prevHabitatId = pokemon.location === 'habitat' ? pokemon.habitatId : null;
  const { habitats, speciesConfigs } = detachPokemonFromContainers(state, pokemonUid);
  const nextPokemon = state.pokemon.filter((p) => p.uid !== pokemonUid);

  const updatedState: SaveState = evictSoloDittoFromBreedingZones({
    ...state,
    habitats,
    speciesConfigs,
    pokemon: nextPokemon,
  });

  return {
    ok: true,
    state: prevHabitatId
      ? drainPendingAutoReleaseToHabitats(updatedState, [prevHabitatId])
      : updatedState,
  };
}

export function updateSpeciesBreedingConfig(
  state: SaveState,
  speciesOrGroupId: number,
  patch: Partial<
    Pick<
      SpeciesBreedingConfig,
      | 'autoRelease'
      | 'autoReleaseShinies'
      | 'autoReleaseFinalStageOnly'
      | 'targetHabitatId'
      | 'autoEvolveBranch'
    >
  >,
): ActionResult<SaveState> {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const existing = getSpeciesBreedingConfig(state, groupId);

  if (patch.targetHabitatId !== undefined && patch.targetHabitatId !== null) {
    if (!HABITAT_MAP[patch.targetHabitatId]) {
      return { ok: false, error: `Hábitat destino inválido: ${patch.targetHabitatId}.` };
    }
  }

  const nextConfig: SpeciesBreedingConfig = {
    ...existing,
    ...patch,
    speciesId: groupId,
  };

  let nextPokemon = state.pokemon;
  if (patch.autoRelease === false) {
    const hasPendingInGroup = state.pokemon.some(
      (p) => p.pendingAutoRelease && getPokemonGroupId(p) === groupId,
    );
    if (hasPendingInGroup) {
      nextPokemon = state.pokemon.map((p) =>
        p.pendingAutoRelease && getPokemonGroupId(p) === groupId
          ? clearPendingAutoReleaseFlag(p)
          : p,
      );
    }
  }

  let nextState: SaveState = {
    ...state,
    pokemon: nextPokemon,
    speciesConfigs: {
      ...state.speciesConfigs,
      [groupId]: nextConfig,
    },
  };

  const shouldSweepNow =
    nextConfig.autoRelease &&
    (patch.autoRelease === true ||
      patch.autoReleaseFinalStageOnly === false ||
      patch.autoReleaseShinies === true ||
      patch.targetHabitatId !== undefined);

  if (shouldSweepNow) {
    nextState = enforceAutoReleaseForGroup(nextState, groupId).state;
  }

  return {
    ok: true,
    state: nextState,
  };
}

/**
 * Un Pokémon en backlog es intocable únicamente si es Shiny y el jugador
 * no ha activado explícitamente `autoReleaseShinies` para ese grupo.
 */
export function isUntouchableInBacklog(
  pokemon: PokemonInstance,
  config: SpeciesBreedingConfig,
): boolean {
  return pokemon.isShiny && !(config.autoReleaseShinies ?? false);
}

export type BreedingPauseReason =
  | 'incubating'
  | 'backlog_full'
  | 'untouchables_full'
  | 'waiting_evolution'
  | null;

export interface GroupBacklogStats {
  backlogCount: number;
  eggCount: number;
  breedingEggCount: number;
  totalCount: number;
  untouchableCount: number;
  waitingEvolutionCount: number;
  pendingAutoReleaseCount: number;
  maxBacklog: number;
  pauseReason: BreedingPauseReason;
}

/**
 * Calcula el estado del backlog protegido de un grupo (Evaluación + PC + Huevos)
 * excluyendo reproductores (`breeding`) y ejemplares sueltos para captura (`habitat`).
 */
export function getGroupBacklogStats(
  state: SaveState,
  speciesOrGroupId: number,
  eggsOverride?: readonly Egg[],
): GroupBacklogStats {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const config = getSpeciesBreedingConfig(state, groupId);
  const eggs = eggsOverride ?? state.eggs;

  let backlogCount = 0;
  let untouchableCount = 0;
  let waitingEvolutionCount = 0;
  let pendingAutoReleaseCount = 0;

  for (const mon of state.pokemon) {
    if (mon.location !== 'evaluation' && mon.location !== 'pc') continue;
    if (getPokemonGroupId(mon) !== groupId) continue;
    backlogCount += 1;
    const isUntouchable = isUntouchableInBacklog(mon, config);
    if (isUntouchable) {
      untouchableCount += 1;
    } else if (mon.pendingAutoRelease) {
      pendingAutoReleaseCount += 1;
    } else if (!isEffectiveFinalStage(mon.speciesId, state.discoveredSpeciesIds, state.leagueProgress)) {
      waitingEvolutionCount += 1;
    }
  }

  let eggCount = 0;
  let breedingEggCount = 0;
  for (const egg of eggs) {
    if (getEggGroupId(egg) === groupId) {
      eggCount += 1;
      if (egg.source === 'breeding') {
        breedingEggCount += 1;
      }
    }
  }

  const totalCount = backlogCount + eggCount;
  let pauseReason: BreedingPauseReason = null;
  if (breedingEggCount > 0) {
    pauseReason = 'incubating';
  } else if (!config.autoRelease && totalCount >= MAX_BACKLOG_PER_GROUP) {
    pauseReason = 'backlog_full';
  } else if (config.autoRelease && untouchableCount >= MAX_BACKLOG_PER_GROUP) {
    pauseReason = 'untouchables_full';
  } else if (
    config.autoRelease &&
    (config.autoReleaseFinalStageOnly ?? false) &&
    untouchableCount + waitingEvolutionCount + eggCount >= MAX_BACKLOG_PER_GROUP &&
    waitingEvolutionCount > 0
  ) {
    pauseReason = 'waiting_evolution';
  }

  return {
    backlogCount,
    eggCount,
    breedingEggCount,
    totalCount,
    untouchableCount,
    waitingEvolutionCount,
    pendingAutoReleaseCount,
    maxBacklog: MAX_BACKLOG_PER_GROUP,
    pauseReason,
  };
}

/**
 * Alias de compatibilidad: indica si un ejemplar es intocable frente a la suelta automática
 * según la configuración del grupo (solo Shinies cuando `autoReleaseShinies` está desactivado).
 */
export function shouldProtectFromAutoRelease(
  state: SaveState,
  candidate: PokemonInstance,
): boolean {
  const groupId = getPokemonGroupId(candidate);
  const config = getSpeciesBreedingConfig(state, groupId);
  return isUntouchableInBacklog(candidate, config);
}

export type NewPokemonRouteOutcome = 'habitat' | 'pc' | 'evaluation' | 'released';

export interface AutoReleaseSweepResult {
  state: SaveState;
  movedToHabitatUids: string[];
  releasedUids: string[];
  newcomerOutcome: NewPokemonRouteOutcome;
}

export interface AutoReleaseOptions {
  /** UIDs forzados a desplazarse al hábitat/cola (ej. reproductor sustituido), respetando Shinies intocables. */
  forceDisplaceUids?: readonly string[];
}

/**
 * Aplica las reglas de `autoRelease` sobre la Reserva (`pc` + `evaluation`) de un grupo:
 * - Si hay reproductores activos: conserva únicamente Shinies intocables y ejemplares que
 *   mejoran al reproductor de su género (o completan una pareja si falta género), con tope 5.
 *   Todo el resto es excedente.
 * - Si no hay reproductores activos (0): conserva el Top 5 por puntuación genética para
 *   permitir formar la primera pareja.
 * - Si `autoReleaseFinalStageOnly` está activado: solo desplaza al hábitat destino (o cola)
 *   excedentes que ya estén en su última etapa evolutiva; los pre-evolucionados esperan en
 *   Reserva hasta evolucionar.
 * - Si ningún hábitat compatible está libre (o no hay ninguno desbloqueado) y no sustituye
 *   al ocupante más barato, los excedentes quedan en cola de Reserva marcados con
 *   `pendingAutoRelease: true` hasta llenar el tope de 5; solo al superar 5 se liberan.
 */
export function enforceAutoReleaseForGroup(
  state: SaveState,
  speciesOrGroupId: number,
  newcomerUid?: string,
  options?: AutoReleaseOptions,
): AutoReleaseSweepResult {
  const groupId = getSpeciesGroupId(speciesOrGroupId);
  const config = getSpeciesBreedingConfig(state, groupId);

  if (!config.autoRelease) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'pc',
    };
  }

  const pool = state.pokemon.filter(
    (p) =>
      (p.location === 'evaluation' || p.location === 'pc') &&
      getPokemonGroupId(p) === groupId,
  );

  if (pool.length === 0) {
    return {
      state,
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'pc',
    };
  }

  const poolUidSet = new Set(pool.map((p) => p.uid));
  const forceDisplaceSet = new Set(options?.forceDisplaceUids ?? []);
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
  const currentBreeders = config.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

  const maleBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === 'M';
  });
  const femaleBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === 'F';
  });
  const genderlessBreeder = currentBreeders.find((b) => {
    const sp = getSpeciesById(b.speciesId);
    return !sp?.isDitto && b.gender === null;
  });
  const dittoBreeder = currentBreeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  const scoreByUid = new Map<string, number>();
  for (const mon of pool) {
    scoreByUid.set(mon.uid, calculateGeneticScore(mon));
  }

  // Si falta un género (hay 1 reproductor no-Ditto sin pareja), identificamos el mejor candidato de ese género faltante
  let bestMissingGenderUid: string | null = null;
  if (currentBreeders.length === 1 && !dittoBreeder) {
    const missingGender = maleBreeder ? 'F' : femaleBreeder ? 'M' : null;
    if (missingGender) {
      let bestScore = -1;
      for (const mon of pool) {
        if (forceDisplaceSet.has(mon.uid)) continue;
        if (mon.gender !== missingGender) continue;
        const sc = scoreByUid.get(mon.uid) ?? 0;
        if (sc > bestScore) {
          bestScore = sc;
          bestMissingGenderUid = mon.uid;
        }
      }
    }
  }

  const getBreederUpgradePriority = (
    mon: PokemonInstance,
  ): { isUpgrade: boolean; delta: number } => {
    if (currentBreeders.length === 0) {
      return { isUpgrade: false, delta: 0 };
    }
    const sc = scoreByUid.get(mon.uid) ?? 0;
    if (bestMissingGenderUid === mon.uid) {
      return { isUpgrade: true, delta: sc };
    }

    if (mon.gender === 'M') {
      if (maleBreeder) {
        const delta = sc - calculateGeneticScore(maleBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      if (dittoBreeder && femaleBreeder) {
        const delta = sc - calculateGeneticScore(dittoBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      return { isUpgrade: false, delta: 0 };
    }

    if (mon.gender === 'F') {
      if (femaleBreeder) {
        const delta = sc - calculateGeneticScore(femaleBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      if (dittoBreeder && maleBreeder) {
        const delta = sc - calculateGeneticScore(dittoBreeder);
        return { isUpgrade: delta > 0, delta };
      }
      return { isUpgrade: false, delta: 0 };
    }

    if (genderlessBreeder) {
      const delta = sc - calculateGeneticScore(genderlessBreeder);
      return { isUpgrade: delta > 0, delta };
    }

    return { isUpgrade: false, delta: 0 };
  };

  const compareWorstFirst = (a: PokemonInstance, b: PokemonInstance): number => {
    const upA = getBreederUpgradePriority(a);
    const upB = getBreederUpgradePriority(b);
    if (upA.isUpgrade !== upB.isUpgrade) {
      return upA.isUpgrade ? 1 : -1;
    }
    if (upA.isUpgrade && upB.isUpgrade && upA.delta !== upB.delta) {
      return upA.delta - upB.delta;
    }
    const scoreDiff = (scoreByUid.get(a.uid) ?? 0) - (scoreByUid.get(b.uid) ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const perfectDiff = (isPerfectPokemon(a) ? 1 : 0) - (isPerfectPokemon(b) ? 1 : 0);
    if (perfectDiff !== 0) return perfectDiff;
    const finalDiff =
      (getSpeciesById(a.speciesId)?.isFinalStage ? 1 : 0) -
      (getSpeciesById(b.speciesId)?.isFinalStage ? 1 : 0);
    if (finalDiff !== 0) return finalDiff;
    const stageDiff = getEvolutionStageIndex(a.speciesId) - getEvolutionStageIndex(b.speciesId);
    if (stageDiff !== 0) return stageDiff;
    if (a.level !== b.level) return a.level - b.level;
    if (a.isShiny !== b.isShiny) return a.isShiny ? 1 : -1;
    if (newcomerUid) {
      if (a.uid === newcomerUid) return -1;
      if (b.uid === newcomerUid) return 1;
    }
    return a.uid.localeCompare(b.uid);
  };

  let surplus: PokemonInstance[] = [];

  if (currentBreeders.length === 0) {
    // Sin reproductores todavía: conservamos el Top 5 para poder montar pareja
    // (salvo desplazamientos forzados explícitos, respetando intocables).
    const forced = pool.filter(
      (p) =>
        forceDisplaceSet.has(p.uid) &&
        !isUntouchableInBacklog(p, config) &&
        !isPokemonProtectedFromHabitat(state, p),
    );
    const remainingPool = pool.filter((p) => !forced.includes(p));
    let overflow: PokemonInstance[] = [];
    if (remainingPool.length > MAX_BACKLOG_PER_GROUP) {
      const rotatables = remainingPool
        .filter(
          (p) =>
            !isUntouchableInBacklog(p, config) &&
            !isPokemonProtectedFromHabitat(state, p),
        )
        .sort(compareWorstFirst);
      const excessCount = remainingPool.length - MAX_BACKLOG_PER_GROUP;
      overflow = rotatables.slice(0, Math.min(excessCount, rotatables.length));
    }
    surplus = [...forced, ...overflow];
  } else {
    // Con reproductores activos: solo conservamos intocables + mejoras reales de padres (máx. 5)
    const untouchables: PokemonInstance[] = [];
    const forced: PokemonInstance[] = [];
    const upgrades: PokemonInstance[] = [];
    const nonUpgrades: PokemonInstance[] = [];

    for (const mon of pool) {
      if (isUntouchableInBacklog(mon, config) || isPokemonProtectedFromHabitat(state, mon)) {
        untouchables.push(mon);
      } else if (forceDisplaceSet.has(mon.uid)) {
        forced.push(mon);
      } else if (getBreederUpgradePriority(mon).isUpgrade) {
        upgrades.push(mon);
      } else {
        nonUpgrades.push(mon);
      }
    }

    const maxKeptUpgrades = Math.max(0, MAX_BACKLOG_PER_GROUP - untouchables.length);
    let overflowUpgrades: PokemonInstance[] = [];
    if (upgrades.length > maxKeptUpgrades) {
      const sortedUpgrades = [...upgrades].sort(compareWorstFirst);
      overflowUpgrades = sortedUpgrades.slice(0, upgrades.length - maxKeptUpgrades);
    }

    surplus = [...forced, ...nonUpgrades, ...overflowUpgrades].sort(compareWorstFirst);
  }

  const finalStageOnly = config.autoReleaseFinalStageOnly ?? false;
  const toDisplace = finalStageOnly
    ? surplus.filter(
        (p) =>
          isEffectiveFinalStage(p.speciesId, state.discoveredSpeciesIds, state.leagueProgress) ||
          forceDisplaceSet.has(p.uid),
      )
    : surplus;

  if (toDisplace.length === 0) {
    const hasStalePending = pool.some((p) => p.pendingAutoRelease);
    if (!hasStalePending) {
      return {
        state,
        movedToHabitatUids: [],
        releasedUids: [],
        newcomerOutcome: 'pc',
      };
    }
    return {
      state: {
        ...state,
        pokemon: state.pokemon.map((p) =>
          poolUidSet.has(p.uid) ? clearPendingAutoReleaseFlag(p) : p,
        ),
      },
      movedToHabitatUids: [],
      releasedUids: [],
      newcomerOutcome: 'pc',
    };
  }

  const compareBestValueFirst = (a: PokemonInstance, b: PokemonInstance): number => {
    const valDiff =
      calculateVisitorCaptureReward(b).money - calculateVisitorCaptureReward(a).money;
    if (valDiff !== 0) return valDiff;
    return comparePokemonQualityDesc(a, b);
  };

  // Ordenamos los desplazables de mayor a menor valor en ₽ para que los mejores
  // entren primero al hábitat (o conserven su plaza en cola si se desborda de 5).
  const toDisplaceSorted = [...toDisplace].sort(compareBestValueFirst);

  const findAvailableHabitat = (
    habitats: Record<HabitatId, HabitatState>,
    mon: PokemonInstance,
  ): HabitatId | null => {
    const preferredId = config.targetHabitatId;

    // 1. Prioridad: hábitat destino elegido por el jugador si está desbloqueado y tiene hueco
    if (preferredId) {
      const preferredHabitat = habitats[preferredId];
      if (
        preferredHabitat?.unlocked &&
        preferredHabitat.pokemonUids.length < preferredHabitat.capacity &&
        isSpeciesCompatibleWithHabitat(mon.speciesId, preferredId)
      ) {
        return preferredId;
      }
    }

    // 2. Fallback (o modo automático sin área fija): hábitat compatible desbloqueado con menor llenado
    const monSpecies = getSpeciesById(mon.speciesId);
    if (!monSpecies) return null;
    const compatibleIds = getCompatibleHabitatIds(monSpecies).filter((id) => id !== preferredId);
    let bestFallbackId: HabitatId | null = null;
    let lowestFillRatio = Infinity;
    for (const hId of compatibleIds) {
      const h = habitats[hId];
      if (!h?.unlocked || h.pokemonUids.length >= h.capacity || h.capacity <= 0) continue;
      const fill = h.pokemonUids.length / h.capacity;
      if (fill < lowestFillRatio) {
        lowestFillRatio = fill;
        bestFallbackId = hId;
      }
    }
    return bestFallbackId;
  };

  let nextHabitats = state.habitats;
  const releasedUids = new Set<string>();
  const movedToHabitatMap = new Map<string, HabitatId>();
  const unplacedDisplaced: PokemonInstance[] = [];

  for (const displaced of toDisplaceSorted) {
    const habitatId = findAvailableHabitat(nextHabitats, displaced);
    if (habitatId) {
      const target = nextHabitats[habitatId];
      nextHabitats = {
        ...nextHabitats,
        [habitatId]: {
          ...target,
          pokemonUids: [...target.pokemonUids, displaced.uid],
        },
      };
      movedToHabitatMap.set(displaced.uid, habitatId);
      continue;
    }

    // 3. Si todos los hábitats compatibles desbloqueados están llenos, comprobamos si el candidato
    //    vale más ₽ que el ocupante más barato (no Shiny ni Legendario) primero en el hábitat
    //    destino elegido (si existe y es compatible) y luego en sus demás hábitats compatibles.
    const preferredId = config.targetHabitatId;
    const displacedSpecies = getSpeciesById(displaced.speciesId);
    if (displacedSpecies) {
      const compatibleIds = getCompatibleHabitatIds(displacedSpecies);
      const replacementHabitatIds: HabitatId[] = [];
      if (preferredId && compatibleIds.includes(preferredId)) {
        replacementHabitatIds.push(preferredId);
      }
      for (const hId of compatibleIds) {
        if (hId !== preferredId) {
          replacementHabitatIds.push(hId);
        }
      }

      const displacedValue = calculateVisitorCaptureReward(displaced).money;
      let replacedInHabitat = false;

      for (const candidateHabitatId of replacementHabitatIds) {
        const candidateHabitat = nextHabitats[candidateHabitatId];
        if (!candidateHabitat?.unlocked || candidateHabitat.capacity <= 0) continue;

        let cheapestUid: string | null = null;
        let cheapestMoney = Infinity;
        let cheapestScore = Infinity;

        for (const occUid of candidateHabitat.pokemonUids) {
          const occ = pokemonByUid.get(occUid);
          if (!occ || occ.isShiny) continue;
          const occSpecies = getSpeciesById(occ.speciesId);
          if (occSpecies?.isLegendary) continue;

          const occMoney = calculateVisitorCaptureReward(occ).money;
          const occScore = calculateGeneticScore(occ);
          if (
            occMoney < cheapestMoney ||
            (occMoney === cheapestMoney && occScore < cheapestScore)
          ) {
            cheapestMoney = occMoney;
            cheapestScore = occScore;
            cheapestUid = occUid;
          }
        }

        if (cheapestUid !== null && displacedValue > cheapestMoney) {
          nextHabitats = {
            ...nextHabitats,
            [candidateHabitatId]: {
              ...candidateHabitat,
              pokemonUids: [
                ...candidateHabitat.pokemonUids.filter((uid) => uid !== cheapestUid),
                displaced.uid,
              ],
            },
          };
          movedToHabitatMap.delete(cheapestUid);
          releasedUids.add(cheapestUid);
          movedToHabitatMap.set(displaced.uid, candidateHabitatId);
          replacedInHabitat = true;
          break;
        }
      }

      if (replacedInHabitat) {
        continue;
      }
    }

    // No pudo entrar en ningún hábitat: pasa a evaluación de cola de espera (hasta 5)
    unplacedDisplaced.push(displaced);
  }

  // 4. Cola de espera de hábitat: conservamos hasta llenar MAX_BACKLOG_PER_GROUP (5) en Reserva
  //    marcados con `pendingAutoRelease: true`; solo liberamos el sobrante que excede 5.
  const protectedInPoolCount = pool.length - toDisplace.length;
  const availableQueueSlots = Math.max(0, MAX_BACKLOG_PER_GROUP - protectedInPoolCount);
  const queuedPendingSet = new Set<string>();

  for (let i = 0; i < unplacedDisplaced.length; i += 1) {
    const mon = unplacedDisplaced[i];
    if (i < availableQueueSlots) {
      queuedPendingSet.add(mon.uid);
    } else {
      releasedUids.add(mon.uid);
    }
  }

  const nextPokemon: PokemonInstance[] = state.pokemon
    .filter((p) => !releasedUids.has(p.uid))
    .map((p) => {
      const targetHabitatId = movedToHabitatMap.get(p.uid);
      if (targetHabitatId) {
        return clearPendingAutoReleaseFlag({
          ...p,
          location: 'habitat' as const,
          habitatId: targetHabitatId,
        });
      }
      if (queuedPendingSet.has(p.uid)) {
        return p.pendingAutoRelease ? p : { ...p, pendingAutoRelease: true };
      }
      if (poolUidSet.has(p.uid) && p.pendingAutoRelease) {
        return clearPendingAutoReleaseFlag(p);
      }
      return p;
    });

  let newcomerOutcome: NewPokemonRouteOutcome = 'pc';
  if (newcomerUid) {
    if (releasedUids.has(newcomerUid)) {
      newcomerOutcome = 'released';
    } else if (movedToHabitatMap.has(newcomerUid)) {
      newcomerOutcome = 'habitat';
    }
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

/**
 * Drena equitativamente los Pokémon en cola de espera (`pendingAutoRelease: true`)
 * hacia los hábitats compatibles con plazas libres, priorizando en cada plaza a la
 * especie con la **cola de espera más larga** (desempate por mayor valor en ₽ y calidad).
 */
export function drainPendingAutoReleaseToHabitats(
  state: SaveState,
  candidateHabitatIds?: readonly HabitatId[],
): SaveState {
  // Fast-path: si no hay ningún ejemplar en espera de hábitat, no hacemos trabajo extra.
  const hasAnyPending = state.pokemon.some(
    (p) => p.pendingAutoRelease && (p.location === 'pc' || p.location === 'evaluation'),
  );
  if (!hasAnyPending) {
    return state;
  }

  const habitatIdsToCheck: HabitatId[] = candidateHabitatIds
    ? Array.from(new Set(candidateHabitatIds))
    : (Object.keys(state.habitats) as HabitatId[]);

  const openHabitats = habitatIdsToCheck.filter((hId) => {
    const h = state.habitats[hId];
    return Boolean(h && h.unlocked && h.capacity > 0 && h.pokemonUids.length < h.capacity);
  });

  if (openHabitats.length === 0) {
    return state;
  }

  // Agrupamos los ejemplares en espera por especie (`groupId`), ordenando cada cola de mayor a menor valor en ₽
  const queuesByGroup = new Map<number, PokemonInstance[]>();
  for (const mon of state.pokemon) {
    if (!mon.pendingAutoRelease) continue;
    if (mon.location !== 'pc' && mon.location !== 'evaluation') continue;
    const groupId = getPokemonGroupId(mon);
    const hasZoneAutoRelease = (() => {
      if (!mon.habitatId || !mon.breedingZoneId) return false;
      const hab = state.habitats[mon.habitatId];
      const zone = hab?.breedingZones?.find((z) => z.id === mon.breedingZoneId);
      if (!zone) return false;
      if (zone.useCustomSettings) return Boolean(zone.autoRelease);
      if (hab?.breedingSettingsOverride) return Boolean(hab.breedingSettingsOverride.autoRelease);
      if (state.globalBreedingSettings) return Boolean(state.globalBreedingSettings.autoRelease);
      return Boolean(zone.autoRelease);
    })();
    const config = getSpeciesBreedingConfig(state, groupId);
    if (!config.autoRelease && !hasZoneAutoRelease) continue;
    const list = queuesByGroup.get(groupId) ?? [];
    list.push(mon);
    queuesByGroup.set(groupId, list);
  }

  if (queuesByGroup.size === 0) {
    return state;
  }

  const valueByUid = new Map<string, number>();
  for (const queue of queuesByGroup.values()) {
    for (const mon of queue) {
      valueByUid.set(mon.uid, calculateVisitorCaptureReward(mon).money);
    }
    queue.sort((a, b) => {
      const valDiff = (valueByUid.get(b.uid) ?? 0) - (valueByUid.get(a.uid) ?? 0);
      if (valDiff !== 0) return valDiff;
      return comparePokemonQualityDesc(a, b);
    });
  }

  let nextHabitats = state.habitats;
  const movedToHabitatMap = new Map<string, HabitatId>();

  for (const hId of openHabitats) {
    let habitat = nextHabitats[hId];
    let freeSlots = habitat.capacity - habitat.pokemonUids.length;
    if (freeSlots <= 0) continue;

    const addedUids: string[] = [];

    while (freeSlots > 0) {
      let chosenGroupId: number | null = null;
      let chosenIndex = -1;
      let chosenQueueLength = -1;
      let chosenMon: PokemonInstance | null = null;
      let chosenValue = -1;

      for (const [groupId, queue] of queuesByGroup.entries()) {
        if (queue.length === 0) continue;
        // Como la cola ya está ordenada por mayor valor ₽, el primer ejemplar compatible es el mejor de este grupo
        const compatIdx = queue.findIndex((mon) =>
          isSpeciesCompatibleWithHabitat(mon.speciesId, hId),
        );
        if (compatIdx === -1) continue;

        const candidateMon = queue[compatIdx];
        const candidateVal = valueByUid.get(candidateMon.uid) ?? 0;

        let isBetterGroup = false;
        if (queue.length > chosenQueueLength) {
          isBetterGroup = true;
        } else if (queue.length === chosenQueueLength) {
          if (candidateVal > chosenValue) {
            isBetterGroup = true;
          } else if (
            candidateVal === chosenValue &&
            chosenMon !== null &&
            comparePokemonQualityDesc(candidateMon, chosenMon) < 0
          ) {
            isBetterGroup = true;
          }
        }

        if (isBetterGroup) {
          chosenGroupId = groupId;
          chosenIndex = compatIdx;
          chosenQueueLength = queue.length;
          chosenMon = candidateMon;
          chosenValue = candidateVal;
        }
      }

      if (chosenGroupId === null || chosenMon === null || chosenIndex === -1) {
        break;
      }

      const chosenQueue = queuesByGroup.get(chosenGroupId)!;
      chosenQueue.splice(chosenIndex, 1);
      addedUids.push(chosenMon.uid);
      movedToHabitatMap.set(chosenMon.uid, hId);
      freeSlots -= 1;
    }

    if (addedUids.length > 0) {
      habitat = {
        ...habitat,
        pokemonUids: [...habitat.pokemonUids, ...addedUids],
      };
      nextHabitats = {
        ...nextHabitats,
        [hId]: habitat,
      };
    }
  }

  if (movedToHabitatMap.size === 0) {
    return state;
  }

  // Limpiar `queueUids` de cualquier Zona de Cría de la que hayan salido ejemplares drenados
  for (const hId of Object.keys(nextHabitats) as HabitatId[]) {
    const hab = nextHabitats[hId];
    if (!hab.breedingZones) continue;
    const hasMoved = hab.breedingZones.some((z) =>
      z.queueUids.some((uid) => movedToHabitatMap.has(uid)),
    );
    if (hasMoved) {
      nextHabitats = {
        ...nextHabitats,
        [hId]: {
          ...hab,
          breedingZones: hab.breedingZones.map((z) => ({
            ...z,
            queueUids: z.queueUids.filter((uid) => !movedToHabitatMap.has(uid)),
          })),
        },
      };
    }
  }

  const nextPokemon = state.pokemon.map((p) => {
    const targetHabitatId = movedToHabitatMap.get(p.uid);
    if (!targetHabitatId) return p;
    return clearPendingAutoReleaseFlag({
      ...p,
      location: 'habitat' as const,
      habitatId: targetHabitatId,
      breedingZoneId: null,
    });
  });

  return {
    ...state,
    habitats: nextHabitats,
    pokemon: nextPokemon,
  };
}

/**
 * Inserta un Pokémon recién nacido o adquirido en el estado y aplica las reglas
 * del grupo por etapa final:
 * - Con `autoRelease = false`: entra directamente a `pc` (la cría pausa al llegar a 5).
 * - Con `autoRelease = true`: delega en `enforceAutoReleaseForGroup()` (solo conserva
 *   mejoras de los reproductores e intocables, y si `autoReleaseFinalStageOnly` está activo
 *   retiene los excedentes pre-evolucionados hasta alcanzar su etapa final).
 */
export function addPokemonAndRoute(
  state: SaveState,
  pokemon: PokemonInstance,
): { state: SaveState; outcome: NewPokemonRouteOutcome } {
  const discoveredSpeciesIds = registerDiscoveredSpecies(
    state.discoveredSpeciesIds,
    pokemon.speciesId,
  );

  const newcomerPc: PokemonInstance = {
    ...pokemon,
    location: 'pc',
    habitatId: null,
  };

  const stateWithNewcomer: SaveState = {
    ...state,
    discoveredSpeciesIds,
    pokemon: [...state.pokemon, newcomerPc],
  };

  const groupId = getPokemonGroupId(pokemon);
  const config = getSpeciesBreedingConfig(stateWithNewcomer, groupId);

  if (!config.autoRelease) {
    return {
      outcome: 'pc',
      state: stateWithNewcomer,
    };
  }

  const sweep = enforceAutoReleaseForGroup(stateWithNewcomer, groupId, newcomerPc.uid);
  return {
    outcome: sweep.newcomerOutcome,
    state: sweep.state,
  };
}

export interface BreederUpgradeInfo {
  uid: string;
  score: number;
  delta: number;
  /** Diferencia de objetivos estratégicos cumplidos en la Zona de Cría (`> 0` si cumple más que el padre actual). */
  matchDelta?: number;
  replacesUid: string | null;
  label: string;
}

export interface GroupAttentionSummary {
  groupId: number;
  pendingEvoCount: number;
  betterMaleCandidate: BreederUpgradeInfo | null;
  betterFemaleCandidate: BreederUpgradeInfo | null;
  betterGenderlessCandidate: BreederUpgradeInfo | null;
  canCompletePair: boolean;
  pauseReason: BreedingPauseReason;
  needsAttention: boolean;
  attentionPriority: number;
  bestScoreInGroup: number;
  candidateUpgrades: Record<string, BreederUpgradeInfo>;
}

/**
 * Evalúa si un grupo (etapa final) requiere atención del jugador en la Zona de Cría:
 * - Evoluciones ramificadas pendientes de elección manual.
 * - Ejemplares en etapa final (en reserva/PC) que mejoran al reproductor actual de su MISMO género
 *   (o completan una pareja válida cuando faltan reproductores).
 * - Cría pausada por backlog lleno o 5 Shinies intocables.
 */
export function evaluateGroupBreedingAttention(
  state: SaveState,
  groupId: number,
): GroupAttentionSummary {
  const groupSpecies = getSpeciesById(groupId);
  const isUnbranched = isUnbranchedPreEvoGroup(groupId);
  const config = getSpeciesBreedingConfig(state, groupId);
  const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));

  const breeders = config.breederUids
    .map((uid) => pokemonByUid.get(uid))
    .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));

  const backlogStats = getGroupBacklogStats(state, groupId);
  const hasValidPair =
    breeders.length >= 2 && areBreedersCompatible(breeders[0], breeders[1]);

  let pendingEvoCount = 0;
  let bestScoreInGroup = 0;
  const readyCandidates: PokemonInstance[] = [];

  for (const b of breeders) {
    const sc = calculateGeneticScore(b);
    if (sc > bestScoreInGroup) bestScoreInGroup = sc;
  }

  for (const mon of state.pokemon) {
    if (getPokemonGroupId(mon) !== groupId) continue;
    const sc = calculateGeneticScore(mon);
    if (sc > bestScoreInGroup) bestScoreInGroup = sc;
    if (mon.pendingEvolution) pendingEvoCount += 1;

    // Solo evaluamos candidatos en reserva/PC (no hábitat ni cría) ya listos en etapa final
    if (
      !isUnbranched &&
      groupSpecies &&
      !groupSpecies.isDitto &&
      (mon.location === 'pc' || mon.location === 'evaluation') &&
      mon.speciesId === groupId
    ) {
      const sp = getSpeciesById(mon.speciesId);
      if (sp && !isBabySpecies(sp.id) && !sp.isDitto) {
        readyCandidates.push(mon);
      }
    }
  }

  const maleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M');
  const femaleBreeder = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F');
  const genderlessBreeder = breeders.find(
    (b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null,
  );
  const dittoBreeder = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);

  const maleBreederScore = maleBreeder ? calculateGeneticScore(maleBreeder) : null;
  const femaleBreederScore = femaleBreeder ? calculateGeneticScore(femaleBreeder) : null;
  const genderlessBreederScore = genderlessBreeder
    ? calculateGeneticScore(genderlessBreeder)
    : null;
  const dittoBreederScore = dittoBreeder ? calculateGeneticScore(dittoBreeder) : null;

  let betterMaleCandidate: BreederUpgradeInfo | null = null;
  let betterFemaleCandidate: BreederUpgradeInfo | null = null;
  let betterGenderlessCandidate: BreederUpgradeInfo | null = null;
  let canCompletePair = false;
  const candidateUpgrades: Record<string, BreederUpgradeInfo> = {};

  if (!isUnbranched && groupSpecies && !groupSpecies.isDitto && readyCandidates.length > 0) {
    const males = readyCandidates
      .filter((m) => m.gender === 'M')
      .sort(comparePokemonQualityDesc);
    const females = readyCandidates
      .filter((m) => m.gender === 'F')
      .sort(comparePokemonQualityDesc);
    const genderless = readyCandidates
      .filter((m) => m.gender === null)
      .sort(comparePokemonQualityDesc);

    if (breeders.length === 0) {
      // Sin reproductores: solo avisamos si hay pareja válida lista (♂ + ♀)
      if (males.length > 0 && females.length > 0) {
        canCompletePair = true;
        const bestM = males[0];
        const bestF = females[0];
        const mInfo: BreederUpgradeInfo = {
          uid: bestM.uid,
          score: calculateGeneticScore(bestM),
          delta: calculateGeneticScore(bestM),
          replacesUid: null,
          label: 'Completa pareja ♂',
        };
        const fInfo: BreederUpgradeInfo = {
          uid: bestF.uid,
          score: calculateGeneticScore(bestF),
          delta: calculateGeneticScore(bestF),
          replacesUid: null,
          label: 'Completa pareja ♀',
        };
        betterMaleCandidate = mInfo;
        betterFemaleCandidate = fInfo;
        candidateUpgrades[bestM.uid] = mInfo;
        candidateUpgrades[bestF.uid] = fInfo;
      }
    } else if (breeders.length === 1) {
      const existing = breeders[0];
      // Comprobar si algún candidato completa pareja compatible con el reproductor solitario
      for (const cand of readyCandidates) {
        if (!areBreedersCompatible(existing, cand)) continue;
        canCompletePair = true;
        const sc = calculateGeneticScore(cand);
        const symbol = cand.gender === 'M' ? '♂' : cand.gender === 'F' ? '♀' : '';
        const info: BreederUpgradeInfo = {
          uid: cand.uid,
          score: sc,
          delta: sc,
          replacesUid: null,
          label: symbol ? `Completa pareja ${symbol}` : 'Completa pareja',
        };
        candidateUpgrades[cand.uid] = info;
        if (cand.gender === 'M' && (!betterMaleCandidate || sc > betterMaleCandidate.score)) {
          betterMaleCandidate = info;
        } else if (
          cand.gender === 'F' &&
          (!betterFemaleCandidate || sc > betterFemaleCandidate.score)
        ) {
          betterFemaleCandidate = info;
        } else if (
          cand.gender === null &&
          (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score)
        ) {
          betterGenderlessCandidate = info;
        }
      }

      // También comprobar si hay uno del MISMO género mejor que el solitario actual
      if (maleBreeder && maleBreederScore !== null) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > maleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - maleBreederScore,
              replacesUid: maleBreeder.uid,
              label: `Mejor ♂ (+${sc - maleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      } else if (femaleBreeder && femaleBreederScore !== null) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > femaleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - femaleBreederScore,
              replacesUid: femaleBreeder.uid,
              label: `Mejor ♀ (+${sc - femaleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      } else if (genderlessBreeder && genderlessBreederScore !== null) {
        for (const cand of genderless) {
          const sc = calculateGeneticScore(cand);
          if (sc > genderlessBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - genderlessBreederScore,
              replacesUid: genderlessBreeder.uid,
              label: `Mejor reproductor (+${sc - genderlessBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score) {
              betterGenderlessCandidate = info;
            }
          }
        }
      }
    } else {
      // Pareja completa (2 reproductores): evaluación estricta por género
      if (maleBreeder && maleBreederScore !== null) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > maleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - maleBreederScore,
              replacesUid: maleBreeder.uid,
              label: `Mejor ♂ (+${sc - maleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      } else if (dittoBreeder && dittoBreederScore !== null && femaleBreeder) {
        for (const cand of males) {
          const sc = calculateGeneticScore(cand);
          if (sc > dittoBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - dittoBreederScore,
              replacesUid: dittoBreeder.uid,
              label: `Mejor ♂ vs Ditto (+${sc - dittoBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterMaleCandidate || sc > betterMaleCandidate.score) {
              betterMaleCandidate = info;
            }
          }
        }
      }

      if (femaleBreeder && femaleBreederScore !== null) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > femaleBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - femaleBreederScore,
              replacesUid: femaleBreeder.uid,
              label: `Mejor ♀ (+${sc - femaleBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      } else if (dittoBreeder && dittoBreederScore !== null && maleBreeder) {
        for (const cand of females) {
          const sc = calculateGeneticScore(cand);
          if (sc > dittoBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - dittoBreederScore,
              replacesUid: dittoBreeder.uid,
              label: `Mejor ♀ vs Ditto (+${sc - dittoBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterFemaleCandidate || sc > betterFemaleCandidate.score) {
              betterFemaleCandidate = info;
            }
          }
        }
      }

      if (genderlessBreeder && genderlessBreederScore !== null) {
        for (const cand of genderless) {
          const sc = calculateGeneticScore(cand);
          if (sc > genderlessBreederScore) {
            const info: BreederUpgradeInfo = {
              uid: cand.uid,
              score: sc,
              delta: sc - genderlessBreederScore,
              replacesUid: genderlessBreeder.uid,
              label: `Mejor reproductor (+${sc - genderlessBreederScore})`,
            };
            candidateUpgrades[cand.uid] = info;
            if (!betterGenderlessCandidate || sc > betterGenderlessCandidate.score) {
              betterGenderlessCandidate = info;
            }
          }
        }
      }
    }
  }

  const effectivePauseReason: BreedingPauseReason =
    backlogStats.pauseReason === 'incubating'
      ? 'incubating'
      : hasValidPair
        ? backlogStats.pauseReason
        : null;

  const isPausedNeedingReview =
    effectivePauseReason === 'backlog_full' || effectivePauseReason === 'untouchables_full';
  const hasBreederUpgrade = Boolean(
    betterMaleCandidate || betterFemaleCandidate || betterGenderlessCandidate || canCompletePair,
  );

  let attentionPriority = 0;
  if (pendingEvoCount > 0) attentionPriority += 1000;
  if (hasBreederUpgrade) attentionPriority += 500;
  if (isPausedNeedingReview) attentionPriority += 100;

  return {
    groupId,
    pendingEvoCount,
    betterMaleCandidate,
    betterFemaleCandidate,
    betterGenderlessCandidate,
    canCompletePair,
    pauseReason: effectivePauseReason,
    needsAttention: attentionPriority > 0,
    attentionPriority,
    bestScoreInGroup,
    candidateUpgrades,
  };
}

/**
 * Cuenta cuántos grupos activos en la Zona de Cría requieren atención del jugador
 * (evolución pendiente, mejor reproductor/pareja lista o cría pausada por reserva llena).
 */
export function countGroupsNeedingAttention(state: SaveState): number {
  const groupIds = new Set<number>();
  for (const mon of state.pokemon) {
    groupIds.add(getPokemonGroupId(mon));
  }
  for (const egg of state.eggs) {
    groupIds.add(getEggGroupId(egg));
  }

  let count = 0;
  for (const groupId of groupIds) {
    if (evaluateGroupBreedingAttention(state, groupId).needsAttention) {
      count += 1;
    }
  }
  return count;
}

export type PokemonExposureWarningKind = 'last_pokemon' | 'last_of_gender';

export interface PokemonExposureWarning {
  kind: PokemonExposureWarningKind;
  title: string;
  message: string;
}

/**
 * Comprueba si `other` sirve como respaldo protegido de `mon`:
 * - Mismo `groupId` (misma etapa final o misma pre-evolución).
 * - Si `mon` pertenece a un grupo de pre-evolución ramificada (`isUnbranchedPreEvoGroup`,
 *   ej. Pikachu, Pichu, Eevee, Poliwhirl...), cualquier descendiente evolucionado de su
 *   propia línea (`canSpeciesReach(mon.speciesId, other.speciesId)`) también lo respalda,
 *   porque puede seguir criando esa pre-evolución sin perder la especie ni el género.
 * - Las etapas finales (ej. Raichu de Alola, Flareon) siguen exigiendo coincidencia exacta
 *   de `groupId` para no desproteger nunca el último ejemplar de una rama o forma regional.
 */
export function isPokemonProtectedLineageBackup(
  mon: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId'>,
  other: Pick<PokemonInstance, 'speciesId' | 'inheritedBranchId'>,
): boolean {
  const monGroupId = getPokemonGroupId(mon);
  const otherGroupId = getPokemonGroupId(other);
  if (monGroupId === otherGroupId) return true;
  if (isUnbranchedPreEvoGroup(monGroupId)) {
    return canSpeciesReach(mon.speciesId, other.speciesId);
  }
  return false;
}

/**
 * Evalúa si enviar un Pokémon al hábitat o soltarlo deja al jugador sin ejemplares
 * protegidos de su grupo (último Pokémon) o sin opción de cría ♂+♀ (último de su género).
 */
export function getPokemonExposureWarning(
  state: SaveState,
  pokemonUid: string,
  action: 'habitat' | 'release',
): PokemonExposureWarning | null {
  const mon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!mon) return null;

  const species = getSpeciesById(mon.speciesId);
  if (!species) return null;

  // Mover un Pokémon que ya estaba en otro hábitat no reduce los ejemplares protegidos.
  if (action === 'habitat' && mon.location === 'habitat') {
    return null;
  }

  const groupId = getPokemonGroupId(mon);
  const groupSpecies = getSpeciesById(groupId) ?? species;

  const protectedInGroup = state.pokemon.filter(
    (p) => p.location !== 'habitat' && isPokemonProtectedLineageBackup(mon, p),
  );
  const remainingProtected = protectedInGroup.filter((p) => p.uid !== mon.uid);
  const totalInGroup = state.pokemon.filter((p) => isPokemonProtectedLineageBackup(mon, p)).length;

  // 1. Último Pokémon protegido (o último Pokémon total del grupo)
  if (remainingProtected.length === 0) {
    const isAbsoluteLast = totalInGroup <= 1;
    return {
      kind: 'last_pokemon',
      title: isAbsoluteLast ? 'Último Pokémon' : 'Último protegido',
      message:
        action === 'habitat'
          ? isAbsoluteLast
            ? `Es tu último ${groupSpecies.name}. Si lo envías al hábitat y un visitante lo captura, te quedarás sin esta especie.`
            : `Es tu último ${groupSpecies.name} fuera de hábitats. Si los visitantes los capturan, te quedarás sin esta especie.`
          : `Es tu último ${groupSpecies.name}. Si lo sueltas, te quedarás sin esta especie.`,
    };
  }

  // 2. Último de su género protegido (pérdida de opción de cría ♂ + ♀)
  if (mon.gender !== null) {
    const genderSymbol = mon.gender === 'M' ? '♂' : '♀';
    const remainingSameGender = remainingProtected.filter((p) => p.gender === mon.gender).length;
    if (remainingSameGender === 0) {
      return {
        kind: 'last_of_gender',
        title: `Último ${genderSymbol} (sin cría)`,
        message:
          action === 'habitat'
            ? `Es tu único ${groupSpecies.name} ${genderSymbol} protegido. Si lo envías al hábitat te estás quedando sin opción de cría ♂+♀.`
            : `Es tu único ${groupSpecies.name} ${genderSymbol} protegido. Si lo sueltas te estás quedando sin opción de cría ♂+♀.`,
      };
    }
  }

  return null;
}

export interface LockedHabitatCompatibleStats {
  /** IDs de especies distintas que posee el jugador compatibles con este hábitat. */
  compatibleSpeciesIds: number[];
  /** Subconjunto de esas especies que aún no tienen ningún hábitat desbloqueado compatible. */
  urgentSpeciesIds: number[];
}

/**
 * Calcula cuántas especies distintas que posee el jugador son compatibles con un
 * hábitat (pensado especialmente para priorizar qué hábitat bloqueado desbloquear antes).
 */
export function getLockedHabitatCompatibleStats(
  state: SaveState,
  habitatId: HabitatId,
): LockedHabitatCompatibleStats {
  const compatibleSet = new Set<number>();
  const urgentSet = new Set<number>();

  for (const mon of state.pokemon) {
    if (compatibleSet.has(mon.speciesId)) continue;
    const sp = getSpeciesById(mon.speciesId);
    if (!sp || sp.isDitto) continue;
    if (!isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId)) continue;

    compatibleSet.add(mon.speciesId);
    const hasAnyUnlockedHabitat = getCompatibleHabitatIds(sp).some(
      (hId) => state.habitats[hId]?.unlocked,
    );
    if (!hasAnyUnlockedHabitat) {
      urgentSet.add(mon.speciesId);
    }
  }

  return {
    compatibleSpeciesIds: Array.from(compatibleSet).sort((a, b) => a - b),
    urgentSpeciesIds: Array.from(urgentSet).sort((a, b) => a - b),
  };
}

export interface BulkSendCandidate {
  uid: string;
  speciesId: number;
  groupId: number;
  targetHabitatId: HabitatId;
  isShiny: boolean;
  isPerfect: boolean;
  geneticScore: number;
}

export interface BulkSendToHabitatPreview {
  /** Excedentes normales que se enviarán automáticamente al confirmar. */
  normalCandidates: BulkSendCandidate[];
  /** Excedentes Shiny o Perfectos fuera del Top 2 por género para decisión individual. */
  specialCandidates: BulkSendCandidate[];
  /** Total de ejemplares en PC que permanecen protegidos (Top 2 por género, Ditto, Legendarios, evo pendiente). */
  protectedCount: number;
  /** Excedentes que no tienen hábitat compatible desbloqueado con hueco libre. */
  noSpaceCount: number;
  /** Recuento por hábitat de los candidatos actualmente seleccionados (normales + especiales aprobados). */
  byHabitat: Partial<Record<HabitatId, number>>;
}

/**
 * Calcula en modo vista previa (*dry-run*) qué Pokémon del PC (`location === 'pc'`)
 * se enviarían a hábitats compatibles con hueco libre:
 * - Nunca toca Pokémon en Zonas de Cría (`breeding`/`evaluation`), `Ditto`, `Legendarios` ni `pendingEvolution`.
 * - Protege siempre los 2 mejores (mejor `♂` y mejor `♀`, o el mejor si es sin género) por familia (`groupId`).
 * - Separa cualquier Shiny o Perfecto sobrante en `specialCandidates` para decisión individual.
 * - Ordena de menor a mayor puntuación genética para conservar los mejores en PC si faltan plazas.
 */
export function previewBulkSendPcToHabitats(
  state: SaveState,
  approvedSpecialUids: readonly string[] = [],
): BulkSendToHabitatPreview {
  const approvedSet = new Set(approvedSpecialUids);
  const pcPokemon = state.pokemon.filter((p) => p.location === 'pc');

  // Agrupamos por familia (`groupId`)
  const byGroup = new Map<number, PokemonInstance[]>();
  for (const mon of pcPokemon) {
    const groupId = getPokemonGroupId(mon);
    const list = byGroup.get(groupId);
    if (list) list.push(mon);
    else byGroup.set(groupId, [mon]);
  }

  let protectedCount = 0;
  const rawNormals: Array<{ mon: PokemonInstance; groupId: number; score: number }> = [];
  const rawSpecials: Array<{
    mon: PokemonInstance;
    groupId: number;
    score: number;
    isShiny: boolean;
    isPerfect: boolean;
  }> = [];

  for (const [groupId, members] of byGroup.entries()) {
    const sorted = [...members].sort(comparePokemonQualityDesc);
    const protectedUids = new Set<string>();
    let keptMale = false;
    let keptFemale = false;
    let keptGenderless = false;

    for (const mon of sorted) {
      const sp = getSpeciesById(mon.speciesId);
      if (
        !sp ||
        sp.isDitto ||
        sp.isLegendary ||
        mon.pendingEvolution ||
        isPokemonProtectedFromHabitat(state, mon)
      ) {
        protectedUids.add(mon.uid);
        continue;
      }
      if (mon.gender === 'M' && !keptMale) {
        keptMale = true;
        protectedUids.add(mon.uid);
      } else if (mon.gender === 'F' && !keptFemale) {
        keptFemale = true;
        protectedUids.add(mon.uid);
      } else if (mon.gender === null && !keptGenderless) {
        keptGenderless = true;
        protectedUids.add(mon.uid);
      }
    }

    protectedCount += protectedUids.size;

    for (const mon of sorted) {
      if (protectedUids.has(mon.uid)) continue;
      const score = calculateGeneticScore(mon);
      const isPerfect = isPerfectPokemon(mon);
      if (mon.isShiny || isPerfect) {
        rawSpecials.push({
          mon,
          groupId,
          score,
          isShiny: mon.isShiny,
          isPerfect,
        });
      } else {
        rawNormals.push({ mon, groupId, score });
      }
    }
  }

  // Peor puntuación genética primero (así si se llenan los hábitats se quedan en PC los mejores)
  rawNormals.sort((a, b) => a.score - b.score || a.mon.uid.localeCompare(b.mon.uid));
  rawSpecials.sort(
    (a, b) =>
      Number(b.isShiny) - Number(a.isShiny) ||
      b.score - a.score ||
      a.mon.uid.localeCompare(b.mon.uid),
  );

  const orderedHabitats = getOrderedUnlockedHabitatIds(state);
  const remainingSlots = new Map<HabitatId, number>();
  for (const hId of orderedHabitats) {
    const h = state.habitats[hId];
    remainingSlots.set(hId, Math.max(0, h.capacity - h.pokemonUids.length));
  }

  const pickTargetHabitat = (speciesId: number, consumeSlot: boolean): HabitatId | null => {
    for (const hId of orderedHabitats) {
      if (!isSpeciesCompatibleWithHabitat(speciesId, hId)) continue;
      const free = remainingSlots.get(hId) ?? 0;
      if (free > 0) {
        if (consumeSlot) {
          remainingSlots.set(hId, free - 1);
        }
        return hId;
      }
    }
    return null;
  };

  const normalCandidates: BulkSendCandidate[] = [];
  const specialCandidates: BulkSendCandidate[] = [];
  const byHabitat: Partial<Record<HabitatId, number>> = {};
  let noSpaceCount = 0;

  for (const item of rawNormals) {
    const target = pickTargetHabitat(item.mon.speciesId, true);
    if (!target) {
      noSpaceCount += 1;
      continue;
    }
    normalCandidates.push({
      uid: item.mon.uid,
      speciesId: item.mon.speciesId,
      groupId: item.groupId,
      targetHabitatId: target,
      isShiny: false,
      isPerfect: false,
      geneticScore: item.score,
    });
    byHabitat[target] = (byHabitat[target] ?? 0) + 1;
  }

  for (const item of rawSpecials) {
    const isApproved = approvedSet.has(item.mon.uid);
    const target = pickTargetHabitat(item.mon.speciesId, isApproved);
    if (!target) {
      // Si no queda hueco pero el jugador no lo aprobó, comprobamos si al menos existe hábitat compatible desbloqueado con plazas iniciales
      const hasAnyUnlockedCompatible = orderedHabitats.some(
        (hId) =>
          isSpeciesCompatibleWithHabitat(item.mon.speciesId, hId) &&
          (state.habitats[hId].capacity - state.habitats[hId].pokemonUids.length) > 0,
      );
      if (!hasAnyUnlockedCompatible) {
        noSpaceCount += 1;
      }
      continue;
    }
    specialCandidates.push({
      uid: item.mon.uid,
      speciesId: item.mon.speciesId,
      groupId: item.groupId,
      targetHabitatId: target,
      isShiny: item.isShiny,
      isPerfect: item.isPerfect,
      geneticScore: item.score,
    });
    if (isApproved) {
      byHabitat[target] = (byHabitat[target] ?? 0) + 1;
    }
  }

  return {
    normalCandidates,
    specialCandidates,
    protectedCount,
    noSpaceCount,
    byHabitat,
  };
}

/**
 * Ejecuta el envío masivo seguro de excedentes del PC a hábitats compatibles con hueco libre.
 */
export function executeBulkSendPcToHabitats(
  state: SaveState,
  approvedSpecialUids: readonly string[] = [],
): ActionResult<{
  state: SaveState;
  movedCount: number;
  byHabitat: Partial<Record<HabitatId, number>>;
}> {
  const approvedSet = new Set(approvedSpecialUids);
  const preview = previewBulkSendPcToHabitats(state, approvedSpecialUids);

  const toMove: BulkSendCandidate[] = [
    ...preview.normalCandidates,
    ...preview.specialCandidates.filter((c) => approvedSet.has(c.uid)),
  ];

  if (toMove.length === 0) {
    return {
      ok: false,
      error: 'No hay excedentes elegibles con hueco libre en hábitats compatibles.',
    };
  }

  let nextState = state;
  let movedCount = 0;
  const byHabitat: Partial<Record<HabitatId, number>> = {};

  for (const candidate of toMove) {
    const res = assignPokemonToHabitat(nextState, candidate.uid, candidate.targetHabitatId);
    if (res.ok) {
      nextState = res.state;
      movedCount += 1;
      byHabitat[candidate.targetHabitatId] = (byHabitat[candidate.targetHabitatId] ?? 0) + 1;
    }
  }

  if (movedCount === 0) {
    return {
      ok: false,
      error: 'No se pudo mover ningún Pokémon a los hábitats compatibles.',
    };
  }

  return {
    ok: true,
    state: {
      state: nextState,
      movedCount,
      byHabitat,
    },
  };
}
