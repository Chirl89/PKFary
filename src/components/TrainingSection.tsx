import { useEffect, useMemo, useState } from 'react';
import { getLineGrowthTier, getSpeciesById, isBabySpecies } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  EV_MAX_PER_STAT,
  EV_MAX_TOTAL,
  findTutorialStarterPokemon,
  getActiveTutorialStep,
  getAvailableItemCount,
  getBabyGrowthRequiredSeconds,
  getBattleTeamUids,
  getOwnedItemCount,
  getPokemonEvs,
  getPokemonEvTotal,
  getSecondsForNextLevel,
  getTrainingEvPokemon,
  getTrainingLevelPokemon,
  isPerfectPokemon,
  isPokemonTrainingComplete,
  MAX_LEVEL,
  MAX_TRAINING_EV_SLOTS,
  MAX_TRAINING_LEVEL_SLOTS,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { Evs, SaveState } from '../types';
import { ItemIcon } from './ItemIcon';
import {
  FavoriteHeartIcon,
  TrainingDumbbellIcon,
} from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface TrainingSectionProps {
  state: SaveState;
  store: GameStore;
  onInspectPokemon: (uid: string) => void;
}

const EV_STAT_OPTIONS: ReadonlyArray<{
  key: keyof Evs;
  short: string;
  barColor: string;
}> = [
  { key: 'hp', short: 'PS', barColor: 'bg-emerald-400' },
  { key: 'atk', short: 'Atq', barColor: 'bg-rose-400' },
  { key: 'def', short: 'Def', barColor: 'bg-amber-400' },
  { key: 'spa', short: 'AtE', barColor: 'bg-sky-400' },
  { key: 'spd', short: 'DfE', barColor: 'bg-teal-400' },
  { key: 'spe', short: 'Vel', barColor: 'bg-fuchsia-400' },
];

type PickerTarget = { mode: 'level' } | { mode: 'ev' } | null;

