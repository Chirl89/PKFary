import { describe, expect, it } from 'vitest';
import {
  advanceExpeditionEncounter,
  assignGroupToBreedingZone,
  assignPokemonToBreedingZone,
  assignPokemonToLevelTraining,
  calculateCaptureChance,
  calculateFleeChance,
  completeTutorial,
  createSeededRng,
  DITTO_SPECIES_ID,
  getActiveTutorialStep,
  getNextHabitatUnlockCost,
  getRegionCurrentChallenge,
  getWeakStarterSpeciesId,
  grantTutorialDitto,
  isTutorialActive,
  markTutorialStarterMovesReviewed,
  performSafariAction,
  processLevelingAndEvolutionTick,
  reconcileTutorialState,
  removePokemonFromTraining,
  simulateTick,
  skipTutorial,
  startExpedition,
  TUTORIAL_CATERPIE_SPECIES_ID,
  TUTORIAL_EXPEDITION_ZONE_ID,
  TUTORIAL_STARTER_BOOST_LEVEL,
  unlockHabitat,
} from '../../src/engine';
import { addPokemonToBattleTeam } from '../../src/engine/teamEngine';
import { createStarterSaveState } from '../../src/store/gameStore';

describe('Tutorial Guiado HGSS (Paso 88.0)', () => {
  it('inicia nueva partida sin hábitats abiertos, sin Ditto y con XP congeladas durante el tutorial', () => {
    const rng = createSeededRng(202601);
    const state = createStarterSaveState(4, rng); // Charmander

    expect(state.starterSpeciesId).toBe(4);
    expect(isTutorialActive(state)).toBe(true);
    expect(getActiveTutorialStep(state)).toBe('train_starter');
    expect(state.pokemon).toHaveLength(1);
    expect(state.pokemon[0].speciesId).toBe(4);
    expect(state.pokemon[0].level).toBe(5);
    expect(state.pokemon.some((p) => p.speciesId === DITTO_SPECIES_ID)).toBe(false);
    expect(Object.values(state.habitats).filter((h) => h.unlocked)).toHaveLength(0);
    // El primer hábitat desbloqueado es gratis (0 ₽)
    expect(getNextHabitatUnlockCost(state)).toBe(0);

    // Poner en entrenamiento y avanzar horas no da XP mientras dure el tutorial
    const trained = assignPokemonToLevelTraining(state, state.pokemon[0].uid);
    expect(trained.ok).toBe(true);
    if (!trained.ok) return;
    const afterTick = processLevelingAndEvolutionTick(trained.state, 36_000);
    expect(afterTick.state.pokemon[0].level).toBe(5);
    expect(afterTick.state.pokemon[0].xpProgress ?? 0).toBe(0);

    // El reloj completo del Safari (`simulateTick`) también queda congelado durante el tutorial
    const afterSim = simulateTick(trained.state, 7_200, rng);
    expect(afterSim.elapsedSeconds).toBe(0);
    expect(afterSim.eggsCreated).toHaveLength(0);
    expect(afterSim.hatched).toHaveLength(0);
    expect(afterSim.evolved).toHaveLength(0);
    expect(afterSim.state.pokemon[0].level).toBe(5);
  });

  it('recorre el flujo completo scriptado: entrenar -> 2 Caterpie ♂+♀ -> Bicho 0 ₽ -> cría (salto Nv. 12) -> equipo+ataques -> rival débil -> Ditto -> fin', () => {
    const rng = createSeededRng(202602);
    let state = createStarterSaveState(7, rng); // Squirtle
    const starterUid = state.pokemon[0].uid;

    // Paso 1: Entrenar inicial -> avanza a expedition_caterpies
    const trainRes = assignPokemonToLevelTraining(state, starterUid);
    expect(trainRes.ok).toBe(true);
    if (!trainRes.ok) return;
    state = reconcileTutorialState(trainRes.state);
    expect(getActiveTutorialStep(state)).toBe('expedition_caterpies');

    // Paso 2: Primera expedición en Bosque Verde garantiza Caterpie ♂ y luego ♀ (100% cap / 0% huida)
    const expStart = startExpedition(state, TUTORIAL_EXPEDITION_ZONE_ID, rng, {
      useFreePass: true,
    });
    expect(expStart.ok).toBe(true);
    if (!expStart.ok) return;
    state = expStart.state;
    let session = expStart.session;

    expect(session.currentEncounter?.speciesId).toBe(TUTORIAL_CATERPIE_SPECIES_ID);
    expect(session.currentEncounter?.gender).toBe('M');
    expect(session.currentEncounter?.tutorialGuaranteed).toBe(true);
    expect(calculateCaptureChance(session.currentEncounter!)).toBe(1);
    expect(calculateFleeChance(session.currentEncounter!)).toBe(0);

    const catch1 = performSafariAction(state, session, 'throw_ball', { rng });
    expect(catch1.ok).toBe(true);
    if (!catch1.ok) return;
    state = reconcileTutorialState(catch1.state);
    session = catch1.session;
    expect(getActiveTutorialStep(state)).toBe('expedition_caterpies');

    session = advanceExpeditionEncounter(session, rng, state);
    expect(session.currentEncounter?.speciesId).toBe(TUTORIAL_CATERPIE_SPECIES_ID);
    expect(session.currentEncounter?.gender).toBe('F');
    expect(session.currentEncounter?.tutorialGuaranteed).toBe(true);

    const catch2 = performSafariAction(state, session, 'throw_ball', { rng });
    expect(catch2.ok).toBe(true);
    if (!catch2.ok) return;
    state = reconcileTutorialState(catch2.state);
    expect(getActiveTutorialStep(state)).toBe('unlock_bug_habitat');

    // Paso 3: Desbloquear Hábitat Bicho gratis (0 ₽)
    const moneyBefore = state.money;
    const unlockRes = unlockHabitat(state, 'bicho');
    expect(unlockRes.ok).toBe(true);
    if (!unlockRes.ok) return;
    state = reconcileTutorialState(unlockRes.state);
    expect(state.money).toBe(moneyBefore);
    expect(getActiveTutorialStep(state)).toBe('breed_caterpies');

    // Paso 4: Poner la pareja Caterpie ♂ + ♀ en Zona de Cría -> inicial salta a Nv. 12
    const bugZoneId = state.habitats.bicho.breedingZones![0].id;
    const caterpieM = state.pokemon.find(
      (p) => p.speciesId === TUTORIAL_CATERPIE_SPECIES_ID && p.gender === 'M',
    )!;
    const caterpieF = state.pokemon.find(
      (p) => p.speciesId === TUTORIAL_CATERPIE_SPECIES_ID && p.gender === 'F',
    )!;

    const groupRes = assignGroupToBreedingZone(state, 'bicho', bugZoneId, 12);
    expect(groupRes.ok).toBe(true);
    if (!groupRes.ok) return;
    state = groupRes.state;

    const assign1 = assignPokemonToBreedingZone(state, 'bicho', bugZoneId, caterpieM.uid, 'breeder');
    expect(assign1.ok).toBe(true);
    if (!assign1.ok) return;
    state = reconcileTutorialState(assign1.state);
    expect(getActiveTutorialStep(state)).toBe('breed_caterpies');

    const assign2 = assignPokemonToBreedingZone(state, 'bicho', bugZoneId, caterpieF.uid, 'breeder');
    expect(assign2.ok).toBe(true);
    if (!assign2.ok) return;
    state = reconcileTutorialState(assign2.state);
    expect(getActiveTutorialStep(state)).toBe('retrieve_starter');

    const boostedStarter = state.pokemon.find((p) => p.uid === starterUid)!;
    expect(boostedStarter.level).toBe(TUTORIAL_STARTER_BOOST_LEVEL);
    expect((boostedStarter.moves ?? []).length).toBeGreaterThanOrEqual(4);

    // Paso 5: Retirar de entrenamiento, añadir al Equipo y confirmar revisión de ataques
    const remRes = removePokemonFromTraining(state, starterUid);
    expect(remRes.ok).toBe(true);
    if (!remRes.ok) return;
    state = reconcileTutorialState(remRes.state);

    const teamRes = addPokemonToBattleTeam(state, starterUid);
    expect(teamRes.ok).toBe(true);
    if (!teamRes.ok) return;
    state = reconcileTutorialState(teamRes.state);
    expect(getActiveTutorialStep(state)).toBe('retrieve_starter');

    state = markTutorialStarterMovesReviewed(state);
    expect(getActiveTutorialStep(state)).toBe('first_battle');

    // Paso 6: Primer entrenador rival usa el inicial débil frente a Squirtle -> Charmander (#4)
    const challenge = getRegionCurrentChallenge(state, 'kanto');
    expect(challenge.kind).toBe('intro');
    expect(challenge.battles[0].team[0].speciesId).toBe(getWeakStarterSpeciesId(7));
    expect(challenge.battles[0].team[0].speciesId).toBe(4);

    // Simular victoria en intro #1 -> avanza a ditto_reward
    state = reconcileTutorialState({
      ...state,
      leagueProgress: {
        byRegion: {
          kanto: {
            introClearedCount: 1,
            badgesEarned: 0,
            routeBattlesCleared: 0,
            championCleared: false,
            rematchClears: 0,
          },
        },
        activeGauntlet: null,
      },
    });
    expect(getActiveTutorialStep(state)).toBe('ditto_reward');

    // Paso 7: Recibir a Ditto único -> avanza a evolution_stones
    state = grantTutorialDitto(state, rng);
    expect(state.pokemon.filter((p) => p.speciesId === DITTO_SPECIES_ID)).toHaveLength(1);
    expect(state.discoveredSpeciesIds).toContain(DITTO_SPECIES_ID);
    expect(getActiveTutorialStep(state)).toBe('evolution_stones');

    // Paso 8: Completar tutorial -> XP desbloqueadas
    state = completeTutorial(state, rng);
    expect(isTutorialActive(state)).toBe(false);
    expect(getActiveTutorialStep(state)).toBeNull();
  });

  it('omitir tutorial entrega a Ditto automáticamente y no deja soft-lock', () => {
    const rng = createSeededRng(202603);
    const fresh = createStarterSaveState(1, rng);
    expect(fresh.pokemon.some((p) => p.speciesId === DITTO_SPECIES_ID)).toBe(false);

    const skipped = skipTutorial(fresh, rng);
    expect(isTutorialActive(skipped)).toBe(false);
    expect(skipped.tutorial?.completed).toBe(true);
    expect(skipped.tutorial?.skipped).toBe(true);
    expect(skipped.pokemon.filter((p) => p.speciesId === DITTO_SPECIES_ID)).toHaveLength(1);
    expect(skipped.discoveredSpeciesIds).toContain(DITTO_SPECIES_ID);
    expect(getNextHabitatUnlockCost(skipped)).toBe(0);
  });
});
