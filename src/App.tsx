import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  calculateSafariEconomySnapshot,
  getReadyPlotsCount,
} from './engine';
import { useCloudSync } from './hooks/useCloudSync';
import { useGameLoop } from './hooks/useGameLoop';
import { useGamepadNav } from './hooks/useGamepadNav';
import { useInputMode } from './hooks/useInputMode';
import { useGameStore } from './store/gameStore';
import { formatDuration, formatMoney } from './utils/formatters';
import { MAIN_TAB_ORDER, type MainTab } from './input';
import { ActionPrompt } from './components/ActionPrompt';
import { ActivityLogModal } from './components/ActivityLogModal';
import { NavBar } from './components/NavBar';
import { SafariHeader } from './components/SafariHeader';
import { SettingsModal } from './components/SettingsModal';
import { SpeciesDetailSheet } from './components/SpeciesDetailSheet';
import { HabitatsView } from './views/HabitatsView';

const ExpeditionView = lazy(() =>
  import('./views/ExpeditionView').then((m) => ({ default: m.ExpeditionView })),
);
const GardenView = lazy(() =>
  import('./views/GardenView').then((m) => ({ default: m.GardenView })),
);
const IncubatorView = lazy(() =>
  import('./views/IncubatorView').then((m) => ({ default: m.IncubatorView })),
);
const PcHubView = lazy(() =>
  import('./views/PcHubView').then((m) => ({ default: m.PcHubView })),
);
const SafariDexView = lazy(() =>
  import('./views/SafariDexView').then((m) => ({ default: m.SafariDexView })),
);

function ViewFallback() {
  return (
    <div className="flex min-h-48 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60 text-xs text-slate-400">
      Cargando vista...
    </div>
  );
}

export function App() {
  useGameLoop();

  const {
    state,
    offlineSummary,
    recentHatches,
    recentVisitorCaptures,
    activityLog,
    unreadActivityCount,
    feedback,
    activeExpedition,
    store,
  } = useGameStore();
  const cloudSync = useCloudSync(store);
  const { mode, gamepadConnected } = useInputMode();

  const [activeTab, setActiveTab] = useState<MainTab>('habitats');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activityLogOpen, setActivityLogOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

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
    if (settingsOpen || activityLogOpen || selectedFamilyId !== null) return;
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx - 1 + MAIN_TAB_ORDER.length) % MAIN_TAB_ORDER.length];
    });
  }, [activityLogOpen, selectedFamilyId, settingsOpen]);

  const handleTabNext = useCallback(() => {
    if (settingsOpen || activityLogOpen || selectedFamilyId !== null) return;
    setActiveTab((prev) => {
      const idx = MAIN_TAB_ORDER.indexOf(prev);
      return MAIN_TAB_ORDER[(idx + 1) % MAIN_TAB_ORDER.length];
    });
  }, [activityLogOpen, selectedFamilyId, settingsOpen]);

  const handleCancel = useCallback(() => {
    if (activityLogOpen) {
      setActivityLogOpen(false);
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
  }, [activeExpedition, activeTab, activityLogOpen, selectedFamilyId, settingsOpen, store]);

  const handleQuickAction = useCallback(() => {
    if (activityLogOpen) {
      setActivityLogOpen(false);
    } else if (settingsOpen) {
      setSettingsOpen(false);
    } else if (selectedFamilyId === null) {
      setSettingsOpen(true);
    }
  }, [activityLogOpen, selectedFamilyId, settingsOpen]);

  const handleOpenActivityLog = useCallback(() => {
    setActivityLogOpen(true);
    store.markActivityLogRead();
  }, [store]);

  useGamepadNav({
    onTabPrev: handleTabPrev,
    onTabNext: handleTabNext,
    onCancel: handleCancel,
    onQuickAction: handleQuickAction,
  });

  const economy = useMemo(() => calculateSafariEconomySnapshot(state), [state]);

  const evaluationCount = useMemo(
    () => state.pokemon.filter((p) => p.location === 'evaluation').length,
    [state.pokemon],
  );

  const pendingEvolutionsCount = useMemo(
    () => state.pokemon.filter((p) => p.pendingEvolution === true).length,
    [state.pokemon],
  );

  const readyPlotsCount = useMemo(() => getReadyPlotsCount(state), [state]);

  return (
    <div className="min-h-dvh bg-slate-950 pb-24 text-slate-100 lg:pb-8">
      <SafariHeader
        money={state.money}
        specialPoints={state.specialPoints}
        satisfaction={state.satisfaction}
        economy={economy}
        pendingEvolutionsCount={pendingEvolutionsCount}
        unreadActivityCount={unreadActivityCount}
        isOnline={isOnline}
        isDexActive={activeTab === 'dex'}
        onOpenDex={() => setActiveTab('dex')}
        onOpenActivityLog={handleOpenActivityLog}
        onOpenSettings={() => setSettingsOpen(true)}
        onGoToPendingEvolutions={() => setActiveTab('pc')}
      />

      <NavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        evaluationBadge={evaluationCount + pendingEvolutionsCount}
        eggBadge={state.eggs.length}
        gardenBadge={readyPlotsCount}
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
                {offlineSummary.visitorCapturesCount > 0 &&
                  ` · ${offlineSummary.visitorCapturesCount} captura(s) de visitantes`}
                {offlineSummary.hatchedCount > 0 &&
                  ` · ${offlineSummary.hatchedCount} huevo(s) eclosionado(s)`}
                {offlineSummary.evolvedCount > 0 &&
                  ` · ${offlineSummary.evolvedCount} evolución(es)`}
                {offlineSummary.plotsMaturedCount > 0 &&
                  ` · ${offlineSummary.plotsMaturedCount} cultivo(s) listo(s)`}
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

        {activeTab === 'habitats' && (
          <HabitatsView
            state={state}
            economy={economy}
            recentVisitorCaptures={recentVisitorCaptures}
            store={store}
            onInspectFamily={(familyId) => setSelectedFamilyId(familyId)}
          />
        )}

        <Suspense fallback={<ViewFallback />}>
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

          {activeTab === 'incubators' && (
            <IncubatorView
              state={state}
              recentHatches={recentHatches}
              store={store}
            />
          )}

          {activeTab === 'garden' && (
            <GardenView state={state} store={store} />
          )}

          {activeTab === 'dex' && (
            <SafariDexView discoveredSpeciesIds={state.discoveredSpeciesIds} />
          )}
        </Suspense>
      </main>

      <SpeciesDetailSheet
        familyId={selectedFamilyId}
        state={state}
        store={store}
        onClose={() => setSelectedFamilyId(null)}
      />

      <ActivityLogModal
        isOpen={activityLogOpen}
        entries={activityLog}
        onClear={store.clearActivityLog}
        onClose={() => setActivityLogOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        state={state}
        store={store}
        cloudSync={cloudSync}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
