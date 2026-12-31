import { useEffect, useMemo, useState } from 'react';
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
  getActiveTutorialStep,
  getBattleTeamPokemon,
  getDailyChallengeForToday,
  getPokemonBattleCurrentHp,
  getPokemonBattleMaxHp,
  getPokemonBattleRecoverySecondsRemaining,
  getRegionCurrentChallenge,
  getRegionLeagueProgress,
  getRegionLockReason,
  isDailyChallengeUnlocked,
  isPokemonBattleKo,
  type BattleOutcome,
  type BattleWeatherKind,
  type CompleteDailyChallengeResult,
  type CompleteLeagueBattleResult,
  type CreateBattleOptions,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { SaveState } from '../types';
import { formatDuration } from '../utils/formatters';
import { BattleArenaScene } from '../components/BattleArenaScene';
import { RegionEmblemIcon } from '../components/ExpeditionIcons';
import { CrownIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import {
  RegionSelectorModal,
  type RegionSelectorItem,
} from '../components/RegionSelectorModal';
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
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [confirmDeclineDaily, setConfirmDeclineDaily] = useState(false);
  const [devWeather, setDevWeather] = useState<BattleWeatherKind | null>(
    import.meta.env.DEV ? 'rain' : null,
  );

  const [activeBattle, setActiveBattle] = useState<{
    id: string;
    regionId: RegionId;
    seed: number;
    options: CreateBattleOptions;
    challengeKind: 'intro' | 'route' | 'gym' | 'elite' | 'rematch';
    gymId: string | null;
    isDailyChallenge?: boolean;
  } | null>(null);
  const [lastResult, setLastResult] = useState<CompleteLeagueBattleResult | null>(null);
  const [lastDailyResult, setLastDailyResult] =
    useState<CompleteDailyChallengeResult | null>(null);

  const dailyUnlocked = isDailyChallengeUnlocked(state);
  const dailyChallenge = getDailyChallengeForToday(state);

  useEffect(() => {
    if (dailyUnlocked && !dailyChallenge) {
      store.ensureDailyChallengeToday();
    }
  }, [dailyUnlocked, dailyChallenge, store]);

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

  const regionModalItems: RegionSelectorItem[] = useMemo(
    () =>
      REGIONS.map((region) => {
        const unlocked = isRegionUnlocked(
          region.id,
          state.discoveredSpeciesIds,
          state.leagueProgress,
        );
        const prog = getRegionLeagueProgress(state, region.id);
        return {
          region,
          unlocked,
          progressLabel: `${prog.badgesEarned}/8`,
          isChampion: prog.championCleared,
          lockReason: getRegionLockReason(state, region.id),
        };
      }),
    [state],
  );

  const selectedRegionMeta = getRegionById(effectiveRegionId);

  const currentStep =
    challenge.battles[
      Math.min(challenge.currentStepIndex, Math.max(0, challenge.battles.length - 1))
    ] ?? null;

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
    setLastDailyResult(null);
    setActiveBattle({
      id: `${startRes.step?.id ?? kind}-${nextSeed}`,
      regionId,
      seed: nextSeed,
      options:
        import.meta.env.DEV && devWeather
          ? { ...startRes.battleOptions, initialWeather: devWeather }
          : startRes.battleOptions,
      challengeKind: kind,
      gymId: kind === 'gym' ? startRes.challenge.targetId : null,
      isDailyChallenge: false,
    });
  };

  const launchDailyChallenge = () => {
    const startRes = store.startDailyChallengeBattle();
    if (!startRes.ok || !startRes.battleOptions || !startRes.challenge) {
      return;
    }
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 4242;
    setConfirmDeclineDaily(false);
    setLastResult(null);
    setLastDailyResult(null);
    setActiveBattle({
      id: `daily-${startRes.challenge.dateKey}-${nextSeed}`,
      regionId: effectiveRegionId,
      seed: nextSeed,
      options:
        import.meta.env.DEV && devWeather
          ? { ...startRes.battleOptions, initialWeather: devWeather }
          : startRes.battleOptions,
      challengeKind: startRes.challenge.tier === 'elite' ? 'elite' : 'route',
      gymId: null,
      isDailyChallenge: true,
    });
  };

  const handleDeclineDaily = () => {
    store.declineDailyChallenge();
    setConfirmDeclineDaily(false);
  };

  const handleBattleComplete = (outcome: BattleOutcome) => {
    if (!activeBattle) return;
    if (activeBattle.isDailyChallenge) {
      const result = store.completeDailyChallengeBattle(outcome);
      setLastDailyResult(result);
      return;
    }
    const result = store.completeLeagueBattle(activeBattle.regionId, outcome);
    setLastResult(result);
  };

  const handleContinueNext = () => {
    if (!activeBattle) return;
    if (!activeBattle.isDailyChallenge && lastResult?.won && lastResult.hasMoreStepsInGauntlet) {
      launchCurrentStep(activeBattle.regionId);
      return;
    }
    setActiveBattle(null);
    setLastResult(null);
    setLastDailyResult(null);
  };

  const handleCloseArena = () => {
    if (
      !activeBattle?.isDailyChallenge &&
      activeBattle?.challengeKind === 'gym' &&
      lastResult?.won &&
      lastResult.hasMoreStepsInGauntlet
    ) {
      // En Gimnasios no se puede salir en medio sin reiniciar el gimnasio
      store.abandonLeagueGauntlet();
    }
    setActiveBattle(null);
    setLastResult(null);
    setLastDailyResult(null);
  };

  const handleAbandonGauntlet = () => {
    store.abandonLeagueGauntlet();
    setConfirmAbandon(false);
  };

  const activeRegionName = activeGauntlet
    ? getRegionById(activeGauntlet.regionId as RegionId)?.name ?? activeGauntlet.regionId
    : null;

  return (
    <section className="space-y-2.5">
      {/* Retador Diario (combate prioritario arriba del todo) */}
      {dailyUnlocked && dailyChallenge && (
        dailyChallenge.status === 'pending' ? (
          <div
            className={`hgss-window space-y-2.5 p-3 ${
              dailyChallenge.tier === 'elite'
                ? 'border-fuchsia-400/80 bg-fuchsia-950/25'
                : 'border-amber-400/80 bg-amber-950/20'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-black tracking-wide uppercase ${
                      dailyChallenge.tier === 'elite'
                        ? 'bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/50'
                        : 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                    }`}
                  >
                    {dailyChallenge.tier === 'elite' ? '★ Retador Élite' : '⚔️ Retador Diario'}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    1 intento hoy
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  {dailyChallenge.specialtyType !== 'Variado' && (
                    <TypeIcon type={dailyChallenge.specialtyType} size={15} />
                  )}
                  <h3 className="truncate text-sm font-extrabold text-white">
                    {dailyChallenge.trainerTitle} {dailyChallenge.trainerName}
                  </h3>
                </div>
                <p className="text-[11px] text-slate-300">
                  {dailyChallenge.archetypeLabel} · Recompensa:{' '}
                  <span className="font-semibold text-amber-200">
                    {dailyChallenge.potentialRewardHint}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {dailyChallenge.team.map((spec, idx) => {
                const sp = getSpeciesById(spec.speciesId);
                if (!sp) return null;
                return (
                  <div
                    key={`daily-${dailyChallenge.dateKey}-${idx}-${spec.speciesId}`}
                    title={sp.name}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-700/80 bg-slate-950/80"
                  >
                    <PokemonSprite
                      slug={sp.slug}
                      name={sp.name}
                      isShiny={false}
                      size={28}
                    />
                  </div>
                );
              })}
            </div>

            {activeGauntlet && (
              <p className="rounded border border-amber-500/40 bg-amber-950/40 px-2 py-1 text-[10px] font-semibold text-amber-200">
                Termina o abandona tu reto de Liga actual antes de aceptar al Retador Diario.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={usableCount === 0 || Boolean(activeGauntlet)}
                onClick={launchDailyChallenge}
                className="hgss-btn hgss-btn-safari min-h-11 flex-1 px-3 text-xs font-black tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45"
              >
                {usableCount === 0
                  ? 'Equipo debilitado'
                  : 'Aceptar combate'}
              </button>

              {!confirmDeclineDaily ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeclineDaily(true)}
                  className="hgss-btn hgss-btn-steel min-h-11 px-3 text-xs font-bold text-slate-300"
                >
                  Rechazar
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDeclineDaily}
                    className="min-h-11 rounded border border-rose-400 bg-rose-600 px-2.5 text-[11px] font-black text-white uppercase"
                  >
                    Sí, rechazar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeclineDaily(false)}
                    className="min-h-11 rounded border border-slate-600 bg-slate-800 px-2.5 text-[11px] font-bold text-slate-200"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="hgss-plate flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
            <div className="min-w-0 truncate text-slate-300">
              <span className="font-bold text-slate-200">
                {dailyChallenge.tier === 'elite' ? '★ Retador Élite' : '⚔️ Retador Diario'}
              </span>
              {' · '}
              {dailyChallenge.status === 'won' ? (
                <span className="font-semibold text-emerald-300">
                  Vencido ✓
                  {dailyChallenge.grantedReward?.pokemonName
                    ? ` (${dailyChallenge.grantedReward.pokemonName})`
                    : dailyChallenge.grantedReward?.itemName
                      ? ` (${dailyChallenge.grantedReward.itemName})`
                      : ''}
                </span>
              ) : dailyChallenge.status === 'declined' ? (
                <span className="text-slate-400">Rechazado hoy</span>
              ) : (
                <span className="text-rose-300">Intento agotado</span>
              )}
            </div>
            <span className="shrink-0 text-[10px] font-semibold text-slate-500">
              Vuelve mañana
            </span>
          </div>
        )
      )}

      {/* Fila superior única: Selector de región compacto */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setRegionModalOpen(true)}
          className="hgss-plate flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 px-3 py-1.5 text-left transition hover:border-amber-400/60 sm:flex-initial sm:min-w-60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10"
              style={{
                backgroundColor: `${selectedRegionMeta.accentColor}26`,
              }}
            >
              <RegionEmblemIcon regionId={effectiveRegionId} size={18} />
            </span>
            <span className="truncate text-xs font-extrabold text-white sm:text-sm">
              {regionLeague.regionName}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-amber-300">
              <span>{regionProgress.badgesEarned}/8</span>
              {regionProgress.championCleared && <CrownIcon size={12} />}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-slate-400" aria-hidden="true">
            ▼
          </span>
        </button>

        <span className="hgss-hud-strip flex min-h-11 shrink-0 items-center px-3 text-[11px] font-bold text-slate-300">
          Nv. 50
        </span>
      </div>

      {/* Banner de reto activo (solo cuando haya uno en curso) */}
      {activeGauntlet && (
        <div className="hgss-window border-amber-400/80 bg-amber-950/30 p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-amber-200">
                ⚔️{' '}
                {activeGauntlet.kind === 'gym'
                  ? `Gimnasio de ${activeRegionName}`
                  : activeGauntlet.kind === 'rematch'
                    ? `Revancha Alto Mando · ${activeRegionName}`
                    : `Alto Mando · ${activeRegionName}`}
                {' · '}Combate {activeGauntlet.stepIndex + 1}
              </p>
              <p className="mt-0.5 text-[10px] text-amber-100/80">
                {activeGauntlet.kind === 'gym'
                  ? 'Sin curar entre combates. Abandonar reinicia el gimnasio conservando el daño.'
                  : 'Curación al 100 % tras cada victoria. Puedes reordenar en Equipo.'}
              </p>
            </div>

            {!confirmAbandon ? (
              <button
                type="button"
                onClick={() => setConfirmAbandon(true)}
                className="hgss-btn hgss-btn-steel min-h-9 px-2.5 text-[10px] font-black uppercase"
              >
                Abandonar
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAbandonGauntlet}
                  className="rounded border border-rose-400 bg-rose-600 px-2.5 py-1.5 text-[10px] font-black text-white uppercase"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAbandon(false)}
                  className="rounded border border-slate-600 bg-slate-800 px-2 py-1.5 text-[10px] font-bold text-slate-200"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tira horizontal ultra-compacta de Tu Equipo */}
      <button
        type="button"
        onClick={onGoToTeam}
        className="hgss-plate block w-full space-y-1.5 p-2.5 text-left transition hover:border-emerald-400/50"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-200">
            Tu Equipo{' '}
            <span className="font-mono text-slate-400">
              ({usableCount}/{playerTeam.length})
            </span>
          </span>
          <span className="font-bold text-emerald-300">
            {activeGauntlet && activeGauntlet.kind !== 'gym'
              ? 'Reordenar →'
              : 'Gestionar →'}
          </span>
        </div>

        {playerTeam.length === 0 ? (
          <div className="rounded-lg border border-amber-400/40 bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100">
            Equipo vacío — pulsa aquí para añadir de 1 a 6 Pokémon.
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1">
            {Array.from({ length: 6 }).map((_, slotIdx) => {
              const mon = playerTeam[slotIdx];
              if (!mon) {
                return (
                  <div
                    key={`empty-slot-${slotIdx}`}
                    className="flex h-11 items-center justify-center rounded border border-dashed border-slate-800 bg-slate-950/40 text-[10px] text-slate-700"
                    aria-hidden="true"
                  >
                    ·
                  </div>
                );
              }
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
                  title={
                    isKo
                      ? `${sp.name} · KO (${formatDuration(remSec)})`
                      : `${sp.name} · ${curHp}/${maxHp} PS`
                  }
                  className={`flex h-11 flex-col items-center justify-between rounded border px-1 py-0.5 ${
                    isKo
                      ? 'border-rose-500/45 bg-rose-950/30 opacity-75'
                      : 'border-slate-700/80 bg-slate-900/75'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <PokemonSprite
                      slug={sp.slug}
                      name={sp.name}
                      isShiny={mon.isShiny}
                      size={26}
                    />
                    {isKo && (
                      <span className="absolute -bottom-0.5 rounded bg-rose-600/90 px-1 text-[8px] font-black leading-tight text-white">
                        KO
                      </span>
                    )}
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-xs bg-slate-950">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </button>

      {/* Tarjeta del Reto Actual (visible directo sin scroll) */}
      <div className="hgss-plate space-y-2.5 p-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/70 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {challenge.specialtyType !== 'Variado' && (
                <TypeIcon type={challenge.specialtyType} size={15} />
              )}
              <h3 className="truncate text-sm font-extrabold text-white">
                {challenge.title}
              </h3>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {challenge.subtitle}
            </p>
          </div>
          {challenge.battles.length > 1 && (
            <span className="shrink-0 rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
              {challenge.currentStepIndex + 1}/{challenge.battles.length}
            </span>
          )}
        </div>

        {challenge.kind === 'completed_awaiting_dex' ? (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 text-center">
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
              Alcanza el 100 % de la Pokédex regional para desbloquear la{' '}
              <strong className="text-slate-200">Revancha del Alto Mando</strong>.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              {challenge.battles.map((step, idx) => {
                const isCurrent = idx === challenge.currentStepIndex;
                const isCompleted = idx < challenge.currentStepIndex;
                return (
                  <div
                    key={step.id}
                    className={`rounded-xl border px-2.5 py-2 transition ${
                      isCurrent
                        ? 'border-amber-400/80 bg-slate-900/90 ring-1 ring-amber-400/35'
                        : isCompleted
                          ? 'border-emerald-500/35 bg-emerald-950/20 opacity-75'
                          : 'border-slate-700/70 bg-slate-950/60 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 font-mono text-[10px] font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span className="truncate text-xs font-extrabold text-white">
                          {step.trainerName}
                        </span>
                        {step.isBoss && (
                          <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                            {challenge.kind === 'gym' ? 'Líder' : 'Campeón'}
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          isCompleted
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : isCurrent
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isCompleted
                          ? 'Vencido ✓'
                          : isCurrent
                            ? 'Siguiente'
                            : 'En espera'}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center gap-1 overflow-x-auto">
                      {step.team.map((spec, sIdx) => {
                        const sp = getSpeciesById(spec.speciesId);
                        if (!sp) return null;
                        return (
                          <div
                            key={`${step.id}-${sIdx}-${spec.speciesId}`}
                            title={sp.name}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-700/70 bg-slate-950/80"
                          >
                            <PokemonSprite
                              slug={sp.slug}
                              name={sp.name}
                              isShiny={false}
                              size={28}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {import.meta.env.DEV && currentStep && (
              <div className="flex flex-wrap items-center gap-1 rounded border border-dashed border-amber-500/45 bg-amber-950/20 px-2.5 py-1.5 text-[10px]">
                <span className="font-black text-amber-300 uppercase">DEV Clima:</span>
                {(
                  [
                    { id: null, label: 'Normal' },
                    { id: 'sun', label: '☀️ Sol' },
                    { id: 'rain', label: '🌧️ Lluvia' },
                    { id: 'sandstorm', label: '🌪️ Arena' },
                    { id: 'snow', label: '❄️ Nieve' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id ?? 'none'}
                    type="button"
                    onClick={() => setDevWeather(opt.id)}
                    className={`rounded border px-2 py-0.5 font-bold transition ${
                      devWeather === opt.id
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {currentStep && (
              <button
                type="button"
                disabled={usableCount === 0 || isLockedByOtherRegion}
                onClick={() => launchCurrentStep(effectiveRegionId)}
                className={`hgss-btn hgss-btn-safari min-h-12 w-full px-4 text-xs font-black tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45 ${
                  getActiveTutorialStep(state) === 'first_battle' ? 'tutorial-highlight' : ''
                }`}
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

      {regionModalOpen && (
        <RegionSelectorModal
          title="Seleccionar Liga Regional"
          items={regionModalItems}
          selectedRegionId={effectiveRegionId}
          onSelect={(regionId) => setSelectedRegionId(regionId)}
          onClose={() => setRegionModalOpen(false)}
        />
      )}

      {/* Arena 2D a pantalla completa */}
      {activeBattle && (
        <BattleArenaScene
          key={activeBattle.id}
          battleOptions={activeBattle.options}
          seed={activeBattle.seed}
          isPracticeMode={false}
          challengeKind={activeBattle.challengeKind}
          gymId={activeBattle.gymId}
          rewardSummary={
            activeBattle.isDailyChallenge
              ? lastDailyResult?.won && lastDailyResult.reward
                ? {
                    money: lastDailyResult.reward.money,
                    pe: lastDailyResult.reward.pe,
                    dailyReward: lastDailyResult.reward,
                  }
                : null
              : lastResult?.won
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
            !activeBattle.isDailyChallenge &&
            lastResult?.won &&
            lastResult.hasMoreStepsInGauntlet
              ? handleContinueNext
              : undefined
          }
          continueLabel="Siguiente combate →"
          closeLabel={
            !activeBattle.isDailyChallenge &&
            activeBattle.challengeKind === 'gym' &&
            lastResult?.won &&
            lastResult.hasMoreStepsInGauntlet
              ? 'Abandonar gimnasio'
              : !activeBattle.isDailyChallenge &&
                  activeBattle.challengeKind !== 'gym' &&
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
