import { useEffect } from 'react';
import { NATURE_MODIFIERS } from '../data/natures';
import { NATURES, type NatureId } from '../types';

const SORTED_NATURES: readonly NatureId[] = [...NATURES].sort((a, b) =>
  a.localeCompare(b, 'es'),
);

interface NaturePickerModalProps {
  value: NatureId | null;
  onSelect: (nature: NatureId | null) => void;
  onClose: () => void;
}

export function NaturePickerModal({
  value,
  onSelect,
  onClose,
}: NaturePickerModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0a0f18]/80 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label="Seleccionar naturaleza objetivo"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[85dvh] w-full max-w-md flex-col gap-2.5 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
              Objetivo de Zona de Cría
            </div>
            <h4 className="truncate text-sm font-extrabold text-white">
              Naturaleza objetivo
            </h4>
          </div>
          <button
            type="button"
            data-modal-close
            aria-label="Cerrar selector de naturaleza"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onSelect(null);
            onClose();
          }}
          className={`flex min-h-10 w-full shrink-0 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
            value === null
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
              : 'border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-slate-500'
          }`}
        >
          <span>Ninguna (cualquier naturaleza)</span>
          {value === null && <span className="text-emerald-300">✓</span>}
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {SORTED_NATURES.map((nat) => {
              const mod = NATURE_MODIFIERS[nat];
              const isSelected = value === nat;
              return (
                <button
                  key={nat}
                  type="button"
                  onClick={() => {
                    onSelect(nat);
                    onClose();
                  }}
                  className={`flex min-h-12 flex-col justify-between gap-1 rounded-xl border px-2.5 py-2 text-left transition ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/20'
                      : 'border-slate-800 bg-slate-950/80 hover:border-emerald-400/50 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`truncate text-xs font-extrabold ${
                        isSelected ? 'text-emerald-100' : 'text-white'
                      }`}
                    >
                      {nat}
                    </span>
                    {isSelected && (
                      <span className="shrink-0 text-[10px] font-bold text-emerald-300">
                        ✓
                      </span>
                    )}
                  </div>
                  {mod?.up && mod?.down ? (
                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-emerald-300">
                        +10% {mod.up}
                      </span>
                      <span className="rounded bg-rose-500/20 px-1 py-0.5 text-rose-300">
                        -10% {mod.down}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] font-semibold text-slate-400">
                      Neutra (±0%)
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
