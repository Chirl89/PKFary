import {
  BREEDING_SHOP_ITEMS,
  CONSUMABLE_SHOP_ITEMS,
  EVOLUTION_CONSUMABLE_ITEMS,
  EVOLUTION_SHOP_ITEM_IDS,
  getBreedingItemById,
  getShopItemById,
  isConsumableShopItemId,
  isEvolutionShopItemId,
  isSpecialBreedingItemId,
  isZoneBreedingSpecialItemId,
} from '../data/items';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import {
  getMaxUnlockedRegionOrder,
  getRegionOrder,
  getSpeciesRegionId,
} from '../data/regions';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  NATURES,
  type BreedingZoneItemId,
  type ConsumableShopItemId,
  type EvolutionShopItemId,
  type HabitatId,
  type NatureId,
  type SaveState,
  type ShopItemId,
  type ZoneBreedingSpecialItemId,
} from '../types';
import {
  getBreederSlotIndex,
  getHabitatBreedingZones,
  getZoneEquippedSpecialItemId,
  getZoneEquippedSpecialItemIds,
  getZoneSlotSpecialItems,
  normalizeItemEvolutionRules,
} from './breedingZoneEngine';
import {
  EVOLUTION_ITEM_MIGRATION_MULTIPLIER,
  ITEM_EVOLUTION_RULES,
  type ActionResult,
} from './constants';
import { getOrderedHabitatIds } from './habitatEngine';

export type BreedingZoneItemSlot = 'evolution' | 'special';

export interface EquippedItemLocation {
  kind: 'breeding' | 'training';
  habitatId?: HabitatId;
  zoneId?: string;
  /** Índice 1-based de la Zona de Cría dentro del hábitat (Zona #1, #2...) */
  zoneIndex?: number;
  slot: BreedingZoneItemSlot;
  groupId: number | null;
  /** UID del progenitor (en Cría) o del Pokémon entrenando (en Entrenamiento). */
  pokemonUid?: string;
}

/**
 * Devuelve cuántas unidades consumibles de `itemId` posee el jugador en la Mochila.
 */
export function getOwnedConsumableCount(
  state: SaveState,
  itemId: ConsumableShopItemId,
): number {
  const raw = state.ownedConsumableItems?.[itemId];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  return 0;
}

/**
 * Devuelve cuántas unidades permanentes de `itemId` posee el jugador en total.
 * Si recibe un consumible, delega a `getOwnedConsumableCount`.
 * Mantiene retrocompatibilidad con `unlockedItems` (si existiera sin `ownedZoneItems`, cuenta como 1).
 */
export function getOwnedItemCount(state: SaveState, itemId: ShopItemId): number {
  if (isConsumableShopItemId(itemId)) {
    return getOwnedConsumableCount(state, itemId);
  }
  const fromMap = state.ownedZoneItems?.[itemId];
  if (typeof fromMap === 'number' && Number.isFinite(fromMap) && fromMap >= 0) {
    return Math.floor(fromMap);
  }
  if (Array.isArray(state.unlockedItems) && state.unlockedItems.includes(itemId)) {
    return 1;
  }
  return 0;
}

/**
 * Cuenta cuántas unidades de `itemId` están actualmente equipadas:
 * - `huevo_suerte`: cuenta Pokémon en Entrenamiento de Nivel con `equippedTrainingItemId === 'huevo_suerte'`.
 * - Objetos especiales de cría: cuenta progenitores en Zonas de Cría que lo llevan equipado.
 * - Consumibles: siempre 0 (se gastan al usarlos).
 */
export function getEquippedItemCount(state: SaveState, itemId: ShopItemId): number {
  if (isConsumableShopItemId(itemId)) {
    return 0;
  }
  if (itemId === 'huevo_suerte') {
    let count = 0;
    for (const mon of state.pokemon) {
      if (
        mon.location === 'training' &&
        (mon.trainingMode ?? 'level') === 'level' &&
        mon.equippedTrainingItemId === 'huevo_suerte'
      ) {
        count += 1;
      }
    }
    return count;
  }
  let count = 0;
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const habitat = state.habitats[hId];
    if (!habitat) continue;
    for (const zone of getHabitatBreedingZones(habitat)) {
      for (const equippedId of getZoneEquippedSpecialItemIds(zone)) {
        if (equippedId === itemId) {
          count += 1;
        }
      }
    }
  }
  return count;
}

