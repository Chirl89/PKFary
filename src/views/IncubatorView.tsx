import { getSpeciesById } from '../data/speciesCatalog';
import {
  EGG_SHOP_MANUAL_REFRESH_COST,
  getInventoryCount,
  getMaxIncubators,
} from '../engine';
import type { GameStore, RecentHatchEvent } from '../store/gameStore';
import type { GrowthTier, SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { EggGraphic } from '../components/EggGraphic';
import { PokemonSprite } from '../components/PokemonSprite';

interface IncubatorViewProps {
  state: SaveState;
  recentHatches: RecentHatchEvent[];
  store: GameStore;
}

const TIER_LABEL: Readonly<Record<GrowthTier, string>> = {
  fast: 'Común',
  normal: 'Estándar',
  slow: 'Raro',
  special: 'Especial',
  legendary: 'Legendario',
};

export function IncubatorView({
  state,
  recentHatches,
  store,
}: IncubatorViewProps) {
  const maxIncubators = getMaxIncubators(state);
  const slots = Array.from({ length: maxIncubators }, (_, i) => state.eggs[i] ?? null);
  const queuedEggs = state.eggs.slice(maxIncubators);
  const tonicStock = getInventoryCount(state, 'incubator_tonic');
  const discoveredSet = new Set(state.discoveredSpeciesIds);
  const eggShop = state.eggShop;
  const incubatorsFull = state.eggs.length >= maxIncubators;

  return (
    <section className="space-y-6">
      {/* Tienda / Refugio de Huevos estilo PokéFarm Q */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">🥚 Tienda de Huevos</h2>
            <p className="text-xs text-slate-400">
              Compra huevos para tus incubadoras. Si aún no has descubierto la especie, solo verás
              los colores del cascarón (deduce su tipo como en PokéFarm Q).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {eggShop && (
              <span className="rounded-xl bg-slate-950/80 px-3 py-1.5 font-mono text-[11px] text-slate-300">
                Renueva en {formatDuration(eggShop.refreshSecondsRemaining)}
              </span>
            )}
            <button
              type="button"
              disabled={state.money < EGG_SHOP_MANUAL_REFRESH_COST}
              onClick={store.refreshEggShop}
              className="min-h-11 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500"
            >
              🔄 Renovar ({formatMoney(EGG_SHOP_MANUAL_REFRESH_COST)})
            </button>
          </div>
        </div>

        {eggShop && eggShop.offers.length > 0 ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {eggShop.offers.map((offer) => {
              const isKnown = discoveredSet.has(offer.speciesId);
              const species = getSpeciesById(offer.speciesId);
              const canAfford =
                state.money >= offer.priceMoney &&
                state.specialPoints >= offer.priceSpecialPoints;
              const disabled = offer.purchased || incubatorsFull || !canAfford;

              return (
                <article
                  key={offer.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${
                    offer.purchased
                      ? 'border-slate-800/60 bg-slate-950/40 opacity-55'
                      : isKnown
                        ? 'border-slate-700 bg-slate-950/75'
                        : 'border-indigo-500/35 bg-indigo-950/20'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900/90">
                      <EggGraphic
                        primaryType={offer.primaryType}
                        secondaryType={offer.secondaryType}
                        size={46}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-xs font-bold text-white">
                        {isKnown
                          ? `Huevo de ${species?.name ?? `#${offer.speciesId}`}`
                          : 'Huevo Misterioso'}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          {TIER_LABEL[offer.tier]}
                        </span>
                        {!isKnown && (
                          <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                            No descubierto
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => store.buyEggFromShop(offer.id)}
                    className="min-h-11 shrink-0 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {offer.purchased
                      ? 'Comprado'
                      : incubatorsFull
                        ? 'Lleno'
                        : formatMoney(offer.priceMoney)}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Cargando existencias de la tienda...</p>
        )}
      </div>

      {/* Zona de Incubadoras */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Zona de Incubadoras</h2>
            <p className="text-xs text-slate-400">
              {state.eggs.length} huevos en total · {Math.min(state.eggs.length, maxIncubators)}/
              {maxIncubators} incubadoras activas
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={tonicStock <= 0 || state.eggs.length === 0}
              onClick={store.applyIncubatorTonic}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3.5 text-xs font-bold text-purple-200 transition hover:bg-purple-500/25 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500"
            >
              <span>🧪 Tónico Incubador (-2 min)</span>
              <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px]">
                ×{tonicStock}
              </span>
            </button>
            {queuedEggs.length > 0 && (
              <span className="rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200">
                +{queuedEggs.length} en espera
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((egg, index) => {
            if (!egg) {
              return (
                <div
                  key={`empty-${index}`}
                  className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-4 text-center"
                >
                  <span className="text-2xl opacity-40" aria-hidden="true">
                    🥚
                  </span>
                  <p className="mt-2 text-xs font-semibold text-slate-400">
                    Incubadora #{index + 1} libre
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Compra un huevo en la tienda superior o asigna una pareja en etapa final en el PC Hub.
                  </p>
                </div>
              );
            }

            const species = getSpeciesById(egg.speciesId);
            const isKnown = discoveredSet.has(egg.speciesId);
            const inheritedBranch =
              isKnown && egg.inheritedBranchId
                ? getSpeciesById(egg.inheritedBranchId)
                : undefined;
            const progressPct =
              egg.totalTicks > 0
                ? Math.max(
                    0,
                    Math.min(100, ((egg.totalTicks - egg.ticksRemaining) / egg.totalTicks) * 100),
                  )
                : 100;

            return (
              <article
                key={egg.uid}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
                  egg.isLegendary
                    ? 'border-fuchsia-500/50 bg-fuchsia-950/20'
                    : 'border-slate-800 bg-slate-900/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950/80">
                      {species ? (
                        <EggGraphic
                          primaryType={species.types[0]}
                          secondaryType={species.types[1] ?? null}
                          size={48}
                        />
                      ) : (
                        <span className="text-2xl">🥚</span>
                      )}
                      {isKnown && species && (
                        <div className="absolute -right-1.5 -bottom-1.5 rounded-full border border-slate-700 bg-slate-900 p-0.5">
                          <PokemonSprite
                            slug={species.slug}
                            name={species.name}
                            isShiny={false}
                            size={22}
                          />
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {isKnown
                          ? `Huevo de ${species?.name ?? `#${egg.speciesId}`}`
                          : 'Huevo Misterioso'}
                      </h3>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            egg.source === 'shop'
                              ? 'bg-amber-500/20 text-amber-200'
                              : egg.source === 'visitor_gift'
                                ? 'bg-sky-500/20 text-sky-200'
                                : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          {egg.source === 'shop'
                            ? 'Tienda'
                            : egg.source === 'visitor_gift'
                              ? 'Regalo'
                              : 'Cría Safari'}
                        </span>
                        {egg.isLegendary && (
                          <span className="rounded-md bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                            ♛ Legendario
                          </span>
                        )}
                        {inheritedBranch && (
                          <span className="rounded-md bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                            Rama → {inheritedBranch.name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Eclosión en</span>
                    <span className="font-mono font-bold text-amber-300">
                      {formatDuration(egg.ticksRemaining)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-950">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Registro reciente de eclosiones */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <h3 className="text-sm font-bold text-white">Eclosiones recientes</h3>
        {recentHatches.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            Cuando eclosionen huevos durante esta sesión o tras progreso offline, aparecerán aquí con su destino (Hábitat, Evaluación o Suelta automática).
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {recentHatches.map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-white">
                  {ev.speciesName}{' '}
                  {ev.isShiny && <span className="text-amber-300">★ Shiny</span>}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    ev.outcome === 'habitat'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : ev.outcome === 'released'
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-sky-500/20 text-sky-200'
                  }`}
                >
                  {ev.outcome === 'habitat'
                    ? '→ Hábitat destino'
                    : ev.outcome === 'released'
                      ? '→ Suelta auto'
                      : '→ Evaluación'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
