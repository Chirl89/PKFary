import { useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import { DITTO_SPECIES_ID } from '../engine';
import { ItemIcon } from './ItemIcon';
import { PokemonSprite } from './PokemonSprite';

interface TutorialDittoModalProps {
  isOpen: boolean;
  onClaimDitto: () => void;
}

export function TutorialDittoModal({ isOpen, onClaimDitto }: TutorialDittoModalProps) {
  if (!isOpen) return null;
  const ditto = getSpeciesById(DITTO_SPECIES_ID);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label="Recompensa especial: Ditto único"
    >
      <div className="hgss-window w-full max-w-md border-fuchsia-400/90 p-5 text-center shadow-2xl">
        <div className="text-[11px] font-black tracking-widest text-fuchsia-300 uppercase">
          ¡Primera Victoria · Recompensa Única!
        </div>
        <h2 className="mt-1 text-xl font-black text-white">
          ¡Has recibido a Ditto!
        </h2>

        <div className="hgss-plate mx-auto my-4 flex h-28 w-28 items-center justify-center border-fuchsia-400/60 bg-fuchsia-950/35">
          {ditto && <PokemonSprite slug={ditto.slug} name={ditto.name} size={88} />}
        </div>

        <div className="space-y-2 text-left text-xs leading-relaxed text-slate-200">
          <p>
            <span className="font-extrabold text-fuchsia-300">
              Este es el único Ditto que se conoce:
            </span>{' '}
            no aparece en ninguna expedición y <span className="font-bold">no se puede capturar</span>.
          </p>
          <p>
            Ditto está siempre protegido contra suelta y es el{' '}
            <span className="font-extrabold text-amber-200">
              único Pokémon capaz de criar con cualquier especie
            </span>{' '}
            (incluidos tu inicial, Pokémon sin género o de un único género).
          </p>
          <p className="border-t border-slate-700/80 pt-2 text-[11px] text-slate-300">
            <span className="font-extrabold text-emerald-300">
              ⏱️ Recuperación tras combates:
            </span>{' '}
            los Pokémon heridos recuperan un <span className="font-bold">10 % de sus PS cada 6 min</span>{' '}
            (pueden volver a luchar heridos), mientras que si un Pokémon cae{' '}
            <span className="font-bold text-rose-300">KO</span> necesitará{' '}
            <span className="font-bold">60 min</span> para recuperarse al 100 % antes de volver a combatir.
          </p>
        </div>

        <button
          type="button"
          onClick={onClaimDitto}
          className="tutorial-highlight mt-5 min-h-12 w-full border-2 border-fuchsia-300 bg-fuchsia-500 px-4 text-sm font-black text-slate-950 transition hover:bg-fuchsia-400"
        >
          ¡Recibir a Ditto y continuar! ▸
        </button>
      </div>
    </div>
  );
}

interface TutorialEvolutionStonesModalProps {
  isOpen: boolean;
  onFinishAndOpenShop: () => void;
  onFinishTutorial: () => void;
}

