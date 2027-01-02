import { useMemo, useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  canMemberBelongToZoneGroup,
  comparePokemonQualityDesc,
  findBreedingZone,
  getActiveTutorialStep,
  getEligibleSupplySourceZones,
  getFamilyMissingDexInfo,
  getHabitatEvolutionPreview,
  getPokemonGroupId,
  isPerfectPokemon,
  isPokemonInBattleTeam,
  isSpeciesCompatibleWithHabitatBreeding,
  MAX_BACKLOG_PER_GROUP,
  type AssignFamilyOverflowAction,
  type AssignFamilyPairMode,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { ConfirmTeamToBreedingModal } from './ConfirmTeamToBreedingModal';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface AssignPcToZoneModalProps {
  habitatId: HabitatId;
  zoneId: string;
  state: SaveState;
  store: GameStore;
  onAssigned: (habitatId: HabitatId, zoneId: string) => void;
  onClose: () => void;
}

interface AssignableGroupEntry {
  groupId: number;
  sampleSpeciesId: number;
  members: PokemonInstance[];
  freeCount: number;
  teamCount: number;
  trainingCount: number;
  hasMale: boolean;
  hasFemale: boolean;
  missingDexCount: number;
  hasHabitatSpecificMissing: boolean;
}

export function AssignPcToZoneModal({
  habitatId,
  zoneId,
  state,
  store,
  onAssigned,
  onClose,
}: AssignPcToZoneModalProps) {
  const config = HABITAT_MAP[habitatId];
  const habitatName = getHabitatDisplayName(habitatId, state.habitats[habitatId].level);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [modalTab, setModalTab] = useState<'pc' | 'supply'>('pc');
  const [pairMode, setPairMode] = useState<AssignFamilyPairMode>('best_pair');
  const [overflowAction, setOverflowAction] = useState<AssignFamilyOverflowAction>('leave_pc');
  const [approvedSpecialUids, setApprovedSpecialUids] = useState<Record<string, boolean>>({});
  const [pendingTeamQueue, setPendingTeamQueue] = useState<string[]>([]);
  const [resolvedTeamReplacements, setResolvedTeamReplacements] = useState<
    Record<string, string | null>
  >({});

  const assignablePcGroups = useMemo<AssignableGroupEntry[]>(() => {
    const byGroup = new Map<number, PokemonInstance[]>();
    for (const mon of state.pokemon) {
      if (mon.location !== 'pc' && mon.location !== 'training') continue;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto) continue;
      if (
        !isSpeciesCompatibleWithHabitatBreeding(
          mon.speciesId,
          habitatId,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        )
      )
        continue;
      const groupId = getPokemonGroupId(mon);
      const list = byGroup.get(groupId);
      if (list) list.push(mon);
      else byGroup.set(groupId, [mon]);
    }

    const entries: AssignableGroupEntry[] = [];
    for (const [groupId, list] of byGroup.entries()) {
      const sorted = [...list].sort((a, b) => {
        const aPrio = a.location === 'training' ? 2 : isPokemonInBattleTeam(state, a.uid) ? 1 : 0;
        const bPrio = b.location === 'training' ? 2 : isPokemonInBattleTeam(state, b.uid) ? 1 : 0;
        if (aPrio !== bPrio) return aPrio - bPrio;
        return comparePokemonQualityDesc(a, b);
      });
      const teamCount = sorted.filter((m) => isPokemonInBattleTeam(state, m.uid)).length;
      const trainingCount = sorted.filter((m) => m.location === 'training').length;
      const freeCount = sorted.length - teamCount - trainingCount;
      const dexInfo = getFamilyMissingDexInfo(groupId, state.discoveredSpeciesIds, habitatId);
      entries.push({
        groupId,
        sampleSpeciesId: sorted[0].speciesId,
        members: sorted,
        freeCount,
        teamCount,
        trainingCount,
        hasMale: sorted.some((m) => m.gender === 'M'),
        hasFemale: sorted.some((m) => m.gender === 'F'),
        missingDexCount: dexInfo.missingCount,
        hasHabitatSpecificMissing: dexInfo.hasHabitatSpecificMissing,
      });
    }

    return entries.sort((a, b) => a.groupId - b.groupId);
  }, [state, habitatId]);

  const currentZone = useMemo(
    () => findBreedingZone(state, habitatId, zoneId),
    [state, habitatId, zoneId],
  );
  const eligibleSupplySources = useMemo(
    () => getEligibleSupplySourceZones(state, habitatId, zoneId),
    [state, habitatId, zoneId],
  );
  const activeSupplySourceInfo = useMemo(() => {
    const src = currentZone?.supplySource;
    if (!src) return null;
    const srcZone = findBreedingZone(state, src.habitatId, src.zoneId);
    const srcSpecies = srcZone?.groupId ? getSpeciesById(srcZone.groupId) : null;
    return {
      habitatId: src.habitatId,
      habitatType: HABITAT_MAP[src.habitatId].type,
      species: srcSpecies ?? null,
    };
  }, [currentZone, state]);

  const selectedEntry = useMemo(
    () => assignablePcGroups.find((g) => g.groupId === selectedGroupId) ?? null,
    [assignablePcGroups, selectedGroupId],
  );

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

  const selectedConfigPlan = useMemo(() => {
    if (!selectedEntry) return null;
    const findCrossMate = (neededGender: 'M' | 'F'): PokemonInstance | undefined =>
      state.pokemon
        .filter((m) => {
          if (m.location !== 'pc' && m.location !== 'training') return false;
          if (m.gender !== neededGender) return false;
          const sp = getSpeciesById(m.speciesId);
          if (!sp || sp.isDitto) return false;
          if (getPokemonGroupId(m) === selectedEntry.groupId) return false;
          return canMemberBelongToZoneGroup(m, selectedEntry.groupId);
        })
        .sort((a, b) => {
          const aPrio = a.location === 'training' ? 2 : isPokemonInBattleTeam(state, a.uid) ? 1 : 0;
          const bPrio = b.location === 'training' ? 2 : isPokemonInBattleTeam(state, b.uid) ? 1 : 0;
          if (aPrio !== bPrio) return aPrio - bPrio;
          return comparePokemonQualityDesc(a, b);
        })[0];

    const bestM =
      selectedEntry.members.find((m) => m.gender === 'M') ??
      (selectedEntry.hasFemale ? findCrossMate('M') : undefined);
    const bestF =
      selectedEntry.members.find((m) => m.gender === 'F') ??
      (selectedEntry.hasMale ? findCrossMate('F') : undefined);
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
    const chosenMons: PokemonInstance[] = [];
    if (effectiveMode === 'single' || effectiveMode === 'pair_with_ditto') {
      chosenMons.push(selectedEntry.members[0]);
    } else {
      if (bestM) chosenMons.push(bestM);
      if (bestF) chosenMons.push(bestF);
    }
    const chosenUids = new Set(chosenMons.map((m) => m.uid));
    const chosenTeamUids = chosenMons
      .filter((m) => isPokemonInBattleTeam(state, m.uid))
      .map((m) => m.uid);
    const chosenTrainingUids = chosenMons
      .filter((m) => m.location === 'training')
      .map((m) => m.uid);
    const chosenConfirmUids = [...chosenTeamUids, ...chosenTrainingUids];
    const remaining = selectedEntry.members.filter(
      (m) =>
        !chosenUids.has(m.uid) &&
        !m.isFavorite &&
        !isPokemonInBattleTeam(state, m.uid) &&
        m.location !== 'training',
    );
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
      quickChosen.add(selectedEntry.members[0].uid);
    }
    const quickOverflowMons = quickPairHabitatMode
      ? selectedEntry.members.filter(
          (m) =>
            !quickChosen.has(m.uid) &&
            !m.isFavorite &&
            !isPokemonInBattleTeam(state, m.uid) &&
            m.location !== 'training',
        )
      : [];
    const quickHasSpecialOverflow = quickOverflowMons.some(
      (m) => m.isShiny || isPerfectPokemon(m),
    );
    return {
      canPair,
      canPairWithDitto,
      effectiveMode,
      chosenCount: chosenUids.size,
      chosenTeamUids,
      chosenTrainingUids,
      chosenConfirmUids,
      remaining,
      specialRemaining,
      quickPairHabitatMode,
      quickOverflowCount: quickOverflowMons.length,
      quickHasSpecialOverflow,
    };
  }, [selectedEntry, pairMode, hasFreeDittoInPc, state]);

  const executeAssign = (
    detachFromBattleTeam: boolean,
    detachFromTraining: boolean,
    teamReplacementsByUid?: Record<string, string | null>,
  ) => {
    if (!selectedEntry || !selectedConfigPlan) return;
    const allowedSpecials = Object.entries(approvedSpecialUids)
      .filter(([, allowed]) => allowed)
      .map(([uid]) => uid);
    const ok = store.assignFamilyToBreedingZone(habitatId, zoneId, selectedEntry.groupId, {
      mode: selectedConfigPlan.effectiveMode,
      overflowAction: selectedConfigPlan.remaining.length > 0 ? overflowAction : 'leave_pc',
      habitatOverflowAllowSpecialUids: allowedSpecials,
      detachFromBattleTeam,
      detachFromTraining,
      teamReplacementsByUid,
    });
    if (ok) {
      onAssigned(habitatId, zoneId);
      onClose();
    }
  };

  const handleConfirmAssign = () => {
    if (!selectedEntry || !selectedConfigPlan) return;
    if (selectedConfigPlan.chosenConfirmUids.length > 0) {
      setResolvedTeamReplacements({});
      setPendingTeamQueue(selectedConfigPlan.chosenConfirmUids);
      return;
    }
    executeAssign(false, false);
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
        className="hgss-window flex max-h-[84dvh] w-full max-w-md flex-col p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${config.accentColor}28` }}
            >
              <TypeIcon type={config.type} size={18} />
            </span>
            <h3 className="truncate text-sm font-bold text-white">
              {selectedEntry
                ? `Configurar entrada (${config.type})`
                : `Asignar especie a Zona de Cría (${config.type})`}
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

        {selectedEntry && selectedConfigPlan ? (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
            {(() => {
              const sp = getSpeciesById(selectedEntry.sampleSpeciesId);
              return (
                <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                  {sp && <PokemonSprite slug={sp.slug} name={sp.name} size={44} />}
                  <div className="min-w-0">
                    <div className="font-bold text-white">{sp?.name ?? `#${selectedEntry.groupId}`}</div>
                    <div className="text-[11px] text-slate-400">
                      {selectedEntry.freeCount > 0
                        ? `${selectedEntry.freeCount} libre${selectedEntry.freeCount === 1 ? '' : 's'} en PC`
                        : 'Sin libres en PC'}
                      {selectedEntry.teamCount > 0
                        ? ` · ⚔️ ${selectedEntry.teamCount} en Equipo`
                        : ''}
                    </div>
                    {selectedConfigPlan.chosenTeamUids.length > 0 && (
                      <div className="mt-1 text-[10px] font-bold text-amber-200">
                        ⚔️ Incluye Pokémon de tu Equipo de Combate (te pedirá confirmación).
                      </div>
                    )}
                    {selectedEntry.missingDexCount > 0 && (
                      <div className="mt-1 text-[10px] font-bold text-amber-300">
                        📖 Línea evolutiva no descubierta ({selectedEntry.missingDexCount} pendiente
                        {selectedEntry.missingDexCount === 1 ? '' : 's'} en Dex)
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {selectedConfigPlan.quickPairHabitatMode &&
              selectedConfigPlan.quickOverflowCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const quickMode = selectedConfigPlan.quickPairHabitatMode!;
                    if (
                      selectedConfigPlan.quickHasSpecialOverflow ||
                      selectedConfigPlan.chosenConfirmUids.length > 0
                    ) {
                      setPairMode(quickMode);
                      setOverflowAction('to_habitat');
                      return;
                    }
                    const ok = store.assignFamilyToBreedingZone(
                      habitatId,
                      zoneId,
                      selectedEntry.groupId,
                      {
                        mode: quickMode,
                        overflowAction: 'to_habitat',
                        habitatOverflowAllowSpecialUids: [],
                        detachFromBattleTeam: false,
                        detachFromTraining: false,
                      },
                    );
                    if (ok) {
                      onAssigned(habitatId, zoneId);
                      onClose();
                    }
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-sky-400/60 bg-sky-500/15 px-3 py-2 text-left transition hover:bg-sky-500/25"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-sky-100">
                      ⚡ Rápido: 2 mejores a Cría + {selectedConfigPlan.quickOverflowCount} al Hábitat
                    </div>
                    <div className="text-[10px] text-sky-200/80">
                      {selectedConfigPlan.quickHasSpecialOverflow
                        ? 'Preselecciona el reparto para que revises Shinies/Perfectos'
                        : selectedConfigPlan.chosenConfirmUids.length > 0
                          ? 'Preselecciona el reparto antes de confirmar salida de Equipo/Entrenamiento'
                          : 'En 1 toque (protege Favoritos, Equipo y Entrenamiento)'}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold text-sky-200">→</span>
                </button>
              )}

            {/* 1. Modo de pareja */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">
                1. ¿Cómo quieres meter esta especie?
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPairMode('single')}
                  className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                    selectedConfigPlan.effectiveMode === 'single'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="font-bold">Solo uno</div>
                  <div className="text-[10px] opacity-80">Entra el mejor ejemplar</div>
                </button>
                {selectedConfigPlan.canPair ? (
                  <button
                    type="button"
                    onClick={() => setPairMode('best_pair')}
                    className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                      selectedConfigPlan.effectiveMode === 'best_pair'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold">Mejor pareja (♂+♀)</div>
                    <div className="text-[10px] opacity-80">Mejor ♂ y mejor ♀</div>
                  </button>
                ) : selectedConfigPlan.canPairWithDitto ? (
                  <button
                    type="button"
                    onClick={() => setPairMode('pair_with_ditto')}
                    className={`min-h-11 rounded-xl border px-2.5 py-2 text-left transition ${
                      selectedConfigPlan.effectiveMode === 'pair_with_ditto'
                        ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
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

            {/* 2. Excedentes de esta familia en PC */}
            {selectedConfigPlan.remaining.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-300">
                  2. Te quedan {selectedConfigPlan.remaining.length} Pokémon más de esta familia en PC:
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setOverflowAction('leave_pc')}
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      overflowAction === 'leave_pc'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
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
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      overflowAction === 'to_queue'
                        ? 'border-indigo-400 bg-indigo-500/20 text-indigo-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="font-bold">
                        Traer a la cola de Zona de Cría (hasta {Math.min(MAX_BACKLOG_PER_GROUP, selectedConfigPlan.remaining.length)})
                      </div>
                      <div className="text-[10px] opacity-80">
                        Ideal si hay pre-evoluciones mejores para subir de nivel (0,1× XP)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOverflowAction('to_habitat')}
                    className={`flex min-h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                      overflowAction === 'to_habitat'
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Mandar al hábitat directamente</div>
                      <div className="text-[10px] opacity-80">
                        Libera excedentes hacia huecos libres en hábitats compatibles
                      </div>
                    </div>
                  </button>
                </div>

                {overflowAction === 'to_habitat' &&
                  selectedConfigPlan.specialRemaining.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-amber-400/40 bg-amber-950/25 p-2.5">
                      <div className="text-[11px] font-bold text-amber-200">
                        Shinies / Perfectos en excedentes (elige individualmente):
                      </div>
                      {selectedConfigPlan.specialRemaining.map((mon) => {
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
                                  {sp?.name ?? `#${mon.speciesId}`}{' '}
                                  {mon.isShiny ? '✨' : ''}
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
                onClick={() => setSelectedGroupId(null)}
                className="hgss-btn hgss-btn-steel min-h-10 px-3 text-xs font-bold"
              >
                ← Cambiar especie
              </button>
              <button
                type="button"
                onClick={handleConfirmAssign}
                className={`hgss-btn hgss-btn-safari min-h-10 px-4 text-xs font-extrabold ${
                  getActiveTutorialStep(state) === 'breed_caterpies'
                    ? 'tutorial-highlight'
                    : ''
                }`}
              >
                Confirmar entrada
              </button>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {activeSupplySourceInfo && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/10 p-2.5 text-xs text-cyan-100">
                <div className="flex min-w-0 items-center gap-2">
                  {activeSupplySourceInfo.species && (
                    <PokemonSprite
                      slug={activeSupplySourceInfo.species.slug}
                      name={activeSupplySourceInfo.species.name}
                      size={32}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold">
                      🔗 Abasteciendo desde {activeSupplySourceInfo.species?.name ?? 'otra zona'}
                    </div>
                    <div className="text-[10px] text-cyan-200/80">
                      Hábitat {activeSupplySourceInfo.habitatType} · Recibirá el 1.er ♂ y la 1.ª ♀ excedentes
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => store.setBreedingZoneSupplySource(habitatId, zoneId, null)}
                  className="min-h-8 shrink-0 rounded-lg border border-cyan-400/50 bg-slate-950/75 px-2.5 text-[10px] font-bold text-cyan-200 hover:border-cyan-300"
                >
                  Desvincular
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
              <button
                type="button"
                onClick={() => setModalTab('pc')}
                className={`min-h-9 rounded-lg px-2 text-xs font-bold transition ${
                  modalTab === 'pc'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                📦 Desde PC ({assignablePcGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setModalTab('supply')}
                className={`min-h-9 rounded-lg px-2 text-xs font-bold transition ${
                  modalTab === 'supply'
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🔗 Desde otra zona ({eligibleSupplySources.length})
              </button>
            </div>

            {modalTab === 'supply' ? (
              eligibleSupplySources.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
                  No hay zonas de cría activas compatibles para abastecer {habitatName} (deben ser
                  compatibles por etapa final, tener ambos géneros posibles y no estar abasteciendo
                  ya a otra zona).
                </p>
              ) : (
                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] text-slate-400">
                    Enlace 1:1: tras los checks de padres y equipo, el primer ♂ y la primera ♀
                    excedentes (sin bebés, Shinies ni Favoritos) vendrán aquí hasta completar 2/2.
                  </p>
                  {eligibleSupplySources.map((src) => {
                    const srcHabConfig = HABITAT_MAP[src.habitatId];
                    return (
                      <button
                        key={`${src.habitatId}:${src.zone.id}`}
                        type="button"
                        onClick={() => {
                          const ok = store.setBreedingZoneSupplySource(habitatId, zoneId, {
                            habitatId: src.habitatId,
                            zoneId: src.zone.id,
                          });
                          if (ok) {
                            const updatedZone = findBreedingZone(
                              store.getSnapshot().state,
                              habitatId,
                              zoneId,
                            );
                            if (updatedZone && updatedZone.groupId !== null) {
                              onAssigned(habitatId, zoneId);
                            }
                            onClose();
                          }
                        }}
                        className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2 text-left transition hover:border-cyan-400/60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PokemonSprite
                            slug={src.displaySpecies.slug}
                            name={src.displaySpecies.name}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded"
                                style={{ backgroundColor: `${srcHabConfig.accentColor}28` }}
                              >
                                <TypeIcon type={srcHabConfig.type} size={13} />
                              </span>
                              <span className="truncate text-xs font-bold text-white">
                                {src.displaySpecies.name}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {srcHabConfig.type} · Pareja {src.zone.breederUids.length}/2 · Rancho{' '}
                              {src.zone.queueUids.length}/{MAX_BACKLOG_PER_GROUP}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[10px] font-bold text-cyan-200">
                          Vincular
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : assignablePcGroups.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                No tienes Pokémon compatibles en el PC para{' '}
                {getHabitatDisplayName(habitatId, state.habitats[habitatId].level)}.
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
                const hasMissing = entry.missingDexCount > 0;
                const isTutorialBugPair =
                  getActiveTutorialStep(state) === 'breed_caterpies' &&
                  habitatId === 'bicho' &&
                  entry.hasMale &&
                  entry.hasFemale;
                return (
                  <button
                    key={entry.groupId}
                    type="button"
                    onClick={() => {
                      setSelectedGroupId(entry.groupId);
                      setPairMode(entry.hasMale && entry.hasFemale ? 'best_pair' : 'single');
                      setOverflowAction('leave_pc');
                      setApprovedSpecialUids({});
                    }}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border bg-slate-950/80 p-2 text-left transition hover:border-emerald-400/60 ${
                      isTutorialBugPair
                        ? 'tutorial-highlight border-amber-400'
                        : entry.hasHabitatSpecificMissing
                          ? 'border-amber-400/60'
                          : hasMissing
                            ? 'border-amber-500/35'
                            : 'border-slate-800'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PokemonSprite slug={sp.slug} name={sp.name} size={40} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-white">{sp.name}</span>
                          {entry.teamCount > 0 && (
                            <span className="rounded border border-amber-400/55 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                              ⚔️ Equipo
                            </span>
                          )}
                          {entry.trainingCount > 0 && (
                            <span className="rounded border border-sky-400/55 bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
                              🏋️ Entrenando
                            </span>
                          )}
                          {hasMissing && (
                            <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                              {entry.hasHabitatSpecificMissing
                                ? '❓ Evo aquí sin descubrir'
                                : `📖 Línea sin descubrir (${entry.missingDexCount})`}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {[
                            entry.freeCount > 0 ? `${entry.freeCount} en PC` : null,
                            entry.teamCount > 0 ? `${entry.teamCount} en Equipo` : null,
                            entry.trainingCount > 0 ? `${entry.trainingCount} entrenando` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          {entry.hasMale && entry.hasFemale ? ' · ♂+♀ listo' : ''}
                          {evoPreview
                            ? ` · Evoluciona aquí → ${evoPreview.isDiscovered ? evoPreview.targetName : '?'}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                      Elegir
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      <ConfirmTeamToBreedingModal
        pokemonUid={pendingTeamQueue[0] ?? null}
        destinationLabel={`la Zona de Cría de ${habitatName}`}
        state={state}
        onConfirm={(teamReplacementUid) => {
          const currentUid = pendingTeamQueue[0];
          if (!currentUid) return;
          const nextReplacements = {
            ...resolvedTeamReplacements,
            [currentUid]: teamReplacementUid,
          };
          if (pendingTeamQueue.length > 1) {
            setResolvedTeamReplacements(nextReplacements);
            setPendingTeamQueue(pendingTeamQueue.slice(1));
          } else {
            setPendingTeamQueue([]);
            setResolvedTeamReplacements({});
            executeAssign(
              (selectedConfigPlan?.chosenTeamUids.length ?? 0) > 0,
              (selectedConfigPlan?.chosenTrainingUids.length ?? 0) > 0,
              nextReplacements,
            );
          }
        }}
        onCancel={() => {
          setPendingTeamQueue([]);
          setResolvedTeamReplacements({});
        }}
      />
    </div>
  );
}