/**
 * Devuelve las ubicaciones exactas donde está equipado `itemId` (Zonas de Cría o Entrenamiento de Nivel).
 */
export function getItemEquippedLocations(
  state: SaveState,
  itemId: ShopItemId,
): EquippedItemLocation[] {
  if (isConsumableShopItemId(itemId)) {
    return [];
  }
  if (itemId === 'huevo_suerte') {
    const locations: EquippedItemLocation[] = [];
    for (const mon of state.pokemon) {
      if (
        mon.location === 'training' &&
        (mon.trainingMode ?? 'level') === 'level' &&
        mon.equippedTrainingItemId === 'huevo_suerte'
      ) {
        locations.push({
          kind: 'training',
          slot: 'special',
          groupId: mon.speciesId,
          pokemonUid: mon.uid,
        });
      }
    }
    return locations;
  }

  const locations: EquippedItemLocation[] = [];
  for (const habitatId of getOrderedHabitatIds(state)) {
    const habitat = state.habitats[habitatId];
    if (!habitat) continue;
    const zones = getHabitatBreedingZones(habitat);
    for (let idx = 0; idx < zones.length; idx += 1) {
      const zone = zones[idx];
      const [s0, s1] = getZoneSlotSpecialItems(zone);
      if (s0 === itemId) {
        locations.push({
          kind: 'breeding',
          habitatId,
          zoneId: zone.id,
          zoneIndex: idx + 1,
          slot: 'special',
          groupId: zone.groupId,
          pokemonUid: 'slot-0',
        });
      }
      if (s1 === itemId) {
        locations.push({
          kind: 'breeding',
          habitatId,
          zoneId: zone.id,
          zoneIndex: idx + 1,
          slot: 'special',
          groupId: zone.groupId,
          pokemonUid: 'slot-1',
        });
      }
    }
  }
  return locations;
}

/**
 * Devuelve cuántas unidades de `itemId` están libres (sin equipar o disponibles en Mochila).
 */
export function getAvailableItemCount(state: SaveState, itemId: ShopItemId): number {
  return Math.max(0, getOwnedItemCount(state, itemId) - getEquippedItemCount(state, itemId));
}

/**
 * Devuelve el total de unidades compradas en la Tienda (permanentes + consumibles en Mochila).
 */
export function getTotalOwnedZoneItemsCount(state: SaveState): number {
  let total = 0;
  for (const item of BREEDING_SHOP_ITEMS) {
    total += getOwnedItemCount(state, item.id);
  }
  for (const item of CONSUMABLE_SHOP_ITEMS) {
    total += getOwnedItemCount(state, item.id);
  }
  return total;
}

/**
 * Devuelve la lista de objetos de los que el jugador posee al menos 1 unidad.
 */
export function getUnlockedItems(state: SaveState): BreedingZoneItemId[] {
  const result: BreedingZoneItemId[] = [];
  for (const item of BREEDING_SHOP_ITEMS) {
    if (getOwnedItemCount(state, item.id) > 0) {
      result.push(item.id);
    }
  }
  return result;
}

/**
 * Comprueba si el jugador posee al menos 1 unidad de `itemId`.
 */
export function isItemUnlocked(state: SaveState, itemId: BreedingZoneItemId): boolean {
  return getOwnedItemCount(state, itemId) > 0;
}

const EVOLUTION_ITEM_MIN_REGION_ORDER: Readonly<Partial<Record<EvolutionShopItemId, number>>> =
  (() => {
    const map: Partial<Record<EvolutionShopItemId, number>> = {};
    for (const [preEvoIdStr, itemMap] of Object.entries(ITEM_EVOLUTION_RULES)) {
      const preEvoSp = getSpeciesById(Number(preEvoIdStr));
      if (!preEvoSp || !itemMap) continue;
      const preEvoOrder = getRegionOrder(getSpeciesRegionId(preEvoSp));
      for (const [itemId, entry] of Object.entries(itemMap) as Array<
        [EvolutionShopItemId, (typeof itemMap)[keyof typeof itemMap]]
      >) {
        if (!entry) continue;
        for (const rule of normalizeItemEvolutionRules(entry)) {
          const targetSp = getSpeciesById(rule.targetSpeciesId);
          if (!targetSp) continue;
          const targetOrder = getRegionOrder(getSpeciesRegionId(targetSp));
          const requiredOrder = Math.max(preEvoOrder, targetOrder);
          const prev = map[itemId];
          if (prev === undefined || requiredOrder < prev) {
            map[itemId] = requiredOrder;
          }
        }
      }
    }
    return map;
  })();

