import { useMemo, useState } from 'react';
import { getExpeditionZonesByRegion } from '../data/expeditions';
import {
  getRegionDexProgress,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import {
  getRegionLockReason,
  getSeenSpeciesSet,
  getStarterExpeditionPassSecondsRemaining,
  getStarterExpeditionPasses,
  getZoneEncounterPool,
  STARTER_EXPEDITION_MAX_PASSES,
  type ExpeditionSession,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { CaptureScene } from '../components/CaptureScene';
import {
  ExpeditionZoneIcon,
  RegionEmblemIcon,
} from '../components/ExpeditionIcons';
import {
  CompassMapIcon,
  CrownIcon,
  LockIcon,
  TicketIcon,
} from '../components/PixelIcons';

interface ExpeditionViewProps {
  state: SaveState;
  activeExpedition: ExpeditionSession | null;
  onSelectZone: (zoneId: string) => void;
  store: GameStore;
}

export function ExpeditionView({
  state,
  activeExpedition,
  onSelectZone,
  store,
}: ExpeditionViewProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>('kanto');

  const caughtSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );
  const seenSet = useMemo(() => getSeenSpeciesSet(state), [state]);
  const starterPasses = getStarterExpeditionPasses(state);
  const nextPassSeconds = getStarterExpeditionPassSecondsRemaining(state);

  const regionProgressList = useMemo(
    () =>
      REGIONS.map((region) => ({
        region,
        unlocked: isRegionUnlocked(
          region.id,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        ),
        progress: getRegionDexProgress(region.id, state.discoveredSpeciesIds),
      })),
    [state.discoveredSpeciesIds, state.leagueProgress],
  );

  const selectedRegionEntry =
    regionProgressList.find((r) => r.region.id === selectedRegionId) ??
    regionProgressList[0];

  const zonesForRegion = useMemo(
    () => getExpeditionZonesByRegion(selectedRegionEntry.region.id),
    [selectedRegionEntry.region.id],
  );

  const lockReason = getRegionLockReason(state, selectedRegionEntry.region.id);

  if (activeExpedition) {
    return (
      <CaptureScene
        state={state}
        session={activeExpedition}
        onAction={(action, ballId) => store.performSafariAction(action, ballId)}
        onNextEncounter={store.nextExpeditionEncounter}
        onRepeatZone={(options) => {
          const zoneId = activeExpedition.zoneId;
          store.exitExpedition();
          store.startExpedition(zoneId, options);
        }}
        onExit={store.exitExpedition}
      />
    );
  }

  return (
    <section className="space-y-4">
      {/* Cabecera de expediciones por región (sin recuadro extra envolviendo los botones) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="hgss-pixel-shadow flex items-center gap-2 text-base font-extrabold text-white">
              <CompassMapIcon size={18} />
              <span>Expediciones por Región y Zona</span>
            </h2>
            <p className="text-xs text-slate-400">
              Pulsa una zona para ver su fauna y lanzar una expedición. Completa el 100 % de la región para abrir la siguiente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="hgss-hud-strip inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-200"
              title="Pases gratuitos válidos para cualquier zona desbloqueada: se recarga 1 cada 4 horas (máximo 6)."
            >
              <TicketIcon size={15} />
              <span>
                Pases gratis: {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES}
              </span>
              {nextPassSeconds > 0 && (
                <span className="ml-1 font-mono text-[11px] text-amber-300/90">
                  (+1 en {formatDuration(nextPassSeconds)})
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Selector de Regiones (Gen I -> Gen IX) */}
        <div className="flex gap-2 overflow-x-auto pb-1.5">
          {regionProgressList.map(({ region, unlocked, progress }) => {
            const isSelected = region.id === selectedRegionEntry.region.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setSelectedRegionId(region.id)}
                className={`flex min-h-14 shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-slate-800/95 shadow-sm'
                    : unlocked
                      ? 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                      : 'border-slate-800/70 bg-slate-950/50 opacity-75 hover:opacity-100'
                }`}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10"
                  style={{ backgroundColor: `${region.accentColor}26` }}
                >
                  <RegionEmblemIcon regionId={region.id} size={22} />
                </span>
                <div className="min-w-24">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">
                      {region.name}
                    </span>
                    {!unlocked ? (
                      <span className="inline-flex items-center" aria-label="Bloqueada">
                        <LockIcon size={12} />
                      </span>
                    ) : progress.completed ? (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                        100%
                      </span>
                    ) : (
                      <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-slate-300">
                        {region.generationLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {progress.discovered}/{progress.total} especies
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progreso de la región seleccionada */}
      <div className="hgss-window p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10"
              style={{ backgroundColor: `${selectedRegionEntry.region.accentColor}26` }}
            >
              <RegionEmblemIcon regionId={selectedRegionEntry.region.id} size={24} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                {selectedRegionEntry.region.name} ({selectedRegionEntry.region.generationLabel})
              </h3>
              <p className="text-xs text-slate-400">
                Pokédex regional: {selectedRegionEntry.progress.discovered}/
                {selectedRegionEntry.progress.total} ({selectedRegionEntry.progress.percent}%)
              </p>
            </div>
          </div>

          {selectedRegionEntry.progress.completed ? (
            <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
              ✓ Región completada
            </span>
          ) : (
            <span className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-slate-300">
              Faltan {selectedRegionEntry.progress.missingSpeciesIds.length} especies
            </span>
          )}
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-950">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${selectedRegionEntry.progress.percent}%` }}
          />
        </div>

        {lockReason && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs font-medium text-amber-200">
            <LockIcon size={14} />
            <span>{lockReason}</span>
          </div>
        )}
      </div>

      {/* Zonas icónicas ultra-compactas de la región */}
      <div className="grid gap-2 sm:grid-cols-2">
        {zonesForRegion.map((zone) => {
          const fullPool = getZoneEncounterPool(zone);
          const activePool = getZoneEncounterPool(zone, state.discoveredSpeciesIds);
          const legendariesUnlocked = selectedRegionEntry.progress.legendariesUnlocked;
          const visiblePoolSpecies = legendariesUnlocked
            ? fullPool.all
            : fullPool.all.filter((sp) => !sp.isLegendary);
          const pendingLegendaries = activePool.legendaries;
          const totalLegendaries = legendariesUnlocked
            ? fullPool.legendaries.length
            : 0;

          const caughtCount = visiblePoolSpecies.filter((sp) =>
            caughtSet.has(sp.id),
          ).length;
          const seenCount = visiblePoolSpecies.filter(
            (sp) => caughtSet.has(sp.id) || seenSet.has(sp.id),
          ).length;
          const totalCount = visiblePoolSpecies.length;
          const isCompleted = totalCount > 0 && caughtCount >= totalCount;

          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => onSelectZone(zone.id)}
              className={`group flex min-h-14 w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition ${
                !selectedRegionEntry.unlocked
                  ? 'border-slate-800/70 bg-slate-950/60 opacity-80 hover:border-slate-700 hover:opacity-100'
                  : isCompleted
                    ? 'border-emerald-500/30 bg-slate-900/80 hover:border-emerald-400/60 hover:bg-slate-900'
                    : 'border-slate-800 bg-slate-900/80 hover:border-emerald-400/50 hover:bg-slate-800/80'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10"
                  style={{ backgroundColor: `${zone.accentColor}26` }}
                  aria-hidden="true"
                >
                  <ExpeditionZoneIcon icon={zone.icon} size={22} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="truncate text-sm font-bold text-white group-hover:text-emerald-200">
                      {zone.zoneLabel}
                    </h4>
                    {!selectedRegionEntry.unlocked && (
                      <span className="inline-flex items-center" aria-label="Bloqueada">
                        <LockIcon size={12} />
                      </span>
                    )}
                    {isCompleted && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                        ✓ 100%
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>
                      Vistos <strong className="text-sky-300">{seenCount}</strong>/{totalCount}
                    </span>
                    <span>
                      Capt. <strong className="text-emerald-300">{caughtCount}</strong>/{totalCount}
                    </span>
                    {totalLegendaries > 0 && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          pendingLegendaries.length > 0
                            ? 'bg-fuchsia-500/20 text-fuchsia-200'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        <CrownIcon size={11} />
                        <span>
                          {pendingLegendaries.length > 0
                            ? `${pendingLegendaries.length}`
                            : '✓'}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right text-xs font-bold text-amber-300">
                {formatMoney(zone.entryCost)}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
