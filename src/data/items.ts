import type { BreedingZoneItemId } from '../types';

export type ShopItemCategory = 'evolution' | 'special';

export interface BreedingShopItem {
  id: BreedingZoneItemId;
  name: string;
  icon: string;
  category: ShopItemCategory;
  priceMoney: number;
  priceSpecialPoints: number;
  shortEffect: string;
  description: string;
}

/**
 * Catálogo de objetos permanentes (no consumibles) comprables en la Tienda
 * y equipables simultáneamente en cualquier Zona de Cría (1 slot por zona).
 *
 * - `evolution`: desbloqueo único en `₽` para evoluciones ramificadas por objeto
 *   (motor `ITEM_EVOLUTION_RULES` activo; las especies secundarias se reactivan en Paso 48).
 * - `special`: desbloqueo único en `₽ + PE` con efecto inmediato sobre pareja y cola de la zona.
 */
export const BREEDING_SHOP_ITEMS: readonly BreedingShopItem[] = [
  // --- Objetos Evolutivos (coste solo en ₽) ---
  {
    id: 'piedra_solar',
    name: 'Piedra Solar',
    icon: '☀️',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución solar en Zona de Cría',
    description:
      'Piedra radiante que induce evoluciones solares dentro de la Zona de Cría equipada (p. ej. Gloom → Bellossom).',
  },
  {
    id: 'roca_del_rey',
    name: 'Roca del Rey',
    icon: '👑',
    category: 'evolution',
    priceMoney: 4500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución real en Zona de Cría',
    description:
      'Corona mística que desbloquea ramas evolutivas reales en la Zona de Cría equipada (p. ej. Slowpoke → Slowking, Poliwhirl → Politoed).',
  },
  {
    id: 'piedra_alba',
    name: 'Piedra Alba',
    icon: '💎',
    category: 'evolution',
    priceMoney: 6000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución del alba según género',
    description:
      'Gema luminosa que provoca evoluciones especiales según el género en la Zona de Cría equipada (p. ej. Kirlia ♂ → Gallade, Snorunt ♀ → Froslass).',
  },
  {
    id: 'mineral_negro',
    name: 'Mineral Negro',
    icon: '🪨',
    category: 'evolution',
    priceMoney: 6000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución ancestral de Hisui',
    description:
      'Fragmento de obsidiana ancestral que desvía la evolución de Scyther hacia Kleavor en la Zona de Cría equipada.',
  },
  {
    id: 'manzana_dulce',
    name: 'Manzana Dulce',
    icon: '🍎',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución dulce de Applin',
    description:
      'Manzana aromática que guía la evolución de Applin hacia Appletun en la Zona de Cría equipada.',
  },
  {
    id: 'manzana_melosa',
    name: 'Manzana Melosa',
    icon: '🍯',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución melosa de Applin',
    description:
      'Manzana bañada en néctar que guía la evolución de Applin hacia Dipplin (y posteriormente Hydrapple) en la Zona de Cría equipada.',
  },
  {
    id: 'armadura_maldita',
    name: 'Armadura Maldita',
    icon: '🛡️',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución espectral de Charcadet',
    description:
      'Armadura imbuida de resentimiento que guía la evolución de Charcadet hacia Ceruledge en la Zona de Cría equipada.',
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
      'Elimina el 20 % de naturaleza aleatoria al criar en esta zona: cada huevo hereda siempre la naturaleza del progenitor A (50 %) o del B (50 %).',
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
    shortEffect: '5 IVs heredados + 1 variable (±5)',
    description:
      'Mejora la herencia genética en esta zona: hereda 5 IVs exactos de los padres (2 de A, 2 de B y 1 al azar entre ambos) dejando solo 1 stat variable (±5).',
  },
] as const;

export const BREEDING_ITEM_MAP: Readonly<Record<BreedingZoneItemId, BreedingShopItem>> =
  Object.fromEntries(
    BREEDING_SHOP_ITEMS.map((item) => [item.id, item]),
  ) as Record<BreedingZoneItemId, BreedingShopItem>;

export function getBreedingItemById(
  itemId: string | null | undefined,
): BreedingShopItem | undefined {
  if (!itemId) return undefined;
  return BREEDING_ITEM_MAP[itemId as BreedingZoneItemId];
}
