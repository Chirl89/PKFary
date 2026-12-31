import type {
  BreedingZoneItemId,
  ConsumableShopItemId,
  EvolutionShopItemId,
  ShopItemId,
  SpecialBreedingItemId,
} from '../types';

export type ShopItemCategory = 'evolution' | 'special';

export interface BreedingShopItem {
  id: BreedingZoneItemId;
  name: string;
  icon: string;
  category: ShopItemCategory;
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
 * Catálogo de objetos permanentes (no consumibles) comprables en la Tienda
 * y equipables simultáneamente en cualquier Zona de Cría (1 slot por zona).
 *
 * - `evolution`: desbloqueo único en `₽` para evoluciones ramificadas por objeto
 *   (motor `ITEM_EVOLUTION_RULES` activo; las especies secundarias se reactivan en Paso 48).
 * - `special`: desbloqueo único en `₽ + PE` con efecto inmediato sobre pareja y cola de la zona.
 */
export const BREEDING_SHOP_ITEMS: readonly BreedingShopItem[] = [
  // --- Objetos Evolutivos: Piedras Clásicas y Cordón Unión (coste solo en ₽) ---
  {
    id: 'piedra_fuego',
    name: 'Piedra Fuego',
    icon: '🔥',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono ígneo',
    description:
      'Piedra peculiar de color naranja intenso que irradia calor y puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_agua',
    name: 'Piedra Agua',
    icon: '💧',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono azulado',
    description:
      'Piedra peculiar de color azul cristalino que brilla como el agua y puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_hoja',
    name: 'Piedra Hoja',
    icon: '🍃',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva con vetas verdes',
    description:
      'Piedra peculiar grabada con un delicado patrón de hoja que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_trueno',
    name: 'Piedratrueno',
    icon: '⚡',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva cargada de estática',
    description:
      'Piedra peculiar con un destello en forma de rayo que chispea al tacto y puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_lunar',
    name: 'Piedra Lunar',
    icon: '🌙',
    category: 'evolution',
    priceMoney: 3000,
    priceSpecialPoints: 0,
    shortEffect: 'Roca espacial de brillo plateado',
    description:
      'Roca enigmática tan oscura como el cielo nocturno que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_solar',
    name: 'Piedra Solar',
    icon: '☀️',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de luz cálida',
    description:
      'Piedra peculiar tan roja y brillante como el sol del atardecer que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_dia',
    name: 'Piedra Día',
    icon: '✨',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de brillo intenso',
    description:
      'Piedra peculiar que resplandece con una luz clara y pura, capaz de despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_noche',
    name: 'Piedra Noche',
    icon: '🌑',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Piedra evolutiva de tono sombrío',
    description:
      'Piedra peculiar envuelta en penumbra y reflejos violáceos que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_hielo',
    name: 'Piedra Hielo',
    icon: '❄️',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Cristal evolutivo de frío perenne',
    description:
      'Piedra peculiar con un patrón de copo de nieve en su interior que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'piedra_alba',
    name: 'Piedra Alba',
    icon: '💎',
    category: 'evolution',
    priceMoney: 6000,
    priceSpecialPoints: 0,
    shortEffect: 'Gema evolutiva de destello celeste',
    description:
      'Piedra peculiar que centellea como un ojo cristalino y puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'cordon_union',
    name: 'Cordón Unión',
    icon: '🔗',
    category: 'evolution',
    priceMoney: 4000,
    priceSpecialPoints: 0,
    shortEffect: 'Cable misterioso de energía vinculante',
    description:
      'Cordón antiguo que transmite una extraña sensación de conexión y puede despertar la evolución de ciertas especies.',
  },

  // --- Objetos Evolutivos de Ramas Específicas (coste solo en ₽) ---
  {
    id: 'roca_del_rey',
    name: 'Roca del Rey',
    icon: '👑',
    category: 'evolution',
    priceMoney: 4500,
    priceSpecialPoints: 0,
    shortEffect: 'Corona pétrea de aire regio',
    description:
      'Piedra con forma de corona dorada muy apreciada en antiguos reinos, capaz de despertar la evolución de ciertas especies.',
  },
  {
    id: 'revestimiento_metalico',
    name: 'Revest. Metálico',
    icon: '⚙️',
    category: 'evolution',
    priceMoney: 5500,
    priceSpecialPoints: 0,
    shortEffect: 'Película metálica especial',
    description:
      'Recubrimiento metálico de gran resistencia que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'mineral_negro',
    name: 'Mineral Negro',
    icon: '🪨',
    category: 'evolution',
    priceMoney: 6000,
    priceSpecialPoints: 0,
    shortEffect: 'Fragmento de obsidiana ancestral',
    description:
      'Roca oscura y afilada de brillo vítreo que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'manzana_acida',
    name: 'Manzana Ácida',
    icon: '🍏',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar de sabor ácido',
    description:
      'Manzana crujiente de intenso sabor ácido que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'manzana_dulce',
    name: 'Manzana Dulce',
    icon: '🍎',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar de sabor dulce',
    description:
      'Manzana aromática de delicioso sabor dulce que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'manzana_melosa',
    name: 'Manzana Melosa',
    icon: '🍯',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Fruto peculiar bañado en néctar',
    description:
      'Manzana recubierta de un almíbar brillante y aromático que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'armadura_auspiciosa',
    name: 'Armadura Auspiciosa',
    icon: '⚔️',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Armadura antigua de buenos augurios',
    description:
      'Armadura ceremonial imbuida de nobles sentimientos que puede despertar la evolución de ciertas especies.',
  },
  {
    id: 'armadura_maldita',
    name: 'Armadura Maldita',
    icon: '🛡️',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Armadura antigua de aura sombría',
    description:
      'Armadura ceremonial imbuida de un oscuro rencor que puede despertar la evolución de ciertas especies.',
  },

  // --- Objetos Especiales de Cría y Entrenamiento (coste en ₽ + PE) ---
  {
    id: 'piedra_eterna',
    name: 'Piedra Eterna',
    icon: '⚪',
    category: 'special',
    priceMoney: 10000,
    priceSpecialPoints: 15,
    shortEffect: 'Naturaleza 50/50 de los padres (0 % azar)',
    description:
      'Elimina el 60 % de naturaleza aleatoria al criar en esta zona: cada huevo hereda siempre la naturaleza del progenitor A (50 %) o del B (50 %).',
  },
  {
    id: 'huevo_suerte',
    name: 'Huevo Suerte',
    icon: '🥚',
    category: 'special',
    priceMoney: 15000,
    priceSpecialPoints: 25,
    shortEffect: '×2 XP en pareja y cola de la zona',
    description:
      'Duplica la ganancia de experiencia (2× XP) de todos los Pokémon alojados en esta Zona de Cría (tanto reproductores como cola de evaluación).',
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
      'Acelera en un 50 % tanto la Fase de Afinidad como los ciclos de producción de huevos de la pareja en esta Zona de Cría.',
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
      'Reduce en un 25 % el tiempo necesario para eclosionar todos los huevos generados por esta Zona de Cría.',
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
      'Mejora la herencia genética en esta zona: hereda 5 IVs al azar entre ambos progenitores (en lugar de 3), dejando solo 1 estadística aleatoria (0–31).',
  },
] as const;

export const CONSUMABLE_SHOP_ITEMS: readonly ConsumableShopItem[] = [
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
  ...BREEDING_SHOP_ITEMS,
  ...CONSUMABLE_SHOP_ITEMS,
] as const;

export const BREEDING_ITEM_MAP: Readonly<Record<BreedingZoneItemId, BreedingShopItem>> =
  Object.fromEntries(
    BREEDING_SHOP_ITEMS.map((item) => [item.id, item]),
  ) as Record<BreedingZoneItemId, BreedingShopItem>;

export const ALL_SHOP_ITEM_MAP: Readonly<Record<ShopItemId, ShopCatalogItem>> =
  Object.fromEntries(
    ALL_SHOP_ITEMS.map((item) => [item.id, item]),
  ) as Record<ShopItemId, ShopCatalogItem>;

export function getBreedingItemById(
  itemId: string | null | undefined,
): BreedingShopItem | undefined {
  if (!itemId) return undefined;
  return BREEDING_ITEM_MAP[itemId as BreedingZoneItemId];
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
  return getBreedingItemById(itemId)?.category === 'evolution';
}

export function isSpecialBreedingItemId(
  itemId: string | null | undefined,
): itemId is SpecialBreedingItemId {
  return getBreedingItemById(itemId)?.category === 'special';
}
