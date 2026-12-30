import { useMemo, useState } from 'react';
import {
  getSearchableSpeciesForGroup,
  getSpeciesById,
  isUnbranchedPreEvoGroup,
} from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  getDisplaySpeciesForGroup,
  getFamilyMissingDexInfo,
  getGroupActiveBreedingZones,
  getPokemonGroupId,
  isPerfectPokemon,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import { POKEMON_TYPES, type HabitatId, type PokemonType, type SaveState } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { BulkSendToHabitatModal } from '../components/BulkSendToHabitatModal';
import { PokemonSprite } from '../components/PokemonSprite';
import { FavoriteHeartIcon, PcBoxIcon, SparkleIcon } from '../components/PixelIcons';
import { SendFamilyToBreedingModal } from '../components/SendFamilyToBreedingModal';
import { TypeBadge } from '../components/TypeBadge';

interface PcHubViewProps {
  state: SaveState;
  store: GameStore;
  onSelectFamily: (groupId: number) => void;
  onNavigateToBreedingZone: (habitatId: HabitatId, zoneId: string) => void;
}

type PcQuickFilter =
  | 'all'
  | 'favorites'
  | 'missing_dex'
  | 'in_pc'
  | 'breeding'
  | 'no_pair'
  | 'perfect'
  | 'shiny';
type PcSortOption = 'pokedex' | 'name' | 'score' | 'count';

interface PcGroupSummary {
  groupId: number;
  displaySpeciesId: number;
  name: string;
  slug: string;
  types: readonly PokemonType[];
  searchTokens: readonly string[];
  isUnbranched: boolean;
  pcCount: number;
  breedingZoneCount: number;
  activeZonesCount: number;
  hasActivePair: boolean;
  habitatCount: number;
  pendingEvoCount: number;
  missingDexCount: number;
  missingPair: boolean;
  missingGender: 'M' | 'F' | null;
  hasFavorite: boolean;
  hasShiny: boolean;
  perfectCount: number;
  bestScore: number;
}

