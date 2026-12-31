import { useEffect, useState } from 'react';
import { NATURE_MODIFIERS } from '../data/natures';
import type { NatureId } from '../types';

interface NatureInfoBadgeProps {
  nature: NatureId;
  /** Si el Pokémon tiene una Menta aplicada, pásala aquí para mostrarla como efectiva en combate. */
  mintNature?: NatureId;
  /** Texto adicional o estilo personalizado en el botón disparador. */
  className?: string;
  /** Si es `true`, muestra también `(shortLabel)` inline junto al nombre. */
  showShortInline?: boolean;
  /** Si es `true`, antepone icono de objetivo 🎯 (usado en Zona de Cría). */
  matchesTarget?: boolean;
}

const STAT_FULL_NAMES: Readonly<Record<string, string>> = {
  Atq: 'Ataque',
  Def: 'Defensa',
  AtE: 'Ataque Especial',
  DfE: 'Defensa Especial',
  Vel: 'Velocidad',
};

export function NatureInfoBadge({
  nature,
  mintNature,
  className = '',
  showShortInline = false,
  matchesTarget = false,
}: NatureInfoBadgeProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const effectiveNature = mintNature ?? nature;
  const effectiveMod = NATURE_MODIFIERS[effectiveNature];
  const originalMod = NATURE_MODIFIERS[nature];
  const hasMint = Boolean(mintNature && mintNature !== nature);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={`Ver modificadores de naturaleza ${effectiveNature}`}
        className={`inline-flex max-w-full items-center gap-1 text-left underline decoration-dotted decoration-slate-500/70 underline-offset-2 transition hover:decoration-amber-300 ${className}`}
      >
        {matchesTarget && <span aria-hidden="true">🎯</span>}
        {hasMint && (
          <span aria-hidden="true" title="Naturaleza de combate modificada con Menta">
            🌿
          </span>
        )}
        <span className="truncate">{effectiveNature}</span>
        {showShortInline && effectiveMod && (
          <span className="shrink-0 text-[9px] text-slate-400">
            ({effectiveMod.shortLabel})
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0a0f18]/80 p-3 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label={`Naturaleza ${effectiveNature}`}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="hgss-window w-full max-w-xs space-y-3 p-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                  {hasMint ? '🌿 Naturaleza (Menta · Combate)' : 'Naturaleza'}
                </div>
                <h4 className="truncate text-sm font-extrabold text-white">
                  {effectiveNature}
                </h4>
              </div>
              <button
                type="button"
                data-modal-close
                aria-label="Cerrar"
                onClick={() => setOpen(false)}
                className="hgss-btn hgss-btn-steel flex min-h-8 min-w-8 items-center justify-center text-xs font-extrabold"
              >
                ✕
              </button>
            </div>

            {effectiveMod?.up && effectiveMod?.down ? (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 p-2.5 text-center">
                  <div className="text-[10px] font-bold text-emerald-300 uppercase">
                    +10 % Sube
                  </div>
                  <div className="mt-0.5 font-extrabold text-white">
                    +{effectiveMod.up}
                  </div>
                  <div className="text-[10px] text-emerald-200/80">
                    {STAT_FULL_NAMES[effectiveMod.up] ?? effectiveMod.up}
                  </div>
                </div>
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-2.5 text-center">
                  <div className="text-[10px] font-bold text-rose-300 uppercase">
                    -10 % Baja
                  </div>
                  <div className="mt-0.5 font-extrabold text-white">
                    -{effectiveMod.down}
                  </div>
                  <div className="text-[10px] text-rose-200/80">
                    {STAT_FULL_NAMES[effectiveMod.down] ?? effectiveMod.down}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3 text-center text-xs text-slate-300">
                <div className="font-bold text-white">Neutra</div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  No sube ni baja ninguna estadística (±0 %).
                </p>
              </div>
            )}

            {hasMint && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-2.5 py-2 text-[11px] text-amber-200">
                <strong>Original (para cría):</strong> {nature}{' '}
                <span className="text-amber-300/80">
                  ({originalMod?.shortLabel ?? 'Neutra'})
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
