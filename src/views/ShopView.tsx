import { useMemo, useState } from 'react';
import {
  ALL_SHOP_ITEMS,
  type ShopCatalogItem,
} from '../data/items';
import {
  getAvailableItemCount,
  getEquippedItemCount,
  getOwnedItemCount,
  getTotalOwnedZoneItemsCount,
  isShopItemUnlockedByRegion,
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
    () =>
      ALL_SHOP_ITEMS.filter(
        (item) => item.category === 'evolution' && isShopItemUnlockedByRegion(state, item.id),
      ),
    [state],
  );

  const specialItems = useMemo(
    () => ALL_SHOP_ITEMS.filter((item) => item.category === 'special'),
    [],
  );

  const activeItems = category === 'evolution' ? evolutionItems : specialItems;

  const renderShopCard = (item: ShopCatalogItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const equipped = item.consumable ? 0 : getEquippedItemCount(state, item.id);
    const available = item.consumable ? owned : getAvailableItemCount(state, item.id);
    const canAffordMoney = state.money >= item.priceMoney;
    const canAffordPe = state.specialPoints >= item.priceSpecialPoints;
    const canBuy = canAffordMoney && canAffordPe;

    return (
      <article
        key={item.id}
        className={`hgss-plate flex flex-col justify-between gap-2 p-2.5 sm:p-3 ${
          owned > 0 ? 'border-t-emerald-500' : ''
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center"
                aria-hidden="true"
              >
                <ItemIcon itemId={item.id} size={28} />
              </span>
              <h3 className="line-clamp-2 text-xs font-bold leading-tight text-white sm:text-sm">
                {item.name}
              </h3>
            </div>

            {owned > 0 && (
              <span
                className="shrink-0 rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300"
                title={`${available} libre(s)${equipped > 0 ? ` · ${equipped} en uso` : ''}`}
              >
                ×{owned}
              </span>
            )}
          </div>

          {item.category === 'special' && (
            <p className="text-[11px] leading-snug font-semibold text-emerald-300">
              {item.shortEffect}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2">
          <div className="flex min-w-0 flex-col text-[11px] leading-tight font-bold">
            <span className={canAffordMoney ? 'text-amber-300' : 'text-rose-400'}>
              {formatMoney(item.priceMoney)}
            </span>
            {item.priceSpecialPoints > 0 && (
              <span className={canAffordPe ? 'text-fuchsia-300' : 'text-rose-400'}>
                +{item.priceSpecialPoints} PE
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!canBuy}
            onClick={() => store.buyShopItem(item.id)}
            className={`hgss-btn min-h-9 shrink-0 px-2.5 text-[11px] font-extrabold sm:px-3 ${
              canBuy
                ? 'hgss-btn-safari'
                : 'hgss-btn-steel cursor-not-allowed opacity-50'
            }`}
          >
            {owned > 0 ? '+1' : 'Comprar'}
          </button>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="hgss-pixel-shadow flex items-center gap-2 text-base font-extrabold text-white">
          <PokeMartIcon size={18} />
          <span>Tienda</span>
        </h2>
        <span className="text-xs font-bold text-slate-300">
          Mochila: <strong className="font-mono text-amber-300">{totalOwnedUnits}</strong>
        </span>
      </div>

      {/* Categorías compactas */}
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

      <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3">
        {activeItems.map(renderShopCard)}
      </div>
    </section>
  );
}
