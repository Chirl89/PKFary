import type {
  BreedingZoneItemId,
  ConsumableShopItemId,
  EvolutionShopItemId,
  ShopItemId,
  SpecialBreedingItemId,
  ZoneBreedingSpecialItemId,
} from '../types';

export type ShopItemCategory = 'evolution' | 'special';

export interface BreedingShopItem {
  id: SpecialBreedingItemId;
  name: string;
  icon: string;
  category: 'special';
  consumable?: false;
  priceMoney: number;
  priceSpecialPoints: number;
  shortEffect: string;
  description: string;
}

export interface ConsumableShopItem {
  id: ConsumableShopItemId;
  name: string;
  icon: string;
  category: ShopItemCategory;
  consumable: true;
  priceMoney: number;
  priceSpecialPoints: number;
  shortEffect: string;
  description: string;
}

export type ShopCatalogItem = BreedingShopItem | ConsumableShopItem;

/**
 * Catálogo de objetos permanentes (no consumibles) comprables en la Tienda:
 * - Objetos de Cría (equipables en progenitores de Zona de Cría): Piedra Eterna, Campana Alivio, Amuleto Oval, Lazo Destino.
 * - Objeto de Entrenamiento: Huevo Suerte (equipable en plazas de Nivel de la Zona de Entrenamiento).
 */
export const BREEDING_SHOP_ITEMS: readonly BreedingShopItem[] = [
  {
    id: 'piedra_eterna',
    name: 'Piedra Eterna',
    icon: '⚪',
    category: 'special',
    priceMoney: 10000,
    priceSpecialPoints: 15,
    shortEffect: '100 % naturaleza del progenitor equipado',
    description:
      'Se equipa en un progenitor de la Zona de Cría: cada huevo hereda al 100 % la naturaleza de ese progenitor (si ambos llevan Piedra Eterna, 50 % / 50 %).',
  },
  {
    id: 'huevo_suerte',
    name: 'Huevo Suerte',
    icon: '🥚',
    category: 'special',
    priceMoney: 15000,
    priceSpecialPoints: 25,
    shortEffect: '×2 XP en Zona de Entrenamiento (Nivel)',
    description:
      'Equipable en un Pokémon en la Zona de Entrenamiento (Nivel): duplica su ganancia de experiencia (2× XP) mientras entrena. Vuelve a la Mochila al retirarlo.',
  },
  {
    id: 'campana_alivio',
    name: 'Campana Alivio',
    icon: '🔔',
    category: 'special',
    priceMoney: 20000,
    priceSpecialPoints: 35,
    shortEffect: '×1,5 velocidad de Afinidad y Cría',
    description:
      'Equipada en un progenitor de la Zona de Cría, acelera en un 50 % la Fase de Afinidad, la producción de huevos y el crecimiento de bebés en esa zona.',
  },
  {
    id: 'amuleto_oval',
    name: 'Amuleto Oval',
    icon: '🔮',
    category: 'special',
    priceMoney: 25000,
    priceSpecialPoints: 40,
    shortEffect: '-25 % tiempo de incubación',
    description:
      'Equipado en un progenitor de la Zona de Cría, reduce en un 25 % el tiempo necesario para eclosionar todos los huevos generados por esa zona.',
  },
  {
    id: 'lazo_destino',
    name: 'Lazo Destino',
    icon: '🎀',
    category: 'special',
    priceMoney: 30000,
    priceSpecialPoints: 50,
    shortEffect: '5 IVs heredados de los padres + 1 aleatorio',
    description:
      'Equipado en un progenitor de la Zona de Cría, mejora la herencia genética: hereda 5 IVs al azar entre ambos progenitores (en lugar de 3), dejando solo 1 aleatorio (0–31).',
  },
] as const;

/**
 * Objetos consumibles comprables en la Tienda (1 unidad = 1 uso desde la Mochila):
 * - 19 objetos evolutivos (piedras, Cordón Unión, Roca del Rey, Revestimiento, Mineral, Manzanas y Armaduras).
 * - Menta de Naturaleza.
 */
