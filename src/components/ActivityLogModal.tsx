import { useMemo, useState } from 'react';
import type { ActivityLogCategory, ActivityLogEntry } from '../store/gameStore';

interface ActivityLogModalProps {
  isOpen: boolean;
  entries: readonly ActivityLogEntry[];
  onClear: () => void;
  onClose: () => void;
}

type LogFilter = 'all' | ActivityLogCategory;

const FILTER_OPTIONS: ReadonlyArray<{ id: LogFilter; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'capture', label: 'Capturas' },
  { id: 'egg', label: 'Huevos' },
  { id: 'evolution', label: 'Evolución' },
  { id: 'other', label: 'Otros' },
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ActivityLogModal({
  isOpen,
  entries,
  onClear,
  onClose,
}: ActivityLogModalProps) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((entry) => entry.category === filter);
  }, [entries, filter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Registro de actividad del Safari"
      data-focus-scope="modal"
    >
      <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border border-slate-800 bg-slate-900 shadow-2xl sm:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div>
            <h2 className="text-base font-bold text-white">📜 Registro de Actividad</h2>
            <p className="text-[11px] text-slate-400">
              Últimos {entries.length} eventos del Safari (máx. 100)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="min-h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-semibold text-slate-300 transition hover:bg-slate-700"
              >
                Limpiar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar registro de actividad"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-800/80 px-4 py-2.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                filter === opt.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {filteredEntries.length === 0 ? (
            <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center">
              <span className="text-2xl opacity-50" aria-hidden="true">
                📜
              </span>
              <p className="mt-2 text-xs font-semibold text-slate-300">
                Sin eventos registrados
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Aquí verás capturas de visitantes (&ldquo;Caterpie capturado: +4 ₽&rdquo;), huevos,
                eclosiones, evoluciones y cosechas.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {filteredEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="shrink-0 text-sm leading-5" aria-hidden="true">
                      {entry.icon}
                    </span>
                    <span className="break-words leading-5 text-slate-100">{entry.text}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] leading-5 text-slate-500">
                    {formatTime(entry.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
