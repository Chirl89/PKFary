import { getExpeditionZoneById } from '../data/expeditions';
import { HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateCaptureChance,
  calculateFleeChance,
  getCompatibleHabitatIds,
  POKEBALL_SPECS,
  type EncounterRarity,
  type ExpeditionSession,
  type PokeballId,
  type SafariAction,
} from '../engine';
import type { SaveState } from '../types';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

interface CaptureSceneProps {
  state: SaveState;
  session: ExpeditionSession;
  onAction: (action: SafariAction, ballId?: PokeballId) => void;
  onNextEncounter: () => void;
  onExit: () => void;
}

const RARITY_LABELS: Readonly<
  Record<EncounterRarity, { label: string; className: string }>
> = {
  common: {
    label: 'Común',
    className: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  uncommon: {
    label: 'Poco común',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  rare: {
    label: 'Raro',
    className: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  special: {
    label: 'Especial',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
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
      width="16"
      height="16"
      viewBox="0 0 20 20"
      aria-label={label}
      className={active ? 'opacity-100' : 'opacity-25 grayscale'}
    >
      <path
        d="M2 10 A8 8 0 0 1 18 10 Z"
        fill={topColor}
        stroke="#0f172a"
        strokeWidth="1.4"
      />
      <path
        d="M2 10 A8 8 0 0 0 18 10 Z"
        fill="#f1f5f9"
        stroke="#0f172a"
        strokeWidth="1.4"
      />
      <line x1="2" y1="10" x2="18" y2="10" stroke="#0f172a" strokeWidth="1.8" />
      <circle cx="10" cy="10" r="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />
    </svg>
  );
}

export function CaptureScene({
  state,
  session,
  onAction,
  onNextEncounter,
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

  const ownedFamilyPokemon = species
    ? state.pokemon.filter((mon) => {
        const sp = getSpeciesById(mon.speciesId);
        return sp?.baseStageId === species.baseStageId;
      })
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

  const accentColor = zone?.accentColor ?? '#10b981';
  const rarityInfo = encounter ? RARITY_LABELS[encounter.rarity] : null;

  return (
    <section className="space-y-4">
      {/* Cabecera de expedición activa */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
            style={{ backgroundColor: `${accentColor}26` }}
            aria-hidden="true"
          >
            {zone?.icon ?? '🧭'}
          </span>
          <div>
            <h2 className="text-sm font-bold text-white">
              {zone?.name ?? 'Expedición Safari'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Encuentro {Math.min(currentEncounterIndex, session.totalEncounters)}/
              {session.totalEncounters} · Capturados: {session.caughtCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.legendaryRadarActive && (
            <span className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200">
              ✨ Radar Legendario
            </span>
          )}
          {session.mateSearchBoost && (() => {
            const targetSp = getSpeciesById(
              session.mateSearchBoost.groupSpeciesId ??
                session.mateSearchBoost.targetSpeciesIds[0],
            );
            const gSymbol = session.mateSearchBoost.targetGender === 'M' ? '♂' : '♀';
            return (
              <span className="rounded-xl border border-pink-500/40 bg-pink-500/15 px-2.5 py-1.5 text-[11px] font-bold text-pink-200">
                💞 Cebo: {targetSp?.name ?? 'Pareja'} {gSymbol}
              </span>
            );
          })()}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300">
            ⚾ {session.ballsRemaining}/{session.totalBalls}
          </div>
          <button
            type="button"
            onClick={onExit}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {session.finished ? 'Volver al mapa' : 'Abandonar'}
          </button>
        </div>
      </div>

      {/* Escenario clásico de captura */}
      {encounter && species ? (
        <div
          className="overflow-hidden rounded-2xl border border-slate-800"
          style={{
            background: `radial-gradient(circle at 50% 18%, ${accentColor}34, #0f172a 70%)`,
          }}
        >
          {/* Barra superior de estado del Pokémon salvaje */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 bg-slate-950/60 px-4 py-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-base font-bold text-white">
                  {species.name}
                </span>
                {encounter.gender && (
                  <span
                    className={`text-sm font-bold ${
                      encounter.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                    }`}
                  >
                    {encounter.gender === 'M' ? '♂' : '♀'}
                  </span>
                )}
                <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
                  Nv. {encounter.level}
                </span>
                {rarityInfo && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rarityInfo.className}`}
                  >
                    {rarityInfo.label}
                  </span>
                )}
                {encounter.isShiny && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                    ✨ SHINY
                  </span>
                )}
                {species.isLegendary && (
                  <span className="rounded-full bg-violet-500 px-2 py-0.5 text-[10px] font-black text-white">
                    ♛ LEGENDARIO
                  </span>
                )}
                {species.isRegionalForm && (
                  <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                    Regional
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {species.types.map((type) => (
                  <TypeBadge key={type} type={type} />
                ))}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    isAlreadyDiscovered
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {isAlreadyDiscovered ? '✓ Capturado en Dex' : '✨ Nuevo en Dex'}
                </span>

                {species.hasGender ? (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-slate-200"
                    title="Géneros de esta familia que ya posees en tu Safari"
                  >
                    <span className="inline-flex items-center gap-0.5">
                      <MiniPokeballIcon
                        topColor="#38bdf8"
                        active={hasOwnedMale}
                        label={hasOwnedMale ? 'Tienes macho' : 'Sin macho'}
                      />
                      <span className={hasOwnedMale ? 'text-sky-300' : 'text-slate-600'}>♂</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <MiniPokeballIcon
                        topColor="#f472b6"
                        active={hasOwnedFemale}
                        label={hasOwnedFemale ? 'Tienes hembra' : 'Sin hembra'}
                      />
                      <span className={hasOwnedFemale ? 'text-pink-300' : 'text-slate-600'}>♀</span>
                    </span>
                    {hasCompletePair ? (
                      <span className="text-emerald-300">Pareja ✓</span>
                    ) : wildCompletesPair ? (
                      <span className="text-amber-300">¡Completa pareja!</span>
                    ) : null}
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-slate-300"
                    title="Ejemplares de esta especie en tu Safari"
                  >
                    <MiniPokeballIcon
                      topColor="#eab308"
                      active={ownedFamilyPokemon.length > 0}
                      label={
                        ownedFamilyPokemon.length > 0
                          ? `En posesión (${ownedFamilyPokemon.length})`
                          : 'Sin ejemplares'
                      }
                    />
                    <span>
                      {ownedFamilyPokemon.length > 0
                        ? `En posesión (×${ownedFamilyPokemon.length})`
                        : 'Sin ejemplares'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="text-right text-[11px]">
              {compatibleUnlockedHabitat ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-200">
                  <TypeIcon type={HABITAT_MAP[compatibleUnlockedHabitat].type} size={15} />
                  Compatible: {HABITAT_MAP[compatibleUnlockedHabitat].name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-200">
                  🧬 Sin hábitat aún (irá a Zona de Cría)
                </span>
              )}
            </div>
          </div>

          {/* Zona central del sprite */}
          <div className="relative flex min-h-52 flex-col items-center justify-center px-4 py-6">
            <div
              className="pointer-events-none absolute bottom-5 h-8 w-44 rounded-full opacity-45 blur-md"
              style={{ backgroundColor: accentColor }}
            />
            <div
              className={`relative z-10 transition duration-300 ${
                encounter.status === 'active'
                  ? 'safari-bob'
                  : encounter.status === 'caught'
                    ? 'scale-90 opacity-60'
                    : 'translate-x-10 opacity-25'
              }`}
            >
              <PokemonSprite
                slug={species.slug}
                name={species.name}
                isShiny={encounter.isShiny}
                size={120}
              />
            </div>

            {encounter.status === 'caught' && (
              <span className="mt-2 rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950">
                ¡CAPTURADO!
              </span>
            )}
            {encounter.status === 'fled' && (
              <span className="mt-2 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300">
                Ha huido
              </span>
            )}
            {encounter.status === 'escaped' && (
              <span className="mt-2 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                Te has retirado
              </span>
            )}
          </div>

          {/* Indicadores de probabilidad y estado de ánimo */}
          <div className="grid grid-cols-2 gap-2 border-t border-slate-800/70 bg-slate-950/75 px-4 py-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Prob. Captura</span>
                <span
                  className={`font-bold ${
                    encounter.catchStage > 0
                      ? 'text-emerald-300'
                      : encounter.catchStage < 0
                        ? 'text-amber-300'
                        : 'text-white'
                  }`}
                >
                  {catchPct}%
                  {encounter.catchStage !== 0 &&
                    ` (${encounter.catchStage > 0 ? '+' : ''}${encounter.catchStage})`}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all"
                  style={{ width: `${catchPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Riesgo de Huida</span>
                <span
                  className={`font-bold ${
                    encounter.fleeStage > 0
                      ? 'text-rose-300'
                      : encounter.fleeStage < 0
                        ? 'text-sky-300'
                        : 'text-white'
                  }`}
                >
                  {fleePct}%
                  {encounter.fleeStage !== 0 &&
                    ` (${encounter.fleeStage > 0 ? '+' : ''}${encounter.fleeStage})`}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-rose-400 transition-all"
                  style={{ width: `${fleePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mensaje narrativo */}
          <div className="border-t border-slate-800/70 bg-slate-950/90 px-4 py-3 text-sm font-medium text-slate-100">
            {encounter.lastMessage}
          </div>

          {/* Controles táctiles clásicos del Safari */}
          <div className="border-t border-slate-800 bg-slate-950 p-3.5">
            {encounter.status === 'active' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={effectiveBallStock <= 0}
                  onClick={() => onAction('throw_ball', effectiveBallId)}
                  className="flex min-h-14 flex-col items-center justify-center rounded-2xl bg-emerald-500 px-3 py-2 text-center text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  <span className="text-sm font-black">
                    ⚾ {effectiveBallSpec.name}
                  </span>
                  <span className="text-[11px] font-semibold opacity-80">
                    Captura {catchPct}% ({effectiveBallStock} rest.)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onAction('throw_bait')}
                  className="flex min-h-14 flex-col items-center justify-center rounded-2xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-center text-sky-200 transition hover:bg-sky-500/25"
                >
                  <span className="text-sm font-bold">🍎 Lanzar Cebo</span>
                  <span className="text-[11px] text-sky-300/80">
                    Baja huida · baja captura
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onAction('throw_mud')}
                  className="flex min-h-14 flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-center text-amber-200 transition hover:bg-amber-500/25"
                >
                  <span className="text-sm font-bold">🪨 Lanzar Lodo</span>
                  <span className="text-[11px] text-amber-300/80">
                    Sube captura · sube huida
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onAction('flee')}
                  className="flex min-h-14 flex-col items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 px-3 py-2 text-center text-slate-200 transition hover:bg-slate-800"
                >
                  <span className="text-sm font-bold">🏃 Huir</span>
                  <span className="text-[11px] text-slate-400">
                    Pasar al siguiente
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                {!session.finished ? (
                  <button
                    type="button"
                    onClick={onNextEncounter}
                    className="min-h-12 flex-1 rounded-2xl bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400"
                  >
                    Siguiente encuentro ({session.encountersRemaining} restantes) →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onExit}
                    className="min-h-12 flex-1 rounded-2xl bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400"
                  >
                    Finalizar expedición ({session.caughtCount} capturados)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-center">
          <h3 className="text-base font-bold text-white">Expedición completada</h3>
          <p className="mt-1 text-xs text-slate-400">
            Capturados: {session.caughtCount} · Huidos: {session.fledCount}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-4 min-h-11 rounded-xl bg-emerald-500 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Volver al mapa de expediciones
          </button>
        </div>
      )}

      {/* Bitácora reciente de la expedición */}
      {session.log.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
          <div className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
            Registro de expedición
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-300">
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