/**
 * Devuelve el orden mínimo de región (0 = Kanto .. 8 = Paldea) en el que un objeto evolutivo
 * pasa a tener al menos una evolución utilizable (pre-evolución y destino desbloqueados).
 */
export function getEvolutionItemMinRegionOrder(itemId: EvolutionShopItemId): number {
  return EVOLUTION_ITEM_MIN_REGION_ORDER[itemId] ?? 0;
}

/**
 * Comprueba si un objeto de la Tienda está desbloqueado según las regiones accesibles del jugador.
 * - Objetos especiales y consumibles están disponibles desde Kanto.
 * - Objetos evolutivos se muestran solo a partir de la primera región donde alguna especie los aprovecha.
 */
export function isShopItemUnlockedByRegion(
  state: SaveState,
  itemId: ShopItemId,
): boolean {
  if (!isEvolutionShopItemId(itemId)) {
    return true;
  }
  const maxOrder = getMaxUnlockedRegionOrder(state.discoveredSpeciesIds, state.leagueProgress);
  return maxOrder >= getEvolutionItemMinRegionOrder(itemId);
}

/**
 * Lista los IDs de objetos evolutivos disponibles en la Tienda/Recompensas para el progreso regional actual.
 */
export function getUnlockedEvolutionShopItems(state: SaveState): EvolutionShopItemId[] {
  const result: EvolutionShopItemId[] = [];
  for (const item of EVOLUTION_CONSUMABLE_ITEMS) {
    if (isShopItemUnlockedByRegion(state, item.id)) {
      result.push(item.id as EvolutionShopItemId);
    }
  }
  return result;
}

/**
 * Compra una unidad de un objeto en la Tienda a precio fijo (permanente equipable o consumible).
 */
export function buyShopItem(
  state: SaveState,
  itemId: ShopItemId,
): ActionResult<SaveState> {
  const item = getShopItemById(itemId);
  if (!item) {
    return { ok: false, error: `Objeto desconocido: ${itemId}.` };
  }

  if (!isShopItemUnlockedByRegion(state, itemId)) {
    return {
      ok: false,
      error: `${item.name} aún no está disponible en tus regiones desbloqueadas.`,
    };
  }

  if (state.money < item.priceMoney) {
    return {
      ok: false,
      error: `Saldo insuficiente para ${item.name} (cuesta ${item.priceMoney} ₽, disponible ${Math.floor(state.money)} ₽).`,
    };
  }

  if (state.specialPoints < item.priceSpecialPoints) {
    return {
      ok: false,
      error: `Puntos Especiales insuficientes para ${item.name} (cuesta ${item.priceSpecialPoints} PE, disponible ${Math.floor(state.specialPoints)} PE).`,
    };
  }

  if (isConsumableShopItemId(itemId)) {
    const prevOwned = getOwnedConsumableCount(state, itemId);
    return {
      ok: true,
      state: {
        ...state,
        money: state.money - item.priceMoney,
        specialPoints: state.specialPoints - item.priceSpecialPoints,
        ownedConsumableItems: {
          ...(state.ownedConsumableItems ?? {}),
          [itemId]: prevOwned + 1,
        },
      },
    };
  }

  const prevOwned = getOwnedItemCount(state, itemId);
  const nextOwnedZoneItems: Partial<Record<BreedingZoneItemId, number>> = {
    ...(state.ownedZoneItems ?? {}),
    [itemId]: prevOwned + 1,
  };
  const nextUnlocked = Array.from(new Set([...getUnlockedItems(state), itemId]));

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - item.priceMoney,
      specialPoints: state.specialPoints - item.priceSpecialPoints,
      ownedZoneItems: nextOwnedZoneItems,
      unlockedItems: nextUnlocked,
    },
  };
}

/**
 * Consume 1 Menta de Naturaleza de la Mochila para cambiar la naturaleza efectiva en combate
 * (`mintNature`) de un Pokémon. No altera su `nature` original heredada al criar.
 */
