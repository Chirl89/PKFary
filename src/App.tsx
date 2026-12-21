import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  calculateSafariEconomySnapshot,
  countGroupsNeedingAttention,
  type KantoStarterSpeciesId,
  type StartExpeditionOptions,
} from './engine';
import { useCloudSync } from './hooks/useCloudSync';
import { useGameLoop } from './hooks/useGameLoop';
import { useGamepadNav } from './hooks/useGamepadNav';
import { useInputMode } from './hooks/useInputMode';
import { useGameStore } from './store/gameStore';
import { formatDuration, formatMoney } from './utils/formatters';
import { MAIN_TAB_ORDER, type MainTab } from './input';
import { ActionPrompt } from './components/ActionPrompt';
import { NavBar } from './components/NavBar';
import { NewGameStarterModal } from './components/NewGameStarterModal';
import { SafariHeader } from './components/SafariHeader';
import { SettingsModal } from './components/SettingsModal';
import { SpeciesDetailSheet } from './components/SpeciesDetailSheet';
import { TabErrorBoundary } from './components/TabErrorBoundary';
import { VisitorReportModal } from './components/VisitorReportModal';
import { ExpeditionView } from './views/ExpeditionView';
import { HabitatsView } from './views/HabitatsView';
import { PcHubView } from './views/PcHubView';
import { SafariDexView } from './views/SafariDexView';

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
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newGameModalOpen, setNewGameModalOpen] = useState(false);
  const [habitatViewResetKey, setHabitatViewResetKey] = useState(0);
  const [visitorReportOpen, setVisitorReportOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const starterModalOpen = needsStarterSelection || newGameModalOpen;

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
    if (starterModalOpen || settingsOpen || visitorReportOpen || selectedFamilyId !== null) return;
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx - 1 + MAIN_TAB_ORDER.length) % MAIN_TAB_ORDER.length];
    });
  }, [starterModalOpen, visitorReportOpen, selectedFamilyId, settingsOpen]);

  const handleTabNext = useCallback(() => {
    if (starterModalOpen || settingsOpen || visitorReportOpen || selectedFamilyId !== null) return;
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx + 1) % MAIN_TAB_ORDER.length];
    });
  }, [starterModalOpen, visitorReportOpen, selectedFamilyId, settingsOpen]);

  const handleCancel = useCallback(() => {
    if (starterModalOpen) {
      if (!needsStarterSelection) {
        setNewGameModalOpen(false);
      }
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
    if (activeTab === 'expeditions' && activeExpedition) {
      store.exitExpedition();
    }
  }, [
    activeExpedition,
    activeTab,
    needsStarterSelection,
    starterModalOpen,
    visitorReportOpen,
    selectedFamilyId,
    settingsOpen,
    store,
  ]);

  const handleQuickAction = useCallback(() => {
    if (starterModalOpen) return;
    if (visitorReportOpen) {
      setVisitorReportOpen(false);
    } else if (settingsOpen) {
      setSettingsOpen(false);
    } else if (selectedFamilyId === null) {
      setSettingsOpen(true);
    }
  }, [starterModalOpen, visitorReportOpen, selectedFamilyId, settingsOpen]);

  const handleSelectStarter = useCallback(
    (starterSpeciesId: KantoStarterSpeciesId) => {
      store.startNewGame(starterSpeciesId);
      setNewGameModalOpen(false);
      setSelectedFamilyId(null);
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

  useGamepadNav({
    onTabPrev: handleTabPrev,
    onTabNext: handleTabNext,
    onCancel: handleCancel,
    onQuickAction: handleQuickAction,
  });

  const economy = useMemo(() => calculateSafariEconomySnapshot(state), [state]);

  const attentionGroupsCount = useMemo(
    () => countGroupsNeedingAttention(state),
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
        onGoToPendingEvolutions={() => setActiveTab('pc')}
      />

      <NavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        evaluationBadge={attentionGroupsCount}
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
        {/* Resumen de progreso offline al volver a abrir la app */}
        {offlineSummary && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 px-4 py-3">
            <div className="space-y-0.5 text-xs">
              <div className="font-bold text-emerald-200">
                ¡Bienvenido de nuevo! Progreso offline ({formatDuration(offlineSummary.elapsedSeconds)}
                {offlineSummary.wasClamped ? ' · tope 8 h' : ''})
              </div>
              <div className="text-slate-300">
                {offlineSummary.moneyEarned >= 0 ? '+' : '-'}
                {formatMoney(Math.abs(offlineSummary.moneyEarned))}
                {offlineSummary.visitorsCount > 0 &&
                  ` · ${offlineSummary.visitorsCount} visita(s) (+${formatMoney(offlineSummary.entryFeesEarned)} entradas)`}
                {offlineSummary.visitorCapturesCount > 0 &&
                  ` · ${offlineSummary.visitorCapturesCount} captura(s)`}
                {offlineSummary.hatchedCount > 0 &&
                  ` · ${offlineSummary.hatchedCount} huevo(s) eclosionado(s)`}
                {offlineSummary.evolvedCount > 0 &&
                  ` · ${offlineSummary.evolvedCount} evolución(es)`}
              </div>
            </div>
            <button
              type="button"
              onClick={store.dismissOfflineSummary}
              className="min-h-11 rounded-xl bg-emerald-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              Entendido
            </button>
          </div>
        )}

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
              onInspectFamily={(familyId) => setSelectedFamilyId(familyId)}
            />
          )}

          {activeTab === 'expeditions' && (
            <ExpeditionView
              state={state}
              activeExpedition={activeExpedition}
              store={store}
            />
          )}

          {activeTab === 'pc' && (
            <PcHubView
              state={state}
              onSelectFamily={(familyId) => setSelectedFamilyId(familyId)}
            />
          )}

          {activeTab === 'dex' && (
            <SafariDexView
              discoveredSpeciesIds={state.discoveredSpeciesIds}
              seenSpeciesIds={state.seenSpeciesIds}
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
    </div>
  );
}

export default App;
