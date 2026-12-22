import { useMemo, useState } from 'react';
import {
  getSearchableSpeciesForGroup,
  getSpeciesById,
  isUnbranchedPreEvoGroup,
} from '../data/speciesCatalog';
import {
  BREEDING_CYCLE_SECONDS,
  MAX_BACKLOG_PER_GROUP,
  MAX_BREEDERS_PER_SPECIES,
  evaluateGroupBreedingAttention,
  findValidBreedingPairs,
  getDisplaySpeciesForGroup,
  getEggGroupId,
  getGroupBacklogStats,
  getPokemonGroupId,
  getSpeciesBreedingConfig,
  isPerfectPokemon,
  type BreederUpgradeInfo,
  type BreedingPauseReason,
} from '../engine';
import { POKEMON_TYPES, type PokemonInstance, type PokemonType, type SaveState } from '../types';
import { formatDuration, formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

interface PcHubViewProps {
  state: SaveState;
  onSelectFamily: (groupId: number) => void;
}

type HubQuickFilter =
  | 'all'
  | 'attention'
  | 'no_pair'
  | 'breeding'
  | 'perfect'
  | 'evaluation'
  | 'pending'
  | 'shiny';
type HubSortOption = 'attention' | 'pokedex' | 'name' | 'score' | 'count';

interface GroupSummary {
  groupId: number;
  displaySpeciesId: number;
  name: string;
  slug: string;
  types: readonly PokemonType[];
  searchTokens: readonly string[];
  isUnbranched: boolean;
  totalCount: number;
  breederCount: number;
  validPairsCount: number;
  missingPair: boolean;
  missingGender: 'M' | 'F' | null;
  backlogTotalCount: number;
  backlogPokemonCount: number;
  pendingAutoReleaseCount: number;
  eggCount: number;
  habitatCount: number;
  pendingEvoCount: number;
  hasShiny: boolean;
  shinyBreederCount: number;
  perfectCount: number;
  autoRelease: boolean;
  pauseReason: BreedingPauseReason;
  breedingProgressPct: number;
  breedingSecondsRemaining: number | null;
  incubatingProgressPct: number | null;
  incubatingSecondsRemaining: number | null;
  needsAttention: boolean;
  attentionPriority: number;
  bestScoreInGroup: number;
  betterMaleCandidate: BreederUpgradeInfo | null;
  betterFemaleCandidate: BreederUpgradeInfo | null;
  betterGenderlessCandidate: BreederUpgradeInfo | null;
  canCompletePair: boolean;
}

export function PcHubView({ state, onSelectFamily }: PcHubViewProps) {
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<HubQuickFilter>('all');
  const [sortBy, setSortBy] = useState<HubSortOption>('attention');

  const groups = useMemo<GroupSummary[]>(() => {
    const pokemonByUid = new Map(state.pokemon.map((p) => [p.uid, p]));
    const groupIds = new Set<number>();

    for (const mon of state.pokemon) {
      groupIds.add(getPokemonGroupId(mon));
    }
    for (const egg of state.eggs) {
      groupIds.add(getEggGroupId(egg));
    }

    const result: GroupSummary[] = [];

    for (const groupId of groupIds) {
      const groupSpecies = getSpeciesById(groupId);
      if (!groupSpecies) continue;

      const isUnbranched = isUnbranchedPreEvoGroup(groupId);
      const config = getSpeciesBreedingConfig(state, groupId);
      const breeders = config.breederUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));
      const validPairs = findValidBreedingPairs(breeders);
      const backlogStats = getGroupBacklogStats(state, groupId);
      const attention = evaluateGroupBreedingAttention(state, groupId);

      let habitatCount = 0;
      let managedCount = 0;
      const shinyBreederCount = breeders.filter((b) => b.isShiny).length;
      let hasShiny = shinyBreederCount > 0;
      let perfectCount = 0;
      let hasOwnedMale = false;
      let hasOwnedFemale = false;

      for (const mon of state.pokemon) {
        if (getPokemonGroupId(mon) !== groupId) continue;
        if (mon.gender === 'M') hasOwnedMale = true;
        if (mon.gender === 'F') hasOwnedFemale = true;
        if (mon.location === 'habitat') {
          habitatCount += 1;
        } else {
          managedCount += 1;
          if (mon.isShiny) hasShiny = true;
          if (isPerfectPokemon(mon)) perfectCount += 1;
        }
      }

      const missingPair =
        groupSpecies.hasGender &&
        !groupSpecies.isDitto &&
        !groupSpecies.isLegendary &&
        validPairs.length === 0 &&
        ((hasOwnedMale && !hasOwnedFemale) || (!hasOwnedMale && hasOwnedFemale));
      const missingGender: 'M' | 'F' | null = missingPair
        ? hasOwnedMale
          ? 'F'
          : 'M'
        : null;

      const activeBreedingEgg = state.eggs.find(
        (egg) => egg.source === 'breeding' && getEggGroupId(egg) === groupId,
      );
      const baseSpecies = getSpeciesById(groupSpecies.baseStageId) ?? groupSpecies;
      const cycleSeconds = BREEDING_CYCLE_SECONDS[baseSpecies.growthTier];
      const pauseReason: BreedingPauseReason = activeBreedingEgg
        ? 'incubating'
        : validPairs.length > 0
          ? backlogStats.pauseReason
          : null;
      const rawBreedingProgress = config.breedingProgress ?? 0;
      const isActivelyBreeding = validPairs.length > 0 && pauseReason === null;
      const breedingProgressPct = isActivelyBreeding
        ? Math.max(0, Math.min(100, (rawBreedingProgress / cycleSeconds) * 100))
        : 0;
      const breedingSecondsRemaining = isActivelyBreeding
        ? Math.max(0, Math.ceil(cycleSeconds - rawBreedingProgress))
        : null;
      const incubatingProgressPct =
        activeBreedingEgg && activeBreedingEgg.totalTicks > 0
          ? Math.max(
              0,
              Math.min(
                100,
                ((activeBreedingEgg.totalTicks - activeBreedingEgg.ticksRemaining) /
                  activeBreedingEgg.totalTicks) *
                  100,
              ),
            )
          : null;

      // Ocultar del listado global las especies que solo tienen Pokémon en hábitats
      if (
        breeders.length === 0 &&
        backlogStats.backlogCount === 0 &&
        backlogStats.eggCount === 0 &&
        attention.pendingEvoCount === 0
      ) {
        continue;
      }

      const displaySpecies = getDisplaySpeciesForGroup(state, groupId) ?? groupSpecies;
      const lineSpecies = getSearchableSpeciesForGroup(groupId);
      const searchTokens = lineSpecies.flatMap((sp) => [sp.name.toLowerCase(), String(sp.id)]);

      result.push({
        groupId,
        displaySpeciesId: displaySpecies.id,
        name: displaySpecies.name,
        slug: displaySpecies.slug,
        types: displaySpecies.types,
        searchTokens,
        isUnbranched,
        totalCount: managedCount,
        breederCount: breeders.length,
        validPairsCount: validPairs.length,
        missingPair,
        missingGender,
        backlogTotalCount: backlogStats.totalCount,
        backlogPokemonCount: backlogStats.backlogCount,
        pendingAutoReleaseCount: backlogStats.pendingAutoReleaseCount,
        eggCount: backlogStats.eggCount,
        habitatCount,
        pendingEvoCount: attention.pendingEvoCount,
        hasShiny,
        shinyBreederCount,
        perfectCount,
        autoRelease: config.autoRelease,
        pauseReason,
        breedingProgressPct,
        breedingSecondsRemaining,
        incubatingProgressPct,
        incubatingSecondsRemaining: activeBreedingEgg
          ? activeBreedingEgg.ticksRemaining
          : null,
        needsAttention: attention.needsAttention,
        attentionPriority: attention.attentionPriority,
        bestScoreInGroup: attention.bestScoreInGroup,
        betterMaleCandidate: attention.betterMaleCandidate,
        betterFemaleCandidate: attention.betterFemaleCandidate,
        betterGenderlessCandidate: attention.betterGenderlessCandidate,
        canCompletePair: attention.canCompletePair,
      });
    }

    return result;
  }, [state]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = groups.filter((g) => {
      if (selectedType !== 'ALL' && !g.types.includes(selectedType)) return false;
      if (quickFilter === 'attention' && !g.needsAttention) return false;
      if (quickFilter === 'no_pair' && !g.missingPair) return false;
      if (quickFilter === 'breeding' && g.validPairsCount === 0) return false;
      if (quickFilter === 'perfect' && g.perfectCount === 0) return false;
      if (quickFilter === 'evaluation' && g.backlogPokemonCount === 0) return false;
      if (quickFilter === 'pending' && g.pendingEvoCount === 0) return false;
      if (quickFilter === 'shiny' && !g.hasShiny) return false;
      if (!q) return true;
      return g.searchTokens.some((token) => token.includes(q));
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'attention':
          if (b.attentionPriority !== a.attentionPriority) {
            return b.attentionPriority - a.attentionPriority;
          }
          if (b.pendingEvoCount !== a.pendingEvoCount) {
            return b.pendingEvoCount - a.pendingEvoCount;
          }
          return a.displaySpeciesId - b.displaySpeciesId;
        case 'pokedex':
          return a.displaySpeciesId - b.displaySpeciesId;
        case 'name':
          return a.name.localeCompare(b.name, 'es');
        case 'score':
          if (b.bestScoreInGroup !== a.bestScoreInGroup) {
            return b.bestScoreInGroup - a.bestScoreInGroup;
          }
          return a.displaySpeciesId - b.displaySpeciesId;
        case 'count':
          if (b.totalCount !== a.totalCount) {
            return b.totalCount - a.totalCount;
          }
          return a.displaySpeciesId - b.displaySpeciesId;
      }
    });
  }, [groups, search, selectedType, quickFilter, sortBy]);

  const pendingGroups = groups.filter((g) => g.pendingEvoCount > 0);
  const attentionCount = groups.filter((g) => g.needsAttention).length;
  const noPairCount = groups.filter((g) => g.missingPair).length;
  const breedingCount = groups.filter((g) => g.validPairsCount > 0).length;
  const perfectGroupsCount = groups.filter((g) => g.perfectCount > 0).length;
  const managedPokemonTotal = useMemo(
    () => groups.reduce((acc, g) => acc + g.totalCount, 0),
    [groups],
  );

  return (
    <section className="space-y-3 sm:space-y-4">
      {pendingGroups.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/30 px-3.5 py-2.5 sm:px-4 sm:py-3">
          <p className="text-xs font-semibold text-fuchsia-200">
            ✨ Tienes evoluciones ramificadas esperando decisión manual en{' '}
            {pendingGroups.map((g) => g.name).join(', ')}.
          </p>
          <button
            type="button"
            onClick={() => onSelectFamily(pendingGroups[0].groupId)}
            className="min-h-11 rounded-xl bg-fuchsia-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-fuchsia-300"
          >
            Elegir evolución
          </button>
        </div>
      )}

      {/* Banner informativo de PC en frío (0× XP) + acceso a Zonas de Cría por Hábitat */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5 text-xs text-slate-300">
        <span>
          📦 <strong className="text-white">PC / Almacén general (0× XP):</strong> tus Pokémon
          suben de nivel y crían dentro de las <strong className="text-indigo-300">Zonas de Cría</strong>{' '}
          de cada Hábitat.
        </span>
      </div>

      {/* Filtros y ordenación de la Zona de Cría (compacto en móvil, amplio en PC) */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-900/75 p-3 sm:gap-3 sm:p-4 lg:grid-cols-4">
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
            onChange={(e) => setSortBy(e.target.value as HubSortOption)}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none sm:min-h-11 sm:px-3 sm:text-sm"
          >
            <option value="attention">Requiere atención</option>
            <option value="pokedex">N.º Pokédex</option>
            <option value="name">Nombre (A–Z)</option>
            <option value="score">Mejor genética</option>
            <option value="count">Cantidad</option>
          </select>
        </label>

        <div className="col-span-2 flex flex-col gap-1 lg:col-span-1">
          <span className="text-[11px] font-medium text-slate-300 sm:text-xs">Vista rápida</span>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                ['all', 'Todas'],
                ['attention', `Atención${attentionCount > 0 ? ` (${attentionCount})` : ''}`],
                ['no_pair', `Sin pareja${noPairCount > 0 ? ` (${noPairCount})` : ''}`],
                ['breeding', `Con Cría${breedingCount > 0 ? ` (${breedingCount})` : ''}`],
                ['perfect', `⭐ Perfectos${perfectGroupsCount > 0 ? ` (${perfectGroupsCount})` : ''}`],
                ['evaluation', 'Reserva'],
                ['pending', 'Evolución'],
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
          <strong className="text-white">{managedPokemonTotal}</strong> en cría/reserva
          {attentionCount > 0 && (
            <>
              {' '}·{' '}
              <strong className="text-amber-300">
                {attentionCount} requieren atención
              </strong>
            </>
          )}
        </span>
        <span className="hidden sm:inline">
          {MAX_BREEDERS_PER_SPECIES} Cría + máx. {MAX_BACKLOG_PER_GROUP} Reserva por especie
        </span>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No hay especies en Zona de Cría o Reserva que coincidan con el filtro actual.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          {filteredGroups.map((group) => {
            const hasUpgrade = Boolean(
              group.betterMaleCandidate ||
                group.betterFemaleCandidate ||
                group.betterGenderlessCandidate,
            );
            const isActivelyBreeding = group.validPairsCount > 0 && group.pauseReason === null;
            const isIncubating =
              group.pauseReason === 'incubating' && group.incubatingProgressPct !== null;
            const showCycleBar = isActivelyBreeding || isIncubating;
            const cycleBarPct = isIncubating
              ? (group.incubatingProgressPct ?? 0)
              : group.breedingProgressPct;
            const mobilePriorityBadge = group.pendingEvoCount > 0
              ? { label: '🔮 Evo', cls: 'bg-fuchsia-500/25 text-fuchsia-200' }
              : group.canCompletePair
                ? { label: '💞 Pareja', cls: 'bg-emerald-500/25 text-emerald-200' }
                : group.betterMaleCandidate
                  ? { label: '⬆️ ♂', cls: 'bg-sky-500/25 text-sky-200' }
                  : group.betterFemaleCandidate
                    ? { label: '⬆️ ♀', cls: 'bg-pink-500/25 text-pink-200' }
                    : group.betterGenderlessCandidate
                      ? { label: '⬆️ Cría', cls: 'bg-emerald-500/25 text-emerald-200' }
                      : group.pauseReason === 'incubating'
                        ? {
                            label:
                              group.incubatingSecondsRemaining !== null
                                ? `🥚 ${formatDuration(group.incubatingSecondsRemaining)}`
                                : '🥚',
                            cls: 'bg-indigo-500/20 text-indigo-200',
                          }
                        : group.pauseReason === 'waiting_evolution'
                          ? { label: '⏳ Evo', cls: 'bg-cyan-500/20 text-cyan-200' }
                          : group.pauseReason
                            ? { label: '⏸ 5/5', cls: 'bg-amber-500/20 text-amber-200' }
                            : null;

            return (
              <button
                key={group.groupId}
                type="button"
                onClick={() => onSelectFamily(group.groupId)}
                className={`flex flex-col rounded-2xl border p-2.5 text-left transition hover:bg-slate-900 sm:gap-3 sm:p-3.5 ${
                  group.pendingEvoCount > 0
                    ? 'border-fuchsia-500/50 bg-slate-900/90 hover:border-fuchsia-400'
                    : hasUpgrade || group.canCompletePair
                      ? 'border-emerald-500/50 bg-slate-900/90 hover:border-emerald-400'
                      : group.needsAttention
                        ? 'border-amber-500/45 bg-slate-900/90 hover:border-amber-400'
                        : 'border-slate-800 bg-slate-900/80 hover:border-emerald-500/50'
                }`}
              >
                {/* Vista móvil: cuadrícula minimalista de 2 columnas (< sm) */}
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
                        ×{group.totalCount}
                      </span>
                      {mobilePriorityBadge && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold leading-tight ${mobilePriorityBadge.cls}`}
                        >
                          {mobilePriorityBadge.label}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex min-w-0 items-center gap-1">
                    <h3 className="truncate text-xs font-bold text-white">{group.name}</h3>
                    {group.perfectCount >= 2 ? (
                      <span className="shrink-0 text-xs" title="2+ Pokémon perfectos">
                        🌟
                      </span>
                    ) : group.perfectCount === 1 ? (
                      <span className="shrink-0 text-xs" title="1 Pokémon perfecto">
                        ⭐
                      </span>
                    ) : null}
                    {group.shinyBreederCount >= 2 ? (
                      <span className="shrink-0 text-xs" title="Pareja doble Shiny (1/2048)">
                        💫
                      </span>
                    ) : group.hasShiny ? (
                      <span
                        className="shrink-0 text-xs text-amber-300"
                        title={
                          group.shinyBreederCount === 1
                            ? '1 padre Shiny (1/4096)'
                            : 'Shiny en este grupo'
                        }
                      >
                        ✨
                      </span>
                    ) : null}
                  </div>

                  {showCycleBar && (
                    <div
                      className="h-1 w-full overflow-hidden rounded-full bg-slate-800"
                      aria-label={
                        isIncubating
                          ? `Incubando ${Math.round(cycleBarPct)}%`
                          : `Criando ${Math.round(cycleBarPct)}%`
                      }
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isIncubating ? 'bg-indigo-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${cycleBarPct}%` }}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[10px] font-semibold">
                    <span
                      className={
                        group.isUnbranched
                          ? 'text-slate-500'
                          : group.validPairsCount > 0
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                      }
                    >
                      🧬{' '}
                      {group.isUnbranched
                        ? '—'
                        : `${group.breederCount}/${MAX_BREEDERS_PER_SPECIES}`}
                    </span>
                    <span
                      className={
                        group.backlogTotalCount >= MAX_BACKLOG_PER_GROUP
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }
                    >
                      📦 {group.backlogTotalCount}/{MAX_BACKLOG_PER_GROUP}
                    </span>
                    {group.pendingAutoReleaseCount > 0 && (
                      <span
                        className="text-sky-300"
                        title={`${group.pendingAutoReleaseCount} en espera de hábitat`}
                      >
                        ⏳ {group.pendingAutoReleaseCount}
                      </span>
                    )}
                    {group.eggCount > 0 && (
                      <span className="text-indigo-300">🥚 {group.eggCount}</span>
                    )}
                  </div>
                </div>

                {/* Vista PC / Tablet: tarjeta completa (sm+) */}
                <div className="hidden sm:flex sm:flex-col sm:gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <PokemonSprite
                        slug={group.slug}
                        name={group.name}
                        isShiny={group.hasShiny}
                        size={56}
                      />
                      <div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {formatSpeciesNumber(group.displaySpeciesId)}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-white">{group.name}</h3>
                          {group.perfectCount >= 2 ? (
                            <span
                              className="text-sm"
                              title="2+ Pokémon perfectos (6×31 + Nat ★ + Hab ★)"
                            >
                              🌟
                            </span>
                          ) : group.perfectCount === 1 ? (
                            <span
                              className="text-sm"
                              title="1 Pokémon perfecto (6×31 + Nat ★ + Hab ★)"
                            >
                              ⭐
                            </span>
                          ) : null}
                          {group.shinyBreederCount >= 2 ? (
                            <span
                              className="text-sm"
                              title="Pareja doble Shiny (probabilidad 1/2048)"
                            >
                              💫
                            </span>
                          ) : group.hasShiny ? (
                            <span
                              className="text-xs text-amber-300"
                              title={
                                group.shinyBreederCount === 1
                                  ? '1 padre Shiny (probabilidad 1/4096)'
                                  : 'Shiny en este grupo'
                              }
                            >
                              ✨
                            </span>
                          ) : null}
                          {group.isUnbranched && (
                            <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                              Sin rama
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {group.types.map((t) => (
                            <TypeBadge key={t} type={t} />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-white">
                        ×{group.totalCount}
                      </span>
                      {group.pendingEvoCount > 0 && (
                        <span className="rounded-md bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                          🔮 Evo
                        </span>
                      )}
                      {group.canCompletePair && (
                        <span className="rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                          💞 Pareja lista
                        </span>
                      )}
                      {!group.canCompletePair && group.betterMaleCandidate && (
                        <span className="rounded-md bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                          ⬆️ Mejor ♂
                        </span>
                      )}
                      {!group.canCompletePair && group.betterFemaleCandidate && (
                        <span className="rounded-md bg-pink-500/25 px-1.5 py-0.5 text-[10px] font-bold text-pink-200">
                          ⬆️ Mejor ♀
                        </span>
                      )}
                      {!group.canCompletePair && group.betterGenderlessCandidate && (
                        <span className="rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                          ⬆️ Mejor cría
                        </span>
                      )}
                      {group.pendingAutoReleaseCount > 0 && (
                        <span
                          className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200"
                          title="Ejemplares en cola esperando hueco o desbloqueo de hábitat compatible"
                        >
                          ⏳ {group.pendingAutoReleaseCount} en espera
                        </span>
                      )}
                      {group.pauseReason && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            group.pauseReason === 'incubating'
                              ? 'bg-indigo-500/20 text-indigo-200'
                              : group.pauseReason === 'waiting_evolution'
                                ? 'bg-cyan-500/20 text-cyan-200'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {group.pauseReason === 'incubating'
                            ? group.incubatingSecondsRemaining !== null
                              ? `🥚 ${formatDuration(group.incubatingSecondsRemaining)}`
                              : '🥚 Incubando'
                            : group.pauseReason === 'waiting_evolution'
                              ? '⏳ Esperando evo'
                              : group.pauseReason === 'untouchables_full'
                                ? '⏸ 5 Shinies'
                                : '⏸ Cría 5/5'}
                        </span>
                      )}
                    </div>
                  </div>

                  {showCycleBar && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className={isIncubating ? 'text-indigo-300' : 'text-emerald-300'}>
                          {isIncubating
                            ? `🥚 Incubando · ${Math.round(cycleBarPct)}%`
                            : `🧬 Criando · ${Math.round(cycleBarPct)}%`}
                        </span>
                        <span className="font-mono text-slate-400">
                          {isIncubating
                            ? group.incubatingSecondsRemaining !== null
                              ? formatDuration(group.incubatingSecondsRemaining)
                              : ''
                            : group.breedingSecondsRemaining !== null
                              ? formatDuration(group.breedingSecondsRemaining)
                              : ''}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isIncubating ? 'bg-indigo-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${cycleBarPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-1.5 border-t border-slate-800/90 pt-2.5 text-center text-[11px]">
                    <div className="rounded-lg bg-slate-950/70 py-1">
                      <div className="text-slate-500">Cría</div>
                      <div
                        className={`font-bold ${
                          group.isUnbranched
                            ? 'text-slate-500'
                            : group.validPairsCount > 0
                              ? 'text-emerald-300'
                              : 'text-slate-200'
                        }`}
                      >
                        {group.isUnbranched
                          ? '—'
                          : `${group.breederCount}/${MAX_BREEDERS_PER_SPECIES}`}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 py-1">
                      <div className="text-slate-500">Reserva</div>
                      <div
                        className={`font-bold ${
                          group.backlogTotalCount >= MAX_BACKLOG_PER_GROUP
                            ? 'text-amber-300'
                            : group.backlogTotalCount > 0
                              ? 'text-slate-200'
                              : 'text-slate-400'
                        }`}
                      >
                        {group.backlogTotalCount}/{MAX_BACKLOG_PER_GROUP}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 py-1">
                      <div className="text-slate-500">Hábitat</div>
                      <div className="font-bold text-sky-300">{group.habitatCount}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 py-1">
                      <div className="text-slate-500">Huevos</div>
                      <div className="font-bold text-indigo-300">{group.eggCount}</div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
