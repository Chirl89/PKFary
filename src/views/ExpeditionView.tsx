import { useEffect, useMemo, useRef, useState } from 'react';
import { getExpeditionZonesByRegion } from '../data/expeditions';
import {
  getRegionDexProgress,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import {
  getActiveTutorialStep,
  getRegionLockReason,
  getStarterExpeditionPassSecondsRemaining,
  getStarterExpeditionPasses,
  getZoneEncounterPool,
  STARTER_EXPEDITION_MAX_PASSES,
  TUTORIAL_EXPEDITION_ZONE_ID,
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
import { CrownIcon, TicketIcon } from '../components/PixelIcons';
import {
  RegionSelectorModal,
  type RegionSelectorItem,
} from '../components/RegionSelectorModal';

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
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [passPopoverOpen, setPassPopoverOpen] = useState(false);
  const passPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!passPopoverOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        passPopoverRef.current &&
        !passPopoverRef.current.contains(event.target as Node)
      ) {
        setPassPopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPassPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [passPopoverOpen]);

  const caughtSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );
  const tutorialStep = getActiveTutorialStep(state);
  const isTutorialExpedition = tutorialStep === 'expedition_caterpies';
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
        lockReason: getRegionLockReason(state, region.id),
      })),
    [state],
  );

  const selectedRegionEntry =
    regionProgressList.find(
      (r) => r.region.id === selectedRegionId && r.unlocked,
    ) ?? regionProgressList[0];

  const regionModalItems: RegionSelectorItem[] = useMemo(
    () =>
      regionProgressList.map(({ region, unlocked, progress, lockReason }) => ({
        region,
        unlocked,
        progressLabel: `${progress.discovered}/${progress.total}`,
        isCompleted: progress.completed,
        lockReason,
      })),
    [regionProgressList],
  );

  const zonesForRegion = useMemo(
    () => getExpeditionZonesByRegion(selectedRegionEntry.region.id),
    [selectedRegionEntry.region.id],
  );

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
    <section className="space-y-2.5">
      {/* Fila superior única: Selector de región + Pases gratuitos con menú flotante */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setRegionModalOpen(true)}
          className="hgss-plate flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 px-3 py-1.5 text-left transition hover:border-amber-400/60 sm:flex-initial sm:min-w-60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10"
              style={{
                backgroundColor: `${selectedRegionEntry.region.accentColor}26`,
              }}
            >
              <RegionEmblemIcon
                regionId={selectedRegionEntry.region.id}
                size={18}
              />
            </span>
            <span className="truncate text-xs font-extrabold text-white sm:text-sm">
              {selectedRegionEntry.region.name}
            </span>
            <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
              {selectedRegionEntry.progress.discovered}/
              {selectedRegionEntry.progress.total}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-slate-400" aria-hidden="true">
            ▼
          </span>
        </button>

        <div ref={passPopoverRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setPassPopoverOpen((open) => !open)}
            aria-expanded={passPopoverOpen}
            aria-haspopup="dialog"
            className="hgss-hud-strip flex min-h-11 items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:border-amber-400/70"
          >
            <TicketIcon size={15} />
            <span className="font-mono">
              {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES}
            </span>
          </button>

          {passPopoverOpen && (
            <div
              role="dialog"
              aria-label="Información de pases gratuitos"
              className="hgss-window absolute right-0 top-full z-40 mt-1.5 w-60 space-y-1.5 p-3 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-amber-200">
                <span className="inline-flex items-center gap-1.5">
                  <TicketIcon size={14} />
                  <span>Pases gratuitos</span>
                </span>
                <span className="font-mono">
                  {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES}
                </span>
              </div>
              {nextPassSeconds > 0 ? (
                <p className="text-[11px] text-slate-200">
                  Siguiente pase en{' '}
                  <strong className="font-mono text-amber-300">
                    {formatDuration(nextPassSeconds)}
                  </strong>
                </p>
              ) : (
                <p className="text-[11px] font-semibold text-emerald-300">
                  Pases al máximo (1 cada 4 h)
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                Válidos para cualquier zona desbloqueada sin gastar ₽.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 8 zonas de la región en cuadrícula de 2 columnas */}
      <div className="grid grid-cols-2 gap-2">
        {zonesForRegion.map((zone) => {
          const fullPool = getZoneEncounterPool(zone);
          const activePool = getZoneEncounterPool(
            zone,
            state.discoveredSpeciesIds,
          );
          const legendariesUnlocked =
            selectedRegionEntry.progress.legendariesUnlocked;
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
          const totalCount = visiblePoolSpecies.length;
          const isCompleted = totalCount > 0 && caughtCount >= totalCount;

          const isTutorialTarget =
            isTutorialExpedition && zone.id === TUTORIAL_EXPEDITION_ZONE_ID;
          const isTutorialLocked =
            isTutorialExpedition && zone.id !== TUTORIAL_EXPEDITION_ZONE_ID;

          return (
            <button
              key={zone.id}
              type="button"
              disabled={isTutorialLocked}
              onClick={() => onSelectZone(zone.id)}
              className={`group flex min-h-[60px] w-full flex-col justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                isCompleted
                  ? 'border-emerald-500/35 bg-slate-900/85 hover:border-emerald-400/65 hover:bg-slate-900'
                  : 'border-slate-800 bg-slate-900/85 hover:border-emerald-400/50 hover:bg-slate-800/85'
              } ${isTutorialTarget ? 'tutorial-highlight border-amber-400' : ''} ${
                isTutorialLocked ? 'tutorial-locked cursor-not-allowed' : ''
              }`}
            >
              {/* Línea 1: Icono + Nombre + Estado */}
              <div className="flex w-full items-center gap-1.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10"
                  style={{ backgroundColor: `${zone.accentColor}26` }}
                  aria-hidden="true"
                >
                  <ExpeditionZoneIcon icon={zone.icon} size={16} />
                </span>
                <h4 className="min-w-0 flex-1 truncate text-xs font-bold text-white group-hover:text-emerald-200 sm:text-sm">
                  {zone.zoneLabel}
                </h4>
                {totalLegendaries > 0 && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold ${
                      pendingLegendaries.length > 0
                        ? 'bg-fuchsia-500/20 text-fuchsia-200'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    <CrownIcon size={10} />
                    <span>
                      {pendingLegendaries.length > 0
                        ? pendingLegendaries.length
                        : '✓'}
                    </span>
                  </span>
                )}
                {isCompleted && totalLegendaries === 0 && (
                  <span
                    className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300"
                    aria-label="Completada al 100%"
                  >
                    ✓
                  </span>
                )}
              </div>

              {/* Línea 2: Capturadas + Coste */}
              <div className="mt-1.5 flex w-full items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-400">
                  Capt.{' '}
                  <strong
                    className={
                      isCompleted ? 'text-emerald-300' : 'text-slate-200'
                    }
                  >
                    {caughtCount}
                  </strong>
                  /{totalCount}
                </span>
                <span className="shrink-0 font-mono font-bold text-amber-300">
                  {formatMoney(zone.entryCost)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {regionModalOpen && (
        <RegionSelectorModal
          title="Seleccionar Región"
          items={regionModalItems}
          selectedRegionId={selectedRegionEntry.region.id}
          onSelect={(regionId) => setSelectedRegionId(regionId)}
          onClose={() => setRegionModalOpen(false)}
        />
      )}
    </section>
  );
}
