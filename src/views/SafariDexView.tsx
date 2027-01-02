import { useMemo, useState } from 'react';
import {
  getRegionDexProgress,
  getSpeciesRegionId,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { SPECIES_LIST } from '../data/speciesCatalog';
import {
  getObtainableMissingDexEntries,
  getSpeciesEvolutionGuide,
  type ObtainableMissingDexEntry,
} from '../engine';
import { POKEMON_TYPES, type LeagueProgressState, type PokemonType, type Species } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

type QuickFilter = 'all' | 'obtainable' | 'caught' | 'seen_only' | 'legendary';

type UnifiedDexItem =
  | { kind: 'species'; id: number; species: Species }
  | { kind: 'missing'; id: number; entry: ObtainableMissingDexEntry };

const PAGE_SIZE = 60;

interface SafariDexViewProps {
  discoveredSpeciesIds: readonly number[];
  seenSpeciesIds?: readonly number[];
  leagueProgress?: LeagueProgressState;
}

export function SafariDexView({
  discoveredSpeciesIds,
  seenSpeciesIds,
  leagueProgress,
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

  const unlockedRegions = useMemo(
    () => REGIONS.filter((r) => isRegionUnlocked(r.id, discoveredSpeciesIds, leagueProgress)),
    [discoveredSpeciesIds, leagueProgress],
  );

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

  const unifiedEntries = useMemo<UnifiedDexItem[]>(() => {
    const q = search.trim().toLowerCase();
    const items: UnifiedDexItem[] = [];

    if (quickFilter !== 'obtainable') {
      for (const species of SPECIES_LIST) {
        if (!seenSet.has(species.id)) continue;
        if (selectedRegion !== 'ALL' && getSpeciesRegionId(species) !== selectedRegion) {
          continue;
        }
        if (selectedType !== 'ALL' && !species.types.includes(selectedType)) {
          continue;
        }
        if (quickFilter === 'caught' && !caughtSet.has(species.id)) continue;
        if (quickFilter === 'seen_only' && caughtSet.has(species.id)) continue;
        if (quickFilter === 'legendary' && !species.isLegendary) continue;
        if (
          q &&
          !species.name.toLowerCase().includes(q) &&
          !String(species.id).includes(q)
        ) {
          continue;
        }
        items.push({ kind: 'species', id: species.id, species });
      }
    }

    if ((quickFilter === 'all' || quickFilter === 'obtainable') && selectedType === 'ALL') {
      for (const entry of obtainableMissingEntries) {
        if (selectedRegion !== 'ALL' && entry.regionId !== selectedRegion) continue;
        if (
          q &&
          !entry.sourceSpeciesName.toLowerCase().includes(q) &&
          !entry.hintLabel.toLowerCase().includes(q) &&
          !String(entry.speciesId).includes(q)
        ) {
          continue;
        }
        items.push({ kind: 'missing', id: entry.speciesId, entry });
      }
    }

    items.sort((a, b) => a.id - b.id);
    return items;
  }, [
    search,
    selectedRegion,
    selectedType,
    quickFilter,
    caughtSet,
    seenSet,
    obtainableMissingEntries,
  ]);

  const visibleEntries = unifiedEntries.slice(0, visibleCount);

  return (
    <section className="space-y-3">
      {/* Filtros compactos */}
      <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-2.5 sm:p-3">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          <input
            type="search"
            aria-label="Buscar por nombre o número"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Buscar nombre o #..."
            className="col-span-2 h-9 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:col-span-1"
          />

          <select
            aria-label="Filtrar por región"
            value={selectedRegion}
            onChange={(e) => {
              setSelectedRegion(e.target.value as RegionId | 'ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className="h-9 min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">Regiones ({unlockedRegions.length})</option>
            {unlockedRegions.map((r) => {
              const p = getRegionDexProgress(r.id, discoveredSpeciesIds);
              return (
                <option key={r.id} value={r.id}>
                  {r.name} ({p.discovered}/{p.total})
                </option>
              );
            })}
          </select>

          <select
            aria-label="Filtrar por tipo"
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value as PokemonType | 'ALL');
              setVisibleCount(PAGE_SIZE);
            }}
            className="h-9 min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">Tipos (18)</option>
            {POKEMON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Todos'],
              ['obtainable', `Obtenibles ? (${obtainableMissingEntries.length})`],
              ['caught', 'Capturados'],
              ['seen_only', 'Solo vistos'],
              ['legendary', 'Legendarios'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setQuickFilter(key);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition ${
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

      {selectedRegionProgress && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-white">
              {selectedRegionProgress.discovered}/{selectedRegionProgress.total} (
              {selectedRegionProgress.percent}%)
            </span>
            <span className="text-slate-400">
              {selectedRegionProgress.completed
                ? '✓ 100 %'
                : `Faltan ${selectedRegionProgress.missingSpeciesIds.length}`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-950">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${selectedRegionProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          <strong className="text-white">{visibleEntries.length}</strong> /{' '}
          <strong className="text-white">{unifiedEntries.length}</strong>
        </span>
        <div className="flex items-center gap-3">
          <span>
            Vistos: <strong className="text-sky-300">{seenSet.size}</strong>/{SPECIES_LIST.length}
          </span>
          <span>
            Capturados: <strong className="text-emerald-300">{caughtSet.size}</strong>/
            {SPECIES_LIST.length}
          </span>
        </div>
      </div>

      {visibleEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No hay especies que coincidan con este filtro.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {visibleEntries.map((item) => {
            if (item.kind === 'missing') {
              const { entry } = item;
              return (
                <article
                  key={`missing-${entry.speciesId}`}
                  className="flex min-w-0 flex-col justify-between gap-1.5 rounded-2xl border border-dashed border-amber-400/45 bg-slate-900/75 p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-slate-950 font-mono text-lg font-black text-amber-300"
                    >
                      ?
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] text-slate-400">
                          {formatSpeciesNumber(entry.speciesId)}
                        </span>
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-bold ${
                            entry.kind === 'breeding'
                              ? 'bg-indigo-500/20 text-indigo-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {entry.kind === 'breeding' ? '🥚' : '✨'}
                        </span>
                      </div>
                      <h3 className="truncate text-xs font-bold text-slate-200">???</h3>
                    </div>
                  </div>
                  <p className="border-t border-slate-800/80 pt-1.5 text-[10px] leading-snug text-slate-300">
                    {entry.hintLabel}
                  </p>
                </article>
              );
            }

            const { species } = item;
            const isCaught = caughtSet.has(species.id);
            const evoGuide = getSpeciesEvolutionGuide(
              species.id,
              discoveredSpeciesIds,
              seenSpeciesIds,
              leagueProgress,
            );
            return (
              <article
                key={species.id}
                className={`flex min-w-0 flex-col justify-between gap-1.5 rounded-2xl border p-2.5 transition ${
                  isCaught
                    ? 'border-emerald-500/35 bg-slate-900/85'
                    : 'border-amber-500/35 bg-slate-900/70'
                }`}
              >
                <div className="flex items-start gap-2">
                  <PokemonSprite slug={species.slug} name={species.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-slate-400">
                        {formatSpeciesNumber(species.id)}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${
                          isCaught
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                        title={isCaught ? 'Capturado' : 'Solo visto'}
                      >
                        {isCaught ? '✓' : '👁️'}
                      </span>
                    </div>
                    <h2 className="truncate text-xs font-bold text-white">{species.name}</h2>
                    <div className="mt-0.5 flex items-center gap-1">
                      {species.types.map((t) => (
                        <TypeIcon key={t} type={t} size={13} decorative={false} />
                      ))}
                    </div>
                  </div>
                </div>

                {evoGuide.length > 0 && (
                  <ul className="space-y-0.5 border-t border-slate-800/80 pt-1.5 text-[10px]">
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
                          className="flex items-center justify-between gap-1"
                        >
                          <span
                            className={`truncate ${
                              entry.isRevealed
                                ? 'font-semibold text-slate-100'
                                : 'font-mono font-semibold text-slate-500'
                            }`}
                          >
                            → {entry.isRevealed ? entry.targetName : '???'}
                          </span>
                          <span
                            className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-medium ${badgeTone}`}
                          >
                            {entry.methodLabel}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}

      {visibleCount < unifiedEntries.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Cargar más ({unifiedEntries.length - visibleCount} restantes)
          </button>
        </div>
      )}
    </section>
  );
}
