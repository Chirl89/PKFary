import { useEffect } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { HABITAT_MAP } from '../data/habitats';
import {
  formatNatureWithEffect,
  NATURE_MODIFIERS,
  type NatureStatCode,
} from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculatePokemonBattleStats,
  getBattleTeamPokemon,
  getPokemonEvs,
  isPerfectPokemon,
  MAX_BATTLE_TEAM_SIZE,
  MAX_IV_TOTAL,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { Ivs, PokemonInstance, SaveState } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { BattleSwordsIcon, FavoriteHeartIcon } from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';

export interface PokemonDetailModalProps {
  pokemonUid: string | null;
  state: SaveState;
  store: GameStore;
  onClose: () => void;
  /** Muestra botones ↑/↓ para reordenar cuando el Pokémon está en el Equipo de Combate. */
  showTeamReorder?: boolean;
  /** Callback opcional tras añadir el Pokémon al Equipo de Combate. */
  onAddedToTeam?: (newTeamSize: number) => void;
  /** Botón contextual opcional en el pie (ej. abrir menú `⋯` de PC/Cría o ir a su familia en PC). */
  onOpenContextActions?: () => void;
  contextActionsLabel?: string;
}

const STAT_ROWS: ReadonlyArray<{
  key: keyof Ivs;
  label: string;
  natureCode: NatureStatCode | null;
  barColor: string;
}> = [
  { key: 'hp', label: 'PS', natureCode: null, barColor: 'bg-emerald-400' },
  { key: 'atk', label: 'Atq', natureCode: 'Atq', barColor: 'bg-rose-400' },
  { key: 'def', label: 'Def', natureCode: 'Def', barColor: 'bg-amber-400' },
  { key: 'spa', label: 'AtE', natureCode: 'AtE', barColor: 'bg-sky-400' },
  { key: 'spd', label: 'DfE', natureCode: 'DfE', barColor: 'bg-teal-400' },
  { key: 'spe', label: 'Vel', natureCode: 'Vel', barColor: 'bg-fuchsia-400' },
];

function getPokemonLocationLabel(mon: PokemonInstance): string {
  if (mon.location === 'habitat') {
    const habType = mon.habitatId ? HABITAT_MAP[mon.habitatId]?.type : null;
    return habType ? `En Hábitat (${habType})` : 'En Hábitat';
  }
  if (mon.location === 'breeding') return 'En Cría (Pareja)';
  if (mon.location === 'evaluation') return 'En Cría (Rancho)';
  return 'En PC';
}

