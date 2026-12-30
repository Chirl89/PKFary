import { useMemo, useState } from 'react';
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
import { ItemIcon } from '../components/ItemIcon';
import { PokeMartIcon, SparkleIcon } from '../components/PixelIcons';

type ShopCategory = 'evolution' | 'special';

interface ShopViewProps {
  state: SaveState;
  store: GameStore;
}

export function ShopView({ state, store }: ShopViewProps) {
  const [category, setCategory] = useState<ShopCategory>('evolution');

  const totalOwnedUnits = useMemo(() => getTotalOwnedZoneItemsCount(state), [state]);

  const evolutionItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'evolution'),
    [],
  );

  const specialItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'special'),
    [],
  );

  const renderShopCard = (item: BreedingShopItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const equipped = getEquippedItemCount(state, item.id);
    const available = getAvailableItemCount(state, item.id);
    const canAffordMoney = state.money >= item.priceMoney;
    const canAffordPe = state.specialPoints >= item.priceSpecialPoints;
    const canBuy = canAffordMoney && canAffordPe;

    return (
      <article
        key={item.id}
        className={`hgss-plate flex flex-col justify-between gap-3 p-4 ${
          owned > 0 ? 'border-t-emerald-500' : ''
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center"
                aria-hidden="true"
              >
                <ItemIcon itemId={item.id} size={36} />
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
            className={`hgss-btn min-h-11 px-4 text-xs font-extrabold ${
              canBuy
                ? 'hgss-btn-safari'
                : 'hgss-btn-steel cursor-not-allowed opacity-50'
            }`}
          >
            {owned > 0 ? 'Comprar +1' : 'Comprar'}
          </button>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="hgss-pixel-shadow flex items-center gap-2 text-base font-extrabold text-white">
            <PokeMartIcon size={18} />
            <span>Tienda del Safari</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Objetos <strong className="text-slate-200">permanentes</strong> · 2 slots por Zona de Cría (Evolutivo + Especial).
          </p>
        </div>
        <div className="text-xs font-bold text-slate-300">
          En mochila: <strong className="font-mono text-amber-300">{totalOwnedUnits}</strong>
        </div>
      </div>

      {/* Filtros compactos de categoría (diferenciados visualmente de la barra superior de Mundo) */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Categorías de la Tienda">
        <button
          type="button"
          aria-pressed={category === 'evolution'}
          onClick={() => setCategory('evolution')}
          className={`flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
            category === 'evolution'
              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/60'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <span>💠 Evolutivos</span>
          <span className="font-mono text-[10px] opacity-80">({evolutionItems.length})</span>
        </button>

        <button
          type="button"
          aria-pressed={category === 'special'}
          onClick={() => setCategory('special')}
          className={`flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
            category === 'special'
              ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/60'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <SparkleIcon size={13} />
          <span>Especiales</span>
          <span className="font-mono text-[10px] opacity-80">({specialItems.length})</span>
        </button>
      </div>

      {category === 'evolution' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h3 className="text-sm font-bold text-white">💠 Objetos Evolutivos</h3>
            <span className="text-[11px] text-amber-300">
              Coste en ₽ · Equípalos en el Slot Evolutivo de una Zona de Cría
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {evolutionItems.map(renderShopCard)}
          </div>
        </div>
      )}

      {category === 'special' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h3 className="text-sm font-bold text-white">
              ✨ Objetos Especiales de Cría y Entrenamiento
            </h3>
            <span className="text-[11px] text-fuchsia-300">
              Coste en ₽ + PE · Equípalos en el Slot Especial de una Zona de Cría
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {specialItems.map(renderShopCard)}
          </div>
        </div>
      )}
    </section>
  );
}
