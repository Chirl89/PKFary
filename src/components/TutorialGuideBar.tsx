import { useState } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  findTutorialStarterPokemon,
  getBattleTeamUids,
  getMissingTutorialCaterpieGenders,
  TUTORIAL_STEP_ORDER,
} from '../engine';
import type { MainTab } from '../input';
import type { SaveState, TutorialStepId } from '../types';

interface TutorialGuideBarProps {
  state: SaveState;
  step: TutorialStepId;
  activeTab: MainTab;
  worldSubTab: 'explore' | 'battle' | 'shop';
  inActiveExpedition: boolean;
  onSkipTutorial: () => void;
}

interface StepCopy {
  title: string;
  action: string;
  detailTitle: string;
  detailBody: string;
}

function getStepCopy(
  state: SaveState,
  step: TutorialStepId,
  activeTab: MainTab,
  worldSubTab: 'explore' | 'battle' | 'shop',
  inActiveExpedition: boolean,
): StepCopy {
  const starter = findTutorialStarterPokemon(state);
  const starterName = starter
    ? (getSpeciesById(starter.speciesId)?.name ?? 'tu inicial')
    : 'tu inicial';

  switch (step) {
    case 'train_starter': {
      const action =
        activeTab !== 'team'
          ? `Pulsa la pestaña «Equipo» abajo para ir a la Zona de Entrenamiento.`
          : `Baja a «Entrenamiento de Nivel», pulsa una plaza libre (+ Nivel) y elige a ${starterName}.`;
      return {
        title: `Pon a ${starterName} a entrenar`,
        action,
        detailTitle: 'Nivel (XP) y EVs — ¿para qué sirven?',
        detailBody:
          'Tienes 6 plazas de Nivel (ganan 1× XP al máximo ritmo para subir y aprender ataques) y 2 plazas de EVs: los EVs son puntos de esfuerzo (hasta 252 por stat y 510 en total) que refuerzan las estadísticas de combate a Nv. 50. Mientras dure el tutorial la XP queda medida para ti.',
      };
    }

    case 'expedition_caterpies': {
      const missing = getMissingTutorialCaterpieGenders(state);
      const caughtCount = 2 - missing.length;
      const action = inActiveExpedition
        ? `Lanza Safari Balls para capturar a los 2 Caterpie asegurados (${caughtCount}/2 capturados).`
        : activeTab !== 'world'
          ? `Pulsa la pestaña «Mundo» abajo para preparar tu primera expedición.`
          : worldSubTab !== 'explore'
            ? `Pulsa «Explorar» arriba y entra en «Bosque Verde» con tu pase gratis.`
            : `Pulsa «Bosque Verde» y entra usando tu 🎟️ Pase gratis (${caughtCount}/2 Caterpie capturados).`;
      return {
        title: `Primera Expedición (${caughtCount}/2 Caterpie)`,
        action,
        detailTitle: '9 Regiones desbloqueables',
        detailBody:
          'PKFary incluye 9 regiones (de Kanto a Paldea) con 72 zonas icónicas. Empiezas con Kanto abierta y desbloqueas cada nueva región venciendo a la Liga Regional. Recibes 1 pase gratis cada 4 h (máx. 6); en esta primera salida tus 2 Caterpie (♂ y ♀) están 100 % asegurados.',
      };
    }

    case 'unlock_bug_habitat': {
      const action =
        activeTab !== 'habitats'
          ? `Pulsa la pestaña «Hábitats» abajo para abrir tu primer bioma.`
          : `Pulsa el hábitat «Bicho» (es gratis: 0 ₽) y confírmalo para desbloquearlo.`;
      return {
        title: 'Desbloquea el Hábitat Bicho (Gratis)',
        action,
        detailTitle: '¿Por qué empezar por Bicho?',
        detailBody:
          'Tu primer hábitat es gratis (0 ₽). Los Pokémon de tipo Bicho tienen el ciclo de cría más rápido del juego, perfecto para empezar a generar huevos y llenar el prado. En los hábitats, los visitantes capturan Pokémon exhibidos y te pagan ₽.',
      };
    }

    case 'breed_caterpies': {
      const action =
        activeTab !== 'habitats'
          ? `Vuelve a «Hábitats» y entra en el Hábitat Bicho.`
          : `Entra en «Bicho» → pulsa «Zonas de Cría» → asigna a tus dos Caterpie (♂ y ♀) en la pareja.`;
      return {
        title: 'Crea tu primera pareja de Cría',
        action,
        detailTitle: 'IVs, Naturalezas, Habilidades y Visitantes',
        detailBody:
          'La Zona de Cría está 100 % protegida de los visitantes. Las crías heredan IVs (genes 0–31 por stat; 6×31 = ⭐ Perfecto), Naturalezas (+10 % / -10 % en dos stats) y Habilidades. Cuando tengas excedentes, suéltalos en el prado del hábitat para que los visitantes los capturen y ganes ₽.',
      };
    }

    case 'retrieve_starter': {
      const inTraining = starter?.location === 'training';
      const inTeam = starter ? getBattleTeamUids(state).includes(starter.uid) : false;
      const movesDone = Boolean(state.tutorial?.starterMovesReviewed);

      let action: string;
      if (activeTab !== 'team') {
        action = `¡${starterName} ya es Nv. 12! Pulsa «Equipo» abajo para recogerlo.`;
      } else if (inTraining) {
        action = `Retira a ${starterName} (Nv. 12) de la Zona de Entrenamiento pulsando «Al PC».`;
      } else if (!inTeam) {
        action = `Pulsa la Plaza #1 (+ Añadir Pokémon) y elige a ${starterName} (Nv. 12).`;
      } else if (!movesDone) {
        action = `Toca a ${starterName} en Tu Equipo → pulsa «Editar» en Movimientos para revisar o cambiar sus 4 ataques.`;
      } else {
        action = `¡${starterName} está listo para combatir!`;
      }

      return {
        title: `Prepara a ${starterName} (Nv. 12) para combatir`,
        action,
        detailTitle: '4 Movimientos aprendibles por nivel',
        detailBody: `${starterName} ha subido a Nv. 12 entrenando y ya tiene nuevos ataques listos. Desde su ficha puedes elegir sus 4 movimientos de combate en cualquier momento y ver sus estadísticas reales a Nv. 50.`,
      };
    }

    case 'first_battle': {
      const action =
        activeTab !== 'world'
          ? `Pulsa «Mundo» abajo para ir a tu primer combate.`
          : worldSubTab !== 'battle'
            ? `Pulsa la subpestaña «Combatir» arriba.`
            : `Pulsa «COMBATIR» para enfrentarte a tu primer entrenador rival.`;
      return {
        title: 'Tu primer Combate 2D en la Liga',
        action,
        detailTitle: 'Combate automático a Nivel 50 y Recuperación',
        detailBody:
          'Todos los combates se disputan automáticamente en arena 2D a Nv. 50 (igualando niveles para que brillen tus ataques, tipos, IVs y EVs). Al terminar, el daño recibido se recupera de forma pasiva (10 % de PS máx. cada 6 min; si cae KO queda bloqueado 60 min hasta curarse al 100 %). ¡Tu primer rival usa el inicial débil al tuyo!',
      };
    }

    case 'ditto_reward':
      return {
        title: '¡Recompensa especial desbloqueada!',
        action: 'Recibe al único Ditto conocido en el aviso central.',
        detailTitle: 'Ditto único',
        detailBody:
          'Ditto no puede capturarse en expediciones y es el único Pokémon capaz de criar con cualquier otra especie.',
      };

    case 'evolution_stones':
      return {
        title: 'Último paso: Tienda y Piedras Evolutivas',
        action: 'Revisa cómo funcionan las piedras permanentes para terminar el tutorial.',
        detailTitle: 'Objetos permanentes',
        detailBody:
          'Las Piedras Evolutivas y objetos de Tienda nunca se consumen: se equipan en Cría o se aplican desde la Mochila.',
      };
  }
}

