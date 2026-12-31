import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  evaluateBreedingZoneStatus,
  findBreedingZone,
  getActiveTutorialStep,
  getHabitatBreedingAttentionCount,
  getHabitatBreedingZones,
  getHabitatEffectiveBreedingSettings,
  getMaxBreedingZonesForLevel,
  getNextBreedingZoneCost,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { formatMoney } from '../utils/formatters';
import { AssignPcToZoneModal } from './AssignPcToZoneModal';
import { BreedingSettingsEditor } from './BreedingSettingsEditor';
import { BreedingZoneCard } from './BreedingZoneCard';
import { PokemonSprite } from './PokemonSprite';

interface HabitatBreedingPanelProps {
  habitatId: HabitatId;
  state: SaveState;
  store: GameStore;
  onSelectZone: (zoneId: string) => void;
}

export function HabitatBreedingPanel({
  habitatId,
  state,
  store,
  onSelectZone,
}: HabitatBreedingPanelProps) {
  const [assigningZoneId, setAssigningZoneId] = useState<string | null>(null);
  const [habitatSettingsOpen, setHabitatSettingsOpen] = useState(false);

  const habitat = state.habitats[habitatId];
  const habitatBreedingSettings = getHabitatEffectiveBreedingSettings(state, habitatId);
  const habitatName = getHabitatDisplayName(habitatId, habitat.level);
  const zones = useMemo(() => getHabitatBreedingZones(habitat), [habitat]);
  const maxZones = getMaxBreedingZonesForLevel(habitat.level);
  const nextZoneCost = getNextBreedingZoneCost(habitat);
  const attentionCount = useMemo(
    () => getHabitatBreedingAttentionCount(state, habitatId),
    [state, habitatId],
  );

  return (
    <div className="space-y-2.5">
      {/* Bloque inline de Zonas de Cría del hábitat */}
      <div
        className={`hgss-plate space-y-2.5 p-2.5 sm:p-3.5 ${
          getActiveTutorialStep(state) === 'breed_caterpies' && habitatId === 'bicho'
            ? 'tutorial-highlight border-amber-400'
            : ''
        }`}
      >
        <div className="flex flex-nowrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="truncate text-sm font-bold leading-tight text-white">
              🧬 Zonas de Cría ({zones.length}/{maxZones})
            </h3>
            {attentionCount > 0 && (
              <span
                className="shrink-0 rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[10px] leading-none font-bold text-amber-300"
                title={`${attentionCount} zona(s) requieren atención`}
              >
                ⚠️ {attentionCount}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {nextZoneCost !== null ? (
              <button
                type="button"
                disabled={state.money < nextZoneCost}
                onClick={() => store.buyHabitatBreedingZone(habitatId)}
                className="hgss-btn hgss-btn-safari min-h-9 px-2.5 text-[11px] font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
              >
                + Zona ({formatMoney(nextZoneCost)})
              </button>
            ) : (
              <span className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-semibold text-slate-400">
                Máx.
              </span>
            )}
            <button
              type="button"
              aria-label="Ajustes de cría del hábitat"
              title={`Ajustes (${habitatBreedingSettings.isCustom ? 'Hábitat' : 'Global'})`}
              onClick={() => setHabitatSettingsOpen((prev) => !prev)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border text-sm transition ${
                habitatBreedingSettings.isCustom
                  ? 'border-indigo-400/70 bg-indigo-500/20 text-indigo-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
              }`}
            >
              ⚙️
            </button>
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

        <div className="grid grid-cols-2 gap-2">
          {zones.map((zone, idx) => {
            const st = evaluateBreedingZoneStatus(state, habitatId, zone);
            if (zone.groupId === null) {
              const srcZone = zone.supplySource
                ? findBreedingZone(state, zone.supplySource.habitatId, zone.supplySource.zoneId)
                : null;
              const srcSpecies = srcZone?.groupId ? getSpeciesById(srcZone.groupId) : null;
              const srcHabType = zone.supplySource
                ? HABITAT_MAP[zone.supplySource.habitatId].type
                : null;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setAssigningZoneId(zone.id)}
                  className={`flex min-h-[84px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-dashed p-3 text-center transition ${
                    zone.supplySource
                      ? 'border-cyan-400/60 bg-cyan-950/20 hover:border-cyan-300'
                      : 'border-slate-700 bg-slate-950/60 hover:border-emerald-400/70 hover:bg-slate-900'
                  }`}
                >
                  {zone.supplySource ? (
                    <>
                      <div className="flex items-center gap-1">
                        {srcSpecies && (
                          <PokemonSprite slug={srcSpecies.slug} name={srcSpecies.name} size={28} />
                        )}
                        <span className="text-xs font-bold text-cyan-200">
                          🔗 {srcSpecies?.name ?? 'Enlazada'}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-cyan-300/80">
                        Esperando ♂/♀ ({srcHabType})
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-lg font-bold text-emerald-400">+</span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        Zona #{idx + 1}
                      </span>
                    </>
                  )}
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
                onSelect={() => onSelectZone(zone.id)}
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
          onAssigned={(_hId, zId) => onSelectZone(zId)}
          onClose={() => setAssigningZoneId(null)}
        />
      )}
    </div>
  );
}
