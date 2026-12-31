import { useEffect, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { getMoveById } from '../data/battleCatalog';
import { HABITAT_MAP } from '../data/habitats';
import {
  NATURE_MODIFIERS,
  type NatureStatCode,
} from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculatePokemonBattleStats,
  EV_RESET_ALL_COST,
  EV_RESET_STAT_COST,
  findTutorialStarterPokemon,
  getActiveTutorialStep,
  getBattleTeamPokemon,
  getBreederReplacementInfo,
  getEffectiveBattleNature,
  getEffectivePokemonMoves,
  getOwnedConsumableCount,
  getPokemonBattleCurrentHp,
  getPokemonBattleMaxHp,
  getPokemonBattleRecoverySecondsRemaining,
  getPokemonEvs,
  getSelectableMoveIdsForPokemon,
  isPerfectPokemon,
  isPokemonBattleInjured,
  isPokemonBattleKo,
  MAX_BATTLE_TEAM_SIZE,
  MAX_IV_TOTAL,
  MAX_POKEMON_MOVES,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import { BATTLE_FLAT_LEVEL, type Evs, type Ivs, type MoveArchetype2D, type PokemonInstance, type SaveState } from '../types';
import { formatDuration, formatSpeciesNumber } from '../utils/formatters';
import { ConfirmBreederToTeamModal } from './ConfirmBreederToTeamModal';
import { NatureInfoBadge } from './NatureInfoBadge';
import { NatureMintModal } from './NatureMintModal';
import { BattleSwordsIcon, FavoriteHeartIcon } from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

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

const EV_SHORT_LABEL: Record<keyof Evs, string> = {
  hp: 'PS',
  atk: 'Atq',
  def: 'Def',
  spa: 'AtE',
  spd: 'DfE',
  spe: 'Vel',
};

const ARCHETYPE_LABEL: Record<MoveArchetype2D, string> = {
  melee_dash: 'Embestida',
  projectile: 'Proyectil',
  beam: 'Rayo',
  aoe_pulse: 'Área',
  buff_self: 'Mejora',
  debuff_target: 'Debilita',
  heal: 'Curación',
};

function getPokemonLocationLabel(mon: PokemonInstance): string {
  if (mon.location === 'habitat') {
    const habType = mon.habitatId ? HABITAT_MAP[mon.habitatId]?.type : null;
    return habType ? `En Hábitat (${habType})` : 'En Hábitat';
  }
  if (mon.location === 'training') {
    if (mon.trainingMode === 'ev') {
      const statLabel = mon.trainingEvStat ? EV_SHORT_LABEL[mon.trainingEvStat] : 'EVs';
      return `Entrenando EVs (${statLabel})`;
    }
    return 'Entrenando Nivel';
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
  // Toggle común en toda la app: siempre abre por defecto en nivel actual real.
  const [statsMode, setStatsMode] = useState<'actual' | 'battle50'>('actual');
  const [editingMoves, setEditingMoves] = useState(false);
  const [draftMoves, setDraftMoves] = useState<number[]>([]);
  const [confirmEvReset, setConfirmEvReset] = useState<'all' | keyof Evs | null>(null);
  const [confirmBreederToTeam, setConfirmBreederToTeam] = useState(false);
  const [mintModalOpen, setMintModalOpen] = useState(false);

  useEffect(() => {
    setStatsMode('actual');
    setEditingMoves(false);
    setConfirmEvReset(null);
    setConfirmBreederToTeam(false);
    setMintModalOpen(false);
  }, [pokemonUid]);

  useEffect(() => {
    if (!pokemonUid) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (confirmBreederToTeam) {
          setConfirmBreederToTeam(false);
        } else if (editingMoves) {
          setEditingMoves(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmBreederToTeam, editingMoves, pokemonUid, onClose]);

  if (!pokemonUid) return null;

  const mon = state.pokemon.find((p) => p.uid === pokemonUid);
  if (!mon) return null;

  const sp = getSpeciesById(mon.speciesId);
  const stats = calculatePokemonBattleStats(
    mon,
    statsMode === 'battle50' ? BATTLE_FLAT_LEVEL : undefined,
  );
  if (!sp || !stats) return null;

  const teamMembers = getBattleTeamPokemon(state);
  const teamIndex = teamMembers.findIndex((m) => m.uid === mon.uid);
  const isInTeam = teamIndex >= 0;
  const isInHabitat = mon.location === 'habitat';

  const evs = getPokemonEvs(mon);
  const evTotal = evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
  const ivTotal =
    mon.ivs.hp + mon.ivs.atk + mon.ivs.def + mon.ivs.spa + mon.ivs.spd + mon.ivs.spe;
  const effectiveNature = getEffectiveBattleNature(mon);
  const natureMod = NATURE_MODIFIERS[effectiveNature];
  const mintStock = getOwnedConsumableCount(state, 'menta_naturaleza');
  const abilityDesc = getAbilityDescription(mon.ability);
  const effectiveMoveIds = getEffectivePokemonMoves(mon);
  const selectableMoves = editingMoves ? getSelectableMoveIdsForPokemon(mon) : null;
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
          {isPokemonBattleInjured(mon) && (() => {
            const maxHp = getPokemonBattleMaxHp(mon);
            const curHp = getPokemonBattleCurrentHp(mon);
            const isKo = isPokemonBattleKo(mon);
            const remSec = getPokemonBattleRecoverySecondsRemaining(mon);
            const pct = Math.round((curHp / Math.max(1, maxHp)) * 100);
            const barColor = isKo
              ? 'bg-rose-500'
              : pct > 50
                ? 'bg-emerald-400'
                : pct > 20
                  ? 'bg-amber-400'
                  : 'bg-rose-500';
            return (
              <div
                className={`rounded-xl border p-2.5 ${
                  isKo
                    ? 'border-rose-500/50 bg-rose-950/30'
                    : 'border-amber-500/40 bg-amber-950/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-extrabold ${isKo ? 'text-rose-200' : 'text-amber-200'}`}>
                    {isKo ? 'Debilitado (KO)' : 'PS de combate (Nv. 50)'}
                  </span>
                  <span className="font-mono font-bold text-slate-200">
                    {isKo
                      ? `Recupera en ${formatDuration(remSec)}`
                      : `${curHp}/${maxHp} · 100 % en ${formatDuration(remSec)}`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                  <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })()}

          {/* Naturaleza y Habilidad */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                  Naturaleza
                </div>
                {!isInHabitat && mintStock > 0 && (
                  <button
                    type="button"
                    onClick={() => setMintModalOpen(true)}
                    className="rounded-md border border-emerald-500/45 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    🌿 Menta (×{mintStock})
                  </button>
                )}
              </div>
              <div className="mt-0.5 text-xs font-bold text-white">
                <NatureInfoBadge
                  nature={mon.nature}
                  mintNature={mon.mintNature}
                  showShortInline
                  className="text-white"
                />
              </div>
              {mon.mintNature && mon.mintNature !== mon.nature && (
                <div className="mt-0.5 text-[10px] text-amber-300/85">
                  Original (cría): {mon.nature}
                </div>
              )}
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
              <div
                className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[10px] font-bold"
                role="group"
                aria-label="Nivel de cálculo de estadísticas"
              >
                <button
                  type="button"
                  onClick={() => setStatsMode('actual')}
                  className={`rounded-md px-2 py-1 transition ${
                    statsMode === 'actual'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Nv. {mon.level}
                </button>
                <button
                  type="button"
                  onClick={() => setStatsMode('battle50')}
                  className={`rounded-md px-2 py-1 transition ${
                    statsMode === 'battle50'
                      ? 'bg-amber-500/25 text-amber-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Nv. {BATTLE_FLAT_LEVEL}
                </button>
              </div>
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
              <div className="flex items-center gap-2">
                <span>
                  EVs: <strong className="text-sky-300">{evTotal}/510</strong>
                </span>
                {evTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmEvReset((prev) => (prev === 'all' ? null : 'all'))}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-sans text-[10px] font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200"
                  >
                    Reset EVs
                  </button>
                )}
              </div>
            </div>

            {evTotal > 0 && confirmEvReset !== null && (
              <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 p-2.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-200">Resetear EVs</span>
                  <button
                    type="button"
                    disabled={state.money < EV_RESET_ALL_COST}
                    onClick={() => {
                      if (store.resetAllPokemonEvs(mon.uid)) {
                        setConfirmEvReset(null);
                      }
                    }}
                    className="rounded-md border border-rose-400/60 bg-rose-500/20 px-2 py-1 text-[10px] font-extrabold text-rose-200 hover:bg-rose-500/30 disabled:opacity-45"
                  >
                    Todos a 0 · {EV_RESET_ALL_COST.toLocaleString('es-ES')} ₽
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {STAT_ROWS.filter((r) => evs[r.key] > 0).map((r) => (
                    <button
                      key={`reset-${r.key}`}
                      type="button"
                      disabled={state.money < EV_RESET_STAT_COST}
                      onClick={() => {
                        if (store.resetPokemonEvStat(mon.uid, r.key)) {
                          setConfirmEvReset(null);
                        }
                      }}
                      className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-sky-200 hover:border-rose-400/60 hover:text-rose-200 disabled:opacity-45"
                    >
                      {r.label} ({evs[r.key]}) → 0 · {EV_RESET_STAT_COST.toLocaleString('es-ES')} ₽
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Movimientos (4 ranuras editables mediante popup desde cualquier ubicación) */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                <BattleSwordsIcon size={14} />
                <span>Movimientos ({effectiveMoveIds.length}/{MAX_POKEMON_MOVES})</span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  setDraftMoves(effectiveMoveIds);
                  setEditingMoves(true);
                }}
                className={`rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-emerald-300 hover:border-emerald-400/60 ${
                  getActiveTutorialStep(state) === 'retrieve_starter' &&
                  !state.tutorial?.starterMovesReviewed &&
                  findTutorialStarterPokemon(state)?.uid === mon.uid
                    ? 'tutorial-highlight border-amber-300 text-amber-200'
                    : ''
                }`}
              >
                Editar movimientos
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {Array.from({ length: MAX_POKEMON_MOVES }, (_, idx) => {
                const moveId = effectiveMoveIds[idx];
                const move = moveId !== undefined ? getMoveById(moveId) : undefined;
                if (!move) {
                  return (
                    <div
                      key={`move-empty-${idx}`}
                      className="rounded-lg border border-dashed border-slate-800 bg-slate-950/60 px-2.5 py-2 text-xs text-slate-500"
                    >
                      Ranura {idx + 1} · Vacía
                    </div>
                  );
                }
                const catLabel =
                  move.category === 'physical'
                    ? 'Fís'
                    : move.category === 'special'
                      ? 'Esp'
                      : 'Est';
                return (
                  <div
                    key={`move-${move.id}-${idx}`}
                    className="rounded-lg border border-slate-700/90 bg-slate-900 px-2.5 py-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <TypeIcon type={move.type} size={13} />
                      <span className="truncate text-xs font-bold text-white">{move.name}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400">
                      <span>{catLabel}</span>
                      <span>·</span>
                      <span>Pot {move.power ?? '—'}</span>
                      <span>·</span>
                      <span>{ARCHETYPE_LABEL[move.archetype2D]}</span>
                    </div>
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
                  if (getBreederReplacementInfo(state, mon.uid)) {
                    setConfirmBreederToTeam(true);
                    return;
                  }
                  const ok = store.addPokemonToBattleTeam(mon.uid);
                  if (ok && onAddedToTeam) {
                    onAddedToTeam(teamMembers.length + 1);
                  }
                }}
                className={`hgss-btn hgss-btn-safari min-h-9 px-3.5 text-xs font-extrabold disabled:opacity-45 ${
                  getActiveTutorialStep(state) === 'retrieve_starter' &&
                  findTutorialStarterPokemon(state)?.uid === mon.uid
                    ? 'tutorial-highlight'
                    : ''
                }`}
              >
                + Añadir al Equipo ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Popup modal dedicado para editar los 4 movimientos */}
      {editingMoves && selectableMoves && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label={`Editar movimientos de ${sp.name}`}
          onClick={(e) => {
            e.stopPropagation();
            setEditingMoves(false);
          }}
        >
          <div
            className="flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/85 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <BattleSwordsIcon size={16} />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-white">
                    Movimientos · {sp.name} (Nv.{mon.level})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Seleccionados:{' '}
                    <strong className="font-mono text-emerald-300">
                      {draftMoves.length}/{MAX_POKEMON_MOVES}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-modal-close
                aria-label="Cerrar editor de movimientos"
                onClick={() => setEditingMoves(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
              {[
                ...selectableMoves.retainedLegacyIds.map((moveId) => ({
                  moveId,
                  levelLabel: 'Prev.',
                })),
                ...selectableMoves.learnable.map((e) => ({
                  moveId: e.moveId,
                  levelLabel: `Nv.${e.level}`,
                })),
              ].map(({ moveId, levelLabel }) => {
                const move = getMoveById(moveId);
                if (!move) return null;
                const selected = draftMoves.includes(moveId);
                const disabled = !selected && draftMoves.length >= MAX_POKEMON_MOVES;
                const catLabel =
                  move.category === 'physical'
                    ? 'Físico'
                    : move.category === 'special'
                      ? 'Especial'
                      : 'Estado';

                return (
                  <button
                    key={`pick-move-${moveId}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setDraftMoves((prev) =>
                        prev.includes(moveId)
                          ? prev.filter((id) => id !== moveId)
                          : prev.length < MAX_POKEMON_MOVES
                            ? [...prev, moveId]
                            : prev,
                      );
                    }}
                    className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition disabled:opacity-40 ${
                      selected
                        ? 'border-emerald-400/70 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TypeIcon type={move.type} size={16} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{move.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {levelLabel} · {catLabel} · Pot {move.power ?? '—'} · Prec{' '}
                          {move.accuracy ?? '—'} · {ARCHETYPE_LABEL[move.archetype2D]}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                        selected
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {selected ? '✓' : '+'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
              <button
                type="button"
                onClick={() => setEditingMoves(false)}
                className="hgss-btn hgss-btn-steel min-h-9 px-3.5 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={draftMoves.length === 0}
                onClick={() => {
                  if (store.setPokemonMoves(mon.uid, draftMoves)) {
                    if (
                      getActiveTutorialStep(state) === 'retrieve_starter' &&
                      findTutorialStarterPokemon(state)?.uid === mon.uid
                    ) {
                      store.markTutorialStarterMovesReviewed();
                    }
                    setEditingMoves(false);
                  }
                }}
                className={`hgss-btn hgss-btn-safari min-h-9 px-4 text-xs font-extrabold disabled:opacity-45 ${
                  getActiveTutorialStep(state) === 'retrieve_starter' &&
                  !state.tutorial?.starterMovesReviewed &&
                  findTutorialStarterPokemon(state)?.uid === mon.uid
                    ? 'tutorial-highlight'
                    : ''
                }`}
              >
                Guardar ({draftMoves.length}/{MAX_POKEMON_MOVES})
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmBreederToTeamModal
        pokemonUid={confirmBreederToTeam ? mon.uid : null}
        state={state}
        onCancel={() => setConfirmBreederToTeam(false)}
        onConfirm={(replacementBreederUid) => {
          const ok = store.addPokemonToBattleTeam(mon.uid, { replacementBreederUid });
          setConfirmBreederToTeam(false);
          if (ok && onAddedToTeam) {
            onAddedToTeam(teamMembers.length + 1);
          }
        }}
      />
      <NatureMintModal
        open={mintModalOpen}
        state={state}
        store={store}
        preselectedPokemonUid={mon.uid}
        onClose={() => setMintModalOpen(false)}
      />
    </div>
  );
}
