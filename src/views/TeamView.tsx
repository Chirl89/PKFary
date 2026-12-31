import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { getRegionById, type RegionId } from '../data/regions';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  calculatePokemonBattleStats,
  findTutorialStarterPokemon,
  getActiveLeagueGauntlet,
  getActiveTutorialStep,
  getBattleTeamPokemon,
  getLeagueTeamLockReason,
  getPokemonBattleCurrentHp,
  getPokemonBattleMaxHp,
  getPokemonBattleRecoverySecondsRemaining,
  getTrainingAttentionCount,
  isBattleTeamLockedByLeague,
  isPerfectPokemon,
  isPokemonBattleKo,
  MAX_BATTLE_TEAM_SIZE,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { PokemonInstance, SaveState } from '../types';
import { formatDuration } from '../utils/formatters';
import { PokemonDetailModal } from '../components/PokemonDetailModal';
import { PokemonSprite } from '../components/PokemonSprite';
import { TrainingSection } from '../components/TrainingSection';
import {
  BattleTeamIcon,
  FavoriteHeartIcon,
  TrainingDumbbellIcon,
} from '../components/PixelIcons';
import { TypeIcon } from '../components/TypeIcon';

interface TeamViewProps {
  state: SaveState;
  store: GameStore;
}

type TeamSubTab = 'party' | 'training';

function getLocationLabel(mon: PokemonInstance): string {
  if (mon.location === 'breeding') return 'Sale de Cría (Pareja)';
  if (mon.location === 'evaluation') return 'Sale de Cría (Rancho)';
  if (mon.location === 'training') return 'Sale de Entrenamiento';
  return 'En PC';
}

