import { useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  KANTO_STARTER_CHOICES,
  STARTER_INITIAL_LEVEL,
  type KantoStarterSpeciesId,
} from '../engine';
import type { CloudSyncController } from '../hooks/useCloudSync';
import { ActionPrompt } from './ActionPrompt';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';

interface NewGameStarterModalProps {
  isOpen: boolean;
  canCancel: boolean;
  cloudSync: CloudSyncController;
  onSelectStarter: (
    starterSpeciesId: KantoStarterSpeciesId,
    options?: { skipTutorial?: boolean },
  ) => void;
  onCancel?: () => void;
}

type OnboardingPhase = 'welcome' | 'intro' | 'starter';

const INTRO_PAGES: readonly { title: string; body: string; note: string }[] = [
  {
    title: 'Bienvenido a tu Zona Safari',
    body: 'En PKFary diriges tu propia Zona Safari Pokémon: explora 9 regiones, captura especies salvajes, cría ejemplares competitivos y desafía a la Liga Regional.',
    note: 'Todo tu progreso se guarda automáticamente y avanza incluso cuando cierras la app.',
  },
  {
    title: 'Visitantes, Hábitats y Protección',
    body: 'Los Pokémon que exhibas en tus Hábitats atraen visitantes que pagan ₽ al capturarlos. Mientras tanto, tus parejas de Cría, tu Equipo y tu PC permanecen siempre a salvo.',
    note: 'Empezarás con un tutorial guiado de ~4 minutos (puedes omitirlo en cualquier momento).',
  },
  {
    title: 'Tu primer compañero de Kanto',
    body: 'Elige entre Bulbasaur, Charmander o Squirtle. Juntos probaremos el Entrenamiento, una primera Expedición en el Bosque Verde, la Cría en el Hábitat Bicho y tu primer Combate 2D.',
    note: 'Al ganar tu primer combate recibirás una recompensa muy especial...',
  },
];

const STARTER_CARD_STYLES: Record<
  KantoStarterSpeciesId,
  { selected: string; hover: string; badge: string }
> = {
  1: {
    selected: 'border-emerald-400 bg-emerald-950/55 ring-2 ring-emerald-400/60',
    hover: 'hover:border-emerald-500/60 hover:bg-emerald-950/25',
    badge: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40',
  },
  4: {
    selected: 'border-rose-400 bg-rose-950/55 ring-2 ring-rose-400/60',
    hover: 'hover:border-rose-500/60 hover:bg-rose-950/25',
    badge: 'bg-rose-500/20 text-rose-200 border border-rose-500/40',
  },
  7: {
    selected: 'border-sky-400 bg-sky-950/55 ring-2 ring-sky-400/60',
    hover: 'hover:border-sky-500/60 hover:bg-sky-950/25',
    badge: 'bg-sky-500/20 text-sky-200 border border-sky-500/40',
  },
};

