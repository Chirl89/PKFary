import { useEffect, useMemo, useState } from 'react';
import { HABITATS, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateIvPercent,
  calculateVisitorCaptureReward,
  getHabitatBreedingAttentionCount,
  getHabitatBreedingEggs,
  getHabitatBreedingZones,
  getHabitatCapacityForLevel,
  getHabitatIncubatorCount,
  getHabitatUpgradeCost,
  getLockedHabitatCompatibleStats,
  getNextHabitatUnlockCost,
  getOrderedHabitatIds,
  getOrderedUnlockedHabitatIds,
  getPokemonExposureWarning,
  getPokemonGroupId,
  isPerfectPokemon,
  isSpeciesCompatibleWithHabitat,
  MAX_HABITAT_LEVEL,
  type LockedHabitatCompatibleStats,
  type PokemonExposureWarning,
  type SafariEconomySnapshot,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatCaptureRecord, HabitatId, PokemonInstance, SaveState } from '../types';
import { formatMoney, formatMoneyCompact } from '../utils/formatters';
import { AllBreedingZonesPanel } from '../components/AllBreedingZonesPanel';
import { HabitatBreedingPanel } from '../components/HabitatBreedingPanel';
import { HabitatScene } from '../components/HabitatScene';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';
import { TypeIcon } from '../components/TypeIcon';

interface HabitatsViewProps {
  state: SaveState;
  economy: SafariEconomySnapshot;
  store: GameStore;
  hasActiveExpedition: boolean;
  initialBreedingTarget?: { habitatId: HabitatId; zoneId: string } | null;
  onConsumeBreedingTarget?: () => void;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onInspectFamily: (familyId: number) => void;
}