export function TutorialEvolutionStonesModal({
  isOpen,
  onFinishAndOpenShop,
  onFinishTutorial,
}: TutorialEvolutionStonesModalProps) {
  const [page, setPage] = useState<'stones' | 'settings'>('stones');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      data-focus-scope="modal"
      aria-label={
        page === 'stones'
          ? 'Piedras Evolutivas y Tienda'
          : 'Ajustes de Cría en cascada y cierre del tutorial'
      }
    >
      <div className="hgss-window max-h-[92dvh] w-full max-w-md overflow-y-auto border-amber-400/90 p-5 shadow-2xl">
        {page === 'stones' ? (
          <>
            <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
              Cierre del tutorial (1/2) · Tienda y Evolución
            </div>
            <h2 className="mt-1 text-lg font-black text-white sm:text-xl">
              Piedras Evolutivas y Objetos de Cría
            </h2>

            <div className="my-3.5 flex items-center justify-center gap-3">
              {(['piedra_fuego', 'piedra_agua', 'piedra_hoja', 'piedra_trueno', 'cordon_union'] as const).map(
                (itemId) => (
                  <div
                    key={itemId}
                    className="hgss-plate flex h-12 w-12 items-center justify-center"
                  >
                    <ItemIcon itemId={itemId} size={30} />
                  </div>
                ),
              )}
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-slate-200">
              <p>
                En <span className="font-extrabold text-amber-200">Tienda</span> encontrarás{' '}
                <span className="font-bold">Piedras Evolutivas consumibles</span> (se usan desde tu{' '}
                <span className="font-bold">Mochila</span> sobre Pokémon en Equipo, Entrenamiento o
                PC) y objetos especiales permanentes (<em>Lazo Destino</em>, <em>Piedra Eterna</em>,{' '}
                <em>Huevo Suerte</em>…).
              </p>
              <p>
                <span className="font-extrabold text-emerald-300">
                  Objetos especiales reutilizables:
                </span>{' '}
                cada progenitor en una <span className="font-bold">Zona de Cría</span> puede llevar
                su propio objeto especial (como <em>Piedra Eterna</em> o <em>Lazo Destino</em>), y{' '}
                <em>Huevo Suerte</em> duplica la XP en la{' '}
                <span className="font-bold">Zona de Entrenamiento (Nivel)</span>.
              </p>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => setPage('settings')}
                className="tutorial-highlight min-h-12 w-full border-2 border-amber-300 bg-amber-400 px-4 text-sm font-black text-slate-950 transition hover:bg-amber-300"
              >
                Siguiente: Ajustes de Cría ▸
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-[11px] font-black tracking-widest text-amber-300 uppercase">
              Cierre del tutorial (2/2) · Automatización
            </div>
            <h2 className="mt-1 text-lg font-black text-white sm:text-xl">
              Ajustes en Cascada: Global → Hábitat → Zona
            </h2>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-200">
              <div className="hgss-plate p-2.5">
                <div className="font-extrabold text-amber-200">
                  ⚙️ 1. Ajustes Globales (Ajustes → Cría)
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Definen tus reglas por defecto para todo el Safari: <strong>autosuelta al hábitat</strong>{' '}
                  (para ganar ₽ automáticamente), <strong>autosustituir padres por mejores</strong>,{' '}
                  <strong>guardar mejores en cola</strong> y <strong>reservar el mejor para tu Equipo</strong>.
                </p>
              </div>

              <div className="hgss-plate p-2.5">
                <div className="font-extrabold text-emerald-300">
                  ⚙️ 2. Ajustes por Hábitat (botón ⚙️ en Zonas de Cría)
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Por defecto <strong>heredan los ajustes Globales</strong>, pero puedes personalizar
                  un hábitat concreto (por ejemplo, soltar todo en <em>Bicho</em> y ser más selectivo en{' '}
                  <em>Dragón</em>).
                </p>
              </div>

              <div className="hgss-plate p-2.5">
                <div className="font-extrabold text-sky-300">
                  ⚙️ 3. Ajustes por Zona de Cría (dentro de una pareja)
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Heredan de su Hábitat y te permiten afinar <strong>una sola especie</strong>, además
                  de fijar <strong>Naturaleza</strong> y <strong>Habilidad objetivo</strong>.
                </p>
              </div>

              <div className="hgss-plate border-amber-400/60 bg-amber-950/25 p-2.5">
                <div className="font-extrabold text-amber-300">
                  📖 Guía completa siempre disponible en Ajustes → Ayuda
                </div>
                <p className="mt-0.5 text-[11px] text-slate-200">
                  ¿Dudas sobre <strong>cría, afinidad, IVs, Shinies, visitantes, evoluciones, combates o la tienda</strong>?
                  Tienes todas las mecánicas explicadas al detalle por secciones en{' '}
                  <strong>Ajustes (⚙️) → 📖 Ayuda</strong>.
                </p>
              </div>

              <p className="border-t border-slate-700/80 pt-2 text-[11px] text-slate-300">
                Al cerrar este aviso se desbloqueará la ganancia normal de XP y tendrás libertad total
                en todo PKFary. ¡Mucha suerte con tu Zona Safari!
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onFinishAndOpenShop}
                className="tutorial-highlight min-h-12 w-full border-2 border-amber-300 bg-amber-400 px-4 text-sm font-black text-slate-950 transition hover:bg-amber-300"
              >
                Ver la Tienda y terminar tutorial
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPage('stones')}
                  className="min-h-10 border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  ◂ Piedras
                </button>
                <button
                  type="button"
                  onClick={onFinishTutorial}
                  className="min-h-10 border border-emerald-500/70 bg-emerald-950/60 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60"
                >
                  Empezar a jugar
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
