import { useMemo, useState } from 'react';
import { HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getHabitatBreedingEggs,
  getHabitatBreedingZones,
  getHabitatEvolutionPreview,
  getHabitatIncubatorCount,
  getMaxBreedingZonesForLevel,
  getMaxIncubatorsForLevel,
  getNextBreedingZoneCost,
  getNextIncubatorCost,
  getPokemonGroupId,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  getZoneEvolutionPreview,
  getZoneMissingEvolutionItemWarning,
  isSpeciesCompatibleWithHabitatBreeding,
  MAX_BACKLOG_PER_GROUP,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { BreedingZoneDetail } from './BreedingZoneDetail';
import { EggGraphic } from './EggGraphic';
import { ItemIcon } from './ItemIcon';
import { PokemonSprite } from './PokemonSprite';

interface HabitatBreedingPanelProps {
  habitatId: HabitatId;
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  initialZoneId?: string | null;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
}

export function HabitatBreedingPanel({
  habitatId,
  state,
  store,
  hasActiveExpedition,
  initialZoneId = null,
  onStartMateSearch,
  onGoToActiveExpedition,
}: HabitatBreedingPanelProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(() => initialZoneId);
  const [assigningZoneId, setAssigningZoneId] = useState<string | null>(null);

  const habitat = state.habitats[habitatId];
  const config = HABITAT_MAP[habitatId];
  const zones = useMemo(() => getHabitatBreedingZones(habitat), [habitat]);
  const incubatorCount = getHabitatIncubatorCount(habitat);
  const maxIncubators = getMaxIncubatorsForLevel(habitat.level);
  const maxZones = getMaxBreedingZonesForLevel(habitat.level);
  const nextIncubatorCost = getNextIncubatorCost(habitat);
  const nextZoneCost = getNextBreedingZoneCost(habitat);
  const eggs = useMemo(() => getHabitatBreedingEggs(state, habitatId), [state, habitatId]);

  const activeZone = useMemo(
    () => (selectedZoneId ? zones.find((z) => z.id === selectedZoneId) ?? null : null),
    [selectedZoneId, zones],
  );

  // Especies compatibles presentes en el PC para asignar a una Zona de Cría vacía
  const assignablePcGroups = useMemo(() => {
    const byGroup = new Map<
      number,
      { groupId: number; sampleSpeciesId: number; count: number; sampleUid: string }
    >();
    for (const mon of state.pokemon) {
      if (mon.location !== 'pc') continue;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto) continue;
      if (!isSpeciesCompatibleWithHabitatBreeding(mon.speciesId, habitatId)) continue;
      const groupId = getPokemonGroupId(mon);
      const existing = byGroup.get(groupId);
      if (!existing) {
        byGroup.set(groupId, {
          groupId,
          sampleSpeciesId: mon.speciesId,
          count: 1,
          sampleUid: mon.uid,
        });
      } else {
        existing.count += 1;
      }
    }
    return Array.from(byGroup.values()).sort((a, b) => a.groupId - b.groupId);
  }, [state.pokemon, habitatId]);

  if (activeZone && activeZone.groupId !== null) {
    return (
      <BreedingZoneDetail
        habitatId={habitatId}
        zone={activeZone}
        state={state}
        store={store}
        hasActiveExpedition={hasActiveExpedition}
        onStartMateSearch={onStartMateSearch}
        onGoToActiveExpedition={onGoToActiveExpedition}
        onBack={() => setSelectedZoneId(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Incubadoras del Hábitat */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              🥚 Incubadoras de {config.name} ({eggs.length}/{incubatorCount})
            </h3>
            <p className="text-[11px] text-slate-400">
              Límite en Nv.{habitat.level}: hasta {maxIncubators} incubadoras
            </p>
          </div>
          {nextIncubatorCost !== null ? (
            <button
              type="button"
              disabled={state.money < nextIncubatorCost}
              onClick={() => store.buyHabitatIncubator(habitatId)}
              className="min-h-10 rounded-xl bg-indigo-500 px-3 text-xs font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              + Incubadora ({formatMoney(nextIncubatorCost)})
            </button>
          ) : (
            <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
              Máx. Nv.{habitat.level}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: incubatorCount }, (_, idx) => {
            const egg = eggs[idx];
            if (!egg) {
              return (
                <div
                  key={`empty-inc-${idx}`}
                  className="flex min-h-24 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-2 text-center text-[11px] text-slate-500"
                >
                  <span className="text-lg opacity-40">🥚</span>
                  <span>Libre</span>
                </div>
              );
            }
            const sp = getSpeciesById(egg.speciesId);
            const pct =
              egg.totalTicks > 0
                ? Math.max(0, Math.min(100, Math.round(((egg.totalTicks - egg.ticksRemaining) / egg.totalTicks) * 100)))
                : 100;
            return (
              <div
                key={egg.uid}
                className="flex flex-col items-center justify-between gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-2.5 text-center"
              >
                <EggGraphic
                  primaryType={sp?.types[0] ?? config.type}
                  secondaryType={sp?.types[1] ?? null}
                  speciesId={egg.speciesId}
                  size={44}
                />
                <div className="w-full min-w-0">
                  <div className="truncate text-[11px] font-bold text-white">
                    {sp?.name ?? `#${egg.speciesId}`}
                  </div>
                  <div className="font-mono text-[10px] font-semibold text-indigo-300">
                    {formatDuration(Math.ceil(egg.ticksRemaining))}
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-indigo-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Listado de Zonas de Cría del Hábitat */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              🧬 Zonas de Cría ({zones.length}/{maxZones} en Nv.{habitat.level})
            </h3>
            <p className="text-[11px] text-slate-400">
              Pulsa en una zona ocupada para abrir su recinto visual, pareja y cola de evaluación.
            </p>
          </div>
          {nextZoneCost !== null ? (
            <button
              type="button"
              disabled={state.money < nextZoneCost}
              onClick={() => store.buyHabitatBreedingZone(habitatId)}
              className="min-h-10 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              + Zona de Cría ({formatMoney(nextZoneCost)})
            </button>
          ) : (
            <span className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
              Máx. Nv.{habitat.level}
            </span>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {zones.map((zone, idx) => {
            const st = evaluateBreedingZoneStatus(state, habitatId, zone);
            if (zone.groupId === null) {
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setAssigningZoneId(zone.id)}
                  className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-700 bg-slate-950/60 p-4 text-center transition hover:border-emerald-400/70 hover:bg-slate-900"
                >
                  <span className="text-xs font-bold text-slate-300">
                    Zona de Cría #{idx + 1} · Vacía
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-400">
                    + Asignar especie compatible del PC
                  </span>
                </button>
              );
            }

            const sp = st.displaySpecies;
            const equippedEvoItemId = getZoneEquippedEvolutionItemId(zone);
            const equippedSpecialItemId = getZoneEquippedSpecialItemId(zone);
            const equippedEvoItem = getBreedingItemById(equippedEvoItemId);
            const equippedSpecialItem = getBreedingItemById(equippedSpecialItemId);
            const missingEvoWarning =
              zone.autoRelease && zone.autoReleaseFinalStageOnly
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

            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedZoneId(zone.id)}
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
                        {zone.autoRelease && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                            Auto
                          </span>
                        )}
                        {zone.autoReplaceBreeders && (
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
          })}
        </div>
      </div>

      {/* Modal para asignar especie del PC a una Zona de Cría vacía */}
      {assigningZoneId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          data-focus-scope="modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Asignar especie a Zona de Cría ({config.type})
              </h3>
              <button
                type="button"
                onClick={() => setAssigningZoneId(null)}
                className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {assignablePcGroups.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No tienes Pokémon compatibles en el PC para {config.name}.
                </p>
              ) : (
                assignablePcGroups.map((entry) => {
                  const sp = getSpeciesById(entry.sampleSpeciesId);
                  if (!sp) return null;
                  const evoPreview = getHabitatEvolutionPreview(
                    sp.id,
                    habitatId,
                    state.discoveredSpeciesIds,
                  );
                  return (
                    <button
                      key={entry.groupId}
                      type="button"
                      onClick={() => {
                        const ok = store.assignPokemonToBreedingZone(
                          habitatId,
                          assigningZoneId,
                          entry.sampleUid,
                          'breeder',
                        );
                        if (ok) {
                          setSelectedZoneId(assigningZoneId);
                        }
                        setAssigningZoneId(null);
                      }}
                      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2 text-left hover:border-emerald-400/60"
                    >
                      <div className="flex items-center gap-2.5">
                        <PokemonSprite slug={sp.slug} name={sp.name} size={40} />
                        <div>
                          <div className="text-xs font-bold text-white">{sp.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {entry.count} en PC
                            {evoPreview
                              ? ` · Evoluciona aquí → ${evoPreview.isDiscovered ? evoPreview.targetName : '?'}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                        Asignar
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