export function PokemonDetailModal({
  pokemonUid,
  state,
  store,
  onClose,
  showTeamReorder = false,
  onAddedToTeam,
  onOpenContextActions,
  contextActionsLabel = 'Acciones…',
}: PokemonDetailModalProps) {
  useEffect(() => {
    if (!pokemonUid) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pokemonUid, onClose]);

  if (!pokemonUid) return null;

  const mon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!mon) return null;

  const sp = getSpeciesById(mon.speciesId);
  const stats = calculatePokemonBattleStats(mon);
  if (!sp || !stats) return null;

  const teamMembers = getBattleTeamPokemon(state);
  const teamIndex = teamMembers.findIndex((m) => m.uid === mon.uid);
  const isInTeam = teamIndex >= 0;
  const isInHabitat = mon.location === 'habitat';

  const evs = getPokemonEvs(mon);
  const evTotal = evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
  const ivTotal =
    mon.ivs.hp + mon.ivs.atk + mon.ivs.def + mon.ivs.spa + mon.ivs.spd + mon.ivs.spe;
  const natureMod = NATURE_MODIFIERS[mon.nature];
  const abilityDesc = getAbilityDescription(mon.ability);
  const moves = mon.moves ?? [];
  const maxStatInBar = Math.max(
    120,
    stats.hp,
    stats.atk,
    stats.def,
    stats.spa,
    stats.spd,
    stats.spe,
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Detalle de combate de ${sp.name}`}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/85 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={52} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs text-slate-400">
                  {formatSpeciesNumber(sp.id)}
                </span>
                <h3 className="truncate text-base font-extrabold text-white">{sp.name}</h3>
                {mon.gender && (
                  <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                    {mon.gender === 'M' ? '♂' : '♀'}
                  </span>
                )}
                {isPerfectPokemon(mon) && <span title="Perfecto (6×31 IVs)">⭐</span>}
                {mon.isShiny && (
                  <span className="text-amber-300" title="Shiny">
                    ✨
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                  Nv.{mon.level}
                </span>
                {sp.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
                <span className="text-[11px] text-slate-400">
                  · {getPokemonLocationLabel(mon)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isInHabitat && (
              <button
                type="button"
                onClick={() => store.togglePokemonFavorite(mon.uid)}
                aria-label={mon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}
                title={mon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 transition hover:border-rose-400/60"
              >
                <FavoriteHeartIcon size={16} filled={Boolean(mon.isFavorite)} />
              </button>
            )}
            <button
              type="button"
              data-modal-close
              onClick={onClose}
              aria-label="Cerrar detalle de Pokémon"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Cuerpo scrollable */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {/* Naturaleza y Habilidad */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                Naturaleza
              </div>
              <div className="mt-0.5 text-xs font-bold text-white">
                {formatNatureWithEffect(mon.nature)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                Habilidad
              </div>
              <div className="mt-0.5 text-xs font-bold text-white">{mon.ability}</div>
              {abilityDesc && (
                <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{abilityDesc}</p>
              )}
            </div>
          </div>

          {/* Tabla de Estadísticas Calculadas (Base · IV · EV · Valor) */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <h4 className="text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                Estadísticas de combate
              </h4>
            </div>

            <div className="grid grid-cols-[44px_34px_34px_38px_1fr_44px] items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase">
              <span>Stat</span>
              <span className="text-right">Base</span>
              <span className="text-right">IV</span>
              <span className="text-right">EV</span>
              <span className="pl-1">Escala</span>
              <span className="text-right">Valor</span>
            </div>

            <div className="space-y-1.5">
              {STAT_ROWS.map((row) => {
                const baseVal = sp.stats[row.key];
                const ivVal = mon.ivs[row.key];
                const evVal = evs[row.key];
                const totalVal = stats[row.key];
                const isUp = row.natureCode !== null && natureMod?.up === row.natureCode;
                const isDown = row.natureCode !== null && natureMod?.down === row.natureCode;
                const pct = Math.min(100, Math.round((totalVal / maxStatInBar) * 100));

                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-[44px_34px_34px_38px_1fr_44px] items-center gap-1.5 text-xs"
                  >
                    <span
                      className={`font-bold ${
                        isUp ? 'text-rose-300' : isDown ? 'text-sky-300' : 'text-slate-200'
                      }`}
                    >
                      {row.label}
                      {isUp ? '▲' : isDown ? '▼' : ''}
                    </span>
                    <span className="text-right font-mono text-[11px] text-slate-400">
                      {baseVal}
                    </span>
                    <span
                      className={`text-right font-mono text-[11px] ${
                        ivVal === 31
                          ? 'font-bold text-amber-300'
                          : ivVal >= 25
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                      }`}
                    >
                      {ivVal}
                    </span>
                    <span
                      className={`text-right font-mono text-[11px] ${
                        evVal > 0 ? 'font-bold text-sky-300' : 'text-slate-500'
                      }`}
                    >
                      {evVal}
                    </span>
                    <div className="h-2 overflow-hidden rounded-xs border border-[#0c121d] bg-slate-900">
                      <div className={`h-full ${row.barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span
                      className={`text-right font-mono text-xs font-extrabold ${
                        isUp ? 'text-rose-200' : isDown ? 'text-sky-200' : 'text-white'
                      }`}
                    >
                      {totalVal}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 font-mono text-[11px] text-slate-400">
              <span>
                IVs: <strong className="text-amber-300">{ivTotal}/{MAX_IV_TOTAL}</strong>
              </span>
              <span>
                EVs: <strong className="text-sky-300">{evTotal}/510</strong>
              </span>
            </div>
          </div>

          {/* Movimientos (4 ranuras preparadas para Paso 80) */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                <BattleSwordsIcon size={14} />
                <span>Movimientos (4)</span>
              </h4>
              <span className="text-[10px] text-slate-500">
                {moves.length > 0 ? `${moves.length}/4` : 'Entrenamiento · Paso 80'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {Array.from({ length: 4 }, (_, idx) => {
                const moveName = moves[idx];
                return (
                  <div
                    key={`move-${idx}`}
                    className={`rounded-lg border px-2.5 py-2 text-xs ${
                      moveName
                        ? 'border-slate-700 bg-slate-900 font-bold text-white'
                        : 'border-dashed border-slate-800 bg-slate-950/60 text-slate-500'
                    }`}
                  >
                    {moveName ?? `Ranura ${idx + 1} · Vacía`}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pie de acciones contextuales */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
          <div className="flex items-center gap-1.5">
            {showTeamReorder && isInTeam ? (
              <>
                <button
                  type="button"
                  disabled={teamIndex <= 0}
                  onClick={() => store.moveBattleTeamMember(mon.uid, -1)}
                  className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold disabled:opacity-35"
                >
                  ↑ Subir
                </button>
                <button
                  type="button"
                  disabled={teamIndex >= teamMembers.length - 1}
                  onClick={() => store.moveBattleTeamMember(mon.uid, 1)}
                  className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold disabled:opacity-35"
                >
                  ↓ Bajar
                </button>
              </>
            ) : onOpenContextActions ? (
              <button
                type="button"
                onClick={onOpenContextActions}
                className="hgss-btn hgss-btn-steel min-h-9 px-3.5 text-xs font-bold"
              >
                {contextActionsLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold"
              >
                ← Volver
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isInHabitat ? (
              <button
                type="button"
                onClick={() => {
                  store.moveToPc(mon.uid);
                  onClose();
                }}
                className="hgss-btn hgss-btn-steel min-h-9 px-3.5 text-xs font-bold"
              >
                Mover a PC
              </button>
            ) : isInTeam ? (
              <button
                type="button"
                onClick={() => {
                  store.removePokemonFromBattleTeam(mon.uid);
                  if (showTeamReorder) onClose();
                }}
                className="hgss-btn hgss-btn-steel min-h-9 px-3.5 text-xs font-bold text-rose-200 hover:text-rose-100"
              >
                Quitar del equipo
              </button>
            ) : (
              <button
                type="button"
                disabled={teamMembers.length >= MAX_BATTLE_TEAM_SIZE}
                onClick={() => {
                  const ok = store.addPokemonToBattleTeam(mon.uid);
                  if (ok && onAddedToTeam) {
                    onAddedToTeam(teamMembers.length + 1);
                  }
                }}
                className="hgss-btn hgss-btn-safari min-h-9 px-3.5 text-xs font-extrabold disabled:opacity-45"
              >
                + Añadir al Equipo ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
