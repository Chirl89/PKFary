import { useEffect, useMemo, useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getBattleTeamReplacementCandidates,
  getBattleTeamUids,
  getLeagueTeamLockReason,
  isBattleTeamLockedByLeague,
  isPerfectPokemon,
  MAX_IV_TOTAL,
} from '../engine';
import type { SaveState } from '../types';
import { FavoriteHeartIcon } from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

export interface ConfirmTeamToBreedingModalProps {
  pokemonUid: string | null;
  destinationLabel: string;
  extraWarning?: string;
  state: SaveState;
  onConfirm: (teamReplacementUid: string | null) => void;
  onCancel: () => void;
}

export function ConfirmTeamToBreedingModal({
  pokemonUid,
  destinationLabel,
  extraWarning,
  state,
  onConfirm,
  onCancel,
}: ConfirmTeamToBreedingModalProps) {
  const [selectedReplacementUid, setSelectedReplacementUid] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    setSelectedReplacementUid(null);
    setSearch('');
    setFavoritesOnly(false);
  }, [pokemonUid]);

  useEffect(() => {
    if (!pokemonUid) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pokemonUid, onCancel]);

  const allCandidates = useMemo(() => {
    if (!pokemonUid) return [];
    return getBattleTeamReplacementCandidates(state, pokemonUid);
  }, [pokemonUid, state]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCandidates.filter((mon) => {
      if (favoritesOnly && !mon.isFavorite) return false;
      if (!q) return true;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp) return false;
      return sp.name.toLowerCase().includes(q) || String(sp.id).includes(q);
    });
  }, [allCandidates, favoritesOnly, search]);

  if (!pokemonUid) return null;

  const mon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!mon) return null;
  const sp = getSpeciesById(mon.speciesId);
  if (!sp) return null;

  const isTraining = mon.location === 'training';
  const teamUids = getBattleTeamUids(state);
  const teamSlotIndex = teamUids.indexOf(pokemonUid);
  if (!isTraining && teamSlotIndex === -1) return null;

  const trainingModeLabel =
    mon.trainingMode === 'ev'
      ? `Entrenamiento de EVs${mon.trainingEvStat ? ` (${mon.trainingEvStat.toUpperCase()})` : ''}`
      : 'Entrenamiento de Nivel';

  if (isTraining) {
    return (
      <div
        className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        data-focus-scope="modal"
        aria-label={`Confirmar retirada de ${sp.name} de la Zona de Entrenamiento`}
        onClick={(e) => {
          e.stopPropagation();
          onCancel();
        }}
      >
        <div
          className="hgss-window flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-sky-500/60 bg-slate-900 shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/85 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-base" aria-hidden="true">
                🏋️
              </span>
              <h3 className="truncate text-sm font-extrabold text-sky-200">
                Pokémon en Zona de Entrenamiento
              </h3>
            </div>
            <button
              type="button"
              data-modal-close
              onClick={onCancel}
              aria-label="Cerrar confirmación"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              ✕
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/40 bg-sky-950/25 p-2.5">
              <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={42} />
              <div className="min-w-0 text-xs text-slate-200">
                <p className="leading-snug">
                  <strong className="text-white">
                    {sp.name}
                    {mon.gender ? (mon.gender === 'M' ? ' ♂' : ' ♀') : ''}
                  </strong>{' '}
                  (Nv.{mon.level}) está en{' '}
                  <strong className="text-sky-200">{trainingModeLabel}</strong>.
                </p>
                <p className="mt-1 text-[11px] text-sky-100/85">
                  Si lo envías a <strong>{destinationLabel}</strong>,{' '}
                  <strong>saldrá de la Zona de Entrenamiento</strong> y dejará libre su plaza.
                </p>
                {extraWarning && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-200">
                    ⚠️ {extraWarning}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
            <button
              type="button"
              onClick={onCancel}
              className="hgss-btn hgss-btn-steel min-h-10 flex-1 px-3 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onConfirm(null)}
              className="min-h-10 flex-1 rounded-xl border border-sky-400/60 bg-sky-500/20 px-3 text-xs font-extrabold text-sky-100 transition hover:bg-sky-500/30"
            >
              Sacar de Entrenamiento y enviar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLocked = isBattleTeamLockedByLeague(state);
  const lockReason = getLeagueTeamLockReason(state);

  const selectedMon =
    allCandidates.find((c) => c.uid === selectedReplacementUid) ?? null;
  const selectedSp = selectedMon ? getSpeciesById(selectedMon.speciesId) : null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Confirmar retirada de ${sp.name} del Equipo de Combate`}
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
    >
      <div
        className="hgss-window flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-amber-500/60 bg-slate-900 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/85 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-base" aria-hidden="true">
              ⚔️
            </span>
            <h3 className="truncate text-sm font-extrabold text-amber-200">
              {isLocked ? 'Equipo bloqueado por la Liga' : 'Pokémon en el Equipo de Combate'}
            </h3>
          </div>
          <button
            type="button"
            data-modal-close
            onClick={onCancel}
            aria-label="Cerrar confirmación"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Cuerpo */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/25 p-2.5">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={42} />
            <div className="min-w-0 text-xs text-slate-200">
              <p className="leading-snug">
                <strong className="text-white">
                  {sp.name}
                  {mon.gender ? (mon.gender === 'M' ? ' ♂' : ' ♀') : ''}
                </strong>{' '}
                (Nv.{mon.level}) ocupa la{' '}
                <strong className="text-amber-200">Plaza #{teamSlotIndex + 1}</strong> de tu Equipo
                de Combate.
              </p>
              {isLocked ? (
                <p className="mt-1 text-[11px] text-rose-200">
                  {lockReason ??
                    'No puedes sacar Pokémon del equipo mientras tienes un reto de Liga activo.'}
                </p>
              ) : (
                <>
                  <p className="mt-1 text-[11px] text-amber-100/85">
                    Si lo envías a <strong>{destinationLabel}</strong>,{' '}
                    <strong>saldrá de tu Equipo de Combate</strong>.
                  </p>
                  {extraWarning && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-200">
                      ⚠️ {extraWarning}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {!isLocked && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                  ¿Con qué Pokémon quieres reemplazarlo?
                </h4>
                <span className="font-mono text-[10px] text-slate-400">
                  {filteredCandidates.length} en PC
                </span>
              </div>

              {allCandidates.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar sustituto en PC..."
                    className="min-h-9 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    className={`flex min-h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold transition ${
                      favoritesOnly
                        ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <FavoriteHeartIcon size={12} filled={favoritesOnly} />
                    <span>Fav</span>
                  </button>
                </div>
              )}

              {filteredCandidates.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-3 text-center text-xs text-slate-400">
                  {allCandidates.length === 0
                    ? 'No tienes otros Pokémon libres en el PC. Puedes sacarlo dejando la plaza vacía.'
                    : 'Ningún Pokémon del PC coincide con el filtro.'}
                </p>
              ) : (
                <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
                  {filteredCandidates.slice(0, 60).map((cand) => {
                    const cSp = getSpeciesById(cand.speciesId);
                    if (!cSp) return null;
                    const isSelected = selectedReplacementUid === cand.uid;
                    const ivTotal =
                      cand.ivs.hp +
                      cand.ivs.atk +
                      cand.ivs.def +
                      cand.ivs.spa +
                      cand.ivs.spd +
                      cand.ivs.spe;

                    return (
                      <button
                        key={cand.uid}
                        type="button"
                        onClick={() =>
                          setSelectedReplacementUid((prev) =>
                            prev === cand.uid ? null : cand.uid,
                          )
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2 text-left transition ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/70'
                            : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <PokemonSprite
                            slug={cSp.slug}
                            name={cSp.name}
                            isShiny={cand.isShiny}
                            size={34}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                              <span className="truncate">{cSp.name}</span>
                              {cand.gender && (
                                <span
                                  className={
                                    cand.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {cand.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {cand.isFavorite && <FavoriteHeartIcon size={11} filled />}
                              {isPerfectPokemon(cand) && <span>⭐</span>}
                              {cand.isShiny && <span>✨</span>}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                              <span className="font-mono font-bold text-emerald-300">
                                Nv.{cand.level}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                {cSp.types.map((t) => (
                                  <TypeIcon key={t} type={t} size={11} />
                                ))}
                              </span>
                              <span className="font-mono text-amber-200/90">
                                IV {ivTotal}/{MAX_IV_TOTAL}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                            isSelected
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {isSelected ? '✓ Elegido' : 'Elegir'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie de acciones */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
          {isLocked ? (
            <button
              type="button"
              onClick={onCancel}
              className="hgss-btn hgss-btn-steel min-h-10 w-full px-3 text-xs font-bold"
            >
              Entendido
            </button>
          ) : (
            <>
              {selectedMon && selectedSp && (
                <button
                  type="button"
                  onClick={() => onConfirm(selectedMon.uid)}
                  className="hgss-btn hgss-btn-safari min-h-10 w-full px-3 text-xs font-extrabold"
                >
                  Reemplazar por {selectedSp.name} y enviar a Cría
                </button>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="hgss-btn hgss-btn-steel min-h-10 flex-1 px-3 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => onConfirm(null)}
                  className="min-h-10 flex-1 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/25"
                >
                  Sacar sin reemplazar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
