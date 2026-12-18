import { useMemo, useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  MAX_BREEDERS_PER_SPECIES,
  findValidBreedingPairs,
  getSpeciesBreedingConfig,
} from '../engine';
import { POKEMON_TYPES, type PokemonInstance, type PokemonType, type SaveState } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

interface PcHubViewProps {
  state: SaveState;
  onSelectFamily: (familyId: number) => void;
}

type HubQuickFilter = 'all' | 'breeding' | 'evaluation' | 'pending' | 'shiny';

interface FamilyGroupSummary {
  familyId: number;
  baseName: string;
  baseSlug: string;
  types: readonly PokemonType[];
  totalCount: number;
  breederCount: number;
  validPairsCount: number;
  evaluationCount: number;
  habitatCount: number;
  pcCount: number;
  pendingEvoCount: number;
  hasShiny: boolean;
  autoRelease: boolean;
}

export function PcHubView({ state, onSelectFamily }: PcHubViewProps) {
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<HubQuickFilter>('all');

  const families = useMemo<FamilyGroupSummary[]>(() => {
    const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
    const familyIds = new Set<number>();

    for (const mon of state.pokemon) {
      const sp = getSpeciesById(mon.speciesId);
      if (sp) familyIds.add(sp.baseStageId);
    }

    const result: FamilyGroupSummary[] = [];

    for (const familyId of familyIds) {
      const baseSpecies = getSpeciesById(familyId);
      if (!baseSpecies) continue;

      const config = getSpeciesBreedingConfig(state, familyId);
      const breeders = config.breederUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));
      const validPairs = findValidBreedingPairs(breeders);

      let evaluationCount = 0;
      let habitatCount = 0;
      let pcCount = 0;
      let pendingEvoCount = 0;
      let hasShiny = breeders.some((b) => b.isShiny);

      for (const mon of state.pokemon) {
        const sp = getSpeciesById(mon.speciesId);
        if (sp?.baseStageId !== familyId) continue;
        if (mon.isShiny) hasShiny = true;
        if (mon.pendingEvolution) pendingEvoCount += 1;
        if (mon.location === 'evaluation') evaluationCount += 1;
        else if (mon.location === 'habitat') habitatCount += 1;
        else if (mon.location === 'pc') pcCount += 1;
      }

      const ownCount = state.pokemon.filter((p) => {
        const sp = getSpeciesById(p.speciesId);
        return sp?.baseStageId === familyId;
      }).length;

      result.push({
        familyId,
        baseName: baseSpecies.name,
        baseSlug: baseSpecies.slug,
        types: baseSpecies.types,
        totalCount: ownCount,
        breederCount: breeders.length,
        validPairsCount: validPairs.length,
        evaluationCount,
        habitatCount,
        pcCount,
        pendingEvoCount,
        hasShiny,
        autoRelease: config.autoRelease,
      });
    }

    return result.sort((a, b) => {
      if (b.pendingEvoCount !== a.pendingEvoCount) return b.pendingEvoCount - a.pendingEvoCount;
      if (b.evaluationCount !== a.evaluationCount) return b.evaluationCount - a.evaluationCount;
      return a.familyId - b.familyId;
    });
  }, [state]);

  const filteredFamilies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return families.filter((f) => {
      if (selectedType !== 'ALL' && !f.types.includes(selectedType)) return false;
      if (quickFilter === 'breeding' && f.breederCount === 0) return false;
      if (quickFilter === 'evaluation' && f.evaluationCount === 0) return false;
      if (quickFilter === 'pending' && f.pendingEvoCount === 0) return false;
      if (quickFilter === 'shiny' && !f.hasShiny) return false;
      if (!q) return true;
      return f.baseName.toLowerCase().includes(q) || String(f.familyId).includes(q);
    });
  }, [families, search, selectedType, quickFilter]);

  const pendingFamilies = families.filter((f) => f.pendingEvoCount > 0);

  return (
    <section className="space-y-4">
      {pendingFamilies.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/30 px-4 py-3">
          <p className="text-xs font-semibold text-fuchsia-200">
            ✨ Tienes evoluciones ramificadas esperando decisión manual en{' '}
            {pendingFamilies.map((f) => f.baseName).join(', ')}.
          </p>
          <button
            type="button"
            onClick={() => onSelectFamily(pendingFamilies[0].familyId)}
            className="min-h-11 rounded-xl bg-fuchsia-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-fuchsia-300"
          >
            Elegir evolución
          </button>
        </div>
      )}

      {/* Filtros estilo HOME */}
      <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Buscar familia o ID
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ej. Caterpie, Eevee, Ditto..."
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
          Filtrar por tipo
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as PokemonType | 'ALL')}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">Todos los tipos</option>
            {POKEMON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-300">Vista rápida</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Todas'],
                ['breeding', 'Con Cría'],
                ['evaluation', 'Evaluación'],
                ['pending', 'Evolución'],
                ['shiny', 'Shiny'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQuickFilter(key)}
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

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          <strong className="text-white">{filteredFamilies.length}</strong> familias ·{' '}
          <strong className="text-white">{state.pokemon.length}</strong> ejemplares totales
        </span>
        <span>Toca una familia para gestionar Cría y Evaluación</span>
      </div>

      {filteredFamilies.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No hay familias que coincidan con el filtro actual.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFamilies.map((fam) => (
            <button
              key={fam.familyId}
              type="button"
              onClick={() => onSelectFamily(fam.familyId)}
              className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-left transition hover:border-emerald-500/50 hover:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <PokemonSprite
                    slug={fam.baseSlug}
                    name={fam.baseName}
                    isShiny={fam.hasShiny}
                    size={56}
                  />
                  <div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatSpeciesNumber(fam.familyId)}
                    </span>
                    <h3 className="text-sm font-bold text-white">{fam.baseName}</h3>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {fam.types.map((t) => (
                        <TypeBadge key={t} type={t} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-white">
                    ×{fam.totalCount}
                  </span>
                  {fam.pendingEvoCount > 0 && (
                    <span className="rounded-md bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                      ✨ Evo
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 border-t border-slate-800/90 pt-2.5 text-center text-[11px]">
                <div className="rounded-lg bg-slate-950/70 py-1">
                  <div className="text-slate-500">Cría</div>
                  <div
                    className={`font-bold ${
                      fam.validPairsCount > 0 ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {fam.breederCount}/{MAX_BREEDERS_PER_SPECIES}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 py-1">
                  <div className="text-slate-500">Eval.</div>
                  <div
                    className={`font-bold ${
                      fam.evaluationCount > 0 ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    {fam.evaluationCount}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 py-1">
                  <div className="text-slate-500">Hábitat</div>
                  <div className="font-bold text-sky-300">{fam.habitatCount}</div>
                </div>
                <div className="rounded-lg bg-slate-950/70 py-1">
                  <div className="text-slate-500">PC</div>
                  <div className="font-bold text-slate-300">{fam.pcCount}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
