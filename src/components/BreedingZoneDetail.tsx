import { useEffect, useMemo, useRef, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById, type BreedingShopItem } from '../data/items';
import { NATURE_MODIFIERS } from '../data/natures';
import { isEffectiveFinalStage } from '../data/regions';
import { getSpeciesById, isBabySpecies } from '../data/speciesCatalog';
import {
  comparePokemonQualityForZoneDesc,
  evaluateBreedingTargetMatch,
  evaluateBreedingZoneStatus,
  findBreedingZone,
  findMateSearchInfoForGroup,
  findSupplyTargetForSource,
  getAvailableItemCount,
  getBreederReplacementInfo,
  getBreedingTargetsForPokemon,
  getBreedingZoneEggs,
  getCompatibleHabitatIds,
  getLineTrainingAndTeamCounts,
  getOwnedItemCount,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getPokemonHabitatProtectionReason,
  getSpeciesEvolutionGuide,
  getStarterExpeditionPasses,
  getUnlockedItems,
  getZoneBreedingTargets,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneEvolutionPreview,
  getZoneMissingEvolutionItemWarning,
  isPerfectPokemon,
  isPokemonInBattleTeam,
  isPokemonProtectedFromHabitat,
  isSpeciesCompatibleWithHabitat,
  MATE_SEARCH_PE_COST,
  MAX_BACKLOG_PER_GROUP,
  resolveEffectiveZoneSettings,
  type PokemonExposureWarning,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import {
  type BreedingZoneItemId,
  type BreedingZoneState,
  type HabitatId,
  type PokemonInstance,
  type SaveState,
} from '../types';
import { formatMoney } from '../utils/formatters';
import { BreedingZoneScene } from './BreedingZoneScene';
import { ConfirmBreederToTeamModal } from './ConfirmBreederToTeamModal';
import { ConfirmTeamToBreedingModal } from './ConfirmTeamToBreedingModal';
import { ItemIcon } from './ItemIcon';
import { NatureInfoBadge } from './NatureInfoBadge';
import { NaturePickerModal } from './NaturePickerModal';
import { BattleTeamIcon, FavoriteHeartIcon } from './PixelIcons';
import { PokemonDetailModal } from './PokemonDetailModal';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface BreedingZoneDetailProps {
  habitatId: HabitatId;
  zone: BreedingZoneState;
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onBack: () => void;
}

const IV_LABELS: ReadonlyArray<{ key: keyof PokemonInstance['ivs']; label: string }> = [
  { key: 'hp', label: 'PS' },
  { key: 'atk', label: 'Atq' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'AtE' },
  { key: 'spd', label: 'DfE' },
  { key: 'spe', label: 'Vel' },
];

function IvGrid({ ivs, compact = false }: { ivs: PokemonInstance['ivs']; compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? 'mt-1 grid grid-cols-3 gap-1 font-mono text-[10px] sm:grid-cols-6'
          : 'mt-1 grid grid-cols-6 gap-1 text-center font-mono text-[10px]'
      }
    >
      {IV_LABELS.map(({ key, label }) => {
        const val = ivs[key];
        const tone =
          val === 31
            ? 'border-amber-400/50 bg-amber-500/15 font-bold text-amber-300'
            : val >= 25
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : val <= 8
                ? 'border-rose-500/20 bg-rose-500/10 text-rose-300'
                : 'border-slate-800 bg-slate-900/80 text-slate-300';
        return (
          <div
            key={key}
            className={
              compact
                ? `flex items-center justify-between rounded border px-1 py-0.5 sm:flex-col sm:justify-center sm:text-center ${tone}`
                : `rounded border px-1 py-0.5 ${tone}`
            }
          >
            <span className="font-sans text-[8px] uppercase opacity-75">{label}</span>
            <span className="leading-none">{val}</span>
          </div>
        );
      })}
    </div>
  );
}

interface ZoneItemDropdownProps {
  ariaLabel: string;
  placeholder: string;
  items: BreedingShopItem[];
  equippedItemId: BreedingZoneItemId | null;
  equippedItem: BreedingShopItem | undefined;
  state: SaveState;
  align?: 'left' | 'right';
  onSelect: (itemId: BreedingZoneItemId | null) => void;
}

