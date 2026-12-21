import { useMemo, useState } from 'react';
import { HABITAT_MAP } from '../data/habitats';
import {
  getSpeciesById,
  groupHasPreEvolutions,
  isUnbranchedPreEvoGroup,
} from '../data/speciesCatalog';
import {
  BREEDING_CYCLE_SECONDS,
  MATE_SEARCH_GENDER_CHANCE,
  MATE_SEARCH_SPECIES_CHANCE,
  MAX_BACKLOG_PER_GROUP,
  MAX_BREEDERS_PER_SPECIES,
  areBreedersCompatible,
  calculateGeneticScore,
  calculateIvPercent,
  canStartExpedition,
  comparePokemonQualityDesc,
  evaluateGroupBreedingAttention,
  familyHasBranchedEvolution,
  findMateSearchInfoForGroup,
  findValidBreedingPairs,
  getAvailableEvolutions,
  getCompatibleHabitatIds,
  getDisplaySpeciesForGroup,
  getEggGroupId,
  getGroupBacklogStats,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getSpeciesBreedingConfig,
  getStarterExpeditionPasses,
  isBestAbilityForEvaluation,
  isBestNatureForEvaluation,
  isEligibleBreeder,
  isPerfectPokemon,
  isUntouchableInBacklog,
  type PokemonExposureWarning,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { formatDuration, formatMoney, formatSpeciesNumber } from '../utils/formatters';
import { EggGraphic } from './EggGraphic';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

interface SpeciesDetailSheetProps {
  familyId: number | null;
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onClose: () => void;
}

const IV_LABELS: Array<{ key: keyof PokemonInstance['ivs']; label: string }> = [
  { key: 'hp', label: 'PS' },
  { key: 'atk', label: 'Atq' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'AtE' },
  { key: 'spd', label: 'DfE' },
  { key: 'spe', label: 'Vel' },
];

export function SpeciesDetailSheet({
  familyId,
  state,
  store,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onClose,
}: SpeciesDetailSheetProps) {
  const [confirmReleaseUid, setConfirmReleaseUid] = useState<string | null>(null);
  const [confirmHabitatMove, setConfirmHabitatMove] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);
  const [expandedHabitatsFamilyId, setExpandedHabitatsFamilyId] = useState<number | null>(null);
  const [mateBoostFamilyId, setMateBoostFamilyId] = useState<number | null>(null);

  const showHabitatMembers = familyId !== null && expandedHabitatsFamilyId === familyId;
  const matePeBoostEnabled = familyId !== null && mateBoostFamilyId === familyId;

  const groupSpecies = familyId !== null ? getSpeciesById(familyId) : undefined;
  const baseSpecies = groupSpecies
    ? (getSpeciesById(groupSpecies.baseStageId) ?? groupSpecies)
    : undefined;
  const config = useMemo(
    () => (familyId !== null ? getSpeciesBreedingConfig(state, familyId) : null),
    [state, familyId],
  );

  const pokemonByUid = useMemo(
    () => new Map(state.pokemon.map((p) => [p.uid, p])),
    [state.pokemon],
  );

  const breeders = useMemo(() => {
    if (!config) return [];
    return config.breederUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p && p.location === 'breeding'));
  }, [config, pokemonByUid]);

  const { reserveMembers, habitatMembers } = useMemo(() => {
    if (familyId === null) {
      return { reserveMembers: [] as PokemonInstance[], habitatMembers: [] as PokemonInstance[] };
    }
    const reserve: PokemonInstance[] = [];
    const habitat: PokemonInstance[] = [];

    for (const mon of state.pokemon) {
      if (getPokemonGroupId(mon) !== familyId || mon.location === 'breeding') continue;
      if (mon.location === 'habitat') {
        habitat.push(mon);
      } else {
        reserve.push(mon);
      }
    }

    reserve.sort(comparePokemonQualityDesc);
    habitat.sort(comparePokemonQualityDesc);

    return { reserveMembers: reserve, habitatMembers: habitat };
  }, [state.pokemon, familyId]);

  const freeDittos = useMemo(() => {
    return state.pokemon.filter((p) => {
      const sp = getSpeciesById(p.speciesId);
      return Boolean(sp?.isDitto && p.location !== 'breeding');
    });
  }, [state.pokemon]);

  const pendingEvolutions = useMemo(() => {
    if (familyId === null) return [];
    return state.pokemon.filter(
      (p) => getPokemonGroupId(p) === familyId && p.pendingEvolution === true,
    );
  }, [state.pokemon, familyId]);

  const mateSearchInfo = useMemo(
    () => (familyId !== null ? findMateSearchInfoForGroup(state, familyId) : null),
    [state, familyId],
  );

  if (familyId === null || !groupSpecies || !baseSpecies || !config) {
    return null;
  }

  const isUnbranched = isUnbranchedPreEvoGroup(familyId);
  const displaySpecies = getDisplaySpeciesForGroup(state, familyId) ?? groupSpecies;
  const hasPreEvolutions = groupHasPreEvolutions(familyId);
  const validPairs = findValidBreedingPairs(breeders);
  const backlogStats = getGroupBacklogStats(state, familyId);
  const attention = evaluateGroupBreedingAttention(state, familyId);
  const activeBreedingEgg = state.eggs.find(
    (e) => e.source === 'breeding' && getEggGroupId(e) === familyId,
  );
  const activeEggSpecies = activeBreedingEgg
    ? getSpeciesById(activeBreedingEgg.speciesId)
    : undefined;
  const activeEggProgressPct =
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
      : 0;
  const isBranched = familyHasBranchedEvolution(groupSpecies.baseStageId);
  const cycleSeconds = BREEDING_CYCLE_SECONDS[baseSpecies.growthTier];
  const breedingProgressPct = Math.min(
    100,
    ((config.breedingProgress ?? 0) / cycleSeconds) * 100,
  );

  // Hábitats desbloqueados compatibles con la etapa final del grupo o sus ejemplares poseídos
  const unlockedCompatibleHabitats: HabitatId[] = Array.from(
    new Set([
      ...getCompatibleHabitatIds(groupSpecies),
      ...[...reserveMembers, ...habitatMembers].flatMap((m) => {
        const sp = getSpeciesById(m.speciesId);
        return sp ? getCompatibleHabitatIds(sp) : [];
      }),
    ]),
  ).filter((hId) => state.habitats[hId]?.unlocked);

  const hasDittoInBreeding = breeders.some((b) => getSpeciesById(b.speciesId)?.isDitto);
  const canAssignDittoHere =
    !isUnbranched &&
    !groupSpecies.isDitto &&
    !hasDittoInBreeding &&
    breeders.length < MAX_BREEDERS_PER_SPECIES &&
    freeDittos.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Detalle de grupo ${displaySpecies.name}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-800 bg-slate-900 shadow-2xl sm:rounded-2xl">
        {/* Cabecera fija */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/80 px-4 py-3">
          <div className="flex items-center gap-3">
            <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={52} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-400">
                  {formatSpeciesNumber(displaySpecies.id)}
                </span>
                <h2 className="text-base font-bold text-white">
                  {displaySpecies.name}
                  {isUnbranched ? ' (Sin rama)' : ''}
                </h2>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {displaySpecies.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
                {isBranched && (
                  <span className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                    Evolución ramificada
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de familia"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Contenido con scroll */}
        <div className="space-y-5 overflow-y-auto p-4">
          {/* 1. Evoluciones ramificadas pendientes */}
          {pendingEvolutions.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-fuchsia-500/50 bg-fuchsia-950/25 p-3.5">
              <h3 className="text-sm font-bold text-fuchsia-200">
                ✨ Evolución ramificada pendiente ({pendingEvolutions.length})
              </h3>
              {pendingEvolutions.map((mon) => {
                const sp = getSpeciesById(mon.speciesId);
                const options = getAvailableEvolutions(mon);
                if (!sp || options.length === 0) return null;

                return (
                  <div
                    key={mon.uid}
                    className="space-y-2 rounded-xl border border-fuchsia-500/30 bg-slate-950/70 p-3"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-200">
                      <PokemonSprite
                        slug={sp.slug}
                        name={sp.name}
                        isShiny={mon.isShiny}
                        size={36}
                      />
                      <span>
                        <strong>{sp.name}</strong> (Nv.{mon.level} · IVs{' '}
                        {calculateIvPercent(mon.ivs)}%) está listo para elegir rama:
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {options.map((opt) => {
                        const target = getSpeciesById(opt.id);
                        if (!target) return null;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => store.chooseEvolutionBranch(mon.uid, opt.id)}
                            className="flex min-h-11 items-center gap-2 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-fuchsia-500/30"
                          >
                            <PokemonSprite
                              slug={target.slug}
                              name={target.name}
                              isShiny={mon.isShiny}
                              size={32}
                            />
                            <span>{target.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. Zona de Cría (1 pareja intocable) */}
          {isUnbranched ? (
            <div className="rounded-2xl border border-fuchsia-500/30 bg-fuchsia-950/20 p-3.5 text-xs text-fuchsia-100">
              <strong>Sin rama elegida:</strong> sube de nivel para elegir su evolución final y habilitar su pareja de cría.
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Zona de Cría
                  </h3>
                  <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-200">
                    {breeders.length}/{MAX_BREEDERS_PER_SPECIES}
                  </span>
                  {validPairs.length > 0 ? (
                    backlogStats.pauseReason === 'incubating' ? (
                      <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-semibold text-indigo-200">
                        🥚 Incubando
                      </span>
                    ) : backlogStats.pauseReason === 'backlog_full' ? (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        ⏸ Backlog {backlogStats.totalCount}/{MAX_BACKLOG_PER_GROUP}
                      </span>
                    ) : backlogStats.pauseReason === 'untouchables_full' ? (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        ⏸ Shinies {backlogStats.untouchableCount}/{MAX_BACKLOG_PER_GROUP}
                      </span>
                    ) : backlogStats.pauseReason === 'waiting_evolution' ? (
                      <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[11px] font-semibold text-cyan-200">
                        ⏳ Esperando evo ({backlogStats.waitingEvolutionCount})
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        ✓ Activa · {Math.round(breedingProgressPct)}%
                      </span>
                    )
                  ) : (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                      ♂ + ♀ o Ditto
                    </span>
                  )}
                  {validPairs.length > 0 && breeders.filter((b) => b.isShiny).length >= 2 && (
                    <span
                      className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40"
                      title="Ambos progenitores son Shiny: probabilidad 1/2048"
                    >
                      💫 2× Shiny · 1/2048
                    </span>
                  )}
                  {validPairs.length > 0 && breeders.filter((b) => b.isShiny).length === 1 && (
                    <span
                      className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                      title="1 progenitor Shiny: probabilidad 1/4096"
                    >
                      ✨ 1× Shiny · 1/4096
                    </span>
                  )}
                </div>

                {canAssignDittoHere && (
                  <button
                    type="button"
                    onClick={() => store.assignToBreeding(freeDittos[0].uid, familyId)}
                    className="min-h-10 rounded-xl bg-pink-500/20 px-3 text-xs font-semibold text-pink-200 ring-1 ring-pink-400/40 hover:bg-pink-500/30"
                  >
                    + Ditto ({freeDittos.length})
                  </button>
                )}
              </div>

              {activeBreedingEgg && (
                <div className="flex items-center gap-3 rounded-xl border border-indigo-500/40 bg-indigo-950/30 px-3 py-2">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950/80">
                    {activeEggSpecies ? (
                      <EggGraphic
                        primaryType={activeEggSpecies.types[0]}
                        secondaryType={activeEggSpecies.types[1] ?? null}
                        speciesId={activeBreedingEgg.speciesId}
                        isLegendary={activeBreedingEgg.isLegendary}
                        size={44}
                      />
                    ) : (
                      <span className="text-xl">🥚</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-indigo-100">
                        {activeEggSpecies?.name ?? `#${activeBreedingEgg.speciesId}`}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-bold text-amber-300">
                        {formatDuration(activeBreedingEgg.ticksRemaining)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                      <div
                        className="h-full rounded-full bg-indigo-400 transition-all duration-500"
                        style={{ width: `${activeEggProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {validPairs.length > 0 && !activeBreedingEgg && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      backlogStats.pauseReason ? 'bg-amber-400/70' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${breedingProgressPct}%` }}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {Array.from({ length: MAX_BREEDERS_PER_SPECIES }, (_, idx) => {
                  const mon = breeders[idx];
                  if (!mon) {
                    return (
                      <div
                        key={`slot-${idx}`}
                        className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/40 text-xs text-slate-500"
                      >
                        Slot #{idx + 1} vacío
                      </div>
                    );
                  }
                  const sp = getSpeciesById(mon.speciesId);
                  if (!sp) return null;
                  const starNature = isBestNatureForEvaluation(mon);
                  const starAbility = isBestAbilityForEvaluation(mon);
                  const isPerfect = isPerfectPokemon(mon);
                  const ivPct = calculateIvPercent(mon.ivs);
                  const score = calculateGeneticScore(mon);

                  return (
                    <div
                      key={mon.uid}
                      className="space-y-2 rounded-xl border border-emerald-500/35 bg-slate-900/90 p-2.5"
                    >
                      {/* Cabecera compacta del reproductor */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={48}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-bold text-white">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={
                                    mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              <span className="font-mono text-[11px] font-medium text-slate-400">
                                Nv.{mon.level}
                              </span>
                              {isPerfect && (
                                <span title="Perfecto (6×31 + Nat ★ + Hab ★)">⭐</span>
                              )}
                              {mon.isShiny && (
                                <span className="text-amber-300" title="Shiny">
                                  ✨
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                              <span className="font-mono font-bold text-emerald-300">
                                {ivPct}%
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="font-mono text-slate-400">
                                Sc {score}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => store.moveToPc(mon.uid)}
                          className="min-h-9 shrink-0 rounded-lg bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          Retirar
                        </button>
                      </div>

                      {/* Badges visuales de Naturaleza y Habilidad */}
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            starNature
                              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                              : 'bg-slate-800/90 text-slate-300'
                          }`}
                        >
                          {starNature ? '★ ' : ''}
                          {mon.nature}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            starAbility
                              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                              : 'bg-slate-800/90 text-slate-300'
                          }`}
                        >
                          {starAbility ? '★ ' : ''}
                          {mon.ability}
                        </span>
                      </div>

                      {/* Rejilla visual de los 6 IVs */}
                      <div className="grid grid-cols-6 gap-1 rounded-lg bg-slate-950/90 px-1.5 py-1.5 text-center">
                        {IV_LABELS.map(({ key, label }) => {
                          const val = mon.ivs[key];
                          return (
                            <div key={key}>
                              <div className="text-[9px] font-medium text-slate-500">
                                {label}
                              </div>
                              <div
                                className={`font-mono text-xs font-bold ${
                                  val === 31
                                    ? 'text-amber-300'
                                    : val >= 28
                                      ? 'text-emerald-300'
                                      : val >= 20
                                        ? 'text-sky-200'
                                        : 'text-slate-400'
                                }`}
                              >
                                {val}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Botón de buscar pareja (cuando falta ♂ o ♀ en esta especie) */}
          {mateSearchInfo && (() => {
            const genderSymbol = mateSearchInfo.missingGender === 'M' ? '♂' : '♀';
            const starterPasses = getStarterExpeditionPasses(state);
            const mateBoostPayload = matePeBoostEnabled
              ? {
                  targetSpeciesIds: mateSearchInfo.targetWildSpeciesIds,
                  targetGender: mateSearchInfo.missingGender,
                  groupSpeciesId: groupSpecies.id,
                }
              : undefined;
            const freePassCheck = canStartExpedition(state, mateSearchInfo.zone.id, {
              useFreePass: true,
              mateSearchBoost: mateBoostPayload,
            });
            const paidCheck = canStartExpedition(state, mateSearchInfo.zone.id, {
              useFreePass: false,
              mateSearchBoost: mateBoostPayload,
            });
            const showDualButtons = starterPasses > 0;
            const hasEnoughPe = state.specialPoints >= mateSearchInfo.peBoostCost;

            return (
              <div className="space-y-2.5 rounded-2xl border border-pink-500/35 bg-pink-950/15 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-white">
                      <span>💞 Buscar pareja</span>
                      <span
                        className={
                          mateSearchInfo.missingGender === 'M'
                            ? 'text-sky-300'
                            : 'text-pink-300'
                        }
                      >
                        {genderSymbol}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                        {mateSearchInfo.zone.icon} {mateSearchInfo.zone.name}
                      </span>
                      {mateSearchInfo.isCapturedOriginZone && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Zona de captura
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Coste de expedición:{' '}
                      <strong className="text-amber-300">
                        {formatMoney(mateSearchInfo.zone.entryCost)}
                      </strong>
                      {starterPasses > 0 && (
                        <>
                          {' '}·{' '}
                          <span className="text-emerald-300">
                            {starterPasses} pase{starterPasses === 1 ? '' : 's'} gratis
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {hasActiveExpedition ? (
                  <button
                    type="button"
                    onClick={onGoToActiveExpedition}
                    className="min-h-11 w-full rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Tienes una expedición en curso · Ir a Explorar →
                  </button>
                ) : (
                  <>
                    <label
                      className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                        hasEnoughPe || matePeBoostEnabled
                          ? 'cursor-pointer border-fuchsia-500/35 bg-fuchsia-950/20'
                          : 'cursor-not-allowed border-slate-800 bg-slate-900/60 opacity-60'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-fuchsia-200">
                          ✨ Cebo de Pareja ({mateSearchInfo.peBoostCost} PE)
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-300">
                          {Math.round(MATE_SEARCH_SPECIES_CHANCE * 100)}% especie ·{' '}
                          {Math.round(MATE_SEARCH_GENDER_CHANCE * 100)}% {genderSymbol}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!hasEnoughPe && !matePeBoostEnabled}
                        checked={matePeBoostEnabled}
                        onChange={(e) =>
                          setMateBoostFamilyId(e.target.checked ? familyId : null)
                        }
                        className="h-4 w-4 shrink-0 accent-fuchsia-400"
                      />
                    </label>

                    {showDualButtons ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!freePassCheck.ok}
                          title={!freePassCheck.ok ? freePassCheck.error : undefined}
                          onClick={() =>
                            onStartMateSearch(mateSearchInfo.zone.id, {
                              useFreePass: true,
                              mateSearchBoost: mateBoostPayload,
                            })
                          }
                          className={`min-h-11 w-full rounded-xl px-2.5 text-xs font-bold transition ${
                            freePassCheck.ok
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'cursor-not-allowed bg-slate-800 text-slate-400'
                          }`}
                        >
                          {matePeBoostEnabled
                            ? `🎟️ Pase + ${mateSearchInfo.peBoostCost} PE`
                            : `🎟️ Buscar pareja ${genderSymbol}`}
                        </button>
                        <button
                          type="button"
                          disabled={!paidCheck.ok}
                          title={!paidCheck.ok ? paidCheck.error : undefined}
                          onClick={() =>
                            onStartMateSearch(mateSearchInfo.zone.id, {
                              useFreePass: false,
                              mateSearchBoost: mateBoostPayload,
                            })
                          }
                          className={`min-h-11 w-full rounded-xl border px-2.5 text-xs font-bold transition ${
                            paidCheck.ok
                              ? 'border-slate-600 bg-slate-800 text-white hover:border-emerald-400 hover:bg-slate-700'
                              : 'cursor-not-allowed border-slate-800 bg-slate-900/70 text-slate-500'
                          }`}
                        >
                          {matePeBoostEnabled
                            ? `${formatMoney(mateSearchInfo.zone.entryCost)} + ${mateSearchInfo.peBoostCost} PE`
                            : `Pagar ${formatMoney(mateSearchInfo.zone.entryCost)}`}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!paidCheck.ok}
                        title={!paidCheck.ok ? paidCheck.error : undefined}
                        onClick={() =>
                          onStartMateSearch(mateSearchInfo.zone.id, {
                            useFreePass: false,
                            mateSearchBoost: mateBoostPayload,
                          })
                        }
                        className={`min-h-11 w-full rounded-xl px-4 text-xs font-bold transition ${
                          paidCheck.ok
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'cursor-not-allowed bg-slate-800 text-slate-400'
                        }`}
                      >
                        {!paidCheck.ok
                          ? paidCheck.error
                          : `💞 Buscar pareja ${genderSymbol} (${formatMoney(mateSearchInfo.zone.entryCost)}${matePeBoostEnabled ? ` + ${mateSearchInfo.peBoostCost} PE` : ''})`}
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {/* 3. Automatización del grupo */}
          <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2">
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
              <div>
                <div className="text-xs font-bold text-white">
                  Suelta automática (solo mejoras)
                </div>
                <div className="text-[11px] text-slate-400">
                  Conserva en Reserva solo mejoras de tus reproductores y envía el resto al
                  hábitat compatible. Si está lleno o bloqueado, espera en cola (máx.{' '}
                  {MAX_BACKLOG_PER_GROUP}) antes de liberar.
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.autoRelease}
                onChange={(e) =>
                  store.updateFamilyConfig(familyId, { autoRelease: e.target.checked })
                }
                className="h-5 w-5 accent-emerald-400"
              />
            </label>

            <label
              className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 ${
                config.autoRelease ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-white">Soltar también Shinies</div>
                <div className="text-[11px] text-slate-400">
                  Desactivado: los Shinies son intocables ({MAX_BACKLOG_PER_GROUP} Shinies pausan
                  la cría).
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!config.autoRelease}
                checked={config.autoReleaseShinies ?? false}
                onChange={(e) =>
                  store.updateFamilyConfig(familyId, { autoReleaseShinies: e.target.checked })
                }
                className="h-5 w-5 accent-amber-400"
              />
            </label>

            {hasPreEvolutions && (
              <label
                className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 sm:col-span-2 ${
                  config.autoRelease ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    Soltar solo última etapa evolutiva
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Retiene en Reserva las crías pre-evolucionadas hasta alcanzar su etapa final
                    (+₽ por evolución y compatibilidad con su 2.º tipo) antes de enviarlas al
                    hábitat o soltarlas.
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!config.autoRelease}
                  checked={config.autoReleaseFinalStageOnly ?? false}
                  onChange={(e) =>
                    store.updateFamilyConfig(familyId, {
                      autoReleaseFinalStageOnly: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-cyan-400"
                />
              </label>
            )}

            <label
              className={`flex flex-col justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs sm:col-span-2 ${
                config.autoRelease ? '' : 'opacity-55'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-bold text-white">Hábitat destino automático</span>
                {!config.autoRelease && (
                  <span className="text-[10px] text-slate-400">
                    Solo activo con Suelta automática
                  </span>
                )}
              </div>
              <select
                disabled={!config.autoRelease}
                value={config.targetHabitatId ?? ''}
                onChange={(e) =>
                  store.updateFamilyConfig(familyId, {
                    targetHabitatId: (e.target.value || null) as HabitatId | null,
                  })
                }
                className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none disabled:cursor-not-allowed"
              >
                <option value="">Automático (esperar hábitat compatible)</option>
                {unlockedCompatibleHabitats.map((hId) => (
                  <option key={hId} value={hId}>
                    {HABITAT_MAP[hId].icon} {HABITAT_MAP[hId].name} ({HABITAT_MAP[hId].type})
                  </option>
                ))}
              </select>
            </label>

            {isBranched && (
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 sm:col-span-2">
                <div>
                  <div className="text-xs font-bold text-white">
                    Auto-evolucionar rama heredada
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Si una cría hereda una rama de sus padres, evoluciona automáticamente al alcanzar el nivel.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.autoEvolveBranch}
                  onChange={(e) =>
                    store.updateFamilyConfig(familyId, {
                      autoEvolveBranch: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-fuchsia-400"
                />
              </label>
            )}
          </div>

          {/* 4. Ejemplares en Reserva (listado principal limpio, sin mezclar hábitats) */}
          {(() => {
            const renderMemberCard = (mon: PokemonInstance) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;

              const starNature = isBestNatureForEvaluation(mon);
              const starAbility = isBestAbilityForEvaluation(mon);
              const isPerfect = isPerfectPokemon(mon);
              const ivPct = calculateIvPercent(mon.ivs);
              const score = calculateGeneticScore(mon);
              const upgradeInfo = attention.candidateUpgrades[mon.uid];
              const isReadySpeciesForBreeding =
                !isUnbranched &&
                isEligibleBreeder(sp) &&
                !sp.isDitto &&
                sp.id === groupSpecies.id;
              const canAddDirectlyToBreeding =
                isReadySpeciesForBreeding &&
                breeders.length < MAX_BREEDERS_PER_SPECIES &&
                (breeders.length === 0 || areBreedersCompatible(breeders[0], mon));
              const replaceableBreeder =
                isReadySpeciesForBreeding && !canAddDirectlyToBreeding
                  ? breeders.find((b) => {
                      const others = breeders.filter((o) => o.uid !== b.uid);
                      return others.every((o) => areBreedersCompatible(o, mon));
                    }) ?? null
                  : null;
              const isUntouchable =
                (mon.location === 'evaluation' || mon.location === 'pc') &&
                isUntouchableInBacklog(mon, config);
              const compatUnlockedHabitats = getCompatibleHabitatIds(sp).filter(
                (hId) => state.habitats[hId]?.unlocked,
              );
              const inheritedBranch = mon.inheritedBranchId
                ? getSpeciesById(mon.inheritedBranchId)
                : undefined;
              const habitatWarning = getPokemonExposureWarning(state, mon.uid, 'habitat');
              const releaseWarning = getPokemonExposureWarning(state, mon.uid, 'release');
              const pendingHabitatConfirm =
                confirmHabitatMove && confirmHabitatMove.uid === mon.uid
                  ? confirmHabitatMove
                  : null;

              return (
                <article
                  key={mon.uid}
                  className={`space-y-2.5 rounded-2xl border bg-slate-950/70 p-3 ${
                    upgradeInfo
                      ? 'border-emerald-500/50 ring-1 ring-emerald-400/20'
                      : 'border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <PokemonSprite
                        slug={sp.slug}
                        name={sp.name}
                        isShiny={mon.isShiny}
                        size={52}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white">
                          <span>{sp.name}</span>
                          {mon.gender && (
                            <span
                              className={
                                mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                              }
                            >
                              {mon.gender === 'M' ? '♂' : '♀'}
                            </span>
                          )}
                          <span className="text-xs font-medium text-slate-400">
                            Nv.{mon.level}
                          </span>
                          {mon.pendingAutoRelease && (
                            <span
                              className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 ring-1 ring-sky-400/35"
                              title="En cola esperando hueco o desbloqueo de un hábitat compatible"
                            >
                              ⏳ En espera de hábitat
                            </span>
                          )}
                          {upgradeInfo && (
                            <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                              ⬆️ {upgradeInfo.label}
                            </span>
                          )}
                          {habitatWarning && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              ⚠️ {habitatWarning.title}
                            </span>
                          )}
                          {isPerfect && (
                            <span
                              className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/35"
                              title="6×31 IVs + Naturaleza ★ + Habilidad ★"
                            >
                              ⭐ Perfecto
                            </span>
                          )}
                          {mon.isShiny && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                              ✨ Shiny{isUntouchable ? ' · 🔒' : ''}
                            </span>
                          )}
                          {inheritedBranch && (
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200">
                              Rama → {inheritedBranch.name}
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                          <span
                            className={
                              starNature ? 'font-semibold text-amber-300' : 'text-slate-300'
                            }
                          >
                            {starNature ? '★ ' : ''}
                            {mon.nature}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span
                            className={
                              starAbility ? 'font-semibold text-amber-300' : 'text-slate-300'
                            }
                          >
                            {starAbility ? '★ ' : ''}
                            {mon.ability}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200">
                        {mon.location === 'habitat' && mon.habitatId ? (
                          <>
                            <TypeIcon type={HABITAT_MAP[mon.habitatId].type} size={14} />
                            <span>{HABITAT_MAP[mon.habitatId].type}</span>
                          </>
                        ) : mon.pendingAutoRelease ? (
                          <span className="text-sky-200">⏳ En cola</span>
                        ) : (
                          'Reserva'
                        )}
                      </span>
                      <div className="mt-1 text-[11px] text-slate-400">
                        IVs <strong className="text-emerald-300">{ivPct}%</strong> · Score{' '}
                        {score}
                      </div>
                    </div>
                  </div>

                  {/* Desglose compacto de los 6 IVs */}
                  <div className="grid grid-cols-6 gap-1 rounded-xl bg-slate-900/90 p-2 text-center">
                    {IV_LABELS.map(({ key, label }) => {
                      const val = mon.ivs[key];
                      return (
                        <div key={key}>
                          <div className="text-[10px] text-slate-500">{label}</div>
                          <div
                            className={`font-mono text-xs font-bold ${
                              val === 31
                                ? 'text-amber-300'
                                : val >= 28
                                  ? 'text-emerald-300'
                                  : val >= 20
                                    ? 'text-sky-200'
                                    : 'text-slate-300'
                            }`}
                          >
                            {val}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Confirmación con aviso al enviar último Pokémon o último de su género a hábitat */}
                  {pendingHabitatConfirm && (
                    <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-950/35 p-2.5">
                      <p className="text-xs font-semibold text-amber-200">
                        ⚠️ {pendingHabitatConfirm.warning.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            store.assignToHabitat(mon.uid, pendingHabitatConfirm.habitatId);
                            setConfirmHabitatMove(null);
                          }}
                          className="min-h-10 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                        >
                          Enviar a {HABITAT_MAP[pendingHabitatConfirm.habitatId].type} igualmente
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmHabitatMove(null)}
                          className="min-h-10 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Aviso de seguridad al confirmar suelta */}
                  {confirmReleaseUid === mon.uid && releaseWarning && (
                    <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 px-3 py-2 text-xs font-semibold text-rose-200">
                      ⚠️ {releaseWarning.message}
                    </div>
                  )}

                  {/* Acciones rápidas */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canAddDirectlyToBreeding && (
                      <button
                        type="button"
                        onClick={() => store.assignToBreeding(mon.uid)}
                        className="min-h-11 rounded-xl bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30"
                      >
                        A Cría
                      </button>
                    )}

                    {replaceableBreeder && (
                      <button
                        type="button"
                        onClick={() => store.replaceBreeder(mon.uid, replaceableBreeder.uid)}
                        className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                          upgradeInfo
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/25'
                        }`}
                      >
                        Reemplazar{' '}
                        {replaceableBreeder.gender === 'M'
                          ? '♂'
                          : replaceableBreeder.gender === 'F'
                            ? '♀'
                            : getSpeciesById(replaceableBreeder.speciesId)?.isDitto
                              ? 'Ditto'
                              : 'Cría'}
                      </button>
                    )}

                    {compatUnlockedHabitats.map((hId) => {
                      const alreadyHere =
                        mon.location === 'habitat' && mon.habitatId === hId;
                      const hState = state.habitats[hId];
                      const isFull =
                        !alreadyHere && hState.pokemonUids.length >= hState.capacity;

                      return (
                        <button
                          key={hId}
                          type="button"
                          disabled={alreadyHere || isFull}
                          onClick={() => {
                            if (habitatWarning) {
                              setConfirmReleaseUid(null);
                              setConfirmHabitatMove({
                                uid: mon.uid,
                                habitatId: hId,
                                warning: habitatWarning,
                              });
                              return;
                            }
                            store.assignToHabitat(mon.uid, hId);
                          }}
                          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
                            alreadyHere
                              ? 'cursor-default bg-slate-800/70 text-emerald-300'
                              : isFull
                                ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                                : 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-500/30'
                          }`}
                        >
                          {alreadyHere ? (
                            <>
                              <TypeIcon type={HABITAT_MAP[hId].type} size={14} />
                              <span>En {HABITAT_MAP[hId].type}</span>
                            </>
                          ) : (
                            <>
                              <span>→</span>
                              <TypeIcon type={HABITAT_MAP[hId].type} size={14} />
                              <span>{HABITAT_MAP[hId].type}</span>
                            </>
                          )}
                        </button>
                      );
                    })}

                    {mon.location !== 'pc' && (
                      <button
                        type="button"
                        onClick={() => store.moveToPc(mon.uid)}
                        className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        A Reserva
                      </button>
                    )}

                    {confirmReleaseUid === mon.uid ? (
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            store.releasePokemon(mon.uid);
                            setConfirmReleaseUid(null);
                          }}
                          className="min-h-11 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white hover:bg-rose-400"
                        >
                          Confirmar soltar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReleaseUid(null)}
                          className="min-h-11 rounded-xl bg-slate-800 px-2.5 text-xs font-semibold text-slate-300"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmHabitatMove(null);
                          setConfirmReleaseUid(mon.uid);
                        }}
                        className="ml-auto min-h-11 rounded-xl bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35 hover:bg-rose-500/25"
                      >
                        Soltar
                      </button>
                    )}
                  </div>
                </article>
              );
            };

            return (
              <>
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      En Reserva ({reserveMembers.length})
                    </h3>
                    <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                      Reserva:{' '}
                      <strong className="text-amber-300">
                        {backlogStats.totalCount}/{MAX_BACKLOG_PER_GROUP}
                      </strong>{' '}
                      ({backlogStats.backlogCount} en reserva · {backlogStats.eggCount} huevo
                      {backlogStats.eggCount === 1 ? '' : 's'})
                    </span>
                  </div>

                  {reserveMembers.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
                      No tienes ejemplares de esta especie en Reserva.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {reserveMembers.map((mon) => renderMemberCard(mon))}
                    </div>
                  )}
                </div>

                {/* 5. Acordeón colapsado por defecto con ejemplares alojados en hábitats */}
                {habitatMembers.length > 0 && (
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/50">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHabitatsFamilyId((prev) =>
                          prev === familyId ? null : familyId,
                        )
                      }
                      aria-expanded={showHabitatMembers}
                      className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-900/70"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">
                          {showHabitatMembers ? '▾' : '▸'}
                        </span>
                        <span className="text-xs font-bold text-slate-200">
                          En hábitats ({habitatMembers.length})
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {showHabitatMembers ? 'Ocultar' : 'Mostrar si quieres rescatar alguno'}
                      </span>
                    </button>

                    {showHabitatMembers && (
                      <div className="space-y-2.5 border-t border-slate-800 p-3">
                        {habitatMembers.map((mon) => renderMemberCard(mon))}
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
