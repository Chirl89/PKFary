import { useEffect, useMemo, useRef, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById, type BreedingShopItem } from '../data/items';
import { formatNatureWithEffect, getNatureShortLabel } from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  calculateIvPercent,
  comparePokemonQualityForZoneDesc,
  evaluateBreedingTargetMatch,
  evaluateBreedingZoneStatus,
  findMateSearchInfoForGroup,
  getAvailableItemCount,
  getBreedingTargetsForPokemon,
  getCompatibleHabitatIds,
  getOwnedItemCount,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getSpeciesEvolutionGuide,
  getStarterExpeditionPasses,
  getUnlockedItems,
  getZoneBreedingTargets,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneEvolutionPreview,
  getZoneMissingEvolutionItemWarning,
  isPerfectPokemon,
  isSpeciesCompatibleWithHabitat,
  MATE_SEARCH_PE_COST,
  MAX_BACKLOG_PER_GROUP,
  resolveEffectiveZoneSettings,
  type PokemonExposureWarning,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import {
  NATURES,
  type BreedingZoneItemId,
  type BreedingZoneState,
  type HabitatId,
  type NatureId,
  type PokemonInstance,
  type SaveState,
} from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { BreedingZoneScene } from './BreedingZoneScene';
import { ItemIcon } from './ItemIcon';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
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

const AFFINITY_LABELS: Readonly<Record<0 | 1 | 2 | 3, string>> = {
  0: 'Sin afinidad',
  1: 'Afinidad 1/3 · Conociéndose',
  2: 'Afinidad 2/3 · Se llevan bien',
  3: 'Afinidad 3/3 · Muy unidos',
};

const SORTED_NATURES: readonly NatureId[] = [...NATURES].sort((a, b) =>
  a.localeCompare(b, 'es'),
);

const IV_LABELS: ReadonlyArray<{ key: keyof PokemonInstance['ivs']; label: string }> = [
  { key: 'hp', label: 'PS' },
  { key: 'atk', label: 'Atq' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'AtE' },
  { key: 'spd', label: 'DfE' },
  { key: 'spe', label: 'Vel' },
];

function IvGrid({ ivs }: { ivs: PokemonInstance['ivs'] }) {
  return (
    <div className="mt-1.5 grid grid-cols-6 gap-1 text-center font-mono text-[10px]">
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
          <div key={key} className={`rounded border px-1 py-0.5 ${tone}`}>
            <div className="text-[8px] font-sans uppercase opacity-75">{label}</div>
            <div>{val}</div>
          </div>
        );
      })}
    </div>
  );
}

interface ZoneItemDropdownProps {
  ariaLabel: string;
  items: BreedingShopItem[];
  equippedItemId: BreedingZoneItemId | null;
  equippedItem: BreedingShopItem | undefined;
  state: SaveState;
  onSelect: (itemId: BreedingZoneItemId | null) => void;
}

