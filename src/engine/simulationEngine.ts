import type { Egg, SaveState } from '../types';
import { processBreedingTick } from './breedingEngine';
import { MAX_OFFLINE_DT_SECONDS, SIMULATION_STEP_SECONDS } from './constants';
import {
  processEconomyTick,
  type VisitorCaptureRecord,
  type VisitorVisitReport,
} from './economyEngine';
import { processExpeditionPassTick } from './expeditionEngine';
import {
  processLevelingAndEvolutionTick,
  type EvolutionRecord,
} from './evolutionEngine';
import { drainPendingAutoReleaseToHabitats } from './habitatEngine';
import {
  processIncubationTick,
  type HatchedEggRecord,
} from './incubationEngine';
import { processTrainingEvTick } from './trainingEngine';
import { processBattleRecoveryTick } from './leagueEngine';
import { isTutorialActive } from './tutorialEngine';
import { defaultRng, type Rng } from './rng';

export interface TickResult {
  state: SaveState;
  elapsedSeconds: number;
  wasClamped: boolean;
  moneyEarned: number;
  entryFeesEarned: number;
  visitorsCount: number;
  specialPointsEarned: number;
  eggsCreated: Egg[];
  visitorCaptures: VisitorCaptureRecord[];
  visitorReports: VisitorVisitReport[];
  hatched: HatchedEggRecord[];
  evolved: EvolutionRecord[];
  pendingEvolutionUids: string[];
  plotsMaturedCount: number;
}

/**
 * Función maestra pura y determinista de simulación del Safari.
 * Soporta tanto ticks de 1s en vivo como saltos offline largos (con tope seguro de 8h),
 * subdividiendo en pasos internos acotados para mantener estabilidad e invariantes.
 */
export function simulateTick(
  initialState: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
  nowMs?: number,
): TickResult {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || isTutorialActive(initialState)) {
    return {
      state: initialState,
      elapsedSeconds: 0,
      wasClamped: false,
      moneyEarned: 0,
      entryFeesEarned: 0,
      visitorsCount: 0,
      specialPointsEarned: 0,
      eggsCreated: [],
      visitorCaptures: [],
      visitorReports: [],
      hatched: [],
      evolved: [],
      pendingEvolutionUids: [],
      plotsMaturedCount: 0,
    };
  }

  const wasClamped = dtSeconds > MAX_OFFLINE_DT_SECONDS;
  const elapsedSeconds = Math.min(dtSeconds, MAX_OFFLINE_DT_SECONDS);

  const endTimeMs = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const simStartMs = endTimeMs - elapsedSeconds * 1000;
  let state = initialState;
  let remaining = elapsedSeconds;
  let simulatedOffsetSeconds = 0;
  let moneyEarned = 0;
  let entryFeesEarned = 0;
  let visitorsCount = 0;
  let specialPointsEarned = 0;
  const eggsCreated: Egg[] = [];
  const visitorCaptures: VisitorCaptureRecord[] = [];
  const visitorReports: VisitorVisitReport[] = [];
  const hatched: HatchedEggRecord[] = [];
  const evolved: EvolutionRecord[] = [];
  const pendingEvolutionSet = new Set<string>();

  while (remaining > 0) {
    const step = Math.min(remaining, SIMULATION_STEP_SECONDS);
    remaining -= step;
    simulatedOffsetSeconds += step;

    // 1. Economía (visitas, entradas y capturas con Safari Balls)
    const eco = processEconomyTick(state, step, rng);
    state = eco.state;
    moneyEarned += eco.moneyEarned;
    entryFeesEarned += eco.entryFeesEarned;
    visitorsCount += eco.visitorsCount;
    specialPointsEarned += eco.specialPointsEarned;
    if (eco.visitorCaptures.length > 0) {
      visitorCaptures.push(...eco.visitorCaptures);
      const freedHabitats = Array.from(new Set(eco.visitorCaptures.map((c) => c.habitatId)));
      state = drainPendingAutoReleaseToHabitats(state, freedHabitats);
    }
    if (eco.visitorReports.length > 0) {
      visitorReports.push(...eco.visitorReports);
    }

    // 2. Recarga de pases de expedición inicial
    state = processExpeditionPassTick(state, step);

    // 3. Cría en Zona de Cría por especie
    const breeding = processBreedingTick(state, step, rng);
    state = breeding.state;
    if (breeding.eggsCreated.length > 0) {
      eggsCreated.push(...breeding.eggsCreated);
    }

    // 4. Incubadoras y eclosión (con enrutamiento automático / autoRelease protegido)
    const incubation = processIncubationTick(state, step, rng);
    state = incubation.state;
    if (incubation.hatched.length > 0) {
      hatched.push(...incubation.hatched);
    }

    // 5. Subida orgánica de nivel con curva progresiva y evoluciones
    const stepHour = new Date(simStartMs + simulatedOffsetSeconds * 1000).getHours();
    const evo = processLevelingAndEvolutionTick(state, step, rng, stepHour);
    state = evo.state;
    if (evo.evolved.length > 0) {
      evolved.push(...evo.evolved);
    }
    for (const uid of evo.pendingEvolutionUids) {
      pendingEvolutionSet.add(uid);
    }

    // 6. Entrenamiento pasivo de EVs (`2` plazas, ~10,5 EVs/h sin XP)
    const evTick = processTrainingEvTick(state, step);
    state = evTick.state;

    // 7. Recuperación pasiva de combate (10 % cada 6 min, KO = 60 min; pausada en Gimnasio activo)
    state = processBattleRecoveryTick(state, step);
  }

  return {
    state,
    elapsedSeconds,
    wasClamped,
    moneyEarned,
    entryFeesEarned,
    visitorsCount,
    specialPointsEarned,
    eggsCreated,
    visitorCaptures,
    visitorReports,
    hatched,
    evolved,
    pendingEvolutionUids: Array.from(pendingEvolutionSet),
    plotsMaturedCount: 0,
  };
}
