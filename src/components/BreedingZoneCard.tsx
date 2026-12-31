import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import {
  getCrossSpeciesBreedingPair,
  getSpeciesById,
  getSpeciesGenderMode,
} from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  findSupplyTargetForSource,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneMissingEvolutionItemWarning,
  MAX_BACKLOG_PER_GROUP,
  resolveEffectiveZoneSettings,
  type BreedingZoneStatus,
} from '../engine';
import type { BreedingZoneState, HabitatId, SaveState } from '../types';
import { ItemIcon } from './ItemIcon';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface BreedingZoneCardProps {
  habitatId: HabitatId;
  zone: BreedingZoneState;
  state: SaveState;
  status?: BreedingZoneStatus;
  showHabitatBadge?: boolean;
  onSelect: () => void;
}

export function BreedingZoneCard({
  habitatId,
  zone,
  state,
  status,
  showHabitatBadge = false,
  onSelect,
}: BreedingZoneCardProps) {
  const st = status ?? evaluateBreedingZoneStatus(state, habitatId, zone);
  const effectiveSettings = resolveEffectiveZoneSettings(state, habitatId, zone).settings;
  const habitatConfig = HABITAT_MAP[habitatId];
  const sp = st.displaySpecies;
  const equippedEvoItemId = getZoneEquippedEvolutionItemId(zone);
  const equippedSpecialItemId = getZoneEquippedSpecialItemId(zone);
  const equippedEvoItem = getBreedingItemById(equippedEvoItemId);
  const equippedSpecialItem = getBreedingItemById(equippedSpecialItemId);
  const supplyTarget = findSupplyTargetForSource(state, habitatId, zone.id);
  const hasSupplyLink = Boolean(zone.supplySource || supplyTarget);
  const missingEvoWarning =
    effectiveSettings.autoRelease && effectiveSettings.autoReleaseFinalStageOnly
      ? getZoneMissingEvolutionItemWarning(zone, habitatId)
      : null;
  const missingMateLabel = (() => {
    if (st.hasValidPair) return null;
    if (st.breeders.length === 0) return 'Sin padres';
    if (st.breeders.length === 1) {
      const solo = st.breeders[0];
      const soloSp = getSpeciesById(solo.speciesId);
      if (soloSp?.isDitto) return 'Falta pareja';
      if (solo.gender === null) return 'Falta Ditto';
      if (soloSp) {
        const gm = getSpeciesGenderMode(soloSp);
        const hasCrossPair =
          getCrossSpeciesBreedingPair(zone.groupId ?? soloSp.id) !== undefined;
        if ((gm === 'male_only' || gm === 'female_only') && !hasCrossPair) {
          return 'Falta Ditto';
        }
      }
      return solo.gender === 'M' ? 'Falta ♀' : 'Falta ♂';
    }
    return null;
  })();

  const primaryBadge: { label: string; className: string } | null = (() => {
    if (missingEvoWarning) {
      return {
        label: '⚠️ Falta objeto',
        className: 'bg-amber-500/25 text-amber-200',
      };
    }
    if (st.hasNaturalMateAvailable) {
      return {
        label: '💡 Pareja lista',
        className: 'bg-fuchsia-500/20 text-fuchsia-200',
      };
    }
    if (st.betterMaleCandidate || st.betterFemaleCandidate || st.betterGenderlessCandidate) {
      return {
        label: '⬆️ Mejor padre',
        className: 'bg-amber-500/20 text-amber-200',
      };
    }
    if (st.canCompletePair) {
      return {
        label: '💞 Completa pareja',
        className: 'bg-emerald-500/20 text-emerald-200',
      };
    }
    if (st.phase === 'paused') {
      return {
        label:
          st.pauseReason === 'incubators_full'
            ? '🥚 Incubadoras llenas'
            : st.pauseReason === 'waiting_evolution'
              ? '⏳ Esperando evo'
              : '⏸️ Rancho lleno',
        className: 'bg-rose-500/20 text-rose-200',
      };
    }
    if (st.phase === 'growing') {
      return {
        label: '🌱 Creciendo',
        className: 'bg-sky-500/20 text-sky-200',
      };
    }
    if (missingMateLabel) {
      return {
        label: missingMateLabel,
        className: 'bg-sky-500/15 text-sky-200',
      };
    }
    return null;
  })();

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex min-w-0 flex-col justify-between gap-1.5 rounded-2xl border p-2.5 text-left transition hover:border-emerald-400/70 ${
        st.needsAttention
          ? 'border-amber-400/50 bg-slate-950/90'
          : 'border-slate-800 bg-slate-950/75'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {sp && <PokemonSprite slug={sp.slug} name={sp.name} size={38} />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 text-xs font-bold text-white">
            {showHabitatBadge && (
              <span
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded"
                style={{ backgroundColor: `${habitatConfig.accentColor}28` }}
                title={`${getHabitatDisplayName(habitatId, state.habitats[habitatId].level)} (${habitatConfig.type})`}
              >
                <TypeIcon type={habitatConfig.type} size={14} />
              </span>
            )}
            <span className="truncate">{sp?.name ?? `#${zone.groupId}`}</span>
            {st.needsAttention && (
              <span className="shrink-0 text-[10px]" title="Requiere atención" aria-label="Requiere atención">
                ⚠️
              </span>
            )}
            {st.hasDitto && (
              <span className="shrink-0 text-[10px]" title="Con Ditto">
                🟣
              </span>
            )}
            {hasSupplyLink && (
              <span
                className="shrink-0 text-[10px]"
                title={
                  zone.supplySource
                    ? 'Recibiendo pareja desde otra Zona de Cría'
                    : 'Abasteciendo pareja a otra Zona de Cría'
                }
              >
                🔗
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="truncate">
              {st.breeders.length}/2 · Rancho {st.queue.length}/{MAX_BACKLOG_PER_GROUP}
            </span>
            {equippedEvoItem && (
              <span
                className="shrink-0"
                title={`${equippedEvoItem.name}: ${equippedEvoItem.shortEffect}`}
              >
                <ItemIcon itemId={equippedEvoItem.id} size={14} />
              </span>
            )}
            {equippedSpecialItem && (
              <span
                className="shrink-0"
                title={`${equippedSpecialItem.name}: ${equippedSpecialItem.shortEffect}`}
              >
                <ItemIcon itemId={equippedSpecialItem.id} size={14} />
              </span>
            )}
          </div>
        </div>
      </div>

      {primaryBadge && (
        <div className="flex items-center">
          <span
            className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${primaryBadge.className}`}
          >
            {primaryBadge.label}
          </span>
        </div>
      )}
    </button>
  );
}
