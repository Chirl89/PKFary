import { useCallback, useEffect, useMemo, useState } from 'react';
import { getExpeditionZoneById } from './data/expeditions';
import { getRegionDexProgress, isRegionUnlocked } from './data/regions';
import {
  calculateSafariEconomySnapshot,
  getRegionLockReason,
  getStarterExpeditionPasses,
  getTotalBreedingAttentionCount,
  type KantoStarterSpeciesId,
  type StartExpeditionOptions,
} from './engine';
import { useCloudSync } from './hooks/useCloudSync';
import { useGameLoop } from './hooks/useGameLoop';
import { useGamepadNav } from './hooks/useGamepadNav';
import { useInputMode } from './hooks/useInputMode';
import { useGameStore } from './store/gameStore';
import type { HabitatId } from './types';
import { MAIN_TAB_ORDER, type MainTab } from './input';
import { ActionPrompt } from './components/ActionPrompt';
import { ExpeditionDetailModal } from './components/ExpeditionDetailModal';
import { NavBar } from './components/NavBar';
import { NewGameStarterModal } from './components/NewGameStarterModal';
import { OfflineSummaryModal } from './components/OfflineSummaryModal';
import { SafariHeader } from './components/SafariHeader';
import { SettingsModal } from './components/SettingsModal';
import { SpeciesDetailSheet } from './components/SpeciesDetailSheet';
import { TabErrorBoundary } from './components/TabErrorBoundary';
import { VisitorReportModal } from './components/VisitorReportModal';
import { ExpeditionView } from './views/ExpeditionView';
import { HabitatsView } from './views/HabitatsView';
import { PcHubView } from './views/PcHubView';
import { SafariDexView } from './views/SafariDexView';
import { ShopView } from './views/ShopView';

