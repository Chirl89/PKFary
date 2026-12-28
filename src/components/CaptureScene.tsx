import { useEffect, useState } from 'react';
import { getExpeditionZoneById } from '../data/expeditions';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById, getSpeciesGroupId } from '../data/speciesCatalog';
import {
  calculateCaptureChance,
  calculateFleeChance,
  getCompatibleHabitatIds,
  getPokemonGroupId,
  getStarterExpeditionPasses,
  POKEBALL_SPECS,
  type EncounterRarity,
  type ExpeditionSession,
  type PokeballId,
  type SafariAction,
  type StartExpeditionOptions,
} from '../engine';
import type { SaveState } from '../types';
import { formatMoney } from '../utils/formatters';
import { getSafariBallSpriteUrl } from '../utils/sprites';
import { BattlePokemonSprite } from './BattlePokemonSprite';
import {
  BaitIcon,
  CompassMapIcon,
  MudIcon,
  RunBootIcon,
  SparkleIcon,
  TicketIcon,
} from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

interface CaptureSceneProps {
  state: SaveState;
  session: ExpeditionSession;
  onAction: (action: SafariAction, ballId?: PokeballId) => boolean | void;
  onNextEncounter: () => void;
  onRepeatZone?: (options: StartExpeditionOptions) => void;
  onExit: () => void;
}

type BallAnimPhase = 'throw' | 'absorb' | 'bounce' | 'shake' | 'click' | 'breakout';

interface BallAnimState {
  encounterUid: string;
  phase: BallAnimPhase;
  shakeIndex: number;
  shakesTotal: number;
  outcome: 'caught' | 'escaped' | 'fled';
}

interface ItemAnimState {
  encounterUid: string;
  kind: 'bait' | 'mud';
  seq: number;
}

const RARITY_LABELS: Readonly<
  Record<EncounterRarity, { label: string; className: string }>
> = {
  common: {
    label: 'Común',
    className: 'bg-slate-800/90 text-slate-300 border-slate-600/80',
  },
  uncommon: {
    label: 'Poco común',
    className: 'bg-sky-900/70 text-sky-200 border-sky-500/50',
  },
  rare: {
    label: 'Raro',
    className: 'bg-violet-900/70 text-violet-200 border-violet-500/50',
  },
  special: {
    label: 'Especial',
    className: 'bg-amber-900/70 text-amber-200 border-amber-400/60',
  },
};

function MiniPokeballIcon({
  topColor,
  active,
  label,
}: {
  topColor: string;
  active: boolean;
  label: string;
}) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      aria-label={label}
      className={active ? 'opacity-100' : 'opacity-25 grayscale'}
    >
      <path
        d="M2 10 A8 8 0 0 1 18 10 Z"
        fill={topColor}
        stroke="#0f172a"
        strokeWidth="1.6"
      />
      <path
        d="M2 10 A8 8 0 0 0 18 10 Z"
        fill="#f1f5f9"
        stroke="#0f172a"
        strokeWidth="1.6"
      />
      <line x1="2" y1="10" x2="18" y2="10" stroke="#0f172a" strokeWidth="1.8" />
      <circle cx="10" cy="10" r="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />
    </svg>
  );
}

/** Safari Ball pixel-art abierta en 2 mitades (tapa camuflaje girada + interior luminoso + base blanca) */
function OpenSafariBall({ mode }: { mode: 'absorb' | 'breakout' }) {
  return (
    <svg
      width="52"
      height="52"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className="pixel-sprite overflow-visible drop-shadow-[0_3px_2px_rgba(0,0,0,0.8)]"
      aria-hidden="true"
    >
      {/* Núcleo de energía rojo/blanco saliendo del interior abierto */}
      <rect x="6" y="8" width="12" height="7" fill="#ff5a5f" />
      <rect x="7" y="9" width="10" height="5" fill="#ffd6d6" />
      <rect x="9" y="10" width="6" height="3" fill="#ffffff" />

      {/* Mitad inferior blanca (fija) */}
      <rect x="5" y="13" width="14" height="5" fill="#12161c" />
      <rect x="6" y="17" width="12" height="2" fill="#12161c" />
      <rect x="8" y="19" width="8" height="1" fill="#12161c" />
      <rect x="6" y="14" width="12" height="3" fill="#f1f5f9" />
      <rect x="7" y="17" width="10" height="1" fill="#cbd5e1" />
      <rect x="8" y="18" width="8" height="1" fill="#94a3b8" />
      {/* Botón inferior */}
      <rect x="10" y="12" width="4" height="3" fill="#12161c" />
      <rect x="11" y="13" width="2" height="1" fill="#ffffff" />

      {/* Mitad superior camuflaje Safari (se abre con bisagra hacia atrás) */}
      <g
        className={
          mode === 'absorb' ? 'hgss-ball-open-top' : 'hgss-ball-open-breakout-top'
        }
      >
        <rect x="8" y="4" width="8" height="1" fill="#12161c" />
        <rect x="6" y="5" width="12" height="2" fill="#12161c" />
        <rect x="5" y="7" width="14" height="6" fill="#12161c" />
        {/* Camuflaje verde/arena Safari */}
        <rect x="8" y="5" width="8" height="2" fill="#5da649" />
        <rect x="6" y="7" width="12" height="4" fill="#4f9440" />
        <rect x="7" y="6" width="3" height="3" fill="#c7b76b" />
        <rect x="13" y="7" width="4" height="3" fill="#b3a154" />
        <rect x="10" y="9" width="3" height="2" fill="#32692b" />
        {/* Borde interior oscuro */}
        <rect x="6" y="11" width="12" height="1" fill="#1e293b" />
      </g>
    </svg>
  );
}

