import {
  CROP_MAP,
  RECIPE_MAP,
  SPECIAL_POKEBALL_IDS,
} from '../data/recipes';
import type {
  ActiveBuff,
  CraftableItemId,
  CropId,
  GardenPlot,
  HabitatId,
  ItemId,
  SaveState,
} from '../types';
import { MAX_LEVEL, type ActionResult } from './constants';
import { processLevelingAndEvolutionTick } from './evolutionEngine';
import {
  processIncubationTick,
  type HatchedEggRecord,
} from './incubationEngine';
import { defaultRng, randomInt, type Rng } from './rng';

export const INITIAL_UNLOCKED_GARDEN_PLOTS = 4;
export const MAX_GARDEN_PLOTS = 8;

export const GARDEN_PLOT_UNLOCK_COSTS: readonly number[] = [
  0,
  0,
  0,
  0,
  2500,
  5000,
  9000,
  15000,
];

export const FOOD_BUFF_DURATION_SECONDS = 600; // 10 min
export const MAX_BUFF_DURATION_SECONDS = 3600; // 60 min (tope al extender)
export const HABITAT_POKEBLOCK_MULTIPLIER = 1.35; // +35% ingresos en un hábitat
export const GLOBAL_FEAST_MULTIPLIER = 1.25; // +25% ingresos globales
export const GLOBAL_FEAST_SATISFACTION_BONUS = 10;
export const INCUBATOR_TONIC_REDUCTION_SECONDS = 120;
export const SAFARI_CANDY_LEVELS = 2;

export function createInitialGardenPlots(): GardenPlot[] {
  return Array.from({ length: MAX_GARDEN_PLOTS }, (_, id) => ({
    id,
    unlocked: id < INITIAL_UNLOCKED_GARDEN_PLOTS,
    cropId: null,
    elapsedSeconds: 0,
    growthSeconds: 0,
  }));
}

export function getGardenPlots(state: SaveState): GardenPlot[] {
  if (!state.gardenPlots || state.gardenPlots.length === 0) {
    return createInitialGardenPlots();
  }
  if (state.gardenPlots.length >= MAX_GARDEN_PLOTS) {
    return state.gardenPlots;
  }
  const existingById = new Map(state.gardenPlots.map((p) => [p.id, p]));
  return Array.from({ length: MAX_GARDEN_PLOTS }, (_, id) => {
    const existing = existingById.get(id);
    if (existing) return existing;
    return {
      id,
      unlocked: id < INITIAL_UNLOCKED_GARDEN_PLOTS,
      cropId: null,
      elapsedSeconds: 0,
      growthSeconds: 0,
    };
  });
}

export function getInventory(state: SaveState): Partial<Record<ItemId, number>> {
  return state.inventory ?? {};
}

