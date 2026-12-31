import { useEffect, useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  findBreedingZone,
  getGlobalBreedingSettings,
  getOrderedGlobalBreedingZones,
  type GlobalBreedingZoneEntry,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { AssignPcToZoneModal } from './AssignPcToZoneModal';
import { BreedingSettingsEditor } from './BreedingSettingsEditor';
import { BreedingZoneCard } from './BreedingZoneCard';
import { BreedingZoneDetail } from './BreedingZoneDetail';
import { TypeIcon } from './TypeIcon';

type GlobalBreedingFilter = 'all' | 'attention' | 'active' | 'inactive' | 'empty';

interface AllBreedingZonesPanelProps {
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  initialTarget?: { habitatId: HabitatId; zoneId: string } | null;
  onConsumeInitialTarget?: () => void;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onBackToHabitat?: () => void;
}

export function AllBreedingZonesPanel({
  state,
  store,
  hasActiveExpedition,
  initialTarget = null,
  onConsumeInitialTarget,
  onStartMateSearch,
  onGoToActiveExpedition,
  onBackToHabitat,
}: AllBreedingZonesPanelProps) {
  const [filter, setFilter] = useState<GlobalBreedingFilter>('all');
  const [selectedTarget, setSelectedTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
  } | null>(() => initialTarget);
  const [assigningTarget, setAssigningTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
  } | null>(null);
  const [showAllEmptyInAllView, setShowAllEmptyInAllView] = useState(false);
  const [globalSettingsOpen, setGlobalSettingsOpen] = useState(false);

  useEffect(() => {
    if (!initialTarget) return;
    setSelectedTarget(initialTarget);
    onConsumeInitialTarget?.();
  }, [initialTarget, onConsumeInitialTarget]);

  const orderedEntries = useMemo(() => getOrderedGlobalBreedingZones(state), [state]);

  const attentionEntries = useMemo(
    () => orderedEntries.filter((e) => e.bucket === 'attention'),
    [orderedEntries],
  );
  const activeEntries = useMemo(
    () => orderedEntries.filter((e) => e.bucket === 'active'),
    [orderedEntries],
  );
  const inactiveEntries = useMemo(
    () => orderedEntries.filter((e) => e.bucket === 'inactive'),
    [orderedEntries],
  );
  const emptyEntries = useMemo(
    () => orderedEntries.filter((e) => e.bucket === 'empty'),
    [orderedEntries],
  );

  const activeEntry = useMemo(() => {
    if (!selectedTarget) return null;
    return (
      orderedEntries.find(
        (e) =>
          e.habitatId === selectedTarget.habitatId && e.zone.id === selectedTarget.zoneId,
      ) ?? null
    );
  }, [orderedEntries, selectedTarget]);

  if (activeEntry && activeEntry.zone.groupId !== null) {
    return (
      <BreedingZoneDetail
        habitatId={activeEntry.habitatId}
        zone={activeEntry.zone}
        state={state}
        store={store}
        hasActiveExpedition={hasActiveExpedition}
        onStartMateSearch={onStartMateSearch}
        onGoToActiveExpedition={onGoToActiveExpedition}
        onBack={() => setSelectedTarget(null)}
      />
    );
  }

  const renderEmptyCompactCard = (entry: GlobalBreedingZoneEntry) => {
    const habitatConfig = HABITAT_MAP[entry.habitatId];
    const srcZone = entry.zone.supplySource
      ? findBreedingZone(
          state,
          entry.zone.supplySource.habitatId,
          entry.zone.supplySource.zoneId,
        )
      : null;
    const srcSpecies = srcZone?.groupId ? getSpeciesById(srcZone.groupId) : null;
    return (
      <button
        key={`${entry.habitatId}:${entry.zone.id}`}
        type="button"
        onClick={() =>
          setAssigningTarget({ habitatId: entry.habitatId, zoneId: entry.zone.id })
        }
        className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border border-dashed px-2.5 py-2 text-left transition ${
          entry.zone.supplySource
            ? 'border-cyan-400/60 bg-cyan-950/20 hover:border-cyan-300'
            : 'border-slate-700/90 bg-slate-950/65 hover:border-emerald-400/70 hover:bg-slate-900'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${habitatConfig.accentColor}28` }}
            title={`${getHabitatDisplayName(entry.habitatId, state.habitats[entry.habitatId].level)} (${habitatConfig.type})`}
          >
            <TypeIcon type={habitatConfig.type} size={18} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-200">
              {habitatConfig.type} #{entry.zoneIndex + 1} ·{' '}
              {entry.zone.supplySource ? `🔗 ${srcSpecies?.name ?? 'Enlazada'}` : 'Vacía'}
            </div>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${
            entry.zone.supplySource
              ? 'bg-cyan-500/20 text-cyan-200'
              : 'bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {entry.zone.supplySource ? '🔗 Enlace' : '+ Asignar'}
        </span>
      </button>
    );
  };

  const renderOccupiedGrid = (entries: GlobalBreedingZoneEntry[]) => (
    <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
      {entries.map((entry) => (
        <BreedingZoneCard
          key={`${entry.habitatId}:${entry.zone.id}`}
          habitatId={entry.habitatId}
          zone={entry.zone}
          state={state}
          status={entry.status}
          showHabitatBadge={true}
          onSelect={() =>
            setSelectedTarget({ habitatId: entry.habitatId, zoneId: entry.zone.id })
          }
        />
      ))}
    </div>
  );

  const shouldCollapseEmpty =
    filter === 'all' && emptyEntries.length > 6 && !showAllEmptyInAllView;

  return (
    <div className="space-y-3">
      {/* Cabecera compacta de Vista Global */}
      <div className="hgss-plate space-y-2 p-2.5 sm:p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="hgss-pixel-shadow truncate text-sm font-extrabold text-white">
            Zonas de Cría ({orderedEntries.length})
          </h2>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Ajustes globales de cría"
              title="Ajustes globales de cría"
              onClick={() => setGlobalSettingsOpen((prev) => !prev)}
              className={`hgss-btn flex h-9 w-9 items-center justify-center text-sm font-bold sm:w-auto sm:px-3 sm:text-xs ${
                globalSettingsOpen ? 'hgss-btn-safari' : 'hgss-btn-steel'
              }`}
            >
              <span>⚙️</span>
              <span className="ml-1 hidden sm:inline">Ajustes globales</span>
            </button>
            {onBackToHabitat && (
              <button
                type="button"
                aria-label="Volver al hábitat"
                title="Volver al hábitat"
                onClick={onBackToHabitat}
                className="hgss-btn hgss-btn-steel flex h-9 w-9 items-center justify-center text-sm font-bold sm:w-auto sm:px-3 sm:text-xs"
              >
                <span>←</span>
                <span className="ml-1 hidden sm:inline">Volver</span>
              </button>
            )}
          </div>
        </div>

        {globalSettingsOpen && (
          <div className="space-y-2 rounded-xl border border-indigo-500/35 bg-slate-950/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-indigo-200">
                Ajustes Globales de Cría (heredados por defecto)
              </div>
              <button
                type="button"
                onClick={() => setGlobalSettingsOpen(false)}
                className="rounded-lg px-2 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>
            <BreedingSettingsEditor
              settings={getGlobalBreedingSettings(state)}
              onChange={(patch) => store.updateGlobalBreedingSettings(patch)}
              compact
            />
          </div>
        )}

        {/* Filtros rápidos */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Todas (${orderedEntries.length})` },
              { id: 'attention', label: `⚠️ Atención (${attentionEntries.length})` },
              { id: 'active', label: `Activas (${activeEntries.length})` },
              { id: 'inactive', label: `Sin criar (${inactiveEntries.length})` },
              { id: 'empty', label: `Vacías (${emptyEntries.length})` },
            ] as const
          ).map((tab) => {
            const isActive = filter === tab.id;
            const isAttentionTab = tab.id === 'attention' && attentionEntries.length > 0;
            const isInactiveTab = tab.id === 'inactive';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-9 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                  isActive
                    ? isAttentionTab
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : isInactiveTab
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : isAttentionTab
                      ? 'border-amber-400/50 bg-slate-950/90 text-amber-300 hover:border-amber-300'
                      : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bloques ordenados */}
      {filter === 'all' && (
        <div className="space-y-4">
          {attentionEntries.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <span>⚠️ Requieren atención ({attentionEntries.length})</span>
              </h3>
              {renderOccupiedGrid(attentionEntries)}
            </section>
          )}

          {activeEntries.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                Activas ({activeEntries.length})
              </h3>
              {renderOccupiedGrid(activeEntries)}
            </section>
          )}

          {inactiveEntries.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                Sin criar ({inactiveEntries.length})
              </h3>
              {renderOccupiedGrid(inactiveEntries)}
            </section>
          )}

          {emptyEntries.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Vacías ({emptyEntries.length})
                </h3>
                {emptyEntries.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllEmptyInAllView((prev) => !prev)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:border-emerald-400/60 hover:text-white"
                  >
                    {showAllEmptyInAllView
                      ? 'Ocultar vacías'
                      : `Mostrar todas (${emptyEntries.length})`}
                  </button>
                )}
              </div>
              {!shouldCollapseEmpty && (
                <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                  {emptyEntries.map(renderEmptyCompactCard)}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {filter === 'attention' && (
        <section className="space-y-2">
          {attentionEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
              No hay zonas de cría que requieran atención ahora mismo.
            </div>
          ) : (
            renderOccupiedGrid(attentionEntries)
          )}
        </section>
      )}

      {filter === 'active' && (
        <section className="space-y-2">
          {activeEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
              No hay zonas de cría activas sin avisos en este momento.
            </div>
          ) : (
            renderOccupiedGrid(activeEntries)
          )}
        </section>
      )}

      {filter === 'inactive' && (
        <section className="space-y-2">
          {inactiveEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
              No hay zonas de cría sin pareja lista ni progenitores creciendo en este momento.
            </div>
          ) : (
            renderOccupiedGrid(inactiveEntries)
          )}
        </section>
      )}

      {filter === 'empty' && (
        <section className="space-y-2">
          {emptyEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-xs text-slate-400">
              Todas tus zonas de cría están ocupadas.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
              {emptyEntries.map(renderEmptyCompactCard)}
            </div>
          )}
        </section>
      )}

      {assigningTarget && (
        <AssignPcToZoneModal
          habitatId={assigningTarget.habitatId}
          zoneId={assigningTarget.zoneId}
          state={state}
          store={store}
          onAssigned={(hId, zId) => setSelectedTarget({ habitatId: hId, zoneId: zId })}
          onClose={() => setAssigningTarget(null)}
        />
      )}
    </div>
  );
}
