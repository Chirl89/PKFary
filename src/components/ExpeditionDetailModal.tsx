import { useMemo } from 'react';
import type { ExpeditionZone } from '../data/expeditions';
import {
  areWildDittosUnlocked,
  canStartExpedition,
  getActiveTutorialStep,
  getSeenSpeciesSet,
  getZoneBucketProbabilities,
  getZoneEncounterPool,
  LEGENDARY_RADAR_PE_COST,
  STARTER_EXPEDITION_MAX_PASSES,
  type StartExpeditionOptions,
} from '../engine';
import type { SaveState, Species } from '../types';
import { formatMoney } from '../utils/formatters';
import { ExpeditionZoneIcon } from './ExpeditionIcons';
import {
  CrownIcon,
  LockIcon,
  SparkleIcon,
  TicketIcon,
} from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';

interface ExpeditionDetailModalProps {
  zone: ExpeditionZone | null;
  state: SaveState;
  regionUnlocked: boolean;
  legendariesUnlocked: boolean;
  lockReason: string | null;
  starterPasses: number;
  radarEnabled: boolean;
  onToggleRadar: (enabled: boolean) => void;
  onStartExpedition: (options: StartExpeditionOptions) => void;
  onClose: () => void;
}

interface RarityBucketView {
  key: 'common' | 'uncommon' | 'rare' | 'special' | 'legendaries';
  label: string;
  badgeClass: string;
  probabilityPct: number;
  species: Species[];
}