export function applyNatureMint(
  state: SaveState,
  pokemonUid: string,
  targetNature: NatureId,
): ActionResult<SaveState> {
  if (!NATURES.includes(targetNature)) {
    return { ok: false, error: `Naturaleza no válida: ${targetNature}.` };
  }

  const stock = getOwnedConsumableCount(state, 'menta_naturaleza');
  if (stock <= 0) {
    return {
      ok: false,
      error: 'No tienes ninguna Menta de Naturaleza en la Mochila. Cómprala en la Tienda.',
    };
  }

  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }

  const currentEffective = pokemon.mintNature ?? pokemon.nature;
  if (currentEffective === targetNature) {
    return {
      ok: false,
      error: `Este Pokémon ya combate con naturaleza ${targetNature}.`,
    };
  }

  const nextOwnedConsumables: Partial<Record<ConsumableShopItemId, number>> = {
    ...(state.ownedConsumableItems ?? {}),
    menta_naturaleza: Math.max(0, stock - 1),
  };

  const nextPokemon = state.pokemon.map((p) => {
    if (p.uid !== pokemonUid) return p;
    const copy = { ...p };
    if (targetNature === p.nature) {
      delete copy.mintNature;
    } else {
      copy.mintNature = targetNature;
    }
    return copy;
  });

  return {
    ok: true,
    state: {
      ...state,
      ownedConsumableItems: nextOwnedConsumables,
      pokemon: nextPokemon,
    },
  };
}

/**
 * Equipa o desequipa (`null`) un objeto especial de cría en uno de los 2 slots fijos de progenitor
 * (`slotIndex`: `0` = slot izquierdo ♂, `1` = slot derecho ♀) dentro de una Zona de Cría.
 * El objeto permanece en el slot al cambiar o retirar un padre; solo vuelve a la Mochila si se vacía la Zona de Cría.
 */
export function setBreederSlotEquippedSpecialItem(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  slotIndex: 0 | 1,
  itemId: ZoneBreedingSpecialItemId | null,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  if (!habitat.unlocked) {
    return {
      ok: false,
      error: `Desbloquea primero ${getHabitatDisplayName(habitatId, habitat.level)}.`,
    };
  }

  const zones = getHabitatBreedingZones(habitat);
  const targetZone = zones.find((z) => z.id === zoneId);
  if (!targetZone) {
    return { ok: false, error: `Zona de Cría no encontrada: ${zoneId}.` };
  }

  const currentSlots = getZoneSlotSpecialItems(targetZone);
  const currentInSlot = currentSlots[slotIndex];
  const otherIndex: 0 | 1 = slotIndex === 0 ? 1 : 0;

  if (itemId === null) {
    if (
      currentInSlot === null &&
      targetZone.equippedSpecialItemId == null &&
      targetZone.equippedItemId == null
    ) {
      return { ok: true, state };
    }
    const nextSlots: [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null] = [
      currentSlots[0],
      currentSlots[1],
    ];
    nextSlots[slotIndex] = null;
    const nextZones = zones.map((z) =>
      z.id === zoneId
        ? {
            ...z,
            slotSpecialItems: nextSlots,
            breederSpecialItems: {},
            equippedEvolutionItemId: null,
            equippedSpecialItemId: null,
            equippedItemId: null,
          }
        : z,
    );
    return {
      ok: true,
      state: {
        ...state,
        habitats: {
          ...state.habitats,
          [habitatId]: {
            ...habitat,
            breedingZones: nextZones,
          },
        },
      },
    };
  }

  if (!isZoneBreedingSpecialItemId(itemId)) {
    return {
      ok: false,
      error: 'Este objeto no se puede equipar en un progenitor de Zona de Cría.',
    };
  }

  if (currentInSlot === itemId) {
    return { ok: true, state };
  }

  const item = getBreedingItemById(itemId);
  if (!item) {
    return { ok: false, error: `Objeto desconocido: ${itemId}.` };
  }

  // Prohibimos duplicados en la misma zona salvo Piedra Eterna (que pasa a 50/50 entre ambos padres)
  if (itemId !== 'piedra_eterna' && currentSlots[otherIndex] === itemId) {
    return {
      ok: false,
      error: `El otro progenitor ya lleva ${item.name} en esta Zona de Cría (no se acumula).`,
    };
  }

  const owned = getOwnedItemCount(state, itemId);
  if (owned <= 0) {
    return { ok: false, error: `Debes comprar primero ${item.name} en la Tienda.` };
  }
  const available = getAvailableItemCount(state, itemId);
  if (available <= 0) {
    return {
      ok: false,
      error: `Todas tus unidades de ${item.name} están en uso (${owned}/${owned}). Compra otra en la Tienda o retírala de otra Zona de Cría.`,
    };
  }

  const nextSlots: [ZoneBreedingSpecialItemId | null, ZoneBreedingSpecialItemId | null] = [
    currentSlots[0],
    currentSlots[1],
  ];
  nextSlots[slotIndex] = itemId;

  const nextZones = zones.map((z) =>
    z.id === zoneId
      ? {
          ...z,
          slotSpecialItems: nextSlots,
          breederSpecialItems: {},
          equippedEvolutionItemId: null,
          equippedSpecialItemId: null,
          equippedItemId: null,
        }
      : z,
  );

  return {
    ok: true,
    state: {
      ...state,
      habitats: {
        ...state.habitats,
        [habitatId]: {
          ...habitat,
          breedingZones: nextZones,
        },
      },
    },
  };
}

