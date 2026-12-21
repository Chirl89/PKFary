import { APP_VERSION } from '../persistence/localSaveRepository';
import type { CloudSyncStatus } from '../persistence/cloudSaveRepository';
import type { SafariEconomySnapshot } from '../engine';
import {
  formatMoney,
  formatSpecialPoints,
} from '../utils/formatters';

interface SafariHeaderProps {
  money: number;
  specialPoints: number;
  satisfaction: number;
  economy: SafariEconomySnapshot;
  pendingEvolutionsCount: number;
  unreadActivityCount: number;
  isOnline: boolean;
  isDexActive: boolean;
  cloudSyncStatus: CloudSyncStatus;
  cloudSignedIn: boolean;
  onOpenDex: () => void;
  onOpenActivityLog: () => void;
  onOpenSettings: () => void;
  onGoToPendingEvolutions: () => void;
}

export function SafariHeader({
  money,
  specialPoints,
  satisfaction,
  economy,
  pendingEvolutionsCount,
  unreadActivityCount,
  isOnline,
  isDexActive,
  cloudSyncStatus,
  cloudSignedIn,
  onOpenDex,
  onOpenActivityLog,
  onOpenSettings,
  onGoToPendingEvolutions,
}: SafariHeaderProps) {
  const cloudIndicator = !cloudSignedIn
    ? null
    : cloudSyncStatus === 'syncing'
      ? { label: '☁️↻', color: 'bg-sky-500/20 text-sky-200 border-sky-500/40', title: 'Sincronizando partida con la nube...' }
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
            title="Ingresos 100 % por capturas de visitantes en tus hábitats (sin costes pasivos)"
          >
            <div className="text-right leading-tight">
              <div className="text-xs font-bold text-amber-300 sm:text-sm">
                {formatMoney(money)}
              </div>
              <div className="text-[10px] font-medium text-emerald-300">
                Por capturas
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

          <div
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-xs"
            title={`Satisfacción del Safari (objetivo: ${Math.round(economy.targetSatisfaction)}/100)`}
          >
            <span aria-hidden="true">😊</span>
            <span className={`font-bold ${satisfactionColor}`}>
              {roundedSatisfaction}
            </span>
            <span className="hidden text-[10px] text-slate-500 sm:inline">/100</span>
          </div>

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
            onClick={onOpenDex}
            aria-label="Abrir SafariDex"
            className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border text-base transition lg:hidden ${
              isDexActive
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
          >
            📖
          </button>

          <button
            type="button"
            onClick={onOpenActivityLog}
            aria-label="Abrir registro de actividad"
            title="Registro de actividad"
            className="relative flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-base text-slate-200 transition hover:bg-slate-800"
          >
            📜
            {unreadActivityCount > 0 && (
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
    </header>
  );
}
