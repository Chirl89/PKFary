import { useState } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  DITTO_SPECIES_ID,
  KANTO_STARTER_CHOICES,
  STARTER_INITIAL_LEVEL,
  type KantoStarterSpeciesId,
} from '../engine';
import type { CloudSyncController } from '../hooks/useCloudSync';
import { ActionPrompt } from './ActionPrompt';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';
import { TypeIcon } from './TypeIcon';

interface NewGameStarterModalProps {
  isOpen: boolean;
  canCancel: boolean;
  cloudSync: CloudSyncController;
  onSelectStarter: (starterSpeciesId: KantoStarterSpeciesId) => void;
  onCancel?: () => void;
}

const STARTER_CARD_STYLES: Record<
  KantoStarterSpeciesId,
  { selected: string; hover: string; badge: string }
> = {
  1: {
    selected: 'border-emerald-400 bg-emerald-950/50 ring-2 ring-emerald-400/50',
    hover: 'hover:border-emerald-500/60 hover:bg-emerald-950/25',
    badge: 'bg-emerald-500/20 text-emerald-200',
  },
  4: {
    selected: 'border-rose-400 bg-rose-950/50 ring-2 ring-rose-400/50',
    hover: 'hover:border-rose-500/60 hover:bg-rose-950/25',
    badge: 'bg-rose-500/20 text-rose-200',
  },
  7: {
    selected: 'border-sky-400 bg-sky-950/50 ring-2 ring-sky-400/50',
    hover: 'hover:border-sky-500/60 hover:bg-sky-950/25',
    badge: 'bg-sky-500/20 text-sky-200',
  },
};

export function NewGameStarterModal({
  isOpen,
  canCancel,
  cloudSync,
  onSelectStarter,
  onCancel,
}: NewGameStarterModalProps) {
  const [selectedId, setSelectedId] = useState<KantoStarterSpeciesId | null>(null);

  if (!isOpen) return null;

  const dittoSpecies = getSpeciesById(DITTO_SPECIES_ID);
  const selectedChoice =
    KANTO_STARTER_CHOICES.find((choice) => choice.speciesId === selectedId) ?? null;
  const selectedSpecies = selectedChoice
    ? getSpeciesById(selectedChoice.speciesId)
    : undefined;

  function handleConfirm() {
    if (!selectedChoice) return;
    onSelectStarter(selectedChoice.speciesId);
    setSelectedId(null);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label="Nueva partida: elige tu inicial de Kanto"
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
              ✨ Nueva Partida · Zona Safari PKFary
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold text-white sm:text-xl">
              Elige tu Pokémon Inicial de Kanto
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Empezarás con tu inicial (Nv. {STARTER_INITIAL_LEVEL}) y un{' '}
              <span className="font-semibold text-fuchsia-300">Ditto</span> protegidos en el PC,
              y el hábitat de su tipo desbloqueado desde el minuto 1.
            </p>
          </div>
          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-sm font-bold text-slate-200 hover:bg-slate-700"
              aria-label="Cancelar nueva partida"
            >
              <ActionPrompt gamepadLabel="B" keyboardLabel="Esc" />
              <span>✕</span>
            </button>
          )}
        </div>

        {/* Tarjetas de los 3 iniciales de Kanto */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {KANTO_STARTER_CHOICES.map((choice) => {
            const species = getSpeciesById(choice.speciesId);
            const habitat = HABITAT_MAP[choice.habitatId];
            if (!species) return null;

            const isSelected = selectedId === choice.speciesId;
            const styles = STARTER_CARD_STYLES[choice.speciesId];

            return (
              <button
                key={choice.speciesId}
                type="button"
                onClick={() => setSelectedId(choice.speciesId)}
                aria-pressed={isSelected}
                className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                  isSelected
                    ? styles.selected
                    : `border-slate-800 bg-slate-950/70 ${styles.hover}`
                }`}
              >
                <div className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span>#{String(species.id).padStart(3, '0')}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}>
                    Nv. {STARTER_INITIAL_LEVEL}
                  </span>
                </div>

                <div className="my-2 flex h-24 items-center justify-center">
                  <PokemonSprite
                    slug={species.slug}
                    name={species.name}
                    size={84}
                    className={isSelected ? 'scale-110 transition-transform' : 'transition-transform'}
                  />
                </div>

                <div className="text-base font-extrabold text-white">{species.name}</div>

                <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                  {species.types.map((type) => (
                    <TypeBadge key={type} type={type} size="sm" />
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-slate-200">
                  <TypeIcon type={habitat.type} size={16} />
                  <span className="font-semibold">{getHabitatDisplayName(habitat.id, 1)}</span>
                </div>

                <p className="mt-2 text-[11px] leading-snug text-slate-400">{choice.tagline}</p>
              </button>
            );
          })}
        </div>

        {/* Compañero incluido: Ditto */}
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/20 px-3.5 py-2.5">
          {dittoSpecies && (
            <PokemonSprite
              slug={dittoSpecies.slug}
              name={dittoSpecies.name}
              size={48}
              className="shrink-0"
            />
          )}
          <div className="text-xs text-slate-300">
            <div className="font-bold text-fuchsia-200">
              + Compañero de cría incluido: Ditto (Nv. {STARTER_INITIAL_LEVEL})
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Tanto tu inicial como Ditto llegarán al PC con IVs aleatorios equilibrados (media ~100)
              para criar en cuanto tu inicial alcance su etapa final.
            </p>
          </div>
        </div>

        {/* Botones de acción */}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-11 rounded-xl bg-slate-800 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancelar
              </button>
            )}
            {!canCancel && cloudSync.isConfigured && !cloudSync.user && (
              <button
                type="button"
                onClick={() => void cloudSync.signInWithGoogle()}
                disabled={cloudSync.status === 'syncing'}
                className="min-h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-60"
              >
                ☁️ ¿Ya tienes partida? Iniciar sesión con Google
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!selectedChoice}
            onClick={handleConfirm}
            className="min-h-12 rounded-xl bg-emerald-500 px-5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
          >
            {selectedSpecies
              ? `Comenzar aventura con ${selectedSpecies.name}`
              : 'Elige un inicial para empezar'}
          </button>
        </div>
      </div>
    </div>
  );
}
