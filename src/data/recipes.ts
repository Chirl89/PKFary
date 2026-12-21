import type { CraftableItemId, CropId, ItemId } from '../types';

export interface CropSpec {
  id: CropId;
  name: string;
  icon: string;
  description: string;
  plantCost: number;
  growthSeconds: number;
  yieldMin: number;
  yieldMax: number;
  accentColor: string;
}

export type RecipeCategory = 'pokeball' | 'food' | 'tonic';

export interface RecipeIngredient {
  itemId: CropId;
  qty: number;
}

export interface CraftingRecipe {
  id: CraftableItemId;
  name: string;
  icon: string;
  category: RecipeCategory;
  description: string;
  ingredients: RecipeIngredient[];
  moneyCost: number;
  outputQty: number;
  accentColor: string;
}

export const CROP_LIST: readonly CropSpec[] = [
  {
    id: 'oran_berry',
    name: 'Baya Aranja',
    icon: '🍊',
    description: 'Baya dulce y rápida, base de comida Safari y Cebo Balls.',
    plantCost: 200,
    growthSeconds: 60,
    yieldMin: 3,
    yieldMax: 4,
    accentColor: '#fb923c',
  },
  {
    id: 'red_apricorn',
    name: 'Bonguri Rojo',
    icon: '🍒',
    description: 'Fruto firme ideal para Ultra Safari Balls y Pokécubos.',
    plantCost: 250,
    growthSeconds: 60,
    yieldMin: 2,
    yieldMax: 3,
    accentColor: '#f43f5e',
  },
  {
    id: 'blue_apricorn',
    name: 'Bonguri Azul',
    icon: '🫐',
    description: 'Fruto aromático usado en Cebo Balls y recetas gourmet.',
    plantCost: 300,
    growthSeconds: 75,
    yieldMin: 2,
    yieldMax: 3,
    accentColor: '#38bdf8',
  },
  {
    id: 'black_apricorn',
    name: 'Bonguri Negro',
    icon: '🌰',
    description: 'Cáscara densa para Peso Balls y Ultra Safari Balls.',
    plantCost: 450,
    growthSeconds: 120,
    yieldMin: 2,
    yieldMax: 3,
    accentColor: '#94a3b8',
  },
  {
    id: 'vital_herb',
    name: 'Hierba Vital',
    icon: '🌿',
    description: 'Hierba energética para tónicos de incubación y caramelos.',
    plantCost: 500,
    growthSeconds: 150,
    yieldMin: 2,
    yieldMax: 3,
    accentColor: '#34d399',
  },
] as const;

export const CROP_MAP: Readonly<Record<CropId, CropSpec>> = Object.fromEntries(
  CROP_LIST.map((crop) => [crop.id, crop]),
) as Record<CropId, CropSpec>;

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'ultra_safari_ball',
    name: 'Ultra Safari Ball',
    icon: '🟡',
    category: 'pokeball',
    description: 'Captura ×1.45 y menor huida (×0.90) en expediciones.',
    ingredients: [
      { itemId: 'red_apricorn', qty: 2 },
      { itemId: 'black_apricorn', qty: 1 },
    ],
    moneyCost: 250,
    outputQty: 2,
    accentColor: '#facc15',
  },
  {
    id: 'calm_ball',
    name: 'Cebo Ball',
    icon: '🔵',
    category: 'pokeball',
    description: 'Calma al Pokémon salvaje: captura ×1.15 y huida ×0.65.',
    ingredients: [
      { itemId: 'blue_apricorn', qty: 2 },
      { itemId: 'oran_berry', qty: 1 },
    ],
    moneyCost: 200,
    outputQty: 2,
    accentColor: '#38bdf8',
  },
  {
    id: 'heavy_ball',
    name: 'Peso Ball',
    icon: '⚫',
    category: 'pokeball',
    description: 'Gran potencia de captura (×1.35) para raros y Legendarios.',
    ingredients: [
      { itemId: 'black_apricorn', qty: 2 },
      { itemId: 'blue_apricorn', qty: 1 },
    ],
    moneyCost: 300,
    outputQty: 2,
    accentColor: '#a8a29e',
  },
  {
    id: 'safari_pokeblock',
    name: 'Pokécubo Safari',
    icon: '🧁',
    category: 'food',
    description: '+35 % velocidad de visitas en el hábitat elegido durante 10 min.',
    ingredients: [
      { itemId: 'oran_berry', qty: 2 },
      { itemId: 'red_apricorn', qty: 1 },
    ],
    moneyCost: 0,
    outputQty: 1,
    accentColor: '#fb7185',
  },
  {
    id: 'gourmet_feast',
    name: 'Festín Gourmet',
    icon: '🍱',
    category: 'food',
    description: '+25 % velocidad de visitas global y +10 satisfacción objetivo (10 min).',
    ingredients: [
      { itemId: 'oran_berry', qty: 2 },
      { itemId: 'vital_herb', qty: 2 },
      { itemId: 'blue_apricorn', qty: 1 },
    ],
    moneyCost: 0,
    outputQty: 1,
    accentColor: '#f59e0b',
  },
  {
    id: 'incubator_tonic',
    name: 'Tónico Incubador',
    icon: '🧪',
    category: 'tonic',
    description: 'Reduce 120 s de eclosión a todos los huevos en incubación.',
    ingredients: [
      { itemId: 'vital_herb', qty: 2 },
      { itemId: 'red_apricorn', qty: 1 },
    ],
    moneyCost: 0,
    outputQty: 1,
    accentColor: '#c084fc',
  },
  {
    id: 'safari_candy',
    name: 'Caramelo Safari',
    icon: '🍬',
    category: 'tonic',
    description: 'Otorga +2 niveles instantáneos a los Pokémon de un hábitat.',
    ingredients: [
      { itemId: 'oran_berry', qty: 2 },
      { itemId: 'vital_herb', qty: 1 },
    ],
    moneyCost: 0,
    outputQty: 1,
    accentColor: '#2dd4bf',
  },
] as const;

export const RECIPE_MAP: Readonly<Record<CraftableItemId, CraftingRecipe>> =
  Object.fromEntries(CRAFTING_RECIPES.map((r) => [r.id, r])) as Record<
    CraftableItemId,
    CraftingRecipe
  >;

export const SPECIAL_POKEBALL_IDS = [
  'ultra_safari_ball',
  'calm_ball',
  'heavy_ball',
] as const;

export function getItemDisplayInfo(itemId: ItemId): {
  name: string;
  icon: string;
  accentColor: string;
} {
  if (itemId in CROP_MAP) {
    const crop = CROP_MAP[itemId as CropId];
    return {
      name: crop.name,
      icon: crop.icon,
      accentColor: crop.accentColor,
    };
  }
  const recipe = RECIPE_MAP[itemId as CraftableItemId];
  return {
    name: recipe.name,
    icon: recipe.icon,
    accentColor: recipe.accentColor,
  };
}
