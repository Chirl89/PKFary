import { useState } from 'react';
import { HABITAT_MAP } from '../data/habitats';
import {
  CRAFTING_RECIPES,
  CROP_LIST,
  CROP_MAP,
  type RecipeCategory,
} from '../data/recipes';
import {
  canCraftRecipe,
  getActiveBuffs,
  getGardenPlots,
  getGardenPlotUnlockCost,
  getInventoryCount,
  getReadyPlotsCount,
  isPlotReady,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { CropId, SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';

interface GardenViewProps {
  state: SaveState;
  store: GameStore;
}

type CategoryFilter = 'all' | RecipeCategory;

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'pokeball', label: 'Pokéballs' },
  { id: 'food', label: 'Comida' },
  { id: 'tonic', label: 'Tónicos' },
];

export function GardenView({ state, store }: GardenViewProps) {
  const [selectedCropId, setSelectedCropId] = useState<CropId>('oran_berry');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const plots = getGardenPlots(state);
  const readyCount = getReadyPlotsCount(state);
  const unlockedPlotsCount = plots.filter((p) => p.unlocked).length;
  const activeBuffs = getActiveBuffs(state);
  const selectedCrop = CROP_MAP[selectedCropId];
  const feastStock = getInventoryCount(state, 'gourmet_feast');

  const visibleRecipes =
    categoryFilter === 'all'
      ? CRAFTING_RECIPES
      : CRAFTING_RECIPES.filter((r) => r.category === categoryFilter);

  return (
    <section className="space-y-5">
      {/* Cabecera del Huerto y Buffs activos */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Huerto de Bonguris y Taller de Crafteo
            </h2>
            <p className="text-xs text-slate-400">
              Cultiva bonguris, bayas e hierbas (crecen también offline) para fabricar Pokéballs especiales, comida y tónicos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {feastStock > 0 && (
              <button
                type="button"
                onClick={store.applyGlobalFeast}
                className="min-h-11 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                🍱 Activar Festín ({feastStock})
              </button>
            )}
            {readyCount > 0 && (
              <button
                type="button"
                onClick={store.harvestAllPlots}
                className="min-h-11 rounded-xl bg-emerald-500 px-4 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
              >
                ✨ Cosechar todo ({readyCount})
              </button>
            )}
          </div>
        </div>

        {/* Buffs activos */}
        {activeBuffs.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-2.5">
            {activeBuffs.map((buff) => {
              const habitatName = buff.habitatId
                ? HABITAT_MAP[buff.habitatId]?.name
                : null;
              return (
                <span
                  key={buff.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
                >
                  <span>{buff.kind === 'global_income_satisfaction' ? '🍱' : '🧁'}</span>
                  <span>
                    {buff.kind === 'global_income_satisfaction'
                      ? `Festín global (+${Math.round((buff.incomeMultiplier - 1) * 100)}%, +${buff.satisfactionBonus} sat.)`
                      : `${habitatName ?? 'Hábitat'} (+${Math.round((buff.incomeMultiplier - 1) * 100)}%)`}
                  </span>
                  <span className="font-mono text-amber-300">
                    {formatDuration(buff.remainingSeconds)}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Selector de semillas para plantar en 1 toque */}
      <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            1. Elige semilla para plantar ({unlockedPlotsCount}/{plots.length} parcelas)
          </h3>
          <span className="text-[11px] text-slate-400">
            Toca cualquier parcela libre para plantar{' '}
            <strong className="text-emerald-300">{selectedCrop.name}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {CROP_LIST.map((crop) => {
            const isSelected = crop.id === selectedCropId;
            const stock = getInventoryCount(state, crop.id);
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => setSelectedCropId(crop.id)}
                className={`flex min-h-16 flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-500/15 shadow-sm'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-lg leading-none" aria-hidden="true">
                    {crop.icon}
                  </span>
                  <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                    ×{stock}
                  </span>
                </div>
                <div className="mt-1.5">
                  <div className="truncate text-xs font-bold text-white">
                    {crop.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatMoney(crop.plantCost)} · {formatDuration(crop.growthSeconds)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Cuadrícula de 8 parcelas */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
          {plots.map((plot) => {
            if (!plot.unlocked) {
              const cost = getGardenPlotUnlockCost(plot.id) ?? 0;
              const canAfford = state.money >= cost;
              return (
                <button
                  key={plot.id}
                  type="button"
                  disabled={!canAfford}
                  onClick={() => store.unlockGardenPlot(plot.id)}
                  className="flex min-h-32 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-800 bg-slate-950/60 p-3 text-center transition hover:border-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="text-xl" aria-hidden="true">
                    🔒
                  </span>
                  <span className="text-xs font-bold text-slate-300">
                    Parcela #{plot.id + 1}
                  </span>
                  <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                    Desbloquear ({formatMoney(cost)})
                  </span>
                </button>
              );
            }

            if (!plot.cropId) {
              const canAffordSeed = state.money >= selectedCrop.plantCost;
              return (
                <button
                  key={plot.id}
                  type="button"
                  disabled={!canAffordSeed}
                  onClick={() => store.plantCrop(plot.id, selectedCropId)}
                  className="flex min-h-32 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-emerald-500/35 bg-slate-950/75 p-3 text-center transition hover:border-emerald-400 hover:bg-emerald-950/20 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <span className="text-2xl opacity-75" aria-hidden="true">
                    🌱
                  </span>
                  <span className="text-xs font-bold text-emerald-200">
                    Plantar {selectedCrop.name}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatMoney(selectedCrop.plantCost)} ·{' '}
                    {selectedCrop.yieldMin}–{selectedCrop.yieldMax} uds.
                  </span>
                </button>
              );
            }

            const crop = CROP_MAP[plot.cropId];
            const ready = isPlotReady(plot);
            const remaining = Math.max(0, plot.growthSeconds - plot.elapsedSeconds);
            const pct =
              plot.growthSeconds > 0
                ? Math.min(100, (plot.elapsedSeconds / plot.growthSeconds) * 100)
                : 100;

            return (
              <div
                key={plot.id}
                className={`flex min-h-32 flex-col justify-between rounded-2xl border p-3 ${
                  ready
                    ? 'border-emerald-400/70 bg-emerald-950/30'
                    : 'border-slate-800 bg-slate-950/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl leading-none" aria-hidden="true">
                    {crop.icon}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      ready
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 font-mono text-amber-300'
                    }`}
                  >
                    {ready ? '¡LISTO!' : formatDuration(remaining)}
                  </span>
                </div>

                <div>
                  <div className="truncate text-xs font-bold text-white">
                    {crop.name}
                  </div>
                  {ready ? (
                    <button
                      type="button"
                      onClick={() => store.harvestPlot(plot.id)}
                      className="mt-2 min-h-11 w-full rounded-xl bg-emerald-500 px-3 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
                    >
                      Cosechar ({crop.yieldMin}–{crop.yieldMax})
                    </button>
                  ) : (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: crop.accentColor,
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Taller de Crafteo */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">2. Taller de Crafteo</h3>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`min-h-9 rounded-xl px-3 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {visibleRecipes.map((recipe) => {
            const check = canCraftRecipe(state, recipe.id);
            const stock = getInventoryCount(state, recipe.id);

            return (
              <article
                key={recipe.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/75 p-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                        style={{ backgroundColor: `${recipe.accentColor}24` }}
                        aria-hidden="true"
                      >
                        {recipe.icon}
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          {recipe.name}{' '}
                          {recipe.outputQty > 1 && (
                            <span className="text-xs font-semibold text-emerald-300">
                              ×{recipe.outputQty}
                            </span>
                          )}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          {recipe.description}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-xs font-bold text-slate-200">
                      En mochila: {stock}
                    </span>
                  </div>

                  {/* Ingredientes */}
                  <div className="flex flex-wrap gap-1.5">
                    {recipe.ingredients.map((ing) => {
                      const crop = CROP_MAP[ing.itemId];
                      const have = getInventoryCount(state, ing.itemId);
                      const enough = have >= ing.qty;
                      return (
                        <span
                          key={ing.itemId}
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                            enough
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {crop.icon} {crop.name}: {have}/{ing.qty}
                        </span>
                      );
                    })}
                    {recipe.moneyCost > 0 && (
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                          state.money >= recipe.moneyCost
                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {formatMoney(recipe.moneyCost)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!check.ok}
                  onClick={() => store.craftRecipe(recipe.id)}
                  className="min-h-11 w-full rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {check.ok
                    ? `Fabricar ${recipe.outputQty > 1 ? `×${recipe.outputQty}` : ''}`
                    : check.error}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