export const EVOLUTION_CONSUMABLE_ITEMS: readonly ConsumableShopItem[] = [
  {
    id: 'piedra_fuego',
    name: 'Piedra Fuego',
    icon: '🔥',
    category: 'evolution',
    consumable: true,
    priceMoney: 1000,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono ígneo (consumible)',
    description:
      'Piedra peculiar de color naranja intenso que irradia calor y despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_agua',
    name: 'Piedra Agua',
    icon: '💧',
    category: 'evolution',
    consumable: true,
    priceMoney: 1000,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono azulado (consumible)',
    description:
      'Piedra peculiar de color azul cristalino que brilla como el agua y despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_hoja',
    name: 'Piedra Hoja',
    icon: '🍃',
    category: 'evolution',
    consumable: true,
    priceMoney: 1000,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva con vetas verdes (consumible)',
    description:
      'Piedra peculiar grabada con un delicado patrón de hoja que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_trueno',
    name: 'Piedratrueno',
    icon: '⚡',
    category: 'evolution',
    consumable: true,
    priceMoney: 1000,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva cargada de estática (consumible)',
    description:
      'Piedra peculiar con un destello en forma de rayo que chispea al tacto y despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_lunar',
    name: 'Piedra Lunar',
    icon: '🌙',
    category: 'evolution',
    consumable: true,
    priceMoney: 1000,
    priceSpecialPoints: 0,
    shortEffect: 'Roca espacial de brillo plateado (consumible)',
    description:
      'Roca enigmática tan oscura como el cielo nocturno que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_solar',
    name: 'Piedra Solar',
    icon: '☀️',
    category: 'evolution',
    consumable: true,
    priceMoney: 1200,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de luz cálida (consumible)',
    description:
      'Piedra peculiar tan roja y brillante como el sol del atardecer que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_dia',
    name: 'Piedra Día',
    icon: '✨',
    category: 'evolution',
    consumable: true,
    priceMoney: 1200,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de brillo intenso (consumible)',
    description:
      'Piedra peculiar que resplandece con una luz clara y pura, capaz de despertar la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_noche',
    name: 'Piedra Noche',
    icon: '🌑',
    category: 'evolution',
    consumable: true,
    priceMoney: 1200,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono sombrío (consumible)',
    description:
      'Piedra peculiar envuelta en penumbra y reflejos violáceos que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_hielo',
    name: 'Piedra Hielo',
    icon: '❄️',
    category: 'evolution',
    consumable: true,
    priceMoney: 1200,
    priceSpecialPoints: 0,
    shortEffect: 'Cristal evolutivo de frío perenne (consumible)',
    description:
      'Piedra peculiar con un patrón de copo de nieve en su interior que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'piedra_alba',
    name: 'Piedra Alba',
    icon: '💎',
    category: 'evolution',
    consumable: true,
    priceMoney: 2000,
    priceSpecialPoints: 0,
    shortEffect: 'Gema evolutiva de destello celeste (consumible)',
    description:
      'Piedra peculiar que centellea como un ojo cristalino y despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'cordon_union',
    name: 'Cordón Unión',
    icon: '🔗',
    category: 'evolution',
    consumable: true,
    priceMoney: 1500,
    priceSpecialPoints: 0,
    shortEffect: 'Cable misterioso de energía vinculante (consumible)',
    description:
      'Cordón antiguo que transmite una extraña sensación de conexión y despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'roca_del_rey',
    name: 'Roca del Rey',
    icon: '👑',
    category: 'evolution',
    consumable: true,
    priceMoney: 1500,
    priceSpecialPoints: 0,
    shortEffect: 'Corona pétrea de aire regio (consumible)',
    description:
      'Piedra con forma de corona dorada muy apreciada en antiguos reinos, capaz de despertar la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'revestimiento_metalico',
    name: 'Revest. Metálico',
    icon: '⚙️',
    category: 'evolution',
    consumable: true,
    priceMoney: 2000,
    priceSpecialPoints: 0,
    shortEffect: 'Película metálica especial (consumible)',
    description:
      'Recubrimiento metálico de gran resistencia que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'mineral_negro',
    name: 'Mineral Negro',
    icon: '🪨',
    category: 'evolution',
    consumable: true,
    priceMoney: 2000,
    priceSpecialPoints: 0,
    shortEffect: 'Fragmento de obsidiana ancestral (consumible)',
    description:
      'Roca oscura y afilada de brillo vítreo que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'manzana_acida',
    name: 'Manzana Ácida',
    icon: '🍏',
    category: 'evolution',
    consumable: true,
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar de sabor ácido (consumible)',
    description:
      'Manzana crujiente de intenso sabor ácido que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'manzana_dulce',
    name: 'Manzana Dulce',
    icon: '🍎',
    category: 'evolution',
    consumable: true,
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar de sabor dulce (consumible)',
    description:
      'Manzana aromática de delicioso sabor dulce que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'manzana_melosa',
    name: 'Manzana Melosa',
    icon: '🍯',
    category: 'evolution',
    consumable: true,
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar bañado en néctar (consumible)',
    description:
      'Manzana recubierta de un almíbar brillante y aromático que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'armadura_auspiciosa',
    name: 'Armadura Auspiciosa',
    icon: '⚔️',
    category: 'evolution',
    consumable: true,
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Armadura antigua de buenos augurios (consumible)',
    description:
      'Armadura ceremonial imbuida de nobles sentimientos que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
  {
    id: 'armadura_maldita',
    name: 'Armadura Maldita',
    icon: '🛡️',
    category: 'evolution',
    consumable: true,
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Armadura antigua de aura sombría (consumible)',
    description:
      'Armadura ceremonial imbuida de un oscuro rencor que despierta la evolución de ciertas especies. Se consume al usarla.',
  },
] as const;

export const CONSUMABLE_SHOP_ITEMS: readonly ConsumableShopItem[] = [
  ...EVOLUTION_CONSUMABLE_ITEMS,
  {
    id: 'menta_naturaleza',
    name: 'Menta de Naturaleza',
    icon: '🌿',
    category: 'special',
    consumable: true,
    priceMoney: 15000,
    priceSpecialPoints: 2,
    shortEffect: 'Cambia la naturaleza en combate (consumible)',
    description:
      'Modifica los bonificadores de estadísticas (+10 % / -10 %) de un Pokémon en combate. No cambia la naturaleza original que hereda al criar. Se consume al aplicarla.',
  },
] as const;

export const ALL_SHOP_ITEMS: readonly ShopCatalogItem[] = [
  ...EVOLUTION_CONSUMABLE_ITEMS,
  ...BREEDING_SHOP_ITEMS,
  CONSUMABLE_SHOP_ITEMS[CONSUMABLE_SHOP_ITEMS.length - 1],
] as const;

export const EVOLUTION_SHOP_ITEM_IDS: readonly EvolutionShopItemId[] =
  EVOLUTION_CONSUMABLE_ITEMS.map((item) => item.id as EvolutionShopItemId);

export const ZONE_BREEDING_SPECIAL_ITEMS: readonly BreedingShopItem[] =
  BREEDING_SHOP_ITEMS.filter((item) => item.id !== 'huevo_suerte');

export const BREEDING_ITEM_MAP: Readonly<Record<SpecialBreedingItemId, BreedingShopItem>> =
  Object.fromEntries(
    BREEDING_SHOP_ITEMS.map((item) => [item.id, item]),
  ) as Record<SpecialBreedingItemId, BreedingShopItem>;

export const ALL_SHOP_ITEM_MAP: Readonly<Record<ShopItemId, ShopCatalogItem>> =
  Object.fromEntries(
    ALL_SHOP_ITEMS.map((item) => [item.id, item]),
  ) as Record<ShopItemId, ShopCatalogItem>;

export function getBreedingItemById(
  itemId: string | null | undefined,
): BreedingShopItem | undefined {
  if (!itemId) return undefined;
  return BREEDING_ITEM_MAP[itemId as SpecialBreedingItemId];
}

export function getShopItemById(
  itemId: string | null | undefined,
): ShopCatalogItem | undefined {
  if (!itemId) return undefined;
  return ALL_SHOP_ITEM_MAP[itemId as ShopItemId];
}

export function isConsumableShopItemId(
  itemId: string | null | undefined,
): itemId is ConsumableShopItemId {
  return Boolean(getShopItemById(itemId)?.consumable);
}

export function isEvolutionShopItemId(
  itemId: string | null | undefined,
): itemId is EvolutionShopItemId {
  return getShopItemById(itemId)?.category === 'evolution';
}

export function isSpecialBreedingItemId(
  itemId: string | null | undefined,
): itemId is SpecialBreedingItemId {
  return getBreedingItemById(itemId)?.category === 'special';
}

export function isZoneBreedingSpecialItemId(
  itemId: string | null | undefined,
): itemId is ZoneBreedingSpecialItemId {
  return isSpecialBreedingItemId(itemId) && itemId !== 'huevo_suerte';
}

export type LegacyBreedingZoneItemId = BreedingZoneItemId;
