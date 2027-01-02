import { useState } from 'react';
import {
  findNatureByModifiers,
  isNeutralNature,
  NATURE_MODIFIERS,
  NATURE_STAT_OPTIONS,
  NEUTRAL_NATURES,
  type NatureStatCode,
} from '../data/natures';
import type { NatureId } from '../types';

interface NatureTwoStepSelectorProps {
  /** Naturaleza actualmente seleccionada (null si ninguna). */
  value: NatureId | null;
  /** Naturaleza deshabilitada (ej. la naturaleza efectiva actual al aplicar una Menta). */
  disabledNature?: NatureId | null;
  /** Muestra botón superior `Ninguna (cualquier naturaleza)` en Pantalla 1 (para Zona de Cría). */
  showNoneOption?: boolean;
  /**
   * Si es `true` (Mentas), pulsar `Neutra (±0 %)` selecciona directamente una naturaleza neutra
   * en 1 paso y se deshabilita si `disabledNature` ya es neutra.
   * Si es `false` (Zona de Cría), pulsar `Neutra (±0 %)` muestra las 5 neutras en Pantalla 2.
   */
  neutralDirectMode?: boolean;
  onSelect: (nature: NatureId | null) => void;
}

export function NatureTwoStepSelector({
  value,
  disabledNature = null,
  showNoneOption = false,
  neutralDirectMode = false,
  onSelect,
}: NatureTwoStepSelectorProps) {
  const [pickedUpStat, setPickedUpStat] = useState<NatureStatCode | 'neutral' | null>(null);

  const selectedMod = value ? NATURE_MODIFIERS[value] : null;
  const disabledIsNeutral = disabledNature ? isNeutralNature(disabledNature) : false;

  if (pickedUpStat === null) {
    return (
      <div className="space-y-2.5">
        {showNoneOption && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
              value === null
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                : 'border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-slate-500'
            }`}
          >
            <span>Ninguna (cualquier naturaleza)</span>
            {value === null && <span className="text-emerald-300">✓</span>}
          </button>
        )}

        <div className="text-[11px] font-bold text-slate-300">
          1. ¿Qué estadística quieres <span className="text-emerald-300">subir (+10 %)</span>?
        </div>

        <div className="grid grid-cols-2 gap-2">
          {NATURE_STAT_OPTIONS.map((stat) => {
            const hasSelectedInGroup = selectedMod?.up === stat.code;
            return (
              <button
                key={stat.code}
                type="button"
                onClick={() => setPickedUpStat(stat.code)}
                className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  hasSelectedInGroup
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-800 bg-slate-950/80 text-white hover:border-emerald-400/60 hover:bg-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold">{stat.label}</div>
                  <div className="text-[10px] font-bold text-emerald-300">+10% {stat.code}</div>
                </div>
                <span className="shrink-0 text-xs font-bold text-slate-400">›</span>
              </button>
            );
          })}

          <button
            type="button"
            disabled={neutralDirectMode && disabledIsNeutral}
            onClick={() => {
              if (neutralDirectMode) {
                const directNeutral: NatureId =
                  disabledNature === 'Seria' ? 'Fuerte' : 'Seria';
                onSelect(directNeutral);
              } else {
                setPickedUpStat('neutral');
              }
            }}
            className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
              neutralDirectMode && disabledIsNeutral
                ? 'cursor-not-allowed border-slate-800 bg-slate-950/40 text-slate-400 opacity-45'
                : value !== null && isNeutralNature(value)
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                  : 'border-slate-800 bg-slate-950/80 text-slate-200 hover:border-slate-500 hover:bg-slate-900'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold">Neutra</div>
              <div className="text-[10px] font-semibold text-slate-400">
                {neutralDirectMode && disabledIsNeutral ? 'Actual (±0%)' : 'Sin cambios (±0%)'}
              </div>
            </div>
            {!neutralDirectMode && <span className="shrink-0 text-xs font-bold text-slate-400">›</span>}
          </button>
        </div>
      </div>
    );
  }

  if (pickedUpStat === 'neutral') {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPickedUpStat(null)}
            className="hgss-btn hgss-btn-steel min-h-8 px-2.5 text-[11px] font-bold"
          >
            ← Cambiar stat a subir
          </button>
          <span className="rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-slate-300">
            Neutra (±0%)
          </span>
        </div>

        <div className="text-[11px] font-bold text-slate-300">
          2. Elige la naturaleza neutra exacta:
        </div>

        <div className="grid grid-cols-2 gap-2">
          {NEUTRAL_NATURES.map((nat) => {
            const isDisabled = nat === disabledNature;
            const isSelected = nat === value;
            return (
              <button
                key={nat}
                type="button"
                disabled={isDisabled}
                onClick={() => onSelect(nat)}
                className={`flex min-h-12 flex-col justify-center rounded-xl border px-3 py-2 text-left transition ${
                  isDisabled
                    ? 'cursor-not-allowed border-slate-800 bg-slate-950/40 opacity-45'
                    : isSelected
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-800 bg-slate-950/80 text-white hover:border-emerald-400/60 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold">{nat}</span>
                  {isSelected && <span className="text-[10px] text-emerald-300">✓</span>}
                </div>
                <div className="text-[10px] text-slate-400">
                  {isDisabled ? 'Actual' : 'Neutra (±0%)'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const upStatInfo = NATURE_STAT_OPTIONS.find((s) => s.code === pickedUpStat)!;
  const downOptions = NATURE_STAT_OPTIONS.filter((s) => s.code !== pickedUpStat);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPickedUpStat(null)}
          className="hgss-btn hgss-btn-steel min-h-8 px-2.5 text-[11px] font-bold"
        >
          ← Cambiar stat a subir
        </button>
        <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
          +10% {upStatInfo.label}
        </span>
      </div>

      <div className="text-[11px] font-bold text-slate-300">
        2. ¿Qué estadística quieres <span className="text-rose-300">bajar (-10 %)</span>?
      </div>

      <div className="grid grid-cols-2 gap-2">
        {downOptions.map((downStat) => {
          const resultingNature = findNatureByModifiers(pickedUpStat, downStat.code);
          if (!resultingNature) return null;
          const isDisabled = resultingNature === disabledNature;
          const isSelected = resultingNature === value;
          return (
            <button
              key={downStat.code}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelect(resultingNature)}
              className={`flex min-h-14 flex-col justify-between gap-1 rounded-xl border px-3 py-2 text-left transition ${
                isDisabled
                  ? 'cursor-not-allowed border-slate-800 bg-slate-950/40 opacity-45'
                  : isSelected
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-800 bg-slate-950/80 text-white hover:border-emerald-400/60 hover:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-extrabold">{resultingNature}</span>
                {isSelected && <span className="text-[10px] text-emerald-300">✓</span>}
                {isDisabled && (
                  <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-bold text-slate-400">
                    Actual
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300">
                  -10% {downStat.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