function ZoneItemDropdown({
  ariaLabel,
  placeholder,
  items,
  equippedItemId,
  equippedItem,
  state,
  align = 'left',
  onSelect,
}: ZoneItemDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDisabled = items.length === 0 && !equippedItemId;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={isDisabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-9 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2 text-left text-[11px] font-semibold transition hover:border-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-50 ${
          equippedItem ? 'text-white' : 'text-slate-400'
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {equippedItem ? (
            <>
              <ItemIcon itemId={equippedItem.id} size={16} />
              <span className="truncate">{equippedItem.name}</span>
            </>
          ) : (
            <span className="truncate">{placeholder}</span>
          )}
        </span>
        <span className="shrink-0 text-[9px] text-slate-400" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-30 mt-1.5 max-h-64 w-[min(272px,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-2xl sm:w-full sm:min-w-[260px] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <button
            type="button"
            role="option"
            aria-selected={equippedItemId === null}
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
            className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs transition ${
              equippedItemId === null
                ? 'bg-emerald-500/20 font-bold text-emerald-200'
                : 'text-slate-300 hover:bg-slate-800/80'
            }`}
          >
            <span>Ninguno</span>
          </button>

          {items.map((item) => {
            const owned = getOwnedItemCount(state, item.id);
            const available = getAvailableItemCount(state, item.id);
            const isEquippedHere = equippedItemId === item.id;
            const optionDisabled = !isEquippedHere && available <= 0;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isEquippedHere}
                disabled={optionDisabled}
                onClick={() => {
                  onSelect(item.id);
                  setOpen(false);
                }}
                className={`flex min-h-10 w-full flex-col gap-0.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  isEquippedHere
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-white hover:bg-slate-800/80'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 font-semibold">
                    <ItemIcon itemId={item.id} size={18} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {available}/{owned}
                    {isEquippedHere ? ' · Equipado' : optionDisabled ? ' · En uso' : ''}
                  </span>
                </div>
                <span className="pl-6 text-[10px] leading-snug text-slate-400">
                  {item.shortEffect}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BreedingZoneDetail({
  habitatId,
  zone,
  state,
  store,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onBack,
}: BreedingZoneDetailProps) {
  useEffect(() => {
    store.reconcileBreedingZone(habitatId, zone.id);
    return () => {
      store.reconcileBreedingZone(habitatId, zone.id);
    };
  }, [habitatId, store, zone.id]);

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [abilitiesModalOpen, setAbilitiesModalOpen] = useState(false);
  const [naturePickerOpen, setNaturePickerOpen] = useState(false);
  const [configDrawerZoneId, setConfigDrawerZoneId] = useState<string | null>(null);
  const [slotPickerTarget, setSlotPickerTarget] = useState<'M' | 'F' | 'any' | 'queue' | null>(null);
  const [pendingBreederToTeamUid, setPendingBreederToTeamUid] = useState<string | null>(null);
  const [pendingTeamToBreeding, setPendingTeamToBreeding] = useState<{
    pokemonUid: string;
    role: 'breeder' | 'queue';
    destinationLabel: string;
  } | null>(null);
  const [actionMenuTarget, setActionMenuTarget] = useState<{
    uid: string;
    role: 'breeder' | 'queue';
    isDittoSlot?: boolean;
    showMateSearch?: boolean;
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    uid: string;
    role: 'breeder' | 'queue';
    isDittoSlot?: boolean;
    showMateSearch?: boolean;
  } | null>(null);
  const configDrawerOpen = configDrawerZoneId === zone.id;
  const [moveZonePokemonUid, setMoveZonePokemonUid] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    uid: string;
    action: 'habitat' | 'release';
    targetHabitatId?: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);
  const [pendingEggsDecision, setPendingEggsDecision] = useState<
    | { kind: 'clear_zone' }
    | { kind: 'move_to_pc'; uid: string }
    | { kind: 'move_to_habitat'; uid: string; targetHabitatId: HabitatId }
    | { kind: 'release'; uid: string }
    | {
        kind: 'move_to_other_zone';
        uid: string;
        targetHabitatId: HabitatId;
        targetZoneId: string;
        role: 'breeder' | 'queue';
      }
    | null
  >(null);

  const habitatConfig = HABITAT_MAP[habitatId];
  const { settings: effectiveSettings, source: effectiveSettingsSource } = useMemo(
    () => resolveEffectiveZoneSettings(state, habitatId, zone),
    [state, habitatId, zone],
  );
  const status = useMemo(
    () => evaluateBreedingZoneStatus(state, habitatId, zone),
    [state, habitatId, zone],
  );
  const zoneEggs = useMemo(
    () => getBreedingZoneEggs(state, zone.id),
    [state, zone.id],
  );

  const displaySpecies = status.displaySpecies;
  const groupSpecies = zone.groupId !== null ? getSpeciesById(zone.groupId) : undefined;

  const unlockedEvolutionItems = useMemo(
    () =>
      getUnlockedItems(state)
        .map((id) => getBreedingItemById(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item && item.category === 'evolution')),
    [state],
  );
  const unlockedSpecialItems = useMemo(
    () =>
      getUnlockedItems(state)
        .map((id) => getBreedingItemById(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item && item.category === 'special')),
    [state],
  );
  const equippedEvolutionItemId = getZoneEquippedEvolutionItemId(zone);
  const equippedSpecialItemId = getZoneEquippedSpecialItemId(zone);
  const equippedEvolutionItem = getBreedingItemById(equippedEvolutionItemId);
  const equippedSpecialItem = getBreedingItemById(equippedSpecialItemId);

  const missingEvoItemWarning = useMemo(
    () => getZoneMissingEvolutionItemWarning(zone, habitatId),
    [zone, habitatId],
  );

  // Organización de slots fijos: ♂ izquierda / ♀ derecha (Ditto ocupa el hueco contrario)
  const { leftBreeder, rightBreeder, dittoIsLeft, dittoIsRight } = useMemo(() => {
    const breeders = status.breeders;
    const male = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'M') ?? null;
    const female = breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === 'F') ?? null;
    const genderless =
      breeders.find((b) => !getSpeciesById(b.speciesId)?.isDitto && b.gender === null) ?? null;
    const ditto = breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto) ?? null;

    if (genderless) {
      return {
        leftBreeder: genderless,
        rightBreeder: ditto,
        dittoIsLeft: false,
        dittoIsRight: Boolean(ditto),
      };
    }
    if (male && female) {
      return { leftBreeder: male, rightBreeder: female, dittoIsLeft: false, dittoIsRight: false };
    }
    if (male && ditto) {
      return { leftBreeder: male, rightBreeder: ditto, dittoIsLeft: false, dittoIsRight: true };
    }
    if (female && ditto) {
      return { leftBreeder: ditto, rightBreeder: female, dittoIsLeft: true, dittoIsRight: false };
    }
    if (male) {
      return { leftBreeder: male, rightBreeder: null, dittoIsLeft: false, dittoIsRight: false };
    }
    if (female) {
      return { leftBreeder: null, rightBreeder: female, dittoIsLeft: false, dittoIsRight: false };
    }
    if (ditto) {
      return { leftBreeder: null, rightBreeder: ditto, dittoIsLeft: false, dittoIsRight: true };
    }
    return { leftBreeder: null, rightBreeder: null, dittoIsLeft: false, dittoIsRight: false };
  }, [status.breeders]);

  // Candidatos compatibles en cola + PC para el selector de slot o cola
  const pcAndQueueCandidates = useMemo(() => {
    if (zone.groupId === null) return [];
    const zoneSp = getSpeciesById(zone.groupId);
    const inBreeders = new Set(zone.breederUids);
    return state.pokemon.filter((p) => {
      if (inBreeders.has(p.uid)) return false;
      if (
        p.location !== 'pc' &&
        p.location !== 'training' &&
        !(p.location === 'evaluation' && p.breedingZoneId === zone.id)
      ) {
        return false;
      }
      const sp = getSpeciesById(p.speciesId);
      if (!sp) return false;
      if (sp.isDitto) return slotPickerTarget !== 'queue';
      const pGroup = getPokemonGroupId(p);
      if (pGroup === zone.groupId) return true;
      if (zoneSp && sp.baseStageId === zoneSp.baseStageId) return true;
      return false;
    });
  }, [state.pokemon, zone.groupId, zone.breederUids, zone.id, slotPickerTarget]);

  const zoneTargets = useMemo(() => getZoneBreedingTargets(zone, habitatId), [zone, habitatId]);
  const targetAbilities = zoneTargets.targetSpecies?.abilities ?? [];

  const filteredCandidates = useMemo(() => {
    return pcAndQueueCandidates
      .filter((p) => {
        const sp = getSpeciesById(p.speciesId);
        if (!sp) return false;
        if (slotPickerTarget === 'queue') {
          return (p.location === 'pc' || p.location === 'training') && !sp.isDitto;
        }
        if (slotPickerTarget === 'M') {
          return p.gender === 'M' || sp.isDitto;
        }
        if (slotPickerTarget === 'F') {
          return p.gender === 'F' || sp.isDitto;
        }
        return true;
      })
      .sort((a, b) => comparePokemonQualityForZoneDesc(a, b, zoneTargets));
  }, [pcAndQueueCandidates, slotPickerTarget, zoneTargets]);

  // Búsqueda de pareja (💞 Buscar pareja arriba)
  const missingGenderForSearch: 'M' | 'F' | null = useMemo(() => {
    if (!groupSpecies || !groupSpecies.hasGender || groupSpecies.isDitto || groupSpecies.isLegendary) {
      return null;
    }
    if (leftBreeder && !dittoIsLeft && (!rightBreeder || dittoIsRight)) return 'F';
    if (rightBreeder && !dittoIsRight && (!leftBreeder || dittoIsLeft)) return 'M';
    return null;
  }, [groupSpecies, leftBreeder, rightBreeder, dittoIsLeft, dittoIsRight]);

  const mateSearchInfo = useMemo(() => {
    if (!missingGenderForSearch || zone.groupId === null) return null;
    const info = findMateSearchInfoForGroup(state, zone.groupId);
    if (!info) return null;
    return {
      zone: info.zone,
      gender: missingGenderForSearch,
      targetWildSpeciesIds: info.targetWildSpeciesIds,
      passes: getStarterExpeditionPasses(state),
    };
  }, [missingGenderForSearch, state, zone.groupId]);

  const resolveTargetHabitatForPokemon = (mon: PokemonInstance): HabitatId | null => {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp || sp.isDitto) return null;
    if (
      state.habitats[habitatId]?.unlocked &&
      isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId)
    ) {
      return habitatId;
    }
    return getCompatibleHabitatIds(sp).find((hId) => state.habitats[hId]?.unlocked) ?? null;
  };

  const willEmptyZoneWithEggs = (removingUid: string): boolean => {
    if (zoneEggs.length === 0) return false;
    const remainingBreeders = status.breeders.filter((b) => b.uid !== removingUid);
    const remainingQueue = status.queue.filter((q) => q.uid !== removingUid);
    const remainingCandidate =
      status.teamCandidate && status.teamCandidate.uid !== removingUid
        ? status.teamCandidate
        : null;
    const effectiveRemainingBreeders =
      remainingBreeders.length === 1 &&
      getSpeciesById(remainingBreeders[0].speciesId)?.isDitto
        ? []
        : remainingBreeders;
    return (
      effectiveRemainingBreeders.length === 0 &&
      remainingQueue.length === 0 &&
      remainingCandidate === null
    );
  };

  const executeEggsDecision = (
    decision: NonNullable<typeof pendingEggsDecision>,
    discardEggs: boolean,
  ) => {
    setPendingEggsDecision(null);
    if (decision.kind === 'clear_zone') {
      store.clearBreedingZone(habitatId, zone.id, { discardEggs });
      setOptionsOpen(false);
      if (discardEggs) {
        onBack();
      }
      return;
    }

    let ok = false;
    if (decision.kind === 'move_to_pc') {
      ok = store.moveToPc(decision.uid);
    } else if (decision.kind === 'move_to_habitat') {
      ok = store.assignToHabitat(decision.uid, decision.targetHabitatId);
    } else if (decision.kind === 'release') {
      ok = store.releasePokemon(decision.uid);
    } else if (decision.kind === 'move_to_other_zone') {
      ok = store.assignPokemonToBreedingZone(
        decision.targetHabitatId,
        decision.targetZoneId,
        decision.uid,
        decision.role,
      );
    }

    if (ok && discardEggs) {
      store.clearBreedingZone(habitatId, zone.id, { discardEggs: true });
      onBack();
    }
  };

  const handleRequestHouseOrRelease = (
    uid: string,
    action: 'habitat' | 'release',
    targetHabitatId?: HabitatId,
  ) => {
    const destHabitatId = targetHabitatId ?? habitatId;
    const warning = getPokemonExposureWarning(state, uid, action);
    if (warning) {
      setConfirmAction({ uid, action, targetHabitatId: destHabitatId, warning });
      return;
    }
    if (willEmptyZoneWithEggs(uid)) {
      setPendingEggsDecision(
        action === 'habitat'
          ? { kind: 'move_to_habitat', uid, targetHabitatId: destHabitatId }
          : { kind: 'release', uid },
      );
      return;
    }
    if (action === 'habitat') {
      store.assignToHabitat(uid, destHabitatId);
    } else {
      store.releasePokemon(uid);
    }
  };

  const moveZonePokemon = useMemo(
    () => (moveZonePokemonUid ? state.pokemon.find((p) => p.uid === moveZonePokemonUid) ?? null : null),
    [moveZonePokemonUid, state.pokemon],
  );
  const moveZoneTargets = useMemo(
    () =>
      moveZonePokemon
        ? getBreedingTargetsForPokemon(state, moveZonePokemon, { excludeZoneId: zone.id })
        : [],
    [state, moveZonePokemon, zone.id],
  );

  const renderMateSearchButton = (fullWidth: boolean) => {
    if (!mateSearchInfo) return null;
    const genderSymbol = mateSearchInfo.gender === 'M' ? '♂' : '♀';
    return (
      <button
        type="button"
        onClick={() => {
          if (hasActiveExpedition) {
            onGoToActiveExpedition();
            return;
          }
          const useFreePass = mateSearchInfo.passes > 0;
          onStartMateSearch(mateSearchInfo.zone.id, {
            useFreePass,
            mateSearchBoost: {
              targetSpeciesIds: mateSearchInfo.targetWildSpeciesIds,
              targetGender: mateSearchInfo.gender,
              groupSpeciesId: zone.groupId ?? undefined,
            },
          });
        }}
        disabled={
          !hasActiveExpedition &&
          (state.specialPoints < MATE_SEARCH_PE_COST ||
            (mateSearchInfo.passes <= 0 && state.money < mateSearchInfo.zone.entryCost))
        }
        className={
          fullWidth
            ? 'min-h-10 w-full rounded-xl bg-pink-500/20 px-2.5 text-[11px] font-bold text-pink-200 ring-1 ring-pink-400/40 transition hover:bg-pink-500/30 disabled:opacity-40'
            : 'min-h-9 rounded-lg bg-pink-500/20 px-2.5 text-[11px] font-bold text-pink-200 ring-1 ring-pink-400/40 transition hover:bg-pink-500/30 disabled:opacity-40'
        }
        title={`Buscar ${genderSymbol} en ${mateSearchInfo.zone.name} (${MATE_SEARCH_PE_COST} PE)`}
      >
        💞 Buscar pareja {genderSymbol} ({MATE_SEARCH_PE_COST} PE)
      </button>
    );
  };

  const renderBreederSlot = (
    side: 'M' | 'F',
    mon: PokemonInstance | null,
    isDittoSlot: boolean,
  ) => {
    const isMaleSlot = side === 'M';
    const symbol = isMaleSlot ? '♂' : '♀';
    const slotUpgrade = isMaleSlot ? status.betterMaleCandidate : status.betterFemaleCandidate;
    const showMateSearchHere = Boolean(mateSearchInfo && mateSearchInfo.gender === side);

    if (!mon) {
      return (
        <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-2.5 text-center">
          <div className="flex w-full items-center justify-between text-[11px]">
            <span className={isMaleSlot ? 'font-bold text-sky-300' : 'font-bold text-pink-300'}>
              Slot {symbol}
            </span>
            <span className="text-[10px] text-slate-500">Vacío</span>
          </div>
          {displaySpecies ? (
            <div className="opacity-30 brightness-0 contrast-200">
              <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={42} />
            </div>
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-base text-slate-600">
              {symbol}
            </div>
          )}
          <div className="flex w-full flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setSlotPickerTarget(side)}
              className="min-h-9 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              + Asignar {symbol}
            </button>
            {showMateSearchHere && renderMateSearchButton(true)}
          </div>
        </div>
      );
    }

    const sp = getSpeciesById(mon.speciesId);
    if (!sp) return null;
    const isGrowing = isBabySpecies(sp.id);
    const targetMatch = evaluateBreedingTargetMatch(mon, zoneTargets);
    const monEvoPreview = getZoneEvolutionPreview(
      mon.speciesId,
      habitatId,
      equippedEvolutionItemId,
      state.discoveredSpeciesIds,
      mon.gender,
    );

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          setDetailTarget({
            uid: mon.uid,
            role: 'breeder',
            isDittoSlot,
            showMateSearch: showMateSearchHere,
          })
        }
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setDetailTarget({
              uid: mon.uid,
              role: 'breeder',
              isDittoSlot,
              showMateSearch: showMateSearchHere,
            });
          }
        }}
        className={`flex min-w-0 cursor-pointer flex-col justify-between gap-1.5 rounded-2xl border p-2 transition hover:border-emerald-400/50 sm:p-2.5 ${
          isDittoSlot
            ? 'border-fuchsia-500/40 bg-fuchsia-950/20'
            : 'border-slate-800 bg-slate-950/80'
        }`}
      >
        <div className="flex items-start justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={36} />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-bold text-white">
                <span className="truncate">{sp.name}</span>
                {isDittoSlot ? (
                  <span className="shrink-0 rounded bg-fuchsia-500/20 px-1 py-0.5 text-[8px] font-bold text-fuchsia-200">
                    🟣
                  </span>
                ) : (
                  <span className={`shrink-0 ${isMaleSlot ? 'text-sky-300' : 'text-pink-300'}`}>
                    {symbol}
                  </span>
                )}
                {mon.isFavorite && (
                  <span className="shrink-0" title="Favorito (protegido)">
                    <FavoriteHeartIcon size={12} filled />
                  </span>
                )}
                {isPokemonInBattleTeam(state, mon.uid) && (
                  <span className="shrink-0" title="En tu Equipo de Combate">
                    <BattleTeamIcon size={12} />
                  </span>
                )}
                {isPerfectPokemon(mon) && (
                  <span className="shrink-0" title="Perfecto (6×31 IVs)">
                    ⭐
                  </span>
                )}
                {mon.isShiny && <span className="shrink-0 text-amber-300">✨</span>}
              </div>
              <div className="text-[10px] font-semibold text-slate-400">Nv.{mon.level}</div>
            </div>
          </div>

          <button
            type="button"
            aria-label={`Acciones para ${sp.name}`}
            title="Mover / acciones"
            onClick={(e) => {
              e.stopPropagation();
              setActionMenuTarget({
                uid: mon.uid,
                role: 'breeder',
                isDittoSlot,
                showMateSearch: showMateSearchHere,
              });
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-sm font-bold text-slate-300 transition hover:border-emerald-400/60 hover:text-white"
          >
            ⋯
          </button>
        </div>

        <div className="space-y-0.5 text-[10px] leading-tight">
          <div
            className={`truncate ${
              targetMatch.matchesNature ? 'font-semibold text-emerald-300' : 'text-slate-300'
            }`}
          >
            <NatureInfoBadge
              nature={mon.nature}
              mintNature={mon.mintNature}
              matchesTarget={targetMatch.matchesNature}
              showShortInline
              className="text-inherit"
            />
          </div>
          <div
            className={`truncate ${
              targetMatch.matchesAbility ? 'font-semibold text-emerald-300' : 'text-slate-400'
            }`}
            title={getAbilityDescription(mon.ability) ?? undefined}
          >
            {targetMatch.matchesAbility ? '🎯 ' : ''}
            {mon.ability}
          </div>
          {monEvoPreview && (
            <div className="inline-flex max-w-full items-center gap-1 truncate rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
              ✨ → {monEvoPreview.isDiscovered ? monEvoPreview.targetName : '?'} (
              {monEvoPreview.source === 'item'
                ? monEvoPreview.itemName ?? 'Objeto'
                : habitatConfig.type}
              )
            </div>
          )}
        </div>

        <IvGrid ivs={mon.ivs} compact />

        {isGrowing &&
          (() => {
            const evoGuide = getSpeciesEvolutionGuide(
              mon.speciesId,
              state.discoveredSpeciesIds,
              state.seenSpeciesIds,
            );
            const activeZoneEvo = getZoneEvolutionPreview(
              mon.speciesId,
              habitatId,
              equippedEvolutionItemId,
              state.discoveredSpeciesIds,
              mon.gender,
            );
            const needsItemNotEquipped =
              evoGuide.length > 0 &&
              evoGuide.every((e) => e.methodKind === 'item') &&
              !activeZoneEvo;

            return (
              <div
                className={`space-y-1 rounded-lg border px-2 py-1 text-[9px] ${
                  needsItemNotEquipped
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                    : 'border-sky-500/30 bg-sky-500/10 text-sky-200'
                }`}
              >
                <div className="font-semibold">
                  {needsItemNotEquipped
                    ? '⚠️ Falta objeto evolutivo'
                    : '🌱 Creciendo (1× XP)'}
                </div>
                {evoGuide.length > 0 && (
                  <ul className="space-y-0.5 opacity-95">
                    {evoGuide.map((entry) => (
                      <li
                        key={`${mon.uid}-evo-${entry.targetSpeciesId}-${entry.methodLabel}`}
                        className="flex flex-wrap items-center justify-between gap-1"
                      >
                        <span className="truncate">
                          → <strong>{entry.isRevealed ? entry.targetName : '???'}</strong>
                        </span>
                        <span className="rounded bg-slate-950/60 px-1 py-0.5 font-semibold">
                          {entry.methodLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })()}

        {slotUpgrade && (
          <button
            type="button"
            onClick={() =>
              store.replaceBreederInBreedingZone(habitatId, zone.id, slotUpgrade.uid, mon.uid)
            }
            className="min-h-8 w-full truncate rounded-lg bg-amber-400 px-2 text-[10px] font-bold text-slate-950 hover:bg-amber-300"
            title={slotUpgrade.label}
          >
            🔄 {slotUpgrade.label}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {/* Cabecera superior en 1 sola línea */}
      <div className="flex flex-nowrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 px-2.5 py-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          title="Volver"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-base font-bold text-slate-200 hover:border-slate-500"
        >
          ←
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          {displaySpecies && (
            <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={36} />
          )}
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold leading-tight text-white">
              {displaySpecies?.name ?? 'Zona de Cría'}
            </h3>
            {displaySpecies && displaySpecies.types.length > 0 && (
              <div className="mt-0.5 flex items-center gap-1">
                {displaySpecies.types.map((t) => (
                  <TypeIcon key={t} type={t} size={15} decorative={false} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-label="Objetos y objetivos"
            aria-expanded={configDrawerOpen}
            title="Objetos y objetivos"
            onClick={() => setConfigDrawerZoneId((prev) => (prev === zone.id ? null : zone.id))}
            className={`relative flex h-11 w-11 items-center justify-center rounded-xl border bg-slate-950 text-base font-bold transition ${
              configDrawerOpen
                ? 'border-emerald-400 text-emerald-300'
                : equippedEvolutionItem ||
                    equippedSpecialItem ||
                    zoneTargets.targetNature ||
                    zoneTargets.targetAbility
                  ? 'border-emerald-500/50 text-emerald-200 hover:border-emerald-400'
                  : 'border-slate-700 text-slate-200 hover:border-emerald-400/60'
            }`}
          >
            {configDrawerOpen ? '−' : '+'}
            {(equippedEvolutionItem ||
              equippedSpecialItem ||
              zoneTargets.targetNature ||
              zoneTargets.targetAbility) &&
              !configDrawerOpen && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
              )}
          </button>
          <button
            type="button"
            aria-label="Opciones"
            title="Opciones"
            onClick={() => setOptionsOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-base text-slate-200 transition hover:border-emerald-400/60"
          >
            ⚙️
          </button>
        </div>
      </div>

      {/* Desplegable compacto de Objetos y Objetivos (abierto con + entre cabecera y escena) */}
      {configDrawerOpen && (
        <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/75 p-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <ZoneItemDropdown
              ariaLabel="Objeto evolutivo equipado en esta Zona de Cría"
              placeholder="Slot Evolutivo"
              items={unlockedEvolutionItems}
              equippedItemId={equippedEvolutionItemId}
              equippedItem={equippedEvolutionItem}
              state={state}
              align="left"
              onSelect={(itemId) =>
                store.setBreedingZoneEquippedItem(habitatId, zone.id, itemId, 'evolution')
              }
            />
            <ZoneItemDropdown
              ariaLabel="Objeto especial equipado en esta Zona de Cría"
              placeholder="Slot Especial"
              items={unlockedSpecialItems}
              equippedItemId={equippedSpecialItemId}
              equippedItem={equippedSpecialItem}
              state={state}
              align="right"
              onSelect={(itemId) =>
                store.setBreedingZoneEquippedItem(habitatId, zone.id, itemId, 'special')
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-label="Naturaleza objetivo de esta Zona de Cría"
              onClick={() => setNaturePickerOpen(true)}
              className={`flex h-9 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2 text-left text-[11px] font-semibold transition hover:border-emerald-400/70 focus:border-emerald-400 focus:outline-none ${
                zoneTargets.targetNature ? 'text-emerald-200' : 'text-slate-400'
              }`}
            >
              <span className="truncate">
                {zoneTargets.targetNature
                  ? `${zoneTargets.targetNature}${
                      NATURE_MODIFIERS[zoneTargets.targetNature]?.shortLabel
                        ? ` (${NATURE_MODIFIERS[zoneTargets.targetNature].shortLabel})`
                        : ''
                    }`
                  : 'Naturaleza'}
              </span>
              <span className="shrink-0 text-[10px] text-slate-500">▾</span>
            </button>

            <div className="flex min-w-0 items-center gap-1">
              <select
                aria-label="Habilidad objetivo de esta Zona de Cría"
                value={zoneTargets.targetAbility ?? ''}
                disabled={targetAbilities.length === 0}
                onChange={(e) =>
                  store.updateBreedingZoneTargets(habitatId, zone.id, {
                    targetAbility: e.target.value ? e.target.value : null,
                  })
                }
                className={`h-9 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 text-[11px] font-semibold focus:border-emerald-400 focus:outline-none disabled:opacity-50 ${
                  zoneTargets.targetAbility ? 'text-emerald-200' : 'text-slate-400'
                }`}
              >
                <option value="">
                  {zoneTargets.targetAbility ? 'Habilidad: Ninguna' : 'Habilidad'}
                </option>
                {targetAbilities.map((ab) => (
                  <option key={ab} value={ab} className="text-white">
                    {ab}
                  </option>
                ))}
              </select>
              {targetAbilities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAbilitiesModalOpen(true)}
                  aria-label="Ver descripciones de habilidades"
                  title="Ver descripciones de habilidades"
                  className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-xs font-bold text-slate-300 transition hover:border-emerald-400 hover:text-emerald-200"
                >
                  i
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Canvas visual compacto (1/4 pareja | separador | 3/4 rancho + 2 incubadoras) */}
      <BreedingZoneScene
        habitat={habitatConfig}
        breeders={status.breeders}
        queue={status.queue}
        eggs={zoneEggs}
        hasAffinity={status.affinityEstablished}
      />

      {/* Aviso si está activa la espera de última etapa evolutiva pero falta la piedra/objeto */}
      {effectiveSettings.autoRelease &&
        effectiveSettings.autoReleaseFinalStageOnly &&
        missingEvoItemWarning && (() => {
          const quickEquipItems = missingEvoItemWarning.requiredItemIds
            .map((itemId) => ({
              itemId,
              item: getBreedingItemById(itemId),
              available: getAvailableItemCount(state, itemId),
              owned: getOwnedItemCount(state, itemId),
            }))
            .filter((entry) => entry.item !== undefined);
          const availableToEquip = quickEquipItems.filter((entry) => entry.available > 0);

          return (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
              <div className="min-w-0 flex-1">
                <span>
                  ⚠️ <strong>Falta objeto evolutivo:</strong> {missingEvoItemWarning.message}
                </span>
                {availableToEquip.length === 0 && quickEquipItems.length > 0 && (
                  <p className="mt-1 text-[11px] text-amber-200/80">
                    {quickEquipItems.some((e) => e.owned > 0)
                      ? 'Todas tus unidades están en uso en otras Zonas de Cría (revisa Mochila o compra otra en 🏪 Tienda).'
                      : `Disponible en 🏪 Tienda (${quickEquipItems
                          .map((e) => `${e.item!.name}: ${formatMoney(e.item!.priceMoney)}`)
                          .join(' · ')}).`}
                  </p>
                )}
              </div>
              {availableToEquip.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableToEquip.map(({ itemId, item, available }) => (
                    <button
                      key={itemId}
                      type="button"
                      onClick={() =>
                        store.setBreedingZoneEquippedItem(
                          habitatId,
                          zone.id,
                          itemId,
                          'evolution',
                        )
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-[11px] font-extrabold text-slate-950 transition hover:bg-amber-300"
                      title={`Equipar ${item!.name} directamente desde la Mochila (${available} libre${available === 1 ? '' : 's'})`}
                    >
                      <ItemIcon itemId={itemId} size={16} />
                      <span>Equipar {item!.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

      {/* Aviso de pareja natural disponible para sustituir a Ditto */}
      {status.hasNaturalMateAvailable && status.naturalMateCandidateUid && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-fuchsia-400/40 bg-fuchsia-500/10 px-3.5 py-2.5 text-xs text-fuchsia-100">
          <span>
            💡 <strong>Pareja natural disponible:</strong> reemplaza a tu Ditto único para conservar
            Afinidad y criar 2,5× más rápido.
          </span>
          <button
            type="button"
            onClick={() => {
              const ditto = status.breeders.find((b) => getSpeciesById(b.speciesId)?.isDitto);
              if (ditto && status.naturalMateCandidateUid) {
                store.replaceBreederInBreedingZone(
                  habitatId,
                  zone.id,
                  status.naturalMateCandidateUid,
                  ditto.uid,
                );
              }
            }}
            className="min-h-9 rounded-xl bg-fuchsia-400 px-3 text-[11px] font-bold text-slate-950 hover:bg-fuchsia-300"
          >
            Reemplazar a Ditto
          </button>
        </div>
      )}

      {/* Enlace 1:1 de abastecimiento (recibiendo o enviando pareja) */}
      {zone.supplySource && (() => {
        const srcZone = findBreedingZone(
          state,
          zone.supplySource.habitatId,
          zone.supplySource.zoneId,
        );
        const srcSpecies = srcZone?.groupId ? getSpeciesById(srcZone.groupId) : null;
        const srcHabitatConfig = HABITAT_MAP[zone.supplySource.habitatId];
        const hasM = status.breeders.some((b) => b.gender === 'M');
        const hasF = status.breeders.some((b) => b.gender === 'F');
        const waitingLabel = !hasM && !hasF ? '♂ y ♀' : !hasM ? '♂' : !hasF ? '♀' : '';
        return (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-100">
            <span className="min-w-0 flex-1">
              🔗 <strong>Abastecimiento activo:</strong> esperando{' '}
              <strong>{waitingLabel || 'pareja'}</strong> desde{' '}
              <strong>{srcSpecies?.name ?? 'otra zona'}</strong> ({srcHabitatConfig.type}).
            </span>
            <button
              type="button"
              onClick={() => store.setBreedingZoneSupplySource(habitatId, zone.id, null)}
              className="min-h-8 shrink-0 rounded-lg border border-cyan-400/50 bg-slate-950/75 px-2.5 text-[10px] font-bold text-cyan-200 hover:border-cyan-300"
            >
              Desvincular
            </button>
          </div>
        );
      })()}
      {(() => {
        const supplyTarget = findSupplyTargetForSource(state, habitatId, zone.id);
        if (!supplyTarget) return null;
        const targetHabitatConfig = HABITAT_MAP[supplyTarget.habitatId];
        return (
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-3 py-1.5 text-[11px] font-semibold text-cyan-200">
            🔗 Abasteciendo pareja ({supplyTarget.zone.breederUids.length}/2) a{' '}
            <strong>{targetHabitatConfig.type}</strong>
          </div>
        );
      })()}

      {/* Aviso compacto de 1 línea solo cuando la puesta está pausada por bloqueo */}
      {status.pauseReason !== null && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
          {status.pauseReason === 'incubators_full'
            ? '🥚 Pausado: incubadoras llenas'
            : status.pauseReason === 'waiting_evolution'
              ? '⏳ Pausado: rancho lleno esperando evolución'
              : `⏸️ Pausado: rancho lleno (${MAX_BACKLOG_PER_GROUP}/${MAX_BACKLOG_PER_GROUP})`}
        </div>
      )}

      {/* 1. Pareja de Cría (siempre en 2 columnas: ♂ izquierda / ♀ derecha) */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-400">
          Pareja de Cría ({status.breeders.length}/2)
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {renderBreederSlot('M', leftBreeder, dittoIsLeft)}
          {renderBreederSlot('F', rightBreeder, dittoIsRight)}
        </div>
      </div>

      {/* 1b. Slot dedicado: Mejor candidato guardado para Equipo (oculto si no está activado) */}
      {effectiveSettings.reserveBestForTeam && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-300">
              <BattleTeamIcon size={13} />
              <span>Mejor guardado para Equipo</span>
            </h4>
            <span className="text-[10px] font-semibold text-slate-400">
              {effectiveSettings.prioritizeTeamOverBreeders
                ? 'Prioridad sobre padres'
                : '3.º mejor tras padres'}
            </span>
          </div>

          {status.teamCandidate ? (() => {
            const cand = status.teamCandidate;
            const candSp = getSpeciesById(cand.speciesId);
            if (!candSp) return null;
            return (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setDetailTarget({ uid: cand.uid, role: 'queue' })}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setDetailTarget({ uid: cand.uid, role: 'queue' });
                  }
                }}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/50 bg-sky-950/25 p-2.5 transition hover:border-sky-300"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite
                    slug={candSp.slug}
                    name={candSp.name}
                    isShiny={cand.isShiny}
                    size={40}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-bold text-white">
                      <span className="truncate">{candSp.name}</span>
                      {cand.gender && (
                        <span className={cand.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                          {cand.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                      {isPerfectPokemon(cand) && <span className="text-[11px]">⭐</span>}
                      {cand.isShiny && <span className="text-[11px] text-amber-300">✨</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                      <span className="font-mono font-bold text-emerald-300">Nv.{cand.level}</span>
                      <span>·</span>
                      <NatureInfoBadge
                        nature={cand.nature}
                        mintNature={cand.mintNature}
                        showShortInline
                        className="text-slate-200"
                      />
                      <span>· {cand.ability}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1">
                      {IV_LABELS.map(({ key, label }) => {
                        const val = cand.ivs[key];
                        return (
                          <span
                            key={key}
                            className={`rounded border px-1 py-0.5 text-center font-mono text-[9px] leading-none ${
                              val === 31
                                ? 'border-amber-400/50 bg-amber-400/15 font-bold text-amber-300'
                                : val >= 25
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                  : 'border-slate-800 bg-slate-950/70 text-slate-400'
                            }`}
                          >
                            {label}:{val}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      store.assignPokemonToLevelTraining(cand.uid);
                    }}
                    className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    Entrenar
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      store.addPokemonToBattleTeam(cand.uid);
                    }}
                    className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    + Equipo
                  </button>
                </div>
              </div>
            );
          })() : (
            <div className="rounded-2xl border border-dashed border-sky-500/35 bg-sky-950/10 px-3 py-2.5 text-center text-[11px] text-slate-400">
              Esperando la mejor cría para reservarla aquí automáticamente…
            </div>
          )}
        </div>
      )}

      {/* 2. Rancho (hasta 4 Pokémon en cuadrícula 2×2 creciendo a 0,1× XP) */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-400">
          Rancho ({status.queue.length}/{MAX_BACKLOG_PER_GROUP})
        </h4>

        <div className="grid grid-cols-2 gap-2">
          {status.queue.map((mon) => {
            const sp = getSpeciesById(mon.speciesId);
            if (!sp) return null;
            const canEnterHabitat = isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId);
            const upgrade = status.candidateUpgrades[mon.uid];
            const exposureWarning = getPokemonExposureWarning(state, mon.uid, 'habitat');
            const queueTargetMatch = evaluateBreedingTargetMatch(mon, zoneTargets);
            const queueEvoPreview = getZoneEvolutionPreview(
              mon.speciesId,
              habitatId,
              equippedEvolutionItemId,
              state.discoveredSpeciesIds,
              mon.gender,
            );
            return (
              <div
                key={mon.uid}
                role="button"
                tabIndex={0}
                onClick={() => setDetailTarget({ uid: mon.uid, role: 'queue' })}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setDetailTarget({ uid: mon.uid, role: 'queue' });
                  }
                }}
                className={`flex min-w-0 cursor-pointer flex-col justify-between gap-1.5 rounded-2xl border p-2 transition hover:border-emerald-400/50 sm:p-2.5 ${
                  upgrade
                    ? 'border-amber-400/50 bg-slate-950/90'
                    : 'border-slate-800 bg-slate-950/80'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={36} />
                    <div className="min-w-0">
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
                        {mon.isFavorite && (
                          <span className="shrink-0" title="Favorito (protegido)">
                            <FavoriteHeartIcon size={12} filled />
                          </span>
                        )}
                        {isPokemonInBattleTeam(state, mon.uid) && (
                          <span className="shrink-0" title="En tu Equipo de Combate">
                            <BattleTeamIcon size={12} />
                          </span>
                        )}
                        {isPerfectPokemon(mon) && (
                          <span className="shrink-0" title="Perfecto (6×31 IVs)">
                            ⭐
                          </span>
                        )}
                        {mon.isShiny && <span className="shrink-0 text-amber-300">✨</span>}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400">Nv.{mon.level}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Acciones para ${sp.name}`}
                    title="Mover / acciones"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActionMenuTarget({ uid: mon.uid, role: 'queue' });
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-sm font-bold text-slate-300 transition hover:border-emerald-400/60 hover:text-white"
                  >
                    ⋯
                  </button>
                </div>

                <div className="space-y-0.5 text-[10px] leading-tight">
                  <div
                    className={`truncate ${
                      queueTargetMatch.matchesNature
                        ? 'font-semibold text-emerald-300'
                        : 'text-slate-300'
                    }`}
                  >
                    <NatureInfoBadge
                      nature={mon.nature}
                      mintNature={mon.mintNature}
                      matchesTarget={queueTargetMatch.matchesNature}
                      showShortInline
                      className="text-inherit"
                    />
                  </div>
                  <div
                    className={`truncate ${
                      queueTargetMatch.matchesAbility
                        ? 'font-semibold text-emerald-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {queueTargetMatch.matchesAbility ? '🎯 ' : ''}
                    {mon.ability}
                  </div>

                  {(upgrade ||
                    exposureWarning ||
                    mon.pendingAutoRelease ||
                    (!canEnterHabitat &&
                      !isEffectiveFinalStage(
                        sp.id,
                        state.discoveredSpeciesIds,
                        state.leagueProgress,
                      )) ||
                    queueEvoPreview) && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      {exposureWarning && (
                        <span
                          className="rounded bg-rose-500/20 px-1 py-0.5 text-[8px] font-bold text-rose-200"
                          title={exposureWarning.message}
                        >
                          ⚠️ {exposureWarning.title}
                        </span>
                      )}
                      {mon.pendingAutoRelease && (
                        <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[8px] text-amber-200">
                          ⏳ Hábitat
                        </span>
                      )}
                      {!canEnterHabitat &&
                        !isEffectiveFinalStage(
                          sp.id,
                          state.discoveredSpeciesIds,
                          state.leagueProgress,
                        ) && (
                        <span className="rounded bg-indigo-500/20 px-1 py-0.5 text-[8px] text-indigo-200">
                          ⏳ Evo
                        </span>
                      )}
                      {queueEvoPreview && (
                        <span className="inline-flex max-w-full items-center truncate rounded bg-indigo-500/15 px-1 py-0.5 text-[8px] font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
                          ✨ → {queueEvoPreview.isDiscovered ? queueEvoPreview.targetName : '?'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <IvGrid ivs={mon.ivs} compact />

                {upgrade?.replacesUid ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      store.replaceBreederInBreedingZone(
                        habitatId,
                        zone.id,
                        mon.uid,
                        upgrade.replacesUid!,
                      );
                    }}
                    className="min-h-8 w-full truncate rounded-lg bg-amber-400 px-2 text-[10px] font-bold text-slate-950 hover:bg-amber-300"
                    title={upgrade.label}
                  >
                    🔄 Sustituir
                  </button>
                ) : status.breeders.length < 2 ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      store.assignPokemonToBreedingZone(habitatId, zone.id, mon.uid, 'breeder');
                    }}
                    className="min-h-8 w-full rounded-lg bg-emerald-500/20 px-2 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    ↑ A pareja
                  </button>
                ) : null}
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, MAX_BACKLOG_PER_GROUP - status.queue.length) }).map(
            (_, emptyIdx) => (
              <button
                key={`ranch-empty-${emptyIdx}`}
                type="button"
                aria-label="Traer Pokémon del PC al Rancho"
                title="Traer del PC al Rancho"
                onClick={() => setSlotPickerTarget('queue')}
                className="flex min-h-[84px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 text-xl font-bold text-slate-400 transition hover:border-emerald-400/60 hover:bg-slate-900/70 hover:text-emerald-300"
              >
                +
              </button>
            ),
          )}
        </div>

        {/* Nota informativa si hay ejemplares de esta misma línea entrenando o en el Equipo */}
        {zone.groupId !== null && (() => {
          const lineCounts = getLineTrainingAndTeamCounts(state, zone.groupId);
          if (lineCounts.totalUnique === 0) return null;
          const parts: string[] = [];
          if (lineCounts.trainingLevelCount > 0) {
            parts.push(`${lineCounts.trainingLevelCount} entrenando Nivel`);
          }
          if (lineCounts.trainingEvCount > 0) {
            parts.push(`${lineCounts.trainingEvCount} entrenando EVs`);
          }
          if (lineCounts.teamCount > 0) {
            parts.push(`${lineCounts.teamCount} en Equipo`);
          }
          return (
            <p className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-medium text-sky-200">
              ℹ️ También tienes de esta línea: <strong>{parts.join(' · ')}</strong>.
            </p>
          );
        })()}
      </div>

      {/* Popup de Habilidades y descripciones oficiales ES */}
      {abilitiesModalOpen && targetAbilities.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Habilidades de la especie"
          onClick={() => setAbilitiesModalOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="truncate text-sm font-bold text-white">
                Habilidades · {zoneTargets.targetSpecies?.name ?? displaySpecies?.name ?? 'Especie'}
              </h3>
              <button
                type="button"
                onClick={() => setAbilitiesModalOpen(false)}
                aria-label="Cerrar"
                className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[60dvh] space-y-2 overflow-y-auto pr-1">
              {targetAbilities.map((ab) => {
                const isSelected = zoneTargets.targetAbility === ab;
                const desc = getAbilityDescription(ab);
                return (
                  <button
                    key={ab}
                    type="button"
                    onClick={() => {
                      store.updateBreedingZoneTargets(habitatId, zone.id, {
                        targetAbility: isSelected ? null : ab,
                      });
                    }}
                    className={`flex w-full flex-col gap-1 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        {isSelected ? '🎯 ' : ''}
                        {ab}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-300">
                        {isSelected ? 'Objetivo activo' : 'Tocar para elegir'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-300">
                      {desc ?? 'Sin descripción disponible.'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
              {zoneTargets.targetAbility ? (
                <button
                  type="button"
                  onClick={() =>
                    store.updateBreedingZoneTargets(habitatId, zone.id, {
                      targetAbility: null,
                    })
                  }
                  className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  Quitar objetivo
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Sin objetivo: mandan los IVs.
                </span>
              )}
              <button
                type="button"
                onClick={() => setAbilitiesModalOpen(false)}
                className="min-h-10 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup de Opciones / Autosuelta (sin selector de hábitat) */}
      {optionsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Opciones de Zona de Cría"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">⚙️ Opciones de Zona de Cría</h3>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/35 bg-indigo-950/30 px-3 py-2 text-[11px]">
              <span className="font-semibold text-indigo-200">
                Origen:{' '}
                <strong className="text-white">
                  {effectiveSettingsSource === 'zone'
                    ? 'Personalizado en esta zona'
                    : effectiveSettingsSource === 'habitat'
                      ? `Heredado de ${getHabitatDisplayName(habitatId, state.habitats[habitatId].level)}`
                      : 'Heredado de Global'}
                </strong>
              </span>
              {effectiveSettingsSource === 'zone' && (
                <button
                  type="button"
                  onClick={() => store.resetBreedingZoneOptionsToInherited(habitatId, zone.id)}
                  className="rounded-lg border border-indigo-400/50 bg-slate-900 px-2 py-1 text-[10px] font-bold text-indigo-200 hover:bg-indigo-500/20"
                >
                  Restablecer a heredado
                </button>
              )}
            </div>

            <div className="max-h-[60dvh] space-y-3 overflow-y-auto pr-1 text-xs">
              <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div>
                  <div className="font-bold text-white">Suelta automática al hábitat</div>
                  <div className="text-[11px] text-slate-400">
                    Envía automáticamente los excedentes de la cola a {getHabitatDisplayName(habitatId, state.habitats[habitatId].level)} (o a su
                    2.º tipo si está lleno), protegiendo siempre los Shinies intocables.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={effectiveSettings.autoRelease}
                  onChange={(e) =>
                    store.updateBreedingZoneOptions(habitatId, zone.id, {
                      autoRelease: e.target.checked,
                    })
                  }
                  className="mt-1 h-5 w-5 shrink-0 accent-emerald-500"
                />
              </label>

              <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div>
                  <div className="font-bold text-white">Guardar mejores en cola</div>
                  <div className="text-[11px] text-slate-400">
                    Conserva en la cola las crías que superen a los padres actuales. Si lo
                    desactivas, todas las crías salen al hábitat sin acumular candidatos.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={effectiveSettings.autoReleaseKeepUpgrades}
                  disabled={!effectiveSettings.autoRelease}
                  onChange={(e) =>
                    store.updateBreedingZoneOptions(habitatId, zone.id, {
                      autoReleaseKeepUpgrades: e.target.checked,
                    })
                  }
                  className="mt-1 h-5 w-5 shrink-0 accent-emerald-500 disabled:opacity-40"
                />
              </label>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <label className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-white">Autosustituir padres por mejores 🔄</div>
                    <div className="text-[11px] text-slate-400">
                      Sustituye automáticamente al padre actual cuando una cría en etapa final lo
                      supera (o por pareja natural frente a Ditto), enviando al padre anterior al
                      hábitat (Ditto y Shinies protegidos vuelven al PC). Solo conserva en cola el
                      mejor candidato pendiente de cada género.{' '}
                      <span className="font-semibold text-amber-300">
                        Penalización: reinicia la afinidad al cambiar un padre.
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={effectiveSettings.autoReplaceBreeders}
                    onChange={(e) =>
                      store.updateBreedingZoneOptions(habitatId, zone.id, {
                        autoReplaceBreeders: e.target.checked,
                      })
                    }
                    className="mt-1 h-5 w-5 shrink-0 accent-amber-400"
                  />
                </label>
                {effectiveSettings.autoReplaceBreeders &&
                  effectiveSettings.autoRelease &&
                  !effectiveSettings.autoReleaseKeepUpgrades &&
                  !effectiveSettings.autoReleaseFinalStageOnly && (
                    <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                      ℹ️ Con «Guardar mejores en cola» y «Esperar última etapa» desactivados, las
                      crías pre-evolucionadas saldrán al hábitat antes de evolucionar y no llegarán
                      a sustituir a los padres.
                    </p>
                  )}
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <label className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-white">Guardar mejor para equipo</div>
                    <div className="text-[11px] text-slate-400">
                      Muestra 1 hueco dedicado entre Pareja y Rancho que retiene automáticamente la
                      mejor cría para combate.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(effectiveSettings.reserveBestForTeam)}
                    onChange={(e) =>
                      store.updateBreedingZoneOptions(habitatId, zone.id, {
                        reserveBestForTeam: e.target.checked,
                        ...(e.target.checked ? {} : { prioritizeTeamOverBreeders: false }),
                      })
                    }
                    className="mt-1 h-5 w-5 shrink-0 accent-sky-400"
                  />
                </label>

                {effectiveSettings.reserveBestForTeam && (
                  <label className="flex items-start justify-between gap-3 border-t border-slate-800 pt-2">
                    <div>
                      <div className="font-bold text-sky-200">Priorizar sobre padres</div>
                      <div className="text-[11px] text-slate-400">
                        Si nace un ejemplar mejor que los padres, se guarda primero en el hueco de
                        equipo.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(effectiveSettings.prioritizeTeamOverBreeders)}
                      onChange={(e) =>
                        store.updateBreedingZoneOptions(habitatId, zone.id, {
                          prioritizeTeamOverBreeders: e.target.checked,
                        })
                      }
                      className="mt-1 h-5 w-5 shrink-0 accent-sky-400"
                    />
                  </label>
                )}

                {missingEvoItemWarning && (
                  <p className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                    ⚠️ {missingEvoItemWarning.message}
                  </p>
                )}
              </div>

              <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div>
                  <div className="font-bold text-white">Permitir autosuelta de Shinies ✨</div>
                  <div className="text-[11px] text-slate-400">
                    Si está desactivado, los Shinies quedan protegidos en la cola como intocables.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={effectiveSettings.autoReleaseShinies}
                  disabled={!effectiveSettings.autoRelease}
                  onChange={(e) =>
                    store.updateBreedingZoneOptions(habitatId, zone.id, {
                      autoReleaseShinies: e.target.checked,
                    })
                  }
                  className="mt-1 h-5 w-5 shrink-0 accent-amber-400 disabled:opacity-40"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (zoneEggs.length > 0) {
                    setOptionsOpen(false);
                    setPendingEggsDecision({ kind: 'clear_zone' });
                    return;
                  }
                  store.clearBreedingZone(habitatId, zone.id, { discardEggs: true });
                  setOptionsOpen(false);
                  onBack();
                }}
                className="min-h-10 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
              >
                Vaciar zona (devolver al PC)
              </button>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="min-h-10 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selector modal para asignar Pokémon al slot de pareja o traer del PC a la cola */}
      {slotPickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {slotPickerTarget === 'queue'
                  ? 'Traer del PC al Rancho (0,1× XP)'
                  : `Seleccionar reproductor (${slotPickerTarget === 'M' ? '♂ / Ditto' : '♀ / Ditto'})`}
              </h3>
              <button
                type="button"
                onClick={() => setSlotPickerTarget(null)}
                className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {filteredCandidates.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No tienes ejemplares disponibles compatibles en el PC o la cola.
                </p>
              ) : (
                filteredCandidates.map((mon) => {
                  const sp = getSpeciesById(mon.speciesId);
                  if (!sp) return null;
                  const candMatch = evaluateBreedingTargetMatch(mon, zoneTargets);
                  const inTeam = isPokemonInBattleTeam(state, mon.uid);
                  const inTraining = mon.location === 'training';
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      onClick={() => {
                        const targetRole = slotPickerTarget === 'queue' ? 'queue' : 'breeder';
                        if (inTeam || inTraining) {
                          setPendingTeamToBreeding({
                            pokemonUid: mon.uid,
                            role: targetRole,
                            destinationLabel:
                              targetRole === 'queue'
                                ? `${getHabitatDisplayName(habitatId)} · Rancho`
                                : `${getHabitatDisplayName(habitatId)} · Pareja de cría`,
                          });
                          return;
                        }
                        store.assignPokemonToBreedingZone(
                          habitatId,
                          zone.id,
                          mon.uid,
                          targetRole,
                        );
                        setSlotPickerTarget(null);
                      }}
                      className={`flex min-h-12 w-full flex-col gap-1 rounded-xl border p-2 text-left transition ${
                        inTeam
                          ? 'border-amber-500/45 bg-amber-950/15 hover:border-amber-400/80'
                          : inTraining
                            ? 'border-sky-500/45 bg-sky-950/15 hover:border-sky-400/80'
                            : 'border-slate-800 bg-slate-950/80 hover:border-emerald-400/60'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={38} />
                          <div>
                            <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                              <span>{sp.name}</span>
                              {sp.isDitto && (
                                <span className="rounded bg-fuchsia-500/20 px-1 text-[9px] text-fuchsia-200">
                                  🟣 Ditto
                                </span>
                              )}
                              {mon.gender && (
                                <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {inTeam && (
                                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200">
                                  ⚔️ Equipo
                                </span>
                              )}
                              {inTraining && (
                                <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-200">
                                  🏋️ Entrenando
                                </span>
                              )}
                              {isPerfectPokemon(mon) && <span>⭐</span>}
                              {mon.isShiny && <span>✨</span>}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Nv.{mon.level} ·{' '}
                              {inTeam
                                ? 'En Equipo (PC)'
                                : inTraining
                                  ? 'En Entrenamiento'
                                  : mon.location === 'pc'
                                    ? 'PC'
                                    : 'Rancho'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              <span
                                className={
                                  candMatch.matchesNature
                                    ? 'font-semibold text-emerald-300'
                                    : undefined
                                }
                              >
                                {candMatch.matchesNature ? '🎯' : ''}
                                {mon.nature}
                              </span>{' '}
                              ·{' '}
                              <span
                                className={
                                  candMatch.matchesAbility
                                    ? 'font-semibold text-emerald-300'
                                    : undefined
                                }
                              >
                                {candMatch.matchesAbility ? '🎯' : ''}
                                {mon.ability}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                          Elegir
                        </span>
                      </div>
                      <IvGrid ivs={mon.ivs} />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal para mover un Pokémon directamente a otra Zona de Cría sin pasar por el PC */}
      {moveZonePokemon && (() => {
        const moveSp = getSpeciesById(moveZonePokemon.speciesId);
        if (!moveSp) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            data-focus-scope="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Mover a otra Zona de Cría"
          >
            <div className="flex max-h-[82dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite
                    slug={moveSp.slug}
                    name={moveSp.name}
                    isShiny={moveZonePokemon.isShiny}
                    size={36}
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-white">
                      Mover {moveSp.name} a otra Zona de Cría
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Nv.{moveZonePokemon.level}
                      {moveZonePokemon.gender
                        ? ` · ${moveZonePokemon.gender === 'M' ? '♂' : '♀'}`
                        : ''}
                      {' · '}Sin pasar por el PC
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMoveZonePokemonUid(null)}
                  className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {moveZoneTargets.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    {moveSp.isDitto
                      ? 'No hay otras Zonas de Cría ocupadas por otra especie en tus hábitats desbloqueados.'
                      : 'No hay otras Zonas de Cría compatibles disponibles en tus hábitats desbloqueados.'}
                  </p>
                ) : (
                  moveZoneTargets.map((target) => {
                    const hCfg = HABITAT_MAP[target.habitatId];
                    return (
                      <div
                        key={target.habitatId}
                        className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                            <TypeIcon type={hCfg.type} size={15} />
                            <span>{hCfg.name}</span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {target.freeZonesCount}/{target.totalZones} zonas vacías
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {target.zones.map((targetZone) => (
                            <div
                              key={targetZone.zoneId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 px-2.5 py-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-100">
                                  Zona #{targetZone.zoneIndex} ·{' '}
                                  {targetZone.isEmptyZone ? (
                                    <span className="text-emerald-300">Libre</span>
                                  ) : (
                                    <span className="text-indigo-200">
                                      {targetZone.zoneGroupName}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  Pareja {targetZone.breederCount}/2 ({targetZone.breederFreeSlots}{' '}
                                  {targetZone.breederFreeSlots === 1 ? 'libre' : 'libres'})
                                  {!moveSp.isDitto && (
                                    <>
                                      {' '}
                                      · Cola {targetZone.queueCount}/{MAX_BACKLOG_PER_GROUP} (
                                      {targetZone.queueFreeSlots}{' '}
                                      {targetZone.queueFreeSlots === 1 ? 'libre' : 'libres'})
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!targetZone.canAssignAsBreeder}
                                  title={targetZone.breederDisabledReason ?? undefined}
                                  onClick={() => {
                                    if (willEmptyZoneWithEggs(moveZonePokemon.uid)) {
                                      setMoveZonePokemonUid(null);
                                      setPendingEggsDecision({
                                        kind: 'move_to_other_zone',
                                        uid: moveZonePokemon.uid,
                                        targetHabitatId: target.habitatId,
                                        targetZoneId: targetZone.zoneId,
                                        role: 'breeder',
                                      });
                                      return;
                                    }
                                    const ok = store.assignPokemonToBreedingZone(
                                      target.habitatId,
                                      targetZone.zoneId,
                                      moveZonePokemon.uid,
                                      'breeder',
                                    );
                                    if (ok) setMoveZonePokemonUid(null);
                                  }}
                                  className={`min-h-9 rounded-lg px-2.5 text-[11px] font-bold transition ${
                                    targetZone.canAssignAsBreeder
                                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                  }`}
                                >
                                  {targetZone.canAssignAsBreeder
                                    ? 'A Pareja'
                                    : (targetZone.breederDisabledReason ?? 'Pareja llena')}
                                </button>

                                {!moveSp.isDitto && (
                                  <button
                                    type="button"
                                    disabled={!targetZone.canAssignAsQueue}
                                    onClick={() => {
                                      if (willEmptyZoneWithEggs(moveZonePokemon.uid)) {
                                        setMoveZonePokemonUid(null);
                                        setPendingEggsDecision({
                                          kind: 'move_to_other_zone',
                                          uid: moveZonePokemon.uid,
                                          targetHabitatId: target.habitatId,
                                          targetZoneId: targetZone.zoneId,
                                          role: 'queue',
                                        });
                                        return;
                                      }
                                      const ok = store.assignPokemonToBreedingZone(
                                        target.habitatId,
                                        targetZone.zoneId,
                                        moveZonePokemon.uid,
                                        'queue',
                                      );
                                      if (ok) setMoveZonePokemonUid(null);
                                    }}
                                    className={`min-h-9 rounded-lg px-2.5 text-[11px] font-bold transition ${
                                      targetZone.canAssignAsQueue
                                        ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-400/45 hover:bg-indigo-500/35'
                                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                    }`}
                                  >
                                    A Cola (1× XP)
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Popup de acciones rápidas para un Pokémon de pareja o cola */}
      {actionMenuTarget && (() => {
        const mon = state.pokemon.find((p) => p.uid === actionMenuTarget.uid);
        const sp = mon ? getSpeciesById(mon.speciesId) : undefined;
        if (!mon || !sp) return null;
        const targetHabitatId = resolveTargetHabitatForPokemon(mon);
        const queueIsFull = status.queue.length >= MAX_BACKLOG_PER_GROUP;
        const isBreeder = actionMenuTarget.role === 'breeder';
        const isInTeam = isPokemonInBattleTeam(state, mon.uid);
        const isProtected = isPokemonProtectedFromHabitat(state, mon);
        const protectionReason = getPokemonHabitatProtectionReason(state, mon);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            data-focus-scope="modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Acciones para ${sp.name}`}
            onClick={() => setActionMenuTarget(null)}
          >
            <div
              className="w-full max-w-xs space-y-2.5 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={36} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-sm font-bold text-white">
                      <span className="truncate">{sp.name}</span>
                      {mon.gender && (
                        <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                          {mon.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Nv.{mon.level} · {mon.nature} · {mon.ability}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActionMenuTarget(null)}
                  aria-label="Cerrar"
                  className="min-h-9 rounded-lg px-2 text-slate-300 hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                {isBreeder && actionMenuTarget.isDittoSlot && actionMenuTarget.showMateSearch && (
                  <div onClick={() => setActionMenuTarget(null)}>{renderMateSearchButton(true)}</div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    store.togglePokemonFavorite(mon.uid);
                  }}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition ${
                    mon.isFavorite
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-rose-400/50'
                  }`}
                >
                  <FavoriteHeartIcon size={14} filled={Boolean(mon.isFavorite)} />
                  <span>{mon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isInTeam) {
                      store.removePokemonFromBattleTeam(mon.uid);
                    } else if (getBreederReplacementInfo(state, mon.uid)) {
                      setPendingBreederToTeamUid(mon.uid);
                    } else {
                      store.addPokemonToBattleTeam(mon.uid);
                    }
                  }}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition ${
                    isInTeam
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                      : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  <BattleTeamIcon size={14} />
                  <span>
                    {isInTeam ? 'Quitar del Equipo de Combate' : 'Añadir al Equipo de Combate'}
                  </span>
                </button>

                {isBreeder && !sp.isDitto && (
                  <button
                    type="button"
                    disabled={queueIsFull}
                    onClick={() => {
                      store.assignPokemonToBreedingZone(habitatId, zone.id, mon.uid, 'queue');
                      setActionMenuTarget(null);
                    }}
                    className="min-h-10 w-full rounded-xl border border-indigo-500/35 bg-indigo-500/15 px-3 text-left text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    ↓ Mover al rancho (0,1× XP)
                    {queueIsFull ? ` · Lleno (${MAX_BACKLOG_PER_GROUP}/${MAX_BACKLOG_PER_GROUP})` : ''}
                  </button>
                )}

                {targetHabitatId && (
                  <button
                    type="button"
                    disabled={isProtected}
                    title={protectionReason ?? undefined}
                    onClick={() => {
                      setActionMenuTarget(null);
                      handleRequestHouseOrRelease(mon.uid, 'habitat', targetHabitatId);
                    }}
                    className="min-h-10 w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-left text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {targetHabitatId === habitatId
                      ? '🌿 Enviar al hábitat'
                      : `🌿 Enviar a ${HABITAT_MAP[targetHabitatId].type}`}
                    {isProtected ? ' (protegido)' : ''}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActionMenuTarget(null);
                    setMoveZonePokemonUid(mon.uid);
                  }}
                  className="min-h-10 w-full rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 text-left text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  🧬 Mover a otra Zona de Cría
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActionMenuTarget(null);
                    if (willEmptyZoneWithEggs(mon.uid)) {
                      setPendingEggsDecision({ kind: 'move_to_pc', uid: mon.uid });
                      return;
                    }
                    store.moveToPc(mon.uid);
                  }}
                  className="min-h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-left text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  📦 Retirar al PC
                </button>

                {!isBreeder && (
                  <button
                    type="button"
                    disabled={isProtected}
                    title={protectionReason ?? undefined}
                    onClick={() => {
                      setActionMenuTarget(null);
                      handleRequestHouseOrRelease(mon.uid, 'release');
                    }}
                    className="min-h-10 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-left text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Soltar Pokémon{isProtected ? ' (protegido)' : ''}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirmación de seguridad (último ejemplar / último de su género) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-amber-500/50 bg-slate-900 p-4 shadow-2xl">
            <h3 className="text-sm font-bold text-amber-300">⚠️ {confirmAction.warning.title}</h3>
            <p className="text-xs text-slate-200">{confirmAction.warning.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (willEmptyZoneWithEggs(action.uid)) {
                    setPendingEggsDecision(
                      action.action === 'habitat'
                        ? {
                            kind: 'move_to_habitat',
                            uid: action.uid,
                            targetHabitatId: action.targetHabitatId ?? habitatId,
                          }
                        : { kind: 'release', uid: action.uid },
                    );
                    return;
                  }
                  if (action.action === 'habitat') {
                    store.assignToHabitat(action.uid, action.targetHabitatId ?? habitatId);
                  } else {
                    store.releasePokemon(action.uid);
                  }
                }}
                className="min-h-10 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación de 2 opciones cuando la zona tiene huevos en incubación */}
      {pendingEggsDecision && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Huevos en incubación"
          onClick={() => setPendingEggsDecision(null)}
        >
          <div
            className="w-full max-w-sm space-y-3 rounded-2xl border border-indigo-400/50 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-indigo-200">
              🥚 {zoneEggs.length === 1 ? '1 huevo' : `${zoneEggs.length} huevos`} en incubación
            </h3>
            <p className="text-xs leading-relaxed text-slate-200">
              Esta Zona de Cría tiene{' '}
              <strong>
                {zoneEggs.length === 1 ? '1 huevo incubando' : `${zoneEggs.length} huevos incubando`}
              </strong>
              . Si la vacías por completo ahora, los huevos se descartarán y se perderán
              definitivamente.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => executeEggsDecision(pendingEggsDecision, false)}
                className="min-h-10 w-full rounded-xl bg-indigo-500 px-3 text-xs font-bold text-white transition hover:bg-indigo-400"
              >
                Mantener zona hasta abrir huevos
              </button>
              <button
                type="button"
                onClick={() => executeEggsDecision(pendingEggsDecision, true)}
                className="min-h-10 w-full rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                Vaciar y descartar huevos
              </button>
              <button
                type="button"
                onClick={() => setPendingEggsDecision(null)}
                className="min-h-9 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-slate-300 hover:border-slate-500"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
      <PokemonDetailModal
        pokemonUid={detailTarget?.uid ?? null}
        state={state}
        store={store}
        onClose={() => setDetailTarget(null)}
        onOpenContextActions={() => {
          if (!detailTarget) return;
          const target = detailTarget;
          setDetailTarget(null);
          setActionMenuTarget(target);
        }}
      />
      <ConfirmBreederToTeamModal
        pokemonUid={pendingBreederToTeamUid}
        state={state}
        onCancel={() => setPendingBreederToTeamUid(null)}
        onConfirm={(replacementBreederUid) => {
          if (!pendingBreederToTeamUid) return;
          const ok = store.addPokemonToBattleTeam(pendingBreederToTeamUid, {
            replacementBreederUid,
          });
          setPendingBreederToTeamUid(null);
          if (ok) setActionMenuTarget(null);
        }}
      />
      <ConfirmTeamToBreedingModal
        pokemonUid={pendingTeamToBreeding?.pokemonUid ?? null}
        destinationLabel={pendingTeamToBreeding?.destinationLabel ?? 'Zona de Cría'}
        state={state}
        onCancel={() => setPendingTeamToBreeding(null)}
        onConfirm={(teamReplacementUid) => {
          if (!pendingTeamToBreeding) return;
          const targetMon = state.pokemon.find((p) => p.uid === pendingTeamToBreeding.pokemonUid);
          const isTraining = targetMon?.location === 'training';
          const ok = store.assignPokemonToBreedingZone(
            habitatId,
            zone.id,
            pendingTeamToBreeding.pokemonUid,
            pendingTeamToBreeding.role,
            {
              detachFromBattleTeam: !isTraining,
              detachFromTraining: isTraining,
              teamReplacementUid,
            },
          );
          setPendingTeamToBreeding(null);
          if (ok) setSlotPickerTarget(null);
        }}
      />
      {naturePickerOpen && (
        <NaturePickerModal
          value={zoneTargets.targetNature ?? null}
          onSelect={(nat) =>
            store.updateBreedingZoneTargets(habitatId, zone.id, { targetNature: nat })
          }
          onClose={() => setNaturePickerOpen(false)}
        />
      )}
    </div>
  );
}
