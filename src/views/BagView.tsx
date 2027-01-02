import { useEffect, useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import {
  ALL_SHOP_ITEMS,
  getBreedingItemById,
  getShopItemById,
  type ShopCatalogItem,
  type ShopItemCategory,
} from '../data/items';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getBattleTeamUids,
  getFreeItemEvolutionTargets,
  getHabitatBreedingZones,
  getItemEquippedLocations,
  getOwnedItemCount,
  getTotalOwnedZoneItemsCount,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type {
  BreedingZoneItemId,
  EvolutionShopItemId,
  HabitatId,
  SaveState,
} from '../types';
import { ItemIcon } from '../components/ItemIcon';
import { NatureMintModal } from '../components/NatureMintModal';
import { BackpackIcon, PokeMartIcon, SparkleIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

interface BagViewProps {
  state: SaveState;
  store: GameStore;
  onNavigateToBreedingZone: (habitatId: HabitatId, zoneId: string) => void;
  onOpenShop: () => void;
}

export function BagView({
  state,
  store,
  onNavigateToBreedingZone,
  onOpenShop,
}: BagViewProps) {
  const totalOwnedUnits = useMemo(() => getTotalOwnedZoneItemsCount(state), [state]);

  const ownedEvolutionItems = useMemo(
    () =>
      ALL_SHOP_ITEMS.filter(
        (item) => item.category === 'evolution' && getOwnedItemCount(state, item.id) > 0,
      ),
    [state],
  );

  const ownedSpecialItems = useMemo(
    () =>
      ALL_SHOP_ITEMS.filter(
        (item) => item.category === 'special' && getOwnedItemCount(state, item.id) > 0,
      ),
    [state],
  );

  const [category, setCategory] = useState<ShopItemCategory>(() =>
    ownedEvolutionItems.length > 0 || ownedSpecialItems.length === 0 ? 'evolution' : 'special',
  );
  const [modalItemId, setModalItemId] = useState<BreedingZoneItemId | null>(null);
  const [applyItemId, setApplyItemId] = useState<EvolutionShopItemId | null>(null);
  const [mintModalOpen, setMintModalOpen] = useState(false);
  const [evolutionBanner, setEvolutionBanner] = useState<{
    fromName: string;
    fromSlug: string;
    toName: string;
    toSlug: string;
    isShiny: boolean;
  } | null>(null);

  useEffect(() => {
    if (!modalItemId && !applyItemId && !evolutionBanner) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (evolutionBanner) {
          setEvolutionBanner(null);
        } else {
          setModalItemId(null);
          setApplyItemId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyItemId, evolutionBanner, modalItemId]);

  const activeItems = category === 'evolution' ? ownedEvolutionItems : ownedSpecialItems;

  const modalItem = modalItemId ? getBreedingItemById(modalItemId) ?? null : null;
  const modalLocations = useMemo(
    () => (modalItemId ? getItemEquippedLocations(state, modalItemId) : []),
    [modalItemId, state],
  );
  const applyItem = applyItemId ? getShopItemById(applyItemId) ?? null : null;
  const applyCandidates = useMemo(
    () => (applyItemId ? getFreeItemEvolutionTargets(state, applyItemId) : []),
    [applyItemId, state],
  );
  const teamUidSet = useMemo(() => new Set(getBattleTeamUids(state)), [state]);

  const renderBagCard = (item: ShopCatalogItem) => {
    const owned = getOwnedItemCount(state, item.id);
    const isConsumable = Boolean(item.consumable);
    const locations = item.consumable ? [] : getItemEquippedLocations(state, item.id);
    const equipped = locations.length;
    const available = Math.max(0, owned - equipped);

    return (
      <article
        key={item.id}
        className="hgss-plate flex flex-col justify-between gap-2 p-2.5 sm:p-3"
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

            <span className="shrink-0 rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
              ×{owned}
            </span>
          </div>

          {item.category === 'special' && (
            <p className="text-[11px] leading-snug font-semibold text-emerald-300">
              {item.shortEffect}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2">
          <span className="text-[10px] text-slate-400">
            {isConsumable
              ? 'Consumible'
              : `${available} libre${available === 1 ? '' : 's'}`}
          </span>

          <div className="flex items-center gap-1">
            {isConsumable && owned > 0 && item.id === 'menta_naturaleza' && (
              <button
                type="button"
                onClick={() => setMintModalOpen(true)}
                className="flex min-h-8 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2 text-[11px] font-bold text-emerald-200 transition hover:border-emerald-300 hover:bg-emerald-500/25"
              >
                <span>Aplicar</span>
                <span aria-hidden="true">›</span>
              </button>
            )}
            {item.category === 'evolution' && owned > 0 && (
              <button
                type="button"
                onClick={() => setApplyItemId(item.id as EvolutionShopItemId)}
                className="flex min-h-8 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2 text-[11px] font-bold text-emerald-200 transition hover:border-emerald-300 hover:bg-emerald-500/25"
              >
                <span>Usar</span>
                <span aria-hidden="true">›</span>
              </button>
            )}
            {!isConsumable && equipped > 0 ? (
              <button
                type="button"
                onClick={() => setModalItemId(item.id as BreedingZoneItemId)}
                className="flex min-h-8 items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 text-[11px] font-bold text-amber-200 transition hover:border-amber-300 hover:bg-amber-500/25"
              >
                <span>En uso ({equipped})</span>
                <span aria-hidden="true">›</span>
              </button>
            ) : (
              !isConsumable &&
              item.category !== 'evolution' && (
                <span className="text-[10px] font-semibold text-slate-500">Sin equipar</span>
              )
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="hgss-pixel-shadow flex items-center gap-2 text-base font-extrabold text-white">
          <BackpackIcon size={18} />
          <span>Mochila</span>
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-300">
            Total: <strong className="font-mono text-amber-300">{totalOwnedUnits}</strong>
          </span>
          <button
            type="button"
            onClick={onOpenShop}
            className="hgss-btn hgss-btn-steel flex min-h-9 items-center gap-1.5 px-2.5 text-xs font-bold"
          >
            <PokeMartIcon size={14} />
            <span>Tienda</span>
          </button>
        </div>
      </div>

      {/* Categorías iguales que en Tienda */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Categorías de la Mochila">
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
          <span className="font-mono text-[10px] opacity-80">({ownedEvolutionItems.length})</span>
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
          <span className="font-mono text-[10px] opacity-80">({ownedSpecialItems.length})</span>
        </button>
      </div>

      {activeItems.length === 0 ? (
        <div className="hgss-window space-y-3 p-5 text-center">
          <p className="text-xs text-slate-300">
            {totalOwnedUnits === 0
              ? 'Todavía no tienes objetos en tu mochila.'
              : category === 'evolution'
                ? 'No tienes objetos evolutivos en la mochila.'
                : 'No tienes objetos especiales en la mochila.'}
          </p>
          <div>
            <button
              type="button"
              onClick={onOpenShop}
              className="hgss-btn hgss-btn-safari inline-flex min-h-9 items-center gap-1.5 px-4 text-xs font-extrabold"
            >
              <PokeMartIcon size={14} />
              <span>Ir a Tienda</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3">
          {activeItems.map(renderBagCard)}
        </div>
      )}

      {/* Modal compacto con las Zonas de Cría donde está equipado el objeto */}
      {modalItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
          onClick={() => setModalItemId(null)}
        >
          <div
            data-focus-scope="modal"
            className="hgss-window flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden p-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <ItemIcon itemId={modalItem.id} size={28} />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-white">
                    {modalItem.name}
                  </h3>
                  <p className="text-[11px] text-amber-300">
                    {modalItem.id === 'huevo_suerte'
                      ? `Equipado en ${modalLocations.length} Pokémon entrenando`
                      : `Equipado en ${modalLocations.length} progenitor${modalLocations.length === 1 ? '' : 'es'}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setModalItemId(null)}
                className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
              >
                ✕
              </button>
            </div>

            <div className="mt-2.5 space-y-1.5 overflow-y-auto pr-0.5">
              {modalLocations.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  Ya no está equipado en ninguna zona.
                </p>
              ) : (
                modalLocations.map((loc) => {
                  if (loc.kind === 'training' && loc.pokemonUid) {
                    const mon = state.pokemon.find((p) => p.uid === loc.pokemonUid);
                    const monSp = mon ? getSpeciesById(mon.speciesId) : null;
                    return (
                      <div
                        key={`training:${loc.pokemonUid}`}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {monSp && (
                            <PokemonSprite
                              slug={monSp.slug}
                              name={monSp.name}
                              isShiny={mon?.isShiny}
                              size={28}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-white">
                              {monSp?.name ?? 'Pokémon'} {mon ? `· Nv.${mon.level}` : ''}
                            </div>
                            <div className="text-[10px] text-emerald-300">
                              Entrenamiento de Nivel (×2 XP)
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => store.setTrainingLuckyEgg(loc.pokemonUid!, false)}
                          className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
                        >
                          Retirar
                        </button>
                      </div>
                    );
                  }

                  if (!loc.habitatId || !loc.zoneId) return null;
                  const locHabitatId = loc.habitatId;
                  const locZoneId = loc.zoneId;
                  const habitatConfig = HABITAT_MAP[locHabitatId];
                  const habitatState = state.habitats[locHabitatId];
                  const zone = habitatState
                    ? getHabitatBreedingZones(habitatState).find((z) => z.id === locZoneId)
                    : undefined;
                  const displaySp = zone
                    ? evaluateBreedingZoneStatus(state, locHabitatId, zone).displaySpecies
                    : loc.groupId !== null
                      ? (getSpeciesById(loc.groupId) ?? null)
                      : null;

                  return (
                    <button
                      key={`${locHabitatId}:${locZoneId}:${loc.pokemonUid ?? loc.slot}`}
                      type="button"
                      onClick={() => {
                        setModalItemId(null);
                        onNavigateToBreedingZone(locHabitatId, locZoneId);
                      }}
                      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-left transition hover:border-emerald-400/70 hover:bg-slate-900"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <TypeIcon type={habitatConfig.type} size={18} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {getHabitatDisplayName(
                              locHabitatId,
                              state.habitats[locHabitatId].level,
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
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal para aplicar un objeto evolutivo libre (sin consumirlo) a Pokémon en Equipo, Entrenamiento o PC */}
      {applyItem && applyItemId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
          onClick={() => setApplyItemId(null)}
        >
          <div
            data-focus-scope="modal"
            className="hgss-window flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden p-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <ItemIcon itemId={applyItem.id} size={28} />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-white">
                    Usar {applyItem.name} (×{getOwnedItemCount(state, applyItemId)})
                  </h3>
                  <p className="text-[11px] text-amber-300">
                    Consume 1 unidad · Equipo, Entrenamiento y PC
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-modal-close
                aria-label="Cerrar"
                onClick={() => setApplyItemId(null)}
                className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
              >
                ✕
              </button>
            </div>

            <div className="mt-2.5 space-y-2 overflow-y-auto pr-0.5">
              {applyCandidates.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-400">
                  No tienes ningún Pokémon en Equipo, Entrenamiento o PC que cumpla ahora los
                  requisitos para evolucionar con {applyItem.name}.
                </p>
              ) : (
                applyCandidates.map(({ pokemon, options }) => {
                  const sp = getSpeciesById(pokemon.speciesId);
                  if (!sp) return null;
                  const locLabel = teamUidSet.has(pokemon.uid)
                    ? 'Equipo'
                    : pokemon.location === 'training'
                      ? 'Entrenamiento'
                      : 'PC';
                  return (
                    <div
                      key={pokemon.uid}
                      className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={pokemon.isShiny}
                          size={36}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-xs font-bold text-white">
                            <span className="truncate">{sp.name}</span>
                            {pokemon.gender && (
                              <span
                                className={
                                  pokemon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                }
                              >
                                {pokemon.gender === 'M' ? '♂' : '♀'}
                              </span>
                            )}
                            {pokemon.isShiny && <span className="text-amber-300">✨</span>}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Nv.{pokemon.level} · {locLabel}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {options.map((opt) => (
                          <button
                            key={opt.targetSpeciesId}
                            type="button"
                            onClick={() => {
                              const toSp = getSpeciesById(opt.targetSpeciesId);
                              const evolvedOk = store.applyFreeEvolutionItem(
                                applyItemId,
                                pokemon.uid,
                                opt.targetSpeciesId,
                              );
                              if (evolvedOk && toSp) {
                                setEvolutionBanner({
                                  fromName: sp.name,
                                  fromSlug: sp.slug,
                                  toName: toSp.name,
                                  toSlug: toSp.slug,
                                  isShiny: pokemon.isShiny,
                                });
                              }
                            }}
                            className="hgss-btn hgss-btn-safari min-h-8 flex-1 px-2.5 text-[11px] font-extrabold"
                          >
                            → {opt.targetName}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal visual de evolución tras aplicar una piedra/objeto evolutivo libre */}
      {evolutionBanner && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0a0f18]/85 p-3 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label="Evolución completada"
          onClick={() => setEvolutionBanner(null)}
        >
          <div
            className="hgss-window w-full max-w-sm space-y-4 p-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[11px] font-bold tracking-wide text-amber-300 uppercase">
              ✨ ¡Evolución completada!
            </div>

            <div className="flex items-center justify-center gap-4 py-2">
              <div className="flex flex-col items-center gap-1">
                <PokemonSprite
                  slug={evolutionBanner.fromSlug}
                  name={evolutionBanner.fromName}
                  isShiny={evolutionBanner.isShiny}
                  size={64}
                />
                <span className="text-[11px] font-semibold text-slate-400">
                  {evolutionBanner.fromName}
                </span>
              </div>

              <span className="text-2xl font-extrabold text-emerald-400" aria-hidden="true">
                →
              </span>

              <div className="flex flex-col items-center gap-1">
                <PokemonSprite
                  slug={evolutionBanner.toSlug}
                  name={evolutionBanner.toName}
                  isShiny={evolutionBanner.isShiny}
                  size={72}
                />
                <span className="text-xs font-extrabold text-white">
                  {evolutionBanner.toName}
                  {evolutionBanner.isShiny ? ' ✨' : ''}
                </span>
              </div>
            </div>

            <p className="text-sm font-bold text-emerald-200">
              ¡{evolutionBanner.fromName} ha evolucionado a {evolutionBanner.toName}!
            </p>

            <button
              type="button"
              onClick={() => setEvolutionBanner(null)}
              className="hgss-btn hgss-btn-safari min-h-10 w-full text-xs font-extrabold"
            >
              ¡Genial!
            </button>
          </div>
        </div>
      )}

      <NatureMintModal
        open={mintModalOpen}
        state={state}
        store={store}
        onClose={() => setMintModalOpen(false)}
      />
    </section>
  );
}
