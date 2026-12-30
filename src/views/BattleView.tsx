import { useMemo, useState } from 'react';
import { getRegionLeague } from '../data/league';
import {
  getRegionById,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  canPokemonEnterBattle,
  getActiveLeagueGauntlet,
  getBattleTeamPokemon,
  getPokemonBattleCurrentHp,
  getPokemonBattleMaxHp,
  getPokemonBattleRecoverySecondsRemaining,
  getRegionCurrentChallenge,
  getRegionLeagueProgress,
  isPokemonBattleKo,
  type BattleOutcome,
  type CompleteLeagueBattleResult,
  type CreateBattleOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatDuration } from '../utils/formatters';
import { BattleArenaScene } from '../components/BattleArenaScene';
import { BattleSwordsIcon, CrownIcon, LockIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

interface BattleViewProps {
  state: SaveState;
  store: GameStore;
  onGoToTeam: () => void;
}

export function BattleView({ state, store, onGoToTeam }: BattleViewProps) {
  const activeGauntlet = getActiveLeagueGauntlet(state);
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>(
    (activeGauntlet?.regionId as RegionId) ?? 'kanto',
  );
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const [activeBattle, setActiveBattle] = useState<{
    id: string;
    regionId: RegionId;
    seed: number;
    options: CreateBattleOptions;
    challengeKind: 'intro' | 'route' | 'gym' | 'elite' | 'rematch';
  } | null>(null);
  const [lastResult, setLastResult] = useState<CompleteLeagueBattleResult | null>(null);

  const effectiveRegionId: RegionId = isRegionUnlocked(
    selectedRegionId,
    state.discoveredSpeciesIds,
    state.leagueProgress,
  )
    ? selectedRegionId
    : 'kanto';

  const playerTeam = useMemo(() => getBattleTeamPokemon(state), [state]);
  const usableCount = useMemo(
    () => playerTeam.filter((mon) => canPokemonEnterBattle(mon)).length,
    [playerTeam],
  );

  const regionLeague = useMemo(
    () => getRegionLeague(effectiveRegionId),
    [effectiveRegionId],
  );
  const regionProgress = useMemo(
    () => getRegionLeagueProgress(state, effectiveRegionId),
    [state, effectiveRegionId],
  );
  const challenge = useMemo(
    () => getRegionCurrentChallenge(state, effectiveRegionId),
    [state, effectiveRegionId],
  );

  const currentStep =
    challenge.battles[Math.min(challenge.currentStepIndex, Math.max(0, challenge.battles.length - 1))] ??
    null;

  const isLockedByOtherRegion = Boolean(
    activeGauntlet && activeGauntlet.regionId !== effectiveRegionId,
  );

  const launchCurrentStep = (regionId: RegionId) => {
    const startRes = store.startLeagueBattle(regionId);
    if (!startRes.ok || !startRes.battleOptions || !startRes.challenge) {
      return;
    }
    const kind = startRes.challenge.kind;
    if (kind === 'completed_awaiting_dex') return;
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1337;
    setLastResult(null);
    setActiveBattle({
      id: `${startRes.step?.id ?? kind}-${nextSeed}`,
      regionId,
      seed: nextSeed,
      options: startRes.battleOptions,
      challengeKind: kind,
    });
  };

  const handleBattleComplete = (outcome: BattleOutcome) => {
    if (!activeBattle) return;
    const result = store.completeLeagueBattle(activeBattle.regionId, outcome);
    setLastResult(result);
  };

  const handleContinueNext = () => {
    if (!activeBattle) return;
    if (lastResult?.won && lastResult.hasMoreStepsInGauntlet) {
      launchCurrentStep(activeBattle.regionId);
      return;
    }
    setActiveBattle(null);
    setLastResult(null);
  };

  const handleCloseArena = () => {
    if (
      activeBattle?.challengeKind === 'gym' &&
      lastResult?.won &&
      lastResult.hasMoreStepsInGauntlet
    ) {
      // En Gimnasios no se puede salir en medio sin reiniciar el gimnasio
      store.abandonLeagueGauntlet();
    }
    setActiveBattle(null);
    setLastResult(null);
  };

  const handleAbandonGauntlet = () => {
    store.abandonLeagueGauntlet();
    setConfirmAbandon(false);
  };

  const activeRegionName = activeGauntlet
    ? getRegionById(activeGauntlet.regionId as RegionId)?.name ?? activeGauntlet.regionId
    : null;

  return (
    <section className="space-y-4">
      {/* Selector de Regiones */}
      <div className="hgss-window space-y-2.5 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BattleSwordsIcon size={20} />
            <div>
              <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
                {regionLeague.leagueName}
              </h2>
              <p className="text-[11px] text-slate-400">
                Combates automáticos a Nv. 50 · Supera el Alto Mando para desbloquear la siguiente región
              </p>
            </div>
          </div>
          <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            Medallas: {regionProgress.badgesEarned}/8
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {REGIONS.map((region) => {
            const unlocked = isRegionUnlocked(
              region.id,
              state.discoveredSpeciesIds,
              state.leagueProgress,
            );
            const prog = getRegionLeagueProgress(state, region.id);
            const isSelected = region.id === effectiveRegionId;
            return (
              <button
                key={region.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setSelectedRegionId(region.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded border px-2.5 text-xs font-bold transition ${
                  isSelected
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : unlocked
                      ? 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                      : 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-500 opacity-60'
                }`}
              >
                {!unlocked && <LockIcon size={12} />}
                <span>{region.name}</span>
                {unlocked && prog.championCleared && <CrownIcon size={12} />}
              </button>
            );
          })}
        </div>

        {/* Medallero compacto de la región */}
        <div className="grid grid-cols-4 gap-1.5 pt-1 sm:grid-cols-8">
          {regionLeague.gyms.map((gym) => {
            const earned = regionProgress.badgesEarned >= gym.order;
            return (
              <div
                key={gym.id}
                title={`Gimnasio ${gym.order}: ${gym.name} · Medalla ${gym.badgeName}`}
                className={`flex items-center justify-center gap-1 rounded border px-1.5 py-1 text-[10px] font-bold ${
                  earned
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-60'
                }`}
              >
                <TypeIcon type={gym.specialtyType} size={13} />
                <span className="truncate">{gym.order}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Banner de reto activo (Alto Mando / Revancha / Gimnasio) */}
      {activeGauntlet && (
        <div className="hgss-window border-amber-400/80 bg-amber-950/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-amber-200">
                ⚔️{' '}
                {activeGauntlet.kind === 'gym'
                  ? `En curso: Gimnasio de ${activeRegionName}`
                  : activeGauntlet.kind === 'rematch'
                    ? `Contra la Revancha del Alto Mando de ${activeRegionName}`
                    : `Contra el Alto Mando de ${activeRegionName}`}
                {' · '}Combate {activeGauntlet.stepIndex + 1}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-100/80">
                {activeGauntlet.kind === 'gym'
                  ? 'Combates seguidos sin curar. Si abandonas, el gimnasio se reinicia conservando el daño.'
                  : 'No puedes cambiar miembros ni entrenar (sí puedes reordenar tu equipo en Equipo). Curación al 100 % tras cada victoria.'}
              </p>
            </div>

            {!confirmAbandon ? (
              <button
                type="button"
                onClick={() => setConfirmAbandon(true)}
                className="hgss-btn hgss-btn-steel min-h-9 px-3 text-[11px] font-black uppercase"
              >
                Abandonar reto
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAbandonGauntlet}
                  className="rounded border border-rose-400 bg-rose-600 px-3 py-1.5 text-[11px] font-black text-white uppercase"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAbandon(false)}
                  className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Resumen del Equipo con PS reales y recuperación */}
      <div className="hgss-plate space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-200">
            Tu Equipo ({usableCount}/{playerTeam.length} listos)
          </span>
          <button
            type="button"
            onClick={onGoToTeam}
            className="text-[11px] font-bold text-emerald-300 hover:underline"
          >
            {activeGauntlet && activeGauntlet.kind !== 'gym'
              ? 'Reordenar equipo →'
              : 'Gestionar equipo →'}
          </button>
        </div>

        {playerTeam.length === 0 ? (
          <div className="rounded-lg border border-amber-400/40 bg-amber-950/30 p-3 text-xs text-amber-100">
            <p className="font-bold">Tu Equipo de Combate está vacío.</p>
            <p className="mt-0.5 text-amber-200/85">
              Añade entre 1 y 6 Pokémon en la pestaña Equipo para poder combatir.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {playerTeam.map((mon) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;
              const maxHp = getPokemonBattleMaxHp(mon);
              const curHp = getPokemonBattleCurrentHp(mon);
              const isKo = isPokemonBattleKo(mon);
              const remSec = getPokemonBattleRecoverySecondsRemaining(mon);
              const pct = Math.round((curHp / Math.max(1, maxHp)) * 100);
              const barColor = isKo
                ? 'bg-rose-500'
                : pct > 50
                  ? 'bg-emerald-400'
                  : pct > 20
                    ? 'bg-amber-400'
                    : 'bg-rose-500';
              return (
                <div
                  key={mon.uid}
                  className={`rounded border px-2 py-1.5 ${
                    isKo
                      ? 'border-rose-500/40 bg-rose-950/25 opacity-80'
                      : 'border-slate-700/80 bg-slate-900/75'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={24} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="truncate font-bold text-slate-100">{sp.name}</span>
                        {isKo ? (
                          <span className="shrink-0 rounded bg-rose-500/25 px-1 font-mono text-[9px] font-black text-rose-200">
                            KO {formatDuration(remSec)}
                          </span>
                        ) : remSec > 0 ? (
                          <span className="shrink-0 font-mono text-[9px] font-bold text-amber-300">
                            {curHp}/{maxHp}
                          </span>
                        ) : (
                          <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-300">
                            {maxHp}/{maxHp}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-xs bg-slate-950">
                        <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tarjeta del Reto Actual */}
      <div className="hgss-plate space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 pb-2.5">
          <div>
            <div className="flex items-center gap-1.5">
              {challenge.specialtyType !== 'Variado' && (
                <TypeIcon type={challenge.specialtyType} size={16} />
              )}
              <h3 className="text-sm font-extrabold text-white">{challenge.title}</h3>
            </div>
            <p className="text-xs text-slate-400">{challenge.subtitle}</p>
          </div>
          {challenge.battles.length > 1 && (
            <span className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
              Combate {challenge.currentStepIndex + 1}/{challenge.battles.length}
            </span>
          )}
        </div>

        {challenge.kind === 'completed_awaiting_dex' ? (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4 text-center">
            <p className="text-sm font-extrabold text-emerald-200">
              🏆 ¡Eres Campeón de {regionLeague.regionName}!
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Pokédex de {regionLeague.regionName}:{' '}
              <strong className="font-mono text-amber-300">
                {challenge.dexDiscovered}/{challenge.dexTotal}
              </strong>
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Cuando alcances el 100 % de la Pokédex de esta región se desbloqueará la{' '}
              <strong className="text-slate-200">Revancha del Alto Mando</strong>.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {challenge.battles.map((step, idx) => {
                const isCurrent = idx === challenge.currentStepIndex;
                const isCompleted = idx < challenge.currentStepIndex;
                return (
                  <div
                    key={step.id}
                    className={`rounded-xl border p-3 transition ${
                      isCurrent
                        ? 'border-amber-400/80 bg-slate-900/90 ring-1 ring-amber-400/40'
                        : isCompleted
                          ? 'border-emerald-500/35 bg-emerald-950/20 opacity-75'
                          : 'border-slate-700/70 bg-slate-950/60 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="text-xs font-extrabold text-white">
                            {step.trainerName}
                          </span>
                          {step.isBoss && (
                            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              {challenge.kind === 'gym' ? 'Líder' : 'Campeón'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {step.trainerTitle}
                          {step.rewardMoney > 0 && ` · +${step.rewardMoney.toLocaleString('es-ES')} ₽`}
                          {step.rewardPe > 0 && ` · +${step.rewardPe} PE`}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          isCompleted
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : isCurrent
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isCompleted ? 'Vencido ✓' : isCurrent ? 'Siguiente' : 'En espera'}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {step.team.map((spec, sIdx) => {
                        const sp = getSpeciesById(spec.speciesId);
                        if (!sp) return null;
                        return (
                          <div
                            key={`${step.id}-${sIdx}-${spec.speciesId}`}
                            className="flex items-center gap-1 rounded border border-slate-700/70 bg-slate-950/75 px-1.5 py-0.5 text-[10px]"
                          >
                            <PokemonSprite
                              slug={sp.slug}
                              name={sp.name}
                              isShiny={false}
                              size={24}
                            />
                            <span className="font-semibold text-slate-200">{sp.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {currentStep && (
              <button
                type="button"
                disabled={usableCount === 0 || isLockedByOtherRegion}
                onClick={() => launchCurrentStep(effectiveRegionId)}
                className="hgss-btn hgss-btn-safari min-h-12 w-full px-4 text-xs font-black tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isLockedByOtherRegion
                  ? `Termina o abandona tu reto en ${activeRegionName}`
                  : usableCount === 0
                    ? 'Equipo debilitado (esperando recuperación)'
                    : `Combatir contra ${currentStep.trainerName} (Nv. 50)`}
              </button>
            )}
          </>
        )}
      </div>

      {/* Arena 2D a pantalla completa */}
      {activeBattle && (
        <BattleArenaScene
          key={activeBattle.id}
          battleOptions={activeBattle.options}
          seed={activeBattle.seed}
          isPracticeMode={false}
          rewardSummary={
            lastResult?.won
              ? {
                  money: lastResult.rewardMoney,
                  pe: lastResult.rewardPe,
                  unlockedRegionName: lastResult.unlockedNextRegionId
                    ? getRegionById(lastResult.unlockedNextRegionId).name
                    : null,
                  healedFull:
                    activeBattle.challengeKind === 'elite' ||
                    activeBattle.challengeKind === 'rematch',
                }
              : null
          }
          onComplete={handleBattleComplete}
          onContinueNext={
            lastResult?.won && lastResult.hasMoreStepsInGauntlet
              ? handleContinueNext
              : undefined
          }
          continueLabel="Siguiente combate →"
          closeLabel={
            activeBattle.challengeKind === 'gym' &&
            lastResult?.won &&
            lastResult.hasMoreStepsInGauntlet
              ? 'Abandonar gimnasio'
              : activeBattle.challengeKind !== 'gym' &&
                  lastResult?.won &&
                  lastResult.hasMoreStepsInGauntlet
                ? 'Salir (seguir luego)'
                : 'Cerrar'
          }
          onClose={handleCloseArena}
        />
      )}
    </section>
  );
}
