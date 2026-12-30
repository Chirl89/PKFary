import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { BREEDING_SHOP_ITEMS, type BreedingShopItem } from '../data/items';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getHabitatBreedingZones,
  getItemEquippedLocations,
  getOwnedItemCount,
  getTotalOwnedZoneItemsCount,
} from '../engine';
import type { BreedingZoneItemId, HabitatId, SaveState } from '../types';
import { ItemIcon } from '../components/ItemIcon';
import { BackpackIcon, PokeMartIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

interface BagViewProps {
  state: SaveState;
  onNavigateToBreedingZone: (habitatId: HabitatId, zoneId: string) => void;
  onOpenShop: () => void;
}

export function BagView({
  state,
  onNavigateToBreedingZone,
  onOpenShop,
}: BagViewProps) {
  const [expandedBagItems, setExpandedBagItems] = useState<
    Partial<Record<BreedingZoneItemId, boolean>>
  >({});

  const totalOwnedUnits = useMemo(() => getTotalOwnedZoneItemsCount(state), [state]);

  const ownedItems = useMemo(
    () => BREEDING_SHOP_ITEMS.filter((item) => getOwnedItemCount(state, item.id) > 0),
    [state],
  );

  const toggleBagDropdown = (itemId: BreedingZoneItemId) => {
    setExpandedBagItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const renderBagCard = (item: BreedingShopItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const locations = getItemEquippedLocations(state, item.id);
    const equipped = locations.length;
    const available = Math.max(0, owned - equipped);
    const isExpanded = Boolean(expandedBagItems[item.id]);

    return (
      <article key={item.id} className="hgss-plate flex flex-col gap-3 p-4">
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
            <BackpackIcon size={18} />
            <span>Mochila</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tus objetos en inventario · Despliega los equipados para ir directo a su Zona de Cría.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-300">
            Total: <strong className="font-mono text-amber-300">{totalOwnedUnits}</strong>
          </span>
          <button
            type="button"
            onClick={onOpenShop}
            className="hgss-btn hgss-btn-steel flex min-h-9 items-center gap-1.5 px-3 text-xs font-bold"
          >
            <PokeMartIcon size={14} />
            <span>Ir a Tienda</span>
          </button>
        </div>
      </div>

      {ownedItems.length === 0 ? (
        <div className="hgss-window space-y-3 p-6 text-center">
          <p className="text-xs text-slate-300">
            Todavía no tienes objetos en tu mochila.
          </p>
          <p className="text-[11px] text-slate-400">
            Puedes comprar objetos evolutivos y especiales desde{' '}
            <strong className="text-slate-200">Mundo → Tienda</strong>.
          </p>
          <div>
            <button
              type="button"
              onClick={onOpenShop}
              className="hgss-btn hgss-btn-safari inline-flex min-h-10 items-center gap-1.5 px-4 text-xs font-extrabold"
            >
              <PokeMartIcon size={15} />
              <span>Abrir Tienda</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ownedItems.map(renderBagCard)}
        </div>
      )}
    </section>
  );
}