export function getInventoryCount(state: SaveState, itemId: ItemId): number {
  const raw = state.inventory?.[itemId] ?? 0;
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

export function getTotalSpecialBallsCount(state: SaveState): number {
  return SPECIAL_POKEBALL_IDS.reduce(
    (sum, ballId) => sum + getInventoryCount(state, ballId),
    0,
  );
}

export function getActiveBuffs(state: SaveState): ActiveBuff[] {
  if (!state.activeBuffs || state.activeBuffs.length === 0) {
    return [];
  }
  return state.activeBuffs.filter((b) => b.remainingSeconds > 0);
}

export function isPlotReady(plot: GardenPlot): boolean {
  return (
    plot.unlocked &&
    plot.cropId !== null &&
    plot.growthSeconds > 0 &&
    plot.elapsedSeconds >= plot.growthSeconds
  );
}

export function getReadyPlotsCount(state: SaveState): number {
  return getGardenPlots(state).filter(isPlotReady).length;
}

export function getGardenPlotUnlockCost(plotId: number): number | null {
  if (plotId < 0 || plotId >= MAX_GARDEN_PLOTS) return null;
  return GARDEN_PLOT_UNLOCK_COSTS[plotId] ?? null;
}

export function getHabitatBuffIncomeMultiplier(
  state: SaveState,
  habitatId: HabitatId,
): number {
  const buffs = getActiveBuffs(state);
  let multiplier = 1;
  for (const buff of buffs) {
    if (buff.kind === 'habitat_income' && buff.habitatId === habitatId) {
      multiplier *= buff.incomeMultiplier;
    } else if (buff.kind === 'global_income_satisfaction') {
      multiplier *= buff.incomeMultiplier;
    }
  }
  return multiplier;
}

export function getGlobalBuffSatisfactionBonus(state: SaveState): number {
  const buffs = getActiveBuffs(state);
  let bonus = 0;
  for (const buff of buffs) {
    if (buff.kind === 'global_income_satisfaction') {
      bonus += buff.satisfactionBonus;
    }
  }
  return bonus;
}

export function addInventoryItems(
  inventory: Partial<Record<ItemId, number>>,
  itemId: ItemId,
  qty: number,
): Partial<Record<ItemId, number>> {
  if (qty <= 0) return inventory;
  const current = inventory[itemId] ?? 0;
  return {
    ...inventory,
    [itemId]: current + qty,
  };
}

export function consumeInventoryItem(
  state: SaveState,
  itemId: ItemId,
  qty = 1,
): ActionResult<SaveState> {
  if (qty <= 0) {
    return { ok: true, state };
  }
  const current = getInventoryCount(state, itemId);
  if (current < qty) {
    return {
      ok: false,
      error: `Stock insuficiente en la mochila (tienes ${current}, necesitas ${qty}).`,
    };
  }
  const nextInventory: Partial<Record<ItemId, number>> = {
    ...getInventory(state),
  };
  const remaining = current - qty;
  if (remaining <= 0) {
    delete nextInventory[itemId];
  } else {
    nextInventory[itemId] = remaining;
  }

  return {
    ok: true,
    state: {
      ...state,
      inventory: nextInventory,
    },
  };
}

export function unlockGardenPlot(
  state: SaveState,
  plotId: number,
): ActionResult<SaveState> {
  const plots = getGardenPlots(state);
  const plot = plots.find((p) => p.id === plotId);
  if (!plot) {
    return { ok: false, error: `Parcela #${plotId + 1} no válida.` };
  }
  if (plot.unlocked) {
    return { ok: false, error: `La parcela #${plotId + 1} ya está desbloqueada.` };
  }

  const cost = getGardenPlotUnlockCost(plotId);
  if (cost === null) {
    return { ok: false, error: 'No se pudo calcular el coste de la parcela.' };
  }
  if (state.money < cost) {
    return {
      ok: false,
      error: `Saldo insuficiente para desbloquear la parcela #${plotId + 1} (${cost} ₽).`,
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - cost,
      gardenPlots: plots.map((p) =>
        p.id === plotId ? { ...p, unlocked: true } : p,
      ),
    },
  };
}

export function plantCrop(
  state: SaveState,
  plotId: number,
  cropId: CropId,
): ActionResult<SaveState> {
  const crop = CROP_MAP[cropId];
  if (!crop) {
    return { ok: false, error: `Cultivo desconocido: ${cropId}.` };
  }

  const plots = getGardenPlots(state);
  const plot = plots.find((p) => p.id === plotId);
  if (!plot) {
    return { ok: false, error: `Parcela #${plotId + 1} no encontrada.` };
  }
  if (!plot.unlocked) {
    return { ok: false, error: `Desbloquea primero la parcela #${plotId + 1}.` };
  }
  if (plot.cropId !== null) {
    return { ok: false, error: `La parcela #${plotId + 1} ya tiene un cultivo activo.` };
  }
  if (state.money < crop.plantCost) {
    return {
      ok: false,
      error: `Saldo insuficiente para plantar ${crop.name} (${crop.plantCost} ₽).`,
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - crop.plantCost,
      gardenPlots: plots.map((p) =>
        p.id === plotId
          ? {
              ...p,
              cropId,
              elapsedSeconds: 0,
              growthSeconds: crop.growthSeconds,
            }
          : p,
      ),
    },
  };
}

export type HarvestResult =
  | { ok: true; state: SaveState; harvested: Partial<Record<CropId, number>> }
  | { ok: false; error: string };

export function harvestPlot(
  state: SaveState,
  plotId: number,
  rng: Rng = defaultRng,
): HarvestResult {
  const plots = getGardenPlots(state);
  const plot = plots.find((p) => p.id === plotId);
  if (!plot || !plot.unlocked) {
    return { ok: false, error: `Parcela #${plotId + 1} no disponible.` };
  }
  if (!plot.cropId || !isPlotReady(plot)) {
    return { ok: false, error: `La parcela #${plotId + 1} aún no está lista para cosechar.` };
  }

  const crop = CROP_MAP[plot.cropId];
  const qty = randomInt(rng, crop.yieldMin, crop.yieldMax);
  const nextInventory = addInventoryItems(getInventory(state), plot.cropId, qty);

  return {
    ok: true,
    state: {
      ...state,
      inventory: nextInventory,
      gardenPlots: plots.map((p) =>
        p.id === plotId
          ? { ...p, cropId: null, elapsedSeconds: 0, growthSeconds: 0 }
          : p,
      ),
    },
    harvested: { [plot.cropId]: qty },
  };
}

export function harvestAllReadyPlots(
  state: SaveState,
  rng: Rng = defaultRng,
): HarvestResult {
  const plots = getGardenPlots(state);
  let nextInventory = getInventory(state);
  const harvested: Partial<Record<CropId, number>> = {};
  let harvestedCount = 0;

  const nextPlots = plots.map((plot) => {
    if (!plot.cropId || !isPlotReady(plot)) return plot;
    const crop = CROP_MAP[plot.cropId];
    const qty = randomInt(rng, crop.yieldMin, crop.yieldMax);
    nextInventory = addInventoryItems(nextInventory, plot.cropId, qty);
    harvested[plot.cropId] = (harvested[plot.cropId] ?? 0) + qty;
    harvestedCount += 1;
    return {
      ...plot,
      cropId: null,
      elapsedSeconds: 0,
      growthSeconds: 0,
    };
  });

  if (harvestedCount === 0) {
    return { ok: false, error: 'No hay parcelas listas para cosechar todavía.' };
  }

  return {
    ok: true,
    state: {
      ...state,
      inventory: nextInventory,
      gardenPlots: nextPlots,
    },
    harvested,
  };
}

export function canCraftRecipe(
  state: SaveState,
  recipeId: CraftableItemId,
): { ok: true } | { ok: false; error: string } {
  const recipe = RECIPE_MAP[recipeId];
  if (!recipe) {
    return { ok: false, error: `Receta desconocida: ${recipeId}.` };
  }
  if (state.money < recipe.moneyCost) {
    return {
      ok: false,
      error: `Necesitas ${recipe.moneyCost} ₽ para fabricar ${recipe.name}.`,
    };
  }
  for (const ing of recipe.ingredients) {
    const have = getInventoryCount(state, ing.itemId);
    if (have < ing.qty) {
      const crop = CROP_MAP[ing.itemId];
      return {
        ok: false,
        error: `Falta ${crop.name} (${have}/${ing.qty}).`,
      };
    }
  }
  return { ok: true };
}

export function craftRecipe(
  state: SaveState,
  recipeId: CraftableItemId,
): ActionResult<SaveState> {
  const check = canCraftRecipe(state, recipeId);
  if (!check.ok) {
    return check;
  }

  const recipe = RECIPE_MAP[recipeId];
  let nextState: SaveState = {
    ...state,
    money: state.money - recipe.moneyCost,
  };

  for (const ing of recipe.ingredients) {
    const consumed = consumeInventoryItem(nextState, ing.itemId, ing.qty);
    if (!consumed.ok) return consumed;
    nextState = consumed.state;
  }

  nextState = {
    ...nextState,
    inventory: addInventoryItems(
      getInventory(nextState),
      recipe.id,
      recipe.outputQty,
    ),
  };

  return { ok: true, state: nextState };
}

export function applyHabitatFood(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  if (!habitat || !habitat.unlocked) {
    return { ok: false, error: 'El hábitat seleccionado no está desbloqueado.' };
  }

  const consumed = consumeInventoryItem(state, 'safari_pokeblock', 1);
  if (!consumed.ok) {
    return { ok: false, error: 'No tienes Pokécubos Safari. Fabrícalos en el Huerto.' };
  }

  const buffs = getActiveBuffs(consumed.state);
  const buffId = `habitat_income:${habitatId}`;
  const existing = buffs.find((b) => b.id === buffId);

  let nextBuffs: ActiveBuff[];
  if (existing) {
    const extended = Math.min(
      MAX_BUFF_DURATION_SECONDS,
      existing.remainingSeconds + FOOD_BUFF_DURATION_SECONDS,
    );
    nextBuffs = buffs.map((b) =>
      b.id === buffId
        ? {
            ...b,
            remainingSeconds: extended,
            totalSeconds: Math.max(b.totalSeconds, extended),
          }
        : b,
    );
  } else {
    nextBuffs = [
      ...buffs,
      {
        id: buffId,
        itemId: 'safari_pokeblock',
        kind: 'habitat_income',
        habitatId,
        incomeMultiplier: HABITAT_POKEBLOCK_MULTIPLIER,
        satisfactionBonus: 0,
        remainingSeconds: FOOD_BUFF_DURATION_SECONDS,
        totalSeconds: FOOD_BUFF_DURATION_SECONDS,
      },
    ];
  }

  return {
    ok: true,
    state: {
      ...consumed.state,
      activeBuffs: nextBuffs,
    },
  };
}

export function applyGlobalFeast(state: SaveState): ActionResult<SaveState> {
  const consumed = consumeInventoryItem(state, 'gourmet_feast', 1);
  if (!consumed.ok) {
    return { ok: false, error: 'No tienes Festines Gourmet. Fabrícalos en el Huerto.' };
  }

  const buffs = getActiveBuffs(consumed.state);
  const buffId = 'global_income_satisfaction';
  const existing = buffs.find((b) => b.id === buffId);

  let nextBuffs: ActiveBuff[];
  if (existing) {
    const extended = Math.min(
      MAX_BUFF_DURATION_SECONDS,
      existing.remainingSeconds + FOOD_BUFF_DURATION_SECONDS,
    );
    nextBuffs = buffs.map((b) =>
      b.id === buffId
        ? {
            ...b,
            remainingSeconds: extended,
            totalSeconds: Math.max(b.totalSeconds, extended),
          }
        : b,
    );
  } else {
    nextBuffs = [
      ...buffs,
      {
        id: buffId,
        itemId: 'gourmet_feast',
        kind: 'global_income_satisfaction',
        habitatId: null,
        incomeMultiplier: GLOBAL_FEAST_MULTIPLIER,
        satisfactionBonus: GLOBAL_FEAST_SATISFACTION_BONUS,
        remainingSeconds: FOOD_BUFF_DURATION_SECONDS,
        totalSeconds: FOOD_BUFF_DURATION_SECONDS,
      },
    ];
  }

  return {
    ok: true,
    state: {
      ...consumed.state,
      activeBuffs: nextBuffs,
    },
  };
}

export type ApplyIncubatorTonicResult =
  | { ok: true; state: SaveState; hatched: HatchedEggRecord[] }
  | { ok: false; error: string };

export function applyIncubatorTonic(
  state: SaveState,
  rng: Rng = defaultRng,
): ApplyIncubatorTonicResult {
  if (state.eggs.length === 0) {
    return { ok: false, error: 'No hay huevos en incubación para acelerar.' };
  }

  const consumed = consumeInventoryItem(state, 'incubator_tonic', 1);
  if (!consumed.ok) {
    return { ok: false, error: 'No tienes Tónicos Incubadores. Fabrícalos en el Huerto.' };
  }

  const incResult = processIncubationTick(
    consumed.state,
    INCUBATOR_TONIC_REDUCTION_SECONDS,
    rng,
  );

  return {
    ok: true,
    state: incResult.state,
    hatched: incResult.hatched,
  };
}

export function applySafariCandyOnHabitat(
  state: SaveState,
  habitatId: HabitatId,
): ActionResult<SaveState> {
  const habitat = state.habitats[habitatId];
  if (!habitat || !habitat.unlocked) {
    return { ok: false, error: 'El hábitat seleccionado no está desbloqueado.' };
  }

  const housedUids = new Set(habitat.pokemonUids);
  const eligibleCount = state.pokemon.filter(
    (p) => housedUids.has(p.uid) && p.level < MAX_LEVEL,
  ).length;

  if (eligibleCount === 0) {
    return {
      ok: false,
      error: 'No hay Pokémon por debajo de Nv. 100 en este hábitat.',
    };
  }

  const consumed = consumeInventoryItem(state, 'safari_candy', 1);
  if (!consumed.ok) {
    return { ok: false, error: 'No tienes Caramelos Safari. Fabrícalos en el Huerto.' };
  }

  const leveledUpUids = new Set<string>();
  const leveledState: SaveState = {
    ...consumed.state,
    pokemon: consumed.state.pokemon.map((p) => {
      if (!housedUids.has(p.uid) || p.level >= MAX_LEVEL) return p;
      const nextLevel = Math.min(MAX_LEVEL, p.level + SAFARI_CANDY_LEVELS);
      leveledUpUids.add(p.uid);
      return {
        ...p,
        level: nextLevel,
        xpProgress: nextLevel >= MAX_LEVEL ? 0 : p.xpProgress,
      };
    }),
  };

  // Dispara comprobación de evoluciones y compatibilidad de hábitat
  const evoResult = processLevelingAndEvolutionTick(
    leveledState,
    0.0001,
    undefined,
    undefined,
    undefined,
    leveledUpUids,
  );

  return {
    ok: true,
    state: evoResult.state,
  };
}

export interface GardenTickResult {
  state: SaveState;
  plotsMaturedCount: number;
}

/**
 * Avanza el crecimiento del huerto y el decaimiento de los buffs temporales
 * dentro de cada sub-paso de `simulateTick` para preservar invariancia a `dt` offline.
 */
export function processGardenAndBuffsTick(
  state: SaveState,
  dtSeconds: number,
): GardenTickResult {
  if (dtSeconds <= 0) {
    return { state, plotsMaturedCount: 0 };
  }

  let changed = false;
  let plotsMaturedCount = 0;

  let nextPlots = state.gardenPlots;
  if (state.gardenPlots && state.gardenPlots.length > 0) {
    const updatedPlots = state.gardenPlots.map((plot) => {
      if (!plot.unlocked || !plot.cropId || plot.growthSeconds <= 0) {
        return plot;
      }
      if (plot.elapsedSeconds >= plot.growthSeconds) {
        return plot;
      }
      const nextElapsed = Math.min(
        plot.growthSeconds,
        plot.elapsedSeconds + dtSeconds,
      );
      if (nextElapsed >= plot.growthSeconds) {
        plotsMaturedCount += 1;
      }
      changed = true;
      return {
        ...plot,
        elapsedSeconds: nextElapsed,
      };
    });
    if (changed) {
      nextPlots = updatedPlots;
    }
  }

  let nextBuffs = state.activeBuffs;
  if (state.activeBuffs && state.activeBuffs.length > 0) {
    const updatedBuffs: ActiveBuff[] = [];
    for (const buff of state.activeBuffs) {
      const remaining = buff.remainingSeconds - dtSeconds;
      if (remaining > 0) {
        updatedBuffs.push({
          ...buff,
          remainingSeconds: remaining,
        });
      }
    }
    changed = true;
    nextBuffs = updatedBuffs;
  }

  if (!changed) {
    return { state, plotsMaturedCount: 0 };
  }

  return {
    state: {
      ...state,
      gardenPlots: nextPlots,
      activeBuffs: nextBuffs,
    },
    plotsMaturedCount,
  };
}