export function App() {
  useGameLoop();

  const {
    state,
    needsStarterSelection,
    offlineSummary,
    visitorReports,
    unreadVisitorReportsCount,
    feedback,
    activeExpedition,
    store,
  } = useGameStore();
  const cloudSync = useCloudSync(store);
  const { mode, gamepadConnected } = useInputMode();

  const [activeTab, setActiveTab] = useState<MainTab>('habitats');
  const [pcSubTab, setPcSubTab] = useState<'storage' | 'dex'>('storage');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [selectedExpeditionZoneId, setSelectedExpeditionZoneId] = useState<string | null>(null);
  const [radarByZone, setRadarByZone] = useState<Record<string, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newGameModalOpen, setNewGameModalOpen] = useState(false);
  const [habitatViewResetKey, setHabitatViewResetKey] = useState(0);
  const [pendingBreedingTarget, setPendingBreedingTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
  } | null>(null);
  const [visitorReportOpen, setVisitorReportOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const starterModalOpen = needsStarterSelection || newGameModalOpen;
  const offlineModalOpen = offlineSummary !== null;
  const expeditionModalOpen =
    activeTab === 'expeditions' &&
    activeExpedition === null &&
    selectedExpeditionZoneId !== null;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => {
      store.clearFeedback();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [feedback, store]);

  const handleTabPrev = useCallback(() => {
    if (
      starterModalOpen ||
      offlineModalOpen ||
      settingsOpen ||
      visitorReportOpen ||
      selectedFamilyId !== null ||
      expeditionModalOpen
    ) {
      return;
    }
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx - 1 + MAIN_TAB_ORDER.length) % MAIN_TAB_ORDER.length];
    });
  }, [
    starterModalOpen,
    offlineModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
    expeditionModalOpen,
  ]);

  const handleTabNext = useCallback(() => {
    if (
      starterModalOpen ||
      offlineModalOpen ||
      settingsOpen ||
      visitorReportOpen ||
      selectedFamilyId !== null ||
      expeditionModalOpen
    ) {
      return;
    }
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx + 1) % MAIN_TAB_ORDER.length];
    });
  }, [
    starterModalOpen,
    offlineModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
    expeditionModalOpen,
  ]);

  const handleCancel = useCallback(() => {
    if (starterModalOpen) {
      if (!needsStarterSelection) {
        setNewGameModalOpen(false);
      }
      return;
    }
    if (offlineModalOpen) {
      store.dismissOfflineSummary();
      return;
    }
    if (visitorReportOpen) {
      setVisitorReportOpen(false);
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (selectedFamilyId !== null) {
      setSelectedFamilyId(null);
      return;
    }
    if (expeditionModalOpen) {
      setSelectedExpeditionZoneId(null);
      return;
    }
    if (activeTab === 'expeditions' && activeExpedition) {
      store.exitExpedition();
    }
  }, [
    activeExpedition,
    activeTab,
    expeditionModalOpen,
    needsStarterSelection,
    offlineModalOpen,
    starterModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
    store,
  ]);

  const handleQuickAction = useCallback(() => {
    if (starterModalOpen || offlineModalOpen || expeditionModalOpen) return;
    if (visitorReportOpen) {
      setVisitorReportOpen(false);
    } else if (settingsOpen) {
      setSettingsOpen(false);
    } else if (selectedFamilyId === null) {
      setSettingsOpen(true);
    }
  }, [
    starterModalOpen,
    offlineModalOpen,
    expeditionModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
  ]);

  const handleSelectStarter = useCallback(
    (starterSpeciesId: KantoStarterSpeciesId) => {
      store.startNewGame(starterSpeciesId);
      setNewGameModalOpen(false);
      setSelectedFamilyId(null);
      setSelectedExpeditionZoneId(null);
      setActiveTab('habitats');
      setHabitatViewResetKey((k) => k + 1);
    },
    [store],
  );

  const handleRequestNewGame = useCallback(() => {
    setSettingsOpen(false);
    setNewGameModalOpen(true);
  }, []);

  const handleOpenVisitorReport = useCallback(() => {
    setVisitorReportOpen(true);
    store.markVisitorReportsRead();
  }, [store]);

  const handleStartMateSearch = useCallback(
    (zoneId: string, options: StartExpeditionOptions): boolean => {
      const ok = store.startExpedition(zoneId, options);
      if (ok) {
        setSelectedFamilyId(null);
        setActiveTab('expeditions');
      }
      return ok;
    },
    [store],
  );

  const handleGoToActiveExpedition = useCallback(() => {
    setSelectedFamilyId(null);
    setActiveTab('expeditions');
  }, []);

  const handleNavigateToBreedingZone = useCallback((habitatId: HabitatId, zoneId: string) => {
    setSelectedFamilyId(null);
    setPendingBreedingTarget({ habitatId, zoneId });
    setActiveTab('habitats');
  }, []);

  const handleConsumeBreedingTarget = useCallback(() => {
    setPendingBreedingTarget(null);
  }, []);

  useGamepadNav({
    onTabPrev: handleTabPrev,
    onTabNext: handleTabNext,
    onCancel: handleCancel,
    onQuickAction: handleQuickAction,
  });

  const selectedExpeditionZone = useMemo(
    () =>
      selectedExpeditionZoneId
        ? getExpeditionZoneById(selectedExpeditionZoneId) ?? null
        : null,
    [selectedExpeditionZoneId],
  );

  const selectedExpeditionMeta = useMemo(() => {
    if (!selectedExpeditionZone) return null;
    const regionUnlocked = isRegionUnlocked(
      selectedExpeditionZone.regionId,
      state.discoveredSpeciesIds,
    );
    const regionProgress = getRegionDexProgress(
      selectedExpeditionZone.regionId,
      state.discoveredSpeciesIds,
    );
    const lockReason = getRegionLockReason(state, selectedExpeditionZone.regionId);
    return {
      regionUnlocked,
      legendariesUnlocked: regionProgress.legendariesUnlocked,
      lockReason,
    };
  }, [selectedExpeditionZone, state]);

  const handleStartZoneFromModal = useCallback(
    (options: StartExpeditionOptions) => {
      if (!selectedExpeditionZone) return;
      const started = store.startExpedition(selectedExpeditionZone.id, options);
      if (started) {
        setSelectedExpeditionZoneId(null);
      }
    },
    [selectedExpeditionZone, store],
  );

  const economy = useMemo(() => calculateSafariEconomySnapshot(state), [state]);

  const habitatsAttentionCount = useMemo(
    () => getTotalBreedingAttentionCount(state),
    [state],
  );

  const pendingEvolutionsCount = useMemo(
    () => state.pokemon.filter((p) => p.pendingEvolution === true).length,
    [state.pokemon],
  );

  return (
    <div className="min-h-dvh bg-slate-950 pb-24 text-slate-100 lg:pb-8">
      <SafariHeader
        money={state.money}
        specialPoints={state.specialPoints}
        satisfaction={state.satisfaction}
        economy={economy}
        pendingEvolutionsCount={pendingEvolutionsCount}
        unreadVisitorReportsCount={unreadVisitorReportsCount}
        isOnline={isOnline}
        cloudSyncStatus={cloudSync.status}
        cloudSignedIn={cloudSync.user !== null}
        onOpenVisitorReport={handleOpenVisitorReport}
        onOpenSettings={() => setSettingsOpen(true)}
        onGoToPendingEvolutions={() => {
          setPcSubTab('storage');
          setActiveTab('pc');
        }}
      />

      <NavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        habitatsAttentionCount={habitatsAttentionCount}
        hasActiveExpedition={activeExpedition !== null}
      />

      {mode === 'gamepad' && gamepadConnected && (
        <div
          className="border-b border-emerald-500/20 bg-emerald-950/30 px-3 py-1.5 text-[11px] text-emerald-200"
          role="status"
          aria-live="polite"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">🎮 Modo Gamepad activo (ROG Ally X / Xbox)</span>
            <div className="flex flex-wrap items-center gap-3 text-slate-300">
              <span className="inline-flex items-center gap-1">
                <ActionPrompt gamepadLabel="D-Pad" /> Navegar
              </span>
              <span className="inline-flex items-center gap-1">
                <ActionPrompt gamepadLabel="A" /> Confirmar
              </span>
              <span className="inline-flex items-center gap-1">
                <ActionPrompt gamepadLabel="B" /> Volver
              </span>
              <span className="inline-flex items-center gap-1">
                <ActionPrompt gamepadLabel="LB/RB" /> Pestañas
              </span>
              <span className="inline-flex items-center gap-1">
                <ActionPrompt gamepadLabel="X" /> Ajustes
              </span>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-4">
        {/* Toast de feedback de acciones */}
        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={store.clearFeedback}
              className="rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-800"
              aria-label="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        )}

        <TabErrorBoundary resetKey={activeTab}>
          {activeTab === 'habitats' && (
            <HabitatsView
              key={habitatViewResetKey}
              state={state}
              economy={economy}
              store={store}
              hasActiveExpedition={activeExpedition !== null}
              initialBreedingTarget={pendingBreedingTarget}
              onConsumeBreedingTarget={handleConsumeBreedingTarget}
              onStartMateSearch={handleStartMateSearch}
              onGoToActiveExpedition={handleGoToActiveExpedition}
              onInspectFamily={(familyId) => setSelectedFamilyId(familyId)}
            />
          )}

          {activeTab === 'expeditions' && (
            <ExpeditionView
              state={state}
              activeExpedition={activeExpedition}
              onSelectZone={setSelectedExpeditionZoneId}
              store={store}
            />
          )}

          {activeTab === 'pc' && (
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Secciones de PC"
                className="inline-flex w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-1 sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={pcSubTab === 'storage'}
                  onClick={() => setPcSubTab('storage')}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition sm:flex-none ${
                    pcSubTab === 'storage'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span aria-hidden="true">📦</span>
                  <span>Almacén PC</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pcSubTab === 'dex'}
                  onClick={() => setPcSubTab('dex')}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition sm:flex-none ${
                    pcSubTab === 'dex'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span aria-hidden="true">📖</span>
                  <span>SafariDex</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      pcSubTab === 'dex'
                        ? 'bg-slate-950 text-emerald-300'
                        : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {state.discoveredSpeciesIds.length}
                  </span>
                </button>
              </div>

              {pcSubTab === 'storage' ? (
                <PcHubView
                  state={state}
                  onSelectFamily={(familyId) => setSelectedFamilyId(familyId)}
                />
              ) : (
                <SafariDexView
                  discoveredSpeciesIds={state.discoveredSpeciesIds}
                  seenSpeciesIds={state.seenSpeciesIds}
                />
              )}
            </div>
          )}

          {activeTab === 'shop' && (
            <ShopView
              state={state}
              store={store}
              onNavigateToBreedingZone={handleNavigateToBreedingZone}
            />
          )}
        </TabErrorBoundary>
      </main>

      <SpeciesDetailSheet
        familyId={selectedFamilyId}
        state={state}
        store={store}
        hasActiveExpedition={activeExpedition !== null}
        onStartMateSearch={handleStartMateSearch}
        onGoToActiveExpedition={handleGoToActiveExpedition}
        onClose={() => setSelectedFamilyId(null)}
      />

      <VisitorReportModal
        isOpen={visitorReportOpen}
        reports={visitorReports}
        onClear={store.clearVisitorReports}
        onClose={() => setVisitorReportOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        state={state}
        store={store}
        cloudSync={cloudSync}
        onRequestNewGame={handleRequestNewGame}
        onClose={() => setSettingsOpen(false)}
      />

      <NewGameStarterModal
        isOpen={starterModalOpen}
        canCancel={!needsStarterSelection}
        cloudSync={cloudSync}
        onSelectStarter={handleSelectStarter}
        onCancel={() => setNewGameModalOpen(false)}
      />

      <OfflineSummaryModal
        summary={offlineSummary}
        onClose={store.dismissOfflineSummary}
      />

      <ExpeditionDetailModal
        zone={expeditionModalOpen ? selectedExpeditionZone : null}
        state={state}
        regionUnlocked={selectedExpeditionMeta?.regionUnlocked ?? false}
        legendariesUnlocked={selectedExpeditionMeta?.legendariesUnlocked ?? false}
        lockReason={selectedExpeditionMeta?.lockReason ?? null}
        starterPasses={getStarterExpeditionPasses(state)}
        radarEnabled={
          selectedExpeditionZone
            ? Boolean(radarByZone[selectedExpeditionZone.id])
            : false
        }
        onToggleRadar={(enabled) => {
          if (!selectedExpeditionZone) return;
          setRadarByZone((prev) => ({
            ...prev,
            [selectedExpeditionZone.id]: enabled,
          }));
        }}
        onStartExpedition={handleStartZoneFromModal}
        onClose={() => setSelectedExpeditionZoneId(null)}
      />
    </div>
  );
}

export default App;
