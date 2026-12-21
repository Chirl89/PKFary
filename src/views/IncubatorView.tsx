import { useMemo, useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import { getBreedingEggs } from '../engine';
import type { GameStore, RecentHatchEvent } from '../store/gameStore';
import type { Egg, SaveState } from '../types';
import { formatDuration } from '../utils/formatters';
import { EggGraphic } from '../components/EggGraphic';
import { PokemonSprite } from '../components/PokemonSprite';

interface IncubatorViewProps {
  state: SaveState;
  recentHatches: RecentHatchEvent[];
  store: GameStore;
}

const BREEDING_PAGE_SIZE = 24;

interface EggCardProps {
  egg: Egg;
  isKnown: boolean;
}

function EggCard({ egg, isKnown }: EggCardProps) {
  const species = getSpeciesById(egg.speciesId);
  const inheritedBranch =
    isKnown && egg.inheritedBranchId ? getSpeciesById(egg.inheritedBranchId) : undefined;
  const progressPct =
    egg.totalTicks > 0
      ? Math.max(
          0,
          Math.min(100, ((egg.totalTicks - egg.ticksRemaining) / egg.totalTicks) * 100),
        )
      : 100;

  return (
    <article
      className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
        egg.isLegendary
          ? 'border-fuchsia-500/50 bg-fuchsia-950/20'
          : 'border-slate-800 bg-slate-900/80'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-950/80">
            {species ? (
              <EggGraphic
                primaryType={species.types[0]}
                secondaryType={species.types[1] ?? null}
                speciesId={egg.speciesId}
                isLegendary={egg.isLegendary}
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
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-white">
              {isKnown
                ? `Huevo de ${species?.name ?? `#${egg.speciesId}`}`
                : 'Huevo Misterioso'}
            </h3>
            <div className="mt-1 flex flex-wrap gap-1">
              <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                Nido de Cría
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
}

export function IncubatorView({
  state,
  recentHatches,
}: IncubatorViewProps) {
  const [breedingSearch, setBreedingSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(BREEDING_PAGE_SIZE);

  const breedingEggs = useMemo(() => {
    const sorted = [...getBreedingEggs(state)].sort(
      (a, b) => a.ticksRemaining - b.ticksRemaining,
    );
    const query = breedingSearch.trim().toLowerCase();
    if (!query) return sorted;
    return sorted.filter((egg) => {
      const sp = getSpeciesById(egg.speciesId);
      const branch = egg.inheritedBranchId
        ? getSpeciesById(egg.inheritedBranchId)
        : undefined;
      return (
        sp?.name.toLowerCase().includes(query) ||
        branch?.name.toLowerCase().includes(query) ||
        String(egg.speciesId).includes(query)
      );
    });
  }, [state, breedingSearch]);

  const visibleBreedingEggs = breedingEggs.slice(0, visibleCount);
  const discoveredSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );

  return (
    <section className="space-y-6">
      {/* 1. Nidos de Cría (1 incubadora dedicada por línea evolutiva final) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              🥚 Nidos de Cría ({breedingEggs.length})
            </h2>
            <p className="text-xs text-slate-400">
              Cada línea evolutiva incuba su propio huevo en paralelo. Mientras incuba, su pareja
              pausa la cría al 0 % hasta que eclosione.
            </p>
          </div>
          {getBreedingEggs(state).length > 6 && (
            <input
              type="search"
              value={breedingSearch}
              onChange={(e) => {
                setBreedingSearch(e.target.value);
                setVisibleCount(BREEDING_PAGE_SIZE);
              }}
              placeholder="Filtrar huevo por especie..."
              className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          )}
        </div>

        {visibleBreedingEggs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center">
            <p className="text-xs font-semibold text-slate-400">
              {breedingSearch.trim()
                ? 'No hay huevos de cría que coincidan con la búsqueda.'
                : 'No hay huevos de cría incubándose ahora mismo.'}
            </p>
            {!breedingSearch.trim() && (
              <p className="mt-1 text-[11px] text-slate-500">
                Asigna una pareja en etapa final en el PC Hub para que críen e incuben su propio
                huevo.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleBreedingEggs.map((egg) => (
                <EggCard
                  key={egg.uid}
                  egg={egg}
                  isKnown={discoveredSet.has(egg.speciesId)}
                />
              ))}
            </div>

            {breedingEggs.length > visibleCount && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + BREEDING_PAGE_SIZE)}
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-4 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                >
                  Mostrar más ({breedingEggs.length - visibleCount} restantes)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* 2. Registro reciente de eclosiones */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <h3 className="text-sm font-bold text-white">Eclosiones recientes</h3>
        {recentHatches.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            Cuando eclosionen huevos durante esta sesión o tras progreso offline, aparecerán aquí
            con su destino (PC, Hábitat destino o Suelta automática).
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
                      : '→ PC'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