export function PcHubView({
  state,
  store,
  onSelectFamily,
  onNavigateToBreedingZone,
}: PcHubViewProps) {
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<PcQuickFilter>('all');
  const [sortBy, setSortBy] = useState<PcSortOption>('pokedex');
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [sendToBreedingGroupId, setSendToBreedingGroupId] = useState<number | null>(null);

  const groups = useMemo<PcGroupSummary[]>(() => {
    const groupIds = new Set<number>();
    for (const mon of state.pokemon) {
      groupIds.add(getPokemonGroupId(mon));
    }

    const result: PcGroupSummary[] = [];

    for (const groupId of groupIds) {
      const groupSpecies = getSpeciesById(groupId);
      if (!groupSpecies) continue;

      const isUnbranched = isUnbranchedPreEvoGroup(groupId);
      const activeZones = getGroupActiveBreedingZones(state, groupId);
      const hasActivePair = activeZones.some((z) => z.hasValidPair);

      let pcCount = 0;
      let breedingZoneCount = 0;
      let habitatCount = 0;
      let pendingEvoCount = 0;
      let hasFavorite = false;
      let hasShiny = false;
      let perfectCount = 0;
      let bestScore = 0;
      let hasOwnedMale = false;
      let hasOwnedFemale = false;

      for (const mon of state.pokemon) {
        if (getPokemonGroupId(mon) !== groupId) continue;
        if (mon.gender === 'M') hasOwnedMale = true;
        if (mon.gender === 'F') hasOwnedFemale = true;
        if (mon.pendingEvolution) pendingEvoCount += 1;

        if (mon.location === 'habitat') {
          habitatCount += 1;
        } else if (mon.location === 'breeding' || Boolean(mon.breedingZoneId)) {
          breedingZoneCount += 1;
          if (mon.isFavorite) hasFavorite = true;
          if (mon.isShiny) hasShiny = true;
          if (isPerfectPokemon(mon)) perfectCount += 1;
          const sc = calculateGeneticScore(mon);
          if (sc > bestScore) bestScore = sc;
        } else {
          pcCount += 1;
          if (mon.isFavorite) hasFavorite = true;
          if (mon.isShiny) hasShiny = true;
          if (isPerfectPokemon(mon)) perfectCount += 1;
          const sc = calculateGeneticScore(mon);
          if (sc > bestScore) bestScore = sc;
        }
      }

      // Ocultar del PC las especies que solo existen exhibidas en hábitats
      if (pcCount === 0 && breedingZoneCount === 0 && pendingEvoCount === 0) {
        continue;
      }

      const missingPair =
        groupSpecies.hasGender &&
        !groupSpecies.isDitto &&
        !groupSpecies.isLegendary &&
        !hasActivePair &&
        ((hasOwnedMale && !hasOwnedFemale) || (!hasOwnedMale && hasOwnedFemale));
      const missingGender: 'M' | 'F' | null = missingPair
        ? hasOwnedMale
          ? 'F'
          : 'M'
        : null;

      const displaySpecies = getDisplaySpeciesForGroup(state, groupId) ?? groupSpecies;
      const lineSpecies = getSearchableSpeciesForGroup(groupId);
      const searchTokens = lineSpecies.flatMap((sp) => [sp.name.toLowerCase(), String(sp.id)]);
      const missingDexCount = getFamilyMissingDexInfo(
        groupId,
        state.discoveredSpeciesIds,
      ).missingCount;

      result.push({
        groupId,
        displaySpeciesId: displaySpecies.id,
        name: displaySpecies.name,
        slug: displaySpecies.slug,
        types: displaySpecies.types,
        searchTokens,
        isUnbranched,
        pcCount,
        breedingZoneCount,
        activeZonesCount: activeZones.length,
        hasActivePair,
        habitatCount,
        pendingEvoCount,
        missingDexCount,
        missingPair,
        missingGender,
        hasFavorite,
        hasShiny,
        perfectCount,
        bestScore,
      });
    }

    return result;
  }, [state]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = groups.filter((g) => {
      if (selectedType !== 'ALL' && !g.types.includes(selectedType)) return false;
      if (quickFilter === 'favorites' && !g.hasFavorite) return false;
      if (quickFilter === 'missing_dex' && g.missingDexCount === 0) return false;
      if (quickFilter === 'in_pc' && g.pcCount === 0) return false;
      if (quickFilter === 'breeding' && g.activeZonesCount === 0) return false;
      if (quickFilter === 'no_pair' && !g.missingPair) return false;
      if (quickFilter === 'perfect' && g.perfectCount === 0) return false;
      if (quickFilter === 'shiny' && !g.hasShiny) return false;
      if (!q) return true;
      return g.searchTokens.some((token) => token.includes(q));
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'pokedex':
          return a.displaySpeciesId - b.displaySpeciesId;
        case 'name':
          return a.name.localeCompare(b.name, 'es');
        case 'score':
          if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
          return a.displaySpeciesId - b.displaySpeciesId;
        case 'count':
          if (b.pcCount !== a.pcCount) return b.pcCount - a.pcCount;
          return a.displaySpeciesId - b.displaySpeciesId;
      }
    });
  }, [groups, search, selectedType, quickFilter, sortBy]);

  const pendingGroups = groups.filter((g) => g.pendingEvoCount > 0);
  const favoritesGroupsCount = groups.filter((g) => g.hasFavorite).length;
  const missingDexGroupsCount = groups.filter((g) => g.missingDexCount > 0).length;
  const inPcCount = groups.filter((g) => g.pcCount > 0).length;
  const breedingCount = groups.filter((g) => g.activeZonesCount > 0).length;
  const noPairCount = groups.filter((g) => g.missingPair).length;
  const perfectGroupsCount = groups.filter((g) => g.perfectCount > 0).length;
  const totalPcPokemon = useMemo(
    () => groups.reduce((acc, g) => acc + g.pcCount, 0),
    [groups],
  );

  return (
    <section className="space-y-3 sm:space-y-4">
      {pendingGroups.length > 0 && (
        <div className="hgss-window flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-fuchsia-400 px-3.5 py-2.5 sm:px-4 sm:py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-fuchsia-200">
            <SparkleIcon size={14} />
            <span>
              Tienes evoluciones ramificadas esperando decisión manual en{' '}
              {pendingGroups.map((g) => g.name).join(', ')}.
            </span>
          </p>
          <button
            type="button"
            onClick={() => onSelectFamily(pendingGroups[0].groupId)}
            className="hgss-btn hgss-btn-gold min-h-11 px-3.5 text-xs font-extrabold"
          >
            Elegir evolución
          </button>
        </div>
      )}

      {/* Nota informativa ligera de PC en frío (0× XP), sin recuadro sobrante */}
      <p className="flex items-center gap-2 px-0.5 text-xs text-slate-400">
        <PcBoxIcon size={15} />
        <span>
          <strong className="text-slate-200">PC / Almacén (0× XP):</strong> visualiza tus
          ejemplares y envíalos a una{' '}
          <strong className="text-indigo-300">Zona de Cría</strong> o a un{' '}
          <strong className="text-sky-300">Hábitat</strong>.
        </span>
      </p>

      {/* Filtros y ordenación */}
      <div className="hgss-plate grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4 lg:grid-cols-4">
        <label className="col-span-2 flex flex-col gap-1 text-[11px] font-medium text-slate-300 sm:col-span-1 sm:text-xs">
          Buscar especie o ID
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ej. Butterfree, Flareon, Ditto..."
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:min-h-11"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-300 sm:text-xs">
          Tipo
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as PokemonType | 'ALL')}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none sm:min-h-11 sm:px-3 sm:text-sm"
          >
            <option value="ALL">Todos</option>
            {POKEMON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-300 sm:text-xs">
          Ordenar por
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as PcSortOption)}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none sm:min-h-11 sm:px-3 sm:text-sm"
          >
            <option value="pokedex">N.º Pokédex</option>
            <option value="name">Nombre (A–Z)</option>
            <option value="score">Mejor genética</option>
            <option value="count">Cantidad en PC</option>
          </select>
        </label>

        <div className="col-span-2 flex flex-col gap-1 lg:col-span-1">
          <span className="text-[11px] font-medium text-slate-300 sm:text-xs">Vista rápida</span>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                ['all', 'Todas'],
                [
                  'favorites',
                  `❤️ Favoritos${favoritesGroupsCount > 0 ? ` (${favoritesGroupsCount})` : ''}`,
                ],
                [
                  'missing_dex',
                  `📖 Evo faltante${missingDexGroupsCount > 0 ? ` (${missingDexGroupsCount})` : ''}`,
                ],
                ['in_pc', `En PC (${inPcCount})`],
                ['breeding', `En Cría${breedingCount > 0 ? ` (${breedingCount})` : ''}`],
                ['no_pair', `Sin pareja${noPairCount > 0 ? ` (${noPairCount})` : ''}`],
                ['perfect', `⭐ Perfectos${perfectGroupsCount > 0 ? ` (${perfectGroupsCount})` : ''}`],
                ['shiny', '✨ Shiny'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQuickFilter(key)}
                className={`min-h-9 shrink-0 rounded-xl px-2.5 text-xs font-semibold transition sm:min-h-10 ${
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          <strong className="text-white">{filteredGroups.length}</strong> especies ·{' '}
          <strong className="text-white">{totalPcPokemon}</strong> ejemplares en PC
        </span>
        <button
          type="button"
          disabled={totalPcPokemon === 0}
          onClick={() => setBulkSendOpen(true)}
          className="hgss-btn hgss-btn-steel min-h-9 px-3 text-[11px] font-bold text-emerald-200 disabled:opacity-40"
        >
          🌿 Mandar excedentes a hábitats
        </button>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No hay especies en el PC que coincidan con el filtro actual.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          {filteredGroups.map((group) => (
            <article
              key={group.groupId}
              tabIndex={0}
              onClick={() => onSelectFamily(group.groupId)}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectFamily(group.groupId);
                }
              }}
              className={`flex cursor-pointer flex-col rounded-2xl border p-2.5 text-left transition hover:bg-slate-900 sm:gap-3 sm:p-3.5 ${
                group.pendingEvoCount > 0
                  ? 'border-fuchsia-500/50 bg-slate-900/90 hover:border-fuchsia-400'
                  : 'border-slate-800 bg-slate-900/80 hover:border-emerald-500/50'
              }`}
            >
              {/* Vista móvil compacta (< sm) */}
              <div className="flex flex-col gap-1.5 sm:hidden">
                <div className="flex items-start justify-between gap-1">
                  <PokemonSprite
                    slug={group.slug}
                    name={group.name}
                    isShiny={group.hasShiny}
                    size={40}
                  />
                  <div className="flex flex-col items-end gap-1">
                    <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      PC ×{group.pcCount}
                    </span>
                    {group.pendingEvoCount > 0 && (
                      <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                        🔮 Evo
                      </span>
                    )}
                    {group.missingDexCount > 0 && (
                      <span
                        className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200"
                        title={`Faltan ${group.missingDexCount} en Dex`}
                      >
                        📖{group.missingDexCount}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex min-w-0 items-center gap-1">
                  <h3 className="truncate text-xs font-bold text-white">{group.name}</h3>
                  {group.hasFavorite && (
                    <span className="shrink-0" title="Tiene Favoritos">
                      <FavoriteHeartIcon size={12} filled />
                    </span>
                  )}
                  {group.perfectCount >= 2 ? (
                    <span className="shrink-0 text-xs" title="2+ Pokémon perfectos">
                      🌟
                    </span>
                  ) : group.perfectCount === 1 ? (
                    <span className="shrink-0 text-xs" title="1 Pokémon perfecto">
                      ⭐
                    </span>
                  ) : null}
                  {group.hasShiny && (
                    <span className="shrink-0 text-xs text-amber-300" title="Shiny disponible">
                      ✨
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[10px] font-semibold">
                  <span
                    className={
                      group.activeZonesCount > 0 ? 'text-indigo-300' : 'text-slate-500'
                    }
                  >
                    🧬 {group.activeZonesCount > 0 ? `${group.activeZonesCount}` : '—'} · 🌿{' '}
                    {group.habitatCount}
                  </span>
                  {group.pcCount > 0 && group.groupId !== 132 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSendToBreedingGroupId(group.groupId);
                      }}
                      className="rounded border border-indigo-400/50 bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-200"
                    >
                      🧬 Cría
                    </button>
                  )}
                </div>
              </div>

              {/* Vista escritorio (sm+) */}
              <div className="hidden sm:flex sm:flex-col sm:gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <PokemonSprite
                      slug={group.slug}
                      name={group.name}
                      isShiny={group.hasShiny}
                      size={48}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-500">
                          {formatSpeciesNumber(group.displaySpeciesId)}
                        </span>
                        <h3 className="truncate text-sm font-bold text-white">
                          {group.name}
                          {group.isUnbranched ? ' (Sin rama)' : ''}
                        </h3>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {group.types.map((t) => (
                          <TypeBadge key={t} type={t} />
                        ))}
                      </div>
                    </div>
                  </div>

                  <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-white">
                    PC ×{group.pcCount}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {group.activeZonesCount > 0 && (
                    <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 font-semibold text-indigo-200">
                      🧬 En Cría ({group.activeZonesCount}{' '}
                      {group.activeZonesCount === 1 ? 'zona' : 'zonas'})
                    </span>
                  )}
                  {group.habitatCount > 0 && (
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-200">
                      🌿 {group.habitatCount} en hábitat
                    </span>
                  )}
                  {group.missingGender && (
                    <span className="rounded-md bg-pink-500/15 px-2 py-0.5 font-semibold text-pink-200">
                      💞 Falta {group.missingGender === 'M' ? '♂' : '♀'}
                    </span>
                  )}
                  {group.hasFavorite && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-200">
                      <FavoriteHeartIcon size={11} filled />
                      <span>Favorito</span>
                    </span>
                  )}
                  {group.perfectCount > 0 && (
                    <span className="rounded-md bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-200">
                      {group.perfectCount >= 2 ? '🌟' : '⭐'} {group.perfectCount} perfecto
                      {group.perfectCount === 1 ? '' : 's'}
                    </span>
                  )}
                  {group.hasShiny && (
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
                      ✨ Shiny
                    </span>
                  )}
                  {group.pendingEvoCount > 0 && (
                    <span className="rounded-md bg-fuchsia-500/25 px-2 py-0.5 font-semibold text-fuchsia-200">
                      🔮 {group.pendingEvoCount} evo pendiente
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                  <div className="flex items-center gap-2">
                    <span>Score: {group.bestScore}</span>
                    {group.missingDexCount > 0 && (
                      <span className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        📖 Faltan {group.missingDexCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {group.pcCount > 0 && group.groupId !== 132 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSendToBreedingGroupId(group.groupId);
                        }}
                        className="rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200 hover:bg-indigo-500/35"
                      >
                        🧬 A Cría
                      </button>
                    )}
                    <span className="font-semibold text-emerald-300">Ver →</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {bulkSendOpen && (
        <BulkSendToHabitatModal
          state={state}
          store={store}
          onClose={() => setBulkSendOpen(false)}
        />
      )}

      {sendToBreedingGroupId !== null && (
        <SendFamilyToBreedingModal
          groupId={sendToBreedingGroupId}
          state={state}
          store={store}
          onSuccess={(hId, zId) => onNavigateToBreedingZone(hId, zId)}
          onClose={() => setSendToBreedingGroupId(null)}
        />
      )}
    </section>
  );
}
