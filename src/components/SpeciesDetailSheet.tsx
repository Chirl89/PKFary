import { useMemo, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { formatNatureWithEffect, getNatureShortLabel } from '../data/natures';
import { getSpeciesById, isUnbranchedPreEvoGroup } from '../data/speciesCatalog';
import {
  MATE_SEARCH_GENDER_CHANCE,
  MATE_SEARCH_SPECIES_CHANCE,
  calculateGeneticScore,
  calculateIvPercent,
  canStartExpedition,
  comparePokemonQualityDesc,
  familyHasBranchedEvolution,
  findMateSearchInfoForGroup,
  getAvailableEvolutions,
  getBreedingTargetsForPokemon,
  getCompatibleHabitatIds,
  getDisplaySpeciesForGroup,
  getGroupActiveBreedingZones,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getStarterExpeditionPasses,
  isPerfectPokemon,
  type PokemonExposureWarning,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { formatMoney, formatSpeciesNumber } from '../utils/formatters';
import { ExpeditionZoneIcon } from './ExpeditionIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

interface SpeciesDetailSheetProps {
  familyId: number | null;
  state: SaveState;
  store: GameStore;
  hasActiveExpedition: boolean;
  onStartMateSearch: (zoneId: string, options: StartExpeditionOptions) => boolean;
  onGoToActiveExpedition: () => void;
  onClose: () => void;
}

const IV_LABELS: Array<{ key: keyof PokemonInstance['ivs']; label: string }> = [
  { key: 'hp', label: 'PS' },
  { key: 'atk', label: 'Atq' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'AtE' },
  { key: 'spd', label: 'DfE' },
  { key: 'spe', label: 'Vel' },
];

type ActiveTransferPicker = {
  uid: string;
  mode: 'breeding' | 'habitat';
} | null;

export function SpeciesDetailSheet({
  familyId,
  state,
  store,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onClose,
}: SpeciesDetailSheetProps) {
  const [confirmReleaseUid, setConfirmReleaseUid] = useState<string | null>(null);
  const [confirmHabitatMove, setConfirmHabitatMove] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);
  const [activePicker, setActivePicker] = useState<ActiveTransferPicker>(null);
  const [expandedHabitatsFamilyId, setExpandedHabitatsFamilyId] = useState<number | null>(null);
  const [mateBoostFamilyId, setMateBoostFamilyId] = useState<number | null>(null);

  const showHabitatMembers = familyId !== null && expandedHabitatsFamilyId === familyId;
  const matePeBoostEnabled = familyId !== null && mateBoostFamilyId === familyId;

  const groupSpecies = familyId !== null ? getSpeciesById(familyId) : undefined;

  const { pcMembers, breedingZoneMembers, habitatMembers } = useMemo(() => {
    if (familyId === null) {
      return {
        pcMembers: [] as PokemonInstance[],
        breedingZoneMembers: [] as PokemonInstance[],
        habitatMembers: [] as PokemonInstance[],
      };
    }
    const pc: PokemonInstance[] = [];
    const breeding: PokemonInstance[] = [];
    const habitat: PokemonInstance[] = [];

    for (const mon of state.pokemon) {
      if (getPokemonGroupId(mon) !== familyId) continue;
      if (mon.location === 'habitat') {
        habitat.push(mon);
      } else if (mon.location === 'breeding' || Boolean(mon.breedingZoneId)) {
        breeding.push(mon);
      } else {
        pc.push(mon);
      }
    }

    pc.sort(comparePokemonQualityDesc);
    breeding.sort(comparePokemonQualityDesc);
    habitat.sort(comparePokemonQualityDesc);

    return {
      pcMembers: pc,
      breedingZoneMembers: breeding,
      habitatMembers: habitat,
    };
  }, [state.pokemon, familyId]);

  const activeBreedingZones = useMemo(
    () => (familyId !== null ? getGroupActiveBreedingZones(state, familyId) : []),
    [state, familyId],
  );

  const pendingEvolutions = useMemo(() => {
    if (familyId === null) return [];
    return state.pokemon.filter(
      (p) => getPokemonGroupId(p) === familyId && p.pendingEvolution === true,
    );
  }, [state.pokemon, familyId]);

  const mateSearchInfo = useMemo(
    () => (familyId !== null ? findMateSearchInfoForGroup(state, familyId) : null),
    [state, familyId],
  );

  if (familyId === null || !groupSpecies) {
    return null;
  }

  const isUnbranched = isUnbranchedPreEvoGroup(familyId);
  const displaySpecies = getDisplaySpeciesForGroup(state, familyId) ?? groupSpecies;
  const isBranched = familyHasBranchedEvolution(groupSpecies.baseStageId);

  const renderMemberCard = (mon: PokemonInstance) => {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) return null;

    const isPerfect = isPerfectPokemon(mon);
    const ivPct = calculateIvPercent(mon.ivs);
    const score = calculateGeneticScore(mon);
    const isInHabitat = mon.location === 'habitat';
    const isInBreedingZone = mon.location === 'breeding' || Boolean(mon.breedingZoneId);
    const breedingZoneInfo = isInBreedingZone
      ? activeBreedingZones.find((z) => z.zoneId === mon.breedingZoneId) ?? null
      : null;
    const inheritedBranch = mon.inheritedBranchId
      ? getSpeciesById(mon.inheritedBranchId)
      : undefined;
    const habitatWarning = getPokemonExposureWarning(state, mon.uid, 'habitat');
    const releaseWarning = getPokemonExposureWarning(state, mon.uid, 'release');
    const pendingHabitatConfirm =
      confirmHabitatMove && confirmHabitatMove.uid === mon.uid ? confirmHabitatMove : null;

    const isBreedingPickerOpen = activePicker?.uid === mon.uid && activePicker.mode === 'breeding';
    const isHabitatPickerOpen = activePicker?.uid === mon.uid && activePicker.mode === 'habitat';

    const breedingTargets = isBreedingPickerOpen ? getBreedingTargetsForPokemon(state, mon) : [];
    const compatUnlockedHabitats = isHabitatPickerOpen
      ? getCompatibleHabitatIds(sp).filter((hId) => state.habitats[hId]?.unlocked)
      : [];

    return (
      <article
        key={mon.uid}
        className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={52} />
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white">
                <span>{sp.name}</span>
                {mon.gender && (
                  <span className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}>
                    {mon.gender === 'M' ? '♂' : '♀'}
                  </span>
                )}
                <span className="text-xs font-medium text-slate-400">Nv.{mon.level}</span>
                {habitatWarning && !isInHabitat && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                    ⚠️ {habitatWarning.title}
                  </span>
                )}
                {isPerfect && (
                  <span
                    className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/35"
                    title="6×31 IVs (100 %)"
                  >
                    ⭐ Perfecto
                  </span>
                )}
                {mon.isShiny && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                    ✨ Shiny
                  </span>
                )}
                {inheritedBranch && (
                  <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200">
                    Rama → {inheritedBranch.name}
                  </span>
                )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="text-slate-300" title={formatNatureWithEffect(mon.nature)}>
                  {mon.nature}{' '}
                  <span className="text-[10px] text-slate-400">
                    ({getNatureShortLabel(mon.nature)})
                  </span>
                </span>
                <span className="text-slate-600">·</span>
                <span
                  className="text-slate-300"
                  title={getAbilityDescription(mon.ability) ?? undefined}
                >
                  {mon.ability}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200">
              {isInHabitat && mon.habitatId ? (
                <>
                  <TypeIcon type={HABITAT_MAP[mon.habitatId].type} size={14} />
                  <span>{HABITAT_MAP[mon.habitatId].type}</span>
                </>
              ) : isInBreedingZone ? (
                <>
                  {breedingZoneInfo && (
                    <TypeIcon type={HABITAT_MAP[breedingZoneInfo.habitatId].type} size={14} />
                  )}
                  <span className="text-indigo-200">
                    {breedingZoneInfo
                      ? `Zona #${breedingZoneInfo.zoneIndex} (${mon.location === 'breeding' ? 'Pareja' : 'Cola'})`
                      : 'Zona de Cría'}
                  </span>
                </>
              ) : (
                'PC'
              )}
            </span>
            <div className="mt-1 text-[11px] text-slate-400">
              IVs <strong className="text-emerald-300">{ivPct}%</strong> · Score {score}
            </div>
          </div>
        </div>

        {/* Desglose compacto de los 6 IVs */}
        <div className="grid grid-cols-6 gap-1 rounded-xl bg-slate-900/90 p-2 text-center">
          {IV_LABELS.map(({ key, label }) => {
            const val = mon.ivs[key];
            return (
              <div key={key}>
                <div className="text-[10px] text-slate-500">{label}</div>
                <div
                  className={`font-mono text-xs font-bold ${
                    val === 31
                      ? 'text-amber-300'
                      : val >= 28
                        ? 'text-emerald-300'
                        : val >= 20
                          ? 'text-sky-200'
                          : 'text-slate-300'
                  }`}
                >
                  {val}
                </div>
              </div>
            );
          })}
        </div>

        {/* Confirmación con aviso al enviar último Pokémon o último de su género a hábitat */}
        {pendingHabitatConfirm && (
          <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-950/35 p-2.5">
            <p className="text-xs font-semibold text-amber-200">
              ⚠️ {pendingHabitatConfirm.warning.message}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  store.assignToHabitat(mon.uid, pendingHabitatConfirm.habitatId);
                  setConfirmHabitatMove(null);
                  setActivePicker(null);
                }}
                className="min-h-10 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Soltar en {HABITAT_MAP[pendingHabitatConfirm.habitatId].type} igualmente
              </button>
              <button
                type="button"
                onClick={() => setConfirmHabitatMove(null)}
                className="min-h-10 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Aviso de seguridad al confirmar suelta definitiva */}
        {confirmReleaseUid === mon.uid && releaseWarning && (
          <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 px-3 py-2 text-xs font-semibold text-rose-200">
            ⚠️ {releaseWarning.message}
          </div>
        )}

        {/* Acciones rápidas */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!isInHabitat && !sp.isLegendary && (
            <button
              type="button"
              onClick={() => {
                setConfirmReleaseUid(null);
                setConfirmHabitatMove(null);
                setActivePicker((prev) =>
                  prev?.uid === mon.uid && prev.mode === 'breeding'
                    ? null
                    : { uid: mon.uid, mode: 'breeding' },
                );
              }}
              className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                isBreedingPickerOpen
                  ? 'bg-indigo-500 text-white'
                  : 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40 hover:bg-indigo-500/30'
              }`}
            >
              🧬 {isInBreedingZone ? 'Mover de Cría' : 'Enviar a Cría'}{' '}
              {isBreedingPickerOpen ? '▴' : '▾'}
            </button>
          )}

          {!isInHabitat && !sp.isDitto && (
            <button
              type="button"
              onClick={() => {
                setConfirmReleaseUid(null);
                setConfirmHabitatMove(null);
                setActivePicker((prev) =>
                  prev?.uid === mon.uid && prev.mode === 'habitat'
                    ? null
                    : { uid: mon.uid, mode: 'habitat' },
                );
              }}
              className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                isHabitatPickerOpen
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-500/30'
              }`}
            >
              🌿 Soltar en hábitat {isHabitatPickerOpen ? '▴' : '▾'}
            </button>
          )}

          {(isInHabitat || isInBreedingZone) && (
            <button
              type="button"
              onClick={() => {
                setActivePicker(null);
                store.moveToPc(mon.uid);
              }}
              className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              A PC
            </button>
          )}

          {!sp.isDitto &&
            (confirmReleaseUid === mon.uid ? (
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    store.releasePokemon(mon.uid);
                    setConfirmReleaseUid(null);
                  }}
                  className="min-h-11 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Confirmar liberar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReleaseUid(null)}
                  className="min-h-11 rounded-xl bg-slate-800 px-2.5 text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActivePicker(null);
                  setConfirmHabitatMove(null);
                  setConfirmReleaseUid(mon.uid);
                }}
                className="ml-auto min-h-11 rounded-xl bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35 hover:bg-rose-500/25"
              >
                Liberar
              </button>
            ))}
        </div>

        {/* Selector desplegable de hábitats y Zonas de Cría compatibles (indicando slots libres) */}
        {isBreedingPickerOpen && (
          <div className="space-y-2 rounded-xl border border-indigo-500/35 bg-indigo-950/25 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-indigo-200">
                Elige hábitat y Zona de Cría
              </span>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                className="text-[11px] font-semibold text-slate-400 hover:text-white"
              >
                Cerrar
              </button>
            </div>

            {breedingTargets.length === 0 ? (
              <p className="text-xs text-slate-400">
                {sp.isDitto
                  ? 'No hay ninguna Zona de Cría ocupada por otra especie en tus hábitats desbloqueados.'
                  : 'No tienes ningún hábitat desbloqueado compatible para criar esta especie.'}
              </p>
            ) : (
              <div className="space-y-2">
                {breedingTargets.map((target) => {
                  const hCfg = HABITAT_MAP[target.habitatId];
                  const hName = getHabitatDisplayName(
                    target.habitatId,
                    state.habitats[target.habitatId].level,
                  );
                  return (
                    <div
                      key={target.habitatId}
                      className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                          <TypeIcon type={hCfg.type} size={15} />
                          <span>{hName}</span>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {target.freeZonesCount}/{target.totalZones} zonas vacías
                        </span>
                      </div>

                      {target.zones.length === 0 ? (
                        <p className="text-[11px] text-slate-500">
                          Todas las Zonas de Cría de este hábitat están ocupadas por otras especies
                          (amplía plazas en el hábitat).
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {target.zones.map((zone) => (
                            <div
                              key={zone.zoneId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 px-2.5 py-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-100">
                                  Zona #{zone.zoneIndex} ·{' '}
                                  {zone.isEmptyZone ? (
                                    <span className="text-emerald-300">Libre</span>
                                  ) : (
                                    <span className="text-indigo-200">{zone.zoneGroupName}</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  Pareja {zone.breederCount}/2 ({zone.breederFreeSlots}{' '}
                                  {zone.breederFreeSlots === 1 ? 'libre' : 'libres'})
                                  {!sp.isDitto && (
                                    <>
                                      {' '}
                                      · Cola {zone.queueCount}/5 ({zone.queueFreeSlots}{' '}
                                      {zone.queueFreeSlots === 1 ? 'libre' : 'libres'})
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!zone.canAssignAsBreeder}
                                  title={zone.breederDisabledReason ?? undefined}
                                  onClick={() => {
                                    const ok = store.assignPokemonToBreedingZone(
                                      target.habitatId,
                                      zone.zoneId,
                                      mon.uid,
                                      'breeder',
                                    );
                                    if (ok) setActivePicker(null);
                                  }}
                                  className={`min-h-9 rounded-lg px-2.5 text-[11px] font-bold transition ${
                                    zone.canAssignAsBreeder
                                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                  }`}
                                >
                                  {zone.canAssignAsBreeder
                                    ? 'A Pareja'
                                    : (zone.breederDisabledReason ?? 'Pareja llena')}
                                </button>

                                {!sp.isDitto && (
                                  <button
                                    type="button"
                                    disabled={!zone.canAssignAsQueue}
                                    onClick={() => {
                                      const ok = store.assignPokemonToBreedingZone(
                                        target.habitatId,
                                        zone.zoneId,
                                        mon.uid,
                                        'queue',
                                      );
                                      if (ok) setActivePicker(null);
                                    }}
                                    className={`min-h-9 rounded-lg px-2.5 text-[11px] font-bold transition ${
                                      zone.canAssignAsQueue
                                        ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-400/45 hover:bg-indigo-500/35'
                                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                    }`}
                                  >
                                    A Cola (1× XP)
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Selector desplegable de hábitats compatibles para exhibición/suelta (indicando plazas libres) */}
        {isHabitatPickerOpen && (
          <div className="space-y-2 rounded-xl border border-sky-500/35 bg-sky-950/25 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-200">
                Elige hábitat para exhibir / soltar
              </span>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                className="text-[11px] font-semibold text-slate-400 hover:text-white"
              >
                Cerrar
              </button>
            </div>

            {compatUnlockedHabitats.length === 0 ? (
              <p className="text-xs text-slate-400">
                No tienes ningún hábitat desbloqueado compatible con {sp.name}.
              </p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {compatUnlockedHabitats.map((hId) => {
                  const hCfg = HABITAT_MAP[hId];
                  const hState = state.habitats[hId];
                  const used = hState.pokemonUids.length;
                  const free = Math.max(0, hState.capacity - used);
                  const isFull = free <= 0;

                  return (
                    <button
                      key={hId}
                      type="button"
                      disabled={isFull}
                      onClick={() => {
                        if (habitatWarning) {
                          setConfirmReleaseUid(null);
                          setConfirmHabitatMove({
                            uid: mon.uid,
                            habitatId: hId,
                            warning: habitatWarning,
                          });
                          return;
                        }
                        const ok = store.assignToHabitat(mon.uid, hId);
                        if (ok) setActivePicker(null);
                      }}
                      className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        isFull
                          ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-500'
                          : 'border-sky-400/35 bg-slate-950/80 text-white hover:border-sky-400 hover:bg-sky-500/15'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <TypeIcon type={hCfg.type} size={15} />
                        <span>{getHabitatDisplayName(hId, hState.level)}</span>
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isFull ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        {used}/{hState.capacity} ({free} {free === 1 ? 'libre' : 'libres'})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Detalle de grupo ${displaySpecies.name}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-800 bg-slate-900 shadow-2xl sm:rounded-2xl">
        {/* Cabecera fija */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/80 px-4 py-3">
          <div className="flex items-center gap-3">
            <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={52} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-400">
                  {formatSpeciesNumber(displaySpecies.id)}
                </span>
                <h2 className="text-base font-bold text-white">
                  {displaySpecies.name}
                  {isUnbranched ? ' (Sin rama)' : ''}
                </h2>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {displaySpecies.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
                {isBranched && (
                  <span className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                    Evolución ramificada
                  </span>
                )}
                <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  PC: {pcMembers.length}
                  {breedingZoneMembers.length > 0 ? ` · Cría: ${breedingZoneMembers.length}` : ''}
                  {habitatMembers.length > 0 ? ` · Hábitat: ${habitatMembers.length}` : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de familia"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Contenido con scroll */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {/* Resumen solo lectura de Zonas de Cría activas en hábitats */}
          {activeBreedingZones.length > 0 && (
            <div className="space-y-1.5 rounded-2xl border border-indigo-500/35 bg-indigo-950/20 px-3.5 py-2.5">
              <div className="text-xs font-bold text-indigo-200">
                🧬 En Zonas de Cría de tus hábitats (gestión desde cada Hábitat):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeBreedingZones.map((z) => {
                  const hCfg = HABITAT_MAP[z.habitatId];
                  const hName = getHabitatDisplayName(
                    z.habitatId,
                    state.habitats[z.habitatId].level,
                  );
                  return (
                    <span
                      key={z.zoneId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                    >
                      <TypeIcon type={hCfg.type} size={13} />
                      <span>
                        {hName} · Zona #{z.zoneIndex} ({z.breederCount}/2 pareja · {z.queueCount}/5
                        cola)
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Evoluciones ramificadas pendientes */}
          {pendingEvolutions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/25 p-3.5">
              <h3 className="text-xs font-bold tracking-wide text-fuchsia-200 uppercase">
                ✨ Evoluciones ramificadas pendientes ({pendingEvolutions.length})
              </h3>
              <div className="space-y-2">
                {pendingEvolutions.map((mon) => {
                  const sp = getSpeciesById(mon.speciesId);
                  if (!sp) return null;
                  const options = getAvailableEvolutions(mon);
                  return (
                    <div
                      key={mon.uid}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-500/30 bg-slate-950/70 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={mon.isShiny}
                          size={40}
                        />
                        <div className="text-xs">
                          <span className="font-bold text-white">{sp.name}</span>{' '}
                          <span className="text-slate-400">Nv.{mon.level}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {options.map((evo) => {
                          const targetSp = getSpeciesById(evo.id);
                          if (!targetSp) return null;
                          return (
                            <button
                              key={evo.id}
                              type="button"
                              onClick={() => store.chooseEvolutionBranch(mon.uid, evo.id)}
                              className="min-h-10 rounded-xl bg-fuchsia-400 px-3 text-xs font-bold text-slate-950 hover:bg-fuchsia-300"
                            >
                              → {targetSp.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Búsqueda rápida de pareja si falta un género */}
          {mateSearchInfo && (() => {
            const genderSymbol = mateSearchInfo.missingGender === 'M' ? '♂' : '♀';
            const genderWord = mateSearchInfo.missingGender === 'M' ? 'macho' : 'hembra';
            const passes = getStarterExpeditionPasses(state);
            const hasEnoughPe = state.specialPoints >= mateSearchInfo.peBoostCost;
            const mateBoostPayload = matePeBoostEnabled
              ? {
                  targetSpeciesIds: mateSearchInfo.targetWildSpeciesIds,
                  targetGender: mateSearchInfo.missingGender,
                  groupSpeciesId: groupSpecies.id,
                }
              : undefined;
            const passCheck = canStartExpedition(state, mateSearchInfo.zone.id, {
              useFreePass: true,
              mateSearchBoost: mateBoostPayload,
            });
            const paidCheck = canStartExpedition(state, mateSearchInfo.zone.id, {
              useFreePass: false,
              mateSearchBoost: mateBoostPayload,
            });

            return (
              <div className="space-y-2.5 rounded-2xl border border-pink-500/35 bg-pink-950/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-pink-200">
                      💞 Buscar pareja ({genderWord} {genderSymbol})
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      Zona recomendada:{' '}
                      <strong className="inline-flex items-center gap-1 text-white">
                        <ExpeditionZoneIcon icon={mateSearchInfo.zone.icon} size={14} />
                        <span>{mateSearchInfo.zone.name}</span>
                      </strong>
                      {mateSearchInfo.isCapturedOriginZone ? ' (Zona de captura)' : ''} · Entrada:{' '}
                      <strong className="text-amber-300">
                        {formatMoney(mateSearchInfo.zone.entryCost)}
                      </strong>
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-950/80 px-2 py-1 text-[11px] font-semibold text-amber-300">
                    {state.specialPoints} PE · 🎟️ {passes}
                  </span>
                </div>

                {hasActiveExpedition ? (
                  <button
                    type="button"
                    onClick={onGoToActiveExpedition}
                    className="min-h-11 w-full rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    🧭 Volver a la expedición en curso
                  </button>
                ) : (
                  <>
                    <label
                      className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border border-pink-500/30 bg-slate-950/70 px-3 py-2 ${
                        hasEnoughPe || matePeBoostEnabled
                          ? 'cursor-pointer'
                          : 'cursor-not-allowed opacity-60'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-pink-100">
                          ✨ Cebo de Pareja (+{mateSearchInfo.peBoostCost} PE)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {Math.round(MATE_SEARCH_SPECIES_CHANCE * 100)} % probabilidad de esta
                          especie y {Math.round(MATE_SEARCH_GENDER_CHANCE * 100)} % género{' '}
                          {genderSymbol}.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!hasEnoughPe && !matePeBoostEnabled}
                        checked={matePeBoostEnabled}
                        onChange={(e) =>
                          setMateBoostFamilyId(e.target.checked ? familyId : null)
                        }
                        className="h-5 w-5 accent-pink-400"
                      />
                    </label>

                    {passes > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={!passCheck.ok}
                          title={!passCheck.ok ? passCheck.error : undefined}
                          onClick={() =>
                            onStartMateSearch(mateSearchInfo.zone.id, {
                              useFreePass: true,
                              mateSearchBoost: mateBoostPayload,
                            })
                          }
                          className={`min-h-11 rounded-xl px-3 text-xs font-bold transition ${
                            passCheck.ok
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'cursor-not-allowed bg-slate-800 text-slate-400'
                          }`}
                        >
                          🎟️ Pase gratis
                          {matePeBoostEnabled ? ` + ${mateSearchInfo.peBoostCost} PE` : ''}
                        </button>
                        <button
                          type="button"
                          disabled={!paidCheck.ok}
                          title={!paidCheck.ok ? paidCheck.error : undefined}
                          onClick={() =>
                            onStartMateSearch(mateSearchInfo.zone.id, {
                              useFreePass: false,
                              mateSearchBoost: mateBoostPayload,
                            })
                          }
                          className={`min-h-11 rounded-xl px-3 text-xs font-bold transition ${
                            paidCheck.ok
                              ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/30'
                              : 'cursor-not-allowed bg-slate-800 text-slate-400'
                          }`}
                        >
                          Pagar {formatMoney(mateSearchInfo.zone.entryCost)}
                          {matePeBoostEnabled ? ` + ${mateSearchInfo.peBoostCost} PE` : ''}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!paidCheck.ok}
                        title={!paidCheck.ok ? paidCheck.error : undefined}
                        onClick={() =>
                          onStartMateSearch(mateSearchInfo.zone.id, {
                            useFreePass: false,
                            mateSearchBoost: mateBoostPayload,
                          })
                        }
                        className={`min-h-11 w-full rounded-xl px-4 text-xs font-bold transition ${
                          paidCheck.ok
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'cursor-not-allowed bg-slate-800 text-slate-400'
                        }`}
                      >
                        {!paidCheck.ok
                          ? paidCheck.error
                          : `💞 Buscar pareja ${genderSymbol} (${formatMoney(mateSearchInfo.zone.entryCost)}${matePeBoostEnabled ? ` + ${mateSearchInfo.peBoostCost} PE` : ''})`}
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {/* Listado principal: ejemplares en PC (0× XP) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">En PC ({pcMembers.length})</h3>
              <span className="text-[11px] text-slate-400">
                Almacén en frío (0× XP) · Envía a una Zona de Cría o a un Hábitat
              </span>
            </div>

            {pcMembers.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
                No tienes ejemplares de esta especie en el PC.
              </p>
            ) : (
              <div className="space-y-2.5">{pcMembers.map((mon) => renderMemberCard(mon))}</div>
            )}
          </div>

          {/* Ejemplares en Zonas de Cría de hábitats (rescatables al PC o reubicables) */}
          {breedingZoneMembers.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-indigo-200">
                  🧬 En Zonas de Cría ({breedingZoneMembers.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  Puedes rescatarlos al PC o moverlos desde aquí
                </span>
              </div>
              <div className="space-y-2.5">
                {breedingZoneMembers.map((mon) => renderMemberCard(mon))}
              </div>
            </div>
          )}

          {/* Acordeón colapsado por defecto con ejemplares alojados en hábitats */}
          {habitatMembers.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/50">
              <button
                type="button"
                onClick={() =>
                  setExpandedHabitatsFamilyId((prev) => (prev === familyId ? null : familyId))
                }
                aria-expanded={showHabitatMembers}
                className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-900/70"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">
                    {showHabitatMembers ? '▾' : '▸'}
                  </span>
                  <span className="text-xs font-bold text-slate-200">
                    En hábitats ({habitatMembers.length})
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {showHabitatMembers ? 'Ocultar' : 'Mostrar si quieres rescatar alguno al PC'}
                </span>
              </button>

              {showHabitatMembers && (
                <div className="space-y-2.5 border-t border-slate-800 p-3">
                  {habitatMembers.map((mon) => renderMemberCard(mon))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