function ZoneItemDropdown({
  ariaLabel,
  items,
  equippedItemId,
  equippedItem,
  state,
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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={isDisabled}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 text-left text-xs font-semibold text-white transition hover:border-slate-500 focus:border-emerald-400 focus:outline-none disabled:opacity-50"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {equippedItem ? (
            <>
              <ItemIcon itemId={equippedItem.id} size={20} />
              <span className="truncate">{equippedItem.name}</span>
            </>
          ) : (
            <span>Ninguno</span>
          )}
        </span>
        <span className="shrink-0 text-[10px] text-slate-400" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-2xl"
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
                className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  isEquippedHere
                    ? 'bg-emerald-500/20 font-bold text-emerald-200'
                    : 'text-white hover:bg-slate-800/80'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <ItemIcon itemId={item.id} size={20} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                  {available}/{owned} libre{available === 1 ? '' : 's'}
                  {isEquippedHere ? ' · Equipado' : optionDisabled ? ' · En uso' : ''}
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
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [slotPickerTarget, setSlotPickerTarget] = useState<'M' | 'F' | 'any' | 'queue' | null>(null);
  const [moveZonePokemonUid, setMoveZonePokemonUid] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    uid: string;
    action: 'habitat' | 'release';
    targetHabitatId?: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);

  const habitatConfig = HABITAT_MAP[habitatId];
  const { settings: effectiveSettings, source: effectiveSettingsSource } = useMemo(
    () => resolveEffectiveZoneSettings(state, habitatId, zone),
    [state, habitatId, zone],
  );
  const status = useMemo(
    () => evaluateBreedingZoneStatus(state, habitatId, zone),
    [state, habitatId, zone],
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

  // Vista previa sin spoilers de evolución por objeto o entorno (prioridad: objeto > hábitat)
  const evoPreview = useMemo(() => {
    for (const mon of [...status.breeders, ...status.queue]) {
      const preview = getZoneEvolutionPreview(
        mon.speciesId,
        habitatId,
        equippedEvolutionItemId,
        state.discoveredSpeciesIds,
        mon.gender,
      );
      if (preview) return preview;
    }
    return null;
  }, [status.breeders, status.queue, habitatId, equippedEvolutionItemId, state.discoveredSpeciesIds]);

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
      if (p.location !== 'pc' && !(p.location === 'evaluation' && p.breedingZoneId === zone.id)) {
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
          return p.location === 'pc' && !sp.isDitto;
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

  const renderBreederSlot = (
    side: 'M' | 'F',
    mon: PokemonInstance | null,
    isDittoSlot: boolean,
  ) => {
    const isMaleSlot = side === 'M';
    const symbol = isMaleSlot ? '♂' : '♀';
    const slotUpgrade = isMaleSlot ? status.betterMaleCandidate : status.betterFemaleCandidate;

    if (!mon) {
      return (
        <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-3 text-center">
          <div className="flex w-full items-center justify-between text-[11px]">
            <span className={isMaleSlot ? 'font-bold text-sky-300' : 'font-bold text-pink-300'}>
              Slot {symbol}
            </span>
            <span className="text-[10px] text-slate-500">Vacío</span>
          </div>
          {displaySpecies ? (
            <div className="opacity-30 brightness-0 contrast-200">
              <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={52} />
            </div>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-lg text-slate-600">
              {symbol}
            </div>
          )}
          <button
            type="button"
            onClick={() => setSlotPickerTarget(side)}
            className="min-h-10 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20"
          >
            + Asignar {symbol} / Ditto
          </button>
        </div>
      );
    }

    const sp = getSpeciesById(mon.speciesId);
    if (!sp) return null;
    const isGrowing = !sp.isFinalStage && !sp.isDitto;
    const targetHabitatId = resolveTargetHabitatForPokemon(mon);
    const queueIsFull = status.queue.length >= MAX_BACKLOG_PER_GROUP;
    const targetMatch = evaluateBreedingTargetMatch(mon, zoneTargets);

    return (
      <div
        className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 ${
          isDittoSlot
            ? 'border-fuchsia-500/40 bg-fuchsia-950/20'
            : 'border-slate-800 bg-slate-950/80'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={48} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1 text-xs font-bold text-white">
                <span className="truncate">{sp.name}</span>
                {isDittoSlot ? (
                  <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[9px] font-bold text-fuchsia-200">
                    🟣 Ditto único
                  </span>
                ) : (
                  <span className={isMaleSlot ? 'text-sky-300' : 'text-pink-300'}>{symbol}</span>
                )}
                {isPerfectPokemon(mon) && <span title="Perfecto (6×31 IVs)">⭐</span>}
                {mon.isShiny && <span className="text-amber-300">✨</span>}
              </div>
              <div className="text-[10px] text-slate-400">
                Nv.{mon.level} · IVs {calculateIvPercent(mon.ivs)}% · Score{' '}
                {calculateGeneticScore(mon)}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                <span
                  className={
                    targetMatch.matchesNature
                      ? 'font-semibold text-emerald-300'
                      : 'text-slate-400'
                  }
                  title={
                    targetMatch.matchesNature
                      ? `${formatNatureWithEffect(mon.nature)} · Cumple la naturaleza objetivo`
                      : formatNatureWithEffect(mon.nature)
                  }
                >
                  {targetMatch.matchesNature ? '🎯 ' : ''}
                  {mon.nature}{' '}
                  <span className="text-[9px] opacity-75">({getNatureShortLabel(mon.nature)})</span>
                </span>
                <span className="text-slate-600">·</span>
                <span
                  className={
                    targetMatch.matchesAbility
                      ? 'font-semibold text-emerald-300'
                      : 'text-slate-400'
                  }
                  title={getAbilityDescription(mon.ability) ?? undefined}
                >
                  {targetMatch.matchesAbility ? '🎯 ' : ''}
                  {mon.ability}
                </span>
              </div>
            </div>
          </div>
        </div>

        <IvGrid ivs={mon.ivs} />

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
                className={`space-y-1 rounded-lg border px-2.5 py-1.5 text-[10px] ${
                  needsItemNotEquipped
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                    : 'border-sky-500/30 bg-sky-500/10 text-sky-200'
                }`}
              >
                <div className="font-semibold">
                  {needsItemNotEquipped
                    ? '⚠️ Falta objeto evolutivo en el Slot Evolutivo para evolucionar'
                    : '🌱 Creciendo protegido (1× XP) para evolucionar y criar'}
                </div>
                {evoGuide.length > 0 && (
                  <ul className="space-y-0.5 text-[10px] opacity-95">
                    {evoGuide.map((entry) => (
                      <li
                        key={`${mon.uid}-evo-${entry.targetSpeciesId}-${entry.methodLabel}`}
                        className="flex flex-wrap items-center justify-between gap-1"
                      >
                        <span>
                          → <strong>{entry.isRevealed ? entry.targetName : '???'}</strong>
                        </span>
                        <span className="rounded bg-slate-950/60 px-1.5 py-0.5 font-semibold">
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
            className="min-h-9 w-full rounded-xl bg-amber-400 px-2.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
          >
            🔄 {slotUpgrade.label}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {!sp.isDitto && (
            <button
              type="button"
              disabled={queueIsFull}
              title={
                queueIsFull
                  ? `Cola llena (${MAX_BACKLOG_PER_GROUP}/${MAX_BACKLOG_PER_GROUP})`
                  : 'Mover a la cola de evaluación (1× XP)'
              }
              onClick={() =>
                store.assignPokemonToBreedingZone(habitatId, zone.id, mon.uid, 'queue')
              }
              className="min-h-9 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              ↓ A cola
            </button>
          )}
          {targetHabitatId && (
            <button
              type="button"
              onClick={() => handleRequestHouseOrRelease(mon.uid, 'habitat', targetHabitatId)}
              className="min-h-9 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
              title={`Enviar al hábitat ${getHabitatDisplayName(targetHabitatId, state.habitats[targetHabitatId].level)} para captura`}
            >
              {targetHabitatId === habitatId
                ? '🌿 Al hábitat'
                : `🌿 A ${HABITAT_MAP[targetHabitatId].type}`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMoveZonePokemonUid(mon.uid)}
            className="min-h-9 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
            title="Mover directamente a otra Zona de Cría sin pasar por el PC"
          >
            🧬 Otra zona
          </button>
          <button
            type="button"
            onClick={() => store.moveToPc(mon.uid)}
            className="min-h-9 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
            title="Retirar al PC"
          >
            Al PC
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Cabecera superior con botón volver, Buscar pareja y popup Opciones */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-10 shrink-0 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-slate-200 hover:border-slate-500"
          >
            ← Volver
          </button>
          {displaySpecies && (
            <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={40} />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-sm font-bold text-white">
                {displaySpecies?.name ?? 'Zona de Cría'}
              </h3>
              {displaySpecies?.types.map((t) => (
                <TypeBadge key={t} type={t} />
              ))}
            </div>
            {evoPreview && (
              <div className="mt-0.5 inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                ✨ Evoluciona aquí (
                {evoPreview.source === 'item'
                  ? evoPreview.itemName ?? 'Objeto'
                  : habitatConfig.type}
                ) → {evoPreview.isDiscovered ? evoPreview.targetName : '?'}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mateSearchInfo && (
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
              className="min-h-10 rounded-xl bg-pink-500/20 px-3 text-xs font-bold text-pink-200 ring-1 ring-pink-400/40 transition hover:bg-pink-500/30 disabled:opacity-40"
              title={`Buscar ${mateSearchInfo.gender === 'M' ? '♂' : '♀'} en ${mateSearchInfo.zone.name} (${MATE_SEARCH_PE_COST} PE)`}
            >
              💞 Buscar pareja {mateSearchInfo.gender === 'M' ? '♂' : '♀'} ({MATE_SEARCH_PE_COST} PE)
            </button>
          )}
          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-slate-200 hover:border-emerald-400/60"
          >
            ⚙️ Opciones
            {effectiveSettings.autoRelease ? ' · Auto ✓' : ''}
            {effectiveSettings.autoReplaceBreeders ? ' · 🔄' : ''}
          </button>
        </div>
      </div>

      {/* Canvas visual compacto (1/4 pareja | separador | 3/4 cola) */}
      <BreedingZoneScene
        habitat={habitatConfig}
        breeders={status.breeders}
        queue={status.queue}
        isBreedingActive={status.phase === 'affinity' || status.phase === 'breeding'}
        breedingPhase={
          status.phase === 'affinity' || status.phase === 'breeding' || status.phase === 'paused'
            ? status.phase
            : 'idle'
        }
      />

      {/* 2 Slots de Objetos Permanentes de esta Zona de Cría (1 Evolutivo + 1 Especial) */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {/* Slot Evolutivo */}
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              {equippedEvolutionItem ? (
                <ItemIcon itemId={equippedEvolutionItem.id} size={18} />
              ) : (
                <span aria-hidden="true">💎</span>
              )}
              <span>Slot Evolutivo</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {equippedEvolutionItem
                ? equippedEvolutionItem.shortEffect
                : unlockedEvolutionItems.length > 0
                  ? 'Sin piedra/objeto evolutivo equipado'
                  : 'Compra piedras/objetos en 🏪 Tienda'}
            </p>
          </div>
          <ZoneItemDropdown
            ariaLabel="Objeto evolutivo equipado en esta Zona de Cría"
            items={unlockedEvolutionItems}
            equippedItemId={equippedEvolutionItemId}
            equippedItem={equippedEvolutionItem}
            state={state}
            onSelect={(itemId) =>
              store.setBreedingZoneEquippedItem(habitatId, zone.id, itemId, 'evolution')
            }
          />
        </div>

        {/* Slot Especial */}
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              {equippedSpecialItem ? (
                <ItemIcon itemId={equippedSpecialItem.id} size={18} />
              ) : (
                <span aria-hidden="true">🎀</span>
              )}
              <span>Slot Especial</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {equippedSpecialItem
                ? equippedSpecialItem.shortEffect
                : unlockedSpecialItems.length > 0
                  ? 'Sin objeto especial de cría equipado'
                  : 'Compra objetos de cría en 🏪 Tienda'}
            </p>
          </div>
          <ZoneItemDropdown
            ariaLabel="Objeto especial equipado en esta Zona de Cría"
            items={unlockedSpecialItems}
            equippedItemId={equippedSpecialItemId}
            equippedItem={equippedSpecialItem}
            state={state}
            onSelect={(itemId) =>
              store.setBreedingZoneEquippedItem(habitatId, zone.id, itemId, 'special')
            }
          />
        </div>
      </div>

      {/* Objetivos estratégicos opcionales de Naturaleza y Habilidad de esta Zona de Cría */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <span aria-hidden="true">🎯</span>
            <span>Objetivos de Cría</span>
            {zoneTargets.targetSpecies &&
              displaySpecies &&
              zoneTargets.targetSpecies.id !== displaySpecies.id && (
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                  → {zoneTargets.targetSpecies.name}
                </span>
              )}
          </div>
          {(zoneTargets.targetNature || zoneTargets.targetAbility) && (
            <button
              type="button"
              onClick={() =>
                store.updateBreedingZoneTargets(habitatId, zone.id, {
                  targetNature: null,
                  targetAbility: null,
                })
              }
              className="min-h-8 rounded-lg border border-slate-700 bg-slate-950 px-2 text-[10px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
            >
              Limpiar
            </button>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-slate-400">
          {zoneTargets.targetNature || zoneTargets.targetAbility
            ? 'Prioridad activa en ranking, alertas ⚠️ y autosustitución (en «Ninguna» mandan los IVs).'
            : 'Opcional: con «Ninguna», todas las naturalezas y habilidades valen igual y mandan los IVs.'}
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[11px] text-slate-300">
            <span className="font-semibold text-slate-400">Naturaleza objetivo</span>
            <select
              aria-label="Naturaleza objetivo de esta Zona de Cría"
              value={zoneTargets.targetNature ?? ''}
              onChange={(e) =>
                store.updateBreedingZoneTargets(habitatId, zone.id, {
                  targetNature: e.target.value ? (e.target.value as NatureId) : null,
                })
              }
              className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="">Ninguna (igualdad total)</option>
              {SORTED_NATURES.map((nat) => (
                <option key={nat} value={nat}>
                  {formatNatureWithEffect(nat)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-300">
            <span className="font-semibold text-slate-400">
              Habilidad objetivo
              {zoneTargets.targetSpecies ? ` (${zoneTargets.targetSpecies.name})` : ''}
            </span>
            <select
              aria-label="Habilidad objetivo de esta Zona de Cría"
              value={zoneTargets.targetAbility ?? ''}
              disabled={targetAbilities.length === 0}
              onChange={(e) =>
                store.updateBreedingZoneTargets(habitatId, zone.id, {
                  targetAbility: e.target.value ? e.target.value : null,
                })
              }
              className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none disabled:opacity-50"
            >
              <option value="">Ninguna (igualdad total)</option>
              {targetAbilities.map((ab) => (
                <option key={ab} value={ab}>
                  {ab}
                </option>
              ))}
            </select>
          </label>
        </div>
        {targetAbilities.length > 0 && (
          <div className="mt-2 space-y-1 rounded-xl border border-slate-800/90 bg-slate-950/65 p-2">
            {targetAbilities.map((ab) => {
              const isSelected = zoneTargets.targetAbility === ab;
              const desc = getAbilityDescription(ab);
              return (
                <button
                  key={ab}
                  type="button"
                  onClick={() =>
                    store.updateBreedingZoneTargets(habitatId, zone.id, {
                      targetAbility: isSelected ? null : ab,
                    })
                  }
                  className={`flex w-full items-start gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] transition ${
                    isSelected
                      ? 'bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-400/40'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <span className="shrink-0 font-bold text-white">
                    {isSelected ? '🎯 ' : ''}
                    {ab}:
                  </span>
                  <span className="min-w-0 text-slate-400">
                    {desc ?? 'Sin descripción disponible.'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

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

      {/* Barra de progreso de Afinidad (3 etapas) / Cría */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-white">
            {status.phase === 'affinity' && `💗 ${AFFINITY_LABELS[status.affinityStage]}`}
            {status.phase === 'breeding' &&
              (status.affinityEstablished
                ? '❤️ Cría rápida (Afinidad ganada · 2× ritmo)'
                : '🥚 Produciendo huevo...')}
            {status.phase === 'growing' && '🌱 Esperando evolución de pre-evolución (1× XP)'}
            {status.phase === 'idle' && '⏸️ Completa la pareja para empezar'}
            {status.phase === 'paused' &&
              (status.pauseReason === 'incubators_full'
                ? `${status.affinityEstablished ? '❤️ Afinidad completada · ' : ''}🥚 Pausado: incubadoras del hábitat llenas`
                : status.pauseReason === 'waiting_evolution'
                  ? `${status.affinityEstablished ? '❤️ Afinidad completada · ' : ''}⏳ Pausado: cola llena esperando evolución`
                  : `${status.affinityEstablished ? '❤️ Afinidad completada · ' : ''}⏸️ Pausado: cola de evaluación llena (5/5)`)}
          </div>
          {status.secondsRemaining !== null && (
            <span className="font-mono text-xs font-bold text-emerald-300">
              {formatDuration(Math.ceil(status.secondsRemaining))}
            </span>
          )}
        </div>
        {status.phase === 'affinity' && status.pauseReason !== null && (
          <div className="mt-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[10px] font-medium text-amber-200">
            {status.pauseReason === 'incubators_full'
              ? '🥚 Incubadoras llenas: la puesta de huevo esperará, pero la afinidad sigue subiendo.'
              : status.pauseReason === 'waiting_evolution'
                ? '⏳ Cola llena esperando evolución: la puesta de huevo esperará, pero la afinidad sigue subiendo.'
                : '⏸️ Cola llena (5/5): la puesta de huevo esperará, pero la afinidad sigue subiendo.'}
          </div>
        )}
        {(status.phase === 'affinity' || status.phase === 'breeding') && (
          <div className="mt-2 space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all ${
                  status.phase === 'affinity' ? 'bg-pink-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${status.totalProgressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {status.hasDitto
                  ? 'Ditto siempre recorre Afinidad (60 %) + Cría (40 %)'
                  : status.affinityEstablished
                    ? 'Pareja natural consolidada (salta Afinidad)'
                    : 'Primera cría: 60 % Afinidad (3 etapas) + 40 % Cría'}
              </span>
              <span>{status.totalProgressPct}%</span>
            </div>
          </div>
        )}
      </div>

      {/* 1. Pareja de Cría (slots fijos ♂ izquierda / ♀ derecha) */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-400">
          Pareja de Cría ({status.breeders.length}/2)
        </h4>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {renderBreederSlot('M', leftBreeder, dittoIsLeft)}
          {renderBreederSlot('F', rightBreeder, dittoIsRight)}
        </div>
      </div>

      {/* 2. Cola / Evaluación (hasta 5 Pokémon creciendo a 1× XP) */}
      <div className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-300">
            Cola / Evaluación ({status.queue.length}/{MAX_BACKLOG_PER_GROUP}) · 1× XP
          </h4>
          {status.queue.length < MAX_BACKLOG_PER_GROUP && (
            <button
              type="button"
              onClick={() => setSlotPickerTarget('queue')}
              className="min-h-9 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-[11px] font-semibold text-emerald-300 hover:border-emerald-400/60"
            >
              + Traer del PC
            </button>
          )}
        </div>

        {status.queue.length === 0 ? (
          <p className="text-xs text-slate-400">
            No hay crías en la cola. Los huevos que eclosionen de esta Zona de Cría aparecerán aquí
            para subir de nivel y evaluarse.
          </p>
        ) : (
          <div className="space-y-2">
            {status.queue.map((mon) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;
              const canEnterHabitat = isSpeciesCompatibleWithHabitat(mon.speciesId, habitatId);
              const targetHabitatId = resolveTargetHabitatForPokemon(mon);
              const upgrade = status.candidateUpgrades[mon.uid];
              const exposureWarning = getPokemonExposureWarning(state, mon.uid, 'habitat');
              const queueTargetMatch = evaluateBreedingTargetMatch(mon, zoneTargets);
              return (
                <div
                  key={mon.uid}
                  className={`space-y-2 rounded-xl border p-2.5 ${
                    upgrade
                      ? 'border-amber-400/50 bg-slate-950/90'
                      : 'border-slate-800 bg-slate-950/75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={42} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-white">
                          <span>{sp.name}</span>
                          {mon.gender && (
                            <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                              {mon.gender === 'M' ? '♂' : '♀'}
                            </span>
                          )}
                          {isPerfectPokemon(mon) && <span title="Perfecto (6×31 IVs)">⭐</span>}
                          {mon.isShiny && <span className="text-amber-300">✨</span>}
                          {upgrade && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                              ⬆️ {upgrade.label}
                            </span>
                          )}
                          {exposureWarning && (
                            <span
                              className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
                              title={exposureWarning.message}
                            >
                              ⚠️ {exposureWarning.title}
                            </span>
                          )}
                          {mon.pendingAutoRelease && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-200">
                              ⏳ Espera hábitat
                            </span>
                          )}
                          {!canEnterHabitat && !sp.isFinalStage && (
                            <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] text-indigo-200">
                              ⏳ Espera evo
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Nv.{mon.level} · IVs {calculateIvPercent(mon.ivs)}% · Score{' '}
                          {calculateGeneticScore(mon)} ·{' '}
                          <span
                            className={
                              queueTargetMatch.matchesNature
                                ? 'font-semibold text-emerald-300'
                                : undefined
                            }
                          >
                            {queueTargetMatch.matchesNature ? '🎯' : ''}
                            {mon.nature}
                          </span>{' '}
                          ·{' '}
                          <span
                            className={
                              queueTargetMatch.matchesAbility
                                ? 'font-semibold text-emerald-300'
                                : undefined
                            }
                          >
                            {queueTargetMatch.matchesAbility ? '🎯' : ''}
                            {mon.ability}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {upgrade?.replacesUid ? (
                        <button
                          type="button"
                          onClick={() =>
                            store.replaceBreederInBreedingZone(
                              habitatId,
                              zone.id,
                              mon.uid,
                              upgrade.replacesUid!,
                            )
                          }
                          className="min-h-9 rounded-lg bg-amber-400 px-2.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                        >
                          🔄 Sustituir
                        </button>
                      ) : status.breeders.length < 2 ? (
                        <button
                          type="button"
                          onClick={() =>
                            store.assignPokemonToBreedingZone(habitatId, zone.id, mon.uid, 'breeder')
                          }
                          className="min-h-9 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                        >
                          ↑ A pareja
                        </button>
                      ) : null}
                      {targetHabitatId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRequestHouseOrRelease(mon.uid, 'habitat', targetHabitatId)
                          }
                          className="min-h-9 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                          title={`Enviar al hábitat ${getHabitatDisplayName(targetHabitatId, state.habitats[targetHabitatId].level)} para captura`}
                        >
                          {targetHabitatId === habitatId
                            ? 'Al hábitat'
                            : `A ${HABITAT_MAP[targetHabitatId].type}`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMoveZonePokemonUid(mon.uid)}
                        className="min-h-9 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        title="Mover directamente a otra Zona de Cría sin pasar por el PC"
                      >
                        🧬 Otra zona
                      </button>
                      <button
                        type="button"
                        onClick={() => store.moveToPc(mon.uid)}
                        className="min-h-9 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                      >
                        Al PC
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestHouseOrRelease(mon.uid, 'release')}
                        className="min-h-9 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                      >
                        Soltar
                      </button>
                    </div>
                  </div>
                  <IvGrid ivs={mon.ivs} />
                </div>
              );
            })}
          </div>
        )}
      </div>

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
                    <div className="font-bold text-white">Esperar última etapa evolutiva</div>
                    <div className="text-[11px] text-slate-400">
                      Retiene pre-evoluciones en la cola hasta evolucionar antes de soltarlas al
                      hábitat.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={effectiveSettings.autoReleaseFinalStageOnly}
                    disabled={!effectiveSettings.autoRelease}
                    onChange={(e) =>
                      store.updateBreedingZoneOptions(habitatId, zone.id, {
                        autoReleaseFinalStageOnly: e.target.checked,
                      })
                    }
                    className="mt-1 h-5 w-5 shrink-0 accent-emerald-500 disabled:opacity-40"
                  />
                </label>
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
                  store.clearBreedingZone(habitatId, zone.id);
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
                  ? 'Traer del PC a la Cola (1× XP)'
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
                  return (
                    <button
                      key={mon.uid}
                      type="button"
                      onClick={() => {
                        store.assignPokemonToBreedingZone(
                          habitatId,
                          zone.id,
                          mon.uid,
                          slotPickerTarget === 'queue' ? 'queue' : 'breeder',
                        );
                        setSlotPickerTarget(null);
                      }}
                      className="flex min-h-12 w-full flex-col gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-2 text-left hover:border-emerald-400/60"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={38} />
                          <div>
                            <div className="flex items-center gap-1 text-xs font-bold text-white">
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
                              {isPerfectPokemon(mon) && <span>⭐</span>}
                              {mon.isShiny && <span>✨</span>}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Nv.{mon.level} · IVs {calculateIvPercent(mon.ivs)}% · Score{' '}
                              {calculateGeneticScore(mon)} · {mon.location === 'pc' ? 'PC' : 'Cola'}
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
                  if (confirmAction.action === 'habitat') {
                    store.assignToHabitat(
                      confirmAction.uid,
                      confirmAction.targetHabitatId ?? habitatId,
                    );
                  } else {
                    store.releasePokemon(confirmAction.uid);
                  }
                  setConfirmAction(null);
                }}
                className="min-h-10 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
