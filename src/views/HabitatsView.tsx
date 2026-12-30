import { useEffect, useMemo, useRef, useState } from 'react';
import { getHabitatDisplayName, HABITATS, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getHabitatBreedingAttentionCount,
  getHabitatBreedingZones,
  getHabitatCapacityForLevel,
  getHabitatUpgradeCost,
  getLockedHabitatCompatibleStats,
  getNextHabitatUnlockCost,
  getOrderedGlobalBreedingZones,
  getOrderedHabitatIds,
  getOrderedUnlockedHabitatIds,
  getPokemonGroupId,
  isPerfectPokemon,
  isSpeciesCompatibleWithHabitat,
  MAX_HABITAT_LEVEL,
  type GlobalBreedingZoneEntry,
  type LockedHabitatCompatibleStats,
  type SafariEconomySnapshot,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { formatMoney, formatMoneyCompact } from '../utils/formatters';
import { BreedingZoneDetail } from '../components/BreedingZoneDetail';
import { HabitatBreedingPanel } from '../components/HabitatBreedingPanel';
import {
  HabitatCapturesModal,
  HabitatOccupancyModal,
  HabitatSpecialsModal,
  HabitatUpgradeModal,
  HabitatVarietyModal,
} from '../components/HabitatModals';
import { HabitatScene } from '../components/HabitatScene';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';
import { TypeIcon } from '../components/TypeIcon';

interface HabitatsViewProps {
  state: SaveState;
  economy: SafariEconomySnapshot;
  store: GameStore;
  returnToHabitatSignal?: number;
  hasActiveExpedition: boolean;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onInspectFamily: (familyId: number) => void;
}

interface HabitatBreedingHubSummary {
  totalZones: number;
  activeZones: GlobalBreedingZoneEntry[];
  eggsByZoneId: Map<string, number>;
  incubatingCount: number;
}

export function HabitatsView({
  state,
  economy,
  store,
  returnToHabitatSignal = 0,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onInspectFamily,
}: HabitatsViewProps) {
  const orderedHabitatIds = useMemo(() => getOrderedHabitatIds(state), [state]);
  const unlockedOrderIds = useMemo(() => getOrderedUnlockedHabitatIds(state), [state]);

  // null = Hub Central de Hábitats (vista inicial y al pulsar la pestaña Hábitats)
  const [selectedHabitatId, setSelectedHabitatId] = useState<HabitatId | null>(null);
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [selectedBreedingZoneId, setSelectedBreedingZoneId] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [activeModal, setActiveModal] = useState<
    'upgrade' | 'occupancy' | 'variety' | 'specials' | 'captures' | null
  >(null);
  const lastReturnSignalRef = useRef(returnToHabitatSignal);

  useEffect(() => {
    if (returnToHabitatSignal === lastReturnSignalRef.current) return;
    lastReturnSignalRef.current = returnToHabitatSignal;
    setSelectedHabitatId(null);
    setSelectedBreedingZoneId(null);
    setActiveModal(null);
    setIsReordering(false);
  }, [returnToHabitatSignal]);

  const canReorder = unlockedOrderIds.length >= 2;
  const reorderingActive = isReordering && canReorder;

  const visibleHabitats = useMemo(
    () =>
      orderedHabitatIds
        .filter((id) => !onlyUnlocked || state.habitats[id].unlocked)
        .map((id) => HABITAT_MAP[id]),
    [orderedHabitatIds, onlyUnlocked, state.habitats],
  );

  const cyclePoolIds = useMemo(() => {
    if (selectedHabitatId && state.habitats[selectedHabitatId]?.unlocked && unlockedOrderIds.length >= 2) {
      return unlockedOrderIds;
    }
    return visibleHabitats.map((h) => h.id);
  }, [selectedHabitatId, state.habitats, unlockedOrderIds, visibleHabitats]);

  const handleSelectHabitat = (id: HabitatId) => {
    setSelectedHabitatId(id);
    setActiveModal(null);
    setSelectedBreedingZoneId(null);
    setIsReordering(false);
  };

  const handleReturnToHub = () => {
    setSelectedHabitatId(null);
    setSelectedBreedingZoneId(null);
    setActiveModal(null);
  };

  const handleCycleHabitat = (delta: -1 | 1) => {
    if (!selectedHabitatId || cyclePoolIds.length < 2) return;
    const currentIdx = cyclePoolIds.indexOf(selectedHabitatId);
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx = (safeIdx + delta + cyclePoolIds.length) % cyclePoolIds.length;
    handleSelectHabitat(cyclePoolIds[nextIdx]);
  };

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

  const breedingAttentionByHabitat = useMemo(() => {
    const map = {} as Record<HabitatId, number>;
    for (const h of HABITATS) {
      map[h.id] = getHabitatBreedingAttentionCount(state, h.id);
    }
    return map;
  }, [state]);

  // Resumen visual de zonas de cría por hábitat (priorizando alertas ⚠️ y huevos incubando)
  const breedingSummaryByHabitat = useMemo(() => {
    const eggsByZoneId = new Map<string, number>();
    for (const egg of state.eggs) {
      if (egg.source === 'breeding' && egg.breedingZoneId) {
        eggsByZoneId.set(egg.breedingZoneId, (eggsByZoneId.get(egg.breedingZoneId) ?? 0) + 1);
      }
    }

    const map = {} as Record<HabitatId, HabitatBreedingHubSummary>;
    for (const h of HABITATS) {
      map[h.id] = {
        totalZones: getHabitatBreedingZones(state.habitats[h.id]).length,
        activeZones: [],
        eggsByZoneId,
        incubatingCount: 0,
      };
    }

    const orderedZones = getOrderedGlobalBreedingZones(state);
    for (const entry of orderedZones) {
      if (entry.bucket === 'empty' || entry.zone.groupId === null) continue;
      const bucket = map[entry.habitatId];
      if (!bucket) continue;
      bucket.activeZones.push(entry);
      const zoneEggs = eggsByZoneId.get(entry.zone.id) ?? 0;
      if (zoneEggs > 0) {
        bucket.incubatingCount += zoneEggs;
      }
    }

    for (const h of HABITATS) {
      map[h.id].activeZones.sort((a, b) => {
        const aEggs = eggsByZoneId.get(a.zone.id) ?? 0;
        const bEggs = eggsByZoneId.get(b.zone.id) ?? 0;
        const aScore =
          (a.bucket === 'attention' ? 4 : 0) +
          (aEggs > 0 ? 2 : 0) +
          (a.bucket === 'active' ? 1 : 0);
        const bScore =
          (b.bucket === 'attention' ? 4 : 0) +
          (bEggs > 0 ? 2 : 0) +
          (b.bucket === 'active' ? 1 : 0);
        return bScore - aScore;
      });
    }

    return map;
  }, [state]);

  const pokemonByUid = useMemo(
    () => new Map(state.pokemon.map((p) => [p.uid, p])),
    [state.pokemon],
  );

  // Datos del hábitat seleccionado (cuando estamos en vista detalle)
  const selectedConfig = selectedHabitatId ? HABITAT_MAP[selectedHabitatId] : null;
  const selectedState = selectedHabitatId ? state.habitats[selectedHabitatId] : null;
  const selectedHabitatName =
    selectedHabitatId && selectedState
      ? getHabitatDisplayName(selectedHabitatId, selectedState.level)
      : '';
  const selectedMetrics = selectedHabitatId ? economy.byHabitat[selectedHabitatId] : null;

  const housedPokemon = useMemo(() => {
    if (!selectedState) return [];
    return selectedState.pokemonUids
      .map((uid) => pokemonByUid.get(uid))
      .filter((p): p is PokemonInstance => Boolean(p));
  }, [selectedState, pokemonByUid]);

  const compatibleAvailable = useMemo(() => {
    if (!selectedHabitatId || !selectedState?.unlocked) return [];
    return state.pokemon.filter((p) => {
      if (p.location === 'breeding') return false;
      if (p.location === 'habitat' && p.habitatId === selectedHabitatId) return false;
      if (getSpeciesById(p.speciesId)?.isDitto) return false;
      return isSpeciesCompatibleWithHabitat(p.speciesId, selectedHabitatId);
    });
  }, [state.pokemon, selectedHabitatId, selectedState]);

  const selectedLockedStats =
    selectedHabitatId && selectedState && !selectedState.unlocked
      ? (lockedHabitatStatsById[selectedHabitatId] ?? {
          compatibleSpeciesIds: [],
          urgentSpeciesIds: [],
        })
      : null;

  const upgradeCost =
    selectedHabitatId && selectedState
      ? getHabitatUpgradeCost(selectedHabitatId, selectedState.level)
      : null;
  const canAffordUpgrade = upgradeCost !== null && state.money >= upgradeCost;

  const perfectCount = useMemo(
    () => housedPokemon.filter((mon) => isPerfectPokemon(mon)).length,
    [housedPokemon],
  );

  const last10CapturesMoney = useMemo(
    () =>
      (selectedState?.recentVisitorCaptures ?? [])
        .slice(0, 10)
        .reduce((sum, cap) => sum + cap.moneyEarned, 0),
    [selectedState?.recentVisitorCaptures],
  );
  const last10CapturesCount = Math.min(10, selectedState?.recentVisitorCaptures?.length ?? 0);

  const selectedBreedingZone = useMemo(() => {
    if (!selectedBreedingZoneId || !selectedState?.unlocked) return null;
    const zone = getHabitatBreedingZones(selectedState).find(
      (z) => z.id === selectedBreedingZoneId,
    );
    return zone && zone.groupId !== null ? zone : null;
  }, [selectedBreedingZoneId, selectedState]);

  // =========================================================================
  // VISTA 1: HUB CENTRAL DE HÁBITATS (pantalla inicial y raíz de Hábitats)
  // =========================================================================
  if (!selectedHabitatId || !selectedConfig || !selectedState || !selectedMetrics) {
    return (
      <section className="space-y-2.5">
        {/* Cabecera compacta del Hub */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white sm:text-base">
              Hábitats ({economy.unlockedHabitatsCount}/18)
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canReorder && (
              <button
                type="button"
                onClick={() => setIsReordering((prev) => !prev)}
                className={`hgss-btn min-h-9 px-2.5 text-[11px] font-bold ${
                  reorderingActive ? 'hgss-btn-gold' : 'hgss-btn-steel'
                }`}
              >
                {reorderingActive ? '✓ Listo' : '↕ Ordenar'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setOnlyUnlocked((prev) => !prev)}
              className={`hgss-btn min-h-9 px-2.5 text-[11px] font-bold ${
                onlyUnlocked ? 'hgss-btn-safari' : 'hgss-btn-steel'
              }`}
            >
              {onlyUnlocked ? 'Activos' : 'Todos'}
            </button>
          </div>
        </div>

        {reorderingActive ? (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {unlockedOrderIds.map((id, idx) => {
              const habitat = HABITAT_MAP[id];
              const hState = state.habitats[id];
              return (
                <div
                  key={id}
                  className="hgss-plate flex items-center gap-2 p-2"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${habitat.accentColor}28` }}
                  >
                    <TypeIcon type={habitat.type} size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold text-white">
                      #{idx + 1} · {habitat.type}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {hState.pokemonUids.length}/{hState.capacity} ocupados
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Subir ${habitat.type}`}
                      onClick={() => store.moveHabitatOrder(id, -1)}
                      className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === unlockedOrderIds.length - 1}
                      aria-label={`Bajar ${habitat.type}`}
                      onClick={() => store.moveHabitatOrder(id, 1)}
                      className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 lg:grid-cols-6">
            {visibleHabitats.map((habitat) => {
              const hState = state.habitats[habitat.id];
              const occupied = hState.pokemonUids.length;
              const capacity = Math.max(1, hState.capacity);
              const fillPct = Math.min(100, Math.round((occupied / capacity) * 100));
              const isFull = hState.unlocked && occupied >= capacity;
              const affordable = !hState.unlocked && state.money >= nextUnlockCost;
              const attentionCount = breedingAttentionByHabitat[habitat.id] ?? 0;
              const urgentCount = !hState.unlocked
                ? (lockedHabitatStatsById[habitat.id]?.urgentSpeciesIds.length ?? 0)
                : 0;
              const breedingSummary = breedingSummaryByHabitat[habitat.id];
              const activeZones = breedingSummary?.activeZones ?? [];
              const mobileSprites = activeZones.slice(0, 3);
              const mobileOverflow = Math.max(0, activeZones.length - mobileSprites.length);
              const desktopSprites = activeZones.slice(0, 5);
              const desktopOverflow = Math.max(0, activeZones.length - desktopSprites.length);

              return (
                <button
                  key={habitat.id}
                  type="button"
                  onClick={() => handleSelectHabitat(habitat.id)}
                  className={`relative flex min-h-[84px] flex-col justify-between gap-1.5 rounded-xl border px-2 py-2 text-left transition active:scale-[0.98] sm:min-h-[92px] sm:px-2.5 ${
                    hState.unlocked
                      ? attentionCount > 0
                        ? 'border-amber-400/75 bg-slate-900/95 hover:border-amber-300'
                        : 'border-slate-700/85 bg-slate-900/90 hover:border-emerald-400/70'
                      : affordable
                        ? 'border-emerald-500/45 bg-slate-950/85 hover:border-emerald-400'
                        : 'border-slate-800/70 bg-slate-950/65 opacity-75 hover:opacity-95'
                  }`}
                >
                  {/* Badge de atención (desbloqueado) o urgentes (bloqueado) */}
                  {hState.unlocked && attentionCount > 0 && (
                    <span
                      className="absolute top-1 right-1 rounded border border-amber-400/80 bg-slate-950 px-1 py-0.5 text-[9px] leading-none font-extrabold text-amber-300"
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

                  {/* Fila 1: Icono de tipo + Nombre */}
                  <div className="flex items-center gap-1.5 pr-4">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                      style={{ backgroundColor: `${habitat.accentColor}2b` }}
                    >
                      <TypeIcon type={habitat.type} size={16} />
                    </span>
                    <span className="truncate text-[11px] font-extrabold text-white sm:text-xs">
                      {habitat.type}
                    </span>
                  </div>

                  {hState.unlocked ? (
                    <>
                      {/* Fila 2: Barra fina de ocupación + X/Y */}
                      <div className="flex items-center gap-1.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-all ${
                              isFull
                                ? 'bg-amber-400'
                                : occupied > 0
                                  ? 'bg-emerald-400'
                                  : 'bg-slate-700'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[10px] font-bold ${
                            isFull
                              ? 'text-amber-300'
                              : occupied > 0
                                ? 'text-slate-200'
                                : 'text-slate-500'
                          }`}
                        >
                          {occupied}/{capacity}
                        </span>
                      </div>

                      {/* Fila 3: Mini-sprites de cría (altura fija h-6 en todas las tarjetas) */}
                      <div className="flex h-6 items-center justify-between gap-1">
                        {activeZones.length > 0 ? (
                          <>
                            {/* Móvil: hasta 3 mini-sprites + +N */}
                            <div className="flex items-center sm:hidden">
                              <div className="flex items-center -space-x-1.5">
                                {mobileSprites.map((entry) => {
                                  const sp = entry.status.displaySpecies;
                                  if (!sp) return null;
                                  const hasEgg = (breedingSummary?.eggsByZoneId.get(entry.zone.id) ?? 0) > 0;
                                  return (
                                    <span
                                      key={entry.zone.id}
                                      className={`relative flex h-6 w-6 items-center justify-center rounded-full border bg-slate-950/90 ${
                                        entry.bucket === 'attention'
                                          ? 'border-amber-400'
                                          : hasEgg
                                            ? 'border-sky-400/80'
                                            : 'border-slate-700'
                                      }`}
                                      title={sp.name}
                                    >
                                      <PokemonSprite slug={sp.slug} name={sp.name} size={20} />
                                    </span>
                                  );
                                })}
                              </div>
                              {mobileOverflow > 0 && (
                                <span className="ml-1 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-bold text-slate-300">
                                  +{mobileOverflow}
                                </span>
                              )}
                            </div>

                            {/* Tablet/PC: hasta 5 mini-sprites + +N */}
                            <div className="hidden items-center sm:flex">
                              <div className="flex items-center -space-x-1.5">
                                {desktopSprites.map((entry) => {
                                  const sp = entry.status.displaySpecies;
                                  if (!sp) return null;
                                  const hasEgg = (breedingSummary?.eggsByZoneId.get(entry.zone.id) ?? 0) > 0;
                                  return (
                                    <span
                                      key={entry.zone.id}
                                      className={`relative flex h-6 w-6 items-center justify-center rounded-full border bg-slate-950/90 ${
                                        entry.bucket === 'attention'
                                          ? 'border-amber-400'
                                          : hasEgg
                                            ? 'border-sky-400/80'
                                            : 'border-slate-700'
                                      }`}
                                      title={sp.name}
                                    >
                                      <PokemonSprite slug={sp.slug} name={sp.name} size={20} />
                                    </span>
                                  );
                                })}
                              </div>
                              {desktopOverflow > 0 && (
                                <span className="ml-1 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-bold text-slate-300">
                                  +{desktopOverflow}
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="truncate font-mono text-[10px] text-slate-500">
                            0/{breedingSummary?.totalZones ?? 1} cría
                          </span>
                        )}

                        {breedingSummary && breedingSummary.incubatingCount > 0 && (
                          <span
                            className="shrink-0 text-[10px] leading-none"
                            title={`${breedingSummary.incubatingCount} huevo(s) incubando`}
                          >
                            🥚
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-10 flex-col justify-end">
                      <div
                        className={`truncate font-mono text-[10px] font-bold ${
                          affordable ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        🔒 {formatMoneyCompact(nextUnlockCost)}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // VISTA 2: DETALLE DEL HÁBITAT SELECCIONADO (ancho completo)
  // =========================================================================
  return (
    <section className="space-y-3 sm:space-y-4">
      {/* Barra superior compacta de retorno al Hub y salto rápido ◀ ▶ */}
      {!selectedBreedingZone && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReturnToHub}
            className="hgss-btn hgss-btn-steel flex min-h-10 items-center gap-1.5 px-3 text-xs font-extrabold"
          >
            <span aria-hidden="true">←</span>
            <span>Hábitats</span>
          </button>

          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${selectedConfig.accentColor}28` }}
            >
              <TypeIcon type={selectedConfig.type} size={18} />
            </span>
            <span className="truncate text-sm font-extrabold text-white">
              {selectedConfig.type}
            </span>
            {!selectedState.unlocked && (
              <span className="text-xs text-slate-400" aria-label="Bloqueado">
                🔒
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={cyclePoolIds.length < 2}
              onClick={() => handleCycleHabitat(-1)}
              aria-label="Hábitat anterior"
              className="hgss-btn hgss-btn-steel flex min-h-10 min-w-10 items-center justify-center text-xs font-extrabold disabled:opacity-35"
            >
              ◀
            </button>
            <button
              type="button"
              disabled={cyclePoolIds.length < 2}
              onClick={() => handleCycleHabitat(1)}
              aria-label="Siguiente hábitat"
              className="hgss-btn hgss-btn-steel flex min-h-10 min-w-10 items-center justify-center text-xs font-extrabold disabled:opacity-35"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {selectedState.unlocked ? (
        <div className="space-y-3 sm:space-y-4">
          {selectedBreedingZone ? (
            <BreedingZoneDetail
              habitatId={selectedHabitatId}
              zone={selectedBreedingZone}
              state={state}
              store={store}
              hasActiveExpedition={hasActiveExpedition}
              onStartMateSearch={onStartMateSearch}
              onGoToActiveExpedition={onGoToActiveExpedition}
              onBack={() => setSelectedBreedingZoneId(null)}
            />
          ) : (
            <>
              <HabitatScene
                habitat={selectedConfig}
                level={selectedState.level}
                capacity={selectedState.capacity}
                pokemonList={housedPokemon}
                canUpgrade={upgradeCost !== null}
                canAffordUpgrade={canAffordUpgrade}
                onOpenUpgrade={() => setActiveModal('upgrade')}
                onSelectPokemon={(mon) => {
                  onInspectFamily(getPokemonGroupId(mon));
                }}
              />

              {/* 4 ventanas métricas interactivas del hábitat */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setActiveModal('occupancy')}
                  className="hgss-plate group flex flex-col items-start justify-between p-3 text-left transition hover:border-emerald-400/70 active:scale-[0.99]"
                >
                  <div className="flex w-full items-center justify-between gap-1 text-[11px] text-slate-400">
                    <span>Ocupación</span>
                    <span className="text-slate-500 transition group-hover:text-emerald-300">›</span>
                  </div>
                  <div
                    className={`mt-0.5 text-sm font-bold ${
                      selectedState.pokemonUids.length >= selectedState.capacity
                        ? 'text-amber-300'
                        : 'text-white'
                    }`}
                  >
                    {selectedState.pokemonUids.length} / {selectedState.capacity}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('variety')}
                  className="hgss-plate group flex flex-col items-start justify-between p-3 text-left transition hover:border-sky-400/70 active:scale-[0.99]"
                >
                  <div className="flex w-full items-center justify-between gap-1 text-[11px] text-slate-400">
                    <span>Variedad</span>
                    <span className="text-slate-500 transition group-hover:text-sky-300">›</span>
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-sky-300">
                    {selectedMetrics.uniqueSpeciesCount}{' '}
                    {selectedMetrics.uniqueSpeciesCount === 1 ? 'especie' : 'especies'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('specials')}
                  className="hgss-plate group flex flex-col items-start justify-between p-3 text-left transition hover:border-fuchsia-400/70 active:scale-[0.99]"
                >
                  <div className="flex w-full items-center justify-between gap-1 text-[11px] text-slate-400">
                    <span>Especiales</span>
                    <span className="text-slate-500 transition group-hover:text-fuchsia-300">›</span>
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-amber-300">
                    ✨ {selectedMetrics.shinyCount} · ♛ {selectedMetrics.legendaryCount}
                    {perfectCount > 0 && (
                      <span className="text-amber-200"> · ⭐ {perfectCount}</span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('captures')}
                  className="hgss-plate group flex flex-col items-start justify-between p-3 text-left transition hover:border-emerald-400/70 active:scale-[0.99]"
                >
                  <div className="flex w-full items-center justify-between gap-1 text-[11px] text-slate-400">
                    <span>Capturas (10)</span>
                    <span className="text-slate-500 transition group-hover:text-emerald-300">›</span>
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-bold ${
                      last10CapturesCount > 0 ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {last10CapturesCount > 0 ? `+${formatMoneyCompact(last10CapturesMoney)}` : '0 ₽'}
                  </div>
                </button>
              </div>

              {/* Zonas de Cría directamente integradas en la vista principal del hábitat */}
              <HabitatBreedingPanel
                key={selectedHabitatId}
                habitatId={selectedHabitatId}
                state={state}
                store={store}
                onSelectZone={(zoneId) => setSelectedBreedingZoneId(zoneId)}
              />

              {/* Modales de detalle del hábitat */}
              {activeModal === 'upgrade' && (
                <HabitatUpgradeModal
                  habitatConfig={selectedConfig}
                  habitatState={selectedState}
                  money={state.money}
                  onUpgrade={() => store.upgradeHabitat(selectedHabitatId)}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'occupancy' && (
                <HabitatOccupancyModal
                  state={state}
                  store={store}
                  habitatConfig={selectedConfig}
                  habitatState={selectedState}
                  housedPokemon={housedPokemon}
                  compatibleAvailable={compatibleAvailable}
                  onInspectFamily={onInspectFamily}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'variety' && (
                <HabitatVarietyModal
                  habitatConfig={selectedConfig}
                  habitatState={selectedState}
                  housedPokemon={housedPokemon}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'specials' && (
                <HabitatSpecialsModal
                  state={state}
                  store={store}
                  habitatConfig={selectedConfig}
                  habitatState={selectedState}
                  housedPokemon={housedPokemon}
                  onInspectFamily={onInspectFamily}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'captures' && (
                <HabitatCapturesModal
                  habitatConfig={selectedConfig}
                  habitatState={selectedState}
                  housedPokemon={housedPokemon}
                  onClose={() => setActiveModal(null)}
                />
              )}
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
                  <h3 className="text-lg font-bold text-white">{selectedHabitatName}</h3>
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
    </section>
  );
}
