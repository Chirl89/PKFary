import { BREEDING_SHOP_ITEMS, getBreedingItemById } from '../data/items';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import type { BreedingZoneItemId, HabitatId, SaveState } from '../types';
import {
  getHabitatBreedingZones,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
} from './breedingZoneEngine';
import type { ActionResult } from './constants';
import { getOrderedHabitatIds } from './habitatEngine';

export type BreedingZoneItemSlot = 'evolution' | 'special';

export interface EquippedItemLocation {
  habitatId: HabitatId;
  zoneId: string;
  /** Índice 1-based de la Zona de Cría dentro del hábitat (Zona #1, #2...) */
  zoneIndex: number;
  slot: BreedingZoneItemSlot;
  groupId: number | null;
}

/**
 * Devuelve cuántas unidades permanentes de `itemId` posee el jugador en total.
 * Mantiene retrocompatibilidad con `unlockedItems` (si existiera sin `ownedZoneItems`, cuenta como 1).
 */
export function getOwnedItemCount(state: SaveState, itemId: BreedingZoneItemId): number {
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
 * Cuenta cuántas Zonas de Cría de todos los hábitats tienen equipado actualmente `itemId`.
 * Se deriva siempre del estado real de los hábitats para evitar cualquier desincronización.
 */
export function getEquippedItemCount(state: SaveState, itemId: BreedingZoneItemId): number {
  let count = 0;
  for (const hId of Object.keys(state.habitats) as HabitatId[]) {
    const habitat = state.habitats[hId];
    if (!habitat) continue;
    for (const zone of getHabitatBreedingZones(habitat)) {
      if (getZoneEquippedEvolutionItemId(zone) === itemId) {
        count += 1;
      }
      if (getZoneEquippedSpecialItemId(zone) === itemId) {
        count += 1;
      }
    }
  }
  return count;
}

/**
 * Devuelve las ubicaciones exactas (hábitat + Zona de Cría + slot) donde está equipado `itemId`,
 * siguiendo el orden de hábitats del jugador.
 */
export function getItemEquippedLocations(
  state: SaveState,
  itemId: BreedingZoneItemId,
): EquippedItemLocation[] {
  const locations: EquippedItemLocation[] = [];
  for (const habitatId of getOrderedHabitatIds(state)) {
    const habitat = state.habitats[habitatId];
    if (!habitat) continue;
    const zones = getHabitatBreedingZones(habitat);
    for (let idx = 0; idx < zones.length; idx += 1) {
      const zone = zones[idx];
      if (getZoneEquippedEvolutionItemId(zone) === itemId) {
        locations.push({
          habitatId,
          zoneId: zone.id,
          zoneIndex: idx + 1,
          slot: 'evolution',
          groupId: zone.groupId,
        });
      }
      if (getZoneEquippedSpecialItemId(zone) === itemId) {
        locations.push({
          habitatId,
          zoneId: zone.id,
          zoneIndex: idx + 1,
          slot: 'special',
          groupId: zone.groupId,
        });
      }
    }
  }
  return locations;
}

/**
 * Devuelve cuántas unidades de `itemId` están libres para equiparse en una Zona de Cría.
 */
export function getAvailableItemCount(state: SaveState, itemId: BreedingZoneItemId): number {
  return Math.max(0, getOwnedItemCount(state, itemId) - getEquippedItemCount(state, itemId));
}

/**
 * Devuelve el total de unidades permanentes compradas en la Tienda.
 */
export function getTotalOwnedZoneItemsCount(state: SaveState): number {
  let total = 0;
  for (const item of BREEDING_SHOP_ITEMS) {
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

/**
 * Compra una unidad permanente (no consumible) de un objeto en la Tienda a precio fijo.
 * Cada unidad permite equipar el objeto en 1 Zona de Cría a la vez; si se desean 6 zonas
 * simultáneas con ese objeto, se compran 6 unidades.
 */
export function buyShopItem(
  state: SaveState,
  itemId: BreedingZoneItemId,
): ActionResult<SaveState> {
  const item = getBreedingItemById(itemId);
  if (!item) {
    return { ok: false, error: `Objeto desconocido: ${itemId}.` };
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
 * Equipa o desequipa (`null`) un objeto permanente en una Zona de Cría concreta.
 * Cada unidad comprada solo puede estar equipada en 1 Zona de Cría simultáneamente;
 * al retirarla o cambiar de objeto vuelve automáticamente al stock disponible.
 */
export function setBreedingZoneEquippedItem(
  state: SaveState,
  habitatId: HabitatId,
  zoneId: string,
  itemId: BreedingZoneItemId | null,
  slot?: BreedingZoneItemSlot,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  if (!habitat || !config) {
    return { ok: false, error: `Hábitat desconocido: ${habitatId}.` };
  }
  if (!habitat.unlocked) {
    return { ok: false, error: `Desbloquea primero ${getHabitatDisplayName(habitatId, habitat.level)}.` };
  }

  const zones = getHabitatBreedingZones(habitat);
  const targetZone = zones.find((z) => z.id === zoneId);
  if (!targetZone) {
    return { ok: false, error: `Zona de Cría no encontrada: ${zoneId}.` };
  }

  const currentEvo = getZoneEquippedEvolutionItemId(targetZone);
  const currentSpecial = getZoneEquippedSpecialItemId(targetZone);

  if (itemId === null) {
    const nextEvo = slot === 'special' ? currentEvo : null;
    const nextSpecial = slot === 'evolution' ? currentSpecial : null;
    if (nextEvo === currentEvo && nextSpecial === currentSpecial && targetZone.equippedItemId == null) {
      return { ok: true, state };
    }
    const nextZones = zones.map((z) =>
      z.id === zoneId
        ? {
            ...z,
            equippedEvolutionItemId: nextEvo,
            equippedSpecialItemId: nextSpecial,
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

  const item = getBreedingItemById(itemId);
  if (!item) {
    return { ok: false, error: `Objeto desconocido: ${itemId}.` };
  }
  const targetSlot: BreedingZoneItemSlot = slot ?? item.category;
  if (targetSlot !== item.category) {
    return {
      ok: false,
      error: `${item.name} no corresponde al slot ${targetSlot === 'evolution' ? 'Evolutivo' : 'Especial'}.`,
    };
  }

  const currentInSlot = targetSlot === 'evolution' ? currentEvo : currentSpecial;
  if (currentInSlot === itemId) {
    return { ok: true, state };
  }

  const owned = getOwnedItemCount(state, itemId);
  if (owned <= 0) {
    return {
      ok: false,
      error: `Debes comprar primero ${item.name} en la Tienda.`,
    };
  }
  const available = getAvailableItemCount(state, itemId);
  if (available <= 0) {
    return {
      ok: false,
      error: `Todas tus unidades de ${item.name} están en uso (${owned}/${owned}). Compra otra en la Tienda o retírala de otra Zona de Cría.`,
    };
  }

  const nextEvo = targetSlot === 'evolution' ? (itemId as typeof currentEvo) : currentEvo;
  const nextSpecial = targetSlot === 'special' ? (itemId as typeof currentSpecial) : currentSpecial;

  const nextZones = zones.map((z) =>
    z.id === zoneId
      ? {
          ...z,
          equippedEvolutionItemId: nextEvo,
          equippedSpecialItemId: nextSpecial,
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
