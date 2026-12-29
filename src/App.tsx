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
import { AllBreedingZonesPanel } from './components/AllBreedingZonesPanel';
import { ExpeditionDetailModal } from './components/ExpeditionDetailModal';
import { NavBar } from './components/NavBar';
import { NewGameStarterModal } from './components/NewGameStarterModal';
import { OfflineSummaryModal } from './components/OfflineSummaryModal';
import { GamepadIcon, PcBoxIcon, PokeDexIcon } from './components/PixelIcons';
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
  const [lastNonBreedingTab, setLastNonBreedingTab] = useState<MainTab>('habitats');
  const [pcSubTab, setPcSubTab] = useState<'storage' | 'dex'>('storage');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [selectedExpeditionZoneId, setSelectedExpeditionZoneId] = useState<string | null>(null);
  const [radarByZone, setRadarByZone] = useState<Record<string, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newGameModalOpen, setNewGameModalOpen] = useState(false);
  const [habitatViewResetKey, setHabitatViewResetKey] = useState(0);
  const [lastVisitedHabitatId, setLastVisitedHabitatId] = useState<HabitatId | null>(null);
  const [habitatReturnSignal, setHabitatReturnSignal] = useState(0);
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

  const hasAnyModalOpen = useCallback(() => {
    if (
      starterModalOpen ||
      offlineModalOpen ||
      settingsOpen ||
      visitorReportOpen ||
      selectedFamilyId !== null ||
      expeditionModalOpen
    ) {
      return true;
    }
    return document.querySelector('[data-focus-scope="modal"]') !== null;
  }, [
    starterModalOpen,
    offlineModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
    expeditionModalOpen,
  ]);

  const selectMainTab = useCallback((tab: MainTab) => {
    setActiveTab((prev) => {
      if (tab === 'habitats' && prev === 'habitats') {
        setHabitatReturnSignal((n) => n + 1);
      }
      return tab;
    });
    if (tab !== 'breeding') {
      setLastNonBreedingTab(tab);
    }
  }, []);

  const handleToggleBreeding = useCallback(() => {
    setActiveTab((prev) => {
      if (prev === 'breeding') {
        return lastNonBreedingTab;
      }
      setLastNonBreedingTab(prev);
      return 'breeding';
    });
  }, [lastNonBreedingTab]);

  const handleTabPrev = useCallback(() => {
    if (hasAnyModalOpen()) {
      return;
    }
    setActiveTab((prev) => {
      const baseIdx =
        prev === 'breeding'
          ? Math.max(0, MAIN_TAB_ORDER.indexOf(lastNonBreedingTab))
          : MAIN_TAB_ORDER.indexOf(prev);
      const next =
        MAIN_TAB_ORDER[(baseIdx - 1 + MAIN_TAB_ORDER.length) % MAIN_TAB_ORDER.length];
      setLastNonBreedingTab(next);
      return next;
    });
  }, [hasAnyModalOpen, lastNonBreedingTab]);

  const handleTabNext = useCallback(() => {
    if (hasAnyModalOpen()) {
      return;
    }
    setActiveTab((prev) => {
      const baseIdx =
        prev === 'breeding'
          ? Math.max(0, MAIN_TAB_ORDER.indexOf(lastNonBreedingTab))
          : MAIN_TAB_ORDER.indexOf(prev);
      const next = MAIN_TAB_ORDER[(baseIdx + 1) % MAIN_TAB_ORDER.length];
      setLastNonBreedingTab(next);
      return next;
    });
  }, [hasAnyModalOpen, lastNonBreedingTab]);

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
    const childModals = document.querySelectorAll<HTMLElement>('[data-focus-scope="modal"]');
    if (childModals.length > 0) {
      const topModal = childModals[childModals.length - 1];
      const closeBtn = topModal.querySelector<HTMLElement>(
        '[data-modal-close], button[aria-label*="Cerrar" i]',
      );
      if (closeBtn) {
        closeBtn.click();
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
      return;
    }
    if (activeTab === 'breeding') {
      setActiveTab(lastNonBreedingTab);
      return;
    }
    if (activeTab === 'expeditions' && activeExpedition) {
      store.exitExpedition();
    }
  }, [
    activeExpedition,
    activeTab,
    expeditionModalOpen,
    lastNonBreedingTab,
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
    } else if (
      selectedFamilyId === null &&
      document.querySelector('[data-focus-scope="modal"]') === null
    ) {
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
      selectMainTab('habitats');
      setHabitatViewResetKey((k) => k + 1);
    },
    [selectMainTab, store],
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
        selectMainTab('expeditions');
      }
      return ok;
    },
    [selectMainTab, store],
  );

  const handleGoToActiveExpedition = useCallback(() => {
    setSelectedFamilyId(null);
    selectMainTab('expeditions');
  }, [selectMainTab]);

  const handleNavigateToBreedingZone = useCallback(
    (habitatId: HabitatId, zoneId: string) => {
      setSelectedFamilyId(null);
      setPendingBreedingTarget({ habitatId, zoneId });
      setActiveTab((prev) => {
        if (prev !== 'breeding') {
          setLastNonBreedingTab(prev);
        }
        return 'breeding';
      });
    },
    [],
  );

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
    <div className="hgss-shell min-h-dvh pb-24 text-slate-100 lg:pb-8">
      <SafariHeader
        money={state.money}
        specialPoints={state.specialPoints}
        satisfaction={state.satisfaction}
        economy={economy}
        pendingEvolutionsCount={pendingEvolutionsCount}
        breedingAttentionCount={habitatsAttentionCount}
        isBreedingOpen={activeTab === 'breeding'}
        unreadVisitorReportsCount={unreadVisitorReportsCount}
        isOnline={isOnline}
        cloudSyncStatus={cloudSync.status}
        cloudSignedIn={cloudSync.user !== null}
        onToggleBreeding={handleToggleBreeding}
        onOpenVisitorReport={handleOpenVisitorReport}
        onOpenSettings={() => setSettingsOpen(true)}
        onGoToPendingEvolutions={() => {
          setPcSubTab('storage');
          selectMainTab('pc');
        }}
      />

      <NavBar
        activeTab={activeTab}
        onSelectTab={selectMainTab}
        hasActiveExpedition={activeExpedition !== null}
      />

      {mode === 'gamepad' && gamepadConnected && (
        <div
          className="border-b-2 border-[#0c121d] bg-[#162b22] px-3 py-1.5 text-[11px] text-emerald-200"
          role="status"
          aria-live="polite"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <GamepadIcon size={16} />
              <span>Modo Gamepad activo (ROG Ally X / Xbox)</span>
            </span>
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
            className={`hgss-window flex items-center justify-between gap-2 border-l-4 px-3.5 py-2.5 text-xs font-semibold ${
              feedback.kind === 'ok'
                ? 'border-l-emerald-400 text-emerald-200'
                : 'border-l-rose-400 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={store.clearFeedback}
              className="hgss-btn hgss-btn-steel px-2 py-1 text-[11px]"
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
              initialHabitatId={lastVisitedHabitatId}
              returnToHabitatSignal={habitatReturnSignal}
              onSelectHabitatChange={setLastVisitedHabitatId}
              hasActiveExpedition={activeExpedition !== null}
              onStartMateSearch={handleStartMateSearch}
              onGoToActiveExpedition={handleGoToActiveExpedition}
              onInspectFamily={(familyId) => setSelectedFamilyId(familyId)}
            />
          )}

          {activeTab === 'breeding' && (
            <AllBreedingZonesPanel
              state={state}
              store={store}
              hasActiveExpedition={activeExpedition !== null}
              initialTarget={pendingBreedingTarget}
              onConsumeInitialTarget={handleConsumeBreedingTarget}
              onStartMateSearch={handleStartMateSearch}
              onGoToActiveExpedition={handleGoToActiveExpedition}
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
                className="hgss-tab-strip w-full sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={pcSubTab === 'storage'}
                  onClick={() => setPcSubTab('storage')}
                  className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
                    pcSubTab === 'storage'
                      ? 'hgss-tab-active'
                      : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                  }`}
                >
                  <PcBoxIcon size={16} />
                  <span>Almacén PC</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pcSubTab === 'dex'}
                  onClick={() => setPcSubTab('dex')}
                  className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
                    pcSubTab === 'dex'
                      ? 'hgss-tab-active'
                      : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                  }`}
                >
                  <PokeDexIcon size={16} />
                  <span>SafariDex</span>
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {state.discoveredSpeciesIds.length}
                  </span>
                </button>
              </div>

              {pcSubTab === 'storage' ? (
                <PcHubView
                  state={state}
                  store={store}
                  onSelectFamily={(familyId) => setSelectedFamilyId(familyId)}
                  onNavigateToBreedingZone={handleNavigateToBreedingZone}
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
