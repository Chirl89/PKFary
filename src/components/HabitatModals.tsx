import { useEffect, useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateIvPercent,
  calculateVisitorCaptureReward,
  getHabitatCapacityForLevel,
  getHabitatUpgradeCost,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getPokemonHabitatProtectionReason,
  isPerfectPokemon,
  isPokemonInBattleTeam,
  isPokemonProtectedFromHabitat,
  MAX_BREEDING_ZONES_BY_LEVEL,
  MAX_HABITAT_LEVEL,
  type PokemonExposureWarning,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type {
  HabitatCaptureRecord,
  HabitatConfig,
  HabitatId,
  HabitatState,
  PokemonInstance,
  SaveState,
} from '../types';
import { formatMoney } from '../utils/formatters';
import { getMaxVisibleHabitatPokemon } from '../utils/habitatShowcase';
import { ConfirmTeamToBreedingModal } from './ConfirmTeamToBreedingModal';
import { BattleTeamIcon, FavoriteHeartIcon } from './PixelIcons';
import { PokemonDetailModal } from './PokemonDetailModal';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

function useEscapeToClose(onClose: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
}

/* -------------------------------------------------------------------------- */
/* 1. Popup de Mejora de Área                                                 */
/* -------------------------------------------------------------------------- */

interface HabitatUpgradeModalProps {
  habitatConfig: HabitatConfig;
  habitatState: HabitatState;
  money: number;
  onUpgrade: () => void;
  onClose: () => void;
}

export function HabitatUpgradeModal({
  habitatConfig,
  habitatState,
  money,
  onUpgrade,
  onClose,
}: HabitatUpgradeModalProps) {
  useEscapeToClose(onClose);

  const currentLevel = habitatState.level;
  const isMaxLevel = currentLevel >= MAX_HABITAT_LEVEL;
  const currentName = getHabitatDisplayName(habitatConfig.id, currentLevel);
  const nextLevel = Math.min(MAX_HABITAT_LEVEL, currentLevel + 1);
  const nextName = getHabitatDisplayName(habitatConfig.id, nextLevel);
  const upgradeCost = getHabitatUpgradeCost(habitatConfig.id, currentLevel);
  const canAfford = upgradeCost !== null && money >= upgradeCost;

  const currentCap = habitatState.capacity;
  const nextCap = isMaxLevel ? currentCap : getHabitatCapacityForLevel(nextLevel);
  const capGain = Math.max(0, nextCap - currentCap);

  const currentMaxZones =
    MAX_BREEDING_ZONES_BY_LEVEL[Math.min(currentLevel, MAX_HABITAT_LEVEL) - 1] ?? 2;
  const nextMaxZones =
    MAX_BREEDING_ZONES_BY_LEVEL[Math.min(nextLevel, MAX_HABITAT_LEVEL) - 1] ?? currentMaxZones;

  const currentVisible = getMaxVisibleHabitatPokemon(currentLevel, currentCap);
  const nextVisible = isMaxLevel
    ? currentVisible
    : getMaxVisibleHabitatPokemon(nextLevel, nextCap);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden p-3.5 sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${habitatConfig.accentColor}28` }}
            >
              <TypeIcon type={habitatConfig.type} size={20} />
            </span>
            <div className="min-w-0">
              <h3 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
                Mejora de Área · {habitatConfig.type}
              </h3>
              <p className="truncate text-[11px] text-slate-400">
                {currentName} · Nv.{currentLevel}/{MAX_HABITAT_LEVEL}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar mejora de área"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 shrink-0 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 space-y-3 overflow-y-auto">
          {!isMaxLevel && nextName !== currentName && (
            <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              Siguiente área: <span className="font-bold text-amber-300">{nextName}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Capacidad
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-white">
                {isMaxLevel ? (
                  <span>{currentCap} plazas</span>
                ) : (
                  <>
                    {currentCap} → <span className="text-emerald-300">{nextCap}</span>
                    <span className="ml-1 text-[11px] font-bold text-emerald-400">
                      (+{capGain})
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Visibles en ruta
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-white">
                {isMaxLevel || nextVisible === currentVisible ? (
                  <span>Hasta {currentVisible}</span>
                ) : (
                  <>
                    {currentVisible} → <span className="text-sky-300">{nextVisible}</span>
                  </>
                )}
              </div>
            </div>

            <div className="col-span-2 rounded-lg border border-slate-700/80 bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Tope Zonas Cría (2 incubadoras/zona)
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-white">
                {isMaxLevel ? (
                  <span>{currentMaxZones} zonas</span>
                ) : (
                  <>
                    {currentMaxZones} → <span className="text-indigo-300">{nextMaxZones}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {!isMaxLevel && upgradeCost !== null ? (
            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                disabled={!canAfford}
                onClick={onUpgrade}
                className={`hgss-btn flex min-h-11 w-full items-center justify-center gap-2 text-xs font-extrabold ${
                  canAfford ? 'hgss-btn-safari' : 'hgss-btn-steel opacity-55'
                }`}
              >
                <span>↑ Subir a Nivel {nextLevel}</span>
                <span className="font-mono">({formatMoney(upgradeCost)})</span>
              </button>
              {!canAfford && (
                <p className="text-center text-[11px] text-slate-400">
                  Te faltan{' '}
                  <span className="font-mono font-semibold text-amber-300">
                    {formatMoney(upgradeCost - money)}
                  </span>
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-center text-xs font-bold text-emerald-300">
              ★ Este hábitat ha alcanzado el Nivel Máximo ({MAX_HABITAT_LEVEL}/{MAX_HABITAT_LEVEL})
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Popup de Ocupación (Alojados + Huecos libres → Disponibles compatibles) */
/* -------------------------------------------------------------------------- */

interface HabitatOccupancyModalProps {
  state: SaveState;
  store: GameStore;
  habitatConfig: HabitatConfig;
  habitatState: HabitatState;
  housedPokemon: PokemonInstance[];
  compatibleAvailable: PokemonInstance[];
  onInspectFamily: (familyId: number) => void;
  onClose: () => void;
}

export function HabitatOccupancyModal({
  state,
  store,
  habitatConfig,
  habitatState,
  housedPokemon,
  compatibleAvailable,
  onInspectFamily,
  onClose,
}: HabitatOccupancyModalProps) {
  useEscapeToClose(onClose);

  const [mode, setMode] = useState<'housed' | 'available'>('housed');
  const [search, setSearch] = useState('');
  const [detailUid, setDetailUid] = useState<string | null>(null);
  const [confirmHouse, setConfirmHouse] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);
  const [confirmTeamHouse, setConfirmTeamHouse] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning | null;
  } | null>(null);

  const habitatName = getHabitatDisplayName(habitatConfig.id, habitatState.level);
  const freeSlots = Math.max(0, habitatState.capacity - habitatState.pokemonUids.length);
  const isFull = freeSlots === 0;

  const filteredAvailable = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return compatibleAvailable;
    return compatibleAvailable.filter((mon) => {
      const sp = getSpeciesById(mon.speciesId);
      return sp ? sp.name.toLowerCase().includes(q) : false;
    });
  }, [compatibleAvailable, search]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden p-3.5 sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {mode === 'available' && (
              <button
                type="button"
                onClick={() => {
                  setMode('housed');
                  setConfirmHouse(null);
                }}
                className="hgss-btn hgss-btn-steel min-h-9 shrink-0 px-2.5 text-xs font-bold"
              >
                ← Alojados
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
                  {mode === 'housed'
                    ? `Alojados · ${habitatName}`
                    : `Compatibles (${compatibleAvailable.length})`}
                </h3>
                <TypeBadge type={habitatConfig.type} />
              </div>
              <p className="text-[11px] text-slate-400">
                Ocupación {habitatState.pokemonUids.length}/{habitatState.capacity}
                {freeSlots > 0 ? ` · ${freeSlots} hueco(s) libre(s)` : ' · Hábitat lleno'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar ocupación"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 shrink-0 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {mode === 'housed' ? (
            <>
              {freeSlots > 0 ? (
                <button
                  type="button"
                  onClick={() => setMode('available')}
                  className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-emerald-400/65 bg-emerald-500/10 px-3.5 py-2.5 text-left transition hover:border-emerald-300 hover:bg-emerald-500/20"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-emerald-200">
                      + Alojar en hueco libre ({freeSlots}{' '}
                      {freeSlots === 1 ? 'plaza' : 'plazas'})
                    </div>
                    <div className="text-[11px] text-emerald-100/75">
                      {compatibleAvailable.length > 0
                        ? `${compatibleAvailable.length} Pokémon compatible(s) disponible(s)`
                        : `Sin Pokémon libres compatibles con ${habitatConfig.type}`}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-emerald-300">›</span>
                </button>
              ) : (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200">
                  Hábitat lleno ({habitatState.pokemonUids.length}/{habitatState.capacity}). Retira algún Pokémon al PC o mejora el área.
                </div>
              )}

              {housedPokemon.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No hay Pokémon alojados en {habitatName} todavía.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {housedPokemon.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const reward = calculateVisitorCaptureReward(mon);
                    return (
                      <div
                        key={mon.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-2"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailUid(mon.uid)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-bold text-white">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={
                                    mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {isPerfectPokemon(mon) && (
                                <span title="Perfecto (6×31 + Nat ★ + Hab ★)">⭐</span>
                              )}
                              {mon.isShiny && (
                                <span className="text-amber-300" title="Shiny">
                                  ✨
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Nv.{mon.level} · IVs {calculateIvPercent(mon.ivs)}% ·{' '}
                              {sp.isLegendary && <span className="text-fuchsia-300">♛ </span>}
                              <span className="font-semibold text-amber-300">
                                {formatMoney(reward.money)}
                              </span>
                              {reward.specialPoints > 0 && (
                                <span className="ml-1 font-semibold text-fuchsia-300">
                                  +{reward.specialPoints} PE
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => store.moveToPc(mon.uid)}
                          className="min-h-10 shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          A PC
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              {compatibleAvailable.length > 8 && (
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Buscar compatible con ${habitatConfig.type}...`}
                  className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              )}

              {filteredAvailable.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  {compatibleAvailable.length === 0
                    ? `No tienes otros Pokémon libres compatibles con tipo ${habitatConfig.type} (los reproductores en Zona de Cría están protegidos).`
                    : 'Ningún Pokémon coincide con la búsqueda.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredAvailable.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const isProtected = isPokemonProtectedFromHabitat(state, mon);
                    const protectionReason = getPokemonHabitatProtectionReason(state, mon);
                    const inTeam = isPokemonInBattleTeam(state, mon.uid);
                    const isHardProtected = Boolean(mon.isFavorite) || mon.location === 'training';
                    const isBlocked = isProtected && isHardProtected;
                    const warning = getPokemonExposureWarning(state, mon.uid, 'habitat');
                    const isConfirming =
                      confirmHouse !== null &&
                      confirmHouse.uid === mon.uid &&
                      confirmHouse.habitatId === habitatConfig.id;

                    return (
                      <div
                        key={mon.uid}
                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailUid(mon.uid)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <PokemonSprite
                              slug={sp.slug}
                              name={sp.name}
                              isShiny={mon.isShiny}
                              size={40}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                                <span className="truncate">{sp.name}</span>
                                {mon.gender && (
                                  <span
                                    className={
                                      mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                    }
                                  >
                                    {mon.gender === 'M' ? '♂' : '♀'}
                                  </span>
                                )}
                                {mon.isFavorite && (
                                  <span title="Favorito (protegido)">
                                    <FavoriteHeartIcon size={12} filled />
                                  </span>
                                )}
                                {inTeam && (
                                  <span
                                    className="inline-flex items-center gap-0.5 rounded border border-amber-400/55 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200"
                                    title="En tu Equipo de Combate"
                                  >
                                    <BattleTeamIcon size={10} />
                                    <span>Equipo</span>
                                  </span>
                                )}
                                {isPerfectPokemon(mon) && <span title="Perfecto">⭐</span>}
                                {mon.isShiny && (
                                  <span className="text-amber-300" title="Shiny">
                                    ✨
                                  </span>
                                )}
                                {warning && (
                                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                    ⚠️ {warning.title}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                                <span>Nv.{mon.level}</span>
                                <span>·</span>
                                <span>IVs {calculateIvPercent(mon.ivs)}%</span>
                                <span>·</span>
                                <span>
                                  {mon.location === 'habitat' && mon.habitatId
                                    ? `En ${HABITAT_MAP[mon.habitatId].type}`
                                    : inTeam
                                      ? 'Equipo'
                                      : 'PC'}
                                </span>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={isFull || isBlocked}
                            title={isBlocked ? (protectionReason ?? undefined) : undefined}
                            onClick={() => {
                              if (isBlocked) return;
                              if (inTeam) {
                                setConfirmTeamHouse({
                                  uid: mon.uid,
                                  habitatId: habitatConfig.id,
                                  warning,
                                });
                                return;
                              }
                              if (warning) {
                                setConfirmHouse({
                                  uid: mon.uid,
                                  habitatId: habitatConfig.id,
                                  warning,
                                });
                                return;
                              }
                              store.assignToHabitat(mon.uid, habitatConfig.id);
                            }}
                            className={`min-h-10 shrink-0 rounded-lg px-3 text-xs font-bold transition ${
                              isFull || isBlocked
                                ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                                : inTeam
                                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            }`}
                          >
                            {isBlocked ? 'Protegido' : isFull ? 'Lleno' : 'Alojar'}
                          </button>
                        </div>

                        {isConfirming && (
                          <div className="space-y-2 rounded-lg border border-amber-500/45 bg-amber-950/35 p-2.5">
                            <p className="text-xs font-semibold text-amber-200">
                              ⚠️ {confirmHouse.warning.message}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  store.assignToHabitat(mon.uid, habitatConfig.id);
                                  setConfirmHouse(null);
                                }}
                                className="min-h-9 rounded-lg bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                              >
                                Alojar igualmente
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmHouse(null)}
                                className="min-h-9 rounded-lg bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmTeamToBreedingModal
        pokemonUid={confirmTeamHouse?.uid ?? null}
        destinationLabel={`el hábitat ${habitatName}`}
        extraWarning={
          confirmTeamHouse
            ? [
                'En el hábitat quedará expuesto a capturas de visitantes.',
                confirmTeamHouse.warning?.message,
              ]
                .filter(Boolean)
                .join(' ')
            : undefined
        }
        state={state}
        onConfirm={(teamReplacementUid) => {
          if (!confirmTeamHouse) return;
          store.assignToHabitat(confirmTeamHouse.uid, confirmTeamHouse.habitatId, {
            detachFromBattleTeam: true,
            teamReplacementUid,
          });
          setConfirmTeamHouse(null);
        }}
        onCancel={() => setConfirmTeamHouse(null)}
      />

      <PokemonDetailModal
        pokemonUid={detailUid}
        state={state}
        store={store}
        onClose={() => setDetailUid(null)}
        contextActionsLabel="Ver en PC"
        onOpenContextActions={() => {
          const mon = detailUid ? state.pokemon.find((p) => p.uid === detailUid) : null;
          setDetailUid(null);
          if (mon) {
            onClose();
            onInspectFamily(getPokemonGroupId(mon));
          }
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Popup de Variedad (1 línea por especie en el hábitat + cantidad)        */
/* -------------------------------------------------------------------------- */

interface HabitatVarietyModalProps {
  habitatConfig: HabitatConfig;
  habitatState: HabitatState;
  housedPokemon: PokemonInstance[];
  onClose: () => void;
}

export function HabitatVarietyModal({
  habitatConfig,
  habitatState,
  housedPokemon,
  onClose,
}: HabitatVarietyModalProps) {
  useEscapeToClose(onClose);

  const habitatName = getHabitatDisplayName(habitatConfig.id, habitatState.level);

  const speciesRows = useMemo(() => {
    const counts = new Map<number, { count: number; hasShiny: boolean }>();
    for (const mon of housedPokemon) {
      const prev = counts.get(mon.speciesId);
      if (prev) {
        prev.count += 1;
        if (mon.isShiny) prev.hasShiny = true;
      } else {
        counts.set(mon.speciesId, { count: 1, hasShiny: mon.isShiny });
      }
    }
    return Array.from(counts.entries())
      .map(([speciesId, info]) => ({
        speciesId,
        species: getSpeciesById(speciesId),
        count: info.count,
        hasShiny: info.hasShiny,
      }))
      .filter((row): row is { speciesId: number; species: NonNullable<ReturnType<typeof getSpeciesById>>; count: number; hasShiny: boolean } =>
        Boolean(row.species),
      )
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.speciesId - b.speciesId;
      });
  }, [housedPokemon]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden p-3.5 sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
                Variedad · {habitatName}
              </h3>
              <TypeBadge type={habitatConfig.type} />
            </div>
            <p className="text-[11px] text-slate-400">
              {speciesRows.length} {speciesRows.length === 1 ? 'especie' : 'especies'} en este hábitat
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar variedad"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 shrink-0 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
          {speciesRows.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-400">
              No hay especies alojadas en {habitatName}.
            </p>
          ) : (
            <div className="space-y-1.5">
              {speciesRows.map(({ speciesId, species, count }) => (
                <div
                  key={speciesId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PokemonSprite slug={species.slug} name={species.name} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <span className="truncate">{species.name}</span>
                        {species.isLegendary && (
                          <span className="text-fuchsia-300" title="Legendario">
                            ♛
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1">
                        {species.types.map((t) => (
                          <TypeBadge key={t} type={t} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-extrabold text-sky-200">
                    ×{count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Popup de Especiales (aportación en PE de cada uno)                      */
/* -------------------------------------------------------------------------- */

interface HabitatSpecialsModalProps {
  state: SaveState;
  store: GameStore;
  habitatConfig: HabitatConfig;
  habitatState: HabitatState;
  housedPokemon: PokemonInstance[];
  onInspectFamily: (familyId: number) => void;
  onClose: () => void;
}

export function HabitatSpecialsModal({
  state,
  store,
  habitatConfig,
  habitatState,
  housedPokemon,
  onInspectFamily,
  onClose,
}: HabitatSpecialsModalProps) {
  useEscapeToClose(onClose);

  const [detailUid, setDetailUid] = useState<string | null>(null);

  const habitatName = getHabitatDisplayName(habitatConfig.id, habitatState.level);

  const specialEntries = useMemo(() => {
    return housedPokemon
      .map((mon) => {
        const sp = getSpeciesById(mon.speciesId);
        if (!sp) return null;
        const perfect = isPerfectPokemon(mon);
        const reward = calculateVisitorCaptureReward(mon);
        if (!mon.isShiny && !sp.isLegendary && !perfect && reward.specialPoints <= 0) {
          return null;
        }
        return {
          mon,
          sp,
          perfect,
          reward,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => {
        if (b.reward.specialPoints !== a.reward.specialPoints) {
          return b.reward.specialPoints - a.reward.specialPoints;
        }
        if (b.mon.level !== a.mon.level) return b.mon.level - a.mon.level;
        return b.reward.money - a.reward.money;
      });
  }, [housedPokemon]);

  const totalPe = useMemo(
    () => specialEntries.reduce((sum, entry) => sum + entry.reward.specialPoints, 0),
    [specialEntries],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden p-3.5 sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="min-w-0">
            <h3 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
              Especiales · {habitatName}
            </h3>
            <p className="text-[11px] text-slate-400">
              {specialEntries.length} especial(es) · Total al capturar:{' '}
              <span className="font-mono font-bold text-fuchsia-300">+{totalPe} PE</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar especiales"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 shrink-0 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
          {specialEntries.length === 0 ? (
            <div className="space-y-1.5 py-5 text-center">
              <p className="text-xs font-semibold text-slate-300">
                No hay Pokémon especiales en {habitatName}.
              </p>
              <p className="text-[11px] text-slate-400">
                Aportan PE al ser capturados: ✨ Shiny (+10 PE), ♛ Legendario (+10 PE) y ⭐ Perfecto (+1 PE).
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {specialEntries.map(({ mon, sp, perfect, reward }) => {
                const peParts: string[] = [];
                if (mon.isShiny) peParts.push('✨10');
                if (sp.isLegendary) peParts.push('♛10');
                if (perfect) peParts.push('⭐1');

                return (
                  <button
                    key={mon.uid}
                    type="button"
                    onClick={() => setDetailUid(mon.uid)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-2 text-left transition hover:border-fuchsia-400/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PokemonSprite
                        slug={sp.slug}
                        name={sp.name}
                        isShiny={mon.isShiny}
                        size={40}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                          <span className="truncate">{sp.name}</span>
                          {mon.gender && (
                            <span
                              className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}
                            >
                              {mon.gender === 'M' ? '♂' : '♀'}
                            </span>
                          )}
                          {mon.isShiny && (
                            <span className="text-amber-300" title="Shiny">
                              ✨
                            </span>
                          )}
                          {sp.isLegendary && (
                            <span className="text-fuchsia-300" title="Legendario">
                              ♛
                            </span>
                          )}
                          {perfect && <span title="Perfecto">⭐</span>}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Nv.{mon.level} · {formatMoney(reward.money)}
                          {peParts.length > 1 && (
                            <span className="ml-1.5 text-[10px] text-slate-500">
                              ({peParts.join(' + ')})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-1 font-mono text-xs font-extrabold text-fuchsia-200">
                      +{reward.specialPoints} PE
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <PokemonDetailModal
        pokemonUid={detailUid}
        state={state}
        store={store}
        onClose={() => setDetailUid(null)}
        contextActionsLabel="Ver en PC"
        onOpenContextActions={() => {
          const mon = detailUid ? state.pokemon.find((p) => p.uid === detailUid) : null;
          setDetailUid(null);
          if (mon) {
            onClose();
            onInspectFamily(getPokemonGroupId(mon));
          }
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Popup de Capturas (10 últimas + Top 10 más caras)                       */
/* -------------------------------------------------------------------------- */

interface HabitatCapturesModalProps {
  habitatConfig: HabitatConfig;
  habitatState: HabitatState;
  housedPokemon: PokemonInstance[];
  onClose: () => void;
}

export function HabitatCapturesModal({
  habitatConfig,
  habitatState,
  housedPokemon,
  onClose,
}: HabitatCapturesModalProps) {
  useEscapeToClose(onClose);

  const [tab, setTab] = useState<'recent' | 'top'>('recent');
  const habitatName = getHabitatDisplayName(habitatConfig.id, habitatState.level);

  const recentCaptures: HabitatCaptureRecord[] = habitatState.recentVisitorCaptures ?? [];
  const topCaptures: HabitatCaptureRecord[] = habitatState.topVisitorCaptures ?? [];
  const recentTotalMoney = recentCaptures
    .slice(0, 10)
    .reduce((sum, cap) => sum + cap.moneyEarned, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden p-3.5 sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2.5">
          <div className="min-w-0">
            <h3 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
              Capturas · {habitatName}
            </h3>
            <p className="text-[11px] text-slate-400">
              Últimas 10:{' '}
              <span className="font-mono font-bold text-emerald-300">
                +{formatMoney(recentTotalMoney)}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar capturas"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 shrink-0 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('recent')}
            className={`hgss-btn min-h-9 text-xs font-bold ${
              tab === 'recent' ? 'hgss-btn-safari' : 'hgss-btn-steel'
            }`}
          >
            🕒 10 últimas ({recentCaptures.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('top')}
            className={`hgss-btn min-h-9 text-xs font-bold ${
              tab === 'top' ? 'hgss-btn-gold' : 'hgss-btn-steel'
            }`}
          >
            💎 Top 10 caras ({topCaptures.length})
          </button>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
          {tab === 'recent' ? (
            recentCaptures.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                Cuando los visitantes capturen ejemplares en {habitatName}, verás aquí las 10 últimas capturas.
                {housedPokemon.length > 0 && (
                  <>
                    {' '}
                    Valor estimado actual:{' '}
                    <span className="font-semibold text-amber-300">
                      {formatMoney(calculateVisitorCaptureReward(housedPokemon[0]).money)}
                    </span>
                    .
                  </>
                )}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {recentCaptures.slice(0, 10).map((cap) => {
                  const sp = getSpeciesById(cap.speciesId);
                  return (
                    <li
                      key={cap.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2 text-xs"
                    >
                      <span className="min-w-0 truncate font-semibold text-white">
                        {sp?.name ?? `#${cap.speciesId}`} Nv.{cap.level}{' '}
                        {cap.isShiny && <span className="text-amber-300">✨ Shiny</span>}
                      </span>
                      <span className="shrink-0 font-mono font-bold text-emerald-300">
                        +{formatMoney(cap.moneyEarned)}
                        {cap.specialPointsEarned > 0 && (
                          <span className="ml-1.5 text-fuchsia-300">
                            +{cap.specialPointsEarned} PE
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )
          ) : topCaptures.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-400">
              Aquí se guardará el ranking histórico con las 10 capturas mejor pagadas de{' '}
              {habitatName}.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {topCaptures.slice(0, 10).map((cap, index) => {
                const sp = getSpeciesById(cap.speciesId);
                const rankClass =
                  index === 0
                    ? 'text-amber-300'
                    : index === 1
                      ? 'text-slate-200'
                      : index === 2
                        ? 'text-orange-300'
                        : 'text-slate-500';
                return (
                  <li
                    key={cap.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-semibold text-white">
                      <span className={`w-5 shrink-0 font-mono text-[11px] font-bold ${rankClass}`}>
                        #{index + 1}
                      </span>
                      <span className="truncate">
                        {sp?.name ?? `#${cap.speciesId}`} Nv.{cap.level}{' '}
                        {cap.isShiny && <span className="text-amber-300">✨ Shiny</span>}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono font-bold text-amber-300">
                      +{formatMoney(cap.moneyEarned)}
                      {cap.specialPointsEarned > 0 && (
                        <span className="ml-1.5 text-fuchsia-300">
                          +{cap.specialPointsEarned} PE
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}


