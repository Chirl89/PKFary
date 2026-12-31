import { useCallback, useEffect, useMemo, useState } from 'react';
import { getExpeditionZoneById } from './data/expeditions';
import { getRegionDexProgress, isRegionUnlocked } from './data/regions';
import {
  calculateSafariEconomySnapshot,
  getActiveTutorialStep,
  getBattleTeamUids,
  getRegionLockReason,
  getStarterExpeditionPasses,
  getTotalBreedingAttentionCount,
  getTrainingAttentionCount,
  hasPendingDailyChallenge,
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
import {
  BattleSwordsIcon,
  CompassMapIcon,
  GamepadIcon,
  PcBoxIcon,
  PokeDexIcon,
  PokeMartIcon,
} from './components/PixelIcons';
import { SafariHeader } from './components/SafariHeader';
import { SettingsModal } from './components/SettingsModal';
import { SpeciesDetailSheet } from './components/SpeciesDetailSheet';
import { TabErrorBoundary } from './components/TabErrorBoundary';
import { TrainerCardModal } from './components/TrainerCardModal';
import { TutorialGuideBar } from './components/TutorialGuideBar';
import {
  TutorialDittoModal,
  TutorialEvolutionStonesModal,
} from './components/TutorialRewardModals';
import { VisitorReportModal } from './components/VisitorReportModal';
import { BagView } from './views/BagView';
import { ExpeditionView } from './views/ExpeditionView';
import { BattleView } from './views/BattleView';
import { HabitatsView } from './views/HabitatsView';
import { PcHubView } from './views/PcHubView';
import { SafariDexView } from './views/SafariDexView';
import { ShopView } from './views/ShopView';
import { TeamView } from './views/TeamView';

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
  const [lastMainTab, setLastMainTab] = useState<MainTab>('habitats');
  const [worldSubTab, setWorldSubTab] = useState<'explore' | 'battle' | 'shop'>('explore');
  const [pcSubTab, setPcSubTab] = useState<'storage' | 'dex'>('storage');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [selectedExpeditionZoneId, setSelectedExpeditionZoneId] = useState<string | null>(null);
  const [radarByZone, setRadarByZone] = useState<Record<string, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newGameModalOpen, setNewGameModalOpen] = useState(false);
  const [habitatViewResetKey, setHabitatViewResetKey] = useState(0);
  const [habitatReturnSignal, setHabitatReturnSignal] = useState(0);
  const [pendingBreedingTarget, setPendingBreedingTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
  } | null>(null);
  const [visitorReportOpen, setVisitorReportOpen] = useState(false);
  const [trainerCardOpen, setTrainerCardOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const starterModalOpen = needsStarterSelection || newGameModalOpen;
  const tutorialStep = starterModalOpen ? null : getActiveTutorialStep(state);
  const tutorialAllowedTabs = useMemo<readonly MainTab[] | null>(() => {
    if (!tutorialStep) return null;
    switch (tutorialStep) {
      case 'train_starter':
      case 'retrieve_starter':
        return ['team'];
      case 'expedition_caterpies':
      case 'first_battle':
        return ['world'];
      case 'unlock_bug_habitat':
      case 'breed_caterpies':
        return ['habitats'];
      case 'ditto_reward':
      case 'evolution_stones':
        return [];
    }
  }, [tutorialStep]);
  const tutorialHighlightTab: MainTab | null =
    tutorialAllowedTabs && tutorialAllowedTabs.length === 1
      ? tutorialAllowedTabs[0]
      : null;

  const offlineModalOpen = offlineSummary !== null;
  const expeditionModalOpen =
    activeTab === 'world' &&
    worldSubTab === 'explore' &&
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
      trainerCardOpen ||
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
    trainerCardOpen,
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
    if (tab !== 'breeding' && tab !== 'pc') {
      setLastMainTab(tab);
    }
  }, []);

  const handleToggleBreeding = useCallback(() => {
    setActiveTab((prev) => {
      if (prev === 'breeding') {
        return lastMainTab;
      }
      if (prev !== 'pc') {
        setLastMainTab(prev);
      }
      return 'breeding';
    });
  }, [lastMainTab]);

  const handleTogglePc = useCallback(() => {
    setActiveTab((prev) => {
      if (prev === 'pc') {
        return lastMainTab;
      }
      if (prev !== 'breeding') {
        setLastMainTab(prev);
      }
      return 'pc';
    });
  }, [lastMainTab]);

  const handleTabPrev = useCallback(() => {
    if (hasAnyModalOpen() || tutorialStep !== null) {
      return;
    }
    setActiveTab((prev) => {
      const baseIdx =
        prev === 'breeding' || prev === 'pc'
          ? Math.max(0, MAIN_TAB_ORDER.indexOf(lastMainTab))
          : MAIN_TAB_ORDER.indexOf(prev);
      const next =
        MAIN_TAB_ORDER[(baseIdx - 1 + MAIN_TAB_ORDER.length) % MAIN_TAB_ORDER.length];
      setLastMainTab(next);
      return next;
    });
  }, [hasAnyModalOpen, lastMainTab, tutorialStep]);

  const handleTabNext = useCallback(() => {
    if (hasAnyModalOpen() || tutorialStep !== null) {
      return;
    }
    setActiveTab((prev) => {
      const baseIdx =
        prev === 'breeding' || prev === 'pc'
          ? Math.max(0, MAIN_TAB_ORDER.indexOf(lastMainTab))
          : MAIN_TAB_ORDER.indexOf(prev);
      const next = MAIN_TAB_ORDER[(baseIdx + 1) % MAIN_TAB_ORDER.length];
      setLastMainTab(next);
      return next;
    });
  }, [hasAnyModalOpen, lastMainTab, tutorialStep]);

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
    if (trainerCardOpen) {
      setTrainerCardOpen(false);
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
    if (activeTab === 'breeding' || activeTab === 'pc') {
      setActiveTab(lastMainTab);
      return;
    }
    if (activeTab === 'world' && activeExpedition) {
      store.exitExpedition();
    }
  }, [
    activeExpedition,
    activeTab,
    expeditionModalOpen,
    lastMainTab,
    needsStarterSelection,
    offlineModalOpen,
    starterModalOpen,
    visitorReportOpen,
    trainerCardOpen,
    selectedFamilyId,
    settingsOpen,
    store,
  ]);

  const handleQuickAction = useCallback(() => {
    if (starterModalOpen || offlineModalOpen || expeditionModalOpen) return;
    if (trainerCardOpen) {
      setTrainerCardOpen(false);
    } else if (visitorReportOpen) {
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
    trainerCardOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
  ]);

  const handleSelectStarter = useCallback(
    (
      starterSpeciesId: KantoStarterSpeciesId,
      options?: { skipTutorial?: boolean },
    ) => {
      store.startNewGame(starterSpeciesId, undefined, options);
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
        setWorldSubTab('explore');
        selectMainTab('world');
      }
      return ok;
    },
    [selectMainTab, store],
  );

  const handleGoToActiveExpedition = useCallback(() => {
    setSelectedFamilyId(null);
    setWorldSubTab('explore');
    selectMainTab('world');
  }, [selectMainTab]);

  const handleNavigateToBreedingZone = useCallback(
    (habitatId: HabitatId, zoneId: string) => {
      setSelectedFamilyId(null);
      setPendingBreedingTarget({ habitatId, zoneId });
      setActiveTab((prev) => {
        if (prev !== 'breeding' && prev !== 'pc') {
          setLastMainTab(prev);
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

  const battleTeamCount = useMemo(() => getBattleTeamUids(state).length, [state]);
  const dailyChallengePending = useMemo(
    () => hasPendingDailyChallenge(state),
    [state],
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
        isPcOpen={activeTab === 'pc'}
        unreadVisitorReportsCount={unreadVisitorReportsCount}
        isOnline={isOnline}
        cloudSyncStatus={cloudSync.status}
        cloudSignedIn={cloudSync.user !== null}
        onOpenTrainerCard={() => setTrainerCardOpen(true)}
        onToggleBreeding={handleToggleBreeding}
        onTogglePc={handleTogglePc}
        onOpenVisitorReport={handleOpenVisitorReport}
        onOpenSettings={() => setSettingsOpen(true)}
        onGoToPendingEvolutions={() => {
          setPcSubTab('storage');
          selectMainTab('pc');
        }}
        tutorialActive={tutorialStep !== null}
      />

      <NavBar
        activeTab={activeTab}
        onSelectTab={selectMainTab}
        hasActiveExpedition={activeExpedition !== null}
        hasPendingDailyChallenge={dailyChallengePending}
        battleTeamCount={battleTeamCount}
        trainingAttentionCount={getTrainingAttentionCount(state)}
        tutorialAllowedTabs={tutorialAllowedTabs}
        tutorialHighlightTab={tutorialHighlightTab}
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

      <main
        className={`mx-auto max-w-6xl px-3 sm:px-4 ${
          activeTab === 'world' && activeExpedition !== null
            ? 'space-y-2 py-2'
            : 'space-y-4 py-4'
        }`}
      >
        {tutorialStep && (
          <TutorialGuideBar
            state={state}
            step={tutorialStep}
            activeTab={activeTab}
            worldSubTab={worldSubTab}
            inActiveExpedition={activeExpedition !== null}
            onSkipTutorial={store.skipTutorial}
          />
        )}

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
              returnToHabitatSignal={habitatReturnSignal}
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

          {activeTab === 'world' && (
            <div className="space-y-3">
              {activeExpedition === null && (
                <div
                  role="tablist"
                  aria-label="Secciones de Mundo"
                  className="hgss-tab-strip w-full sm:w-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={worldSubTab === 'explore'}
                    disabled={tutorialStep === 'first_battle'}
                    onClick={() => setWorldSubTab('explore')}
                    className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
                      worldSubTab === 'explore'
                        ? 'hgss-tab-active'
                        : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                    } ${
                      tutorialStep === 'expedition_caterpies' && worldSubTab !== 'explore'
                        ? 'tutorial-highlight'
                        : ''
                    } ${
                      tutorialStep === 'first_battle'
                        ? 'tutorial-locked cursor-not-allowed'
                        : ''
                    }`}
                  >
                    <CompassMapIcon size={16} />
                    <span>Explorar</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={worldSubTab === 'battle'}
                    disabled={tutorialStep === 'expedition_caterpies'}
                    onClick={() => setWorldSubTab('battle')}
                    className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
                      worldSubTab === 'battle'
                        ? 'hgss-tab-active'
                        : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                    } ${
                      tutorialStep === 'first_battle' && worldSubTab !== 'battle'
                        ? 'tutorial-highlight'
                        : ''
                    } ${
                      tutorialStep === 'expedition_caterpies'
                        ? 'tutorial-locked cursor-not-allowed'
                        : ''
                    }`}
                  >
                    <BattleSwordsIcon size={16} />
                    <span>Combatir</span>
                    {dailyChallengePending && (
                      <span
                        className="h-2 w-2 rounded-xs border border-[#0c121d] bg-amber-400"
                        aria-label="Retador Diario disponible"
                        title="Retador Diario disponible hoy"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={worldSubTab === 'shop'}
                    disabled={
                      tutorialStep === 'expedition_caterpies' ||
                      tutorialStep === 'first_battle'
                    }
                    onClick={() => setWorldSubTab('shop')}
                    className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
                      worldSubTab === 'shop'
                        ? 'hgss-tab-active'
                        : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                    } ${
                      tutorialStep === 'expedition_caterpies' ||
                      tutorialStep === 'first_battle'
                        ? 'tutorial-locked cursor-not-allowed'
                        : ''
                    }`}
                  >
                    <PokeMartIcon size={16} />
                    <span>Tienda</span>
                  </button>
                </div>
              )}

              {activeExpedition !== null || worldSubTab === 'explore' ? (
                <ExpeditionView
                  state={state}
                  activeExpedition={activeExpedition}
                  onSelectZone={setSelectedExpeditionZoneId}
                  store={store}
                />
              ) : worldSubTab === 'shop' ? (
                <ShopView state={state} store={store} />
              ) : (
                <BattleView
                  state={state}
                  store={store}
                  onGoToTeam={() => selectMainTab('team')}
                />
              )}
            </div>
          )}

          {activeTab === 'team' && <TeamView state={state} store={store} />}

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
                  leagueProgress={state.leagueProgress}
                />
              )}
            </div>
          )}

          {activeTab === 'bag' && (
            <BagView
              state={state}
              store={store}
              onNavigateToBreedingZone={handleNavigateToBreedingZone}
              onOpenShop={() => {
                setWorldSubTab('shop');
                selectMainTab('world');
              }}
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

      <TrainerCardModal
        isOpen={trainerCardOpen}
        state={state}
        economy={economy}
        onClose={() => setTrainerCardOpen(false)}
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

      <TutorialDittoModal
        isOpen={tutorialStep === 'ditto_reward'}
        onClaimDitto={store.claimTutorialDitto}
      />

      <TutorialEvolutionStonesModal
        isOpen={tutorialStep === 'evolution_stones'}
        onFinishAndOpenShop={() => {
          store.completeTutorial();
          setWorldSubTab('shop');
          selectMainTab('world');
        }}
        onFinishTutorial={store.completeTutorial}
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
