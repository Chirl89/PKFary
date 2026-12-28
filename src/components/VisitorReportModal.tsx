import { useMemo, useState } from 'react';
import { HABITAT_MAP } from '../data/habitats';
import type { StoredVisitorReport } from '../store/gameStore';
import { formatMoney, formatSpecialPoints } from '../utils/formatters';
import { SafariBallIcon, SparkleIcon, TicketIcon } from './PixelIcons';
import { TypeIcon } from './TypeIcon';

interface VisitorReportModalProps {
  isOpen: boolean;
  reports: readonly StoredVisitorReport[];
  onClear: () => void;
  onClose: () => void;
}

type VisitorFilter = 'all' | 'with_captures' | 'no_captures' | 'with_flees';

const FILTER_OPTIONS: ReadonlyArray<{ id: VisitorFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'with_captures', label: 'Con capturas' },
  { id: 'no_captures', label: 'Sin capturas' },
  { id: 'with_flees', label: 'Con fugas' },
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function VisitorReportModal({
  isOpen,
  reports,
  onClear,
  onClose,
}: VisitorReportModalProps) {
  const [filter, setFilter] = useState<VisitorFilter>('all');

  const summary = useMemo(() => {
    let totalMoney = 0;
    let totalEntryFees = 0;
    let totalCapturesMoney = 0;
    let totalCaptures = 0;
    let totalFled = 0;
    let totalResisted = 0;

    for (const report of reports) {
      totalMoney += report.totalMoney;
      totalEntryFees += report.entryFee;
      totalCapturesMoney += report.capturesMoney;
      totalCaptures += report.capturesCount;
      totalFled += report.fledCount;
      for (const enc of report.encounters) {
        if (enc.outcome === 'out_of_balls') {
          totalResisted += 1;
        }
      }
    }

    return {
      totalMoney,
      totalEntryFees,
      totalCapturesMoney,
      totalCaptures,
      totalFled,
      totalResisted,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (filter === 'all') return reports;
    if (filter === 'with_captures') {
      return reports.filter((r) => r.capturesCount > 0);
    }
    if (filter === 'no_captures') {
      return reports.filter((r) => r.capturesCount === 0);
    }
    return reports.filter((r) => r.fledCount > 0);
  }, [reports, filter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0d12]/80 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reporte de visitantes del Safari"
      data-focus-scope="modal"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden p-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <TicketIcon size={18} />
              <span>Reporte de Visitantes</span>
            </h2>
            <p className="text-[11px] text-slate-400">
              Últimos {reports.length} visitante{reports.length === 1 ? '' : 's'} (máx. 100)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {reports.length > 0 && (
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
              aria-label="Cerrar reporte de visitantes"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
            >
              ✕
            </button>
          </div>
        </div>

        {reports.length > 0 && (
          <div className="grid shrink-0 grid-cols-3 gap-2 border-b border-slate-800/80 bg-slate-950/50 px-4 py-2.5 text-center">
            <div className="hgss-plate px-2 py-1.5">
              <div className="text-[10px] font-medium text-slate-400">Recaudado</div>
              <div className="text-xs font-bold text-amber-300">
                {formatMoney(summary.totalMoney)}
              </div>
              <div className="text-[10px] text-slate-500">
                {formatMoney(summary.totalEntryFees)} ent. · {formatMoney(summary.totalCapturesMoney)} cap.
              </div>
            </div>
            <div className="hgss-plate px-2 py-1.5">
              <div className="text-[10px] font-medium text-slate-400">Capturas</div>
              <div className="flex items-center justify-center gap-1 text-xs font-bold text-emerald-300">
                <SafariBallIcon size={13} />
                <span>{summary.totalCaptures}</span>
              </div>
              <div className="text-[10px] text-slate-500">
                {(summary.totalCaptures / reports.length).toFixed(1)} / visita
              </div>
            </div>
            <div className="hgss-plate px-2 py-1.5">
              <div className="text-[10px] font-medium text-slate-400">Escapes</div>
              <div className="text-xs font-bold text-rose-300">
                {summary.totalFled}
              </div>
              <div className="text-[10px] text-slate-500">
                {summary.totalResisted} sin balls
              </div>
            </div>
          </div>
        )}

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
          {filteredReports.length === 0 ? (
            <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center">
              <TicketIcon size={28} className="opacity-60" />
              <p className="mt-2 text-xs font-semibold text-slate-300">
                {reports.length === 0
                  ? 'Aún no ha llegado ningún visitante'
                  : 'Ningún visitante coincide con este filtro'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Aquí verás cada visitante por separado: su clase de entrenador, qué hábitats
                visitó, cuánto pagó y qué capturó.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredReports.map((report, idx) => {
                const visitNumber = filteredReports.length - idx;
                const archetypeLabel = report.archetypeName ?? 'Visitante';
                const hasSpecificHabitats =
                  Array.isArray(report.allowedHabitats) && report.allowedHabitats.length > 0;
                const isGeneralist = report.allowedHabitats === null;

                return (
                  <li
                    key={report.id}
                    className="hgss-plate p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                          #{visitNumber}
                        </span>
                        <span className="font-bold text-slate-100">
                          {archetypeLabel}
                        </span>
                        {hasSpecificHabitats && (
                          <span
                            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/90 px-1.5 py-0.5"
                            title={`Solo hábitats: ${report.allowedHabitats!
                              .map((hid) => HABITAT_MAP[hid]?.type ?? hid)
                              .join(', ')}`}
                          >
                            {report.allowedHabitats!.map((hid) => {
                              const hab = HABITAT_MAP[hid];
                              return hab ? (
                                <TypeIcon key={hid} type={hab.type} size={13} />
                              ) : null;
                            })}
                          </span>
                        )}
                        {isGeneralist && (
                          <span className="rounded border border-slate-700/70 bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                            Todos
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-slate-500">
                          {formatTime(report.timestamp)} · {report.ballsUsed}/{report.ballsTotal} balls
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-amber-300">
                          +{formatMoney(report.totalMoney)}
                        </span>
                        {report.specialPointsEarned > 0 && (
                          <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-fuchsia-200">
                            +{formatSpecialPoints(report.specialPointsEarned)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      <span>
                        Entrada:{' '}
                        <strong className="text-slate-200">
                          {formatMoney(report.entryFee)}
                        </strong>
                      </span>
                      <span>
                        Capturas:{' '}
                        <strong className="text-emerald-300">
                          {report.capturesCount} ({formatMoney(report.capturesMoney)})
                        </strong>
                      </span>
                      {report.fledCount > 0 && (
                        <span>
                          Escapes:{' '}
                          <strong className="text-rose-300">{report.fledCount}</strong>
                        </span>
                      )}
                    </div>

                    {report.encounters.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {report.encounters.map((enc, encIdx) => {
                          const habitat = HABITAT_MAP[enc.habitatId];
                          const ballLabel =
                            enc.ballsThrown === 1 ? '1 ball' : `${enc.ballsThrown} balls`;

                          return (
                            <li
                              key={`${report.id}-enc-${encIdx}`}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 px-2.5 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                {habitat && (
                                  <TypeIcon
                                    type={habitat.type}
                                    size={15}
                                    className="shrink-0"
                                  />
                                )}
                                {enc.isShiny && <SparkleIcon size={12} />}
                                <span className="truncate font-medium text-slate-100">
                                  {enc.speciesName}
                                </span>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  Nv.{enc.level}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <span className="font-mono text-[10px] text-slate-500">
                                  {ballLabel}
                                </span>
                                {enc.outcome === 'caught' ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                                    <SafariBallIcon size={11} />
                                    <span>
                                      +{formatMoney(enc.moneyEarned)}
                                      {enc.specialPointsEarned > 0
                                        ? ` · +${enc.specialPointsEarned} PE`
                                        : ''}
                                    </span>
                                  </span>
                                ) : enc.outcome === 'fled' ? (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                    Huyó
                                  </span>
                                ) : (
                                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                    Sin balls
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
