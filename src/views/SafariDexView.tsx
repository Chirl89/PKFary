import { useMemo, useState } from 'react';
import {
  getRegionDexProgress,
  getSpeciesRegionId,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { SPECIES_LIST } from '../data/speciesCatalog';
import {
  getObtainableMissingDexEntries,
  getSpeciesEvolutionGuide,
  type ObtainableMissingDexEntry,
} from '../engine';
import { POKEMON_TYPES, type PokemonType } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

type QuickFilter =
  | 'all'
  | 'obtainable'
  | 'caught'
  | 'seen_only'
  | 'legendary'
  | 'regional';

const PAGE_SIZE = 60;

interface SafariDexViewProps {
  discoveredSpeciesIds: readonly number[];
  seenSpeciesIds?: readonly number[];
}

export function SafariDexView({
  discoveredSpeciesIds,
  seenSpeciesIds,
}: SafariDexViewProps) {
  const [search, setSearch] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<RegionId | 'ALL'>('ALL');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const caughtSet = useMemo(
    () => new Set(discoveredSpeciesIds),
    [discoveredSpeciesIds],
  );

  const seenSet = useMemo(() => {
    const set = new Set(discoveredSpeciesIds);
    if (seenSpeciesIds) {
      for (const id of seenSpeciesIds) {
        set.add(id);
      }
    }
    return set;
  }, [discoveredSpeciesIds, seenSpeciesIds]);

  const selectedRegionProgress = useMemo(
    () =>
      selectedRegion === 'ALL'
        ? null
        : getRegionDexProgress(selectedRegion, discoveredSpeciesIds),
    [selectedRegion, discoveredSpeciesIds],
  );

  const obtainableMissingEntries = useMemo(
    () => getObtainableMissingDexEntries(discoveredSpeciesIds, seenSpeciesIds),
    [discoveredSpeciesIds, seenSpeciesIds],
  );

  const filteredObtainableMissing = useMemo<ObtainableMissingDexEntry[]>(() => {
    if (quickFilter !== 'all' && quickFilter !== 'obtainable') return [];
    if (selectedType !== 'ALL') return []; // No filtrar `?` por tipo para no revelar spoilers de tipo
    const q = search.trim().toLowerCase();
    return obtainableMissingEntries.filter((entry) => {
      if (selectedRegion !== 'ALL' && entry.regionId !== selectedRegion) return false;
      if (!q) return true;
      return (
        entry.sourceSpeciesName.toLowerCase().includes(q) ||
        entry.hintLabel.toLowerCase().includes(q) ||
        String(entry.speciesId).includes(q)
      );
    });
  }, [obtainableMissingEntries, quickFilter, selectedType, selectedRegion, search]);

  const filteredSpecies = useMemo(() => {
    if (quickFilter === 'obtainable') return [];
    const q = search.trim().toLowerCase();
    return SPECIES_LIST.filter((species) => {
      // Nunca mostrar especies no vistas ni capturadas (cero spoilers)
      if (!seenSet.has(species.id)) return false;

      if (selectedRegion !== 'ALL' && getSpeciesRegionId(species) !== selectedRegion) {
        return false;
      }
      if (selectedType !== 'ALL' && !species.types.includes(selectedType)) {
        return false;
      }
      if (quickFilter === 'caught' && !caughtSet.has(species.id)) return false;
      if (quickFilter === 'seen_only' && caughtSet.has(species.id)) return false;
      if (quickFilter === 'regional' && !species.isRegionalForm) return false;
      if (quickFilter === 'legendary' && !species.isLegendary) return false;

      if (!q) return true;
      return (
        species.name.toLowerCase().includes(q) ||
        String(species.id).includes(q)
      );
    });
  }, [search, selectedRegion, selectedType, quickFilter, caughtSet, seenSet]);

  const visibleSpecies = filteredSpecies.slice(0, visibleCount);

  return (
    <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Buscar por nombre o ID
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Ej. Butterfree, 12..."
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Filtrar por región
          <select
            value={selectedRegion}
            onChange={(e) => {
              setSelectedRegion(e.target.value as RegionId | 'ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">Todas las regiones (9)</option>
            {REGIONS.map((r) => {
              const p = getRegionDexProgress(r.id, discoveredSpeciesIds);
              return (
                <option key={r.id} value={r.id}>
                  {r.name} ({p.discovered}/{p.total})
                </option>
              );
            })}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Filtrar por tipo
          <select
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value as PokemonType | 'ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">Todos los tipos (18)</option>
            {POKEMON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-300">Filtros rápidos</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Todos'],
                ['obtainable', `Obtenibles ? (${obtainableMissingEntries.length})`],
                ['caught', 'Capturados'],
                ['seen_only', 'Solo vistos'],
                ['legendary', 'Legendarios'],
                ['regional', '10000+'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setQuickFilter(key);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-10 rounded-xl px-2.5 text-xs font-semibold transition ${
                  quickFilter === key
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedRegionProgress && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              Progreso regional: {selectedRegionProgress.discovered}/
              {selectedRegionProgress.total} ({selectedRegionProgress.percent}%)
            </span>
            <span className="text-slate-400">
              {selectedRegionProgress.completed
                ? '✓ Región completada al 100 %'
                : `Faltan ${selectedRegionProgress.missingSpeciesIds.length}`}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-950">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${selectedRegionProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Mostrando <strong className="text-white">{visibleSpecies.length}</strong> de{' '}
          <strong className="text-white">{filteredSpecies.length}</strong> registradas
        </span>
        <div className="flex items-center gap-3">
          <span>
            Vistos: <strong className="text-sky-300">{seenSet.size}</strong>/{SPECIES_LIST.length}
          </span>
          <span>
            Capturados: <strong className="text-emerald-300">{caughtSet.size}</strong>/{SPECIES_LIST.length}
          </span>
        </div>
      </div>

      {filteredObtainableMissing.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-extrabold tracking-wide text-amber-300 uppercase">
            ❓ Obtenibles por evolución o cría ({filteredObtainableMissing.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredObtainableMissing.map((entry) => (
              <article
                key={`missing-${entry.speciesId}`}
                className="flex flex-col gap-2 rounded-2xl border border-dashed border-amber-400/45 bg-slate-900/75 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-slate-950 font-mono text-2xl font-black text-amber-300"
                    >
                      ?
                    </div>
                    <div>
                      <span className="font-mono text-xs text-slate-400">
                        {formatSpeciesNumber(entry.speciesId)}
                      </span>
                      <h3 className="text-sm font-bold text-slate-200">???</h3>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                      entry.kind === 'breeding'
                        ? 'bg-indigo-500/20 text-indigo-200'
                        : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {entry.kind === 'breeding' ? '🥚 Cría' : '✨ Evolución'}
                  </span>
                </div>
                <p className="border-t border-slate-800/80 pt-2 text-[11px] leading-relaxed text-slate-300">
                  {entry.hintLabel}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {visibleSpecies.length === 0 && filteredObtainableMissing.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No hay especies registradas que coincidan con este filtro.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Explora expediciones y captura Pokémon para ir completando tu SafariDex.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSpecies.map((species) => {
            const isCaught = caughtSet.has(species.id);
            const evoGuide = getSpeciesEvolutionGuide(
              species.id,
              discoveredSpeciesIds,
              seenSpeciesIds,
            );
            return (
              <article
                key={species.id}
                className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition ${
                  isCaught
                    ? 'border-emerald-500/35 bg-slate-900/85'
                    : 'border-amber-500/35 bg-slate-900/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <PokemonSprite slug={species.slug} name={species.name} size={56} />
                    <div>
                      <span className="font-mono text-xs text-slate-400">
                        {formatSpeciesNumber(species.id)}
                      </span>
                      <h2 className="text-sm font-bold text-white">{species.name}</h2>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {species.types.map((t) => (
                          <TypeBadge key={t} type={t} />
                        ))}
                      </div>
                    </div>
                  </div>

                  {isCaught ? (
                    <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      ✓ Capturado
                    </span>
                  ) : (
                    <span className="rounded-lg bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                      👁️ Visto
                    </span>
                  )}
                </div>

                {/* Guía evolutiva sin spoilers */}
                <div className="border-t border-slate-800/80 pt-2 text-[11px]">
                  {evoGuide.length === 0 ? (
                    <span className="text-slate-500">Etapa evolutiva final</span>
                  ) : (
                    <div className="space-y-1">
                      <span className="font-semibold text-slate-400">Evoluciona a:</span>
                      <ul className="space-y-1">
                        {evoGuide.map((entry) => {
                          const badgeTone =
                            entry.methodKind === 'item'
                              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                              : entry.methodKind === 'habitat'
                                ? 'border-indigo-500/35 bg-indigo-500/10 text-indigo-200'
                                : entry.methodKind === 'time' ||
                                    entry.methodKind === 'gender_random'
                                  ? 'border-fuchsia-500/35 bg-fuchsia-500/10 text-fuchsia-200'
                                  : 'border-slate-700 bg-slate-950/80 text-slate-300';
                          return (
                            <li
                              key={`${species.id}-${entry.targetSpeciesId}-${entry.methodLabel}`}
                              className="flex flex-wrap items-center justify-between gap-1.5"
                            >
                              <span
                                className={
                                  entry.isRevealed
                                    ? 'font-semibold text-slate-100'
                                    : 'font-mono font-semibold text-slate-500'
                                }
                              >
                                → {entry.isRevealed ? entry.targetName : '???'}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${badgeTone}`}
                              >
                                {entry.methodLabel}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {visibleCount < filteredSpecies.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Cargar más ({filteredSpecies.length - visibleCount} restantes)
          </button>
        </div>
      )}
    </section>
  );
}