export function HabitatsView({
  state,
  economy,
  store,
  hasActiveExpedition,
  initialBreedingTarget = null,
  onConsumeBreedingTarget,
  onStartMateSearch,
  onGoToActiveExpedition,
  onInspectFamily,
}: HabitatsViewProps) {
  const orderedHabitatIds = useMemo(() => getOrderedHabitatIds(state), [state]);
  const unlockedOrderIds = useMemo(() => getOrderedUnlockedHabitatIds(state), [state]);

  const [selectedHabitatId, setSelectedHabitatId] = useState<HabitatId>(
    () =>
      initialBreedingTarget?.habitatId ??
      getOrderedUnlockedHabitatIds(state)[0] ??
      HABITATS[0].id,
  );
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [habitatSubView, setHabitatSubView] = useState<'safari' | 'breeding' | 'global_breeding'>(
    () => (initialBreedingTarget ? 'breeding' : 'safari'),
  );
  const [pendingZoneTarget, setPendingZoneTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
  } | null>(() => initialBreedingTarget);

  useEffect(() => {
    if (!initialBreedingTarget) return;
    onConsumeBreedingTarget?.();
  }, [initialBreedingTarget, onConsumeBreedingTarget]);
  const [isMobileDropdownOpen, setIsMobileDropdownOpen] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [confirmHouse, setConfirmHouse] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);

  const canReorder = unlockedOrderIds.length >= 2;
  const reorderingActive = isReordering && canReorder;

  const unlockedIndexById = useMemo(() => {
    const map = new Map<HabitatId, number>();
    unlockedOrderIds.forEach((id, idx) => map.set(id, idx));
    return map;
  }, [unlockedOrderIds]);

  const visibleHabitats = useMemo(
    () =>
      orderedHabitatIds
        .filter((id) => !onlyUnlocked || state.habitats[id].unlocked)
        .map((id) => HABITAT_MAP[id]),
    [orderedHabitatIds, onlyUnlocked, state.habitats],
  );

  const handleToggleOnlyUnlocked = () => {
    const next = !onlyUnlocked;
    setOnlyUnlocked(next);
    if (next && !state.habitats[selectedHabitatId].unlocked) {
      const firstUnlocked = unlockedOrderIds[0];
      if (firstUnlocked) {
        setSelectedHabitatId(firstUnlocked);
      }
    }
  };

  const handleToggleReordering = () => {
    const next = !reorderingActive;
    setIsReordering(next);
    if (next) {
      setIsMobileDropdownOpen(true);
    }
  };

  useEffect(() => {
    if (!isMobileDropdownOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileDropdownOpen(false);
        setIsReordering(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileDropdownOpen]);

  const cyclePoolIds = useMemo(() => {
    if (state.habitats[selectedHabitatId]?.unlocked && unlockedOrderIds.length >= 2) {
      return unlockedOrderIds;
    }
    return visibleHabitats.map((h) => h.id);
  }, [selectedHabitatId, state.habitats, unlockedOrderIds, visibleHabitats]);

  const handleSelectHabitat = (id: HabitatId) => {
    setSelectedHabitatId(id);
    if (habitatSubView === 'global_breeding') {
      setHabitatSubView('safari');
    }
  };

  const handleCycleHabitat = (delta: -1 | 1) => {
    if (cyclePoolIds.length < 2) return;
    const currentIdx = cyclePoolIds.indexOf(selectedHabitatId);
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx = (safeIdx + delta + cyclePoolIds.length) % cyclePoolIds.length;
    handleSelectHabitat(cyclePoolIds[nextIdx]);
  };

  const selectedConfig = HABITAT_MAP[selectedHabitatId];
  const selectedState = state.habitats[selectedHabitatId];
  const selectedMetrics = economy.byHabitat[selectedHabitatId];

  const pokemonByUid = useMemo(
    () => new Map(state.pokemon.map((p) => [p.uid, p])),
    [state.pokemon],
  );

  const housedPokemon = useMemo(
    () =>
      selectedState.pokemonUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p)),
    [selectedState.pokemonUids, pokemonByUid],
  );

  const compatibleAvailable = useMemo(() => {
    if (!selectedState.unlocked) return [];
    return state.pokemon.filter((p) => {
      if (p.location === 'breeding') return false;
      if (p.location === 'habitat' && p.habitatId === selectedHabitatId) return false;
      if (getSpeciesById(p.speciesId)?.isDitto) return false;
      return isSpeciesCompatibleWithHabitat(p.speciesId, selectedHabitatId);
    });
  }, [state.pokemon, selectedHabitatId, selectedState.unlocked]);

  const nextUnlockCost = getNextHabitatUnlockCost(state);
  const canAffordUnlock = state.money >= nextUnlockCost;

  const lockedHabitatStatsById = useMemo(() => {
    const map = {} as Record<HabitatId, LockedHabitatCompatibleStats>;
    for (const h of HABITATS) {
      if (!state.habitats[h.id].unlocked) {
        map[h.id] = getLockedHabitatCompatibleStats(state, h.id);
      }
    }
    return map;
  }, [state]);

  const selectedLockedStats = !selectedState.unlocked
    ? (lockedHabitatStatsById[selectedHabitatId] ?? {
        compatibleSpeciesIds: [],
        urgentSpeciesIds: [],
      })
    : null;
  const upgradeCost = getHabitatUpgradeCost(selectedHabitatId, selectedState.level);
  const canAffordUpgrade = upgradeCost !== null && state.money >= upgradeCost;
  const nextLevelCapacity =
    selectedState.level < MAX_HABITAT_LEVEL
      ? getHabitatCapacityForLevel(selectedState.level + 1)
      : selectedState.capacity;
  const nextCapacityGain = Math.max(0, nextLevelCapacity - selectedState.capacity);

  const breedingAttentionByHabitat = useMemo(() => {
    const map = {} as Record<HabitatId, number>;
    for (const h of HABITATS) {
      map[h.id] = getHabitatBreedingAttentionCount(state, h.id);
    }
    return map;
  }, [state]);

  const totalBreedingAttention = useMemo(
    () => Object.values(breedingAttentionByHabitat).reduce((sum, n) => sum + n, 0),
    [breedingAttentionByHabitat],
  );

  const selectedBreedingMeta = useMemo(() => {
    if (!selectedState.unlocked) return null;
    const zones = getHabitatBreedingZones(selectedState);
    const occupied = zones.filter((z) => z.groupId !== null).length;
    const eggsCount = getHabitatBreedingEggs(state, selectedHabitatId).length;
    const incCap = getHabitatIncubatorCount(selectedState);
    const attentionCount = breedingAttentionByHabitat[selectedHabitatId] ?? 0;
    return {
      zonesCount: zones.length,
      occupied,
      eggsCount,
      incCap,
      attentionCount,
      hasAttention: attentionCount > 0,
    };
  }, [breedingAttentionByHabitat, selectedHabitatId, selectedState, state]);

  return (
    <section className="space-y-2.5 lg:grid lg:grid-cols-[296px_minmax(0,1fr)] lg:items-start lg:gap-4 lg:space-y-0">
      {/* Selector de hábitats: barra rápida + rejilla 3×6 en móvil/tablet y panel lateral 2×9 en PC */}
      <aside className="space-y-2 lg:hgss-plate lg:sticky lg:top-4 lg:p-3">
        <div className="hidden items-center justify-between gap-2 lg:flex">
          <div>
            <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
              Hábitats ({visibleHabitats.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              {economy.unlockedHabitatsCount}/18 desbloqueados
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {canReorder && (
              <button
                type="button"
                onClick={handleToggleReordering}
                className={`hgss-btn min-h-9 px-2.5 text-[11px] font-bold ${
                  reorderingActive ? 'hgss-btn-gold' : 'hgss-btn-steel'
                }`}
              >
                {reorderingActive ? '✓ Listo' : '↕ Ordenar'}
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleOnlyUnlocked}
              className={`hgss-btn min-h-9 px-2.5 text-[11px] font-bold ${
                onlyUnlocked ? 'hgss-btn-safari' : 'hgss-btn-steel'
              }`}
            >
              {onlyUnlocked ? 'Solo activos' : 'Ver todos'}
            </button>
          </div>
        </div>

        {/* Barra rápida de navegación en móvil/tablet (< lg) */}
        <div className="lg:hidden">
          {(() => {
            const isSelectedFull =
              selectedState.unlocked &&
              selectedState.pokemonUids.length >= selectedState.capacity;
            const isSelectedAffordable = !selectedState.unlocked && state.money >= nextUnlockCost;
            const selectedAttention = breedingAttentionByHabitat[selectedHabitatId] ?? 0;
            const otherAttention = Math.max(0, totalBreedingAttention - selectedAttention);

            return (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={cyclePoolIds.length < 2}
                  onClick={() => handleCycleHabitat(-1)}
                  aria-label="Hábitat anterior"
                  className="hgss-btn hgss-btn-steel flex min-h-11 min-w-10 shrink-0 items-center justify-center text-sm font-extrabold disabled:opacity-35"
                >
                  ◀
                </button>

                <button
                  type="button"
                  aria-expanded={isMobileDropdownOpen}
                  onClick={() => setIsMobileDropdownOpen(true)}
                  className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-emerald-400/70 bg-slate-900/95 px-2.5 py-1.5 text-left shadow-sm transition active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${selectedConfig.accentColor}28` }}
                    >
                      <TypeIcon type={selectedConfig.type} size={20} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-white">
                          {selectedConfig.type}
                        </span>
                        {selectedState.unlocked ? (
                          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            Nv.{selectedState.level}
                          </span>
                        ) : (
                          <span className="shrink-0 text-[11px] text-slate-400" aria-label="Bloqueado">
                            🔒
                          </span>
                        )}
                        {selectedState.unlocked ? (
                          <span
                            className={`shrink-0 font-mono text-[11px] font-bold ${
                              isSelectedFull ? 'text-amber-300' : 'text-slate-300'
                            }`}
                          >
                            {selectedState.pokemonUids.length}/{selectedState.capacity}
                          </span>
                        ) : (
                          <span
                            className={`truncate font-mono text-[11px] font-bold ${
                              isSelectedAffordable ? 'text-emerald-300' : 'text-slate-400'
                            }`}
                          >
                            {formatMoneyCompact(nextUnlockCost)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-1.5 py-1 text-[11px] font-bold text-slate-200">
                    {otherAttention > 0 && (
                      <span
                        className="rounded border border-amber-400/70 bg-slate-950 px-1 py-0.5 text-[9px] leading-none font-extrabold text-amber-300"
                        title={`${otherAttention} aviso(s) de cría en otros hábitats`}
                      >
                        ⚠️{otherAttention}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      {economy.unlockedHabitatsCount}/18
                    </span>
                    <span>▾</span>
                  </span>
                </button>

                <button
                  type="button"
                  disabled={cyclePoolIds.length < 2}
                  onClick={() => handleCycleHabitat(1)}
                  aria-label="Siguiente hábitat"
                  className="hgss-btn hgss-btn-steel flex min-h-11 min-w-10 shrink-0 items-center justify-center text-sm font-extrabold disabled:opacity-35"
                >
                  ▶
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setHabitatSubView((prev) =>
                      prev === 'global_breeding' ? 'safari' : 'global_breeding',
                    )
                  }
                  aria-label="Todas las Zonas de Cría"
                  title="Todas las Zonas de Cría"
                  className={`relative flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-extrabold transition active:scale-[0.98] ${
                    habitatSubView === 'global_breeding'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                      : totalBreedingAttention > 0
                        ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                        : 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                  }`}
                >
                  <span>🧬</span>
                  {totalBreedingAttention > 0 && (
                    <span className="rounded border border-amber-400/70 bg-slate-950 px-1 py-0.5 text-[9px] leading-none font-extrabold text-amber-300">
                      ⚠️{totalBreedingAttention}
                    </span>
                  )}
                </button>
              </div>
            );
          })()}

          {/* Modal de cuadrícula rápida 3×6 en móvil/tablet */}
          {isMobileDropdownOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a0f18]/80 p-2 sm:items-center sm:p-4"
              onClick={() => {
                setIsMobileDropdownOpen(false);
                setIsReordering(false);
              }}
            >
              <div
                data-focus-scope="modal"
                className="hgss-window flex max-h-[84dvh] w-full max-w-md flex-col overflow-hidden p-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
                  <div>
                    <h3 className="hgss-pixel-shadow text-sm font-extrabold text-white">
                      Hábitats ({economy.unlockedHabitatsCount}/18)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {reorderingActive
                        ? 'Usa ↑ / ↓ para ordenar tus hábitats activos'
                        : 'Toca un hábitat para saltar al instante'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {canReorder && (
                      <button
                        type="button"
                        onClick={() => setIsReordering((prev) => !prev)}
                        className={`hgss-btn min-h-9 px-2 text-[11px] font-bold ${
                          reorderingActive ? 'hgss-btn-gold' : 'hgss-btn-steel'
                        }`}
                      >
                        {reorderingActive ? '✓ Listo' : '↕'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleOnlyUnlocked}
                      className={`hgss-btn min-h-9 px-2 text-[11px] font-bold ${
                        onlyUnlocked ? 'hgss-btn-safari' : 'hgss-btn-steel'
                      }`}
                    >
                      {onlyUnlocked ? 'Activos' : 'Todos'}
                    </button>
                    <button
                      type="button"
                      aria-label="Cerrar selector de hábitats"
                      onClick={() => {
                        setIsMobileDropdownOpen(false);
                        setIsReordering(false);
                      }}
                      className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 overflow-y-auto pr-0.5">
                  {reorderingActive ? (
                    <div className="space-y-1.5">
                      {unlockedOrderIds.map((id, idx) => {
                        const habitat = HABITAT_MAP[id];
                        const hState = state.habitats[id];
                        const isSelected = id === selectedHabitatId;
                        return (
                          <div
                            key={id}
                            className={`flex items-center gap-2 rounded-xl border p-1.5 ${
                              isSelected
                                ? 'border-emerald-400 bg-slate-800/95'
                                : 'border-slate-800 bg-slate-900/90'
                            }`}
                          >
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{ backgroundColor: `${habitat.accentColor}28` }}
                            >
                              <TypeIcon type={habitat.type} size={20} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-white">
                                #{idx + 1} · {habitat.type}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Nv.{hState.level} · {hState.pokemonUids.length}/{hState.capacity}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                aria-label={`Subir ${habitat.type}`}
                                onClick={() => store.moveHabitatOrder(id, -1)}
                                className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-sm font-bold text-slate-200 disabled:opacity-30"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={idx === unlockedOrderIds.length - 1}
                                aria-label={`Bajar ${habitat.type}`}
                                onClick={() => store.moveHabitatOrder(id, 1)}
                                className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-sm font-bold text-slate-200 disabled:opacity-30"
                              >
                                ↓
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5">
                      {visibleHabitats.map((habitat) => {
                        const hState = state.habitats[habitat.id];
                        const isSelected = habitat.id === selectedHabitatId;
                        const isFull =
                          hState.unlocked && hState.pokemonUids.length >= hState.capacity;
                        const affordable = !hState.unlocked && state.money >= nextUnlockCost;
                        const attentionCount = breedingAttentionByHabitat[habitat.id] ?? 0;
                        const urgentCount = !hState.unlocked
                          ? (lockedHabitatStatsById[habitat.id]?.urgentSpeciesIds.length ?? 0)
                          : 0;

                        return (
                          <button
                            key={habitat.id}
                            type="button"
                            onClick={() => {
                              handleSelectHabitat(habitat.id);
                              setIsMobileDropdownOpen(false);
                            }}
                            className={`relative flex min-h-[70px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center transition active:scale-[0.98] ${
                              isSelected
                                ? 'border-emerald-400 bg-slate-800/95 ring-1 ring-emerald-400/40'
                                : hState.unlocked
                                  ? attentionCount > 0
                                    ? 'border-amber-400/60 bg-slate-900/95'
                                    : 'border-slate-800 bg-slate-900/85'
                                  : affordable
                                    ? 'border-emerald-500/45 bg-slate-950/85'
                                    : 'border-slate-800/70 bg-slate-950/65 opacity-75'
                            }`}
                          >
                            {attentionCount > 0 && (
                              <span
                                className="absolute top-1 right-1 rounded border border-amber-400/70 bg-slate-950 px-1 py-0.5 text-[9px] leading-none font-extrabold text-amber-300"
                                aria-label={`${attentionCount} aviso(s) de cría`}
                              >
                                ⚠️{attentionCount > 1 ? attentionCount : ''}
                              </span>
                            )}
                            {!hState.unlocked && urgentCount > 0 && (
                              <span
                                className="absolute top-1 right-1 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] leading-none font-bold text-amber-300"
                                title={`${urgentCount} especie(s) sin hábitat abierto`}
                              >
                                {urgentCount}
                              </span>
                            )}

                            <div className="flex items-center gap-1">
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                                style={{ backgroundColor: `${habitat.accentColor}28` }}
                              >
                                <TypeIcon type={habitat.type} size={17} />
                              </span>
                              <span className="truncate text-[11px] font-extrabold text-white">
                                {habitat.type}
                              </span>
                            </div>

                            {hState.unlocked ? (
                              <div className="flex items-center gap-1 text-[10px]">
                                <span className="font-bold text-emerald-300">Nv.{hState.level}</span>
                                <span className="text-slate-600">·</span>
                                <span
                                  className={`font-mono font-semibold ${
                                    isFull ? 'text-amber-300' : 'text-slate-300'
                                  }`}
                                >
                                  {hState.pokemonUids.length}/{hState.capacity}
                                </span>
                              </div>
                            ) : (
                              <div
                                className={`truncate font-mono text-[10px] font-semibold ${
                                  affordable ? 'text-emerald-300' : 'text-slate-400'
                                }`}
                              >
                                🔒 {formatMoneyCompact(nextUnlockCost)}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Acceso directo a Vista Global de Zonas de Cría en PC (lg+) */}
        <button
          type="button"
          onClick={() =>
            setHabitatSubView((prev) =>
              prev === 'global_breeding' ? 'safari' : 'global_breeding',
            )
          }
          className={`hidden min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition lg:flex ${
            habitatSubView === 'global_breeding'
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40'
              : totalBreedingAttention > 0
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-100 hover:border-amber-300 hover:bg-amber-500/25'
                : 'border-indigo-400/50 bg-indigo-500/15 text-indigo-100 hover:border-indigo-300 hover:bg-indigo-500/25'
          }`}
        >
          <span className="truncate">🧬 Todas las Zonas</span>
          {totalBreedingAttention > 0 && (
            <span
              className="shrink-0 rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[10px] leading-none font-bold text-amber-300"
              aria-label={`${totalBreedingAttention} zona(s) requieren atención`}
            >
              ⚠️ {totalBreedingAttention}
            </span>
          )}
        </button>

        {/* Panel lateral 2×9 en PC (lg+) */}
        <div className="hidden lg:grid lg:grid-cols-2 lg:gap-1.5">
          {visibleHabitats.map((habitat) => {
            const hState = state.habitats[habitat.id];
            const isSelected =
              habitatSubView !== 'global_breeding' && habitat.id === selectedHabitatId;
            const isFull = hState.unlocked && hState.pokemonUids.length >= hState.capacity;
            const affordable = !hState.unlocked && state.money >= nextUnlockCost;
            const attentionCount = breedingAttentionByHabitat[habitat.id] ?? 0;
            const orderIdx = unlockedIndexById.get(habitat.id);
            const canMovePrev = orderIdx !== undefined && orderIdx > 0;
            const canMoveNext =
              orderIdx !== undefined && orderIdx < unlockedOrderIds.length - 1;

            if (reorderingActive && hState.unlocked) {
              return (
                <div
                  key={habitat.id}
                  title={`${habitat.name} (${habitat.type})`}
                  className={`flex min-h-12 flex-col justify-between gap-1.5 rounded-xl border px-2 py-1.5 text-left transition ${
                    isSelected
                      ? 'border-emerald-400 bg-slate-800/95 shadow-sm ring-1 ring-emerald-400/30'
                      : 'border-sky-500/40 bg-slate-950/85'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${habitat.accentColor}28` }}
                    >
                      <TypeIcon type={habitat.type} size={18} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-white">
                      {habitat.type}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-sky-300">
                      #{(orderIdx ?? 0) + 1}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      disabled={!canMovePrev}
                      aria-label={`Mover ${habitat.type} antes`}
                      onClick={() => store.moveHabitatOrder(habitat.id, -1)}
                      className="min-h-7 rounded-lg border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveNext}
                      aria-label={`Mover ${habitat.type} después`}
                      onClick={() => store.moveHabitatOrder(habitat.id, 1)}
                      className="min-h-7 rounded-lg border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={habitat.id}
                type="button"
                onClick={() => handleSelectHabitat(habitat.id)}
                title={`${habitat.name} (${habitat.type})${
                  attentionCount > 0 ? ` · ⚠️ ${attentionCount} zona(s) requieren atención` : ''
                }`}
                className={`flex min-h-12 items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-slate-800/95 shadow-sm ring-1 ring-emerald-400/30'
                    : hState.unlocked
                      ? attentionCount > 0
                        ? 'border-amber-400/50 bg-slate-950/90 hover:border-amber-300 hover:bg-slate-800/75'
                        : 'border-slate-800 bg-slate-950/75 hover:border-slate-700 hover:bg-slate-800/70'
                      : affordable
                        ? 'border-emerald-500/40 bg-slate-950/60 hover:border-emerald-400/70'
                        : 'border-slate-800/60 bg-slate-950/50 opacity-70 hover:opacity-100'
                }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${habitat.accentColor}28` }}
                >
                  <TypeIcon type={habitat.type} size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-bold text-white">
                      {habitat.type}
                    </span>
                    {hState.unlocked ? (
                      <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                        Nv.{hState.level}
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] text-slate-500" aria-label="Bloqueado">
                        🔒
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {hState.unlocked ? (
                      <span className="flex items-center justify-between gap-1">
                        <span className={isFull ? 'font-semibold text-amber-300' : undefined}>
                          {hState.pokemonUids.length}/{hState.capacity}
                        </span>
                        {attentionCount > 0 && (
                          <span
                            className="shrink-0 rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[9px] leading-none font-bold text-amber-300"
                            aria-label={`${attentionCount} zona(s) requieren atención`}
                          >
                            ⚠️{attentionCount > 1 ? ` ${attentionCount}` : ''}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="flex items-center justify-between gap-1">
                        <span className={affordable ? 'font-semibold text-emerald-300' : undefined}>
                          {formatMoney(nextUnlockCost)}
                        </span>
                        {(() => {
                          const stats = lockedHabitatStatsById[habitat.id];
                          const urgentCount = stats?.urgentSpeciesIds.length ?? 0;
                          return (
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${
                                urgentCount > 0
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'text-slate-500'
                              }`}
                              title={`${urgentCount} especie(s) sin ningún hábitat abierto aún`}
                            >
                              {urgentCount} pend.
                            </span>
                          );
                        })()}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Detalle del hábitat seleccionado o Vista Global de Zonas de Cría */}
      <div className="min-w-0">
      {habitatSubView === 'global_breeding' ? (
        <AllBreedingZonesPanel
          state={state}
          store={store}
          hasActiveExpedition={hasActiveExpedition}
          onStartMateSearch={onStartMateSearch}
          onGoToActiveExpedition={onGoToActiveExpedition}
          onBackToHabitat={() => setHabitatSubView('safari')}
        />
      ) : selectedState.unlocked ? (
        <div className="space-y-3 sm:space-y-4">
          {/* Selector de subvista dentro del área: compacto en móvil (sin repetir título) y completo en PC */}
          <div className="flex items-center justify-between gap-2 lg:rounded-2xl lg:border lg:border-slate-800 lg:bg-slate-900/80 lg:p-2">
            <div className="hidden items-center gap-2 px-1 lg:flex">
              <TypeIcon type={selectedConfig.type} size={20} />
              <span className="text-xs font-bold text-white">{selectedConfig.name}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                Nv.{selectedState.level}
              </span>
            </div>
            <div className="flex w-full items-center gap-1.5 lg:w-auto">
              {habitatSubView === 'breeding' ? (
                <button
                  type="button"
                  onClick={() => {
                    setPendingZoneTarget(null);
                    setHabitatSubView('safari');
                  }}
                  className="min-h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-slate-200 transition hover:border-emerald-400/60 hover:text-white lg:w-auto"
                >
                  ← Volver a {selectedConfig.name}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setHabitatSubView('breeding')}
                  className={`relative inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition lg:w-auto ${
                    selectedBreedingMeta?.hasAttention
                      ? 'border-amber-400/75 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                      : 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25 hover:text-white'
                  }`}
                >
                  <span>
                    🧬 Zonas de Cría ({selectedBreedingMeta?.occupied ?? 0}/
                    {selectedBreedingMeta?.zonesCount ?? 1}) · 🥚{selectedBreedingMeta?.eggsCount ?? 0}
                    /{selectedBreedingMeta?.incCap ?? 2}
                  </span>
                  {selectedBreedingMeta?.hasAttention && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[10px] leading-none font-bold text-amber-300"
                      title={`${selectedBreedingMeta.attentionCount} zona(s) de cría requieren atención`}
                      aria-label={`${selectedBreedingMeta.attentionCount} zona(s) de cría requieren atención`}
                    >
                      ⚠️ {selectedBreedingMeta.attentionCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          {habitatSubView === 'breeding' ? (
            <HabitatBreedingPanel
              key={selectedHabitatId}
              habitatId={selectedHabitatId}
              state={state}
              store={store}
              hasActiveExpedition={hasActiveExpedition}
              initialZoneId={
                pendingZoneTarget?.habitatId === selectedHabitatId
                  ? pendingZoneTarget.zoneId
                  : null
              }
              onStartMateSearch={onStartMateSearch}
              onGoToActiveExpedition={onGoToActiveExpedition}
            />
          ) : (
            <>
          <HabitatScene
            habitat={selectedConfig}
            level={selectedState.level}
            capacity={selectedState.capacity}
            pokemonList={housedPokemon}
            onSelectPokemon={(mon) => {
              onInspectFamily(getPokemonGroupId(mon));
            }}
          />

          {/* Métricas del hábitat */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Ocupación</div>
              <div className="mt-0.5 text-sm font-bold text-white">
                {selectedState.pokemonUids.length} / {selectedState.capacity}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Variedad</div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">
                {selectedMetrics.uniqueSpeciesCount} especies
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Especiales</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">
                ✨ {selectedMetrics.shinyCount} · ♛ {selectedMetrics.legendaryCount}
              </div>
            </div>
          </div>

          {/* Mejora de área del hábitat */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-white">
                  Mejora de Área · Nivel {selectedState.level}/{MAX_HABITAT_LEVEL}
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {selectedState.capacity} plazas
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {upgradeCost !== null
                  ? `Siguiente nivel: +${nextCapacityGain} plazas (hasta ${nextLevelCapacity}) para alojar más variedad y atraer visitas más rápido.`
                  : 'Este hábitat ha alcanzado su capacidad máxima de 100 plazas.'}
              </p>
            </div>

            {upgradeCost !== null ? (
              <button
                type="button"
                disabled={!canAffordUpgrade}
                onClick={() => store.upgradeHabitat(selectedHabitatId)}
                className="min-h-11 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                Mejorar ({formatMoney(upgradeCost)})
              </button>
            ) : (
              <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300">
                Nivel Máximo
              </span>
            )}
          </div>

          {/* Gestión rápida de ocupantes y compatibles */}
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Alojados en {selectedConfig.name}
                </h3>
                <TypeBadge type={selectedConfig.type} />
              </div>

              {housedPokemon.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No hay Pokémon en este hábitat todavía.
                </p>
              ) : (
                <div className="space-y-2">
                  {housedPokemon.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    return (
                      <div
                        key={mon.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectFamily(getPokemonGroupId(mon))}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={44}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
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
                              Captura{' '}
                              <span className="font-semibold text-amber-300">
                                {formatMoney(calculateVisitorCaptureReward(mon).money)}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => store.moveToPc(mon.uid)}
                            className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                          >
                            A Reserva
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Disponibles compatibles ({compatibleAvailable.length})
                </h3>
                <span className="text-[11px] text-slate-400">Soporta doble tipo</span>
              </div>

              {compatibleAvailable.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No tienes otros Pokémon libres compatibles con tipo {selectedConfig.type} (los reproductores en Zona de Cría están protegidos).
                </p>
              ) : (
                <div className="space-y-2">
                  {compatibleAvailable.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const isFull = selectedState.pokemonUids.length >= selectedState.capacity;
                    const warning = getPokemonExposureWarning(state, mon.uid, 'habitat');
                    const isConfirming =
                      confirmHouse !== null &&
                      confirmHouse.uid === mon.uid &&
                      confirmHouse.habitatId === selectedHabitatId;

                    return (
                      <div
                        key={mon.uid}
                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PokemonSprite
                              slug={sp.slug}
                              name={sp.name}
                              isShiny={mon.isShiny}
                              size={44}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-white">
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
                                    : 'Reserva'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isFull}
                            onClick={() => {
                              if (warning) {
                                setConfirmHouse({
                                  uid: mon.uid,
                                  habitatId: selectedHabitatId,
                                  warning,
                                });
                                return;
                              }
                              store.assignToHabitat(mon.uid, selectedHabitatId);
                            }}
                            className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                              isFull
                                ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            }`}
                          >
                            {isFull ? 'Lleno' : 'Alojar'}
                          </button>
                        </div>

                        {isConfirming && (
                          <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-950/35 p-2.5">
                            <p className="text-xs font-semibold text-amber-200">
                              ⚠️ {confirmHouse.warning.message}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  store.assignToHabitat(mon.uid, selectedHabitatId);
                                  setConfirmHouse(null);
                                }}
                                className="min-h-10 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                              >
                                Alojar igualmente
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmHouse(null)}
                                className="min-h-10 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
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
            </div>
          </div>
          {/* Registro de capturas de visitantes del hábitat dividido en 2: 10 últimas y Top 10 más caras */}
          {(() => {
            const recentCaptures: HabitatCaptureRecord[] =
              selectedState.recentVisitorCaptures ?? [];
            const topCaptures: HabitatCaptureRecord[] =
              selectedState.topVisitorCaptures ?? [];

            return (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {/* 10 últimas capturas de este hábitat */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      🕒 10 últimas capturas
                    </h3>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      {recentCaptures.length}/10
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    En {selectedConfig.name} · PC y Cría están protegidos
                  </p>
                  {recentCaptures.length === 0 ? (
                    <p className="mt-2.5 text-xs text-slate-400">
                      Cuando los visitantes capturen ejemplares en {selectedConfig.name}, verás
                      aquí las 10 últimas capturas.
                      {housedPokemon.length > 0 && (
                        <>
                          {' '}
                          Valor estimado actual:{' '}
                          <span className="font-semibold text-amber-300">
                            {formatMoney(
                              calculateVisitorCaptureReward(housedPokemon[0]).money,
                            )}
                          </span>
                          .
                        </>
                      )}
                    </p>
                  ) : (
                    <ul className="mt-2.5 space-y-1.5">
                      {recentCaptures.slice(0, 10).map((cap) => {
                        const sp = getSpeciesById(cap.speciesId);
                        return (
                          <li
                            key={cap.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
                          >
                            <span className="min-w-0 truncate font-semibold text-white">
                              {sp?.name ?? `#${cap.speciesId}`} Nv.{cap.level}{' '}
                              {cap.isShiny && (
                                <span className="text-amber-300">✨ Shiny</span>
                              )}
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
                  )}
                </div>

                {/* Top 10 capturas más caras de este hábitat */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      💎 Top 10 más caras
                    </h3>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                      {topCaptures.length}/10
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Récord histórico en {selectedConfig.name}
                  </p>
                  {topCaptures.length === 0 ? (
                    <p className="mt-2.5 text-xs text-slate-400">
                      Aquí se guardará el ranking histórico con las 10 capturas mejor pagadas
                      de {selectedConfig.name}.
                    </p>
                  ) : (
                    <ul className="mt-2.5 space-y-1.5">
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
                            className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
                          >
                            <span className="flex min-w-0 items-center gap-2 font-semibold text-white">
                              <span
                                className={`w-5 shrink-0 font-mono text-[11px] font-bold ${rankClass}`}
                              >
                                #{index + 1}
                              </span>
                              <span className="truncate">
                                {sp?.name ?? `#${cap.speciesId}`} Nv.{cap.level}{' '}
                                {cap.isShiny && (
                                  <span className="text-amber-300">✨ Shiny</span>
                                )}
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
            );
          })()}
            </>
          )}
        </div>
      ) : (
        /* Tarjeta de desbloqueo de hábitat bloqueado */
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `${selectedConfig.accentColor}26` }}
              >
                <TypeIcon type={selectedConfig.type} size={34} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">{selectedConfig.name}</h3>
                  <TypeBadge type={selectedConfig.type} />
                </div>
                <p className="mt-1 text-xs text-slate-300">{selectedConfig.description}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Hábitat #{economy.unlockedHabitatsCount + 1}/18 ·{' '}
                  <span className="font-semibold text-emerald-300">
                    {getHabitatCapacityForLevel(1)} plazas iniciales
                  </span>{' '}
                  (ampliable hasta {getHabitatCapacityForLevel(MAX_HABITAT_LEVEL)} en Nv.{' '}
                  {MAX_HABITAT_LEVEL}). El precio sube por cantidad de hábitats desbloqueados, sin importar el tipo.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!canAffordUnlock}
              onClick={() => store.unlockHabitat(selectedHabitatId)}
              className={`min-h-12 rounded-xl px-5 text-sm font-bold transition ${
                canAffordUnlock
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              Desbloquear ({formatMoney(nextUnlockCost)})
            </button>
          </div>

          {selectedLockedStats && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-white">
                  Especies pendientes de hábitat:{' '}
                  <span
                    className={
                      selectedLockedStats.urgentSpeciesIds.length > 0
                        ? 'text-amber-300'
                        : 'text-slate-400'
                    }
                  >
                    {selectedLockedStats.urgentSpeciesIds.length}
                  </span>
                </span>
              </div>

              {selectedLockedStats.urgentSpeciesIds.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedLockedStats.urgentSpeciesIds.map((spId) => {
                    const sp = getSpeciesById(spId);
                    if (!sp) return null;
                    return (
                      <div
                        key={spId}
                        title={`${sp.name} (Sin ningún hábitat desbloqueado aún)`}
                        className="flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-100"
                      >
                        <PokemonSprite slug={sp.slug} name={sp.name} size={28} />
                        <span>{sp.name}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  No tienes Pokémon de tipo {selectedConfig.type} sin un hábitat ya desbloqueado.
                </p>
              )}
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
