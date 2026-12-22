import type {
  BreedingZoneItemId,
  EvolutionShopItemId,
  SpecialBreedingItemId,
} from '../types';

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
  // --- Objetos Evolutivos: Piedras Clásicas y Cordón Unión (coste solo en ₽) ---
  {
    id: 'piedra_fuego',
    name: 'Piedra Fuego',
    icon: '🔥',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución ígnea en Zona de Cría',
    description:
      'Piedra incandescente que permite evolucionar especies de tipo Fuego (p. ej. Growlithe → Arcanine, Vulpix → Ninetales, Pansear, Capsakid).',
  },
  {
    id: 'piedra_agua',
    name: 'Piedra Agua',
    icon: '💧',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución acuática en Zona de Cría',
    description:
      'Piedra azulada que permite evolucionar especies de tipo Agua (p. ej. Poliwhirl → Poliwrath, Shellder → Cloyster, Staryu → Starmie, Lombre).',
  },
  {
    id: 'piedra_hoja',
    name: 'Piedra Hoja',
    icon: '🍃',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución botánica en Zona de Cría',
    description:
      'Piedra con vetas de hoja que hace evolucionar especies de tipo Planta (p. ej. Gloom → Vileplume, Weepinbell, Exeggcute, Voltorb de Hisui).',
  },
  {
    id: 'piedra_trueno',
    name: 'Piedratrueno',
    icon: '⚡',
    category: 'evolution',
    priceMoney: 2500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución eléctrica en Zona de Cría',
    description:
      'Piedra cargada de estática que evoluciona especies eléctricas (p. ej. Pikachu → Raichu o Raichu de Alola en Psíquico, Magneton, Eelektrik).',
  },
  {
    id: 'piedra_lunar',
    name: 'Piedra Lunar',
    icon: '🌙',
    category: 'evolution',
    priceMoney: 3000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución lunar en Zona de Cría',
    description:
      'Roca espacial que hace evolucionar a Nidorina, Nidorino, Clefairy, Jigglypuff, Skitty y Munna en la Zona de Cría equipada.',
  },
  {
    id: 'piedra_solar',
    name: 'Piedra Solar',
    icon: '☀️',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución solar en Zona de Cría',
    description:
      'Piedra radiante que induce evoluciones solares (p. ej. Gloom → Bellossom, Sunkern, Cottonee, Petilil → Lilligant o Lilligant de Hisui en Lucha).',
  },
  {
    id: 'piedra_dia',
    name: 'Piedra Día',
    icon: '✨',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución luminosa en Zona de Cría',
    description:
      'Piedra resplandeciente que permite evolucionar a Togetic, Roselia, Minccino y Floette en la Zona de Cría equipada.',
  },
  {
    id: 'piedra_noche',
    name: 'Piedra Noche',
    icon: '🌑',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución nocturna en Zona de Cría',
    description:
      'Piedra sombría que permite evolucionar a Murkrow, Misdreavus, Lampent, Doublade y Bisharp en la Zona de Cría equipada.',
  },
  {
    id: 'piedra_hielo',
    name: 'Piedra Hielo',
    icon: '❄️',
    category: 'evolution',
    priceMoney: 3500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución glacial en Zona de Cría',
    description:
      'Cristal helado que hace evolucionar a Sandshrew de Alola, Vulpix de Alola y Cetoddle en la Zona de Cría equipada.',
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
      'Gema luminosa que provoca evoluciones exclusivas según el género en la Zona de Cría equipada (Kirlia ♂ → Gallade, Snorunt ♀ → Froslass).',
  },
  {
    id: 'cordon_union',
    name: 'Cordón Unión',
    icon: '🔗',
    category: 'evolution',
    priceMoney: 4000,
    priceSpecialPoints: 0,
    shortEffect: 'Evoluciones de intercambio en Zona de Cría',
    description:
      'Cable misterioso que sustituye el intercambio para evolucionar a Kadabra, Machoke, Graveler, Haunter, Boldore, Gurdurr, Phantump y Pumpkaboo.',
  },

  // --- Objetos Evolutivos de Ramas Específicas (coste solo en ₽) ---
  {
    id: 'roca_del_rey',
    name: 'Roca del Rey',
    icon: '👑',
    category: 'evolution',
    priceMoney: 4500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución real en Zona de Cría',
    description:
      'Corona mística que desbloquea ramas evolutivas reales en la Zona de Cría equipada (Slowpoke → Slowking, Poliwhirl → Politoed).',
  },
  {
    id: 'revestimiento_metalico',
    name: 'Revest. Metálico',
    icon: '⚙️',
    category: 'evolution',
    priceMoney: 5500,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución metálica en Zona de Cría',
    description:
      'Película metálica especial que permite evolucionar a Onix → Steelix y a Scyther → Scizor en la Zona de Cría equipada.',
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
    id: 'manzana_acida',
    name: 'Manzana Ácida',
    icon: '🍏',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución ácida de Applin',
    description:
      'Manzana crujiente y ácida que guía la evolución de Applin hacia Flapple en la Zona de Cría equipada.',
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
    id: 'armadura_auspiciosa',
    name: 'Armadura Auspiciosa',
    icon: '⚔️',
    category: 'evolution',
    priceMoney: 8000,
    priceSpecialPoints: 0,
    shortEffect: 'Evolución áurea de Charcadet',
    description:
      'Armadura imbuida de buenos augurios que guía la evolución de Charcadet hacia Armarouge en la Zona de Cría equipada.',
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