/**
 * Equipa o desequipa (`null`) un objeto especial de cría en el slot ocupado por `breederUid`.
 */
export function setBreederEquippedSpecialItem(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  breederUid: string,
  itemId: ZoneBreedingSpecialItemId | null,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  if (!habitat) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  const targetZone = getHabitatBreedingZones(habitat).find((z) => z.id === zoneId);
  if (!targetZone) {
    return { ok: false, error: `Zona de Cría no encontrada: ${zoneId}.` };
  }
  const slotIndex = getBreederSlotIndex(targetZone, state.pokemon, breederUid);
  if (slotIndex === null) {
    return {
      ok: false,
      error: 'Ese Pokémon no forma parte de la pareja actual de esta Zona de Cría.',
    };
  }
  return setBreederSlotEquippedSpecialItem(state, habitatId, zoneId, slotIndex, itemId);
}

/**
 * Wrapper retrocompatible para equipar/desequipar objetos especiales en el primer progenitor
 * de una Zona de Cría. Las piedras evolutivas son consumibles y `huevo_suerte` va en Entrenamiento.
 */
export function setBreedingZoneEquippedItem(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  itemId: BreedingZoneItemId | null,
  slot?: BreedingZoneItemSlot,
): ActionResult<SaveState> {
  if (slot === 'evolution' || (itemId !== null && isEvolutionShopItemId(itemId))) {
    return {
      ok: false,
      error: 'Las piedras evolutivas ahora son consumibles y se aplican desde la Mochila.',
    };
  }
  if (itemId === 'huevo_suerte') {
    return {
      ok: false,
      error: 'Huevo Suerte se equipa en la Zona de Entrenamiento (Nivel), no en Cría.',
    };
  }
  const habitat = state.habitats[habitatId];
  if (!habitat) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  const zone = getHabitatBreedingZones(habitat).find((z) => z.id === zoneId);
  if (!zone) {
    return { ok: false, error: `Zona de Cría no encontrada: ${zoneId}.` };
  }
  const targetBreederUid = zone.breederUids[0];
  if (!targetBreederUid) {
    if (itemId === null) {
      return { ok: true, state };
    }
    return {
      ok: false,
      error: 'Asigna al menos un progenitor en la Zona de Cría para equiparle un objeto.',
    };
  }
  return setBreederEquippedSpecialItem(
    state,
    habitatId,
    zoneId,
    targetBreederUid,
    itemId as ZoneBreedingSpecialItemId | null,
  );
}

/**
 * Equipa o desequipa `Huevo Suerte` (`×2 XP`) en un Pokémon situado en la Zona de Entrenamiento (Nivel).
 */
