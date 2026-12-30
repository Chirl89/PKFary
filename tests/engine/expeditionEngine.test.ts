import { describe, expect, it } from 'vitest';
import { EXPEDITION_ZONES, getExpeditionZonesByRegion } from '../../src/data/expeditions';
import {
  areRegionLegendariesUnlocked,
  getRegionDexProgress,
  getRegionSpecies,
  getSpeciesRegionId,
  isRegionUnlocked,
  REGIONS,
} from '../../src/data/regions';
import { getSpeciesById, SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  advanceExpeditionEncounter,
  assignPokemonToHabitat,
  calculateCaptureChance,
  calculateFleeChance,
  canStartExpedition,
  createPokemonInstance,
  createSeededRng,
  DITTO_SPECIES_ID,
  EXPEDITION_ENCOUNTERS_PER_RUN,
  EXPEDITION_SAFARI_BALLS,
  findMateSearchInfoForGroup,
  generateWildEncounter,
  getLockedHabitatCompatibleStats,
  getPokemonGroupId,
  getSeenSpeciesSet,
  getZoneBucketProbabilities,
  getZoneEncounterPool,
  isWildEligibleInOwnRegion,
  LEGENDARY_RADAR_PE_COST,
  markSpeciesSeen,
  MATE_SEARCH_PE_COST,
  performSafariAction,
  processEconomyTick,
  releasePokemon,
  startExpedition,
  unlockHabitat,
  upgradeHabitat,
  VISITOR_CAPTURE_THRESHOLD,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('ExpeditionEngine por Región y Zonas Icónicas, Legendarios Únicos y Mejoras (Pasos 11 y 13)', () => {
  it('cubre las 1.052 especies en 72 zonas icónicas (8 por región) sin soft-locks ni IDs fuera de región', () => {
    expect(REGIONS).toHaveLength(9);
    expect(EXPEDITION_ZONES).toHaveLength(72);

    // Todas las expediciones ofrecen exactamente 10 Safari Balls y 6 encuentros
    for (const zone of EXPEDITION_ZONES) {
      expect(zone.safariBalls).toBe(EXPEDITION_SAFARI_BALLS);
      expect(zone.encountersPerRun).toBe(EXPEDITION_ENCOUNTERS_PER_RUN);
    }

    // Verificar que cada especie del catálogo pertenece a exactamente 1 región
    const totalInRegions = REGIONS.reduce(
      (acc, r) => acc + getRegionSpecies(r.id).length,
      0,
    );
    expect(totalInRegions).toBe(SPECIES_LIST.length);

    // Simular progresión región por región: Ditto (#132) se entrega al iniciar partida,
    // y el resto se obtiene mediante expediciones + evoluciones alcanzables.
    const obtainableIds = new Set<number>([DITTO_SPECIES_ID]);

    for (const region of REGIONS) {
      const zones = getExpeditionZonesByRegion(region.id);
      expect(zones).toHaveLength(8);
      for (const zone of zones) {
        const pool = getZoneEncounterPool(zone);
        expect(pool.all.length, `Zona vacía: ${zone.id}`).toBeGreaterThan(0);
        for (const sp of pool.all) {
          expect(getSpeciesRegionId(sp), `${sp.name} fuera de ${region.id} en ${zone.id}`).toBe(
            region.id,
          );
          expect(
            isWildEligibleInOwnRegion(sp),
            `${sp.name} no elegible salvaje en ${zone.id}`,
          ).toBe(true);
          obtainableIds.add(sp.id);
        }
      }

      // Cierre transitivo por evoluciones alcanzables (y bebés vía cría de etapa final)
      let added = true;
      while (added) {
        added = false;
        for (const sp of SPECIES_LIST) {
          if (!obtainableIds.has(sp.id)) continue;
          for (const evo of sp.evolvesTo) {
            if (!obtainableIds.has(evo.id)) {
              obtainableIds.add(evo.id);
              added = true;
            }
          }
        }
      }

      // Al terminar esta región, el 100 % de la Pokédex de esta región debe ser alcanzable (cero soft-locks)
      const regionSpecies = getRegionSpecies(region.id);
      const missing = regionSpecies.filter((sp) => !obtainableIds.has(sp.id));
      expect(
        missing.map((m) => `${m.id}:${m.name}`),
        `Soft-lock en región ${region.name}`,
      ).toEqual([]);
    }

    expect(obtainableIds.size).toBe(SPECIES_LIST.length);
  });

  it('desbloquea cada región únicamente al completar el 100 % de la Pokédex de la región anterior (Legendarios incluidos)', () => {
    const initial = createInitialSaveState();

    // Kanto siempre desbloqueada; Johto bloqueada al principio
    expect(isRegionUnlocked('kanto', initial.discoveredSpeciesIds)).toBe(true);
    expect(isRegionUnlocked('johto', initial.discoveredSpeciesIds)).toBe(false);
    expect(canStartExpedition({ ...initial, money: 5000 }, 'johto-bosque-encinar').ok).toBe(false);

    // Todas las especies de Kanto MENOS Mew (#151) -> Johto sigue bloqueada
    const kantoIds = getRegionSpecies('kanto').map((s) => s.id);
    const kantoWithoutMew = kantoIds.filter((id) => id !== 151);
    expect(getRegionDexProgress('kanto', kantoWithoutMew).completed).toBe(false);
    expect(isRegionUnlocked('johto', kantoWithoutMew)).toBe(false);

    // Al añadir Mew (#151) -> Kanto 100 % -> Johto desbloqueada, Hoenn sigue bloqueada
    expect(getRegionDexProgress('kanto', kantoIds).completed).toBe(true);
    expect(isRegionUnlocked('johto', kantoIds)).toBe(true);
    expect(isRegionUnlocked('hoenn', kantoIds)).toBe(false);

    const stateReadyForJohto: SaveState = {
      ...initial,
      money: 5000,
      discoveredSpeciesIds: kantoIds,
      leagueProgress: {
        byRegion: {
          kanto: {
            introClearedCount: 2,
            badgesEarned: 8,
            routeBattlesCleared: 0,
            championCleared: true,
            rematchClears: 0,
          },
        },
        activeGauntlet: null,
      },
    };
    expect(canStartExpedition(stateReadyForJohto, 'johto-bosque-encinar').ok).toBe(true);
  });

  it('prioriza Legendarios nuevos en expedición, los re-habilita al completar el área y los hace capturables en hábitat', () => {
    const rng = createSeededRng(1101);
    const torreMansion = EXPEDITION_ZONES.find((z) => z.id === 'kanto-torre-pokemon')!;
    const cuevaCeleste = EXPEDITION_ZONES.find((z) => z.id === 'kanto-cueva-celeste')!;
    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;

    // Mew (#151) en Torre Pokémon y Mansión, Mewtwo (#150) en Cueva Celeste, Zapdos (#145) en Central de Energía
    expect(getZoneEncounterPool(torreMansion).legendaries.some((s) => s.id === 151)).toBe(true);
    expect(getZoneEncounterPool(cuevaCeleste).legendaries.some((s) => s.id === 150)).toBe(true);
    expect(getZoneEncounterPool(centralEnergia).legendaries.some((s) => s.id === 145)).toBe(true);

    // En una zona con 1 solo Legendario (Mew), una vez completados los no-legendarios de Kanto,
    // si ya se capturó Mew y no queda otro nuevo, vuelve a estar disponible
    const kantoNonLegIds = getRegionSpecies('kanto')
      .filter((s) => !s.isLegendary)
      .map((s) => s.id);
    const afterMewPool = getZoneEncounterPool(torreMansion, [...kantoNonLegIds, 151]);
    expect(afterMewPool.legendaries.some((s) => s.id === 151)).toBe(true);

    // En una zona con múltiples Legendarios, al capturar uno (tras completar no-legendarios de su región)
    // se priorizan los todavía no capturados
    const multiLegZone = EXPEDITION_ZONES.find(
      (z) => getZoneEncounterPool(z).legendaries.length >= 2,
    );
    if (multiLegZone) {
      const regionNonLegIds = getRegionSpecies(multiLegZone.regionId)
        .filter((s) => !s.isLegendary)
        .map((s) => s.id);
      const allZoneLegs = getZoneEncounterPool(multiLegZone).legendaries;
      const firstLegId = allZoneLegs[0].id;
      const partialPool = getZoneEncounterPool(multiLegZone, [...regionNonLegIds, firstLegId]);
      expect(partialPool.legendaries.some((s) => s.id === firstLegId)).toBe(false);
      expect(partialPool.legendaries.length).toBe(allZoneLegs.length - 1);

      // Al capturar TODOS los Legendarios de esa zona, vuelven a estar disponibles todos
      const allDiscoveredPool = getZoneEncounterPool(multiLegZone, [
        ...regionNonLegIds,
        ...allZoneLegs.map((s) => s.id),
      ]);
      expect(allDiscoveredPool.legendaries.length).toBe(allZoneLegs.length);
    }

    // Radar Legendario cuesta 10 PE (requiere los 146 no-legendarios de Kanto)
    const poorPeState: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      specialPoints: LEGENDARY_RADAR_PE_COST - 1,
      discoveredSpeciesIds: kantoNonLegIds,
    };
    expect(
      canStartExpedition(poorPeState, 'kanto-cueva-celeste', { useLegendaryRadar: true }).ok,
    ).toBe(false);

    const richPeState: SaveState = {
      ...poorPeState,
      specialPoints: LEGENDARY_RADAR_PE_COST + 5,
    };
    const started = startExpedition(richPeState, 'kanto-cueva-celeste', rng, {
      useLegendaryRadar: true,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.state.specialPoints).toBe(5);
    expect(started.session.legendaryRadarActive).toBe(true);

    // Legendarios SÍ son capturables en hábitat por visitantes (con 14 % por Safari Ball)
    let habitatState: SaveState = {
      ...createInitialSaveState(),
      money: 50_000,
      satisfaction: 90,
    };
    const unlockedPsi = unlockHabitat(habitatState, 'psiquico');
    expect(unlockedPsi.ok).toBe(true);
    if (!unlockedPsi.ok) return;
    habitatState = unlockedPsi.state;

    const mew = createPokemonInstance({ speciesId: 151, uid: 'mew_1', level: 50 }, rng);
    habitatState = { ...habitatState, pokemon: [mew] };
    const placed = assignPokemonToHabitat(habitatState, 'mew_1', 'psiquico');
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;

    const ecoAfter = processEconomyTick(
      placed.state,
      VISITOR_CAPTURE_THRESHOLD * 5,
      { next: () => 0.05 }, // < 0.14 captura garantizada
    );
    expect(ecoAfter.visitorCaptures).toHaveLength(1);
    expect(ecoAfter.visitorCaptures[0].speciesId).toBe(151);
    expect(ecoAfter.state.habitats.psiquico.pokemonUids).toHaveLength(0);
    expect(ecoAfter.specialPointsEarned).toBeGreaterThanOrEqual(10);
  });

  it('ejecuta el bucle clásico Safari (Cebo, Lodo, Safari Ball y Huir) y enruta capturas al PC', () => {
    const rng = createSeededRng(2026);
    const state: SaveState = {
      ...createInitialSaveState(),
      money: 1000,
    };

    const started = startExpedition(state, 'kanto-bosque-verde', rng);
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    const initialEncounter = started.session.currentEncounter!;
    const baseCatch = calculateCaptureChance(initialEncounter);
    const baseFlee = calculateFleeChance(initialEncounter);

    // Cebo baja captura y baja huida
    const afterBait = performSafariAction(
      started.state,
      started.session,
      'throw_bait',
      { rng: createSeededRng(10) },
    );
    expect(afterBait.ok).toBe(true);
    if (afterBait.ok && afterBait.session.currentEncounter?.status === 'active') {
      expect(calculateCaptureChance(afterBait.session.currentEncounter)).toBeLessThan(
        baseCatch,
      );
      expect(calculateFleeChance(afterBait.session.currentEncounter)).toBeLessThan(
        baseFlee,
      );
    }

    // Lodo sube captura y sube huida
    const bosqueVerde = EXPEDITION_ZONES.find((z) => z.id === 'kanto-bosque-verde')!;
    const freshEncounter = generateWildEncounter(bosqueVerde, createSeededRng(55));
    const mudSession = { ...started.session, currentEncounter: freshEncounter };
    const afterMud = performSafariAction(started.state, mudSession, 'throw_mud', {
      rng: { next: () => 0.99 },
    });
    expect(afterMud.ok).toBe(true);
    if (afterMud.ok && afterMud.session.currentEncounter) {
      expect(calculateCaptureChance(afterMud.session.currentEncounter)).toBeGreaterThan(
        calculateCaptureChance(freshEncounter),
      );
    }

    // Captura garantizada (rng = 0.0) descuenta 1 Safari Ball y envía directo al PC
    const catchRes = performSafariAction(started.state, mudSession, 'throw_ball', {
      rng: { next: () => 0.0 },
    });
    expect(catchRes.ok).toBe(true);
    if (!catchRes.ok) return;
    expect(catchRes.caughtOutcome).toBe('pc');
    expect(catchRes.session.ballsRemaining).toBe(mudSession.ballsRemaining - 1);
    expect(catchRes.state.pokemon.some((p) => p.uid === freshEncounter.uid && p.location === 'pc')).toBe(
      true,
    );

    // Avanzar encuentro pasa al siguiente Pokémon y verifica solape natural de Pikachu (#25) en Bosque Verde y Central de Energía
    const nextSession = advanceExpeditionEncounter(catchRes.session, rng, catchRes.state);
    expect(nextSession.currentEncounter).not.toBeNull();
    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;
    expect(getZoneEncounterPool(bosqueVerde).all.some((s) => s.id === 25)).toBe(true);
    expect(getZoneEncounterPool(centralEnergia).all.some((s) => s.id === 25)).toBe(true);
    expect(getSpeciesById(25)?.name).toBe('Pikachu');
  });

  it('registra especies vistas en seenSpeciesIds sin desbloquear regiones ni bloquear Legendarios', () => {
    const rng = createSeededRng(77);
    const initial: SaveState = { ...createInitialSaveState(), money: 500 };

    const started = startExpedition(initial, 'kanto-bosque-verde', rng);
    expect(started.ok).toBe(true);
    if (!started.ok || !started.session.currentEncounter) return;

    const firstId = started.session.currentEncounter.speciesId;
    const seenSet = getSeenSpeciesSet(started.state);
    expect(seenSet.has(firstId)).toBe(true);
    expect(started.state.discoveredSpeciesIds.includes(firstId)).toBe(false);

    // Marcar como visto a Zapdos (#145) no lo elimina del pool de Legendarios una vez desbloqueados
    const kantoNonLegIds = getRegionSpecies('kanto')
      .filter((s) => !s.isLegendary)
      .map((s) => s.id);
    const withSeenZapdos = markSpeciesSeen(
      { ...started.state, discoveredSpeciesIds: kantoNonLegIds },
      145,
    );
    expect(getSeenSpeciesSet(withSeenZapdos).has(145)).toBe(true);
    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;
    expect(
      getZoneEncounterPool(centralEnergia, withSeenZapdos.discoveredSpeciesIds).legendaries.some(
        (sp) => sp.id === 145,
      ),
    ).toBe(true);
  });

  it('bloquea Legendarios y Radar en una región hasta capturar todos sus Pokémon no legendarios (146 en Kanto)', () => {
    const kantoNonLegIds = getRegionSpecies('kanto')
      .filter((s) => !s.isLegendary)
      .map((s) => s.id);
    expect(kantoNonLegIds).toHaveLength(146);

    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;
    const missingOneNonLeg = kantoNonLegIds.slice(0, -1); // 145/146

    // Con 145/146 (aunque se haya capturado ya algún Legendario previamente): siguen bloqueados
    const progressLocked = getRegionDexProgress('kanto', [...missingOneNonLeg, 145]);
    expect(progressLocked.total).toBe(151);
    expect(progressLocked.nonLegendaryTotal).toBe(146);
    expect(progressLocked.nonLegendaryDiscovered).toBe(145);
    expect(progressLocked.legendariesUnlocked).toBe(false);
    expect(areRegionLegendariesUnlocked('kanto', missingOneNonLeg)).toBe(false);

    const lockedPool = getZoneEncounterPool(centralEnergia, missingOneNonLeg);
    expect(lockedPool.legendaries).toHaveLength(0);
    expect(lockedPool.all.some((sp) => sp.isLegendary)).toBe(false);

    // El Radar Legendario también queda bloqueado con 145/146
    const lockedState: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      specialPoints: LEGENDARY_RADAR_PE_COST + 10,
      discoveredSpeciesIds: missingOneNonLeg,
    };
    const radarDenied = canStartExpedition(lockedState, 'kanto-central-energia', {
      useLegendaryRadar: true,
    });
    expect(radarDenied.ok).toBe(false);

    // Ningún encuentro generado con 145/146 puede ser Legendario
    const rng = createSeededRng(3301);
    for (let i = 0; i < 200; i += 1) {
      const enc = generateWildEncounter(centralEnergia, rng, {
        discoveredSpeciesIds: missingOneNonLeg,
        legendaryRadarActive: true,
      });
      expect(getSpeciesById(enc.speciesId)?.isLegendary).toBe(false);
    }

    // Al completar los 146/146 no-legendarios de Kanto: Zapdos aparece y Radar se habilita
    const progressUnlocked = getRegionDexProgress('kanto', kantoNonLegIds);
    expect(progressUnlocked.legendariesUnlocked).toBe(true);
    const unlockedPool = getZoneEncounterPool(centralEnergia, kantoNonLegIds);
    expect(unlockedPool.legendaries.some((sp) => sp.id === 145)).toBe(true);

    const unlockedState: SaveState = {
      ...lockedState,
      discoveredSpeciesIds: kantoNonLegIds,
    };
    expect(
      canStartExpedition(unlockedState, 'kanto-central-energia', {
        useLegendaryRadar: true,
      }).ok,
    ).toBe(true);

    // Ninguna de las 72 zonas queda vacía antes de desbloquear Legendarios
    for (const zone of EXPEDITION_ZONES) {
      const poolWithoutLegs = getZoneEncounterPool(zone, []);
      expect(poolWithoutLegs.all.length, `Zona vacía sin Legendarios: ${zone.id}`).toBeGreaterThan(
        0,
      );
      expect(poolWithoutLegs.legendaries).toHaveLength(0);
    }
  });

  it('permite mejorar hábitats desbloqueados ampliando capacidad hasta 100', () => {
    let state: SaveState = { ...createInitialSaveState(), money: 2_000_000 };
    for (let targetLevel = 2; targetLevel <= 10; targetLevel += 1) {
      const up = upgradeHabitat(state, 'bicho');
      expect(up.ok).toBe(true);
      if (!up.ok) return;
      state = up.state;
      expect(state.habitats.bicho.level).toBe(targetLevel);
    }
    expect(state.habitats.bicho.capacity).toBe(100);
    expect(upgradeHabitat(state, 'bicho').ok).toBe(false);
  });

  it('guarda capturedZoneId al capturar y resuelve zona de búsqueda de pareja con impulso PE', () => {
    const rng = createSeededRng(101);
    const baseState: SaveState = {
      ...createInitialSaveState(),
      money: 5_000,
      specialPoints: 20,
      starterExpeditionPasses: 0,
    };

    // 1. Capturar en kanto-central-energia guarda capturedZoneId
    const started = startExpedition(baseState, 'kanto-central-energia', rng, {
      useFreePass: false,
    });
    expect(started.ok).toBe(true);
    if (!started.ok || !started.session.currentEncounter) return;

    const catchRes = performSafariAction(started.state, started.session, 'throw_ball', {
      rng: { next: () => 0.0 },
    });
    expect(catchRes.ok).toBe(true);
    if (!catchRes.ok) return;
    const captured = catchRes.state.pokemon.find(
      (p) => p.uid === started.session.currentEncounter?.uid,
    );
    expect(captured?.capturedZoneId).toBe('kanto-central-energia');

    // 2. findMateSearchInfoForGroup prioriza capturedZoneId del ejemplar poseído (Pikachu #25 -> Raichu #26 en Central de Energía)
    const pikachuMale = createPokemonInstance({
      speciesId: 25,
      level: 10,
      gender: 'M',
      location: 'pc',
      habitatId: null,
    });
    pikachuMale.capturedZoneId = 'kanto-central-energia';

    const stateWithOnePikachu: SaveState = {
      ...baseState,
      pokemon: [pikachuMale],
    };
    const infoOrigin = findMateSearchInfoForGroup(
      stateWithOnePikachu,
      getPokemonGroupId(pikachuMale),
    );
    expect(infoOrigin).not.toBeNull();
    expect(infoOrigin?.zone.id).toBe('kanto-central-energia');
    expect(infoOrigin?.isCapturedOriginZone).toBe(true);
    expect(infoOrigin?.missingGender).toBe('F');
    expect(infoOrigin?.targetWildSpeciesIds).toContain(25);

    // 3. Fallback sin capturedZoneId (ej. Butterfree #12 sin pareja) encuentra Bosque Verde
    const butterfreeFemale = createPokemonInstance({
      speciesId: 12,
      level: 15,
      gender: 'F',
      location: 'pc',
      habitatId: null,
    });
    const stateButterfreeOnlyF: SaveState = {
      ...baseState,
      pokemon: [butterfreeFemale],
    };
    const infoFallback = findMateSearchInfoForGroup(stateButterfreeOnlyF, 12);
    expect(infoFallback).not.toBeNull();
    expect(infoFallback?.zone.id).toBe('kanto-bosque-verde');
    expect(infoFallback?.isCapturedOriginZone).toBe(false);
    expect(infoFallback?.missingGender).toBe('M');
    expect(infoFallback?.targetWildSpeciesIds).toContain(10);

    // 4. Con pareja completa, Ditto o Legendario devuelve null
    const butterfreeMale = createPokemonInstance({
      speciesId: 12,
      level: 15,
      gender: 'M',
      location: 'pc',
      habitatId: null,
    });
    const ditto = createPokemonInstance({
      speciesId: 132,
      level: 10,
      location: 'pc',
      habitatId: null,
    });
    const zapdos = createPokemonInstance({
      speciesId: 145,
      level: 50,
      location: 'pc',
      habitatId: null,
    });
    const statePairedAndSpecial: SaveState = {
      ...baseState,
      pokemon: [butterfreeFemale, butterfreeMale, ditto, zapdos],
    };
    expect(findMateSearchInfoForGroup(statePairedAndSpecial, 12)).toBeNull();
    expect(findMateSearchInfoForGroup(statePairedAndSpecial, 132)).toBeNull();
    expect(findMateSearchInfoForGroup(statePairedAndSpecial, 145)).toBeNull();

    // 5. Cebo de Pareja valida y descuenta MATE_SEARCH_PE_COST (5 PE)
    const noPeState: SaveState = { ...stateButterfreeOnlyF, specialPoints: 0 };
    const denied = canStartExpedition(noPeState, 'kanto-bosque-verde', {
      useFreePass: false,
      mateSearchBoost: {
        targetSpeciesIds: [10],
        targetGender: 'M',
        groupSpeciesId: 12,
      },
    });
    expect(denied.ok).toBe(false);

    const boostedStart = startExpedition(
      stateButterfreeOnlyF,
      'kanto-bosque-verde',
      createSeededRng(42),
      {
        useFreePass: false,
        mateSearchBoost: {
          targetSpeciesIds: [10],
          targetGender: 'M',
          groupSpeciesId: 12,
        },
      },
    );
    expect(boostedStart.ok).toBe(true);
    if (!boostedStart.ok) return;
    expect(boostedStart.state.specialPoints).toBe(
      stateButterfreeOnlyF.specialPoints - MATE_SEARCH_PE_COST,
    );
    expect(boostedStart.session.mateSearchBoost?.targetGender).toBe('M');

    // 6. Verificación estadística determinista del sesgo de especie (45 %) y género contrario (85 %)
    const bosqueVerde = EXPEDITION_ZONES.find((z) => z.id === 'kanto-bosque-verde')!;
    const sampleRng = createSeededRng(2026);
    let caterpieCount = 0;
    let caterpieMaleCount = 0;
    const samples = 600;
    for (let i = 0; i < samples; i += 1) {
      const enc = generateWildEncounter(bosqueVerde, sampleRng, {
        mateSearchBoost: {
          targetSpeciesIds: [10],
          targetGender: 'M',
          groupSpeciesId: 12,
        },
      });
      if (enc.speciesId === 10) {
        caterpieCount += 1;
        if (enc.gender === 'M') caterpieMaleCount += 1;
      }
    }
    expect(caterpieCount / samples).toBeGreaterThan(0.35);
    expect(caterpieMaleCount / caterpieCount).toBeGreaterThan(0.75);
  });

  it('calcula especies compatibles y urgentes en hábitats sin desbloquear', () => {
    const base = createInitialSaveState(); // Solo 'bicho' está desbloqueado
    const butterfree1 = createPokemonInstance({
      speciesId: 12, // Bicho / Volador (ya tiene Bicho desbloqueado -> compatible con Volador, NO urgente)
      level: 14,
      location: 'pc',
      habitatId: null,
    });
    const butterfree2 = createPokemonInstance({
      speciesId: 12, // Duplicado de la misma especie -> no debe contar doble
      level: 12,
      location: 'pc',
      habitatId: null,
    });
    const pidgey = createPokemonInstance({
      speciesId: 16, // Normal / Volador (ni Normal ni Volador desbloqueados -> urgente)
      level: 8,
      location: 'pc',
      habitatId: null,
    });
    const pikachu = createPokemonInstance({
      speciesId: 25, // Eléctrico -> urgente para Eléctrico, 0 para Volador
      level: 10,
      location: 'pc',
      habitatId: null,
    });

    const state: SaveState = {
      ...base,
      pokemon: [butterfree1, butterfree2, pidgey, pikachu],
    };

    const voladorStats = getLockedHabitatCompatibleStats(state, 'volador');
    expect(voladorStats.compatibleSpeciesIds).toEqual([12, 16]);
    expect(voladorStats.urgentSpeciesIds).toEqual([16]);

    const electricoStats = getLockedHabitatCompatibleStats(state, 'electrico');
    expect(electricoStats.compatibleSpeciesIds).toEqual([25]);
    expect(electricoStats.urgentSpeciesIds).toEqual([25]);

    const fuegoStats = getLockedHabitatCompatibleStats(state, 'fuego');
    expect(fuegoStats.compatibleSpeciesIds).toEqual([]);
    expect(fuegoStats.urgentSpeciesIds).toEqual([]);
  });

  it('clasifica rarezas de expedición por etapa final (Weedle común vs Bulbasaur raro) y blinda Ditto único', () => {
    const bosqueVerde = EXPEDITION_ZONES.find((z) => z.id === 'kanto-bosque-verde')!;
    const pool = getZoneEncounterPool(bosqueVerde);

    expect(pool.common.some((sp) => sp.id === 13)).toBe(true); // Weedle común
    expect(pool.common.some((sp) => sp.id === 1)).toBe(false); // Bulbasaur ya no es común
    expect(pool.rare.some((sp) => sp.id === 1)).toBe(true); // Bulbasaur raro (Venusaur slow)

    // Verificar frecuencia real: Weedle aparece claramente más que Bulbasaur
    const rng = createSeededRng(4201);
    let weedleCount = 0;
    let bulbaCount = 0;
    for (let i = 0; i < 600; i += 1) {
      const enc = generateWildEncounter(bosqueVerde, rng);
      if (enc.speciesId === 13) weedleCount += 1;
      if (enc.speciesId === 1) bulbaCount += 1;
    }
    expect(weedleCount).toBeGreaterThan(bulbaCount * 2);

    // Ditto único: no aparece en expediciones, no cuenta para hábitat Normal bloqueado y no se puede alojar ni soltar
    expect(EXPEDITION_ZONES.some((z) => z.speciesIds.includes(132))).toBe(false);
    expect(
      EXPEDITION_ZONES.some((z) => getZoneEncounterPool(z).all.some((sp) => sp.id === 132)),
    ).toBe(false);
    expect(isWildEligibleInOwnRegion(getSpeciesById(132)!)).toBe(false);

    const ditto = createPokemonInstance({ speciesId: 132, uid: 'unique_ditto', location: 'pc' }, rng);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      pokemon: [ditto],
    };
    expect(getLockedHabitatCompatibleStats(state, 'normal').compatibleSpeciesIds).not.toContain(132);
    const unlockedNormal = unlockHabitat(state, 'normal');
    expect(unlockedNormal.ok).toBe(true);
    if (!unlockedNormal.ok) return;
    state = unlockedNormal.state;

    expect(assignPokemonToHabitat(state, 'unique_ditto', 'normal').ok).toBe(false);
    expect(releasePokemon(state, 'unique_ditto').ok).toBe(false);
  });

  it('registra encounterHistory (capturados, nuevos en Dex, retirados y balls lanzadas) para el resumen de expedición', () => {
    const rng = createSeededRng(7001);
    let state: SaveState = {
      ...createInitialSaveState(),
      money: 5_000,
      discoveredSpeciesIds: [],
    };
    const started = startExpedition(state, 'kanto-bosque-verde', rng);
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    state = started.state;
    let session = started.session;
    expect(session.encounterHistory).toEqual([]);

    // 1. Retirarse del primer encuentro registra outcome = 'escaped' con 0 balls
    const firstId = session.currentEncounter!.speciesId;
    const fleeRes = performSafariAction(state, session, 'flee', { rng });
    expect(fleeRes.ok).toBe(true);
    if (!fleeRes.ok) return;
    state = fleeRes.state;
    session = fleeRes.session;
    expect(session.encounterHistory).toHaveLength(1);
    expect(session.encounterHistory[0].speciesId).toBe(firstId);
    expect(session.encounterHistory[0].outcome).toBe('escaped');
    expect(session.encounterHistory[0].ballsThrown).toBe(0);
    expect(session.encounterHistory[0].wasNewDex).toBe(false);

    // 2. Avanzar al siguiente encuentro y capturar con RNG determinista 0.0 -> registra 'caught' y wasNewDex = true
    session = advanceExpeditionEncounter(session, rng, state);
    const secondId = session.currentEncounter!.speciesId;
    const guaranteedCatchRng = { next: () => 0.0 };
    const catchRes = performSafariAction(state, session, 'throw_ball', {
      rng: guaranteedCatchRng,
    });
    expect(catchRes.ok).toBe(true);
    if (!catchRes.ok) return;
    expect(catchRes.session.encounterHistory).toHaveLength(2);
    const caughtEntry = catchRes.session.encounterHistory[1];
    expect(caughtEntry.speciesId).toBe(secondId);
    expect(caughtEntry.outcome).toBe('caught');
    expect(caughtEntry.wasNewDex).toBe(true);
    expect(caughtEntry.ballsThrown).toBe(1);
    expect(caughtEntry.caughtOutcome).toBeDefined();
  });

  it('diferencia captura por captureRate oficial, huida por velocidad y aplica eventos de ruta deterministas (Paso 85)', () => {
    // 1. Todas las 1.052 especies tienen captureRate válido en 3..255
    for (const sp of SPECIES_LIST) {
      expect(sp.captureRate, `Sin captureRate: ${sp.id}:${sp.name}`).toBeGreaterThanOrEqual(3);
      expect(sp.captureRate).toBeLessThanOrEqual(255);
    }

    const baseEncounter = (speciesId: number, rarity: 'common' | 'uncommon' | 'rare' | 'special') => ({
      uid: `test_${speciesId}`,
      speciesId,
      level: 10,
      gender: 'M' as const,
      ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
      nature: 'Seria' as const,
      ability: '',
      isShiny: false,
      rarity,
      catchStage: 0,
      fleeStage: 0,
      turns: 0,
      status: 'active' as const,
      lastMessage: '',
    });

    // 2. Captura diferenciada por captureRate real: Caterpie (255) > Pikachu (190) > Bulbasaur (45) > Mewtwo (3)
    const caterpieCatch = calculateCaptureChance(baseEncounter(10, 'common'));
    const pikachuCatch = calculateCaptureChance(baseEncounter(25, 'uncommon'));
    const bulbaCatch = calculateCaptureChance(baseEncounter(1, 'rare'));
    const mewtwoCatch = calculateCaptureChance(baseEncounter(150, 'special'));
    expect(caterpieCatch).toBeGreaterThan(pikachuCatch);
    expect(pikachuCatch).toBeGreaterThan(bulbaCatch);
    expect(bulbaCatch).toBeGreaterThan(mewtwoCatch);

    // 3. Huida diferenciada por Velocidad base a igualdad de rareza: Abra (Vel 90) > Geodude (Vel 20)
    const abraFlee = calculateFleeChance(baseEncounter(63, 'common'));
    const geodudeFlee = calculateFleeChance(baseEncounter(74, 'common'));
    expect(abraFlee).toBeGreaterThan(geodudeFlee + 0.08);

    // 4. getZoneBucketProbabilities suma ~100 % y el Radar Legendario multiplica la cuota Legendaria
    const bosqueVerde = EXPEDITION_ZONES.find((z) => z.id === 'kanto-bosque-verde')!;
    const odds = getZoneBucketProbabilities(bosqueVerde);
    const totalOdds = odds.common + odds.uncommon + odds.rare + odds.special + odds.legendaries;
    expect(totalOdds).toBeCloseTo(100, 3);
    expect(odds.common).toBeGreaterThan(odds.uncommon);
    expect(odds.uncommon).toBeGreaterThan(odds.rare);

    const kantoNonLegIds = getRegionSpecies('kanto')
      .filter((s) => !s.isLegendary)
      .map((s) => s.id);
    const cuevaCeleste = EXPEDITION_ZONES.find((z) => z.id === 'kanto-cueva-celeste')!;
    const oddsNoRadar = getZoneBucketProbabilities(cuevaCeleste, kantoNonLegIds, false);
    const oddsRadar = getZoneBucketProbabilities(cuevaCeleste, kantoNonLegIds, true);
    expect(oddsRadar.legendaries).toBeGreaterThan(oddsNoRadar.legendaries * 3);

    // 5. Eventos de ruta deterministas
    const rng = createSeededRng(8501);
    const shining = generateWildEncounter(bosqueVerde, rng, {
      forcedRouteEventId: 'shining_grass',
    });
    expect(shining.routeEvent?.id).toBe('shining_grass');
    const ivVals = Object.values(shining.ivs);
    expect(ivVals.some((v) => v === 31)).toBe(true);
    expect(ivVals.every((v) => v >= 14)).toBe(true);

    const distracted = generateWildEncounter(bosqueVerde, rng, {
      forcedRouteEventId: 'distracted',
    });
    expect(distracted.routeEvent?.id).toBe('distracted');
    expect(distracted.catchStage).toBe(1);
    expect(distracted.fleeStage).toBe(-1);

    const rareTrack = generateWildEncounter(bosqueVerde, rng, {
      forcedRouteEventId: 'rare_track',
    });
    expect(rareTrack.routeEvent?.id).toBe('rare_track');
    expect(rareTrack.rarity).not.toBe('common');

    const agitated = generateWildEncounter(bosqueVerde, rng, {
      forcedRouteEventId: 'agitated',
    });
    expect(agitated.routeEvent?.id).toBe('agitated');
    expect(agitated.level).toBeGreaterThanOrEqual(bosqueVerde.levelRange[0] + 2);
    expect(agitated.fleeStage).toBe(1);
    expect(Object.values(agitated.ivs).every((v) => v >= 12)).toBe(true);
  });
});
