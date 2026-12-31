import { useEffect, useMemo, useState } from 'react';
import { formatNatureWithEffect, getNatureShortLabel } from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getBattleTeamUids,
  getEffectiveBattleNature,
  getOwnedConsumableCount,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import { NATURES, type NatureId, type SaveState } from '../types';
import { ItemIcon } from './ItemIcon';
import { PokemonSprite } from './PokemonSprite';

interface NatureMintModalProps {
  open: boolean;
  state: SaveState;
  store: GameStore;
  /** Si se indica, salta directo al selector de naturaleza para ese Pokémon. */
  preselectedPokemonUid?: string | null;
  onClose: () => void;
}

const SORTED_NATURES: readonly NatureId[] = [...NATURES].sort((a, b) =>
  a.localeCompare(b, 'es'),
);

export function NatureMintModal({
  open,
  state,
  store,
  preselectedPokemonUid = null,
  onClose,
}: NatureMintModalProps) {
  const [selectedUid, setSelectedUid] = useState<string | null>(preselectedPokemonUid);
  const [search, setSearch] = useState('');
  const [selectedNature, setSelectedNature] = useState<NatureId | ''>('');

  useEffect(() => {
    if (!open) return;
    setSelectedUid(preselectedPokemonUid ?? null);
    setSelectedNature('');
    setSearch('');
  }, [open, preselectedPokemonUid]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const stock = getOwnedConsumableCount(state, 'menta_naturaleza');
  const teamUidSet = useMemo(() => new Set(getBattleTeamUids(state)), [state]);

  const selectedPokemon = useMemo(
    () => (selectedUid ? state.pokemon.find((p) => p.uid === selectedUid) ?? null : null),
    [selectedUid, state.pokemon],
  );

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.pokemon
      .filter((mon) => {
        if (mon.location === 'habitat') return false;
        if (!q) return true;
        const sp = getSpeciesById(mon.speciesId);
        if (!sp) return false;
        return sp.name.toLowerCase().includes(q) || String(sp.id).includes(q);
      })
      .sort((a, b) => {
        const aTeam = Number(teamUidSet.has(a.uid));
        const bTeam = Number(teamUidSet.has(b.uid));
        if (bTeam !== aTeam) return bTeam - aTeam;
        const aTrain = Number(a.location === 'training');
        const bTrain = Number(b.location === 'training');
        if (bTrain !== aTrain) return bTrain - aTrain;
        const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
        if (favDiff !== 0) return favDiff;
        return b.level - a.level;
      });
  }, [search, state.pokemon, teamUidSet]);

  if (!open) return null;

  const currentEffectiveNature = selectedPokemon
    ? getEffectiveBattleNature(selectedPokemon)
    : null;
  const selectedSp = selectedPokemon ? getSpeciesById(selectedPokemon.speciesId) : null;

  const handleConfirm = () => {
    if (!selectedPokemon || !selectedNature) return;
    const ok = store.applyNatureMint(selectedPokemon.uid, selectedNature);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label="Aplicar Menta de Naturaleza"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="hgss-window flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <ItemIcon itemId="menta_naturaleza" size={28} />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-white">
                Menta de Naturaleza
              </h3>
              <p className="text-[11px] text-emerald-300">
                Stock: ×{stock} · Consumible (solo combate, no altera cría)
              </p>
            </div>
          </div>
          <button
            type="button"
            data-modal-close
            aria-label="Cerrar"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        {stock <= 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No te quedan Mentas de Naturaleza en la Mochila.
          </p>
        ) : !selectedPokemon || !selectedSp ? (
          <div className="mt-2.5 flex min-h-0 flex-1 flex-col gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar Pokémon..."
              className="min-h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {candidates.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-400">
                  No se encontraron Pokémon disponibles.
                </p>
              ) : (
                candidates.slice(0, 60).map((mon) => {
                  const sp = getSpeciesById(mon.speciesId);
                  if (!sp) return null;
                  const eff = getEffectiveBattleNature(mon);
                  const locLabel = teamUidSet.has(mon.uid)
                    ? 'Equipo'
                    : mon.location === 'training'
                      ? 'Entrenamiento'
                      : mon.location === 'breeding' || mon.location === 'evaluation'
                        ? 'Cría'
                        : 'PC';
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      onClick={() => {
                        setSelectedUid(mon.uid);
                        setSelectedNature('');
                      }}
                      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-left transition hover:border-emerald-400/70 hover:bg-slate-900"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={mon.isShiny}
                          size={34}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-bold text-white">
                            <span className="truncate">{sp.name}</span>
                            {mon.isShiny && <span className="text-amber-300">✨</span>}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Nv.{mon.level} · {locLabel} ·{' '}
                            <span className="text-emerald-300">
                              {mon.mintNature ? '🌿 ' : ''}
                              {eff} ({getNatureShortLabel(eff)})
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-emerald-300">›</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <PokemonSprite
                  slug={selectedSp.slug}
                  name={selectedSp.name}
                  isShiny={selectedPokemon.isShiny}
                  size={40}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-white">
                    {selectedSp.name} · Nv.{selectedPokemon.level}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Actual:{' '}
                    <strong className="text-emerald-300">
                      {currentEffectiveNature ? formatNatureWithEffect(currentEffectiveNature) : ''}
                    </strong>
                  </div>
                  {selectedPokemon.mintNature && (
                    <div className="text-[10px] text-amber-300/85">
                      Original (cría): {selectedPokemon.nature}
                    </div>
                  )}
                </div>
              </div>
              {!preselectedPokemonUid && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUid(null);
                    setSelectedNature('');
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white"
                >
                  Cambiar
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <div className="mb-1.5 text-[11px] font-bold text-slate-300">
                Elige la nueva naturaleza de combate:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SORTED_NATURES.map((nat) => {
                  const isCurrent = nat === currentEffectiveNature;
                  const isSelected = nat === selectedNature;
                  const short = getNatureShortLabel(nat);
                  return (
                    <button
                      key={nat}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => setSelectedNature(nat)}
                      className={`rounded-xl border px-2.5 py-2 text-left transition ${
                        isCurrent
                          ? 'cursor-not-allowed border-slate-800 bg-slate-950/40 opacity-45'
                          : isSelected
                            ? 'border-emerald-400 bg-emerald-500/20 text-white'
                            : 'border-slate-800 bg-slate-950/80 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold">{nat}</div>
                      <div className="text-[10px] text-slate-400">{short}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedNature}
              onClick={handleConfirm}
              className="hgss-btn hgss-btn-safari min-h-11 w-full text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {selectedNature
                ? `Aplicar Menta → ${selectedNature} (consume ×1)`
                : 'Selecciona una naturaleza'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
