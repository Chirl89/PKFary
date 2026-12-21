import { useMemo, useState } from 'react';
import { getExpeditionZonesByRegion } from '../data/expeditions';
import {
  getRegionDexProgress,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import {
  canStartExpedition,
  getRegionLockReason,
  getStarterExpeditionPassSecondsRemaining,
  getStarterExpeditionPasses,
  getZoneEncounterPool,
  LEGENDARY_RADAR_PE_COST,
  STARTER_EXPEDITION_MAX_PASSES,
  STARTER_EXPEDITION_ZONE_ID,
  type ExpeditionSession,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { CaptureScene } from '../components/CaptureScene';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

interface ExpeditionViewProps {
  state: SaveState;
  activeExpedition: ExpeditionSession | null;
  store: GameStore;
}

export function ExpeditionView({
  state,
  activeExpedition,
  store,
}: ExpeditionViewProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>('kanto');
  const [radarByZone, setRadarByZone] = useState<Record<string, boolean>>({});

  const discoveredSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );
  const starterPasses = getStarterExpeditionPasses(state);
  const nextPassSeconds = getStarterExpeditionPassSecondsRemaining(state);

  const regionProgressList = useMemo(
    () =>
      REGIONS.map((region) => ({
        region,
        unlocked: isRegionUnlocked(region.id, state.discoveredSpeciesIds),
        progress: getRegionDexProgress(region.id, state.discoveredSpeciesIds),
      })),
    [state.discoveredSpeciesIds],
  );

  const selectedRegionEntry =
    regionProgressList.find((r) => r.region.id === selectedRegionId) ??
    regionProgressList[0];

  const zonesForRegion = useMemo(
    () => getExpeditionZonesByRegion(selectedRegionEntry.region.id),
    [selectedRegionEntry.region.id],
  );

  const lockReason = getRegionLockReason(state, selectedRegionEntry.region.id);

  if (activeExpedition) {
    return (
      <CaptureScene
        state={state}
        session={activeExpedition}
        onAction={(action, ballId) => store.performSafariAction(action, ballId)}
        onNextEncounter={store.nextExpeditionEncounter}
        onExit={store.exitExpedition}
      />
    );
  }

  return (
    <section className="space-y-4">
      {/* Cabecera de expediciones por región */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Expediciones por Región y Zona
            </h2>
            <p className="text-xs text-slate-400">
              Explora las 8 zonas icónicas de cada región. Completa el 100 % de su Pokédex (Legendarios incluidos) para desbloquear la siguiente región.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200"
              title="Pases gratuitos para Kanto · Bosque Verde: se recarga 1 cada 4 horas (máximo 6)."
            >
              🎟️ Pases Kanto: {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES}
              {nextPassSeconds > 0 && (
                <span className="ml-1.5 font-mono text-[11px] text-amber-300/80">
                  (+1 en {formatDuration(nextPassSeconds)})
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Selector de Regiones (Gen I -> Gen IX) */}
        <div className="flex gap-2 overflow-x-auto pb-1.5">
          {regionProgressList.map(({ region, unlocked, progress }) => {
            const isSelected = region.id === selectedRegionEntry.region.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setSelectedRegionId(region.id)}
                className={`flex min-h-14 shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-slate-800/95 shadow-sm'
                    : unlocked
                      ? 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                      : 'border-slate-800/70 bg-slate-950/50 opacity-75 hover:opacity-100'
                }`}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-lg"
                  style={{ backgroundColor: `${region.accentColor}26` }}
                >
                  {region.icon}
                </span>
                <div className="min-w-24">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">
                      {region.name}
                    </span>
                    {!unlocked ? (
                      <span className="text-[10px] text-slate-400" aria-label="Bloqueada">
                        🔒
                      </span>
                    ) : progress.completed ? (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                        100%
                      </span>
                    ) : (
                      <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-slate-300">
                        {region.generationLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {progress.discovered}/{progress.total} especies
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progreso de la región seleccionada */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
              style={{ backgroundColor: `${selectedRegionEntry.region.accentColor}26` }}
            >
              {selectedRegionEntry.region.icon}
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                {selectedRegionEntry.region.name} ({selectedRegionEntry.region.generationLabel})
              </h3>
              <p className="text-xs text-slate-400">
                Pokédex regional: {selectedRegionEntry.progress.discovered}/
                {selectedRegionEntry.progress.total} ({selectedRegionEntry.progress.percent}%)
              </p>
            </div>
          </div>

          {selectedRegionEntry.progress.completed ? (
            <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
              ✓ Región completada
            </span>
          ) : (
            <span className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-slate-300">
              Faltan {selectedRegionEntry.progress.missingSpeciesIds.length} especies
            </span>
          )}
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-950">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${selectedRegionEntry.progress.percent}%` }}
          />
        </div>

        {lockReason && (
          <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs font-medium text-amber-200">
            🔒 {lockReason}
          </div>
        )}
      </div>

      {/* Zonas icónicas de la región */}
      <div className="grid gap-3 md:grid-cols-2">
        {zonesForRegion.map((zone) => {
          const fullPool = getZoneEncounterPool(zone);
          const activePool = getZoneEncounterPool(zone, state.discoveredSpeciesIds);
          const pendingLegendaries = activePool.legendaries;
          const totalLegendaries = fullPool.legendaries.length;
          const radarEnabled =
            Boolean(radarByZone[zone.id]) && pendingLegendaries.length > 0;

          const startCheck = canStartExpedition(state, zone.id, {
            useLegendaryRadar: radarEnabled,
          });
          const isStarterZone = zone.id === STARTER_EXPEDITION_ZONE_ID;
          const willUseFreePass = isStarterZone && starterPasses > 0;

          const discoveredInPool = fullPool.all.filter((sp) =>
            discoveredSet.has(sp.id),
          ).length;

          // Muestra hasta 5 sprites representativos (priorizando no descubiertos)
          const previewSpecies = [
            ...activePool.all.filter((sp) => !discoveredSet.has(sp.id)),
            ...activePool.all.filter((sp) => discoveredSet.has(sp.id)),
          ].slice(0, 5);

          return (
            <article
              key={zone.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                !selectedRegionEntry.unlocked
                  ? 'border-slate-800/70 bg-slate-950/60 opacity-75'
                  : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl"
                      style={{ backgroundColor: `${zone.accentColor}26` }}
                      aria-hidden="true"
                    >
                      {zone.icon}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-sm font-bold text-white">{zone.zoneLabel}</h4>
                        {fullPool.all.length > 0 && discoveredInPool >= fullPool.all.length && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                            ✓ 100%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Nv. {zone.levelRange[0]}–{zone.levelRange[1]} · {zone.safariBalls} Balls ·{' '}
                        {zone.encountersPerRun} encuentros
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-bold text-amber-300">
                      {willUseFreePass
                        ? '🎟️ Gratis (1 pase)'
                        : formatMoney(zone.entryCost)}
                    </div>
                    {radarEnabled && (
                      <div className="text-[11px] font-bold text-fuchsia-300">
                        + {LEGENDARY_RADAR_PE_COST} PE
                      </div>
                    )}
                  </div>
                </div>

                <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                  {zone.description}
                </p>

                {/* Tipos predominantes */}
                <div className="flex flex-wrap items-center gap-1">
                  {zone.types.slice(0, 4).map((t) => (
                    <TypeBadge key={t} type={t} />
                  ))}
                  {zone.types.length > 4 && (
                    <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                      +{zone.types.length - 4}
                    </span>
                  )}
                  {totalLegendaries > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        pendingLegendaries.length > 0
                          ? 'bg-fuchsia-500/20 text-fuchsia-200'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {pendingLegendaries.length > 0
                        ? `♛ ${pendingLegendaries.length}/${totalLegendaries} Legendarios pendientes`
                        : `♛ ${totalLegendaries}/${totalLegendaries} capturados`}
                    </span>
                  )}
                </div>

                {/* Avistamientos */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/60 px-3 py-2">
                  <div className="flex items-center gap-1">
                    {previewSpecies.length > 0 ? (
                      previewSpecies.map((sp) => (
                        <div
                          key={sp.id}
                          title={`${sp.name}${sp.isLegendary ? ' (Legendario)' : ''}`}
                          className={discoveredSet.has(sp.id) ? '' : 'opacity-80'}
                        >
                          <PokemonSprite slug={sp.slug} name={sp.name} size={34} />
                        </div>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Sin especies en este bioma
                      </span>
                    )}
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    <div>
                      Pool: <strong className="text-white">{fullPool.all.length}</strong>
                    </div>
                    <div>
                      Vistos:{' '}
                      <strong className="text-emerald-300">
                        {discoveredInPool}/{fullPool.all.length}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Toggle Radar Legendario (10 PE) */}
                {selectedRegionEntry.unlocked && pendingLegendaries.length > 0 && (
                  <label className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/20 px-3 py-1.5 text-xs">
                    <span className="font-semibold text-fuchsia-200">
                      ✨ Radar Legendario ({LEGENDARY_RADAR_PE_COST} PE · ×5 aparición)
                    </span>
                    <input
                      type="checkbox"
                      checked={radarEnabled}
                      onChange={(e) =>
                        setRadarByZone((prev) => ({
                          ...prev,
                          [zone.id]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-fuchsia-400"
                    />
                  </label>
                )}
              </div>

              <button
                type="button"
                disabled={!startCheck.ok}
                onClick={() =>
                  store.startExpedition(zone.id, {
                    useLegendaryRadar: radarEnabled,
                  })
                }
                className={`min-h-11 w-full rounded-xl px-4 text-xs font-bold transition ${
                  startCheck.ok
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'cursor-not-allowed bg-slate-800 text-slate-400'
                }`}
              >
                {!selectedRegionEntry.unlocked
                  ? 'Región bloqueada'
                  : fullPool.all.length === 0
                    ? 'Sin especies en este bioma'
                    : !startCheck.ok
                      ? startCheck.error
                      : willUseFreePass
                        ? `Explorar con pase gratis${radarEnabled ? ` + ${LEGENDARY_RADAR_PE_COST} PE` : ''}`
                        : `Explorar (${formatMoney(zone.entryCost)}${radarEnabled ? ` + ${LEGENDARY_RADAR_PE_COST} PE` : ''})`}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
