import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import {
  getCrossSpeciesBreedingPair,
  getSpeciesById,
  getSpeciesGenderMode,
} from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneEvolutionPreview,
  getZoneMissingEvolutionItemWarning,
  MAX_BACKLOG_PER_GROUP,
  resolveEffectiveZoneSettings,
  type BreedingZoneStatus,
} from '../engine';
import type { BreedingZoneState, HabitatId, SaveState } from '../types';
import { formatDuration } from '../utils/formatters';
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
  const missingEvoWarning =
    effectiveSettings.autoRelease && effectiveSettings.autoReleaseFinalStageOnly
      ? getZoneMissingEvolutionItemWarning(zone, habitatId)
      : null;
  const evoPreview = sp
    ? getZoneEvolutionPreview(
        sp.id,
        habitatId,
        equippedEvoItemId,
        state.discoveredSpeciesIds,
      )
    : null;
  const missingMateLabel = (() => {
    if (st.hasValidPair) return null;
    if (st.breeders.length === 0) return 'Sin reproductores';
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

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 text-left transition hover:border-emerald-400/70 ${
        st.needsAttention
          ? 'border-amber-400/50 bg-slate-950/90'
          : 'border-slate-800 bg-slate-950/75'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {sp && <PokemonSprite slug={sp.slug} name={sp.name} size={48} />}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-white">
              {showHabitatBadge && (
                <span
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: `${habitatConfig.accentColor}28` }}
                  title={`${getHabitatDisplayName(habitatId, state.habitats[habitatId].level)} (${habitatConfig.type})`}
                >
                  <TypeIcon type={habitatConfig.type} size={16} />
                </span>
              )}
              <span className="truncate">{sp?.name ?? `#${zone.groupId}`}</span>
              {st.needsAttention && (
                <span
                  className="rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-amber-300"
                  title="Requiere atención"
                  aria-label="Requiere atención"
                >
                  ⚠️
                </span>
              )}
              {st.hasDitto && (
                <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[9px] text-fuchsia-200">
                  🟣 Ditto
                </span>
              )}
              {effectiveSettings.autoRelease && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                  Auto
                </span>
              )}
              {effectiveSettings.autoReplaceBreeders && (
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200">
                  🔄 Auto-padres
                </span>
              )}
              {equippedEvoItem && (
                <span
                  className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200"
                  title={`${equippedEvoItem.name}: ${equippedEvoItem.shortEffect}`}
                >
                  <ItemIcon itemId={equippedEvoItem.id} size={14} />
                  <span>{equippedEvoItem.name}</span>
                </span>
              )}
              {equippedSpecialItem && (
                <span
                  className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] text-indigo-200"
                  title={`${equippedSpecialItem.name}: ${equippedSpecialItem.shortEffect}`}
                >
                  <ItemIcon itemId={equippedSpecialItem.id} size={14} />
                  <span>{equippedSpecialItem.name}</span>
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400">
              Pareja {st.breeders.length}/2 · Cola {st.queue.length}/{MAX_BACKLOG_PER_GROUP}
            </div>
            {evoPreview && (
              <div className="mt-0.5 text-[10px] font-semibold text-indigo-300">
                ✨ Evoluciona aquí → {evoPreview.isDiscovered ? evoPreview.targetName : '?'}
              </div>
            )}
          </div>
        </div>

        {st.secondsRemaining !== null && (
          <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
            {formatDuration(Math.ceil(st.secondsRemaining))}
          </span>
        )}
      </div>

      {/* Avisos relevantes */}
      <div className="flex flex-wrap gap-1 text-[10px]">
        {missingEvoWarning && (
          <span className="rounded-md bg-amber-500/25 px-1.5 py-0.5 font-semibold text-amber-200">
            ⚠️ Falta objeto evolutivo
          </span>
        )}
        {st.hasNaturalMateAvailable && (
          <span className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 font-semibold text-fuchsia-200">
            💡 Pareja natural lista
          </span>
        )}
        {(st.betterMaleCandidate || st.betterFemaleCandidate || st.betterGenderlessCandidate) && (
          <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-200">
            ⬆️ Mejor reproductor
          </span>
        )}
        {st.canCompletePair && (
          <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-semibold text-emerald-200">
            💞 Completa pareja
          </span>
        )}
        {st.phase === 'growing' && (
          <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 font-semibold text-sky-200">
            🌱 Creciendo
          </span>
        )}
        {missingMateLabel && (
          <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200">
            {missingMateLabel}
          </span>
        )}
        {st.phase === 'paused' && (
          <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-200">
            {st.pauseReason === 'incubators_full'
              ? '🥚 Incubadoras llenas'
              : st.pauseReason === 'waiting_evolution'
                ? '⏳ Esperando evo'
                : '⏸️ Cola llena'}
          </span>
        )}
        {st.phase === 'affinity' && (
          <span className="rounded-md bg-pink-500/15 px-1.5 py-0.5 font-semibold text-pink-200">
            💗 Afinidad {st.affinityStage}/3
          </span>
        )}
        {st.phase === 'affinity' && st.pauseReason !== null && (
          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200">
            {st.pauseReason === 'incubators_full'
              ? '🥚 Puesta en espera'
              : st.pauseReason === 'waiting_evolution'
                ? '⏳ Esperando evo'
                : '⏸️ Cola llena'}
          </span>
        )}
        {st.phase === 'breeding' && (
          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-200">
            {st.affinityEstablished ? '❤️ Cría rápida' : '🥚 Criando'}
          </span>
        )}
      </div>

      {(st.phase === 'affinity' || st.phase === 'breeding') && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all ${
              st.phase === 'affinity' ? 'bg-pink-400' : 'bg-emerald-400'
            }`}
            style={{ width: `${st.totalProgressPct}%` }}
          />
        </div>
      )}
    </button>
  );
}
