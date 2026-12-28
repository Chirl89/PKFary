import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  getHabitatBreedingEggs,
  getHabitatBreedingZones,
  getHabitatEffectiveBreedingSettings,
  getHabitatIncubatorCount,
  getMaxBreedingZonesForLevel,
  getMaxIncubatorsForLevel,
  getNextBreedingZoneCost,
  getNextIncubatorCost,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { AssignPcToZoneModal } from './AssignPcToZoneModal';
import { BreedingSettingsEditor } from './BreedingSettingsEditor';
import { BreedingZoneCard } from './BreedingZoneCard';
import { BreedingZoneDetail } from './BreedingZoneDetail';
import { EggGraphic } from './EggGraphic';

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
  const [habitatSettingsOpen, setHabitatSettingsOpen] = useState(false);

  const habitat = state.habitats[habitatId];
  const habitatBreedingSettings = getHabitatEffectiveBreedingSettings(state, habitatId);
  const config = HABITAT_MAP[habitatId];
  const habitatName = getHabitatDisplayName(habitatId, habitat.level);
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
              🥚 Incubadoras de {habitatName} ({eggs.length}/{incubatorCount})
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
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHabitatSettingsOpen((prev) => !prev)}
              className={`min-h-10 rounded-xl border px-3 text-xs font-bold transition ${
                habitatBreedingSettings.isCustom
                  ? 'border-indigo-400/70 bg-indigo-500/20 text-indigo-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
              }`}
            >
              ⚙️ Ajustes {habitatBreedingSettings.isCustom ? '(Hábitat)' : '(Global)'}
            </button>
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
        </div>

        {habitatSettingsOpen && (
          <div className="space-y-2.5 rounded-xl border border-indigo-500/35 bg-slate-950/85 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-white">
                Ajustes de Cría en {habitatName}{' '}
                <span className="text-[11px] font-semibold text-indigo-300">
                  ({habitatBreedingSettings.isCustom ? 'Personalizado' : 'Heredado de Global'})
                </span>
              </div>
              {habitatBreedingSettings.isCustom && (
                <button
                  type="button"
                  onClick={() => store.updateHabitatBreedingSettingsOverride(habitatId, null)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-emerald-400/60"
                >
                  Restablecer a global
                </button>
              )}
            </div>
            <BreedingSettingsEditor
              settings={habitatBreedingSettings.settings}
              onChange={(patch) => store.updateHabitatBreedingSettingsOverride(habitatId, patch)}
              compact
            />
          </div>
        )}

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

            return (
              <BreedingZoneCard
                key={zone.id}
                habitatId={habitatId}
                zone={zone}
                state={state}
                status={st}
                onSelect={() => setSelectedZoneId(zone.id)}
              />
            );
          })}
        </div>
      </div>

      {/* Modal para asignar especie del PC a una Zona de Cría vacía */}
      {assigningZoneId && (
        <AssignPcToZoneModal
          habitatId={habitatId}
          zoneId={assigningZoneId}
          state={state}
          store={store}
          onAssigned={(_hId, zId) => setSelectedZoneId(zId)}
          onClose={() => setAssigningZoneId(null)}
        />
      )}
    </div>
  );
}
