import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getBreedingItemById } from '../data/items';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  canMemberBelongToZoneGroup,
  comparePokemonQualityDesc,
  getFamilyMissingDexInfo,
  getHabitatBreedingZones,
  getOrderedUnlockedHabitatIds,
  getPokemonGroupId,
  getZoneVacateSummary,
  isPerfectPokemon,
  isPokemonInBattleTeam,
  isSpeciesCompatibleWithHabitatBreeding,
  MAX_BACKLOG_PER_GROUP,
  type AssignFamilyOverflowAction,
  type AssignFamilyPairMode,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface SendFamilyToBreedingModalProps {
  groupId: number;
  state: SaveState;
  store: GameStore;
  onSuccess: (habitatId: HabitatId, zoneId: string) => void;
  onClose: () => void;
}

export function SendFamilyToBreedingModal({
  groupId,
  state,
  store,
  onSuccess,
  onClose,
}: SendFamilyToBreedingModalProps) {
  const [selectedTarget, setSelectedTarget] = useState<{
    habitatId: HabitatId;
    zoneId: string;
    isOccupied: boolean;
  } | null>(null);
  const [pairMode, setPairMode] = useState<AssignFamilyPairMode>('best_pair');
  const [overflowAction, setOverflowAction] = useState<AssignFamilyOverflowAction>('leave_pc');
  const [approvedSpecialUids, setApprovedSpecialUids] = useState<Record<string, boolean>>({});

  const groupSpecies = getSpeciesById(groupId);

  const pcMembers = useMemo(
    () =>
      state.pokemon
        .filter(
          (p) =>
            p.location === 'pc' &&
            !isPokemonInBattleTeam(state, p.uid) &&
            getPokemonGroupId(p) === groupId,
        )
        .sort(comparePokemonQualityDesc),
    [state, groupId],
  );

  const compatibleZones = useMemo(() => {
    const orderedHabitats = getOrderedUnlockedHabitatIds(state);
    const freeZones: Array<{ habitatId: HabitatId; zoneId: string; zoneIndex: number }> = [];
    const occupiedZones: Array<{
      habitatId: HabitatId;
      zoneId: string;
      zoneIndex: number;
      occupantName: string;
      memberCount: number;
      hasAffinity: boolean;
      incubatingEggsCount: number;
      equippedItemNames: string[];
    }> = [];

    for (const habitatId of orderedHabitats) {
      const hasCompatibleMember = pcMembers.some((m) =>
        isSpeciesCompatibleWithHabitatBreeding(
          m.speciesId,
          habitatId,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        ),
      );
      if (!hasCompatibleMember) continue;

      const zones = getHabitatBreedingZones(state.habitats[habitatId]);
      zones.forEach((zone, zoneIndex) => {
        if (zone.groupId === null) {
          freeZones.push({ habitatId, zoneId: zone.id, zoneIndex });
        } else {
          const summary = getZoneVacateSummary(state, habitatId, zone.id);
          occupiedZones.push({
            habitatId,
            zoneId: zone.id,
            zoneIndex,
            occupantName: summary?.groupName ?? `#${zone.groupId}`,
            memberCount: summary?.memberCount ?? 0,
            hasAffinity: summary?.hasAffinity ?? false,
            incubatingEggsCount: summary?.incubatingEggsCount ?? 0,
            equippedItemNames: (summary?.equippedItems ?? []).map(
              (id) => getBreedingItemById(id)?.name ?? id,
            ),
          });
        }
      });
    }

    return { freeZones, occupiedZones };
  }, [state, pcMembers]);

  const targetMembers = useMemo(() => {
    if (!selectedTarget) return [];
    return pcMembers.filter((m) =>
      isSpeciesCompatibleWithHabitatBreeding(
        m.speciesId,
        selectedTarget.habitatId,
        state.discoveredSpeciesIds,
        state.leagueProgress,
      ),
    );
  }, [pcMembers, selectedTarget, state.discoveredSpeciesIds, state.leagueProgress]);

  const hasFreeDittoInPc = useMemo(
    () =>
      state.pokemon.some(
        (p) =>
          p.location === 'pc' &&
          !isPokemonInBattleTeam(state, p.uid) &&
          Boolean(getSpeciesById(p.speciesId)?.isDitto),
      ),
    [state],
  );

  const configPlan = useMemo(() => {
    if (!selectedTarget || targetMembers.length === 0) return null;
    const findCrossMate = (neededGender: 'M' | 'F') =>
      state.pokemon
        .filter((p) => {
          if (p.location !== 'pc' || isPokemonInBattleTeam(state, p.uid)) return false;
          if (p.gender !== neededGender) return false;
          const sp = getSpeciesById(p.speciesId);
          if (!sp || sp.isDitto) return false;
          if (getPokemonGroupId(p) === groupId) return false;
          return canMemberBelongToZoneGroup(p, groupId);
        })
        .sort(comparePokemonQualityDesc)[0];

    const hasMaleInGroup = targetMembers.some((m) => m.gender === 'M');
    const hasFemaleInGroup = targetMembers.some((m) => m.gender === 'F');
    const bestM =
      targetMembers.find((m) => m.gender === 'M') ??
      (hasFemaleInGroup ? findCrossMate('M') : undefined);
    const bestF =
      targetMembers.find((m) => m.gender === 'F') ??
      (hasMaleInGroup ? findCrossMate('F') : undefined);
    const canPair = Boolean(bestM && bestF);
    const canPairWithDitto = !canPair && hasFreeDittoInPc;
    const effectiveMode: AssignFamilyPairMode =
      pairMode === 'best_pair' && !canPair
        ? canPairWithDitto
          ? 'pair_with_ditto'
          : 'single'
        : pairMode === 'pair_with_ditto' && !canPairWithDitto
          ? 'single'
          : pairMode;
    const chosen = new Set<string>();
    if (effectiveMode === 'single' || effectiveMode === 'pair_with_ditto') {
      chosen.add(targetMembers[0].uid);
    } else {
      if (bestM) chosen.add(bestM.uid);
      if (bestF) chosen.add(bestF.uid);
    }
    const remaining = targetMembers.filter((m) => !chosen.has(m.uid) && !m.isFavorite);
    const specialRemaining = remaining.filter((m) => m.isShiny || isPerfectPokemon(m));
    const quickPairHabitatMode: AssignFamilyPairMode | null = canPair
      ? 'best_pair'
      : canPairWithDitto
        ? 'pair_with_ditto'
        : null;
    const quickChosen = new Set<string>();
    if (quickPairHabitatMode === 'best_pair') {
      if (bestM) quickChosen.add(bestM.uid);
      if (bestF) quickChosen.add(bestF.uid);
    } else if (quickPairHabitatMode === 'pair_with_ditto') {
      quickChosen.add(targetMembers[0].uid);
    }
    const quickOverflowCount = quickPairHabitatMode
      ? targetMembers.filter((m) => !quickChosen.has(m.uid) && !m.isFavorite).length
      : 0;
    const quickHasSpecialOverflow = quickPairHabitatMode
      ? targetMembers.some(
          (m) => !quickChosen.has(m.uid) && !m.isFavorite && (m.isShiny || isPerfectPokemon(m)),
        )
      : false;
    const vacateSummary = selectedTarget.isOccupied
      ? getZoneVacateSummary(state, selectedTarget.habitatId, selectedTarget.zoneId)
      : null;

    return {
      canPair,
      canPairWithDitto,
      effectiveMode,
      remaining,
      specialRemaining,
      quickPairHabitatMode,
      quickOverflowCount,
      quickHasSpecialOverflow,
      vacateSummary,
    };
  }, [selectedTarget, targetMembers, pairMode, state, hasFreeDittoInPc, groupId]);

  const handleConfirm = () => {
    if (!selectedTarget || !configPlan) return;
    const allowedSpecials = Object.entries(approvedSpecialUids)
      .filter(([, allowed]) => allowed)
      .map(([uid]) => uid);

    const ok = store.assignFamilyToBreedingZone(
      selectedTarget.habitatId,
      selectedTarget.zoneId,
      groupId,
      {
        mode: configPlan.effectiveMode,
        overflowAction: configPlan.remaining.length > 0 ? overflowAction : 'leave_pc',
        allowVacateOccupied: selectedTarget.isOccupied,
        habitatOverflowAllowSpecialUids: allowedSpecials,
      },
    );
    if (ok) {
      onSuccess(selectedTarget.habitatId, selectedTarget.zoneId);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      data-focus-scope="modal"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[85dvh] w-full max-w-md flex-col p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {groupSpecies && (
              <PokemonSprite slug={groupSpecies.slug} name={groupSpecies.name} size={32} />
            )}
            <h3 className="truncate text-sm font-bold text-white">
              Enviar {groupSpecies?.name ?? `#${groupId}`} a Zona de Cría
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cerrar modal"
            onClick={onClose}
            className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        {selectedTarget && configPlan ? (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
            {configPlan.vacateSummary && (
              <div className="space-y-1 rounded-xl border border-amber-400/50 bg-amber-950/30 p-3 text-[11px] text-amber-100">
                <div className="font-bold text-amber-200">
                  ⚠️ Se liberará la zona ocupada por {configPlan.vacateSummary.groupName}
                </div>
                <p className="text-amber-100/85">
                  Sus {configPlan.vacateSummary.memberCount} Pokémon volverán al PC.
                  {configPlan.vacateSummary.hasAffinity
                    ? ' Se perderá la afinidad acumulada.'
                    : ''}
                  {configPlan.vacateSummary.equippedItems.length > 0
                    ? ` Sus objetos (${configPlan.vacateSummary.equippedItems
                        .map((id) => getBreedingItemById(id)?.name ?? id)
                        .join(', ')}) volverán a la mochila.`
                    : ''}
                  {configPlan.vacateSummary.incubatingEggsCount > 0
                    ? ` Tiene ${configPlan.vacateSummary.incubatingEggsCount} huevo(s) incubando que pasarán a huérfanos.`
                    : ''}
                </p>
              </div>
            )}

            {configPlan.quickPairHabitatMode && configPlan.quickOverflowCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const quickMode = configPlan.quickPairHabitatMode!;
                  if (configPlan.quickHasSpecialOverflow || selectedTarget.isOccupied) {
                    setPairMode(quickMode);
                    setOverflowAction('to_habitat');
                    return;
                  }
                  const ok = store.assignFamilyToBreedingZone(
                    selectedTarget.habitatId,
                    selectedTarget.zoneId,
                    groupId,
                    {
                      mode: quickMode,
                      overflowAction: 'to_habitat',
                      allowVacateOccupied: false,
                      habitatOverflowAllowSpecialUids: [],
                    },
                  );
                  if (ok) {
                    onSuccess(selectedTarget.habitatId, selectedTarget.zoneId);
                    onClose();
                  }
                }}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-sky-400/60 bg-sky-500/15 px-3 py-2 text-left transition hover:bg-sky-500/25"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-sky-100">
                    ⚡ Rápido: 2 mejores a Cría + {configPlan.quickOverflowCount} al Hábitat
                  </div>
                  <div className="text-[10px] text-sky-200/80">
                    {configPlan.quickHasSpecialOverflow
                      ? 'Preselecciona el reparto para que revises Shinies/Perfectos'
                      : selectedTarget.isOccupied
                        ? 'Preselecciona el reparto antes de confirmar desalojo'
                        : 'En 1 toque (protege Favoritos, Equipo y Entrenamiento)'}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-sky-200">→</span>
              </button>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">
                1. ¿Cómo quieres meter esta especie?
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPairMode('single')}
                  className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                    configPlan.effectiveMode === 'single'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-800 bg-slate-950/75 text-slate-300'
                  }`}
                >
                  <div className="font-bold">Solo uno</div>
                  <div className="text-[10px] opacity-80">Entra el mejor ejemplar</div>
                </button>
                {configPlan.canPair ? (
                  <button
                    type="button"
                    onClick={() => setPairMode('best_pair')}
                    className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                      configPlan.effectiveMode === 'best_pair'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Mejor pareja (♂+♀)</div>
                    <div className="text-[10px] opacity-80">Mejor ♂ y mejor ♀</div>
                  </button>
                ) : configPlan.canPairWithDitto ? (
                  <button
                    type="button"
                    onClick={() => setPairMode('pair_with_ditto')}
                    className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                      configPlan.effectiveMode === 'pair_with_ditto'
                        ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Completar con Ditto</div>
                    <div className="text-[10px] opacity-80">Mejor ejemplar + Ditto (PC)</div>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="min-h-11 cursor-not-allowed rounded-xl border border-slate-800 bg-slate-950/75 px-2.5 py-2 text-left text-slate-300 opacity-40"
                  >
                    <div className="font-bold">Mejor pareja (♂+♀)</div>
                    <div className="text-[10px] opacity-80">Falta un género</div>
                  </button>
                )}
              </div>
            </div>

            {configPlan.remaining.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-300">
                  2. Quedan {configPlan.remaining.length} Pokémon más de esta familia en PC:
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setOverflowAction('leave_pc')}
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                      overflowAction === 'leave_pc'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Dejarlos en el PC</div>
                      <div className="text-[10px] opacity-80">No se mueven los excedentes</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverflowAction('to_queue')}
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                      overflowAction === 'to_queue'
                        ? 'border-indigo-400 bg-indigo-500/20 text-indigo-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold">
                        Traer a la cola de Zona de Cría (máx. {Math.min(MAX_BACKLOG_PER_GROUP, configPlan.remaining.length)})
                      </div>
                      <div className="text-[10px] opacity-80">
                        Suben nivel en el Rancho (0,1× XP) para relevar a la pareja
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverflowAction('to_habitat')}
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left ${
                      overflowAction === 'to_habitat'
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Mandar al hábitat directamente</div>
                      <div className="text-[10px] opacity-80">
                        Envía excedentes a huecos libres en hábitats compatibles
                      </div>
                    </div>
                  </button>
                </div>

                {overflowAction === 'to_habitat' && configPlan.specialRemaining.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-amber-400/40 bg-amber-950/25 p-2.5">
                    <div className="text-[11px] font-bold text-amber-200">
                      Shinies / Perfectos en excedentes (elige individualmente):
                    </div>
                    {configPlan.specialRemaining.map((mon) => {
                      const sp = getSpeciesById(mon.speciesId);
                      const allowed = Boolean(approvedSpecialUids[mon.uid]);
                      return (
                        <div
                          key={mon.uid}
                          className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/80 px-2 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {sp && (
                              <PokemonSprite
                                slug={sp.slug}
                                name={sp.name}
                                isShiny={mon.isShiny}
                                size={28}
                              />
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-bold text-white">
                                {sp?.name ?? `#${mon.speciesId}`} {mon.isShiny ? '✨' : ''}
                                {isPerfectPokemon(mon) ? '⭐' : ''}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Nv.{mon.level} · Score {calculateGeneticScore(mon)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setApprovedSpecialUids((prev) => ({
                                ...prev,
                                [mon.uid]: !prev[mon.uid],
                              }))
                            }
                            className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                              allowed
                                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                                : 'border-slate-700 bg-slate-900 text-slate-300'
                            }`}
                          >
                            {allowed ? 'Enviar a hábitat' : 'Guardar en PC'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setSelectedTarget(null)}
                className="hgss-btn hgss-btn-steel min-h-10 px-3 text-xs font-bold"
              >
                ← Elegir otra zona
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="hgss-btn hgss-btn-safari min-h-10 px-4 text-xs font-extrabold"
              >
                {selectedTarget.isOccupied ? 'Liberar y asignar' : 'Confirmar entrada'}
              </button>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
            {compatibleZones.freeZones.length === 0 &&
            compatibleZones.occupiedZones.length === 0 ? (
              <p className="py-6 text-center text-slate-400">
                No tienes ningún hábitat desbloqueado compatible con esta especie todavía.
              </p>
            ) : (
              <>
                {compatibleZones.freeZones.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                      Zonas libres ({compatibleZones.freeZones.length})
                    </div>
                    {compatibleZones.freeZones.map((z) => {
                      const cfg = HABITAT_MAP[z.habitatId];
                      const dexInfo = getFamilyMissingDexInfo(
                        groupId,
                        state.discoveredSpeciesIds,
                        z.habitatId,
                      );
                      return (
                        <button
                          key={`${z.habitatId}:${z.zoneId}`}
                          type="button"
                          onClick={() => {
                            setSelectedTarget({
                              habitatId: z.habitatId,
                              zoneId: z.zoneId,
                              isOccupied: false,
                            });
                            setOverflowAction('leave_pc');
                            setApprovedSpecialUids({});
                          }}
                          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-left hover:border-emerald-400/60"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <TypeIcon type={cfg.type} size={18} />
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white">
                                {getHabitatDisplayName(z.habitatId, state.habitats[z.habitatId].level)}{' '}
                                · Zona #{z.zoneIndex + 1}
                              </div>
                              {dexInfo.hasHabitatSpecificMissing && (
                                <div className="text-[10px] font-bold text-amber-300">
                                  ❓ Desbloquea evolución pendiente en Dex
                                </div>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300">
                            Libre
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {compatibleZones.occupiedZones.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                      Zonas ocupadas (liberar y sustituir)
                    </div>
                    {compatibleZones.occupiedZones.map((z) => {
                      const cfg = HABITAT_MAP[z.habitatId];
                      return (
                        <button
                          key={`${z.habitatId}:${z.zoneId}`}
                          type="button"
                          onClick={() => {
                            setSelectedTarget({
                              habitatId: z.habitatId,
                              zoneId: z.zoneId,
                              isOccupied: true,
                            });
                            setOverflowAction('leave_pc');
                            setApprovedSpecialUids({});
                          }}
                          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-slate-950/70 px-3 py-2 text-left hover:border-amber-400"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <TypeIcon type={cfg.type} size={18} />
                            <div className="min-w-0">
                              <div className="truncate font-bold text-slate-200">
                                {cfg.type} #{z.zoneIndex + 1} · {z.occupantName}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {z.memberCount} Pokémon
                                {z.hasAffinity ? ' · Con afinidad' : ''}
                                {z.equippedItemNames.length > 0
                                  ? ` · ${z.equippedItemNames.join(', ')}`
                                  : ''}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-amber-500/20 px-2 py-1 text-[10px] font-bold text-amber-200">
                            Liberar
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
