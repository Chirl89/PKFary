import { useState } from 'react';
import { APP_VERSION } from '../persistence/localSaveRepository';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  state: SaveState;
  store: GameStore;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  state,
  store,
  onClose,
}: SettingsModalProps) {
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [localMsg, setLocalMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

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

  function handleReset() {
    store.resetSave();
    setJsonBuffer('');
    setConfirmReset(false);
    setLocalMsg({ kind: 'ok', text: 'Partida reiniciada al estado inicial.' });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes y guardado"
    >
      <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">Ajustes y Guardado</h2>
            <p className="text-xs text-slate-400">
              Esquema v{state.saveVersion} · Guardado:{' '}
              {new Date(state.updatedAt).toLocaleString('es-ES')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700"
            aria-label="Cerrar ajustes"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-4">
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
                Reiniciar partida
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-11 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Confirmar reinicio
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
        </div>
      </div>
    </div>
  );
}
