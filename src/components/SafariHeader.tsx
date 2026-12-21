import { useState } from 'react';
import { APP_VERSION } from '../persistence/localSaveRepository';
import type { CloudSyncStatus } from '../persistence/cloudSaveRepository';
import {
  SATISFACTION_HABITATS_CAP,
  SATISFACTION_POPULATION_CAP,
  SATISFACTION_VARIETY_CAP,
  VISITOR_ENTRY_FEE_MAX,
  VISITOR_MAX_ENCOUNTERS,
  VISITOR_SAFARI_BALLS,
  type SafariEconomySnapshot,
} from '../engine';
import {
  formatDuration,
  formatMoney,
  formatSpecialPoints,
} from '../utils/formatters';

interface SafariHeaderProps {
  money: number;
  specialPoints: number;
  satisfaction: number;
  economy: SafariEconomySnapshot;
  pendingEvolutionsCount: number;
  unreadVisitorReportsCount: number;
  isOnline: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudSignedIn: boolean;
  onOpenVisitorReport: () => void;
  onOpenSettings: () => void;
  onGoToPendingEvolutions: () => void;
}

export function SafariHeader({
  money,
  specialPoints,
  satisfaction,
  economy,
  pendingEvolutionsCount,
  unreadVisitorReportsCount,
  isOnline,
  cloudSyncStatus,
  cloudSignedIn,
  onOpenVisitorReport,
  onOpenSettings,
  onGoToPendingEvolutions,
}: SafariHeaderProps) {
  const [showSatisfactionInfo, setShowSatisfactionInfo] = useState(false);
  const cloudIndicator = !cloudSignedIn
    ? null
    : cloudSyncStatus === 'syncing'
      ? { label: '☁️↻', color: 'bg-sky-500/20 text-sky-200 border-sky-500/40', title: 'Sincronizando partida con la nube...' }
      : cloudSyncStatus === 'pending'
        ? { label: '☁️•', color: 'bg-sky-500/15 text-sky-200 border-sky-400/35', title: 'Cambios locales pendientes de subir a la nube' }
        : cloudSyncStatus === 'synced'
          ? { label: '☁️✓', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', title: 'Partida sincronizada en la nube' }
          : cloudSyncStatus === 'conflict' || cloudSyncStatus === 'error'
            ? { label: '☁️!', color: 'bg-amber-500/20 text-amber-200 border-amber-500/45', title: 'Revisa el estado de sincronización en Ajustes' }
            : { label: '☁️', color: 'bg-slate-800 text-slate-300 border-slate-700', title: 'Sesión en la nube activa' };
  const roundedSatisfaction = Math.round(satisfaction);
  const satisfactionColor =
    roundedSatisfaction >= 70
      ? 'text-emerald-300'
      : roundedSatisfaction >= 45
        ? 'text-amber-300'
        : 'text-rose-300';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}icons/icon.svg`}
            alt="PKFary"
            className="h-9 w-9 shrink-0 rounded-xl border border-slate-700"
          />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                PKFary
              </h1>
              <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                v{APP_VERSION}
              </span>
              {!isOnline && (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  Offline
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {economy.unlockedHabitatsCount}/18 hábitats · {economy.totalExhibited} exhibidos
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5"
            aria-label="Saldo del Safari"
            title="Ingresos por tasa de entrada (1–20 ₽ según variedad) y capturas de visitantes (sin costes pasivos)"
          >
            <div className="text-right leading-tight">
              <div className="text-xs font-bold text-amber-300 sm:text-sm">
                {formatMoney(money)}
              </div>
              <div className="text-[10px] font-medium text-emerald-300">
                {economy.totalExhibited > 0
                  ? `Entrada ${formatMoney(economy.visitorEntryFee)}`
                  : 'Sin visitas'}
              </div>
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-xs"
            title="Puntos Especiales generados por Shinies y Legendarios"
          >
            <span className="text-fuchsia-300">✦</span>
            <span className="font-bold text-fuchsia-200">
              {formatSpecialPoints(specialPoints)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowSatisfactionInfo((prev) => !prev)}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-xs transition hover:border-slate-700 hover:bg-slate-800"
            aria-label="Ver desglose de felicidad y visitas"
            title={`Felicidad del Safari (objetivo: ${Math.round(economy.targetSatisfaction)}/100). Pulsa para ver el desglose.`}
          >
            <span aria-hidden="true">😊</span>
            <span className={`font-bold ${satisfactionColor}`}>
              {roundedSatisfaction}
            </span>
            <span className="hidden text-[10px] text-slate-500 sm:inline">/100</span>
          </button>

          {pendingEvolutionsCount > 0 && (
            <button
              type="button"
              onClick={onGoToPendingEvolutions}
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-fuchsia-500/20 px-2.5 text-xs font-semibold text-fuchsia-200 ring-1 ring-fuchsia-400/50 transition hover:bg-fuchsia-500/30"
            >
              <span>✨</span>
              <span className="hidden sm:inline">Evolución</span>
              <span className="rounded-full bg-fuchsia-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                {pendingEvolutionsCount}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenVisitorReport}
            aria-label="Abrir reporte de visitantes"
            title="Reporte de visitantes"
            className="relative flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-base text-slate-200 transition hover:bg-slate-800"
          >
            🎫
            {unreadVisitorReportsCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950"
                aria-hidden="true"
              />
            )}
          </button>

          {cloudIndicator && (
            <button
              type="button"
              onClick={onOpenSettings}
              title={cloudIndicator.title}
              aria-label={cloudIndicator.title}
              className={`flex min-h-11 items-center justify-center rounded-xl border px-2 text-xs font-bold transition hover:brightness-110 ${cloudIndicator.color}`}
            >
              {cloudIndicator.label}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ajustes y guardado"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-base text-slate-200 transition hover:bg-slate-800"
          >
            ⚙️
          </button>
        </div>
      </div>

      {showSatisfactionInfo && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 p-4 pt-16 backdrop-blur-sm"
          onClick={() => setShowSatisfactionInfo(false)}
        >
          <div
            data-focus-scope="modal"
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-lg" aria-hidden="true">😊</span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Felicidad y Visitantes del Safari
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Actual: {roundedSatisfaction}/100 · Objetivo: {Math.round(economy.targetSatisfaction)}/100
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSatisfactionInfo(false)}
                className="min-h-10 min-w-10 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
                aria-label="Cerrar desglose de felicidad"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  Hábitats activos ({economy.unlockedHabitatsCount}/{SATISFACTION_HABITATS_CAP})
                </span>
                <span className="font-mono font-bold text-white">
                  +{economy.satisfactionBreakdown.habitats.toFixed(1)} / 15
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  Población exhibida ({economy.totalExhibited}/{SATISFACTION_POPULATION_CAP})
                </span>
                <span className="font-mono font-bold text-emerald-300">
                  +{economy.satisfactionBreakdown.population.toFixed(1)} / 25
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  Variedad global ({economy.globalUniqueSpecies}/{SATISFACTION_VARIETY_CAP} esp.)
                </span>
                <span className="font-mono font-bold text-sky-300">
                  +{economy.satisfactionBreakdown.variety.toFixed(1)} / 35
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Calidad genética media (IVs y ★)</span>
                <span className="font-mono font-bold text-amber-300">
                  +{economy.satisfactionBreakdown.quality.toFixed(1)} / 15
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  Especiales (✨ {economy.shinyExhibited} · ♛ {economy.legendaryExhibited})
                </span>
                <span className="font-mono font-bold text-fuchsia-300">
                  +{economy.satisfactionBreakdown.specials.toFixed(1)} / 10
                </span>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
              <div className="flex items-center justify-between">
                <span>Cadencia de visitantes</span>
                <span className="font-mono font-bold text-emerald-300">
                  {economy.totalExhibited > 0
                    ? `1 cada ${formatDuration(Math.round(economy.visitorIntervalSeconds))}`
                    : 'Pausada (hábitats vacíos)'}
                </span>
              </div>
              {economy.totalExhibited > 0 && (
                <div className="flex items-center justify-between">
                  <span>Próximo visitante</span>
                  <span className="font-mono font-bold text-sky-300">
                    en {formatDuration(Math.max(1, Math.ceil(economy.nextVisitorInSeconds)))}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span>Tasa de entrada (1–{VISITOR_ENTRY_FEE_MAX} ₽)</span>
                <span className="font-mono font-bold text-amber-300">
                  {economy.totalExhibited > 0
                    ? `${formatMoney(economy.visitorEntryFee)} (${economy.globalUniqueSpecies} esp.)`
                    : '0 ₽'}
                </span>
              </div>
              <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
                Cada visitante llega con <strong>{VISITOR_SAFARI_BALLS} Safari Balls</strong> para hasta <strong>{VISITOR_MAX_ENCOUNTERS} encuentros</strong> equiprobables entre los Pokémon del hábitat. La velocidad de llegada se rige por el <strong>hábitat más lleno</strong> (termostato en <strong>50–60 %</strong>) y los visitantes drenan siempre primero la zona más saturada, mientras la felicidad escala sobre objetivos globales sin penalizar al expandir.
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