export function TeamView({ state, store }: TeamViewProps) {
  const [subTab, setSubTab] = useState<TeamSubTab>('party');
  const [pickerMode, setPickerMode] = useState<'multi' | 'single' | null>(null);
  const [selectedDetailUid, setSelectedDetailUid] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [originFilter, setOriginFilter] = useState<
    'all' | 'pc' | 'training' | 'team_reserve' | 'breeding'
  >('all');
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [dragOverUid, setDragOverUid] = useState<string | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    uid: string;
    width: number;
    x: number;
    y: number;
  } | null>(null);

  const pendingPointerRef = useRef<{
    uid: string;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    width: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const activeDragMetaRef = useRef<{
    width: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const dragGhostElRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const draggingUidRef = useRef<string | null>(null);
  const dragOverUidRef = useRef<string | null>(null);
  const suppressClickRef = useRef(false);

  const clearDragState = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pendingPointerRef.current = null;
    activeDragMetaRef.current = null;
    draggingUidRef.current = null;
    dragOverUidRef.current = null;
    setDraggingUid(null);
    setDragOverUid(null);
    setDragGhost(null);
  };

  useEffect(() => {
    const getTeamUidAtPoint = (x: number, y: number): string | null => {
      const el = document.elementFromPoint(x, y);
      const card = el?.closest<HTMLElement>('[data-team-uid]');
      return card?.getAttribute('data-team-uid') ?? null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const activeDrag = draggingUidRef.current;
      if (activeDrag) {
        const meta = activeDragMetaRef.current;
        if (meta && dragGhostElRef.current) {
          const x = e.clientX - meta.offsetX;
          const y = e.clientY - meta.offsetY;
          dragGhostElRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`;
        }
        const targetUid = getTeamUidAtPoint(e.clientX, e.clientY);
        if (targetUid !== dragOverUidRef.current) {
          dragOverUidRef.current = targetUid;
          setDragOverUid(targetUid);
        }
        return;
      }

      const pending = pendingPointerRef.current;
      if (!pending || e.pointerId !== pending.pointerId) return;

      const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
      if (pending.pointerType === 'mouse') {
        if (dist >= 8) {
          draggingUidRef.current = pending.uid;
          activeDragMetaRef.current = {
            width: pending.width,
            offsetX: pending.offsetX,
            offsetY: pending.offsetY,
          };
          setDraggingUid(pending.uid);
          setDragGhost({
            uid: pending.uid,
            width: pending.width,
            x: e.clientX - pending.offsetX,
            y: e.clientY - pending.offsetY,
          });
          const targetUid = getTeamUidAtPoint(e.clientX, e.clientY) ?? pending.uid;
          dragOverUidRef.current = targetUid;
          setDragOverUid(targetUid);
        }
      } else if (dist >= 10) {
        // El usuario está haciendo scroll vertical/horizontal en táctil → cancelar long-press
        if (longPressTimerRef.current !== null) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        pendingPointerRef.current = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (draggingUidRef.current !== null) {
        e.preventDefault();
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const pending = pendingPointerRef.current;
      const activeDrag = draggingUidRef.current;
      if (!pending && !activeDrag) return;
      if (pending && e.pointerId !== pending.pointerId && !activeDrag) return;

      if (activeDrag) {
        const targetUid =
          e.type === 'pointerup'
            ? (getTeamUidAtPoint(e.clientX, e.clientY) ?? dragOverUidRef.current)
            : null;
        if (targetUid && targetUid !== activeDrag) {
          store.swapBattleTeamMembers(activeDrag, targetUid);
        }
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }

      clearDragState();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, [store]);

  const handleCardPointerDown = (e: ReactPointerEvent<HTMLElement>, uid: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    pendingPointerRef.current = {
      uid,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      width,
      offsetX,
      offsetY,
    };

    if (e.pointerType !== 'mouse') {
      const pointerId = e.pointerId;
      longPressTimerRef.current = window.setTimeout(() => {
        const current = pendingPointerRef.current;
        if (current && current.pointerId === pointerId) {
          draggingUidRef.current = uid;
          dragOverUidRef.current = uid;
          activeDragMetaRef.current = {
            width: current.width,
            offsetX: current.offsetX,
            offsetY: current.offsetY,
          };
          setDraggingUid(uid);
          setDragOverUid(uid);
          setDragGhost({
            uid,
            width: current.width,
            x: current.startX - current.offsetX,
            y: current.startY - current.offsetY,
          });
        }
      }, 200);
    }
  };

  const teamMembers = useMemo(() => getBattleTeamPokemon(state), [state]);
  const teamUidSet = useMemo(() => new Set(teamMembers.map((m) => m.uid)), [teamMembers]);
  const teamCandidateUidSet = useMemo(() => {
    const set = new Set<string>();
    for (const hab of Object.values(state.habitats)) {
      for (const z of hab.breedingZones ?? []) {
        if (z.teamCandidateUid) set.add(z.teamCandidateUid);
      }
    }
    return set;
  }, [state.habitats]);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.pokemon
      .filter((mon) => {
        if (mon.location === 'habitat') return false;
        if (teamUidSet.has(mon.uid)) return false;
        if (favoritesOnly && !mon.isFavorite) return false;
        if (originFilter === 'pc' && mon.location !== 'pc') return false;
        if (originFilter === 'training' && mon.location !== 'training') return false;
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
        const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
        if (favDiff !== 0) return favDiff;
        if (b.level !== a.level) return b.level - a.level;
        const scDiff = calculateGeneticScore(b) - calculateGeneticScore(a);
        if (scDiff !== 0) return scDiff;
        return a.speciesId - b.speciesId;
      });
  }, [favoritesOnly, originFilter, search, state.pokemon, teamCandidateUidSet, teamUidSet]);

  const totalFavorites = useMemo(
    () => state.pokemon.filter((p) => p.location !== 'habitat' && p.isFavorite).length,
    [state.pokemon],
  );

  const emptySlots = Math.max(0, MAX_BATTLE_TEAM_SIZE - teamMembers.length);
  const activeGauntlet = getActiveLeagueGauntlet(state);
  const isTeamLocked = isBattleTeamLockedByLeague(state);
  const teamLockReason = getLeagueTeamLockReason(state);
  const activeRegionName = activeGauntlet
    ? getRegionById(activeGauntlet.regionId as RegionId)?.name ?? activeGauntlet.regionId
    : null;
  const tutorialStep = getActiveTutorialStep(state);
  const tutorialStarter =
    tutorialStep === 'train_starter' || tutorialStep === 'retrieve_starter'
      ? findTutorialStarterPokemon(state)
      : undefined;
  const tutorialStarterInTraining = tutorialStarter?.location === 'training';
  const tutorialStarterInTeam = Boolean(
    tutorialStarter && teamMembers.some((m) => m.uid === tutorialStarter.uid),
  );
  const tutorialNeedsMovesReview = Boolean(
    tutorialStep === 'retrieve_starter' &&
      tutorialStarterInTeam &&
      !state.tutorial?.starterMovesReviewed,
  );
  const highlightTrainingSubTab =
    (tutorialStep === 'train_starter' ||
      (tutorialStep === 'retrieve_starter' && tutorialStarterInTraining)) &&
    subTab !== 'training';
  const highlightPartySubTab =
    tutorialStep === 'retrieve_starter' &&
    !tutorialStarterInTraining &&
    subTab !== 'party';

  return (
    <section className="space-y-4">
      {activeGauntlet && (
        <div className="hgss-window border-amber-400/75 bg-amber-950/30 p-3 text-xs text-amber-100">
          <p className="font-extrabold text-amber-200">
            ⚔️{' '}
            {activeGauntlet.kind === 'gym'
              ? `En medio de un Gimnasio de ${activeRegionName}`
              : activeGauntlet.kind === 'rematch'
                ? `Contra la Revancha del Alto Mando de ${activeRegionName}`
                : `Contra el Alto Mando de ${activeRegionName}`}
          </p>
          {teamLockReason && <p className="mt-0.5 text-[11px] text-amber-100/85">{teamLockReason}</p>}
        </div>
      )}
      <div
        role="tablist"
        aria-label="Secciones de Equipo"
        className="hgss-tab-strip w-full sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'party'}
          disabled={tutorialStep === 'train_starter'}
          onClick={() => setSubTab('party')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
            subTab === 'party'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          } ${highlightPartySubTab ? 'tutorial-highlight' : ''} ${
            tutorialStep === 'train_starter' ? 'tutorial-locked cursor-not-allowed' : ''
          }`}
        >
          <BattleTeamIcon size={16} />
          <span>Equipo de Combate</span>
          <span className="font-mono text-[11px] font-bold text-amber-300">
            {teamMembers.length}/{MAX_BATTLE_TEAM_SIZE}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'training'}
          onClick={() => setSubTab('training')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
            subTab === 'training'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          } ${highlightTrainingSubTab ? 'tutorial-highlight' : ''}`}
        >
          <TrainingDumbbellIcon size={16} />
          <span>Entrenamiento</span>
          <span className="font-mono text-[11px] font-bold text-sky-300">
            {state.pokemon.filter((p) => p.location === 'training').length}/8
          </span>
          {getTrainingAttentionCount(state) > 0 && (
            <span
              className="text-xs text-amber-300"
              title="Entrenamiento completado al máximo"
              aria-label="Entrenamiento completado al máximo"
            >
              ⚠️
            </span>
          )}
        </button>
      </div>

      {subTab === 'party' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="text-xs text-slate-400">
              Pulsa un Pokémon para ver sus detalles ·{' '}
              <strong className="text-slate-200">Arrastra sobre otro</strong> para intercambiar posición.
            </p>
            <button
              type="button"
              disabled={teamMembers.length >= MAX_BATTLE_TEAM_SIZE || isTeamLocked}
              onClick={() => setPickerMode('multi')}
              className="hgss-btn hgss-btn-safari min-h-10 px-3.5 text-xs font-extrabold disabled:opacity-45"
            >
              + Añadir ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
            </button>
          </div>

          {/* 6 plazas en 3 filas de 2 columnas (estilo pantalla Equipo Pokémon HGSS) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {teamMembers.map((mon, idx) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;
              const stats = calculatePokemonBattleStats(mon);
              const isPerfect = isPerfectPokemon(mon);
              const isDragging = draggingUid === mon.uid;
              const isDropTarget =
                draggingUid !== null && draggingUid !== mon.uid && dragOverUid === mon.uid;

              return (
                <article
                  key={mon.uid}
                  data-team-uid={mon.uid}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => handleCardPointerDown(e, mon.uid)}
                  onContextMenu={(e) => {
                    if (draggingUidRef.current) e.preventDefault();
                  }}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    setSelectedDetailUid(mon.uid);
                  }}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setSelectedDetailUid(mon.uid);
                    }
                  }}
                  aria-label={`Ver detalle de ${sp.name}, posición ${idx + 1}. Arrastra sobre otro Pokémon para intercambiar`}
                  className={`hgss-plate flex select-none flex-col justify-between gap-2.5 p-2.5 text-left transition sm:p-3 ${
                    isDragging
                      ? 'cursor-grabbing border-dashed border-amber-400/60 opacity-30'
                      : isDropTarget
                        ? 'cursor-grabbing border-emerald-400 bg-emerald-950/35 ring-2 ring-emerald-400/75'
                        : 'cursor-grab hover:border-emerald-400/70'
                  } ${
                    tutorialNeedsMovesReview && tutorialStarter?.uid === mon.uid
                      ? 'tutorial-highlight border-amber-400'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                      <div className="relative shrink-0">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={mon.isShiny}
                          size={40}
                        />
                        <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-xs border border-amber-400/70 bg-[#141c2b] font-mono text-[9px] font-extrabold text-amber-300">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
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
                          {mon.isFavorite && (
                            <span className="shrink-0" title="Favorito">
                              <FavoriteHeartIcon size={11} filled />
                            </span>
                          )}
                          {isPerfect && (
                            <span className="shrink-0 text-[11px]" title="Perfecto (6×31 IVs)">
                              ⭐
                            </span>
                          )}
                          {mon.isShiny && (
                            <span className="shrink-0 text-[11px] text-amber-300" title="Shiny">
                              ✨
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                          <span className="font-mono font-bold text-emerald-300">
                            Nv.{mon.level}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {sp.types.map((t) => (
                              <TypeIcon key={t} type={t} size={12} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Barra de PS de combate (Nv. 50) con recuperación pasiva / KO */}
                  {(() => {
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
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className={`font-bold ${isKo ? 'text-rose-300' : 'text-emerald-300'}`}>
                            {isKo ? 'KO' : 'PS'}
                          </span>
                          <span className="truncate font-mono font-semibold text-slate-300">
                            {isKo
                              ? `Recupera en ${formatDuration(remSec)}`
                              : remSec > 0
                                ? `${curHp}/${maxHp} (${formatDuration(remSec)})`
                                : stats
                                  ? `${maxHp}/${maxHp}`
                                  : '—'}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                          <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })()}
                </article>
              );
            })}

            {Array.from({ length: emptySlots }, (_, i) => {
              const slotNum = teamMembers.length + i + 1;
              const isTutorialSlotTarget =
                i === 0 &&
                tutorialStep === 'retrieve_starter' &&
                !tutorialStarterInTraining &&
                !tutorialStarterInTeam;
              return (
                <button
                  key={`empty-${slotNum}`}
                  type="button"
                  disabled={isTeamLocked}
                  onClick={() => setPickerMode('single')}
                  className={`flex min-h-[126px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-700/90 bg-slate-900/40 p-3 text-center transition hover:border-emerald-400/60 hover:bg-slate-900/70 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[138px] ${
                    isTutorialSlotTarget ? 'tutorial-highlight border-amber-400' : ''
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    Plaza #{slotNum}
                  </span>
                  <span className="text-xs font-bold text-emerald-300">+ Añadir Pokémon</span>
                  <span className="text-[10px] text-slate-500">PC o Zona de Cría</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <TrainingSection
          state={state}
          store={store}
          onInspectPokemon={setSelectedDetailUid}
        />
      )}

      {/* Tarjeta flotante física siguiendo al ratón / dedo al arrastrar */}
      {dragGhost && (() => {
        const ghostIdx = teamMembers.findIndex((m) => m.uid === dragGhost.uid);
        const mon = ghostIdx >= 0 ? teamMembers[ghostIdx] : null;
        if (!mon) return null;
        const sp = getSpeciesById(mon.speciesId);
        if (!sp) return null;
        const stats = calculatePokemonBattleStats(mon);
        const isPerfect = isPerfectPokemon(mon);

        return (
          <div
            ref={dragGhostElRef}
            aria-hidden="true"
            style={{
              width: dragGhost.width,
              transform: `translate3d(${dragGhost.x}px, ${dragGhost.y}px, 0) scale(1.04)`,
            }}
            className="hgss-plate pointer-events-none fixed top-0 left-0 z-[70] flex select-none flex-col justify-between gap-2.5 border-amber-400 p-2.5 text-left shadow-2xl ring-2 ring-amber-400/80 sm:p-3"
          >
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                <div className="relative shrink-0">
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={mon.isShiny}
                    size={40}
                  />
                  <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-xs border border-amber-400/70 bg-[#141c2b] font-mono text-[9px] font-extrabold text-amber-300">
                    {ghostIdx + 1}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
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
                    {mon.isFavorite && (
                      <span className="shrink-0">
                        <FavoriteHeartIcon size={11} filled />
                      </span>
                    )}
                    {isPerfect && <span className="shrink-0 text-[11px]">⭐</span>}
                    {mon.isShiny && (
                      <span className="shrink-0 text-[11px] text-amber-300">✨</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                    <span className="font-mono font-bold text-emerald-300">
                      Nv.{mon.level}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {sp.types.map((t) => (
                        <TypeIcon key={t} type={t} size={12} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {(() => {
              const maxHp = getPokemonBattleMaxHp(mon);
              const curHp = getPokemonBattleCurrentHp(mon);
              const isKo = isPokemonBattleKo(mon);
              const pct = Math.round((curHp / Math.max(1, maxHp)) * 100);
              const barColor = isKo
                ? 'bg-rose-500'
                : pct > 50
                  ? 'bg-emerald-400'
                  : pct > 20
                    ? 'bg-amber-400'
                    : 'bg-rose-500';
              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={`font-bold ${isKo ? 'text-rose-300' : 'text-emerald-300'}`}>
                      {isKo ? 'KO' : 'PS'}
                    </span>
                    <span className="font-mono font-semibold text-slate-300">
                      {stats ? `${curHp}/${maxHp}` : '—'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                    <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Modal unificado de detalle de Pokémon */}
      <PokemonDetailModal
        pokemonUid={selectedDetailUid}
        state={state}
        store={store}
        showTeamReorder
        onAddedToTeam={(newTeamSize) => {
          setSelectedDetailUid(null);
          if (pickerMode === 'single' || newTeamSize >= MAX_BATTLE_TEAM_SIZE) {
            setPickerMode(null);
          }
        }}
        onClose={() => setSelectedDetailUid(null)}
      />

      {/* Modal selector para añadir Pokémon al Equipo */}
      {pickerMode !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label="Seleccionar Pokémon para el Equipo de Combate"
          onClick={() => setPickerMode(null)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <BattleTeamIcon size={18} />
                <h3 className="text-sm font-bold text-white">
                  Añadir al Equipo ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
                </h3>
              </div>
              <button
                type="button"
                data-modal-close
                onClick={() => setPickerMode(null)}
                aria-label="Cerrar selector de equipo"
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
                <button
                  type="button"
                  onClick={() => setFavoritesOnly((prev) => !prev)}
                  className={`flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    favoritesOnly
                      ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <FavoriteHeartIcon size={14} filled={favoritesOnly} />
                  <span>({totalFavorites})</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'pc', label: 'PC' },
                    { id: 'training', label: 'Entrenamiento' },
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

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
              {candidates.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No hay Pokémon protegidos disponibles con este filtro.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  {candidates.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const stats = calculatePokemonBattleStats(mon);
                    const isPerfect = isPerfectPokemon(mon);
                    return (
                      <article
                        key={mon.uid}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedDetailUid(mon.uid)}
                        onKeyDown={(e) => {
                          if (
                            e.target === e.currentTarget &&
                            (e.key === 'Enter' || e.key === ' ')
                          ) {
                            e.preventDefault();
                            setSelectedDetailUid(mon.uid);
                          }
                        }}
                        aria-label={`Inspeccionar ${sp.name} antes de añadir al equipo`}
                        className={`hgss-plate flex cursor-pointer flex-col justify-between gap-2 p-2.5 text-left transition hover:border-emerald-400/70 ${
                          tutorialStep === 'retrieve_starter' &&
                          tutorialStarter?.uid === mon.uid
                            ? 'tutorial-highlight border-amber-400'
                            : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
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
                              {mon.isFavorite && (
                                <span className="shrink-0" title="Favorito">
                                  <FavoriteHeartIcon size={11} filled />
                                </span>
                              )}
                              {isPerfect && (
                                <span className="shrink-0 text-[11px]" title="Perfecto (6×31 IVs)">
                                  ⭐
                                </span>
                              )}
                              {mon.isShiny && (
                                <span className="shrink-0 text-[11px] text-amber-300" title="Shiny">
                                  ✨
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                              <span className="font-mono font-bold text-emerald-300">
                                Nv.{mon.level}
                              </span>
                              <div className="flex items-center gap-0.5">
                                {sp.types.map((t) => (
                                  <TypeIcon key={t} type={t} size={12} />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Barra de PS real de combate (con estado KO / recuperación) */}
                        {(() => {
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
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-1 text-[10px]">
                                <span
                                  className={`font-bold ${
                                    isKo ? 'text-rose-300' : 'text-emerald-300'
                                  }`}
                                >
                                  {isKo ? 'KO' : 'PS'}
                                </span>
                                <span className="truncate font-mono font-semibold text-slate-300">
                                  {isKo
                                    ? `Recupera en ${formatDuration(remSec)}`
                                    : remSec > 0
                                      ? `${curHp}/${maxHp} (${formatDuration(remSec)})`
                                      : stats
                                        ? `${maxHp}/${maxHp}`
                                        : '—'}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                                <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })()}

                        <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                          <span className="truncate text-slate-400">{getLocationLabel(mon)}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