export function CaptureScene({
  state,
  session,
  onAction,
  onNextEncounter,
  onRepeatZone,
  onExit,
}: CaptureSceneProps) {
  const zone = getExpeditionZoneById(session.zoneId);
  const encounter = session.currentEncounter;
  const species = encounter ? getSpeciesById(encounter.speciesId) : undefined;
  const effectiveBallId: PokeballId = 'safari_ball';
  const effectiveBallSpec = POKEBALL_SPECS[effectiveBallId];
  const effectiveBallStock = session.ballsRemaining;

  const currentEncounterIndex =
    session.totalEncounters - session.encountersRemaining;

  const isAlreadyDiscovered = species
    ? state.discoveredSpeciesIds.includes(species.id)
    : false;

  const encounterGroupId = species ? getSpeciesGroupId(species.id) : null;
  const ownedFamilyPokemon =
    species && encounterGroupId !== null
      ? state.pokemon.filter((mon) => getPokemonGroupId(mon) === encounterGroupId)
      : [];
  const hasOwnedMale = ownedFamilyPokemon.some((mon) => mon.gender === 'M');
  const hasOwnedFemale = ownedFamilyPokemon.some((mon) => mon.gender === 'F');
  const hasCompletePair = hasOwnedMale && hasOwnedFemale;
  const wildCompletesPair = Boolean(
    species?.hasGender &&
      encounter &&
      ((encounter.gender === 'M' && !hasOwnedMale && hasOwnedFemale) ||
        (encounter.gender === 'F' && !hasOwnedFemale && hasOwnedMale)),
  );

  const compatibleUnlockedHabitat = species
    ? getCompatibleHabitatIds(species).find((hId) => state.habitats[hId]?.unlocked)
    : undefined;

  const catchPct = encounter
    ? Math.round(calculateCaptureChance(encounter, effectiveBallId) * 100)
    : 0;
  const fleePct = encounter
    ? Math.round(calculateFleeChance(encounter, effectiveBallId) * 100)
    : 0;

  const accentColor = zone?.accentColor ?? '#3ba363';
  const rarityInfo = encounter ? RARITY_LABELS[encounter.rarity] : null;
  const safariBallUrl = getSafariBallSpriteUrl();

  const [ballAnim, setBallAnim] = useState<BallAnimState | null>(null);
  const [pendingThrow, setPendingThrow] = useState<{
    encounterUid: string;
    prevTurns: number;
  } | null>(null);
  const [itemAnim, setItemAnim] = useState<ItemAnimState | null>(null);

  const activeBallAnim =
    ballAnim && encounter && ballAnim.encounterUid === encounter.uid
      ? ballAnim
      : null;

  const activeItemAnim =
    itemAnim && encounter && itemAnim.encounterUid === encounter.uid
      ? itemAnim
      : null;

  // Inicia la secuencia de Safari Ball en cuanto el motor resuelve el turno
  useEffect(() => {
    if (!pendingThrow || !encounter) return;
    if (
      encounter.uid !== pendingThrow.encounterUid ||
      encounter.turns <= pendingThrow.prevTurns
    ) {
      return;
    }

    const outcome: BallAnimState['outcome'] =
      encounter.status === 'caught'
        ? 'caught'
        : encounter.status === 'fled'
          ? 'fled'
          : 'escaped';

    const shakesTotal =
      outcome === 'caught' ? 3 : 1 + (encounter.turns % 2);

    const timer = window.setTimeout(() => {
      setPendingThrow(null);
      setBallAnim({
        encounterUid: encounter.uid,
        phase: 'throw',
        shakeIndex: 1,
        shakesTotal,
        outcome,
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [pendingThrow, encounter]);

  // Máquina de estados paso a paso estilo HeartGold: arco -> absorción -> 3 botes -> 1..3 sacudidas -> clic/ruptura
  useEffect(() => {
    if (!activeBallAnim) return;

    const { phase, shakeIndex, shakesTotal, outcome, encounterUid } = activeBallAnim;
    let delayMs = 460;
    let nextState: BallAnimState | null = null;

    if (phase === 'throw') {
      delayMs = 460;
      nextState = { ...activeBallAnim, phase: 'absorb' };
    } else if (phase === 'absorb') {
      delayMs = 480;
      nextState = { ...activeBallAnim, phase: 'bounce' };
    } else if (phase === 'bounce') {
      delayMs = 520;
      nextState = { ...activeBallAnim, phase: 'shake', shakeIndex: 1 };
    } else if (phase === 'shake') {
      delayMs = 720;
      if (shakeIndex < shakesTotal) {
        nextState = { ...activeBallAnim, phase: 'shake', shakeIndex: shakeIndex + 1 };
      } else {
        nextState = {
          ...activeBallAnim,
          phase: outcome === 'caught' ? 'click' : 'breakout',
        };
      }
    } else if (phase === 'click') {
      delayMs = 640;
      nextState = null;
    } else if (phase === 'breakout') {
      delayMs = 420;
      nextState = null;
    }

    const timer = window.setTimeout(() => {
      setBallAnim((prev) =>
        prev && prev.encounterUid === encounterUid ? nextState : null,
      );
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [activeBallAnim]);

  // Temporizador breve para la animación de Cebo / Lodo
  useEffect(() => {
    if (!activeItemAnim) return;
    const timer = window.setTimeout(() => {
      setItemAnim((prev) => (prev && prev.seq === activeItemAnim.seq ? null : prev));
    }, 460);
    return () => window.clearTimeout(timer);
  }, [activeItemAnim]);

  const isAnimatingBall = activeBallAnim !== null || pendingThrow !== null;
  const isBusyAnimating = isAnimatingBall || activeItemAnim !== null;

  const handleThrowBall = () => {
    if (!encounter || isBusyAnimating || effectiveBallStock <= 0) return;
    setPendingThrow({
      encounterUid: encounter.uid,
      prevTurns: encounter.turns,
    });
    const ok = onAction('throw_ball', effectiveBallId);
    if (ok === false) {
      setPendingThrow(null);
    }
  };

  const handleThrowItem = (kind: 'bait' | 'mud') => {
    if (!encounter || isBusyAnimating) return;
    setItemAnim({
      encounterUid: encounter.uid,
      kind,
      seq: Date.now(),
    });
    onAction(kind === 'bait' ? 'throw_bait' : 'throw_mud');
  };

  const skipBallAnimation = () => {
    if (!isAnimatingBall) return;
    setPendingThrow(null);
    setBallAnim(null);
  };

  const effectiveVisualStatus = isAnimatingBall ? 'active' : encounter?.status;

  const narrativeMessage = (() => {
    if (!encounter) return '';
    if (!isAnimatingBall) return encounter.lastMessage;
    const phase = activeBallAnim?.phase ?? 'throw';
    if (phase === 'throw' || phase === 'absorb' || phase === 'bounce') {
      return `¡Lanzaste una ${effectiveBallSpec.name.toUpperCase()}!`;
    }
    if (phase === 'shake') {
      const idx = activeBallAnim?.shakeIndex ?? 1;
      if (idx === 1) return '1...';
      if (idx === 2) return '1... 2...';
      return '1... 2... 3...';
    }
    if (phase === 'click') {
      return `¡Clic! ¡${species?.name ?? 'El Pokémon'} fue atrapado!`;
    }
    return `¡Oh, no! ¡${species?.name ?? 'El Pokémon'} se ha liberado!`;
  })();

  const displayedBalls = Math.min(session.ballsRemaining, 10);

  return (
    <section className="space-y-3">
      {/* Franja superior compacta de la expedición */}
      <div className="hgss-plate flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded border-2 border-[#12161c] bg-slate-900/90"
            style={{ boxShadow: `inset 0 0 0 2px ${accentColor}55` }}
            aria-hidden="true"
          >
            <CompassMapIcon size={18} />
          </span>
          <div>
            <h2 className="hgss-pixel-shadow text-sm font-black tracking-wide text-white">
              {zone?.name ?? 'Zona Safari'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-300">
              Encuentro {Math.min(currentEncounterIndex, session.totalEncounters)}/
              {session.totalEncounters} · Capturados: {session.caughtCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.legendaryRadarActive && (
            <span className="inline-flex items-center gap-1 rounded border border-fuchsia-400/50 bg-fuchsia-950/70 px-2 py-1 text-[11px] font-bold text-fuchsia-200">
              <SparkleIcon size={12} /> Radar
            </span>
          )}
          {session.mateSearchBoost && (() => {
            const targetSp = getSpeciesById(
              session.mateSearchBoost.groupSpeciesId ??
                session.mateSearchBoost.targetSpeciesIds[0],
            );
            const gSymbol = session.mateSearchBoost.targetGender === 'M' ? '♂' : '♀';
            return (
              <span className="rounded border border-pink-400/50 bg-pink-950/70 px-2 py-1 text-[11px] font-bold text-pink-200">
                Cebo: {targetSp?.name ?? 'Pareja'} {gSymbol}
              </span>
            );
          })()}

          <div className="hgss-hud-strip inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black text-emerald-300">
            <img
              src={safariBallUrl}
              alt=""
              width={16}
              height={16}
              className="pixel-sprite h-4 w-4"
            />
            <span>
              {session.ballsRemaining}/{session.totalBalls}
            </span>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="hgss-btn hgss-btn-steel min-h-10 px-3 text-xs font-bold"
          >
            {session.finished ? 'Volver al mapa' : 'Abandonar'}
          </button>
        </div>
      </div>

      {/* Consola doble pantalla estilo Nintendo DS HeartGold Safari */}
      {encounter && species ? (
        <div className="overflow-hidden rounded border-2 border-[#12161c] bg-[#141920] shadow-[0_4px_0_rgba(10,12,16,0.75)]">
          {/* === PANTALLA SUPERIOR: ARENA DE COMBATE SAFARI HGSS === */}
          <div
            onClick={isAnimatingBall ? skipBallAnimation : undefined}
            role={isAnimatingBall ? 'button' : undefined}
            tabIndex={isAnimatingBall ? 0 : undefined}
            onKeyDown={
              isAnimatingBall
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      skipBallAnimation();
                    }
                  }
                : undefined
            }
            title={isAnimatingBall ? 'Toca para saltar animación' : undefined}
            className={`relative min-h-[272px] overflow-hidden border-b-[3px] border-[#12161c] select-none sm:min-h-[296px] ${
              isAnimatingBall ? 'cursor-pointer' : ''
            }`}
            style={{
              background: `linear-gradient(180deg, #1a2433 0%, #243447 44%, color-mix(in srgb, ${accentColor} 28%, #1e2d24) 44.5%, color-mix(in srgb, ${accentColor} 18%, #18231c) 100%)`,
            }}
          >
            {/* Horizonte pixel-art estilo ruta HGSS */}
            <div
              className="pointer-events-none absolute inset-x-0 top-[42%] h-3 opacity-80"
              style={{
                background: `repeating-linear-gradient(90deg, color-mix(in srgb, ${accentColor} 38%, #18261e) 0px, color-mix(in srgb, ${accentColor} 38%, #18261e) 12px, color-mix(in srgb, ${accentColor} 22%, #121c16) 12px, color-mix(in srgb, ${accentColor} 22%, #121c16) 24px)`,
              }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 top-[44.5%] h-[2px] bg-[#12161c]/80"
              aria-hidden="true"
            />

            {/* Placa de estado del Pokémon salvaje (arriba-izquierda estilo HGSS) */}
            <div className="relative z-20 p-3 sm:max-w-[58%] sm:p-4">
              <div className="hgss-battle-plate px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isAlreadyDiscovered && (
                      <MiniPokeballIcon
                        topColor="#ef4444"
                        active
                        label="Capturado en SafariDex"
                      />
                    )}
                    <span className="hgss-pixel-shadow text-sm font-black tracking-wide text-white uppercase sm:text-base">
                      {species.name}
                    </span>
                    {encounter.gender && (
                      <span
                        className={`text-sm font-black ${
                          encounter.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                        }`}
                      >
                        {encounter.gender === 'M' ? '♂' : '♀'}
                      </span>
                    )}
                  </div>

                  <span className="hgss-pixel-shadow rounded border border-[#12161c] bg-[#141920] px-1.5 py-0.5 text-xs font-black text-amber-300">
                    Nv.{encounter.level}
                  </span>
                </div>

                {/* Badges secundarios compactos */}
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {species.types.map((type) => (
                    <TypeBadge key={type} type={type} />
                  ))}
                  {rarityInfo && (
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${rarityInfo.className}`}
                    >
                      {rarityInfo.label}
                    </span>
                  )}
                  {!isAlreadyDiscovered && (
                    <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                      <SparkleIcon size={10} /> Nuevo
                    </span>
                  )}
                  {encounter.isShiny && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                      <SparkleIcon size={10} /> SHINY
                    </span>
                  )}
                  {species.isLegendary && (
                    <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                      LEGENDARIO
                    </span>
                  )}
                  {species.isRegionalForm && (
                    <span className="rounded border border-cyan-400/40 bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                      Regional
                    </span>
                  )}
                  {encounter.fleeStage < 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200"
                      title="Ha comido cebo: menor probabilidad de huida y captura algo más difícil"
                    >
                      <BaitIcon size={11} />
                      Comiendo
                    </span>
                  )}
                  {encounter.catchStage > 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded border border-orange-400/55 bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-200"
                      title="Está enfadado por el lodo: más fácil de capturar pero mayor riesgo de huida"
                    >
                      <MudIcon size={11} />
                      Enfadado
                    </span>
                  )}
                </div>

                {/* Barras compactas estilo indicador HGSS (Captura y Huida) */}
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-700/70 pt-1.5">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-400">CAPTURA</span>
                      <span
                        className={
                          encounter.catchStage > 0
                            ? 'text-emerald-300'
                            : encounter.catchStage < 0
                              ? 'text-amber-300'
                              : 'text-slate-100'
                        }
                      >
                        {catchPct}%
                        {encounter.catchStage !== 0 &&
                          ` (${encounter.catchStage > 0 ? '+' : ''}${encounter.catchStage})`}
                      </span>
                    </div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-xs border border-[#12161c] bg-[#12161c]">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{ width: `${catchPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-400">HUIDA</span>
                      <span
                        className={
                          encounter.fleeStage > 0
                            ? 'text-rose-300'
                            : encounter.fleeStage < 0
                              ? 'text-sky-300'
                              : 'text-slate-100'
                        }
                      >
                        {fleePct}%
                        {encounter.fleeStage !== 0 &&
                          ` (${encounter.fleeStage > 0 ? '+' : ''}${encounter.fleeStage})`}
                      </span>
                    </div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-xs border border-[#12161c] bg-[#12161c]">
                      <div
                        className="h-full bg-rose-400 transition-all"
                        style={{ width: `${fleePct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Fila inferior: estado de pareja y hábitat compatible */}
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-semibold">
                  {species.hasGender ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-200">
                      <span className="inline-flex items-center gap-0.5">
                        <MiniPokeballIcon
                          topColor="#38bdf8"
                          active={hasOwnedMale}
                          label={hasOwnedMale ? 'Tienes macho' : 'Sin macho'}
                        />
                        <span className={hasOwnedMale ? 'text-sky-300' : 'text-slate-500'}>
                          ♂
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <MiniPokeballIcon
                          topColor="#f472b6"
                          active={hasOwnedFemale}
                          label={hasOwnedFemale ? 'Tienes hembra' : 'Sin hembra'}
                        />
                        <span className={hasOwnedFemale ? 'text-pink-300' : 'text-slate-500'}>
                          ♀
                        </span>
                      </span>
                      {hasCompletePair ? (
                        <span className="text-emerald-300">Pareja ✓</span>
                      ) : wildCompletesPair ? (
                        <span className="text-amber-300">¡Completa pareja!</span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <MiniPokeballIcon
                        topColor="#eab308"
                        active={ownedFamilyPokemon.length > 0}
                        label={
                          ownedFamilyPokemon.length > 0
                            ? `En posesión (${ownedFamilyPokemon.length})`
                            : 'Sin ejemplares'
                        }
                      />
                      {ownedFamilyPokemon.length > 0
                        ? `En posesión (×${ownedFamilyPokemon.length})`
                        : 'Sin ejemplares'}
                    </span>
                  )}

                  {compatibleUnlockedHabitat ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <TypeIcon
                        type={HABITAT_MAP[compatibleUnlockedHabitat].type}
                        size={13}
                      />
                      {getHabitatDisplayName(
                        compatibleUnlockedHabitat,
                        state.habitats[compatibleUnlockedHabitat].level,
                      )}
                    </span>
                  ) : (
                    <span className="text-amber-300">Sin hábitat (irá a PC)</span>
                  )}
                </div>
              </div>
            </div>

            {/* Escenario inferior: Plataforma jugador (izq.) + Plataforma Pokémon salvaje (der.) */}
            <div className="relative z-10 flex min-h-[178px] items-end justify-between px-4 pb-5 sm:min-h-[192px] sm:px-8">
              {/* Plataforma del jugador (abajo-izquierda: origen visual del lanzamiento) */}
              <div className="relative hidden flex-col items-start sm:flex">
                <div
                  className="relative flex h-12 w-44 items-center justify-center rounded-[50%] border-2 border-[#12161c]/80"
                  style={{
                    background: `radial-gradient(ellipse at center, color-mix(in srgb, ${accentColor} 42%, #3a523c) 0%, color-mix(in srgb, ${accentColor} 24%, #223225) 75%)`,
                    boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.16), 0 4px 0 rgba(10,12,16,0.45)',
                  }}
                >
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: displayedBalls }).map((_, i) => (
                      <img
                        key={i}
                        src={safariBallUrl}
                        alt=""
                        width={14}
                        height={14}
                        className="pixel-sprite h-3.5 w-3.5 drop-shadow-[0_1px_0_rgba(0,0,0,0.75)]"
                      />
                    ))}
                  </div>
                </div>
                <span className="mt-1 pl-2 text-[10px] font-bold tracking-wide text-slate-300/80 uppercase">
                  Safari Balls: {session.ballsRemaining}
                </span>
              </div>

              {/* Zona del Pokémon salvaje (arriba-derecha en escritorio, centrado en móvil) */}
              <div className="relative mx-auto flex flex-col items-center justify-end sm:mx-0 sm:mr-6">
                {/* Base ovalada de combate HGSS */}
                <div
                  className="pointer-events-none absolute -bottom-1 h-12 w-48 rounded-[50%] border-2 border-[#12161c]/85"
                  style={{
                    background: `radial-gradient(ellipse at center, color-mix(in srgb, ${accentColor} 50%, #4b684c) 0%, color-mix(in srgb, ${accentColor} 28%, #263829) 75%)`,
                    boxShadow:
                      'inset 0 3px 0 rgba(255,255,255,0.2), 0 4px 0 rgba(10,12,16,0.5)',
                  }}
                  aria-hidden="true"
                />

                {/* Contenedor 160×160 del Pokémon + Ball + Destellos */}
                <div className="relative flex h-[160px] w-[160px] items-center justify-center">
                  {/* Sprite de combate frontal 2× (160×160) de ChirlGold */}
                  {(() => {
                    const phase = activeBallAnim?.phase;
                    const hidePokemon =
                      phase === 'bounce' ||
                      phase === 'shake' ||
                      phase === 'click' ||
                      (!isAnimatingBall && encounter.status === 'caught');

                    if (hidePokemon) return null;

                    const monAnimClass =
                      phase === 'absorb'
                        ? 'hgss-mon-absorb'
                        : phase === 'breakout'
                          ? 'hgss-mon-breakout'
                          : activeItemAnim?.kind === 'bait'
                            ? 'hgss-mon-happy'
                            : activeItemAnim?.kind === 'mud'
                              ? 'hgss-mon-angry'
                              : !isAnimatingBall &&
                                  (encounter.status === 'fled' ||
                                    encounter.status === 'escaped')
                                ? 'hgss-mon-flee'
                                : 'hgss-wild-enter';

                    return (
                      <div
                        key={`${encounter.uid}-${activeItemAnim?.seq ?? 'idle'}-${phase ?? 'rest'}`}
                        className={`relative z-10 ${monAnimClass}`}
                      >
                        <BattlePokemonSprite
                          speciesId={species.id}
                          slug={species.slug}
                          name={species.name}
                          isShiny={encounter.isShiny}
                          scale={2}
                          animate={
                            effectiveVisualStatus === 'active' && phase !== 'absorb'
                          }
                        />
                      </div>
                    );
                  })()}

                  {/* Proyectil de Cebo o Lodo */}
                  {activeItemAnim && (
                    <div
                      key={activeItemAnim.seq}
                      className="hgss-item-arc pointer-events-none absolute z-30"
                      aria-hidden="true"
                    >
                      {activeItemAnim.kind === 'bait' ? (
                        <BaitIcon size={28} />
                      ) : (
                        <MudIcon size={28} />
                      )}
                    </div>
                  )}

                  {/* Haz de energía rojo-blanco conectando la Safari Ball abierta con el Pokémon */}
                  {activeBallAnim?.phase === 'absorb' && (
                    <div
                      className="hgss-capture-beam pointer-events-none absolute top-[26px] z-20 h-[108px] w-[86px]"
                      style={{
                        clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,105,105,0.75) 55%, rgba(255,75,75,0.12) 100%)',
                      }}
                      aria-hidden="true"
                    />
                  )}

                  {/* Destello brillante al absorber o romper la Ball */}
                  {(activeBallAnim?.phase === 'absorb' ||
                    activeBallAnim?.phase === 'breakout') && (
                    <div
                      className={`hgss-flash-burst pointer-events-none absolute z-20 h-24 w-24 rounded-full blur-xs ${
                        activeBallAnim.phase === 'absorb'
                          ? '-translate-y-10 bg-rose-200/85'
                          : 'translate-y-7 bg-white/95'
                      }`}
                      aria-hidden="true"
                    />
                  )}

                  {/* Safari Ball animada (arco -> abierta arriba absorbiendo -> 3 botes -> 1..3 sacudidas -> abierta rompiéndose / reposo) */}
                  {(() => {
                    const phase = activeBallAnim?.phase;
                    const showBall =
                      phase === 'throw' ||
                      phase === 'absorb' ||
                      phase === 'bounce' ||
                      phase === 'shake' ||
                      phase === 'click' ||
                      phase === 'breakout' ||
                      (!isAnimatingBall && encounter.status === 'caught');

                    if (!showBall) return null;

                    if (phase === 'absorb') {
                      return (
                        <div
                          key="open-absorb"
                          className="pointer-events-none absolute z-30 flex -translate-y-[52px] items-center justify-center"
                          aria-hidden="true"
                        >
                          <OpenSafariBall mode="absorb" />
                        </div>
                      );
                    }

                    if (phase === 'breakout') {
                      return (
                        <div
                          key="open-breakout"
                          className="hgss-ball-breakout-fade pointer-events-none absolute z-30 flex items-center justify-center"
                          aria-hidden="true"
                        >
                          <OpenSafariBall mode="breakout" />
                        </div>
                      );
                    }

                    const ballClass =
                      phase === 'throw'
                        ? 'hgss-ball-arc'
                        : phase === 'bounce'
                          ? 'hgss-ball-bounce'
                          : phase === 'shake'
                            ? 'hgss-ball-wobble'
                            : 'translate-y-[38px]';

                    const isCapturedRest =
                      phase === 'click' ||
                      (!isAnimatingBall && encounter.status === 'caught');

                    return (
                      <div
                        key={
                          phase === 'shake' && activeBallAnim
                            ? `shake-${activeBallAnim.shakeIndex}`
                            : phase ?? 'caught-rest'
                        }
                        className={`pointer-events-none absolute z-30 flex items-center justify-center ${ballClass}`}
                        aria-hidden="true"
                      >
                        <img
                          src={safariBallUrl}
                          alt=""
                          width={48}
                          height={48}
                          className={`pixel-sprite h-12 w-12 drop-shadow-[0_3px_2px_rgba(0,0,0,0.8)] ${
                            isCapturedRest ? 'brightness-85 contrast-115' : ''
                          }`}
                        />
                      </div>
                    );
                  })()}

                  {/* 3 estrellitas doradas pixel-art al completar la captura */}
                  {activeBallAnim?.phase === 'click' && (
                    <div
                      className="pointer-events-none absolute z-40 flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <SparkleIcon size={20} className="hgss-star-1 absolute text-amber-300" />
                      <SparkleIcon size={22} className="hgss-star-2 absolute text-amber-200" />
                      <SparkleIcon size={20} className="hgss-star-3 absolute text-amber-300" />
                    </div>
                  )}
                </div>

                {/* Sello de desenlace bajo la plataforma */}
                {!isAnimatingBall && encounter.status === 'caught' && (
                  <span className="hgss-pixel-shadow relative z-20 mt-1 rounded border-2 border-[#12161c] bg-emerald-500 px-3 py-0.5 text-xs font-black tracking-wide text-slate-950 uppercase">
                    ¡ATRAPADO!
                  </span>
                )}
                {!isAnimatingBall && encounter.status === 'fled' && (
                  <span className="relative z-20 mt-1 rounded border border-rose-400/50 bg-rose-950/90 px-3 py-0.5 text-xs font-bold text-rose-200">
                    ¡Ha huido!
                  </span>
                )}
                {!isAnimatingBall && encounter.status === 'escaped' && (
                  <span className="relative z-20 mt-1 rounded border border-slate-600 bg-slate-900/90 px-3 py-0.5 text-xs font-bold text-slate-200">
                    Te has retirado
                  </span>
                )}
              </div>
            </div>

            {/* Aviso discreto para saltar animación */}
            {isAnimatingBall && (
              <span className="pointer-events-none absolute right-3 bottom-2 z-30 rounded border border-[#12161c] bg-[#141920]/85 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Toca para saltar
              </span>
            )}
          </div>

          {/* === CUADRO DE DIÁLOGO OFICIAL HEARTGOLD (.hgss-window) === */}
          <div className="bg-[#12161c] p-2">
            <div className="hgss-window min-h-[54px] px-4 py-2.5">
              <p className="hgss-pixel-shadow text-sm font-bold leading-snug text-slate-100">
                {narrativeMessage}
              </p>
            </div>
          </div>

          {/* === PANTALLA INFERIOR TÁCTIL: MENÚ SAFARI NINTENDO DS HGSS === */}
          <div className="hgss-touch-tray border-t-2 border-[#12161c] p-3">
            {effectiveVisualStatus === 'active' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={effectiveBallStock <= 0 || isBusyAnimating}
                  onClick={handleThrowBall}
                  className="hgss-touch-btn hgss-touch-safari flex min-h-16 flex-col items-center justify-center px-3 py-2 text-center"
                >
                  <span className="hgss-pixel-shadow inline-flex items-center gap-2 text-sm font-black tracking-wide uppercase">
                    <img
                      src={safariBallUrl}
                      alt=""
                      width={22}
                      height={22}
                      className="pixel-sprite h-[22px] w-[22px] drop-shadow-[0_1px_0_rgba(0,0,0,0.75)]"
                    />
                    {effectiveBallSpec.name}
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-emerald-100/95">
                    Captura {catchPct}% · {effectiveBallStock} rest.
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBusyAnimating}
                  onClick={() => handleThrowItem('bait')}
                  className="hgss-touch-btn hgss-touch-bait flex min-h-16 flex-col items-center justify-center px-3 py-2 text-center"
                >
                  <span className="hgss-pixel-shadow inline-flex items-center gap-2 text-sm font-black tracking-wide uppercase">
                    <BaitIcon size={20} />
                    Cebo
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-amber-100/95">
                    -Huida · -Captura
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBusyAnimating}
                  onClick={() => handleThrowItem('mud')}
                  className="hgss-touch-btn hgss-touch-mud flex min-h-16 flex-col items-center justify-center px-3 py-2 text-center"
                >
                  <span className="hgss-pixel-shadow inline-flex items-center gap-2 text-sm font-black tracking-wide uppercase">
                    <MudIcon size={20} />
                    Lodo
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-orange-100/95">
                    +Captura · +Huida
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBusyAnimating}
                  onClick={() => onAction('flee')}
                  className="hgss-touch-btn hgss-touch-flee flex min-h-16 flex-col items-center justify-center px-3 py-2 text-center"
                >
                  <span className="hgss-pixel-shadow inline-flex items-center gap-2 text-sm font-black tracking-wide uppercase">
                    <RunBootIcon size={20} />
                    Huir
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-sky-100/95">
                    Pasar al siguiente
                  </span>
                </button>
              </div>
            ) : !session.finished ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onNextEncounter}
                  className="hgss-touch-btn hgss-touch-safari min-h-14 flex-1 px-4 text-sm font-black tracking-wide uppercase"
                >
                  <span className="hgss-pixel-shadow">
                    Siguiente encuentro ({session.encountersRemaining} restantes) →
                  </span>
                </button>
              </div>
            ) : (
              (() => {
                const history = session.encounterHistory ?? [];
                const newDexCount = history.filter((item) => item.wasNewDex).length;
                const ballsUsed = Math.max(0, session.totalBalls - session.ballsRemaining);
                const starterPasses = getStarterExpeditionPasses(state);
                const canAffordMoney = Boolean(zone && state.money >= zone.entryCost);

                return (
                  <div className="space-y-3">
                    <div className="hgss-window p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="hgss-pixel-shadow text-xs font-black tracking-wide text-amber-300 uppercase">
                          Resumen de expedición · {zone?.name ?? session.zoneId}
                        </h3>
                        <span className="text-[11px] font-bold text-slate-300">
                          Safari Balls usadas: {ballsUsed}/{session.totalBalls}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5">
                          <div className="text-base font-black text-emerald-300">
                            {session.caughtCount}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-300">
                            Capturados
                          </div>
                        </div>
                        <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1.5">
                          <div className="text-base font-black text-amber-300">
                            {newDexCount}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-300">
                            Nuevos Dex
                          </div>
                        </div>
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5">
                          <div className="text-base font-black text-rose-300">
                            {session.fledCount}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-300">
                            Huidos
                          </div>
                        </div>
                      </div>

                      {history.length > 0 && (
                        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                          {history.map((entry, idx) => (
                            <div
                              key={`${entry.uid}-${idx}`}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-xs ${
                                entry.outcome === 'caught'
                                  ? 'border-emerald-500/35 bg-emerald-950/35'
                                  : 'border-slate-700/70 bg-slate-900/70'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {entry.slug && (
                                  <PokemonSprite
                                    slug={entry.slug}
                                    name={entry.speciesName}
                                    isShiny={entry.isShiny}
                                    size={32}
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 truncate font-bold text-white">
                                    <span className="truncate">{entry.speciesName}</span>
                                    {entry.gender === 'M' && (
                                      <span className="text-sky-400">♂</span>
                                    )}
                                    {entry.gender === 'F' && (
                                      <span className="text-pink-400">♀</span>
                                    )}
                                    <span className="text-[10px] font-semibold text-slate-400">
                                      Nv.{entry.level}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                                    {entry.isShiny && (
                                      <span className="rounded bg-amber-400 px-1 font-black text-slate-950">
                                        SHINY
                                      </span>
                                    )}
                                    {entry.wasNewDex && (
                                      <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1 font-bold text-amber-200">
                                        Nuevo
                                      </span>
                                    )}
                                    {entry.ballsThrown > 0 && (
                                      <span className="text-slate-400">
                                        {entry.ballsThrown} ball{entry.ballsThrown === 1 ? '' : 's'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  entry.outcome === 'caught'
                                    ? 'bg-emerald-500/25 text-emerald-200'
                                    : entry.outcome === 'fled'
                                      ? 'bg-rose-500/20 text-rose-200'
                                      : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {entry.outcome === 'caught'
                                  ? entry.caughtOutcome === 'habitat'
                                    ? 'Atrapado · Hábitat'
                                    : entry.caughtOutcome === 'released'
                                      ? 'Atrapado · Liberado'
                                      : 'Atrapado · PC'
                                  : entry.outcome === 'fled'
                                    ? 'Huyó'
                                    : 'Retirado'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      {onRepeatZone && zone && starterPasses > 0 && (
                        <button
                          type="button"
                          onClick={() => onRepeatZone({ useFreePass: true })}
                          className="hgss-touch-btn hgss-touch-bait flex min-h-12 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-black tracking-wide uppercase"
                        >
                          <TicketIcon size={16} />
                          <span className="hgss-pixel-shadow">
                            Repetir con pase ({starterPasses})
                          </span>
                        </button>
                      )}
                      {onRepeatZone && zone && (
                        <button
                          type="button"
                          disabled={!canAffordMoney}
                          onClick={() => onRepeatZone({ useFreePass: false })}
                          className="hgss-touch-btn hgss-touch-safari min-h-12 flex-1 px-3 text-xs font-black tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <span className="hgss-pixel-shadow">
                            Repetir zona ({formatMoney(zone.entryCost)})
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onExit}
                        className="hgss-btn hgss-btn-steel min-h-12 px-4 text-xs font-black tracking-wide uppercase"
                      >
                        Volver al mapa
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      ) : (
        <div className="hgss-window p-6 text-center">
          <h3 className="hgss-pixel-shadow text-base font-black text-white">
            Expedición completada
          </h3>
          <p className="mt-1 text-xs font-semibold text-slate-300">
            Capturados: {session.caughtCount} · Huidos: {session.fledCount}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="hgss-btn hgss-btn-safari mt-4 min-h-11 px-5 text-xs font-black uppercase"
          >
            Volver al mapa de expediciones
          </button>
        </div>
      )}

      {/* Bitácora reciente de la expedición */}
      {session.log.length > 0 && (
        <div className="hgss-plate p-3">
          <div className="text-[11px] font-black tracking-wide text-amber-300/90 uppercase">
            Registro de expedición
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
            {session.log.slice(0, 5).map((entry, idx) => (
              <li key={`${idx}-${entry}`} className="truncate">
                • {entry}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
