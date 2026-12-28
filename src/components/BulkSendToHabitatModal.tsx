import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import { previewBulkSendPcToHabitats } from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface BulkSendToHabitatModalProps {
  state: SaveState;
  store: GameStore;
  onClose: () => void;
}

export function BulkSendToHabitatModal({
  state,
  store,
  onClose,
}: BulkSendToHabitatModalProps) {
  const [approvedSpecials, setApprovedSpecials] = useState<Record<string, boolean>>({});

  const approvedSpecialUids = useMemo(
    () =>
      Object.entries(approvedSpecials)
        .filter(([, ok]) => ok)
        .map(([uid]) => uid),
    [approvedSpecials],
  );

  const preview = useMemo(
    () => previewBulkSendPcToHabitats(state, approvedSpecialUids),
    [state, approvedSpecialUids],
  );

  const totalToSend =
    preview.normalCandidates.length +
    preview.specialCandidates.filter((c) => approvedSpecials[c.uid]).length;

  const habitatEntries = useMemo(
    () =>
      (Object.entries(preview.byHabitat) as Array<[HabitatId, number]>).filter(
        ([, count]) => count > 0,
      ),
    [preview.byHabitat],
  );

  const handleConfirm = () => {
    const ok = store.executeBulkSendPcToHabitats(approvedSpecialUids);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      data-focus-scope="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Mandar excedentes del PC a hábitats compatibles"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[85dvh] w-full max-w-lg flex-col p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              🌿 Mandar excedentes del PC a hábitats
            </h3>
            <p className="text-[11px] text-slate-400">
              Protege los 2 mejores (1 ♂ y 1 ♀) de cada especie, Ditto, Legendarios y Zonas de Cría.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar modal"
            onClick={onClose}
            className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
          {/* Resumen general */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-2">
              <div className="font-mono text-base font-extrabold text-emerald-300">
                {totalToSend}
              </div>
              <div className="text-[10px] text-slate-300">Se enviarán</div>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-950/80 p-2">
              <div className="font-mono text-base font-extrabold text-white">
                {preview.protectedCount}
              </div>
              <div className="text-[10px] text-slate-400">Protegidos PC</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2">
              <div className="font-mono text-base font-extrabold text-slate-400">
                {preview.noSpaceCount}
              </div>
              <div className="text-[10px] text-slate-500">Sin hueco</div>
            </div>
          </div>

          {/* Desglose por hábitat destino */}
          {habitatEntries.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
              <div className="text-[11px] font-bold text-slate-300">Distribución por hábitat:</div>
              <div className="flex flex-wrap gap-1.5">
                {habitatEntries.map(([hId, count]) => {
                  const cfg = HABITAT_MAP[hId];
                  return (
                    <span
                      key={hId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-bold text-slate-200"
                    >
                      <TypeIcon type={cfg.type} size={14} />
                      <span>
                        {getHabitatDisplayName(hId, state.habitats[hId].level)} +{count}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Revisión individual de Shinies y Perfectos sobrantes */}
          {preview.specialCandidates.length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-400/50 bg-amber-950/25 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-amber-200">
                    ✨⭐ Shinies / Perfectos sobrantes ({preview.specialCandidates.length})
                  </div>
                  <div className="text-[10px] text-amber-100/80">
                    Están fuera del Top 2 por género. Elige individualmente qué hacer con cada uno:
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setApprovedSpecials({})}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300"
                  >
                    Todos a PC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const all: Record<string, boolean> = {};
                      for (const c of preview.specialCandidates) all[c.uid] = true;
                      setApprovedSpecials(all);
                    }}
                    className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-200"
                  >
                    Todos a hábitat
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {preview.specialCandidates.map((cand) => {
                  const mon = state.pokemon.find((p) => p.uid === cand.uid);
                  const sp = getSpeciesById(cand.speciesId);
                  const cfg = HABITAT_MAP[cand.targetHabitatId];
                  const send = Boolean(approvedSpecials[cand.uid]);
                  return (
                    <div
                      key={cand.uid}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/85 px-2.5 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {sp && (
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={cand.isShiny}
                            size={32}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {sp?.name ?? `#${cand.speciesId}`}{' '}
                            {mon?.gender === 'M' ? '♂' : mon?.gender === 'F' ? '♀' : ''}{' '}
                            {cand.isShiny ? '✨' : ''}
                            {cand.isPerfect ? '⭐' : ''}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Nv.{mon?.level ?? 1} · Score {cand.geneticScore} · Destino: {cfg.type}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setApprovedSpecials((prev) => ({
                            ...prev,
                            [cand.uid]: !prev[cand.uid],
                          }))
                        }
                        className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                          send
                            ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {send ? '→ Enviar a hábitat' : 'Guardar en PC'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {totalToSend === 0 && preview.specialCandidates.length === 0 && (
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-slate-400">
              No hay excedentes elegibles para enviar (o tus hábitats compatibles están llenos).
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel min-h-10 px-3 text-xs font-bold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={totalToSend === 0}
            onClick={handleConfirm}
            className="hgss-btn hgss-btn-safari min-h-10 px-4 text-xs font-extrabold disabled:opacity-40"
          >
            Enviar {totalToSend} al hábitat
          </button>
        </div>
      </div>
    </div>
  );
}
