import { useMemo } from 'react';
import { EXPEDITION_ZONES } from '../data/expeditions';
import { HABITATS } from '../data/habitats';
import {
  canStartExpedition,
  getMissingHmsForZone,
  getStarterExpeditionPassSecondsRemaining,
  getStarterExpeditionPasses,
  getZoneEncounterPool,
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
  const hmSourceByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const habitat of HABITATS) {
      if (habitat.hm) {
        map.set(habitat.hm, habitat.name);
      }
    }
    return map;
  }, []);

  const allHms = useMemo(
    () => HABITATS.filter((h) => h.hm !== null).map((h) => h.hm as string),
    [],
  );

  const discoveredSet = useMemo(
    () => new Set(state.discoveredSpeciesIds),
    [state.discoveredSpeciesIds],
  );
  const starterPasses = getStarterExpeditionPasses(state);
  const nextPassSeconds = getStarterExpeditionPassSecondsRemaining(state);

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
      {/* Cabecera y estado de MOs */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Mapa de Expediciones por Bioma
            </h2>
            <p className="text-xs text-slate-400">
              Explora rutas salvajes, desbloquea nuevas áreas comprando hábitats con MOs y captura especies para tu Safari.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200"
              title="Pases gratuitos para Sendero del Claro: se recarga 1 cada 4 horas (máximo 6)."
            >
              🎟️ Pases Claro: {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES}
              {nextPassSeconds > 0 && (
                <span className="ml-1.5 font-mono text-[11px] text-amber-300/80">
                  (+1 en {formatDuration(nextPassSeconds)})
                </span>
              )}
            </span>
            <span className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-emerald-300">
              MOs: {state.unlockedHms.length}/{allHms.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {allHms.map((hm) => {
            const unlocked = state.unlockedHms.includes(hm);
            const sourceHabitat = hmSourceByName.get(hm);
            return (
              <span
                key={hm}
                title={
                  unlocked
                    ? `${hm} desbloqueada`
                    : `Se desbloquea al comprar ${sourceHabitat ?? 'su hábitat'}`
                }
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  unlocked
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-950/80 text-slate-500'
                }`}
              >
                {unlocked ? '✓' : '🔒'} {hm}
              </span>
            );
          })}
        </div>
      </div>

      {/* Catálogo de rutas de expedición */}
      <div className="grid gap-3 md:grid-cols-2">
        {EXPEDITION_ZONES.map((zone) => {
          const check = canStartExpedition(state, zone.id);
          const missingHms = getMissingHmsForZone(state, zone);
          const pool = getZoneEncounterPool(zone);
          const undiscoveredCount = pool.all.filter(
            (sp) => !discoveredSet.has(sp.id),
          ).length;

          // Vista previa de 5 especies representativas (mezclando común, raro y especial)
          const previewSpecies = [
            ...pool.common.slice(0, 2),
            ...pool.uncommon.slice(0, 1),
            ...pool.rare.slice(0, 1),
            ...pool.special.slice(0, 1),
          ].slice(0, 5);

          const isLockedByHm = missingHms.length > 0;

          return (
            <article
              key={zone.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                isLockedByHm
                  ? 'border-slate-800/70 bg-slate-950/75 opacity-85'
                  : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${zone.accentColor}26` }}
                      aria-hidden="true"
                    >
                      {zone.icon}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {zone.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Nv. {zone.levelRange[0]}–{zone.levelRange[1]} · ⚾{' '}
                        {zone.safariBalls} Balls · {zone.encountersPerRun}{' '}
                        encuentros
                      </p>
                    </div>
                  </div>

                  <div className="text-right text-xs font-bold">
                    {zone.id === STARTER_EXPEDITION_ZONE_ID && starterPasses > 0 ? (
                      <div className="space-y-0.5">
                        <span className="inline-block rounded-lg bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                          🎟️ {starterPasses}/{STARTER_EXPEDITION_MAX_PASSES} gratis
                        </span>
                        <div className="text-[10px] font-medium text-slate-400">
                          Sin pase: {formatMoney(zone.entryCost)}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="text-amber-300">
                          {formatMoney(zone.entryCost)}
                        </div>
                        {zone.id === STARTER_EXPEDITION_ZONE_ID && nextPassSeconds > 0 && (
                          <div className="text-[10px] font-medium text-slate-400">
                            Pase en {formatDuration(nextPassSeconds)}
                          </div>
                        )}
                        {zone.specialPointsCost > 0 && (
                          <div className="text-[11px] text-violet-300">
                            + {zone.specialPointsCost} PE
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">
                  {zone.description}
                </p>

                {/* Tipos y atributos especiales */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {!zone.legendaryOnly &&
                    zone.types.map((type) => (
                      <TypeBadge key={type} type={type} />
                    ))}
                  {zone.legendaryOnly && (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                      ♛ Solo Legendarios
                    </span>
                  )}
                  {zone.includeRegionalForms && (
                    <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                      Formas Regionales
                    </span>
                  )}
                  {zone.allowDitto && (
                    <span className="rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-300">
                      Ditto
                    </span>
                  )}
                  {zone.allowLegendaries && !zone.legendaryOnly && (
                    <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                      ♛ Legendarios raros
                    </span>
                  )}
                  {zone.shinyRateMultiplier > 1 && (
                    <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                      ★ x{zone.shinyRateMultiplier}
                    </span>
                  )}
                </div>

                {/* Requisitos de MO */}
                {zone.requiredHms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {zone.requiredHms.map((hm) => {
                      const hasHm = state.unlockedHms.includes(hm);
                      const sourceHabitat = hmSourceByName.get(hm);
                      return (
                        <span
                          key={hm}
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                            hasHm
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {hasHm ? '✓' : '🔒'} {hm}
                          {!hasHm && sourceHabitat ? ` (${sourceHabitat})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Vista previa de especies */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2">
                  <div className="flex items-center -space-x-1">
                    {previewSpecies.map((sp) => (
                      <div
                        key={sp.id}
                        title={sp.name}
                        className="rounded-lg bg-slate-900/90 p-0.5 ring-1 ring-slate-800"
                      >
                        <PokemonSprite slug={sp.slug} name={sp.name} size={32} />
                      </div>
                    ))}
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    <div className="font-semibold text-slate-200">
                      {pool.all.length} especies
                    </div>
                    <div>
                      {undiscoveredCount > 0
                        ? `${undiscoveredCount} por descubrir`
                        : 'Todas descubiertas'}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!check.ok}
                onClick={() => store.startExpedition(zone.id)}
                className="min-h-11 w-full rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
              >
                {check.ok
                  ? check.usesFreePass
                    ? `Usar pase gratuito (${starterPasses}/${STARTER_EXPEDITION_MAX_PASSES})`
                    : `Iniciar expedición (${formatMoney(zone.entryCost)}${
                        zone.specialPointsCost > 0
                          ? ` + ${zone.specialPointsCost} PE`
                          : ''
                      })`
                  : isLockedByHm
                    ? `Bloqueado · Requiere ${missingHms.join(' y ')}`
                    : check.error}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