export function TrainingSection({
  state,
  store,
  onInspectPokemon,
}: TrainingSectionProps) {
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [pendingEvPokemonUid, setPendingEvPokemonUid] = useState<string | null>(null);
  const [finishingEvUid, setFinishingEvUid] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');
  const [originFilter, setOriginFilter] = useState<
    'all' | 'pc' | 'team' | 'team_reserve' | 'breeding'
  >('all');

  const levelTrainers = useMemo(() => getTrainingLevelPokemon(state), [state]);
  const evTrainers = useMemo(() => getTrainingEvPokemon(state), [state]);
  const teamUidSet = useMemo(() => new Set(getBattleTeamUids(state)), [state]);
  const teamCandidateUidSet = useMemo(() => {
    const set = new Set<string>();
    for (const hab of Object.values(state.habitats)) {
      for (const z of hab.breedingZones ?? []) {
        if (z.teamCandidateUid) set.add(z.teamCandidateUid);
      }
    }
    return set;
  }, [state.habitats]);
  const tutorialStep = getActiveTutorialStep(state);
  const tutorialStarterUid =
    tutorialStep === 'retrieve_starter'
      ? (findTutorialStarterPokemon(state)?.uid ?? null)
      : null;

  useEffect(() => {
    if (!pickerTarget && !pendingEvPokemonUid && !finishingEvUid) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (finishingEvUid) {
          setFinishingEvUid(null);
        } else if (pendingEvPokemonUid) {
          setPendingEvPokemonUid(null);
        } else {
          setPickerTarget(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finishingEvUid, pendingEvPokemonUid, pickerTarget]);

  const finishingEvPokemon = useMemo(
    () =>
      finishingEvUid
        ? (state.pokemon.find((p) => p.uid === finishingEvUid) ?? null)
        : null,
    [finishingEvUid, state.pokemon],
  );

  const pendingEvPokemon = useMemo(
    () =>
      pendingEvPokemonUid
        ? (state.pokemon.find((p) => p.uid === pendingEvPokemonUid) ?? null)
        : null,
    [pendingEvPokemonUid, state.pokemon],
  );

  const pickerCandidates = useMemo(() => {
    if (!pickerTarget) return [];
    const q = search.trim().toLowerCase();
    return state.pokemon
      .filter((mon) => {
        if (mon.location === 'habitat') return false;
        if (pickerTarget.mode === 'level' && mon.location === 'training' && (mon.trainingMode ?? 'level') === 'level') {
          return false;
        }
        if (pickerTarget.mode === 'ev' && mon.location === 'training' && mon.trainingMode === 'ev') {
          return false;
        }
        if (filterMode === 'favorites' && !mon.isFavorite) return false;
        if (originFilter === 'pc' && (mon.location !== 'pc' || teamUidSet.has(mon.uid))) return false;
        if (originFilter === 'team' && !teamUidSet.has(mon.uid)) return false;
        if (originFilter === 'team_reserve' && !teamCandidateUidSet.has(mon.uid)) return false;
        if (
          originFilter === 'breeding' &&
          !((mon.location === 'breeding' || mon.location === 'evaluation') && !teamCandidateUidSet.has(mon.uid))
        ) {
          return false;
        }
        if (!q) return true;
        const sp = getSpeciesById(mon.speciesId);
        if (!sp) return false;
        return sp.name.toLowerCase().includes(q) || String(sp.id).includes(q);
      })
      .sort((a, b) => {
        const aTeam = Number(teamUidSet.has(a.uid));
        const bTeam = Number(teamUidSet.has(b.uid));
        if (bTeam !== aTeam) return bTeam - aTeam;
        const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
        if (favDiff !== 0) return favDiff;
        if (b.level !== a.level) return b.level - a.level;
        return calculateGeneticScore(b) - calculateGeneticScore(a);
      });
  }, [filterMode, originFilter, pickerTarget, search, state.pokemon, teamCandidateUidSet, teamUidSet]);

  const emptyLevelSlots = Math.max(0, MAX_TRAINING_LEVEL_SLOTS - levelTrainers.length);
  const emptyEvSlots = Math.max(0, MAX_TRAINING_EV_SLOTS - evTrainers.length);
  const ownedLuckyEggs = getOwnedItemCount(state, 'huevo_suerte');
  const availableLuckyEggs = getAvailableItemCount(state, 'huevo_suerte');

  return (
    <div className="space-y-5">
      {/* Bloque 1: Nivel puro (6 plazas, 1× XP, sin EVs) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-white">
              <TrainingDumbbellIcon size={16} />
              <span>Entrenamiento de Nivel</span>
              <span className="font-mono text-xs text-emerald-300">
                ({levelTrainers.length}/{MAX_TRAINING_LEVEL_SLOTS})
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Ritmo <strong className="text-emerald-300">0,5× XP</strong> · Sin alterar EVs · Evoluciones por nivel activas
            </p>
          </div>
          <button
            type="button"
            disabled={levelTrainers.length >= MAX_TRAINING_LEVEL_SLOTS}
            onClick={() => setPickerTarget({ mode: 'level' })}
            className="hgss-btn hgss-btn-safari min-h-9 px-3 text-xs font-extrabold disabled:opacity-45"
          >
            + Nivel ({levelTrainers.length}/{MAX_TRAINING_LEVEL_SLOTS})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3">
          {levelTrainers.map((mon) => {
            const sp = getSpeciesById(mon.speciesId);
            if (!sp) return null;
            const inTeam = teamUidSet.has(mon.uid);
            const isBaby = isBabySpecies(mon.speciesId);
            const neededExp = isBaby
              ? Math.max(1, Math.round(getBabyGrowthRequiredSeconds(mon.speciesId)))
              : Math.max(
                  1,
                  Math.round(getSecondsForNextLevel(mon.level, getLineGrowthTier(mon.speciesId))),
                );
            const currentExp = isBaby
              ? Math.min(neededExp, Math.floor(mon.babyGrowthProgress ?? 0))
              : mon.level >= MAX_LEVEL
                ? neededExp
                : Math.min(neededExp, Math.floor((mon.xpProgress ?? 0) * neededExp));
            const progressPct = Math.min(100, Math.round((currentExp / neededExp) * 100));

            const isComplete = isPokemonTrainingComplete(mon);
            const hasLuckyEgg = mon.equippedTrainingItemId === 'huevo_suerte';

            return (
              <article
                key={mon.uid}
                className={`hgss-plate flex flex-col justify-between gap-2 p-2.5 ${
                  isComplete ? 'border-amber-400/75 ring-1 ring-amber-400/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onInspectPokemon(mon.uid)}
                  className="flex min-w-0 items-center gap-2 text-left"
                >
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={mon.isShiny}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-xs font-bold text-white">
                      <span className="truncate">{sp.name}</span>
                      {mon.gender && (
                        <span
                          className={`shrink-0 ${
                            mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                          }`}
                        >
                          {mon.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                      {mon.isShiny && <span className="text-[11px] text-amber-300">✨</span>}
                      {isPerfectPokemon(mon) && <span className="text-[11px]">⭐</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="font-mono font-bold text-emerald-300">Nv.{mon.level}</span>
                      {sp.types.map((t) => (
                        <TypeIcon key={t} type={t} size={11} />
                      ))}
                      {inTeam && (
                        <span className="rounded bg-amber-500/20 px-1 py-0.2 font-bold text-amber-200">
                          Equipo
                        </span>
                      )}
                      {hasLuckyEgg && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 px-1 py-0.2 font-bold text-amber-200"
                          title="Huevo Suerte equipado (×2 XP)"
                        >
                          <ItemIcon itemId="huevo_suerte" size={11} />
                          ×2
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={isComplete ? 'font-bold text-amber-300' : 'text-slate-400'}>
                      {isComplete
                        ? '⚠️ Nivel máx.'
                        : isBaby
                          ? 'Creciendo'
                          : 'EXP'}
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      {mon.level >= MAX_LEVEL && !isBaby
                        ? 'MAX'
                        : `${currentExp.toLocaleString('es-ES')} / ${neededExp.toLocaleString('es-ES')}`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectPokemon(mon.uid)}
                    className="text-[11px] font-bold text-sky-300 hover:text-sky-200"
                  >
                    Ficha / Movs
                  </button>
                  <div className="flex items-center gap-1">
                    {!isBaby && (hasLuckyEgg || ownedLuckyEggs > 0) && (
                      <button
                        type="button"
                        disabled={!hasLuckyEgg && availableLuckyEggs <= 0}
                        onClick={() => store.setTrainingLuckyEgg(mon.uid, !hasLuckyEgg)}
                        title={
                          hasLuckyEgg
                            ? 'Retirar Huevo Suerte a la Mochila'
                            : availableLuckyEggs > 0
                              ? `Equipar Huevo Suerte (×2 XP · ${availableLuckyEggs} libre${availableLuckyEggs === 1 ? '' : 's'})`
                              : 'Todos tus Huevo Suerte están en uso'
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition disabled:opacity-40 ${
                          hasLuckyEgg
                            ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/60 hover:text-amber-200'
                        }`}
                      >
                        <ItemIcon itemId="huevo_suerte" size={13} />
                        <span>{hasLuckyEgg ? 'Quitar' : '×2 XP'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => store.removePokemonFromTraining(mon.uid)}
                      className={`rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200 ${
                        tutorialStarterUid === mon.uid
                          ? 'tutorial-highlight border-amber-300 text-amber-200'
                          : ''
                      }`}
                    >
                      Retirar
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          {Array.from({ length: emptyLevelSlots }, (_, i) => (
            <button
              key={`empty-lv-${i}`}
              type="button"
              onClick={() => setPickerTarget({ mode: 'level' })}
              className={`flex min-h-[118px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-700/90 bg-slate-900/40 p-3 text-center transition hover:border-emerald-400/60 hover:bg-slate-900/70 ${
                tutorialStep === 'train_starter' && i === 0 ? 'tutorial-highlight border-amber-400' : ''
              }`}
            >
              <span className="font-mono text-[10px] font-bold text-slate-500">
                Nivel #{levelTrainers.length + i + 1}
              </span>
              <span className="text-xs font-bold text-emerald-300">+ Entrenar Nivel</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bloque 2: Entrenamiento de EVs (2 plazas, ~10,5 EVs/h, 0× XP) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-white">
              <span aria-hidden="true">⚡</span>
              <span>Entrenamiento de EVs</span>
              <span className="font-mono text-xs text-sky-300">
                ({evTrainers.length}/{MAX_TRAINING_EV_SLOTS})
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              <strong className="text-sky-300">~10,5 EVs/h</strong> (~24 h para 252 EVs) · Solo sube el EV elegido (0× XP)
            </p>
          </div>
          <button
            type="button"
            disabled={
              evTrainers.length >= MAX_TRAINING_EV_SLOTS ||
              tutorialStep === 'train_starter' ||
              tutorialStep === 'retrieve_starter'
            }
            onClick={() => setPickerTarget({ mode: 'ev' })}
            className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-extrabold text-sky-200 disabled:opacity-45"
          >
            + EVs ({evTrainers.length}/{MAX_TRAINING_EV_SLOTS})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
          {evTrainers.map((mon) => {
            const sp = getSpeciesById(mon.speciesId);
            if (!sp) return null;
            const evs = getPokemonEvs(mon);
            const evTotal = getPokemonEvTotal(mon);
            const activeStat = mon.trainingEvStat ?? 'atk';
            const activeVal = evs[activeStat];
            const activeMeta =
              EV_STAT_OPTIONS.find((s) => s.key === activeStat) ?? EV_STAT_OPTIONS[1];
            const isStatFull = activeVal >= EV_MAX_PER_STAT || evTotal >= EV_MAX_TOTAL;
            const statPct = Math.min(100, Math.round((activeVal / EV_MAX_PER_STAT) * 100));

            return (
              <article
                key={mon.uid}
                className={`hgss-plate flex flex-col justify-between gap-2 p-2.5 sm:p-3 ${
                  isStatFull ? 'border-amber-400/75 ring-1 ring-amber-400/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onInspectPokemon(mon.uid)}
                  className="flex min-w-0 items-center gap-1.5 text-left sm:gap-2"
                >
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={mon.isShiny}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
                      <span className="truncate">{sp.name}</span>
                      {mon.gender && (
                        <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                          {mon.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                      {mon.isShiny && <span className="text-[11px] text-amber-300">✨</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="font-mono font-bold text-emerald-300">Nv.{mon.level}</span>
                      <span className="font-mono text-sky-300">
                        {evTotal}/{EV_MAX_TOTAL}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Qué EV se está entrenando + barra de progreso */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px]">
                    <span className={isStatFull ? 'font-bold text-amber-300' : 'font-bold text-slate-200'}>
                      {isStatFull
                        ? `⚠️ ${activeMeta.short} máx.`
                        : `Entrenando ${activeMeta.short}`}
                    </span>
                    <span className="font-mono font-bold text-sky-300">
                      {activeVal}/{EV_MAX_PER_STAT}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                    <div
                      className={`h-full transition-all ${activeMeta.barColor}`}
                      style={{ width: `${statPct}%` }}
                    />
                  </div>
                </div>

                {/* Selector compacto de 6 stats (3×2 en móvil, 6 en PC) */}
                <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
                  {EV_STAT_OPTIONS.map((opt) => {
                    const selected = activeStat === opt.key;
                    const val = evs[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => store.setTrainingEvStat(mon.uid, opt.key)}
                        className={`flex min-h-8 flex-col items-center justify-center rounded border px-0.5 py-0.5 text-center transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        <span className="text-[9px] font-extrabold leading-tight">{opt.short}</span>
                        <span
                          className={`font-mono text-[9px] leading-tight ${
                            val >= EV_MAX_PER_STAT
                              ? 'font-bold text-amber-300'
                              : val > 0
                                ? 'text-sky-300'
                                : 'text-slate-500'
                          }`}
                        >
                          {val}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5">
                  {isStatFull ? (
                    <button
                      type="button"
                      onClick={() => setFinishingEvUid(mon.uid)}
                      className="hgss-btn hgss-btn-safari min-h-8 flex-1 px-2 text-[11px] font-black uppercase"
                    >
                      Finalizar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onInspectPokemon(mon.uid)}
                      className="text-[10px] font-bold text-sky-300 hover:text-sky-200"
                    >
                      Ficha
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => store.removePokemonFromTraining(mon.uid)}
                    className={`rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200 ${
                      tutorialStarterUid === mon.uid
                        ? 'tutorial-highlight border-amber-300 text-amber-200'
                        : ''
                    }`}
                  >
                    Retirar
                  </button>
                </div>
              </article>
            );
          })}

          {Array.from({ length: emptyEvSlots }, (_, i) => (
            <button
              key={`empty-ev-${i}`}
              type="button"
              onClick={() => setPickerTarget({ mode: 'ev' })}
              className="flex min-h-[156px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-sky-700/70 bg-slate-900/40 p-3 text-center transition hover:border-sky-400/70 hover:bg-slate-900/70"
            >
              <span className="font-mono text-[11px] font-bold text-slate-500">
                Plaza EV #{evTrainers.length + i + 1}
              </span>
              <span className="text-xs font-bold text-sky-300">+ Entrenar EVs</span>
              <span className="text-[10px] text-slate-500">Elige la stat al instante</span>
            </button>
          ))}
        </div>
      </div>

      {/* Selector 2×3 de Pokémon para Entrenamiento */}
      {pickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label={
            pickerTarget.mode === 'level'
              ? 'Seleccionar Pokémon para entrenar Nivel'
              : 'Seleccionar Pokémon para entrenar EVs'
          }
          onClick={() => setPickerTarget(null)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <TrainingDumbbellIcon size={18} />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {pickerTarget.mode === 'level'
                      ? `Entrenar Nivel (${levelTrainers.length}/${MAX_TRAINING_LEVEL_SLOTS})`
                      : `Entrenar EVs (${evTrainers.length}/${MAX_TRAINING_EV_SLOTS})`}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Si está en Equipo, Cría o el otro entrenamiento, saldrá de allí dejando su hueco libre.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-modal-close
                onClick={() => setPickerTarget(null)}
                aria-label="Cerrar selector"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="shrink-0 space-y-2 border-b border-slate-800 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar especie o ID..."
                  className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFilterMode((m) => (m === 'favorites' ? 'all' : 'favorites'))}
                    className={`flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-bold transition ${
                      filterMode === 'favorites'
                        ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <FavoriteHeartIcon size={13} filled={filterMode === 'favorites'} />
                    <span>Fav</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'pc', label: 'PC' },
                    { id: 'team', label: 'Equipo' },
                    { id: 'team_reserve', label: 'Reserva Equipo' },
                    { id: 'breeding', label: 'Cría/Rancho' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setOriginFilter(chip.id)}
                    className={`min-h-8 rounded-lg px-2.5 text-[11px] font-bold transition ${
                      originFilter === chip.id
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {pickerCandidates.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No hay Pokémon disponibles con ese filtro.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {pickerCandidates.slice(0, 80).map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const inTeam = teamUidSet.has(mon.uid);
                    const inBreeding = mon.location === 'breeding' || mon.location === 'evaluation';
                    const inLevelTraining =
                      mon.location === 'training' && (mon.trainingMode ?? 'level') === 'level';
                    const inEvTraining = mon.location === 'training' && mon.trainingMode === 'ev';
                    const currentEvShort =
                      EV_STAT_OPTIONS.find((s) => s.key === mon.trainingEvStat)?.short ?? 'EVs';
                    const evTotal = getPokemonEvTotal(mon);
                    const isTutorialPickStarter =
                      tutorialStep === 'train_starter' &&
                      findTutorialStarterPokemon(state)?.uid === mon.uid;
                    return (
                      <div
                        key={mon.uid}
                        className={`hgss-plate flex flex-col justify-between gap-2 p-2.5 ${
                          isTutorialPickStarter ? 'tutorial-highlight border-amber-400' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectPokemon(mon.uid)}
                          className="flex min-w-0 items-center gap-2 text-left"
                        >
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={38}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-bold text-white">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {mon.isFavorite && <FavoriteHeartIcon size={11} filled />}
                              {isPerfectPokemon(mon) && <span className="text-[11px]">⭐</span>}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                              <span className="font-mono font-bold text-emerald-300">
                                Nv.{mon.level}
                              </span>
                              <span className="font-mono text-sky-300">EV {evTotal}</span>
                              {inTeam && (
                                <span className="rounded bg-amber-500/20 px-1 font-bold text-amber-200">
                                  Sale del Equipo
                                </span>
                              )}
                              {inBreeding && (
                                <span className="rounded bg-rose-500/20 px-1 font-bold text-rose-200">
                                  Sale de Cría
                                </span>
                              )}
                              {inLevelTraining && (
                                <span className="rounded bg-amber-500/20 px-1 font-bold text-amber-200">
                                  En Nivel
                                </span>
                              )}
                              {inEvTraining && (
                                <span className="rounded bg-sky-500/20 px-1 font-bold text-sky-200">
                                  En EVs ({currentEvShort})
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (pickerTarget.mode === 'level') {
                              if (store.assignPokemonToLevelTraining(mon.uid)) {
                                setPickerTarget(null);
                              }
                            } else {
                              setPendingEvPokemonUid(mon.uid);
                            }
                          }}
                          className="hgss-btn hgss-btn-safari min-h-8 w-full text-[11px] font-extrabold"
                        >
                          {pickerTarget.mode === 'level' ? 'Asignar a Nivel' : 'Elegir EV ›'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Popup para elegir qué EV entrenar sobre el Pokémon seleccionado */}
      {pendingEvPokemon && (() => {
        const sp = getSpeciesById(pendingEvPokemon.speciesId);
        if (!sp) return null;
        const evs = getPokemonEvs(pendingEvPokemon);
        const evTotal = getPokemonEvTotal(pendingEvPokemon);
        const isTotalFull = evTotal >= EV_MAX_TOTAL;

        return (
          <div
            className="fixed inset-0 z-[65] flex items-end justify-center bg-slate-950/85 p-2 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            data-focus-scope="modal"
            aria-label={`Elegir EV a entrenar para ${sp.name}`}
            onClick={() => setPendingEvPokemonUid(null)}
          >
            <div
              className="hgss-window w-full max-w-sm space-y-3 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={pendingEvPokemon.isShiny}
                    size={38}
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-white">
                      ¿Qué EV entrenar?
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {sp.name} · Total{' '}
                      <strong className="font-mono text-sky-300">
                        {evTotal}/{EV_MAX_TOTAL}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-modal-close
                  aria-label="Cerrar selector de EV"
                  onClick={() => setPendingEvPokemonUid(null)}
                  className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
                >
                  ✕
                </button>
              </div>

              {isTotalFull && (
                <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                  ⚠️ Este Pokémon ya tiene {EV_MAX_TOTAL}/{EV_MAX_TOTAL} EVs totales.
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                {EV_STAT_OPTIONS.map((opt) => {
                  const val = evs[opt.key];
                  const statFull = val >= EV_MAX_PER_STAT || isTotalFull;
                  return (
                    <button
                      key={`choose-ev-${opt.key}`}
                      type="button"
                      onClick={() => {
                        if (store.assignPokemonToEvTraining(pendingEvPokemon.uid, opt.key)) {
                          setPendingEvPokemonUid(null);
                          setPickerTarget(null);
                        }
                      }}
                      className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        statFull
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:border-amber-400'
                          : 'border-slate-700 bg-slate-950/80 text-white hover:border-sky-400 hover:bg-sky-500/15'
                      }`}
                    >
                      <span className="text-xs font-extrabold">{opt.short}</span>
                      <span className="font-mono text-xs text-sky-300">
                        {val}/{EV_MAX_PER_STAT}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Popup al pulsar "Finalizar" cuando un EV llega al máximo */}
      {finishingEvPokemon && (() => {
        const sp = getSpeciesById(finishingEvPokemon.speciesId);
        if (!sp) return null;
        const evs = getPokemonEvs(finishingEvPokemon);
        const evTotal = getPokemonEvTotal(finishingEvPokemon);
        const isTotalFull = evTotal >= EV_MAX_TOTAL;
        const availableStats = EV_STAT_OPTIONS.filter(
          (opt) => evs[opt.key] < EV_MAX_PER_STAT && !isTotalFull,
        );

        return (
          <div
            className="fixed inset-0 z-[65] flex items-end justify-center bg-slate-950/85 p-2 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            data-focus-scope="modal"
            aria-label={`Finalizar entrenamiento de EVs de ${sp.name}`}
            onClick={() => setFinishingEvUid(null)}
          >
            <div
              className="hgss-window w-full max-w-sm space-y-3 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={finishingEvPokemon.isShiny}
                    size={38}
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-amber-300">
                      Entrenamiento completado
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {sp.name} · Total{' '}
                      <strong className="font-mono text-sky-300">
                        {evTotal}/{EV_MAX_TOTAL}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-modal-close
                  aria-label="Cerrar"
                  onClick={() => setFinishingEvUid(null)}
                  className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
                >
                  ✕
                </button>
              </div>

              {availableStats.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-300">
                    ¿Quieres entrenar otro EV con <strong className="text-white">{sp.name}</strong> o retirarlo al PC?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {availableStats.map((opt) => (
                      <button
                        key={`next-ev-${opt.key}`}
                        type="button"
                        onClick={() => {
                          store.setTrainingEvStat(finishingEvPokemon.uid, opt.key);
                          setFinishingEvUid(null);
                        }}
                        className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-left text-white transition hover:border-sky-400 hover:bg-sky-500/15"
                      >
                        <span className="text-xs font-extrabold">Entrenar {opt.short}</span>
                        <span className="font-mono text-[11px] text-sky-300">
                          {evs[opt.key]}/{EV_MAX_PER_STAT}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  {sp.name} ya ha alcanzado el máximo de {EV_MAX_TOTAL}/{EV_MAX_TOTAL} EVs totales.
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  store.removePokemonFromTraining(finishingEvPokemon.uid);
                  setFinishingEvUid(null);
                }}
                className="hgss-btn hgss-btn-steel min-h-11 w-full text-xs font-black text-rose-200 uppercase"
              >
                Retirar al PC
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
