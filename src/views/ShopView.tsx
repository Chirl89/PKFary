import { useMemo } from 'react';
import { BREEDING_SHOP_ITEMS, type BreedingShopItem } from '../data/items';
import {
  getAvailableItemCount,
  getEquippedItemCount,
  getOwnedItemCount,
  getTotalOwnedZoneItemsCount,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatMoney } from '../utils/formatters';

interface ShopViewProps {
  state: SaveState;
  store: GameStore;
}

export function ShopView({ state, store }: ShopViewProps) {
  const totalOwnedUnits = useMemo(() => getTotalOwnedZoneItemsCount(state), [state]);

  const evolutionItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'evolution'),
    [],
  );

  const specialItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'special'),
    [],
  );

  const renderItemCard = (item: BreedingShopItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const equipped = getEquippedItemCount(state, item.id);
    const available = getAvailableItemCount(state, item.id);
    const canAffordMoney = state.money >= item.priceMoney;
    const canAffordPe = state.specialPoints >= item.priceSpecialPoints;
    const canBuy = canAffordMoney && canAffordPe;

    return (
      <article
        key={item.id}
        className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
          owned > 0
            ? 'border-emerald-500/35 bg-emerald-950/15'
            : 'border-slate-800 bg-slate-900/80'
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950 text-xl"
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <div>
                <h3 className="text-sm font-bold text-white">{item.name}</h3>
                <p className="text-[11px] font-semibold text-emerald-300">
                  {item.shortEffect}
                </p>
              </div>
            </div>

            {owned > 0 && (
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  ×{owned}
                </span>
                <span className="text-[10px] text-slate-400">
                  {available} libre{available === 1 ? '' : 's'}
                  {equipped > 0 ? ` · ${equipped} en uso` : ''}
                </span>
              </div>
            )}
          </div>

          <p className="text-xs leading-relaxed text-slate-400">{item.description}</p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className={canAffordMoney ? 'text-amber-300' : 'text-rose-400'}>
              {formatMoney(item.priceMoney)}
            </span>
            {item.priceSpecialPoints > 0 && (
              <span className={canAffordPe ? 'text-fuchsia-300' : 'text-rose-400'}>
                + {item.priceSpecialPoints} PE
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!canBuy}
            onClick={() => store.buyShopItem(item.id)}
            className="min-h-11 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            {owned > 0 ? 'Comprar +1' : 'Comprar'}
          </button>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">🏪 Tienda del Safari</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Todos los objetos son <strong className="text-slate-200">permanentes (no consumibles)</strong>.
              Cada unidad comprada puede equiparse en <strong className="text-slate-200">1 Zona de Cría</strong> a
              la vez (si quieres usarlo en varias zonas simultáneamente, compra más unidades; al
              retirarlo vuelve a estar libre).
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-slate-300">
            Unidades en inventario:{' '}
            <strong className="text-emerald-300">{totalOwnedUnits}</strong>
          </div>
        </div>
      </div>

      {/* Sección 1: Objetos Especiales de Cría y Entrenamiento (₽ + PE) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h3 className="text-sm font-bold text-white">
            ✨ Objetos Especiales de Cría y Entrenamiento
          </h3>
          <span className="text-[11px] text-fuchsia-300">Coste en ₽ + PE · Activos de inmediato</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {specialItems.map(renderItemCard)}
        </div>
      </div>

      {/* Sección 2: Objetos Evolutivos (₽) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h3 className="text-sm font-bold text-white">💠 Objetos Evolutivos</h3>
          <span className="text-[11px] text-amber-300">
            Coste en ₽ · Guían evoluciones ramificadas en la Zona de Cría
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {evolutionItems.map(renderItemCard)}
        </div>
      </div>
    </section>
  );
}