export function ExpeditionDetailModal({
  zone,
  state,
  regionUnlocked,
  legendariesUnlocked,
  lockReason,
  starterPasses,
  radarEnabled,
  onToggleRadar,
  onStartExpedition,
  onClose,
}: ExpeditionDetailModalProps) {
  const caughtSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );
  const seenSet = useMemo(() => getSeenSpeciesSet(state), [state]);

  const poolData = useMemo(() => {
    if (!zone) return null;
    const includeWildDitto = areWildDittosUnlocked(state);
    const fullPool = getZoneEncounterPool(zone, undefined, { includeWildDitto });
    const activePool = getZoneEncounterPool(zone, state.discoveredSpeciesIds, {
      includeWildDitto,
    });
    const effectiveRadarForOdds =
      regionUnlocked &&
      legendariesUnlocked &&
      radarEnabled &&
      activePool.legendaries.length > 0;
    const bucketOdds = getZoneBucketProbabilities(
      zone,
      state.discoveredSpeciesIds,
      effectiveRadarForOdds,
      includeWildDitto,
    );
    const visibleSpecies = legendariesUnlocked
      ? fullPool.all
      : fullPool.all.filter((sp) => !sp.isLegendary);

    const sortBucket = (list: readonly Species[]): Species[] =>
      [...list].sort((a, b) => {
        const aRank = caughtSet.has(a.id) ? 1 : seenSet.has(a.id) ? 0 : 2;
        const bRank = caughtSet.has(b.id) ? 1 : seenSet.has(b.id) ? 0 : 2;
        if (aRank !== bRank) return aRank - bRank;
        return a.id - b.id;
      });

    const rawBuckets: RarityBucketView[] = [
      {
        key: 'common',
        label: 'Común',
        badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
        probabilityPct: bucketOdds.common,
        species: sortBucket(fullPool.common),
      },
      {
        key: 'uncommon',
        label: 'Poco común',
        badgeClass: 'border-sky-500/35 bg-sky-500/15 text-sky-300',
        probabilityPct: bucketOdds.uncommon,
        species: sortBucket(fullPool.uncommon),
      },
      {
        key: 'rare',
        label: 'Raro',
        badgeClass: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
        probabilityPct: bucketOdds.rare,
        species: sortBucket(fullPool.rare),
      },
      {
        key: 'special',
        label: 'Especial',
        badgeClass: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
        probabilityPct: bucketOdds.special,
        species: sortBucket(fullPool.special),
      },
    ];
    if (legendariesUnlocked) {
      rawBuckets.push({
        key: 'legendaries',
        label: 'Legendario',
        badgeClass: 'border-fuchsia-500/40 bg-fuchsia-500/20 text-fuchsia-200',
        probabilityPct: bucketOdds.legendaries,
        species: sortBucket(fullPool.legendaries),
      });
    }
    const buckets = rawBuckets.filter((bucket) => bucket.species.length > 0);

    const caughtCount = visibleSpecies.filter((sp) => caughtSet.has(sp.id)).length;
    const seenCount = visibleSpecies.filter(
      (sp) => caughtSet.has(sp.id) || seenSet.has(sp.id),
    ).length;

    return {
      buckets,
      totalCount: visibleSpecies.length,
      caughtCount,
      seenCount,
      pendingLegendariesCount: legendariesUnlocked ? activePool.legendaries.length : 0,
      totalLegendariesCount: legendariesUnlocked ? fullPool.legendaries.length : 0,
    };
  }, [
    zone,
    state,
    regionUnlocked,
    legendariesUnlocked,
    radarEnabled,
    caughtSet,
    seenSet,
  ]);

  if (!zone || !poolData) return null;

  const effectiveRadar =
    regionUnlocked &&
    legendariesUnlocked &&
    radarEnabled &&
    poolData.pendingLegendariesCount > 0;

  const freePassCheck = canStartExpedition(state, zone.id, {
    useLegendaryRadar: effectiveRadar,
    useFreePass: true,
  });
  const paidCheck = canStartExpedition(state, zone.id, {
    useLegendaryRadar: effectiveRadar,
    useFreePass: false,
  });
  const showDualActionButtons =
    regionUnlocked && poolData.totalCount > 0 && starterPasses > 0;
  const isCompleted =
    poolData.totalCount > 0 && poolData.caughtCount >= poolData.totalCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0d12]/80 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalles de la expedición ${zone.zoneLabel}`}
      data-focus-scope="modal"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden p-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10"
              style={{ backgroundColor: `${zone.accentColor}26` }}
              aria-hidden="true"
            >
              <ExpeditionZoneIcon icon={zone.icon} size={28} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate text-base font-bold text-white">
                  {zone.zoneLabel}
                </h2>
                {isCompleted && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    ✓ 100%
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>{zone.safariBalls} Safari Balls</span>
                <span>·</span>
                <span>{zone.encountersPerRun} encuentros</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalles de expedición"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <p className="text-xs leading-relaxed text-slate-300">
            {zone.description}
          </p>

          {!regionUnlocked && lockReason && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-950/30 px-3.5 py-2.5 text-xs font-medium text-amber-200">
              <LockIcon size={14} />
              <span>{lockReason}</span>
            </div>
          )}

          {/* Barra resumen de descubrimientos */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/65 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-slate-400">
                Vistos:{' '}
                <strong className="text-sky-300">
                  {poolData.seenCount}/{poolData.totalCount}
                </strong>
              </span>
              <span className="text-slate-400">
                Capturados:{' '}
                <strong className="text-emerald-300">
                  {poolData.caughtCount}/{poolData.totalCount}
                </strong>
              </span>
            </div>
            {poolData.totalLegendariesCount > 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  poolData.pendingLegendariesCount > 0
                    ? 'bg-fuchsia-500/20 text-fuchsia-200'
                    : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                <CrownIcon size={11} />
                <span>
                  {poolData.pendingLegendariesCount > 0
                    ? `${poolData.pendingLegendariesCount}/${poolData.totalLegendariesCount} Legendarios pendientes`
                    : `${poolData.totalLegendariesCount}/${poolData.totalLegendariesCount} capturados`}
                </span>
              </span>
            )}
          </div>

          {/* Fauna agrupada por rareza real (cero spoilers en no vistos) */}
          <div className="space-y-3">
            {poolData.buckets.map((bucket) => {
              const bucketCaught = bucket.species.filter((sp) =>
                caughtSet.has(sp.id),
              ).length;
              return (
                <div
                  key={bucket.key}
                  className="space-y-2 rounded-2xl border border-slate-800/90 bg-slate-950/55 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${bucket.badgeClass}`}
                      >
                        {bucket.label}
                      </span>
                      {bucket.probabilityPct > 0 && (
                        <span className="font-mono text-[10px] font-bold text-slate-300">
                          ~{bucket.probabilityPct < 1 ? '<1' : Math.round(bucket.probabilityPct)}%
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {bucketCaught}/{bucket.species.length} capturados
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {bucket.species.map((sp) => {
                      const isCaught = caughtSet.has(sp.id);
                      const isSeen = !isCaught && seenSet.has(sp.id);

                      if (!isCaught && !isSeen) {
                        return (
                          <div
                            key={sp.id}
                            className="flex items-center gap-2 rounded-xl border border-dashed border-slate-800 bg-slate-900/50 px-2.5 py-2"
                          >
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800/80 text-sm font-extrabold text-slate-500"
                              aria-hidden="true"
                            >
                              ?
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-slate-500">
                                Desconocido
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-slate-600">
                                {bucket.key === 'legendaries' && <CrownIcon size={10} />}
                                <span>Sin avistar</span>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={sp.id}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                            isCaught
                              ? 'border-emerald-500/30 bg-emerald-500/10'
                              : 'border-amber-400/45 bg-amber-500/10'
                          }`}
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-950/60">
                            <PokemonSprite slug={sp.slug} name={sp.name} size={34} />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-white">
                              {sp.name}
                            </div>
                            <div
                              className={`flex items-center gap-1 text-[10px] font-semibold ${
                                isCaught ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              {isCaught ? (
                                sp.isDitto ? (
                                  '✓ Capturado (único)'
                                ) : sp.isLegendary ? (
                                  <>
                                    <CrownIcon size={10} />
                                    <span>Capturado</span>
                                  </>
                                ) : (
                                  '✓ Capturado'
                                )
                              ) : (
                                'Visto'
                              )}
                            </div>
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

        {/* Pie fijo con Radar Legendario y botones de arranque */}
        <div className="shrink-0 space-y-2.5 border-t border-slate-800 px-4 py-3.5">
          {regionUnlocked &&
            legendariesUnlocked &&
            poolData.pendingLegendariesCount > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border border-fuchsia-500/35 bg-fuchsia-950/25 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-fuchsia-200">
                  <SparkleIcon size={14} />
                  <span>
                    Radar Legendario ({LEGENDARY_RADAR_PE_COST} PE · ×5 aparición)
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={effectiveRadar}
                  onChange={(e) => onToggleRadar(e.target.checked)}
                  className="h-4 w-4 accent-fuchsia-400"
                />
              </label>
            )}

          {showDualActionButtons ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!freePassCheck.ok}
                title={!freePassCheck.ok ? freePassCheck.error : undefined}
                onClick={() =>
                  onStartExpedition({
                    useLegendaryRadar: effectiveRadar,
                    useFreePass: true,
                  })
                }
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  freePassCheck.ok
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'cursor-not-allowed bg-slate-800 text-slate-400'
                } ${
                  getActiveTutorialStep(state) === 'expedition_caterpies' && freePassCheck.ok
                    ? 'tutorial-highlight'
                    : ''
                }`}
              >
                <TicketIcon size={14} />
                <span>
                  {effectiveRadar
                    ? `Pase (${starterPasses}/${STARTER_EXPEDITION_MAX_PASSES}) + ${LEGENDARY_RADAR_PE_COST} PE`
                    : `Pase gratis (${starterPasses}/${STARTER_EXPEDITION_MAX_PASSES})`}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  !paidCheck.ok ||
                  getActiveTutorialStep(state) === 'expedition_caterpies'
                }
                title={
                  getActiveTutorialStep(state) === 'expedition_caterpies'
                    ? 'Usa tu pase gratis en el tutorial'
                    : !paidCheck.ok
                      ? paidCheck.error
                      : undefined
                }
                onClick={() =>
                  onStartExpedition({
                    useLegendaryRadar: effectiveRadar,
                    useFreePass: false,
                  })
                }
                className={`min-h-11 w-full rounded-xl border px-3 text-xs font-bold transition ${
                  paidCheck.ok && getActiveTutorialStep(state) !== 'expedition_caterpies'
                    ? 'border-slate-600 bg-slate-800 text-white hover:border-emerald-400 hover:bg-slate-700'
                    : 'cursor-not-allowed border-slate-800 bg-slate-900/70 text-slate-500'
                }`}
              >
                {effectiveRadar
                  ? `${formatMoney(zone.entryCost)} + ${LEGENDARY_RADAR_PE_COST} PE`
                  : `Pagar ${formatMoney(zone.entryCost)}`}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!paidCheck.ok}
              onClick={() =>
                onStartExpedition({
                  useLegendaryRadar: effectiveRadar,
                  useFreePass: false,
                })
              }
              className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                paidCheck.ok
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed bg-slate-800 text-slate-400'
              }`}
            >
              {!regionUnlocked ? (
                <>
                  <LockIcon size={14} />
                  <span>Región bloqueada</span>
                </>
              ) : poolData.totalCount === 0 ? (
                'Sin especies en este bioma'
              ) : !paidCheck.ok ? (
                paidCheck.error
              ) : (
                `Explorar (${formatMoney(zone.entryCost)}${
                  effectiveRadar ? ` + ${LEGENDARY_RADAR_PE_COST} PE` : ''
                })`
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
