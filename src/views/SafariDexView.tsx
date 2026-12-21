import { useMemo, useState } from 'react';
import {
  getRegionDexProgress,
  getSpeciesRegionId,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { SPECIES_LIST } from '../data/speciesCatalog';
import { POKEMON_TYPES, type PokemonType } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

type QuickFilter =
  | 'all'
  | 'discovered'
  | 'missing'
  | 'final'
  | 'branched'
  | 'regional'
  | 'legendary'
  | 'ditto';

const PAGE_SIZE = 60;

interface SafariDexViewProps {
  discoveredSpeciesIds: readonly number[];
}

export function SafariDexView({ discoveredSpeciesIds }: SafariDexViewProps) {
  const [search, setSearch] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<RegionId | 'ALL'>('ALL');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const discoveredSet = useMemo(
    () => new Set(discoveredSpeciesIds),
    [discoveredSpeciesIds],
  );

  const selectedRegionProgress = useMemo(
    () =>
      selectedRegion === 'ALL'
        ? null
        : getRegionDexProgress(selectedRegion, discoveredSpeciesIds),
    [selectedRegion, discoveredSpeciesIds],
  );

  const filteredSpecies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SPECIES_LIST.filter((species) => {
      if (selectedRegion !== 'ALL' && getSpeciesRegionId(species) !== selectedRegion) {
        return false;
      }
      if (selectedType !== 'ALL' && !species.types.includes(selectedType)) {
        return false;
      }
      if (quickFilter === 'discovered' && !discoveredSet.has(species.id)) return false;
      if (quickFilter === 'missing' && discoveredSet.has(species.id)) return false;
      if (quickFilter === 'final' && !species.isFinalStage) return false;
      if (quickFilter === 'branched' && !species.isBranchedEvolution) return false;
      if (quickFilter === 'regional' && !species.isRegionalForm) return false;
      if (quickFilter === 'legendary' && !species.isLegendary) return false;
      if (quickFilter === 'ditto' && !species.isDitto) return false;

      if (!q) return true;
      return (
        species.name.toLowerCase().includes(q) ||
        String(species.id).includes(q) ||
        species.abilities.some((ab) => ab.toLowerCase().includes(q))
      );
    });
  }, [search, selectedRegion, selectedType, quickFilter, discoveredSet]);

  const visibleSpecies = filteredSpecies.slice(0, visibleCount);

  return (
    <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Buscar por nombre, ID o habilidad
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Ej. Eevee, 132, 10000..."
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
                ['discovered', 'Vistos'],
                ['missing', 'Faltan'],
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

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          Mostrando <strong className="text-white">{visibleSpecies.length}</strong> de{' '}
          <strong className="text-white">{filteredSpecies.length}</strong> especies
        </span>
        <span>
          Descubiertas:{' '}
          <strong className="text-emerald-300">{discoveredSet.size}</strong>/
          {SPECIES_LIST.length}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleSpecies.map((species) => {
          const isDiscovered = discoveredSet.has(species.id);
          return (
            <article
              key={species.id}
              className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition ${
                isDiscovered
                  ? 'border-emerald-500/35 bg-slate-900/85'
                  : 'border-slate-800 bg-slate-900/70'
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

                {isDiscovered ? (
                  <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    ✓ Visto
                  </span>
                ) : (
                  <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                    {species.hasGender ? '♂/♀' : 'Sin género'}
                  </span>
                )}
              </div>

              <div className="space-y-1 border-t border-slate-800/90 pt-2 text-xs text-slate-300">
                <div>
                  <span className="text-amber-300">★ Naturalezas:</span>{' '}
                  {species.bestNatures.join(', ')}
                </div>
                <div>
                  <span className="text-amber-300">★ Habilidad:</span>{' '}
                  {species.bestAbilities.length > 0 ? species.bestAbilities.join(', ') : '—'}
                </div>
              </div>
            </article>
          );
        })}
      </div>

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
