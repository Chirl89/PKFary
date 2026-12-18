import { useEffect, useMemo, useState } from 'react';
import {
  calculateSafariEconomySnapshot,
  getReadyPlotsCount,
} from './engine';
import { useGameLoop } from './hooks/useGameLoop';
import { useGameStore } from './store/gameStore';
import { formatDuration, formatMoney } from './utils/formatters';
import { NavBar, type MainTab } from './components/NavBar';
import { SafariHeader } from './components/SafariHeader';
import { SettingsModal } from './components/SettingsModal';
import { SpeciesDetailSheet } from './components/SpeciesDetailSheet';
import { ExpeditionView } from './views/ExpeditionView';
import { GardenView } from './views/GardenView';
import { HabitatsView } from './views/HabitatsView';
import { IncubatorView } from './views/IncubatorView';
import { PcHubView } from './views/PcHubView';
import { SafariDexView } from './views/SafariDexView';

export function App() {
  useGameLoop();

  const { state, offlineSummary, recentHatches, feedback, activeExpedition, store } =
    useGameStore();

  const [activeTab, setActiveTab] = useState<MainTab>('habitats');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
        isOnline={isOnline}
        isDexActive={activeTab === 'dex'}
        onOpenDex={() => setActiveTab('dex')}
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
                +{formatMoney(offlineSummary.moneyEarned)}
                {offlineSummary.hatchedCount > 0 &&
                  ` · ${offlineSummary.hatchedCount} huevo(s) eclosionado(s)`}
                {offlineSummary.evolvedCount > 0 &&
                  ` · ${offlineSummary.evolvedCount} evolución(es)`}
                {offlineSummary.visitorGiftEggsCount > 0 &&
                  ` · ${offlineSummary.visitorGiftEggsCount} regalo(s) de visitantes`}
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
      </main>

      <SpeciesDetailSheet
        familyId={selectedFamilyId}
        state={state}
        store={store}
        onClose={() => setSelectedFamilyId(null)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        state={state}
        store={store}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
