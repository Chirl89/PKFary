import type { OfflineSummary } from '../store/gameStore';
import {
  formatDuration,
  formatMoney,
  formatSpecialPoints,
} from '../utils/formatters';

interface OfflineSummaryModalProps {
  summary: OfflineSummary | null;
  onClose: () => void;
}

export function OfflineSummaryModal({
  summary,
  onClose,
}: OfflineSummaryModalProps) {
  if (!summary) return null;

  const hasHighlights =
    summary.hatchedShiniesCount > 0 || summary.hatchedPerfectsCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Resumen de progreso offline"
      data-focus-scope="modal"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl border border-emerald-500/35 bg-slate-900 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4 py-3.5">
          <div>
            <h2 className="text-base font-bold text-white">
              🌙 ¡Bienvenido de nuevo!
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span>
                Progreso offline:{' '}
                <strong className="text-emerald-300">
                  {formatDuration(summary.elapsedSeconds)}
                </strong>
              </span>
              {summary.wasClamped && (
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                  Tope máximo 24 h
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen de progreso offline"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {hasHighlights && (
            <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-amber-500/15 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-200">
                ¡Nacimientos destacados!
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold">
                {summary.hatchedShiniesCount > 0 && (
                  <span className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/20 px-2.5 py-1 text-fuchsia-200">
                    ✨ {summary.hatchedShiniesCount} Shiny
                    {summary.hatchedShiniesCount === 1 ? '' : 's'}
                  </span>
                )}
                {summary.hatchedPerfectsCount > 0 && (
                  <span className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-amber-200">
                    ⭐ {summary.hatchedPerfectsCount} Perfecto
                    {summary.hatchedPerfectsCount === 1 ? '' : 's'} (6×31 ★/★)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Economía y Visitantes */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/65 p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-400">
                Ingresos totales
              </span>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-extrabold text-emerald-300">
                  {summary.moneyEarned >= 0 ? '+' : '-'}
                  {formatMoney(Math.abs(summary.moneyEarned))}
                </span>
                {summary.specialPointsEarned > 0 && (
                  <span className="rounded-lg bg-fuchsia-500/15 px-2 py-0.5 text-xs font-bold text-fuchsia-300">
                    +{formatSpecialPoints(summary.specialPointsEarned)}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-2.5 py-2">
                <div className="text-[10px] text-slate-400">🎫 Visitantes</div>
                <div className="mt-0.5 font-bold text-white">
                  {summary.visitorsCount.toLocaleString('es-ES')}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-2.5 py-2">
                <div className="text-[10px] text-slate-400">🎯 Capturas</div>
                <div className="mt-0.5 font-bold text-amber-200">
                  {summary.visitorCapturesCount.toLocaleString('es-ES')}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-2.5 py-2">
                <div className="text-[10px] text-slate-400">Entradas</div>
                <div className="mt-0.5 font-bold text-sky-300">
                  +{formatMoney(summary.entryFeesEarned)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/75 px-2.5 py-2">
                <div className="text-[10px] text-slate-400">Por capturas</div>
                <div className="mt-0.5 font-bold text-emerald-300">
                  +{formatMoney(summary.capturesMoneyEarned)}
                </div>
              </div>
            </div>
          </div>

          {/* Cría, eclosiones y evoluciones */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/65 px-2.5 py-3">
              <div className="text-lg leading-none" aria-hidden="true">
                🥚
              </div>
              <div className="mt-1.5 text-base font-extrabold text-white">
                {summary.eggsCreatedCount.toLocaleString('es-ES')}
              </div>
              <div className="text-[11px] text-slate-400">
                Huevo{summary.eggsCreatedCount === 1 ? '' : 's'} puesto
                {summary.eggsCreatedCount === 1 ? '' : 's'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/65 px-2.5 py-3">
              <div className="text-lg leading-none" aria-hidden="true">
                🐣
              </div>
              <div className="mt-1.5 text-base font-extrabold text-indigo-300">
                {summary.hatchedCount.toLocaleString('es-ES')}
              </div>
              <div className="text-[11px] text-slate-400">
                Eclosión{summary.hatchedCount === 1 ? '' : 'es'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/65 px-2.5 py-3">
              <div className="text-lg leading-none" aria-hidden="true">
                🧬
              </div>
              <div className="mt-1.5 text-base font-extrabold text-emerald-300">
                {summary.evolvedCount.toLocaleString('es-ES')}
              </div>
              <div className="text-[11px] text-slate-400">
                Evolución{summary.evolvedCount === 1 ? '' : 'es'}
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-800 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-xl bg-emerald-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
