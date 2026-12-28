import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { BREEDING_SHOP_ITEMS, type BreedingShopItem } from '../data/items';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getAvailableItemCount,
  getEquippedItemCount,
  getHabitatBreedingZones,
  getItemEquippedLocations,
  getOwnedItemCount,
  getTotalOwnedZoneItemsCount,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { BreedingZoneItemId, HabitatId, SaveState } from '../types';
import { formatMoney } from '../utils/formatters';
import { ItemIcon } from '../components/ItemIcon';
import { PokeMartIcon, SparkleIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

type ShopSubTab = 'evolution' | 'special' | 'bag';

interface ShopViewProps {
  state: SaveState;
  store: GameStore;
  onNavigateToBreedingZone: (habitatId: HabitatId, zoneId: string) => void;
}

export function ShopView({ state, store, onNavigateToBreedingZone }: ShopViewProps) {
  const [subTab, setSubTab] = useState<ShopSubTab>('evolution');
  const [expandedBagItems, setExpandedBagItems] = useState<Partial<Record<BreedingZoneItemId, boolean>>>({});

  const totalOwnedUnits = useMemo(() => getTotalOwnedZoneItemsCount(state), [state]);

  const evolutionItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'evolution'),
    [],
  );

  const specialItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => item.category === 'special'),
    [],
  );

  const ownedItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => getOwnedItemCount(state, item.id) > 0),
    [state],
  );

  const toggleBagDropdown = (itemId: BreedingZoneItemId) => {
    setExpandedBagItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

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

  const renderBagCard = (item: BreedingShopItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const locations = getItemEquippedLocations(state, item.id);
    const equipped = locations.length;
    const available = Math.max(0, owned - equipped);
    const isExpanded = Boolean(expandedBagItems[item.id]);

    return (
      <article
        key={item.id}
        className="hgss-plate flex flex-col gap-3 p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center"
              aria-hidden="true"
            >
              <ItemIcon itemId={item.id} size={36} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-bold text-white">{item.name}</h3>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    item.category === 'evolution'
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-fuchsia-500/15 text-fuchsia-300'
                  }`}
                >
                  {item.category === 'evolution' ? 'Evolutivo' : 'Especial'}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-emerald-300">{item.shortEffect}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
            <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
              ×{owned}
            </span>
            <span className="text-[10px] text-slate-400">
              {available} libre{available === 1 ? '' : 's'} · {equipped} equipado
              {equipped === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {equipped > 0 ? (
          <div className="space-y-1.5 border-t border-slate-800/80 pt-2.5">
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => toggleBagDropdown(item.id)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 text-left text-xs font-semibold text-slate-200 transition hover:border-emerald-400/60 hover:text-white"
            >
              <span>
                Equipado en <strong className="text-amber-300">{equipped}</strong> zona
                {equipped === 1 ? '' : 's'}
              </span>
              <span className="text-[10px] text-slate-400" aria-hidden="true">
                {isExpanded ? '▲' : '▼'}
              </span>
            </button>

            {isExpanded && (
              <div className="space-y-1.5 pt-1">
                {locations.map((loc) => {
                  const habitatConfig = HABITAT_MAP[loc.habitatId];
                  const habitatState = state.habitats[loc.habitatId];
                  const zone = habitatState
                    ? getHabitatBreedingZones(habitatState).find((z) => z.id === loc.zoneId)
                    : undefined;
                  const displaySp = zone
                    ? evaluateBreedingZoneStatus(state, loc.habitatId, zone).displaySpecies
                    : loc.groupId !== null
                      ? (getSpeciesById(loc.groupId) ?? null)
                      : null;

                  return (
                    <button
                      key={`${loc.habitatId}:${loc.zoneId}:${loc.slot}`}
                      type="button"
                      onClick={() => onNavigateToBreedingZone(loc.habitatId, loc.zoneId)}
                      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 text-left transition hover:border-emerald-400/70 hover:bg-slate-900"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <TypeIcon type={habitatConfig.type} size={18} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {getHabitatDisplayName(
                              loc.habitatId,
                              state.habitats[loc.habitatId].level,
                            )}{' '}
                            · Zona #{loc.zoneIndex}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            {displaySp ? (
                              <>
                                <PokemonSprite
                                  slug={displaySp.slug}
                                  name={displaySp.name}
                                  size={22}
                                />
                                <span className="truncate text-slate-300">{displaySp.name}</span>
                              </>
                            ) : (
                              <span>Zona vacía</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-300">
                        Ir →
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
            Todas las unidades están libres en la mochila.
          </div>
        )}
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

      {/* Subpestañas planas estilo HGSS (sin recuadro envolvente) */}
      <div
        role="tablist"
        aria-label="Secciones de la Tienda"
        className="hgss-tab-strip w-full sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'evolution'}
          onClick={() => setSubTab('evolution')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3.5 text-xs font-bold sm:flex-none ${
            subTab === 'evolution'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          }`}
        >
          <span>Evolutivos</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'special'}
          onClick={() => setSubTab('special')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3.5 text-xs font-bold sm:flex-none ${
            subTab === 'special'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          }`}
        >
          <SparkleIcon size={13} />
          <span>Especiales</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'bag'}
          onClick={() => setSubTab('bag')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3.5 text-xs font-bold sm:flex-none ${
            subTab === 'bag'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          }`}
        >
          <span>Mochila</span>
          <span className="font-mono text-[11px] font-bold text-amber-300">
            {totalOwnedUnits}
          </span>
        </button>
      </div>

      {subTab === 'evolution' && (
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

      {subTab === 'special' && (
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

      {subTab === 'bag' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h3 className="text-sm font-bold text-white">🎒 Tu Mochila</h3>
            <span className="text-[11px] text-emerald-300">
              Despliega los objetos equipados y pulsa una zona para ir directamente a quitarlo
            </span>
          </div>

          {ownedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
              Todavía no tienes objetos en tu mochila. Compra objetos en{' '}
              <strong className="text-slate-200">Evolutivos</strong> o{' '}
              <strong className="text-slate-200">Especiales</strong> para equiparlos en tus Zonas de Cría.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ownedItems.map(renderBagCard)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
