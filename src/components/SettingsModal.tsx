import { useState } from 'react';
import { getGlobalBreedingSettings } from '../engine';
import type { CloudSyncController } from '../hooks/useCloudSync';
import { APP_VERSION } from '../persistence/localSaveRepository';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatMoney } from '../utils/formatters';
import { ActionPrompt } from './ActionPrompt';
import { BreedingSettingsEditor } from './BreedingSettingsEditor';
import { HelpGuidePanel } from './HelpGuidePanel';

interface SettingsModalProps {
  isOpen: boolean;
  state: SaveState;
  store: GameStore;
  cloudSync: CloudSyncController;
  onRequestNewGame: () => void;
  onClose: () => void;
}

type SettingsTab = 'breeding' | 'help' | 'account' | 'dev';

export function SettingsModal({
  isOpen,
  state,
  store,
  cloudSync,
  onRequestNewGame,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    cloudSync.conflict ? 'account' : 'breeding',
  );
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [localMsg, setLocalMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const effectiveTab: SettingsTab =
    cloudSync.conflict
      ? 'account'
      : activeTab === 'dev' && !import.meta.env.DEV
        ? 'breeding'
        : activeTab;

  function handleExport() {
    const exported = store.exportJson();
    setJsonBuffer(exported);
    setLocalMsg({ kind: 'ok', text: 'JSON de partida generado.' });
  }

  function handleDownload() {
    const exported = store.exportJson();
    setJsonBuffer(exported);
    const blob = new Blob([exported], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pkfary-save-v${APP_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLocalMsg({ kind: 'ok', text: 'Archivo JSON descargado.' });
  }

  function handleImport() {
    const result = store.importJson(jsonBuffer);
    if (!result.ok) {
      setLocalMsg({ kind: 'error', text: result.error });
      return;
    }
    setLocalMsg({ kind: 'ok', text: 'Partida importada correctamente.' });
  }

  function handleStartNewGameFlow() {
    setConfirmReset(false);
    setJsonBuffer('');
    onRequestNewGame();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0d12]/80 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label="Ajustes y guardado"
      onClick={onClose}
    >
      <div
        className="hgss-window max-h-[88dvh] w-full max-w-lg overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">Ajustes y Guardado</h2>
            <p className="text-xs text-slate-400">
              PKFary v{APP_VERSION} · Esquema v{state.saveVersion} · Guardado:{' '}
              {new Date(state.updatedAt).toLocaleString('es-ES')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-sm font-bold text-slate-200 hover:bg-slate-700"
            aria-label="Cerrar ajustes"
          >
            <ActionPrompt gamepadLabel="B" keyboardLabel="Esc" />
            <span>✕</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de ajustes"
          className="hgss-tab-strip mt-3 w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'breeding'}
            onClick={() => setActiveTab('breeding')}
            className={`hgss-tab min-h-10 flex-1 px-2 text-xs font-bold ${
              effectiveTab === 'breeding'
                ? 'hgss-tab-active'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
            }`}
          >
            🧬 Cría
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'help'}
            onClick={() => setActiveTab('help')}
            className={`hgss-tab min-h-10 flex-1 px-2 text-xs font-bold ${
              effectiveTab === 'help'
                ? 'hgss-tab-active'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
            }`}
          >
            📖 Ayuda
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'account'}
            onClick={() => setActiveTab('account')}
            className={`hgss-tab relative min-h-10 flex-1 px-2 text-xs font-bold ${
              effectiveTab === 'account'
                ? 'hgss-tab-active'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
            }`}
          >
            ☁️ Cuenta
            {cloudSync.conflict && (
              <span className="ml-1 inline-block h-2 w-2 rounded-full bg-amber-400" />
            )}
          </button>
          {import.meta.env.DEV && (
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'dev'}
              onClick={() => setActiveTab('dev')}
              className={`hgss-tab min-h-10 flex-1 px-2.5 text-xs font-bold ${
                effectiveTab === 'dev'
                  ? 'hgss-tab-active'
                  : 'text-amber-300/80 hover:bg-slate-900/60 hover:text-amber-200'
              }`}
            >
              🛠️ Dev
            </button>
          )}
        </div>

        <div className="mt-4 space-y-4">
          {effectiveTab === 'breeding' && (
            <section className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div>
                <h3 className="text-xs font-bold tracking-wide text-indigo-300 uppercase">
                  🧬 Ajustes Globales de Cría (por defecto)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Se heredan en todos los hábitats y Zonas de Cría que no tengan ajustes
                  personalizados.
                </p>
              </div>
              <BreedingSettingsEditor
                settings={getGlobalBreedingSettings(state)}
                onChange={(patch) => store.updateGlobalBreedingSettings(patch)}
                compact
              />
            </section>
          )}

          {effectiveTab === 'help' && <HelpGuidePanel />}

          {effectiveTab === 'account' && (
            <>
          {/* Sección Sincronización en Nube (Firebase Auth Google + Firestore) */}
          <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-emerald-300 uppercase">
                ☁️ Sincronización en la Nube (Firebase)
              </h3>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                {cloudSync.status === 'unconfigured' && 'Sin credenciales .env.local'}
                {cloudSync.status === 'signed_out' && 'Desconectado'}
                {cloudSync.status === 'idle' && 'Listo'}
                {cloudSync.status === 'pending' && 'Pendiente de subir'}
                {cloudSync.status === 'syncing' && 'Sincronizando...'}
                {cloudSync.status === 'synced' && 'Sincronizado'}
                {cloudSync.status === 'conflict' && 'Conflicto detectado'}
                {cloudSync.status === 'error' && 'Error'}
              </span>
            </div>

            {!cloudSync.isConfigured ? (
              <p className="text-xs leading-relaxed text-slate-400">
                Guardado local offline-first activo. Para activar la nube entre iPhone y ROG Xbox Ally X,
                copia <code className="text-slate-200">.env.example</code> como{' '}
                <code className="text-slate-200">.env.local</code> con las claves de tu proyecto Firebase.
              </p>
            ) : !cloudSync.user ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-400">
                  Inicia sesión con tu cuenta de Google para sincronizar tu Safari entre dispositivos.
                </p>
                <button
                  type="button"
                  onClick={() => void cloudSync.signInWithGoogle()}
                  disabled={cloudSync.status === 'syncing'}
                  className="min-h-11 w-full rounded-xl bg-white px-4 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
                >
                  🔐 Iniciar sesión con Google
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="truncate text-slate-300">
                    Conectado como{' '}
                    <span className="font-semibold text-white">
                      {cloudSync.user.displayName ?? cloudSync.user.email ?? cloudSync.user.uid}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cloudSync.signOut()}
                    className="min-h-9 rounded-lg bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    Salir
                  </button>
                </div>

                {cloudSync.lastSyncedAt && (
                  <p className="text-[11px] text-slate-400">
                    Última sincronización: {new Date(cloudSync.lastSyncedAt).toLocaleString('es-ES')}
                  </p>
                )}
                <p className="text-[11px] text-slate-500">
                  Autoguardado en nube activo tras cada acción relevante y cada 60 s.
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void cloudSync.syncNow()}
                    disabled={cloudSync.status === 'syncing'}
                    className="min-h-11 flex-1 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                  >
                    🔄 Sincronizar ahora
                  </button>
                  <button
                    type="button"
                    onClick={() => void cloudSync.pushNow()}
                    disabled={cloudSync.status === 'syncing'}
                    className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                  >
                    ⬆️ Subir local
                  </button>
                </div>
              </div>
            )}

            {cloudSync.conflict && (
              <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs">
                <div className="font-bold text-amber-200">
                  ⚠️ Conflicto entre partida local y nube
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div className="rounded-lg bg-slate-900/80 p-2">
                    <div className="font-semibold text-white">Local</div>
                    <div>{formatMoney(cloudSync.conflict.localState.money)}</div>
                    <div>{cloudSync.conflict.localState.pokemon.length} Pokémon</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(cloudSync.conflict.localUpdatedAt).toLocaleString('es-ES')}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 p-2">
                    <div className="font-semibold text-sky-200">Nube</div>
                    <div>{formatMoney(cloudSync.conflict.remoteState.money)}</div>
                    <div>{cloudSync.conflict.remoteState.pokemon.length} Pokémon</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(cloudSync.conflict.remoteUpdatedAt).toLocaleString('es-ES')}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void cloudSync.resolveConflictUseLocal()}
                    className="min-h-10 flex-1 rounded-lg bg-emerald-500 px-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Usar local (subir)
                  </button>
                  <button
                    type="button"
                    onClick={cloudSync.resolveConflictUseRemote}
                    className="min-h-10 flex-1 rounded-lg bg-sky-500 px-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                  >
                    Descargar nube
                  </button>
                </div>
              </div>
            )}

            {cloudSync.errorMessage && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-200">
                {cloudSync.errorMessage}
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-11 rounded-xl bg-sky-500/20 px-4 text-xs font-semibold text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
            >
              Exportar a texto
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-11 rounded-xl bg-slate-800 px-4 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              Descargar .json
            </button>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-11 rounded-xl bg-rose-500/15 px-4 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35 hover:bg-rose-500/25"
              >
                ✨ Nueva partida
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleStartNewGameFlow}
                  className="min-h-11 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Elegir inicial (borra actual)
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          {localMsg && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                localMsg.kind === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {localMsg.text}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              JSON de partida (Exportar / Pegar para Importar)
            </label>
            <textarea
              value={jsonBuffer}
              onChange={(e) => setJsonBuffer(e.target.value)}
              rows={8}
              placeholder="Pulsa 'Exportar a texto' o pega aquí un JSON de partida válido..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleImport}
              className="min-h-11 w-full rounded-xl bg-amber-400 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-300"
            >
              Importar JSON pegado
            </button>
          </div>
            </>
          )}

          {effectiveTab === 'dev' && import.meta.env.DEV && (
            <section className="space-y-2.5 rounded-2xl border border-amber-500/35 bg-amber-950/20 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-amber-200">
                  🛠️ Pruebas locales (Solo Dev)
                </h3>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  Oculto en producción
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => store.devAddResources(100_000, 0)}
                  className="min-h-11 rounded-xl bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  +100.000 ₽
                </button>
                <button
                  type="button"
                  onClick={() => store.devAddResources(0, 100)}
                  className="min-h-11 rounded-xl bg-fuchsia-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-fuchsia-300"
                >
                  +100 PE
                </button>
                <button
                  type="button"
                  onClick={() => store.devAddResources(100_000, 100)}
                  className="min-h-11 rounded-xl border border-amber-400/50 bg-slate-900 px-3.5 text-xs font-bold text-amber-200 hover:bg-slate-800"
                >
                  +100.000 ₽ y +100 PE
                </button>
                <button
                  type="button"
                  onClick={() => store.devAddPokemon(25, 30)}
                  className="min-h-11 rounded-xl border border-yellow-400/50 bg-yellow-400/15 px-3.5 text-xs font-bold text-yellow-200 hover:bg-yellow-400/25"
                >
                  +⚡ Pikachu Nv. 30 (PC)
                </button>
                <button
                  type="button"
                  onClick={() => store.devFastForwardSeconds(7200)}
                  className="min-h-11 rounded-xl border border-sky-400/50 bg-sky-400/15 px-3.5 text-xs font-bold text-sky-200 hover:bg-sky-400/25"
                >
                  ⏩ +2 horas
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
