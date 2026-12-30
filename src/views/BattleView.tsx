import { useMemo, useState } from 'react';
import { getRegionLeague } from '../data/league';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getBattleTeamPokemon,
  type BattleOutcome,
  type CreateBattleOptions,
} from '../engine';
import type { LeaguePokemonSpec, PokemonType, SaveState } from '../types';
import { BattleArenaScene } from '../components/BattleArenaScene';
import { BattleSwordsIcon } from '../components/PixelIcons';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeIcon } from '../components/TypeIcon';

interface ChallengeBattleStep {
  id: string;
  trainerName: string;
  trainerTitle: string;
  team: LeaguePokemonSpec[];
  isBoss?: boolean;
}

interface SequentialChallenge {
  id: string;
  title: string;
  subtitle: string;
  specialtyType: PokemonType | 'Variado';
  battles: ChallengeBattleStep[];
}

interface BattleViewProps {
  state: SaveState;
  onGoToTeam: () => void;
}

export function BattleView({ state, onGoToTeam }: BattleViewProps) {
  const playerTeam = useMemo(() => getBattleTeamPokemon(state), [state]);

  // Progresión secuencial de retos de Kanto (en Paso 82 se persistirá en SaveState + recompensas + curación)
  const challenges = useMemo<SequentialChallenge[]>(() => {
    const kanto = getRegionLeague('kanto');
    const seq: SequentialChallenge[] = [];

    for (const intro of kanto.introTrainers) {
      seq.push({
        id: intro.id,
        title: `Combate introductorio #${intro.order}`,
        subtitle: `${intro.trainerClass} ${intro.name}`,
        specialtyType: 'Normal',
        battles: [
          {
            id: intro.id,
            trainerName: intro.name,
            trainerTitle: intro.trainerClass,
            team: intro.team,
          },
        ],
      });
    }

    for (const gym of kanto.gyms) {
      const steps: ChallengeBattleStep[] = [
        ...gym.preTrainers.map((pt) => ({
          id: pt.id,
          trainerName: pt.name,
          trainerTitle: pt.trainerClass,
          team: pt.team,
        })),
        {
          id: gym.id,
          trainerName: gym.name,
          trainerTitle: `${gym.title} (${gym.cityName})`,
          team: gym.leaderTeam,
          isBoss: true,
        },
      ];
      seq.push({
        id: gym.id,
        title: `Gimnasio ${gym.order} · ${gym.cityName}`,
        subtitle: `Medalla ${gym.badgeName} · ${steps.length} combates seguidos`,
        specialtyType: gym.specialtyType,
        battles: steps,
      });
    }

    seq.push({
      id: 'kanto-elite-gauntlet',
      title: 'Liga Pokémon · Alto Mando y Campeón',
      subtitle: '5 combates seguidos',
      specialtyType: 'Variado',
      battles: [
        ...kanto.eliteFour.map((e) => ({
          id: e.id,
          trainerName: e.name,
          trainerTitle: e.title,
          team: e.team,
        })),
        {
          id: kanto.champion.id,
          trainerName: kanto.champion.name,
          trainerTitle: kanto.champion.title,
          team: kanto.champion.team,
          isBoss: true,
        },
      ],
    });

    return seq;
  }, []);

  const [challengeIdx, setChallengeIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [activeBattle, setActiveBattle] = useState<{
    id: string;
    seed: number;
    options: CreateBattleOptions;
  } | null>(null);
  const [lastWon, setLastWon] = useState(false);

  const currentChallenge = challenges[Math.min(challengeIdx, challenges.length - 1)];
  const currentStep =
    currentChallenge.battles[Math.min(stepIdx, currentChallenge.battles.length - 1)];

  const launchBattleForStep = (
    challenge: SequentialChallenge,
    step: ChallengeBattleStep,
  ) => {
    if (playerTeam.length === 0) return;
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1337;
    setLastWon(false);
    setActiveBattle({
      id: `${step.id}-${nextSeed}`,
      seed: nextSeed,
      options: {
        playerTeam: [...playerTeam],
        enemyTeam: step.team,
        enemyTrainerName: step.trainerName,
        enemyTrainerTitle: step.trainerTitle,
        arenaTheme: challenge.specialtyType,
      },
    });
  };

  const handleStartBattle = () => {
    launchBattleForStep(currentChallenge, currentStep);
  };

  const advanceToNextStep = (keepOpenInBattle: boolean) => {
    const hasMoreInChallenge = stepIdx + 1 < currentChallenge.battles.length;
    if (hasMoreInChallenge) {
      const nextStepIdx = stepIdx + 1;
      const nextStep = currentChallenge.battles[nextStepIdx];
      setStepIdx(nextStepIdx);
      setLastWon(false);
      if (keepOpenInBattle && nextStep) {
        launchBattleForStep(currentChallenge, nextStep);
      } else {
        setActiveBattle(null);
      }
      return;
    }

    // Reto completado -> pasar al siguiente reto secuencial
    setActiveBattle(null);
    setStepIdx(0);
    setLastWon(false);
    setChallengeIdx((prev) => (prev + 1 < challenges.length ? prev + 1 : 0));
  };

  const handleBattleComplete = (outcome: BattleOutcome) => {
    setLastWon(outcome.winner === 'player');
  };

  const handleCloseArena = () => {
    if (lastWon) {
      advanceToNextStep(false);
    } else {
      setActiveBattle(null);
    }
  };

  const hasMoreInChallenge = stepIdx + 1 < currentChallenge.battles.length;

  return (
    <section className="space-y-4">
      <div className="hgss-window space-y-2.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BattleSwordsIcon size={20} />
            <div>
              <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
                Próximo Reto · Liga de Kanto
              </h2>
              <p className="text-[11px] text-slate-400">
                Reto {challengeIdx + 1}/{challenges.length} · Combates automáticos a Nv. 50
              </p>
            </div>
          </div>
          <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            Tu Equipo: {playerTeam.length}/6
          </span>
        </div>

        {playerTeam.length === 0 ? (
          <div className="rounded-lg border border-amber-400/40 bg-amber-950/30 p-3 text-xs text-amber-100">
            <p className="font-bold">Tu Equipo de Combate está vacío.</p>
            <p className="mt-0.5 text-amber-200/85">
              Añade entre 1 y 6 Pokémon en la pestaña Equipo para poder combatir.
            </p>
            <button
              type="button"
              onClick={onGoToTeam}
              className="hgss-btn hgss-btn-safari mt-2.5 min-h-10 px-3 text-xs font-black uppercase"
            >
              Ir a Equipo →
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {playerTeam.map((mon) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;
              return (
                <div
                  key={mon.uid}
                  className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/75 px-1.5 py-0.5 text-[11px]"
                >
                  <PokemonSprite slug={sp.slug} name={sp.name} isShiny={mon.isShiny} size={24} />
                  <span className="font-bold text-slate-200">{sp.name}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tarjeta única del reto actual (solo los N combates seguidos de este reto) */}
      <div className="hgss-plate space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 pb-2.5">
          <div>
            <div className="flex items-center gap-1.5">
              {currentChallenge.specialtyType !== 'Variado' && (
                <TypeIcon type={currentChallenge.specialtyType} size={16} />
              )}
              <h3 className="text-sm font-extrabold text-white">{currentChallenge.title}</h3>
            </div>
            <p className="text-xs text-slate-400">{currentChallenge.subtitle}</p>
          </div>
          {currentChallenge.battles.length > 1 && (
            <span className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-200">
              Combate {stepIdx + 1}/{currentChallenge.battles.length}
            </span>
          )}
        </div>

        <div className="space-y-2">
          {currentChallenge.battles.map((step, idx) => {
            const isCurrent = idx === stepIdx;
            const isCompleted = idx < stepIdx;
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
                <div className="flex items-center justify-between gap-2">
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
                          Líder
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{step.trainerTitle}</p>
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

                {/* Equipo visible de este combate */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {step.team.map((spec, sIdx) => {
                    const sp = getSpeciesById(spec.speciesId);
                    if (!sp) return null;
                    return (
                      <div
                        key={`${step.id}-${sIdx}-${spec.speciesId}`}
                        className="flex items-center gap-1 rounded border border-slate-700/70 bg-slate-950/75 px-1.5 py-0.5 text-[10px]"
                      >
                        <PokemonSprite slug={sp.slug} name={sp.name} isShiny={false} size={24} />
                        <span className="font-semibold text-slate-200">{sp.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={playerTeam.length === 0}
          onClick={handleStartBattle}
          className="hgss-btn hgss-btn-safari min-h-12 w-full px-4 text-xs font-black tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45"
        >
          Combatir contra {currentStep.trainerName} (Nv. 50)
        </button>
      </div>

      {/* Arena 2D a pantalla completa */}
      {activeBattle && (
        <BattleArenaScene
          key={activeBattle.id}
          battleOptions={activeBattle.options}
          seed={activeBattle.seed}
          isPracticeMode
          onComplete={handleBattleComplete}
          onContinueNext={
            hasMoreInChallenge
              ? () => advanceToNextStep(true)
              : () => advanceToNextStep(false)
          }
          continueLabel={hasMoreInChallenge ? 'Siguiente combate →' : 'Completar reto →'}
          onRematch={() => launchBattleForStep(currentChallenge, currentStep)}
          onClose={handleCloseArena}
        />
      )}
    </section>
  );
}
