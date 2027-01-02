import { useEffect } from 'react';
import { formatNatureWithEffect } from '../data/natures';
import type { NatureId } from '../types';
import { NatureTwoStepSelector } from './NatureTwoStepSelector';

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
        className="hgss-window flex max-h-[85dvh] w-full max-w-md flex-col gap-3 p-3.5"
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
            {value && (
              <div className="text-[10px] font-semibold text-emerald-300">
                Actual: {formatNatureWithEffect(value)}
              </div>
            )}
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

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          <NatureTwoStepSelector
            value={value}
            showNoneOption
            neutralDirectMode={false}
            onSelect={(nat) => {
              onSelect(nat);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