export function NewGameStarterModal({
  isOpen,
  canCancel,
  cloudSync,
  onSelectStarter,
  onCancel,
}: NewGameStarterModalProps) {
  const [phase, setPhase] = useState<OnboardingPhase>(() =>
    canCancel ? 'starter' : 'welcome',
  );
  const [introIndex, setIntroIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<KantoStarterSpeciesId | null>(null);

  if (!isOpen) return null;

  // Si se abrió desde Ajustes (`canCancel === true`), vamos directo a la elección de inicial
  const effectivePhase: OnboardingPhase = canCancel ? 'starter' : phase;

  const selectedChoice =
    KANTO_STARTER_CHOICES.find((choice) => choice.speciesId === selectedId) ?? null;
  const selectedSpecies = selectedChoice
    ? getSpeciesById(selectedChoice.speciesId)
    : undefined;

  function handleConfirm(skipTutorial = false) {
    if (!selectedChoice) return;
    onSelectStarter(selectedChoice.speciesId, { skipTutorial });
    setSelectedId(null);
    setPhase('welcome');
    setIntroIndex(0);
  }

  function handleAdvanceIntro() {
    if (introIndex < INTRO_PAGES.length - 1) {
      setIntroIndex((i) => i + 1);
    } else {
      setPhase('starter');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/90 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={
        effectivePhase === 'welcome'
          ? 'Bienvenido a PKFary'
          : effectivePhase === 'intro'
            ? 'Introducción a PKFary'
            : 'Nueva partida: elige tu inicial de Kanto'
      }
    >
      <div className="hgss-window max-h-[92dvh] w-full max-w-2xl overflow-y-auto p-4 sm:p-6">
        {/* FASE 1: PANTALLA DE BIENVENIDA CON LOGIN OPCIONAL GOOGLE */}
        {effectivePhase === 'welcome' && (
          <div className="flex flex-col items-center text-center">
            <div className="text-[11px] font-extrabold tracking-widest text-amber-300 uppercase">
              Zona Safari Pokémon · Edición HGSS
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
              PKFary
            </h1>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
              Explora 9 regiones, captura y cría tus Pokémon, gestiona tus 18 Hábitats Safari
              y compite en combates automáticos 2D por la Liga Regional.
            </p>

            {/* Trío de iniciales decorativo */}
            <div className="my-4 flex items-end justify-center gap-3 sm:gap-6">
              {KANTO_STARTER_CHOICES.map((c) => {
                const sp = getSpeciesById(c.speciesId);
                if (!sp) return null;
                return (
                  <div
                    key={c.speciesId}
                    className="hgss-plate flex flex-col items-center px-3 py-2"
                  >
                    <PokemonSprite slug={sp.slug} name={sp.name} size={64} />
                    <span className="mt-1 text-[10px] font-bold text-slate-300">
                      {sp.name}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex w-full max-w-sm flex-col gap-2.5">
              {cloudSync.isConfigured && !cloudSync.user && (
                <button
                  type="button"
                  onClick={() => void cloudSync.signInWithGoogle()}
                  disabled={cloudSync.status === 'syncing'}
                  className="flex min-h-12 w-full items-center justify-center gap-2 border-2 border-amber-400/80 bg-amber-500/20 px-4 text-sm font-extrabold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-60"
                >
                  <span>☁️</span>
                  <span>
                    {cloudSync.status === 'syncing'
                      ? 'Conectando con Google...'
                      : 'Iniciar sesión con Google'}
                  </span>
                </button>
              )}

              {cloudSync.isConfigured && cloudSync.user && (
                <div className="hgss-plate px-3 py-2 text-xs text-emerald-300">
                  ☁️ Conectado como{' '}
                  <span className="font-bold">
                    {cloudSync.user.displayName ?? cloudSync.user.email ?? 'Entrenador'}
                  </span>
                  {cloudSync.status === 'syncing'
                    ? ' · Comprobando partida en la nube...'
                    : ' · Sin partida previa en la nube.'}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setIntroIndex(0);
                  setPhase('intro');
                }}
                className="flex min-h-12 w-full items-center justify-center gap-2 border-2 border-emerald-400 bg-emerald-500 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-400"
              >
                <span>▶</span>
                <span>
                  {cloudSync.user ? 'Comenzar nueva aventura' : 'Jugar en este dispositivo'}
                </span>
              </button>
            </div>

            <p className="mt-3 max-w-sm text-[11px] text-slate-400">
              {cloudSync.isConfigured && !cloudSync.user
                ? 'Iniciar sesión con Google es opcional: si ya tienes partida en la nube se cargará sola, y si empiezas en local podrás vincularla luego en Ajustes.'
                : 'Tu partida se guarda localmente en este navegador con soporte offline.'}
            </p>
          </div>
        )}

        {/* FASE 2: INTRO BREVE HGSS (3 DIÁLOGOS) */}
        {effectivePhase === 'intro' && (
          <div>
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-2.5">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                Guarda Safari · Introducción ({introIndex + 1}/{INTRO_PAGES.length})
              </div>
              <button
                type="button"
                onClick={() => setPhase('starter')}
                className="min-h-9 border border-slate-600 bg-slate-800/80 px-2.5 text-[11px] font-bold text-slate-300 hover:bg-slate-700"
              >
                Saltar intro ▸
              </button>
            </div>

            <div className="hgss-plate mt-4 p-4 sm:p-5">
              <h2 className="text-base font-black text-amber-200 sm:text-lg">
                {INTRO_PAGES[introIndex].title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-100">
                {INTRO_PAGES[introIndex].body}
              </p>
              <p className="mt-3 border-t border-slate-700/70 pt-2.5 text-xs text-slate-300">
                💡 {INTRO_PAGES[introIndex].note}
              </p>
            </div>

            {/* Puntos de progreso + botones */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {INTRO_PAGES.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-5 border ${
                      idx === introIndex
                        ? 'border-amber-300 bg-amber-400'
                        : idx < introIndex
                          ? 'border-emerald-400 bg-emerald-500/70'
                          : 'border-slate-600 bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                {introIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setIntroIndex((i) => Math.max(0, i - 1))}
                    className="min-h-11 border border-slate-600 bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    ◂ Atrás
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAdvanceIntro}
                  className="min-h-11 border-2 border-amber-300 bg-amber-400 px-5 text-sm font-black text-slate-950 transition hover:bg-amber-300"
                >
                  {introIndex < INTRO_PAGES.length - 1 ? 'Siguiente ▸' : 'Elegir Inicial ▸'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FASE 3: SELECCIÓN DE INICIAL DE KANTO (HGSS) */}
        {effectivePhase === 'starter' && (
          <div>
            <div className="flex items-start justify-between gap-3 border-b border-slate-700/80 pb-3">
              <div>
                <div className="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                  Nueva Partida · Zona Safari PKFary
                </div>
                <h2 className="mt-0.5 text-lg font-black text-white sm:text-xl">
                  Elige tu Pokémon Inicial de Kanto
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  Recibirás a tu inicial a Nv. {STARTER_INITIAL_LEVEL} con IVs equilibrados
                  (media ~100). Tu primer Hábitat será gratuito durante el tutorial.
                </p>
              </div>
              {canCancel && onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex min-h-11 shrink-0 items-center gap-1.5 border border-slate-600 bg-slate-800 px-3 text-sm font-bold text-slate-200 hover:bg-slate-700"
                  aria-label="Cancelar nueva partida"
                >
                  <ActionPrompt gamepadLabel="B" keyboardLabel="Esc" />
                  <span>✕</span>
                </button>
              )}
            </div>

            {/* Tarjetas de los 3 iniciales */}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
              {KANTO_STARTER_CHOICES.map((choice) => {
                const species = getSpeciesById(choice.speciesId);
                if (!species) return null;

                const isSelected = selectedId === choice.speciesId;
                const styles = STARTER_CARD_STYLES[choice.speciesId];

                return (
                  <button
                    key={choice.speciesId}
                    type="button"
                    onClick={() => setSelectedId(choice.speciesId)}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-center border-2 p-2.5 text-center transition sm:p-4 ${
                      isSelected
                        ? styles.selected
                        : `border-slate-700/90 bg-slate-900/80 ${styles.hover}`
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-[10px] font-bold text-slate-400 sm:text-[11px]">
                      <span>#{String(species.id).padStart(3, '0')}</span>
                      <span className={`px-1.5 py-0.5 text-[9px] font-extrabold sm:text-[10px] ${styles.badge}`}>
                        Nv.{STARTER_INITIAL_LEVEL}
                      </span>
                    </div>

                    <div className="my-1.5 flex h-20 items-center justify-center sm:my-2 sm:h-24">
                      <PokemonSprite
                        slug={species.slug}
                        name={species.name}
                        size={78}
                        className={
                          isSelected ? 'scale-110 transition-transform' : 'transition-transform'
                        }
                      />
                    </div>

                    <div className="text-sm font-black text-white sm:text-base">
                      {species.name}
                    </div>

                    <div className="mt-1 flex flex-wrap justify-center gap-1">
                      {species.types.map((type) => (
                        <TypeBadge key={type} type={type} size="sm" />
                      ))}
                    </div>

                    <p className="mt-2 hidden text-[11px] leading-snug text-slate-300 sm:block">
                      {choice.tagline}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Botones de acción */}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {canCancel && onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="min-h-11 border border-slate-600 bg-slate-800 px-3.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    Cancelar
                  </button>
                )}
                {selectedChoice && (
                  <button
                    type="button"
                    onClick={() => handleConfirm(true)}
                    className="min-h-11 border border-slate-600/90 bg-slate-800/80 px-3 text-[11px] font-bold text-slate-300 hover:bg-slate-700"
                  >
                    Empezar sin tutorial
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!selectedChoice}
                onClick={() => handleConfirm(false)}
                className="min-h-12 border-2 border-emerald-300 bg-emerald-500 px-5 text-sm font-black text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-500"
              >
                {selectedSpecies
                  ? `Comenzar con ${selectedSpecies.name}`
                  : 'Elige un inicial para empezar'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
