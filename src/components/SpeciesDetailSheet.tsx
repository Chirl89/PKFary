import { useMemo, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { formatNatureWithEffect, getNatureShortLabel } from '../data/natures';
import { getSpeciesById, isUnbranchedPreEvoGroup } from '../data/speciesCatalog';
import {
  MATE_SEARCH_GENDER_CHANCE,
  MATE_SEARCH_SPECIES_CHANCE,
  MAX_BACKLOG_PER_GROUP,
  canStartExpedition,
  comparePokemonQualityDesc,
  familyHasBranchedEvolution,
  findMateSearchInfoForGroup,
  getAvailableEvolutions,
  getBreederReplacementInfo,
  getBreedingTargetsForPokemon,
  getCompatibleHabitatIds,
  getDisplaySpeciesForGroup,
  getGroupActiveBreedingZones,
  getPokemonExposureWarning,
  getPokemonGroupId,
  getPokemonHabitatProtectionReason,
  getStarterExpeditionPasses,
  isPerfectPokemon,
  isPokemonInBattleTeam,
  isPokemonProtectedFromHabitat,
  type PokemonExposureWarning,
  type StartExpeditionOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { formatMoney, formatSpeciesNumber } from '../utils/formatters';
import { ConfirmBreederToTeamModal } from './ConfirmBreederToTeamModal';
import { ConfirmTeamToBreedingModal } from './ConfirmTeamToBreedingModal';
import { ExpeditionZoneIcon } from './ExpeditionIcons';
import { BattleTeamIcon, FavoriteHeartIcon } from './PixelIcons';
import { PokemonDetailModal } from './PokemonDetailModal';
import { PokemonSprite } from './PokemonSprite';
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

type ActionSubView = 'menu' | 'breeding' | 'habitat' | 'confirm_release';

export function SpeciesDetailSheet({
  familyId,
  state,
  store,
  hasActiveExpedition,
  onStartMateSearch,
  onGoToActiveExpedition,
  onClose,
}: SpeciesDetailSheetProps) {
  const [actionMenuUid, setActionMenuUid] = useState<string | null>(null);
  const [detailUid, setDetailUid] = useState<string | null>(null);
  const [actionSubView, setActionSubView] = useState<ActionSubView>('menu');
  const [confirmHabitatMove, setConfirmHabitatMove] = useState<{
    uid: string;
    habitatId: HabitatId;
    warning: PokemonExposureWarning;
  } | null>(null);
  const [expandedHabitatsFamilyId, setExpandedHabitatsFamilyId] = useState<number | null>(null);
  const [mateBoostFamilyId, setMateBoostFamilyId] = useState<number | null>(null);
  const [pendingBreederToTeamUid, setPendingBreederToTeamUid] = useState<string | null>(null);
  const [pendingTeamToBreeding, setPendingTeamToBreeding] = useState<{
    pokemonUid: string;
    habitatId: HabitatId;
    zoneId: string;
    role: 'breeder' | 'queue';
    destinationLabel: string;
  } | null>(null);
  const [showSendAllHabitatModal, setShowSendAllHabitatModal] = useState(false);
  const [approvedAllHabitatSpecials, setApprovedAllHabitatSpecials] = useState<
    Record<string, boolean>
  >({});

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

  const familyHabitatSendInfo = useMemo(() => {
    const eligible: PokemonInstance[] = [];
    for (const mon of pcMembers) {
      if (mon.isFavorite || mon.pendingEvolution) continue;
      if (isPokemonInBattleTeam(state, mon.uid)) continue;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto || sp.isLegendary) continue;
      const compatHabs = getCompatibleHabitatIds(sp);
      const hasOpenHab = compatHabs.some((hId) => {
        const hab = state.habitats[hId];
        if (!hab?.unlocked) return false;
        const occ = state.pokemon.filter(
          (p) => p.location === 'habitat' && p.habitatId === hId,
        ).length;
        return occ < hab.capacity;
      });
      if (hasOpenHab) eligible.push(mon);
    }
    const specialCandidates = eligible.filter((m) => m.isShiny || isPerfectPokemon(m));
    const normalCandidates = eligible.filter((m) => !m.isShiny && !isPerfectPokemon(m));
    return { eligible, normalCandidates, specialCandidates };
  }, [pcMembers, state]);

  if (familyId === null || !groupSpecies) {
    return null;
  }

  const isUnbranched = isUnbranchedPreEvoGroup(familyId);
  const displaySpecies = getDisplaySpeciesForGroup(state, familyId) ?? groupSpecies;
  const isBranched = familyHasBranchedEvolution(groupSpecies.baseStageId);

  const closeActionModal = () => {
    setActionMenuUid(null);
    setActionSubView('menu');
    setConfirmHabitatMove(null);
  };

  const openActionModal = (uid: string) => {
    setActionMenuUid(uid);
    setActionSubView('menu');
    setConfirmHabitatMove(null);
  };

  const renderMemberCard = (mon: PokemonInstance) => {
    const sp = getSpeciesById(mon.speciesId);
    if (!sp) return null;

    const isPerfect = isPerfectPokemon(mon);
    const isInHabitat = mon.location === 'habitat';
    const isInBreedingZone = mon.location === 'breeding' || Boolean(mon.breedingZoneId);
    const breedingZoneInfo = isInBreedingZone
      ? activeBreedingZones.find((z) => z.zoneId === mon.breedingZoneId) ?? null
      : null;
    const inheritedBranch = mon.inheritedBranchId
      ? getSpeciesById(mon.inheritedBranchId)
      : undefined;
    const habitatWarning = getPokemonExposureWarning(state, mon.uid, 'habitat');
    const inTeam = isPokemonInBattleTeam(state, mon.uid);

    return (
      <article
        key={mon.uid}
        role="button"
        tabIndex={0}
        onClick={() => setDetailUid(mon.uid)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setDetailUid(mon.uid);
          }
        }}
        className="flex min-w-0 cursor-pointer flex-col justify-between gap-1.5 rounded-2xl border border-slate-800 bg-slate-950/80 p-2 transition hover:border-emerald-400/50 sm:p-2.5"
      >
        <div className="flex items-start justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={36} />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-bold text-white">
                <span className="truncate">{sp.name}</span>
                {mon.gender && (
                  <span
                    className={`shrink-0 ${mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}`}
                  >
                    {mon.gender === 'M' ? '♂' : '♀'}
                  </span>
                )}
                {mon.isFavorite && (
                  <span className="shrink-0" title="Favorito (protegido)">
                    <FavoriteHeartIcon size={12} filled />
                  </span>
                )}
                {inTeam && (
                  <span className="shrink-0" title="En tu Equipo de Combate">
                    <BattleTeamIcon size={12} />
                  </span>
                )}
                {isPerfect && (
                  <span className="shrink-0" title="Perfecto (6×31 IVs)">
                    ⭐
                  </span>
                )}
                {mon.isShiny && <span className="shrink-0 text-amber-300">✨</span>}
              </div>
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <span className="font-semibold">Nv.{mon.level}</span>
                {isInHabitat && mon.habitatId && (
                  <TypeIcon type={HABITAT_MAP[mon.habitatId].type} size={12} />
                )}
                {isInBreedingZone && breedingZoneInfo && (
                  <span className="inline-flex items-center gap-0.5 truncate text-[9px] font-semibold text-indigo-300">
                    <TypeIcon type={HABITAT_MAP[breedingZoneInfo.habitatId].type} size={11} />
                    <span>
                      Z#{breedingZoneInfo.zoneIndex}·
                      {mon.location === 'breeding' ? 'Par' : 'Ran'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label={`Acciones para ${sp.name}`}
            title="Acciones"
            onClick={(e) => {
              e.stopPropagation();
              openActionModal(mon.uid);
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-sm font-bold text-slate-300 transition hover:border-emerald-400/60 hover:text-white"
          >
            ⋯
          </button>
        </div>

        <div className="space-y-0.5 text-[10px] leading-tight">
          <div className="truncate text-slate-300" title={formatNatureWithEffect(mon.nature)}>
            {mon.nature}{' '}
            <span className="text-[9px] text-slate-400">({getNatureShortLabel(mon.nature)})</span>
          </div>
          <div
            className="truncate text-slate-400"
            title={getAbilityDescription(mon.ability) ?? undefined}
          >
            {mon.ability}
          </div>
          {((habitatWarning && !isInHabitat) || inheritedBranch) && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {habitatWarning && !isInHabitat && (
                <span
                  className="rounded bg-amber-500/20 px-1 py-0.5 text-[8px] font-bold text-amber-200"
                  title={habitatWarning.message}
                >
                  ⚠️ {habitatWarning.title}
                </span>
              )}
              {inheritedBranch && (
                <span className="rounded bg-cyan-500/20 px-1 py-0.5 text-[8px] text-cyan-200">
                  → {inheritedBranch.name}
                </span>
              )}
            </div>
          )}
        </div>

        {/* IVs compactos (3×2 en móvil, 6×1 en PC) */}
        <div className="mt-0.5 grid grid-cols-3 gap-1 font-mono text-[10px] sm:grid-cols-6">
          {IV_LABELS.map(({ key, label }) => {
            const val = mon.ivs[key];
            const tone =
              val === 31
                ? 'border-amber-400/50 bg-amber-500/15 font-bold text-amber-300'
                : val >= 25
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : val <= 8
                    ? 'border-rose-500/20 bg-rose-500/10 text-rose-300'
                    : 'border-slate-800 bg-slate-900/80 text-slate-300';
            return (
              <div
                key={key}
                className={`flex items-center justify-between rounded border px-1 py-0.5 sm:flex-col sm:justify-center sm:text-center ${tone}`}
              >
                <span className="font-sans text-[8px] uppercase opacity-75">{label}</span>
                <span className="leading-none">{val}</span>
              </div>
            );
          })}
        </div>
      </article>
    );
  };

  const actionMon = actionMenuUid
    ? state.pokemon.find((p) => p.uid === actionMenuUid) ?? null
    : null;
  const actionSp = actionMon ? getSpeciesById(actionMon.speciesId) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={`Detalle de grupo ${displaySpecies.name}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-800 bg-slate-900 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija compacta */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <PokemonSprite slug={displaySpecies.slug} name={displaySpecies.name} size={40} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 font-mono text-[11px] text-slate-400">
                  {formatSpeciesNumber(displaySpecies.id)}
                </span>
                <h2 className="truncate text-sm font-bold text-white sm:text-base">
                  {displaySpecies.name}
                  {isUnbranched ? ' (Sin rama)' : ''}
                </h2>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1">
                  {displaySpecies.types.map((t) => (
                    <TypeIcon key={t} type={t} size={14} decorative={false} />
                  ))}
                </div>
                {isBranched && (
                  <span className="rounded bg-fuchsia-500/20 px-1 py-0.5 text-[9px] font-semibold text-fuchsia-200">
                    Ramificada
                  </span>
                )}
                <span className="text-[10px] font-semibold text-slate-400">
                  PC {pcMembers.length}
                  {breedingZoneMembers.length > 0 ? ` · Cría ${breedingZoneMembers.length}` : ''}
                  {habitatMembers.length > 0 ? ` · Hábitat ${habitatMembers.length}` : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de familia"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-sm font-bold text-slate-200 hover:bg-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Contenido con scroll */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
          {/* Evoluciones ramificadas pendientes */}
          {pendingEvolutions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/25 p-3">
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
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-500/30 bg-slate-950/70 p-2"
                    >
                      <div className="flex items-center gap-2">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={mon.isShiny}
                          size={36}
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
                              className="min-h-9 rounded-xl bg-fuchsia-400 px-3 text-xs font-bold text-slate-950 hover:bg-fuchsia-300"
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
              <div className="space-y-2 rounded-2xl border border-pink-500/35 bg-pink-950/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-pink-200">
                      💞 Buscar pareja ({genderWord} {genderSymbol})
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      <strong className="inline-flex items-center gap-1 text-white">
                        <ExpeditionZoneIcon icon={mateSearchInfo.zone.icon} size={13} />
                        <span>{mateSearchInfo.zone.name}</span>
                      </strong>
                      {' · '}
                      <strong className="text-amber-300">
                        {formatMoney(mateSearchInfo.zone.entryCost)}
                      </strong>
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-amber-300">
                    {state.specialPoints} PE · 🎟️ {passes}
                  </span>
                </div>

                {hasActiveExpedition ? (
                  <button
                    type="button"
                    onClick={onGoToActiveExpedition}
                    className="min-h-10 w-full rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    🧭 Volver a la expedición en curso
                  </button>
                ) : (
                  <>
                    <label
                      className={`flex min-h-9 items-center justify-between gap-2 rounded-xl border border-pink-500/30 bg-slate-950/70 px-2.5 py-1.5 ${
                        hasEnoughPe || matePeBoostEnabled
                          ? 'cursor-pointer'
                          : 'cursor-not-allowed opacity-60'
                      }`}
                    >
                      <div className="text-[11px]">
                        <span className="font-semibold text-pink-100">
                          ✨ Cebo de Pareja (+{mateSearchInfo.peBoostCost} PE)
                        </span>{' '}
                        <span className="text-slate-400">
                          ({Math.round(MATE_SEARCH_SPECIES_CHANCE * 100)}% especie ·{' '}
                          {Math.round(MATE_SEARCH_GENDER_CHANCE * 100)}% {genderSymbol})
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!hasEnoughPe && !matePeBoostEnabled}
                        checked={matePeBoostEnabled}
                        onChange={(e) =>
                          setMateBoostFamilyId(e.target.checked ? familyId : null)
                        }
                        className="h-4 w-4 shrink-0 accent-pink-400"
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
                          className={`min-h-10 rounded-xl px-2.5 text-xs font-bold transition ${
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
                          className={`min-h-10 rounded-xl px-2.5 text-xs font-bold transition ${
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
                        className={`min-h-10 w-full rounded-xl px-3 text-xs font-bold transition ${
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

          {/* Listado principal: ejemplares en PC */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                En PC ({pcMembers.length})
              </h3>
              {familyHabitatSendInfo.eligible.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setApprovedAllHabitatSpecials({});
                    setShowSendAllHabitatModal(true);
                  }}
                  className="min-h-8 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                >
                  🌿 Todos al Hábitat ({familyHabitatSendInfo.eligible.length})
                </button>
              )}
            </div>

            {pcMembers.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
                Sin ejemplares en el PC.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {pcMembers.map((mon) => renderMemberCard(mon))}
              </div>
            )}
          </div>

          {/* Ejemplares en Zonas de Cría */}
          {breedingZoneMembers.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-300">
                🧬 En Zonas de Cría ({breedingZoneMembers.length})
              </h3>
              <div className="grid grid-cols-2 gap-2">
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
                className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-slate-900/70"
              >
                <span className="text-xs font-bold text-slate-200">
                  {showHabitatMembers ? '▾' : '▸'} En hábitats ({habitatMembers.length})
                </span>
                <span className="text-[10px] text-slate-400">
                  {showHabitatMembers ? 'Ocultar' : 'Ver'}
                </span>
              </button>

              {showHabitatMembers && (
                <div className="grid grid-cols-2 gap-2 border-t border-slate-800 p-2.5">
                  {habitatMembers.map((mon) => renderMemberCard(mon))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Popup de acciones para un Pokémon (Enviar/Mover de Cría, Hábitat, PC, Liberar) */}
      {actionMon && actionSp && (() => {
        const isInHabitat = actionMon.location === 'habitat';
        const isInBreedingZone = actionMon.location === 'breeding' || Boolean(actionMon.breedingZoneId);
        const isInTeam = isPokemonInBattleTeam(state, actionMon.uid);
        const isProtected = isPokemonProtectedFromHabitat(state, actionMon);
        const protectionReason = getPokemonHabitatProtectionReason(state, actionMon);
        const habitatWarning = getPokemonExposureWarning(state, actionMon.uid, 'habitat');
        const releaseWarning = getPokemonExposureWarning(state, actionMon.uid, 'release');
        const breedingTargets =
          actionSubView === 'breeding' ? getBreedingTargetsForPokemon(state, actionMon) : [];
        const compatUnlockedHabitats =
          actionSubView === 'habitat'
            ? getCompatibleHabitatIds(actionSp).filter((hId) => state.habitats[hId]?.unlocked)
            : [];

        return (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            data-focus-scope="modal"
            aria-label={`Acciones para ${actionSp.name}`}
            onClick={(e) => {
              e.stopPropagation();
              closeActionModal();
            }}
          >
            <div
              className="flex max-h-[82dvh] w-full max-w-sm flex-col rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <PokemonSprite
                    slug={actionSp.slug}
                    name={actionSp.name}
                    isShiny={actionMon.isShiny}
                    size={36}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-sm font-bold text-white">
                      <span className="truncate">{actionSp.name}</span>
                      {actionMon.gender && (
                        <span
                          className={actionMon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}
                        >
                          {actionMon.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Nv.{actionMon.level} · {actionMon.nature} · {actionMon.ability}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeActionModal}
                  aria-label="Cerrar"
                  className="min-h-9 rounded-lg px-2 text-slate-300 hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              {actionSubView === 'menu' && (
                <div className="flex flex-col gap-1.5">
                  {!isInHabitat && (
                    <button
                      type="button"
                      onClick={() => {
                        store.togglePokemonFavorite(actionMon.uid);
                      }}
                      className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition ${
                        actionMon.isFavorite
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                          : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-rose-400/50'
                      }`}
                    >
                      <FavoriteHeartIcon size={14} filled={Boolean(actionMon.isFavorite)} />
                      <span>
                        {actionMon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}
                      </span>
                    </button>
                  )}

                  {!isInHabitat && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isInTeam) {
                          store.removePokemonFromBattleTeam(actionMon.uid);
                        } else if (getBreederReplacementInfo(state, actionMon.uid)) {
                          setPendingBreederToTeamUid(actionMon.uid);
                        } else {
                          store.addPokemonToBattleTeam(actionMon.uid);
                        }
                      }}
                      className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition ${
                        isInTeam
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                          : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      <BattleTeamIcon size={14} />
                      <span>
                        {isInTeam ? 'Quitar del Equipo de Combate' : 'Añadir al Equipo de Combate'}
                      </span>
                    </button>
                  )}

                  {!isInHabitat && !actionSp.isLegendary && (
                    <button
                      type="button"
                      onClick={() => setActionSubView('breeding')}
                      className="min-h-10 w-full rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 text-left text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
                    >
                      🧬 {isInBreedingZone ? 'Mover de Zona de Cría' : 'Enviar a Zona de Cría'}
                    </button>
                  )}

                  {!isInHabitat && !actionSp.isDitto && (
                    <button
                      type="button"
                      disabled={isProtected}
                      title={protectionReason ?? undefined}
                      onClick={() => setActionSubView('habitat')}
                      className="min-h-10 w-full rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 text-left text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      🌿 Soltar en hábitat{isProtected ? ' (protegido)' : ''}
                    </button>
                  )}

                  {(isInHabitat || isInBreedingZone) && (
                    <button
                      type="button"
                      onClick={() => {
                        store.moveToPc(actionMon.uid);
                        closeActionModal();
                      }}
                      className="min-h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-left text-xs font-semibold text-slate-200 hover:border-slate-500"
                    >
                      📦 Retirar al PC
                    </button>
                  )}

                  {!actionSp.isDitto && (
                    <button
                      type="button"
                      disabled={isProtected}
                      title={protectionReason ?? undefined}
                      onClick={() => setActionSubView('confirm_release')}
                      className="min-h-10 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-left text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Liberar Pokémon{isProtected ? ' (protegido)' : ''}
                    </button>
                  )}
                </div>
              )}

              {actionSubView === 'breeding' && (
                <div className="flex min-h-0 flex-1 flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setActionSubView('menu')}
                    className="self-start text-[11px] font-semibold text-slate-400 hover:text-white"
                  >
                    ← Volver
                  </button>
                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                    {breedingTargets.length === 0 ? (
                      <p className="py-3 text-xs text-slate-400">
                        {actionSp.isDitto
                          ? 'No hay ninguna Zona de Cría ocupada por otra especie en tus hábitats desbloqueados.'
                          : 'No tienes ningún hábitat desbloqueado compatible para criar esta especie.'}
                      </p>
                    ) : (
                      breedingTargets.map((target) => {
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
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                                <TypeIcon type={hCfg.type} size={14} />
                                <span>{hName}</span>
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {target.freeZonesCount}/{target.totalZones} vacías
                              </span>
                            </div>
                            {target.zones.length === 0 ? (
                              <p className="text-[11px] text-slate-500">
                                Todas las Zonas de Cría están ocupadas por otras especies.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {target.zones.map((zone) => (
                                  <div
                                    key={zone.zoneId}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 px-2 py-1.5"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-100">
                                        Zona #{zone.zoneIndex} ·{' '}
                                        {zone.isEmptyZone ? (
                                          <span className="text-emerald-300">Libre</span>
                                        ) : (
                                          <span className="text-indigo-200">
                                            {zone.zoneGroupName}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] text-slate-400">
                                        Pareja {zone.breederCount}/2
                                        {!actionSp.isDitto &&
                                          ` · Rancho ${zone.queueCount}/${MAX_BACKLOG_PER_GROUP}`}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={!zone.canAssignAsBreeder}
                                        title={zone.breederDisabledReason ?? undefined}
                                        onClick={() => {
                                          if (
                                            isPokemonInBattleTeam(state, actionMon.uid) ||
                                            actionMon.location === 'training'
                                          ) {
                                            setPendingTeamToBreeding({
                                              pokemonUid: actionMon.uid,
                                              habitatId: target.habitatId,
                                              zoneId: zone.zoneId,
                                              role: 'breeder',
                                              destinationLabel: `${getHabitatDisplayName(target.habitatId)} · Zona #${zone.zoneIndex} (Pareja)`,
                                            });
                                            return;
                                          }
                                          const ok = store.assignPokemonToBreedingZone(
                                            target.habitatId,
                                            zone.zoneId,
                                            actionMon.uid,
                                            'breeder',
                                          );
                                          if (ok) closeActionModal();
                                        }}
                                        className={`min-h-8 rounded-lg px-2 text-[10px] font-bold transition ${
                                          zone.canAssignAsBreeder
                                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                            : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                        }`}
                                      >
                                        Pareja
                                      </button>
                                      {!actionSp.isDitto && (
                                        <button
                                          type="button"
                                          disabled={!zone.canAssignAsQueue}
                                          onClick={() => {
                                            if (
                                              isPokemonInBattleTeam(state, actionMon.uid) ||
                                              actionMon.location === 'training'
                                            ) {
                                              setPendingTeamToBreeding({
                                                pokemonUid: actionMon.uid,
                                                habitatId: target.habitatId,
                                                zoneId: zone.zoneId,
                                                role: 'queue',
                                                destinationLabel: `${getHabitatDisplayName(target.habitatId)} · Zona #${zone.zoneIndex} (Rancho)`,
                                              });
                                              return;
                                            }
                                            const ok = store.assignPokemonToBreedingZone(
                                              target.habitatId,
                                              zone.zoneId,
                                              actionMon.uid,
                                              'queue',
                                            );
                                            if (ok) closeActionModal();
                                          }}
                                          className={`min-h-8 rounded-lg px-2 text-[10px] font-bold transition ${
                                            zone.canAssignAsQueue
                                              ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-400/45 hover:bg-indigo-500/35'
                                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                                          }`}
                                        >
                                          Rancho
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {actionSubView === 'habitat' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmHabitatMove(null);
                      setActionSubView('menu');
                    }}
                    className="text-[11px] font-semibold text-slate-400 hover:text-white"
                  >
                    ← Volver
                  </button>

                  {confirmHabitatMove && confirmHabitatMove.uid === actionMon.uid ? (
                    <div className="space-y-2.5 rounded-xl border border-amber-500/45 bg-amber-950/35 p-3">
                      <p className="text-xs font-semibold text-amber-200">
                        ⚠️ {confirmHabitatMove.warning.message}
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmHabitatMove(null)}
                          className="min-h-9 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            store.assignToHabitat(actionMon.uid, confirmHabitatMove.habitatId);
                            closeActionModal();
                          }}
                          className="min-h-9 rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : compatUnlockedHabitats.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No tienes ningún hábitat desbloqueado compatible con {actionSp.name}.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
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
                                setConfirmHabitatMove({
                                  uid: actionMon.uid,
                                  habitatId: hId,
                                  warning: habitatWarning,
                                });
                                return;
                              }
                              const ok = store.assignToHabitat(actionMon.uid, hId);
                              if (ok) closeActionModal();
                            }}
                            className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs transition ${
                              isFull
                                ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-500'
                                : 'border-sky-400/35 bg-slate-950/80 text-white hover:border-sky-400'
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
                              {used}/{hState.capacity}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {actionSubView === 'confirm_release' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-200">
                    ¿Seguro que quieres liberar a <strong>{actionSp.name}</strong>? Esta acción no
                    se puede deshacer.
                  </p>
                  {releaseWarning && (
                    <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 px-3 py-2 text-xs font-semibold text-rose-200">
                      ⚠️ {releaseWarning.message}
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActionSubView('menu')}
                      className="min-h-9 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        store.releasePokemon(actionMon.uid);
                        closeActionModal();
                      }}
                      className="min-h-9 rounded-xl bg-rose-500 px-3 text-xs font-bold text-white hover:bg-rose-400"
                    >
                      Confirmar liberar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {showSendAllHabitatModal && (() => {
        const selectedSpecialUids = Object.entries(approvedAllHabitatSpecials)
          .filter(([, ok]) => ok)
          .map(([uid]) => uid);
        const toSendSet = new Set([
          ...familyHabitatSendInfo.normalCandidates.map((m) => m.uid),
          ...selectedSpecialUids,
        ]);
        const remainingProtected = [
          ...breedingZoneMembers,
          ...pcMembers.filter((m) => !toSendSet.has(m.uid)),
        ];
        const leavesNoProtected = remainingProtected.length === 0;
        const hadMale = [...breedingZoneMembers, ...pcMembers].some((m) => m.gender === 'M');
        const hadFemale = [...breedingZoneMembers, ...pcMembers].some((m) => m.gender === 'F');
        const leavesNoMale = hadMale && !remainingProtected.some((m) => m.gender === 'M');
        const leavesNoFemale = hadFemale && !remainingProtected.some((m) => m.gender === 'F');

        return (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            data-focus-scope="modal"
            onClick={() => setShowSendAllHabitatModal(false)}
          >
            <div
              className="hgss-window flex max-h-[82dvh] w-full max-w-md flex-col gap-3 p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
                <h4 className="text-sm font-extrabold text-white">
                  🌿 Mandar familia al Hábitat
                </h4>
                <button
                  type="button"
                  onClick={() => setShowSendAllHabitatModal(false)}
                  className="hgss-btn hgss-btn-steel flex min-h-8 min-w-8 items-center justify-center text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto text-xs text-slate-200">
                <p>
                  Se enviarán <strong>{toSendSet.size}</strong> ejemplares de{' '}
                  <strong>{displaySpecies.name}</strong> a huecos libres en hábitats compatibles
                  (nunca mueve Favoritos, Equipo, Entrenamiento ni Legendarios).
                </p>

                {(leavesNoProtected || leavesNoMale || leavesNoFemale) && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-950/35 p-2.5 text-[11px] text-amber-100">
                    <div className="font-bold text-amber-200">⚠️ Aviso de exposición</div>
                    <p className="mt-0.5 text-amber-100/90">
                      {leavesNoProtected
                        ? 'Te quedarás sin ningún ejemplar protegido en PC o Zona de Cría (los visitantes podrían capturarlos).'
                        : `Te quedarás sin respaldo protegido de género ${[
                            leavesNoMale ? '♂' : null,
                            leavesNoFemale ? '♀' : null,
                          ]
                            .filter(Boolean)
                            .join(' ni ')}.`}
                    </p>
                  </div>
                )}

                {familyHabitatSendInfo.specialCandidates.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-amber-400/40 bg-amber-950/25 p-2.5">
                    <div className="text-[11px] font-bold text-amber-200">
                      Shinies / Perfectos protegidos por defecto:
                    </div>
                    {familyHabitatSendInfo.specialCandidates.map((mon) => {
                      const sp = getSpeciesById(mon.speciesId);
                      const allowed = Boolean(approvedAllHabitatSpecials[mon.uid]);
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
                                size={26}
                              />
                            )}
                            <span className="truncate text-[11px] font-bold text-white">
                              {sp?.name ?? `#${mon.speciesId}`} Nv.{mon.level}{' '}
                              {mon.isShiny ? '✨' : ''}
                              {isPerfectPokemon(mon) ? '⭐' : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setApprovedAllHabitatSpecials((prev) => ({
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

              <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setShowSendAllHabitatModal(false)}
                  className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={toSendSet.size === 0}
                  onClick={() => {
                    const ok = store.sendFamilyPcToHabitats(familyId, {
                      allowSpecialUids: selectedSpecialUids,
                    });
                    if (ok) {
                      setShowSendAllHabitatModal(false);
                    }
                  }}
                  className="hgss-btn hgss-btn-safari min-h-9 px-3.5 text-xs font-extrabold disabled:opacity-45"
                >
                  Enviar {toSendSet.size} al Hábitat
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <PokemonDetailModal
        pokemonUid={detailUid}
        state={state}
        store={store}
        onClose={() => setDetailUid(null)}
        onOpenContextActions={() => {
          if (!detailUid) return;
          const uid = detailUid;
          setDetailUid(null);
          openActionModal(uid);
        }}
      />
      <ConfirmBreederToTeamModal
        pokemonUid={pendingBreederToTeamUid}
        state={state}
        onCancel={() => setPendingBreederToTeamUid(null)}
        onConfirm={(replacementBreederUid) => {
          if (!pendingBreederToTeamUid) return;
          const ok = store.addPokemonToBattleTeam(pendingBreederToTeamUid, {
            replacementBreederUid,
          });
          setPendingBreederToTeamUid(null);
          if (ok) closeActionModal();
        }}
      />
      <ConfirmTeamToBreedingModal
        pokemonUid={pendingTeamToBreeding?.pokemonUid ?? null}
        destinationLabel={pendingTeamToBreeding?.destinationLabel ?? 'Zona de Cría'}
        state={state}
        onCancel={() => setPendingTeamToBreeding(null)}
        onConfirm={(teamReplacementUid) => {
          if (!pendingTeamToBreeding) return;
          const targetMon = state.pokemon.find((p) => p.uid === pendingTeamToBreeding.pokemonUid);
          const isTraining = targetMon?.location === 'training';
          const ok = store.assignPokemonToBreedingZone(
            pendingTeamToBreeding.habitatId,
            pendingTeamToBreeding.zoneId,
            pendingTeamToBreeding.pokemonUid,
            pendingTeamToBreeding.role,
            {
              detachFromBattleTeam: !isTraining,
              detachFromTraining: isTraining,
              teamReplacementUid,
            },
          );
          setPendingTeamToBreeding(null);
          if (ok) closeActionModal();
        }}
      />
    </div>
  );
}