export function TutorialGuideBar({
  state,
  step,
  activeTab,
  worldSubTab,
  inActiveExpedition,
  onSkipTutorial,
}: TutorialGuideBarProps) {
  const [expandedStep, setExpandedStep] = useState<TutorialStepId | null>(step);
  const [confirmSkip, setConfirmSkip] = useState(false);

  // En los pasos modales (`ditto_reward`, `evolution_stones`), el modal protagonista lleva el control
  if (step === 'ditto_reward' || step === 'evolution_stones') {
    return null;
  }

  const stepIndex = Math.max(0, TUTORIAL_STEP_ORDER.indexOf(step));
  const totalVisibleSteps = TUTORIAL_STEP_ORDER.length;
  const copy = getStepCopy(state, step, activeTab, worldSubTab, inActiveExpedition);
  const isDetailOpen = expandedStep === step;

  return (
    <div
      className="hgss-window mb-2 border-amber-400/90 px-3 py-2 text-xs shadow-lg"
      role="region"
      aria-label="Guía del tutorial"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="border border-amber-300/80 bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-amber-200 uppercase">
              Tutorial {stepIndex + 1}/{totalVisibleSteps}
            </span>
            <span className="font-black text-white">{copy.title}</span>
          </div>
          <p className="mt-1 font-semibold text-amber-100">
            ▸ {copy.action}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpandedStep(isDetailOpen ? null : step)}
            className="min-h-8 border border-slate-600 bg-slate-800/90 px-2 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
            aria-expanded={isDetailOpen}
          >
            {isDetailOpen ? 'Ocultar info' : 'ℹ Info'}
          </button>
          {!confirmSkip ? (
            <button
              type="button"
              onClick={() => setConfirmSkip(true)}
              className="min-h-8 border border-slate-700 bg-slate-900/90 px-2 text-[11px] font-bold text-slate-400 hover:border-rose-500/60 hover:text-rose-200"
            >
              Omitir
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmSkip(false);
                  onSkipTutorial();
                }}
                className="min-h-8 border border-rose-400 bg-rose-600 px-2 text-[11px] font-black text-white hover:bg-rose-500"
              >
                Sí, omitir
              </button>
              <button
                type="button"
                onClick={() => setConfirmSkip(false)}
                className="min-h-8 border border-slate-600 bg-slate-800 px-1.5 text-[11px] font-bold text-slate-300"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {isDetailOpen && (
        <div className="mt-2 border-t border-slate-700/80 pt-2 text-[11px] leading-relaxed text-slate-300">
          <span className="font-extrabold text-amber-300">{copy.detailTitle}: </span>
          {copy.detailBody}
        </div>
      )}
    </div>
  );
}
