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
import {
  CloudSyncIcon,
  GearIcon,
  HappinessHeartIcon,
  PokeDollarIcon,
  SafariBallIcon,
  SparkleIcon,
  StarPeIcon,
  TicketIcon,
} from './PixelIcons';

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
      ? { badge: '↻', color: 'text-sky-300', title: 'Sincronizando partida con la nube...' }
      : cloudSyncStatus === 'pending'
        ? { badge: '•', color: 'text-sky-200', title: 'Cambios locales pendientes de subir a la nube' }
        : cloudSyncStatus === 'synced'
          ? { badge: '✓', color: 'text-emerald-300', title: 'Partida sincronizada en la nube' }
          : cloudSyncStatus === 'conflict' || cloudSyncStatus === 'error'
            ? { badge: '!', color: 'text-amber-300', title: 'Revisa el estado de sincronización en Ajustes' }
            : { badge: '', color: 'text-slate-300', title: 'Sesión en la nube activa' };
  const roundedSatisfaction = Math.round(satisfaction);
  const satisfactionTone: 'high' | 'mid' | 'low' =
    roundedSatisfaction >= 70 ? 'high' : roundedSatisfaction >= 45 ? 'mid' : 'low';
  const satisfactionColor =
    satisfactionTone === 'high'
      ? 'text-emerald-300'
      : satisfactionTone === 'mid'
        ? 'text-amber-300'
        : 'text-rose-300';

  return (
    <header className="hgss-header-bar sticky top-0 z-30">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2.5">
          <SafariBallIcon size={28} />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h1 className="hgss-pixel-shadow text-base font-extrabold tracking-wide text-white sm:text-lg">
                PKFary
              </h1>
              <span className="font-mono text-[10px] font-bold text-amber-300">
                v{APP_VERSION}
              </span>
              {!isOnline && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  Offline
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-400">
              {economy.unlockedHabitatsCount}/18 hábitats · {economy.totalExhibited} exhibidos
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Tira HUD unificada: Saldo | PE | Felicidad (en lugar de 3 cajitas sueltas) */}
          <div className="hgss-hud-strip flex items-center divide-x divide-slate-700/80">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1"
              aria-label="Saldo del Safari"
              title="Ingresos por tasa de entrada (10–200 ₽ según variedad) y capturas de visitantes (sin costes pasivos)"
            >
              <PokeDollarIcon size={15} />
              <div className="text-right leading-tight">
                <div className="hgss-pixel-shadow font-mono text-xs font-extrabold text-amber-300 sm:text-sm">
                  {formatMoney(money)}
                </div>
                <div className="text-[10px] font-semibold text-emerald-300">
                  {economy.totalExhibited > 0
                    ? `Entrada ${formatMoney(economy.visitorEntryFee)}`
                    : 'Sin visitas'}
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
              title="Puntos Especiales generados por Shinies y Legendarios"
            >
              <StarPeIcon size={14} />
              <span className="hgss-pixel-shadow font-mono font-extrabold text-fuchsia-200">
                {formatSpecialPoints(specialPoints)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowSatisfactionInfo((prev) => !prev)}
              className="flex min-h-10 items-center gap-1.5 px-2.5 py-1 text-xs transition hover:bg-slate-800/70"
              aria-label="Ver desglose de felicidad y visitas"
              title={`Felicidad del Safari (objetivo: ${Math.round(economy.targetSatisfaction)}/100). Pulsa para ver el desglose.`}
            >
              <HappinessHeartIcon size={15} tone={satisfactionTone} />
              <span className={`font-mono font-extrabold ${satisfactionColor}`}>
                {roundedSatisfaction}
              </span>
              <span className="hidden font-mono text-[10px] text-slate-400 sm:inline">/100</span>
            </button>
          </div>

          {pendingEvolutionsCount > 0 && (
            <button
              type="button"
              onClick={onGoToPendingEvolutions}
              className="hgss-btn hgss-btn-gold flex min-h-11 items-center gap-1.5 px-2.5 text-xs font-extrabold"
            >
              <SparkleIcon size={14} />
              <span className="hidden sm:inline">Evolución</span>
              <span className="rounded border border-[#0c121d] bg-[#141c2b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                {pendingEvolutionsCount}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenVisitorReport}
            aria-label="Abrir reporte de visitantes"
            title="Reporte de visitantes"
            className="hgss-btn hgss-btn-steel relative flex min-h-11 min-w-11 items-center justify-center"
          >
            <TicketIcon size={18} />
            {unreadVisitorReportsCount > 0 && (
              <span
                className="absolute top-1 right-1 h-2.5 w-2.5 rounded-xs border border-[#0c121d] bg-emerald-400"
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
              className="hgss-btn hgss-btn-steel flex min-h-11 items-center justify-center gap-1 px-2 text-xs font-extrabold"
            >
              <CloudSyncIcon size={16} />
              {cloudIndicator.badge && (
                <span className={cloudIndicator.color}>{cloudIndicator.badge}</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ajustes y guardado"
            className="hgss-btn hgss-btn-steel flex min-h-11 min-w-11 items-center justify-center"
          >
            <GearIcon size={18} />
          </button>
        </div>
      </div>

      {showSatisfactionInfo && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0a0f18]/80 p-4 pt-16"
          onClick={() => setShowSatisfactionInfo(false)}
        >
          <div
            data-focus-scope="modal"
            className="hgss-window w-full max-w-md space-y-3 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
              <div className="flex items-center gap-2">
                <HappinessHeartIcon size={18} tone={satisfactionTone} />
                <div>
                  <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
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
                className="hgss-btn hgss-btn-steel min-h-9 min-w-9 text-xs font-extrabold"
                aria-label="Cerrar desglose de felicidad"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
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

              <div className="space-y-1.5 border-t border-slate-700/80 pt-3 text-xs text-slate-300">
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
                  <span>Tasa de entrada (10–{VISITOR_ENTRY_FEE_MAX} ₽)</span>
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