export function setTrainingLuckyEgg(
  state: SaveState,
  pokemonUid: string,
  equip: boolean,
): ActionResult<SaveState> {
  const pokemon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!pokemon) {
    return { ok: false, error: `Pokémon no encontrado: ${pokemonUid}.` };
  }
  if (pokemon.location !== 'training' || (pokemon.trainingMode ?? 'level') !== 'level') {
    return {
      ok: false,
      error: 'Huevo Suerte solo se puede equipar a un Pokémon en Entrenamiento de Nivel.',
    };
  }

  const currentlyEquipped = pokemon.equippedTrainingItemId === 'huevo_suerte';
  if (equip === currentlyEquipped) {
    return { ok: true, state };
  }

  if (equip) {
    const owned = getOwnedItemCount(state, 'huevo_suerte');
    if (owned <= 0) {
      return { ok: false, error: 'Debes comprar primero un Huevo Suerte en la Tienda.' };
    }
    const available = getAvailableItemCount(state, 'huevo_suerte');
    if (available <= 0) {
      return {
        ok: false,
        error: `Todos tus Huevo Suerte están en uso (${owned}/${owned}). Retira uno o compra otro en la Tienda.`,
      };
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      pokemon: state.pokemon.map((p) => {
        if (p.uid !== pokemonUid) return p;
        const copy = { ...p };
        if (equip) {
          copy.equippedTrainingItemId = 'huevo_suerte';
        } else {
          delete copy.equippedTrainingItemId;
        }
        return copy;
      }),
    },
  };
}

/**
 * Migración idempotente v0.97.0 (`breedingItemsV2Migrated`):
 * 1. Convierte cada unidad permanente de objeto evolutivo poseída en `×3` unidades consumibles
 *    en `ownedConsumableItems` y limpia las entradas legacy de `ownedZoneItems`/`unlockedItems`.
 * 2. Retira `equippedEvolutionItemId` de todas las Zonas de Cría.
 * 3. Traslada `equippedSpecialItemId` legacy de cada Zona de Cría al primer progenitor en
 *    `breederSpecialItems` (o devuelve `huevo_suerte` / zonas vacías automáticamente a Mochila).
 */
export function migrateBreedingItemsV2(state: SaveState): SaveState {
  if (state.breedingItemsV2Migrated) {
    return state;
  }

  const nextOwnedZoneItems: Partial<Record<BreedingZoneItemId, number>> = {
    ...(state.ownedZoneItems ?? {}),
  };
  const nextOwnedConsumables: Partial<Record<ConsumableShopItemId, number>> = {
    ...(state.ownedConsumableItems ?? {}),
  };
  const legacyUnlocked = Array.isArray(state.unlockedItems) ? state.unlockedItems : [];

  for (const evoId of EVOLUTION_SHOP_ITEM_IDS) {
    const rawZoneCount = nextOwnedZoneItems[evoId];
    const permanentCount =
      typeof rawZoneCount === 'number' && Number.isFinite(rawZoneCount) && rawZoneCount > 0
        ? Math.floor(rawZoneCount)
        : legacyUnlocked.includes(evoId)
          ? 1
          : 0;

    if (permanentCount > 0) {
      const existingConsumable = getOwnedConsumableCount(state, evoId);
      nextOwnedConsumables[evoId] =
        existingConsumable + permanentCount * EVOLUTION_ITEM_MIGRATION_MULTIPLIER;
    }
    delete nextOwnedZoneItems[evoId];
  }

  const nextUnlocked = legacyUnlocked.filter((id) => isSpecialBreedingItemId(id));

  const nextHabitats = { ...state.habitats };
  for (const habitatId of Object.keys(state.habitats) as HabitatId[]) {
    const hab = state.habitats[habitatId];
    if (!hab?.breedingZones || hab.breedingZones.length === 0) continue;

    const nextZones = hab.breedingZones.map((zone) => {
      let nextSlots = getZoneSlotSpecialItems(zone);
      if (nextSlots[0] === null && nextSlots[1] === null) {
        const legacySpecial = getZoneEquippedSpecialItemId(zone);
        if (isZoneBreedingSpecialItemId(legacySpecial) && zone.groupId !== null) {
          nextSlots = [legacySpecial, null];
        }
      }

      return {
        ...zone,
        slotSpecialItems: nextSlots,
        breederSpecialItems: {},
        equippedEvolutionItemId: null,
        equippedSpecialItemId: null,
        equippedItemId: null,
      };
    });

    nextHabitats[habitatId] = {
      ...hab,
      breedingZones: nextZones,
    };
  }

  return {
    ...state,
    habitats: nextHabitats,
    ownedZoneItems: nextOwnedZoneItems,
    ownedConsumableItems: nextOwnedConsumables,
    unlockedItems: nextUnlocked,
    breedingItemsV2Migrated: true,
  };
}
