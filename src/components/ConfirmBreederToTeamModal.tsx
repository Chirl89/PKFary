import { useEffect, useState } from 'react';
import { getHabitatDisplayName } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getBreederReplacementInfo,
  isPerfectPokemon,
  type BreederReplacementCandidate,
} from '../engine';
import type { Ivs, SaveState } from '../types';
import { PokemonSprite } from './PokemonSprite';

export interface ConfirmBreederToTeamModalProps {
  pokemonUid: string | null;
  state: SaveState;
  onConfirm: (replacementBreederUid: string | null) => void;
  onCancel: () => void;
}

const IV_KEYS: ReadonlyArray<{ key: keyof Ivs; label: string }> = [
  { key: 'hp', label: 'PS' },
  { key: 'atk', label: 'ATQ' },
  { key: 'def', label: 'DEF' },
  { key: 'spa', label: 'ATE' },
  { key: 'spd', label: 'DFE' },
  { key: 'spe', label: 'VEL' },
];

function getSourceLabel(c: BreederReplacementCandidate): string {
  if (c.source === 'queue') return 'Rancho';
  if (c.source === 'team_candidate') return 'Candidato';
  return 'PC';
}

export function ConfirmBreederToTeamModal({
  pokemonUid,
  state,
  onConfirm,
  onCancel,
}: ConfirmBreederToTeamModalProps) {
  const [selectedReplacementUid, setSelectedReplacementUid] = useState<string | null>(null);

  useEffect(() => {
    setSelectedReplacementUid(null);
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

  if (!pokemonUid) return null;

  const mon = state.pokemon.find((p) => p.uid === pokemonUid);
  const info = getBreederReplacementInfo(state, pokemonUid);
  if (!mon || !info) return null;

  const sp = getSpeciesById(mon.speciesId);
  if (!sp) return null;

  const habitatName = getHabitatDisplayName(info.habitatId);
  const selectedCandidate =
    info.candidates.find((c) => c.pokemon.uid === selectedReplacementUid) ?? null;
  const selectedCandidateSp = selectedCandidate
    ? getSpeciesById(selectedCandidate.pokemon.speciesId)
    : null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Confirmar retirada de ${sp.name} de la Zona de Cría`}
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
              ⚠️
            </span>
            <h3 className="truncate text-sm font-extrabold text-amber-200">
              Pokémon criando en pareja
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
                (Nv.{mon.level}) está criando en{' '}
                <strong className="text-amber-200">
                  {habitatName} · Zona #{info.zoneIndex}
                </strong>
                .
              </p>
              <p className="mt-1 text-[11px] text-amber-100/85">
                Si lo añades a tu Equipo de Combate <strong>se quitará de la pareja</strong>
                {info.hasAffinity
                  ? ' y se perderá la afinidad consolidada.'
                  : info.breedingProgress > 0
                    ? ' y se reiniciará el progreso de cría.'
                    : '.'}
              </p>
            </div>
          </div>

          {info.willEmptyZone && !selectedCandidate && (
            <div className="rounded-xl border border-indigo-400/40 bg-indigo-950/30 px-3 py-2 text-[11px] text-indigo-100">
              {info.incubatingEggsCount > 0
                ? `🥚 Sin sustituto, la zona quedará reservada hasta que ${info.incubatingEggsCount === 1 ? 'abra el huevo' : `abran los ${info.incubatingEggsCount} huevos`} en incubación.`
                : 'Sin sustituto, la Zona de Cría quedará libre y sus objetos equipados volverán a la Mochila.'}
            </div>
          )}

          {/* Lista de posibles sustitutos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                ¿Con qué Pokémon quieres reemplazarlo?
              </h4>
              <span className="font-mono text-[10px] text-slate-400">
                {info.candidates.length} compatibles
              </span>
            </div>

            {info.candidates.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-3 text-center text-xs text-slate-400">
                No tienes otros ejemplares compatibles libres en el Rancho ni en el PC. Puedes
                quitarlo dejando el hueco vacío.
              </p>
            ) : (
              <div className="space-y-1.5">
                {info.candidates.map((cand) => {
                  const cMon = cand.pokemon;
                  const cSp = getSpeciesById(cMon.speciesId);
                  if (!cSp) return null;
                  const isSelected = selectedReplacementUid === cMon.uid;

                  return (
                    <button
                      key={cMon.uid}
                      type="button"
                      onClick={() =>
                        setSelectedReplacementUid((prev) =>
                          prev === cMon.uid ? null : cMon.uid,
                        )
                      }
                      className={`flex w-full flex-col gap-1.5 rounded-xl border p-2 text-left transition ${
                        isSelected
                          ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/70'
                          : 'border-slate-800 bg-slate-950/80 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <PokemonSprite
                            slug={cSp.slug}
                            name={cSp.name}
                            isShiny={cMon.isShiny}
                            size={36}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                              <span className="truncate">{cSp.name}</span>
                              {cand.isDitto && (
                                <span className="rounded bg-fuchsia-500/20 px-1 text-[9px] text-fuchsia-200">
                                  🟣 Ditto
                                </span>
                              )}
                              {cMon.gender && (
                                <span
                                  className={
                                    cMon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {cMon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {isPerfectPokemon(cMon) && <span>⭐</span>}
                              {cMon.isShiny && <span>✨</span>}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Nv.{cMon.level} ·{' '}
                              <span
                                className={
                                  cand.source === 'queue'
                                    ? 'font-semibold text-indigo-300'
                                    : cand.source === 'team_candidate'
                                      ? 'font-semibold text-sky-300'
                                      : 'text-slate-400'
                                }
                              >
                                {getSourceLabel(cand)}
                              </span>{' '}
                              · {cMon.nature} · {cMon.ability}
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
                      </div>

                      <div className="grid grid-cols-6 gap-1">
                        {IV_KEYS.map(({ key, label }) => {
                          const val = cMon.ivs[key];
                          return (
                            <div
                              key={key}
                              className={`rounded border px-1 py-0.5 text-center font-mono text-[9px] ${
                                val === 31
                                  ? 'border-amber-400/60 bg-amber-500/15 font-bold text-amber-200'
                                  : val >= 25
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                                    : 'border-slate-800 bg-slate-900/70 text-slate-400'
                              }`}
                            >
                              {label} {val}
                            </div>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Pie de acciones */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
          {selectedCandidate && selectedCandidateSp && (
            <button
              type="button"
              onClick={() => onConfirm(selectedCandidate.pokemon.uid)}
              className="hgss-btn hgss-btn-safari min-h-10 w-full px-3 text-xs font-extrabold"
            >
              Reemplazar por {selectedCandidateSp.name} y añadir al Equipo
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
              Quitar sin reemplazar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
