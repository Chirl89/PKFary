import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import {
  evaluateBreedingZoneStatus,
  getHabitatBreedingZones,
  getHabitatEffectiveBreedingSettings,
  getMaxBreedingZonesForLevel,
  getNextBreedingZoneCost,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { formatMoney } from '../utils/formatters';
import { AssignPcToZoneModal } from './AssignPcToZoneModal';
import { BreedingSettingsEditor } from './BreedingSettingsEditor';
import { BreedingZoneCard } from './BreedingZoneCard';
import { BreedingZoneDetail } from './BreedingZoneDetail';
import { TypeIcon } from './TypeIcon';

interface HabitatBreedingPanelProps {
  habitatId: HabitatId;
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onBack: () => void;
}

export function HabitatBreedingPanel({
  habitatId,
  state,
  store,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onBack,
}: HabitatBreedingPanelProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [assigningZoneId, setAssigningZoneId] = useState<string | null>(null);
  const [habitatSettingsOpen, setHabitatSettingsOpen] = useState(false);

  const habitat = state.habitats[habitatId];
  const habitatBreedingSettings = getHabitatEffectiveBreedingSettings(state, habitatId);
  const config = HABITAT_MAP[habitatId];
  const habitatName = getHabitatDisplayName(habitatId, habitat.level);
  const zones = useMemo(() => getHabitatBreedingZones(habitat), [habitat]);
  const maxZones = getMaxBreedingZonesForLevel(habitat.level);
  const nextZoneCost = getNextBreedingZoneCost(habitat);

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
    <div className="space-y-3">
      {/* Cabecera de retorno al hábitat */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="hgss-btn hgss-btn-steel inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold"
        >
          <span>← Volver a {habitatName}</span>
        </button>
        <div className="hidden items-center gap-1.5 sm:flex">
          <TypeIcon type={config.type} size={18} />
          <span className="text-xs font-bold text-slate-300">
            {config.type} · Nv.{habitat.level}
          </span>
        </div>
      </div>

      {/* Listado de Zonas de Cría del Hábitat */}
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
