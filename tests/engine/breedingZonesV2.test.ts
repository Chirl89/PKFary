import { describe, expect, it } from 'vitest';
import { SPECIES_LIST } from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreedingZone,
  assignPokemonToHabitat,
  BREEDING_AFFINITY_RATIO,
  BREEDING_CYCLE_SECONDS,
  BREEDING_PRODUCTION_RATIO,
  buyHabitatBreedingZone,
  buyHabitatIncubator,
  clearBreedingZone,
  createPokemonInstance,
  createSeededRng,
  DITTO_SPECIES_ID,
  evaluateBreedingZoneStatus,
  findBreedingZone,
  getAvailableItemCount,
  getBreedingTargetsForPokemon,
  getHabitatBreedingAttentionCount,
  getHabitatBreedingEggs,
  getHabitatBreedingZones,
  getHabitatEvolutionPreview,
  getHabitatIncubatorCount,
  getPokemonExposureWarning,
  getTotalBreedingAttentionCount,
  getZoneBreedingTargets,
  getZoneEquippedEvolutionItemId,
  getZoneEquippedSpecialItemId,
  INCUBATION_SECONDS,
  MAX_BACKLOG_PER_GROUP,
  processBreedingTick,
  processIncubationTick,
  processLevelingAndEvolutionTick,
  replaceBreederInBreedingZone,
  setBreedingZoneEquippedItem,
  trimBreedingZoneQueuesToCap,
  updateBreedingZoneOptions,
  updateBreedingZoneTargets,
} from '../../src/engine';
import { compareLocalAndRemoteSave } from '../../src/persistence/cloudSaveRepository';
import {
  createInitialSaveState,
  CURRENT_SAVE_VERSION,
  importSaveJson,
} from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('Paso 44.0 — Zonas de Cría e Incubadoras por Hábitat, Afinidad, Eevee y saveVersion: 2', () => {
  it('inicia cada hábitat en Nv. 1 con 1 Zona de Cría y 2 Incubadoras y respeta límites al comprar', () => {
    let state: SaveState = {
      ...createInitialSaveState('planta'),
      money: 100_000,
    };

    expect(getHabitatBreedingZones(state.habitats.planta)).toHaveLength(1);
    expect(getHabitatIncubatorCount(state.habitats.planta)).toBe(2);

    // En Nv. 1 puede comprar hasta 2 Zonas de Cría (4.000 ₽ con 2 incubadoras fijas incluidas)
    const buyZone1 = buyHabitatBreedingZone(state, 'planta');
    expect(buyZone1.ok).toBe(true);
    if (!buyZone1.ok) return;
    state = buyZone1.state;
    expect(getHabitatBreedingZones(state.habitats.planta)).toHaveLength(2);
    expect(state.money).toBe(96_000);

    // Una 3.ª Zona de Cría en Nv. 1 debe rechazarse por límite de nivel
    const buyZoneOverCap = buyHabitatBreedingZone(state, 'planta');
    expect(buyZoneOverCap.ok).toBe(false);

    // En Nv. 1 puede comprar hasta 4 Incubadoras (1.000 + 1.500 ₽)
    const buyInc1 = buyHabitatIncubator(state, 'planta');
    expect(buyInc1.ok).toBe(true);
    if (!buyInc1.ok) return;
    const buyInc2 = buyHabitatIncubator(buyInc1.state, 'planta');
    expect(buyInc2.ok).toBe(true);
    if (!buyInc2.ok) return;
    expect(getHabitatIncubatorCount(buyInc2.state.habitats.planta)).toBe(4);
    expect(buyHabitatIncubator(buyInc2.state, 'planta').ok).toBe(false);
  });

  it('aplica Afinidad 60 % + Cría 40 % (= ½ incubación) en parejas naturales y nunca omite afinidad con Ditto', () => {
    const rng = createSeededRng(4401);
    const male = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const female = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );
    const ditto = createPokemonInstance(
      { speciesId: 132, level: 20, gender: null, location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [male, female, ditto],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;

    const r1 = assignPokemonToBreedingZone(state, 'bicho', zoneId, male.uid, 'breeder');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const r2 = assignPokemonToBreedingZone(r1.state, 'bicho', zoneId, female.uid, 'breeder');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;

    // Butterfree es tier `fast`: ciclo completo = 1125 s (675 s afinidad + 450 s cría = ½ de 900 s incubación)
    const fastCycle = BREEDING_CYCLE_SECONDS.fast;
    const fastAffinity = fastCycle * BREEDING_AFFINITY_RATIO;
    const fastProduction = fastCycle * BREEDING_PRODUCTION_RATIO;
    expect(fastProduction).toBe(INCUBATION_SECONDS.fast / 2);

    // En mitad de la afinidad (~45 % del tramo) debe estar en fase de Afinidad (etapa 2/3) sin huevo aún
    const partialAffinity = Math.round(fastAffinity * 0.45);
    const t1 = processBreedingTick(state, partialAffinity, rng);
    expect(t1.eggsCreated).toHaveLength(0);
    const st1 = evaluateBreedingZoneStatus(
      t1.state,
      'bicho',
      findBreedingZone(t1.state, 'bicho', zoneId)!,
    );
    expect(st1.phase).toBe('affinity');
    expect(st1.affinityStage).toBe(2);

    // Completando el ciclo completo pone el 1.er huevo y consolida Afinidad
    const t2 = processBreedingTick(t1.state, fastCycle - partialAffinity, rng);
    expect(t2.eggsCreated).toHaveLength(1);
    expect(getHabitatBreedingEggs(t2.state, 'bicho')).toHaveLength(1);
    const zoneAfterFirst = findBreedingZone(t2.state, 'bicho', zoneId)!;
    expect(zoneAfterFirst.affinityEstablished).toBe(true);

    // Con afinidad ganada, el 2.º huevo sale en solo 40 % (= ½ incubación) ocupando la 2.ª incubadora
    const t3 = processBreedingTick(t2.state, fastProduction, rng);
    expect(t3.eggsCreated).toHaveLength(1);
    expect(getHabitatBreedingEggs(t3.state, 'bicho')).toHaveLength(2);

    // Con 2/2 incubadoras llenas en el hábitat, la cría se pausa aunque pase tiempo extra
    const tPaused = processBreedingTick(t3.state, fastProduction * 2, rng);
    expect(tPaused.eggsCreated).toHaveLength(0);
    const stPaused = evaluateBreedingZoneStatus(
      tPaused.state,
      'bicho',
      findBreedingZone(tPaused.state, 'bicho', zoneId)!,
    );
    expect(stPaused.pauseReason).toBe('incubators_full');

    // Al sustituir a la hembra por Ditto, la afinidad se reinicia y Ditto SIEMPRE tarda el ciclo completo
    const hatched = processIncubationTick(tPaused.state, INCUBATION_SECONDS.fast, rng);
    expect(hatched.hatched).toHaveLength(2);
    const swapped = replaceBreederInBreedingZone(
      hatched.state,
      'bicho',
      zoneId,
      ditto.uid,
      female.uid,
    );
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;

    const dittoFirst = processBreedingTick(swapped.state, fastCycle, rng);
    expect(dittoFirst.eggsCreated).toHaveLength(1);
    expect(findBreedingZone(dittoFirst.state, 'bicho', zoneId)!.affinityEstablished).toBe(false);

    // En el 2.º huevo con Ditto, el 40 % NO basta (sigue necesitando el ciclo completo)
    const dittoSecondEarly = processBreedingTick(dittoFirst.state, fastProduction, rng);
    expect(dittoSecondEarly.eggsCreated).toHaveLength(0);
  });

  it('otorga 0× XP en PC y 0,1× XP en Zona de Cría, y evoluciona Eevee con Piedra Agua (y Nincada por hábitat con vista previa sin spoilers)', () => {
    const rng = createSeededRng(4402);
    const eeveePc = createPokemonInstance(
      { speciesId: 133, level: 24, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const eeveeWater = createPokemonInstance(
      { speciesId: 133, level: 24, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('agua'),
      pokemon: [eeveePc, eeveeWater],
      discoveredSpeciesIds: [133, 290],
      ownedZoneItems: { piedra_agua: 1 },
      unlockedItems: ['piedra_agua'],
    };
    const waterZoneId = getHabitatBreedingZones(state.habitats.agua)[0].id;

    // Antes de descubrir Shedinja (#292), la vista previa por entorno oculta el nombre (`isDiscovered: false`)
    // Hoenn debe estar desbloqueada para que Shedinja sea elegible en el hábitat Fantasma
    const allExceptShedinja = SPECIES_LIST.filter((s) => s.id !== 292).map((s) => s.id);
    const previewBefore = getHabitatEvolutionPreview(290, 'fantasma', allExceptShedinja);
    expect(previewBefore).toEqual({
      targetSpeciesId: 292,
      targetName: 'Shedinja',
      isDiscovered: false,
    });

    const assigned = assignPokemonToBreedingZone(
      state,
      'agua',
      waterZoneId,
      eeveeWater.uid,
      'breeder',
    );
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;

    // Equipamos Piedra Agua en la Zona de Cría (Paso 96: Eevee evoluciona por piedras)
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        agua: {
          ...state.habitats.agua,
          breedingZones: getHabitatBreedingZones(state.habitats.agua).map((z) =>
            z.id === waterZoneId ? { ...z, equippedEvolutionItemId: 'piedra_agua' } : z,
          ),
        },
      },
    };

    // Simulamos suficiente tiempo a 0,1× XP para subir varios niveles
    const evoRes = processLevelingAndEvolutionTick(state, 50000, rng);
    const pcAfter = evoRes.state.pokemon.find((p) => p.uid === eeveePc.uid)!;
    const waterAfter = evoRes.state.pokemon.find((p) => p.uid === eeveeWater.uid)!;

    // En PC no sube nada de nivel (0× XP)
    expect(pcAfter.level).toBe(24);
    expect(pcAfter.speciesId).toBe(133);

    // En la Zona de Cría con Piedra Agua evoluciona automáticamente a Vaporeon (#134)
    expect(waterAfter.speciesId).toBe(134);
    expect(findBreedingZone(evoRes.state, 'agua', waterZoneId)!.groupId).toBe(134);

    // Vaciar la zona devuelve de forma segura el Pokémon al PC
    const cleared = clearBreedingZone(evoRes.state, 'agua', waterZoneId);
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.state.pokemon.find((p) => p.uid === eeveeWater.uid)!.location).toBe('pc');
  });

  it('retiene pre-evoluciones de doble tipo en la cola de autosuelta hasta evolucionar (Charmander en Volador)', () => {
    const rng = createSeededRng(4403);
    const charizardM = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        location: 'pc',
        habitatId: null,
      },
      rng,
    );
    const charmander = createPokemonInstance(
      {
        speciesId: 4,
        level: 35,
        gender: 'M',
        ivs: { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 },
        location: 'pc',
        habitatId: null,
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('volador'),
      pokemon: [charizardM, charmander],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.volador)[0].id;

    state = assignPokemonToBreedingZone(state, 'volador', zoneId, charizardM.uid, 'breeder').ok
      ? (assignPokemonToBreedingZone(state, 'volador', zoneId, charizardM.uid, 'breeder') as {
          ok: true;
          state: SaveState;
        }).state
      : state;
    state = (
      assignPokemonToBreedingZone(state, 'volador', zoneId, charmander.uid, 'queue') as {
        ok: true;
        state: SaveState;
      }
    ).state;

    // Activamos autoRelease: Charmander (Fuego) aún NO es Volador -> debe esperar en cola
    const optRes = updateBreedingZoneOptions(state, 'volador', zoneId, { autoRelease: true });
    expect(optRes.ok).toBe(true);
    if (!optRes.ok) return;
    state = optRes.state;
    expect(state.pokemon.find((p) => p.uid === charmander.uid)!.location).toBe('evaluation');

    // Al subir de nivel a 0,1× XP evoluciona a Charmeleon -> Charizard (Fuego/Volador) y pasa automáticamente al hábitat Volador
    const evoRes = processLevelingAndEvolutionTick(state, 50000, rng);
    const evolved = evoRes.state.pokemon.find((p) => p.uid === charmander.uid)!;
    expect(evolved.speciesId).toBe(6);
    expect(evolved.location).toBe('habitat');
    expect(evolved.habitatId).toBe('volador');
  });

  it('fuerza saveVersion: 2 descartando partidas legacy v1 en local y nube', () => {
    expect(CURRENT_SAVE_VERSION).toBe(2);
    const v2Save = createInitialSaveState('planta');
    const v1Legacy: SaveState = { ...v2Save, saveVersion: 1 };

    const importedV1 = importSaveJson(JSON.stringify(v1Legacy));
    expect(importedV1.ok).toBe(false);

    const importedV2 = importSaveJson(JSON.stringify(v2Save));
    expect(importedV2.ok).toBe(true);

    expect(compareLocalAndRemoteSave(v2Save, v1Legacy, { preferNewer: true })).toBe('local_newer');
  });

  it('evalúa mejor reproductor solo dentro de su Zona de Cría y último del género en todas las zonas + PC', () => {
    const rng = createSeededRng(4405);
    const z1Male = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
        nature: 'Seria',
        location: 'pc',
      },
      rng,
    );
    const z1BetterMaleInQueue = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        nature: 'Seria',
        location: 'pc',
      },
      rng,
    );
    const z2Male = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'M',
        ivs: { hp: 12, atk: 12, def: 12, spa: 12, spd: 12, spe: 12 },
        nature: 'Seria',
        location: 'pc',
      },
      rng,
    );
    const onlyFemaleInZ1 = createPokemonInstance(
      {
        speciesId: 6,
        level: 40,
        gender: 'F',
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        nature: 'Seria',
        location: 'pc',
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('fuego'),
      money: 50_000,
      pokemon: [z1Male, z1BetterMaleInQueue, z2Male, onlyFemaleInZ1],
    };
    const bought = buyHabitatBreedingZone(state, 'fuego');
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    state = bought.state;

    const [zone1, zone2] = getHabitatBreedingZones(state.habitats.fuego);
    state = (assignPokemonToBreedingZone(state, 'fuego', zone1.id, z1Male.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zone1.id, z1BetterMaleInQueue.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zone1.id, onlyFemaleInZ1.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zone2.id, z2Male.uid, 'breeder') as { ok: true; state: SaveState }).state;

    const st1 = evaluateBreedingZoneStatus(state, 'fuego', findBreedingZone(state, 'fuego', zone1.id)!);
    const st2 = evaluateBreedingZoneStatus(state, 'fuego', findBreedingZone(state, 'fuego', zone2.id)!);

    // Zona 1 SÍ detecta el macho mejor en su propia cola; Zona 2 NO ve el de Zona 1
    expect(st1.betterMaleCandidate?.uid).toBe(z1BetterMaleInQueue.uid);
    expect(st1.candidateUpgrades[z1BetterMaleInQueue.uid]?.replacesUid).toBe(z1Male.uid);
    expect(st2.betterMaleCandidate).toBeNull();

    // Aviso de último del género evalúa todas las zonas + PC:
    // - La hembra única sí dispara aviso `last_of_gender`
    // - El macho de Zona 1 NO dispara aviso porque existen otros machos en Zona 1/Zona 2
    expect(getPokemonExposureWarning(state, onlyFemaleInZ1.uid, 'habitat')?.kind).toBe('last_of_gender');
    expect(getPokemonExposureWarning(state, z1BetterMaleInQueue.uid, 'habitat')).toBeNull();
  });

  it('sube la afinidad aunque las incubadoras del hábitat estén llenas y solo pausa la puesta de huevo', () => {
    const rng = createSeededRng(4406);
    const male = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const female = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );
    const ditto = createPokemonInstance(
      { speciesId: 132, level: 20, gender: null, location: 'pc', habitatId: null },
      rng,
    );

    // Llenamos las 2 incubadoras iniciales del hábitat Bicho
    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [male, female, ditto],
      eggs: [
        {
          uid: 'egg-full-1',
          speciesId: 10,
          ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          gender: 'M',
          isShiny: false,
          ticksRemaining: 300,
          totalTicks: 300,
          source: 'breeding',
          isLegendary: false,
          habitatId: 'bicho',
          breedingZoneId: 'bicho-zone-1',
        },
        {
          uid: 'egg-full-2',
          speciesId: 10,
          ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          gender: 'F',
          isShiny: false,
          ticksRemaining: 300,
          totalTicks: 300,
          source: 'breeding',
          isLegendary: false,
          habitatId: 'bicho',
          breedingZoneId: 'bicho-zone-1',
        },
      ],
    };

    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, male.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, female.uid, 'breeder') as { ok: true; state: SaveState }).state;

    const breedingDuration = BREEDING_CYCLE_SECONDS.fast * BREEDING_PRODUCTION_RATIO; // 450 s

    // 1) A los 200 s con incubadoras llenas: NO se pausa antes de criar; avanza afinidad normalmente
    const t1 = processBreedingTick(state, 200, rng);
    expect(t1.eggsCreated).toHaveLength(0);
    const z1 = findBreedingZone(t1.state, 'bicho', zoneId)!;
    expect(z1.breedingProgress).toBe(200);
    expect(z1.affinityEstablished).toBe(false);
    const st1 = evaluateBreedingZoneStatus(t1.state, 'bicho', z1);
    expect(st1.phase).toBe('affinity');
    expect(st1.pauseReason).toBeNull();
    expect(st1.secondsRemaining).toBe(BREEDING_CYCLE_SECONDS.fast - 200);

    // 2) Al completar el ciclo entero con incubadoras llenas: consolida afinidad y retiene el huevo al 100 % esperando incubadora
    const t2 = processBreedingTick(t1.state, BREEDING_CYCLE_SECONDS.fast, rng);
    expect(t2.eggsCreated).toHaveLength(0);
    const z2 = findBreedingZone(t2.state, 'bicho', zoneId)!;
    expect(z2.affinityEstablished).toBe(true);
    expect(z2.breedingProgress).toBe(breedingDuration);
    const st2 = evaluateBreedingZoneStatus(t2.state, 'bicho', z2);
    expect(st2.phase).toBe('paused');
    expect(st2.pauseReason).toBe('incubators_full');

    // 3) Huevos de otra Zona de Cría del mismo hábitat NO bloquean las 2 incubadoras propias de esta zona
    const otherZoneEggsState: SaveState = {
      ...t2.state,
      eggs: t2.state.eggs.map((e) => ({ ...e, breedingZoneId: 'bicho-zone-2' })),
    };
    const t3 = processBreedingTick(otherZoneEggsState, 1, rng);
    expect(t3.eggsCreated).toHaveLength(1);

    // 4) Con Ditto e incubadoras llenas: gesta hasta el 100 % (fullCycleSeconds) sin consolidar afinidad y pausa al 100 %
    const swapped = replaceBreederInBreedingZone(t2.state, 'bicho', zoneId, ditto.uid, female.uid);
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    const dittoTick = processBreedingTick(swapped.state, BREEDING_CYCLE_SECONDS.fast + 200, rng);
    expect(dittoTick.eggsCreated).toHaveLength(0);
    const zDitto = findBreedingZone(dittoTick.state, 'bicho', zoneId)!;
    expect(zDitto.affinityEstablished).toBe(false);
    expect(zDitto.breedingProgress).toBe(BREEDING_CYCLE_SECONDS.fast);
    const stDitto = evaluateBreedingZoneStatus(dittoTick.state, 'bicho', zDitto);
    expect(stDitto.phase).toBe('paused');
    expect(stDitto.pauseReason).toBe('incubators_full');

    // Al liberar incubadora, Ditto deposita inmediatamente el huevo que ya tenía al 100 %
    const dittoEgg = processBreedingTick({ ...dittoTick.state, eggs: [] }, 1, rng);
    expect(dittoEgg.eggsCreated).toHaveLength(1);
    expect(findBreedingZone(dittoEgg.state, 'bicho', zoneId)!.affinityEstablished).toBe(false);
  });

  it('autosustituye padres por crías mejores en etapa final (reiniciando afinidad y enviando el anterior al hábitat, pero protegiendo Ditto y Shinies)', () => {
    const rng = createSeededRng(5001);
    const lowIvs = { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 };
    const highIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    const oldMale = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'M', ivs: lowIvs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );
    const oldFemaleShiny = createPokemonInstance(
      { speciesId: 12, level: 20, gender: 'F', ivs: lowIvs, nature: 'Seria', isShiny: true, location: 'pc', habitatId: null },
      rng,
    );
    const betterMalePreEvo = createPokemonInstance(
      { speciesId: 11, level: 9, gender: 'M', ivs: highIvs, nature: 'Modesta', location: 'pc', habitatId: null }, // Metapod Nv. 9 -> Butterfree al 10
      rng,
    );
    const betterFemaleFinal = createPokemonInstance(
      { speciesId: 12, level: 15, gender: 'F', ivs: highIvs, nature: 'Modesta', location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [oldMale, oldFemaleShiny, betterMalePreEvo, betterFemaleFinal],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, oldMale.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, oldFemaleShiny.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // Consolidamos afinidad antes de activar autosustitución
    const tAff = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast, rng);
    state = { ...tAff.state, eggs: [] };
    expect(findBreedingZone(state, 'bicho', zoneId)!.affinityEstablished).toBe(true);

    // Metemos la hembra mejor en cola (ya en etapa final) y el Metapod mejor en cola
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, betterFemaleFinal.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, betterMalePreEvo.uid, 'queue') as { ok: true; state: SaveState }).state;

    // Con cría universal (Paso 73), tanto la hembra Butterfree como el macho Metapod son elegibles
    // e inmediatamente sustituyen a sus progenitores (reiniciando afinidad; la Shiny vuelve al PC y oldMale al hábitat)
    const optRes = updateBreedingZoneOptions(state, 'bicho', zoneId, { autoReplaceBreeders: true });
    expect(optRes.ok).toBe(true);
    if (!optRes.ok) return;
    state = optRes.state;

    const zoneAfterSwap = findBreedingZone(state, 'bicho', zoneId)!;
    expect(zoneAfterSwap.breederUids).toContain(betterFemaleFinal.uid);
    expect(zoneAfterSwap.breederUids).toContain(betterMalePreEvo.uid);
    // La penalización de afinidad debe haberse reiniciado
    expect(zoneAfterSwap.affinityEstablished).toBe(false);
    // La hembra Shiny anterior NO va al hábitat porque autoReleaseShinies=false -> vuelve al PC protegida
    const retiredShiny = state.pokemon.find((p) => p.uid === oldFemaleShiny.uid)!;
    expect(retiredShiny.location).toBe('pc');
    // El macho anterior no-Shiny pasa al hábitat Bicho
    const retiredMale = state.pokemon.find((p) => p.uid === oldMale.uid)!;
    expect(retiredMale.location).toBe('habitat');
    expect(retiredMale.habitatId).toBe('bicho');
  });

  it('con autosustituir activo conserva en cola solo el mejor candidato bebé pendiente por género (+4 desplaza a +3 al hábitat) y respeta autoReleaseKeepUpgrades=false', () => {
    const rng = createSeededRng(5002);
    const parentIvs = { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 };
    const plus3Ivs = { hp: 13, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 };
    const plus4Ivs = { hp: 14, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 };
    const femaleUpIvs = { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 };

    const father = createPokemonInstance(
      { speciesId: 126, level: 30, gender: 'M', ivs: parentIvs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );
    const mother = createPokemonInstance(
      { speciesId: 126, level: 30, gender: 'F', ivs: parentIvs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );
    // Bebés en cola (Magby #240 Nv. 1: no pueden sustituir aún hasta completar su crecimiento por tiempo)
    const malePlus3 = createPokemonInstance(
      { speciesId: 240, level: 1, gender: 'M', ivs: plus3Ivs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );
    const malePlus4 = createPokemonInstance(
      { speciesId: 240, level: 1, gender: 'M', ivs: plus4Ivs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );
    const femaleBetter = createPokemonInstance(
      { speciesId: 240, level: 1, gender: 'F', ivs: femaleUpIvs, nature: 'Seria', location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [father, mother, malePlus3, malePlus4, femaleBetter],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.fuego)[0].id;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, father.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, mother.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, malePlus3.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, malePlus4.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, femaleBetter.uid, 'queue') as { ok: true; state: SaveState }).state;

    // 1) Con autoRelease=true, autoReleaseKeepUpgrades=true, autoReplaceBreeders=true:
    //    solo se queda el mejor bebé pendiente de cada género (malePlus4 y femaleBetter), liberando malePlus3 al hábitat
    const resAuto = updateBreedingZoneOptions(state, 'fuego', zoneId, {
      autoRelease: true,
      autoReleaseKeepUpgrades: true,
      autoReplaceBreeders: true,
    });
    expect(resAuto.ok).toBe(true);
    if (!resAuto.ok) return;
    state = resAuto.state;

    const zoneAfter = findBreedingZone(state, 'fuego', zoneId)!;
    expect(zoneAfter.queueUids).toContain(malePlus4.uid);
    expect(zoneAfter.queueUids).toContain(femaleBetter.uid);
    expect(zoneAfter.queueUids).not.toContain(malePlus3.uid);
    expect(state.pokemon.find((p) => p.uid === malePlus3.uid)?.location).toBe('habitat');

    // 2) Al desactivar "Guardar mejores en cola" (autoReleaseKeepUpgrades=false):
    //    malePlus4 y femaleBetter salen inmediatamente al hábitat
    const resNoKeep = updateBreedingZoneOptions(state, 'fuego', zoneId, {
      autoReleaseKeepUpgrades: false,
    });
    expect(resNoKeep.ok).toBe(true);
    if (!resNoKeep.ok) return;
    state = resNoKeep.state;

    const zoneNoKeep = findBreedingZone(state, 'fuego', zoneId)!;
    expect(zoneNoKeep.queueUids).toHaveLength(0);
    expect(state.pokemon.find((p) => p.uid === malePlus4.uid)?.location).toBe('habitat');
    expect(state.pokemon.find((p) => p.uid === femaleBetter.uid)?.location).toBe('habitat');
  });

  it('calcula los contadores de atención por hábitat y globales (incluyendo pareja incompleta con candidato)', () => {
    const rng = createSeededRng(5003);
    const growlitheM = createPokemonInstance(
      { speciesId: 58, level: 20, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const growlitheF = createPokemonInstance(
      { speciesId: 58, level: 20, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [growlitheM],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.fuego)[0].id;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, growlitheM.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // Sin alertas iniciales (no hay pareja disponible en PC/Rancho)
    expect(getHabitatBreedingAttentionCount(state, 'fuego')).toBe(0);
    expect(getTotalBreedingAttentionCount(state)).toBe(0);

    // Al aparecer una hembra en el Rancho que completa pareja -> requiere atención
    state = { ...state, pokemon: [...state.pokemon, growlitheF] };
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, growlitheF.uid, 'queue') as { ok: true; state: SaveState }).state;

    expect(getHabitatBreedingAttentionCount(state, 'fuego')).toBe(1);
    expect(getTotalBreedingAttentionCount(state)).toBe(1);
  });

  it('permite mover un reproductor a la cola de la misma zona conservando los objetos equipados', () => {
    const rng = createSeededRng(5121);
    const growlithe = createPokemonInstance(
      { speciesId: 58, level: 20, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [growlithe],
      ownedZoneItems: { piedra_fuego: 1, lazo_destino: 1 },
    };
    const zoneId = getHabitatBreedingZones(state.habitats.fuego)[0].id;
    state = (assignPokemonToBreedingZone(state, 'fuego', zoneId, growlithe.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'fuego', zoneId, 'piedra_fuego', 'evolution') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'fuego', zoneId, 'lazo_destino', 'special') as { ok: true; state: SaveState }).state;

    const toQueue = assignPokemonToBreedingZone(state, 'fuego', zoneId, growlithe.uid, 'queue');
    expect(toQueue.ok).toBe(true);
    if (!toQueue.ok) return;
    state = toQueue.state;

    const zoneAfter = findBreedingZone(state, 'fuego', zoneId)!;
    expect(zoneAfter.groupId).not.toBeNull();
    expect(zoneAfter.breederUids).toEqual([]);
    expect(zoneAfter.queueUids).toEqual([growlithe.uid]);
    expect(getZoneEquippedEvolutionItemId(zoneAfter)).toBe('piedra_fuego');
    expect(getZoneEquippedSpecialItemId(zoneAfter)).toBe('lazo_destino');
    expect(state.pokemon.find((p) => p.uid === growlithe.uid)?.location).toBe('evaluation');
  });

  it('permite mover directamente a otra Zona de Cría (sin PC) devolviendo objetos a la mochila si se vacía la anterior, y directo al hábitat', () => {
    const rng = createSeededRng(5122);
    const charizard = createPokemonInstance(
      { speciesId: 6, level: 40, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const ditto = createPokemonInstance(
      { speciesId: DITTO_SPECIES_ID, level: 10, gender: null, location: 'pc', habitatId: null },
      rng,
    );
    const bulbasaur = createPokemonInstance(
      { speciesId: 1, level: 10, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );

    const base = createInitialSaveState('fuego');
    let state: SaveState = {
      ...base,
      money: 50_000,
      pokemon: [charizard, ditto, bulbasaur],
      ownedZoneItems: { lazo_destino: 1 },
      habitats: {
        ...base.habitats,
        volador: { ...base.habitats.volador, unlocked: true },
        planta: { ...base.habitats.planta, unlocked: true },
      },
    };

    const fuegoZoneId = getHabitatBreedingZones(state.habitats.fuego)[0].id;
    const voladorZoneId = getHabitatBreedingZones(state.habitats.volador)[0].id;
    const plantaZoneId = getHabitatBreedingZones(state.habitats.planta)[0].id;

    state = (assignPokemonToBreedingZone(state, 'fuego', fuegoZoneId, charizard.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (setBreedingZoneEquippedItem(state, 'fuego', fuegoZoneId, 'lazo_destino', 'special') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'planta', plantaZoneId, bulbasaur.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'planta', plantaZoneId, ditto.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // 1) getBreedingTargetsForPokemon excluye la zona actual cuando se pasa excludeZoneId
    const charizardTargets = getBreedingTargetsForPokemon(
      state,
      state.pokemon.find((p) => p.uid === charizard.uid)!,
      { excludeZoneId: fuegoZoneId },
    );
    expect(charizardTargets.some((t) => t.habitatId === 'fuego')).toBe(false);
    expect(charizardTargets.some((t) => t.habitatId === 'volador')).toBe(true);

    const dittoTargets = getBreedingTargetsForPokemon(
      state,
      state.pokemon.find((p) => p.uid === ditto.uid)!,
      { excludeZoneId: plantaZoneId },
    );
    expect(dittoTargets.some((t) => t.habitatId === 'planta')).toBe(false);
    expect(dittoTargets.some((t) => t.habitatId === 'fuego')).toBe(true);

    // 2) Mover Charizard (único en Fuego) directo a Volador: Fuego se vacía y Lazo Destino vuelve a la mochila
    const movedZone = assignPokemonToBreedingZone(state, 'volador', voladorZoneId, charizard.uid, 'breeder');
    expect(movedZone.ok).toBe(true);
    if (!movedZone.ok) return;
    state = movedZone.state;

    const fuegoAfter = findBreedingZone(state, 'fuego', fuegoZoneId)!;
    const voladorAfter = findBreedingZone(state, 'volador', voladorZoneId)!;
    expect(fuegoAfter.groupId).toBeNull();
    expect(getZoneEquippedSpecialItemId(fuegoAfter)).toBeNull();
    expect(getZoneEquippedSpecialItemId(voladorAfter)).toBeNull();
    expect(getAvailableItemCount(state, 'lazo_destino')).toBe(1);
    expect(voladorAfter.breederUids).toEqual([charizard.uid]);

    // 3) Mover Charizard desde pareja de Volador directamente al hábitat Volador para captura
    const toHabitat = assignPokemonToHabitat(state, charizard.uid, 'volador');
    expect(toHabitat.ok).toBe(true);
    if (!toHabitat.ok) return;
    state = toHabitat.state;

    expect(findBreedingZone(state, 'volador', voladorZoneId)!.groupId).toBeNull();
    expect(state.habitats.volador.pokemonUids).toContain(charizard.uid);
    expect(state.pokemon.find((p) => p.uid === charizard.uid)?.location).toBe('habitat');
  });

  it('Paso 72.0: objetivos estratégicos (targetNature/targetAbility) aplican Opción A en alertas, autoReplaceBreeders, proyección de pre-evos y reseteo al vaciar', () => {
    const rng = createSeededRng(7201);
    const highIvs = { hp: 28, atk: 28, def: 28, spa: 28, spd: 28, spe: 28 }; // 168
    const midIvs = { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }; // 120
    const perfectIvs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }; // 186

    // Pareja inicial: Macho con IVs altos (168) pero Seria + Ojo Compuesto
    const maleHighWrong = createPokemonInstance(
      {
        uid: 'bf_m_high_wrong',
        speciesId: 12,
        level: 30,
        gender: 'M',
        ivs: highIvs,
        nature: 'Seria',
        ability: 'Ojo Compuesto',
        isShiny: false,
        location: 'pc',
      },
      rng,
    );
    const femaleBase = createPokemonInstance(
      {
        uid: 'bf_f_base',
        speciesId: 12,
        level: 30,
        gender: 'F',
        ivs: midIvs,
        nature: 'Seria',
        ability: 'Ojo Compuesto',
        isShiny: false,
        location: 'pc',
      },
      rng,
    );
    // Candidato macho con IVs más bajos (120) pero Modesta + Cromolente (oculta)
    const maleTargetMatch = createPokemonInstance(
      {
        uid: 'bf_m_target',
        speciesId: 12,
        level: 25,
        gender: 'M',
        ivs: midIvs,
        nature: 'Modesta',
        ability: 'Cromolente',
        isShiny: false,
        location: 'pc',
      },
      rng,
    );
    // Candidato macho 6×31 (186) pero SIN naturaleza ni habilidad objetivo
    const malePerfectWrong = createPokemonInstance(
      {
        uid: 'bf_m_perf_wrong',
        speciesId: 12,
        level: 25,
        gender: 'M',
        ivs: perfectIvs,
        nature: 'Firme',
        ability: 'Ojo Compuesto',
        isShiny: false,
        location: 'pc',
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [maleHighWrong, femaleBase, maleTargetMatch, malePerfectWrong],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, maleHighWrong.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, femaleBase.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, maleTargetMatch.uid, 'queue') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, malePerfectWrong.uid, 'queue') as { ok: true; state: SaveState }).state;

    // 1) Con objetivos en «Ninguna» (defecto): manda únicamente IVs -> gana malePerfectWrong (186 > 168), maleTargetMatch (120) no es mejora
    const statusNone = evaluateBreedingZoneStatus(state, 'bicho', findBreedingZone(state, 'bicho', zoneId)!);
    expect(statusNone.betterMaleCandidate?.uid).toBe(malePerfectWrong.uid);
    expect(statusNone.candidateUpgrades[maleTargetMatch.uid]).toBeUndefined();

    // 2) Al fijar targetNature = 'Modesta' y targetAbility = 'Cromolente' (Opción A):
    //    maleTargetMatch (2 objetivos, 120 IVs) supera a maleHighWrong (0 objetivos, 168 IVs) y a malePerfectWrong (0 objetivos, 186 IVs)
    const setTargetsRes = updateBreedingZoneTargets(state, 'bicho', zoneId, {
      targetNature: 'Modesta',
      targetAbility: 'Cromolente',
    });
    expect(setTargetsRes.ok).toBe(true);
    if (!setTargetsRes.ok) return;
    state = setTargetsRes.state;

    const statusTargeted = evaluateBreedingZoneStatus(state, 'bicho', findBreedingZone(state, 'bicho', zoneId)!);
    expect(statusTargeted.betterMaleCandidate?.uid).toBe(maleTargetMatch.uid);
    expect(statusTargeted.betterMaleCandidate?.matchDelta).toBe(2);

    // 3) Al activar autoReplaceBreeders, promociona a maleTargetMatch (2 objetivos) y NO lo reemplaza después por malePerfectWrong (0 objetivos)
    const autoRes = updateBreedingZoneOptions(state, 'bicho', zoneId, {
      autoReplaceBreeders: true,
    });
    expect(autoRes.ok).toBe(true);
    if (!autoRes.ok) return;
    state = autoRes.state;

    const zoneAfterAuto = findBreedingZone(state, 'bicho', zoneId)!;
    expect(zoneAfterAuto.breederUids).toContain(maleTargetMatch.uid);
    expect(zoneAfterAuto.breederUids).not.toContain(malePerfectWrong.uid);
    const statusAfterAuto = evaluateBreedingZoneStatus(state, 'bicho', zoneAfterAuto);
    expect(statusAfterAuto.betterMaleCandidate).toBeNull();

    // 4) Proyección de especie objetivo: Eevee con Piedra Fuego equipada resuelve Flareon y sus habilidades
    const eevee = createPokemonInstance({ uid: 'eevee_f', speciesId: 133, level: 10, gender: 'M', location: 'pc' }, rng);
    let fireState: SaveState = {
      ...createInitialSaveState('fuego'),
      pokemon: [eevee],
      ownedZoneItems: { piedra_fuego: 1 },
      unlockedItems: ['piedra_fuego'],
    };
    const fireZoneId = getHabitatBreedingZones(fireState.habitats.fuego)[0].id;
    fireState = (assignPokemonToBreedingZone(fireState, 'fuego', fireZoneId, eevee.uid, 'breeder') as { ok: true; state: SaveState }).state;
    fireState = {
      ...fireState,
      habitats: {
        ...fireState.habitats,
        fuego: {
          ...fireState.habitats.fuego,
          breedingZones: getHabitatBreedingZones(fireState.habitats.fuego).map((z) =>
            z.id === fireZoneId ? { ...z, equippedEvolutionItemId: 'piedra_fuego' } : z,
          ),
        },
      },
    };
    const fireTargets = getZoneBreedingTargets(findBreedingZone(fireState, 'fuego', fireZoneId)!, 'fuego');
    expect(fireTargets.targetSpecies?.id).toBe(136); // Flareon

    // 5) Vaciar la zona resetea targetNature y targetAbility a null
    const cleared = clearBreedingZone(state, 'bicho', zoneId);
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    const zoneCleared = findBreedingZone(cleared.state, 'bicho', zoneId)!;
    expect(zoneCleared.groupId).toBeNull();
    expect(zoneCleared.targetNature).toBeNull();
    expect(zoneCleared.targetAbility).toBeNull();
  });

  it('Paso 72.1: trimBreedingZoneQueuesToCap recorta Ranchos con > 4 ejemplares devolviendo los excedentes al PC', () => {
    const rng = createSeededRng(7210);
    const baseState = createInitialSaveState('bicho');
    const zoneId = getHabitatBreedingZones(baseState.habitats.bicho)[0].id;
    const sixQueueMons = Array.from({ length: 6 }, (_, i) => ({
      ...createPokemonInstance(
        {
          uid: `q_over_${i}`,
          speciesId: 10,
          level: 5,
          location: 'evaluation',
        },
        rng,
      ),
      breedingZoneId: zoneId,
    }));
    const oversizedState: SaveState = {
      ...baseState,
      pokemon: sixQueueMons,
      habitats: {
        ...baseState.habitats,
        bicho: {
          ...baseState.habitats.bicho,
          breedingZones: getHabitatBreedingZones(baseState.habitats.bicho).map((z) =>
            z.id === zoneId
              ? { ...z, groupId: 12, queueUids: sixQueueMons.map((m) => m.uid) }
              : z,
          ),
        },
      },
    };

    const trimmed = trimBreedingZoneQueuesToCap(oversizedState);
    const trimmedZone = findBreedingZone(trimmed, 'bicho', zoneId)!;
    expect(MAX_BACKLOG_PER_GROUP).toBe(4);
    expect(trimmedZone.queueUids).toEqual(['q_over_0', 'q_over_1', 'q_over_2', 'q_over_3']);
    for (const overflowUid of ['q_over_4', 'q_over_5']) {
      const moved = trimmed.pokemon.find((p) => p.uid === overflowUid)!;
      expect(moved.location).toBe('pc');
      expect(moved.breedingZoneId).toBeNull();
    }
    // Idempotente en una segunda pasada
    expect(trimBreedingZoneQueuesToCap(trimmed)).toBe(trimmed);
  });

  it('Paso 75.0: clearBreedingZone permite mantener la zona con sus huevos (discardEggs: false) o vaciar y descartarlos (discardEggs: true)', () => {
    const rng = createSeededRng(7501);
    const male = createPokemonInstance({ uid: 'bf_m_75', speciesId: 12, level: 20, gender: 'M', location: 'pc' }, rng);
    const female = createPokemonInstance({ uid: 'bf_f_75', speciesId: 12, level: 20, gender: 'F', location: 'pc' }, rng);
    let state: SaveState = {
      ...createInitialSaveState('bicho'),
      pokemon: [male, female],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.bicho)[0].id;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, male.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'bicho', zoneId, female.uid, 'breeder') as { ok: true; state: SaveState }).state;

    // Añadimos 1 huevo en incubación en esta zona y 1 en otra zona
    state = {
      ...state,
      eggs: [
        {
          uid: 'egg-z1',
          speciesId: 10,
          ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          gender: 'M',
          isShiny: false,
          ticksRemaining: 300,
          totalTicks: 300,
          source: 'breeding',
          isLegendary: false,
          habitatId: 'bicho',
          breedingZoneId: zoneId,
        },
        {
          uid: 'egg-z2',
          speciesId: 10,
          ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
          nature: 'Seria',
          ability: 'Polvo Escudo',
          gender: 'F',
          isShiny: false,
          ticksRemaining: 300,
          totalTicks: 300,
          source: 'breeding',
          isLegendary: false,
          habitatId: 'bicho',
          breedingZoneId: 'bicho-zone-2',
        },
      ],
    };

    // 1) discardEggs: false -> devuelve Pokémon al PC pero mantiene groupId y el huevo de la zona
    const keepRes = clearBreedingZone(state, 'bicho', zoneId, { discardEggs: false });
    expect(keepRes.ok).toBe(true);
    if (!keepRes.ok) return;
    const keptZone = findBreedingZone(keepRes.state, 'bicho', zoneId)!;
    expect(keptZone.groupId).toBe(12);
    expect(keptZone.breederUids).toHaveLength(0);
    expect(keepRes.state.eggs.map((e) => e.uid)).toEqual(['egg-z1', 'egg-z2']);

    // 2) discardEggs: true (defecto) -> descarta solo los huevos de esta zona y libera groupId: null
    const discardRes = clearBreedingZone(state, 'bicho', zoneId, { discardEggs: true });
    expect(discardRes.ok).toBe(true);
    if (!discardRes.ok) return;
    const clearedZone = findBreedingZone(discardRes.state, 'bicho', zoneId)!;
    expect(clearedZone.groupId).toBeNull();
    expect(clearedZone.breederUids).toHaveLength(0);
    expect(discardRes.state.eggs.map((e) => e.uid)).toEqual(['egg-z2']);
  });

  it('pre-evolución ramificada (Pikachu ♀) respaldada por Raichu ♀ no muestra Último Pokémon y se autosuelta al hábitat', () => {
    const rng = createSeededRng(7701);
    const raichuM = createPokemonInstance(
      {
        speciesId: 26,
        level: 34,
        gender: 'M',
        ivs: { hp: 31, atk: 31, def: 29, spa: 31, spd: 10, spe: 26 },
        nature: 'Floja',
        location: 'pc',
        habitatId: null,
      },
      rng,
    );
    const raichuF = createPokemonInstance(
      {
        speciesId: 26,
        level: 73,
        gender: 'F',
        ivs: { hp: 29, atk: 28, def: 22, spa: 31, spd: 12, spe: 23 },
        nature: 'Osada',
        location: 'pc',
        habitatId: null,
      },
      rng,
    );
    const pikachuF = createPokemonInstance(
      {
        speciesId: 25,
        level: 12,
        gender: 'F',
        ivs: { hp: 31, atk: 31, def: 22, spa: 13, spd: 20, spe: 28 },
        nature: 'Miedosa',
        location: 'pc',
        habitatId: null,
      },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState('electrico'),
      pokemon: [raichuM, raichuF, pikachuF],
    };
    const zoneId = getHabitatBreedingZones(state.habitats.electrico)[0].id;
    state = (assignPokemonToBreedingZone(state, 'electrico', zoneId, raichuM.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'electrico', zoneId, raichuF.uid, 'breeder') as { ok: true; state: SaveState }).state;
    state = (assignPokemonToBreedingZone(state, 'electrico', zoneId, pikachuF.uid, 'queue') as { ok: true; state: SaveState }).state;

    // 1) Con Raichu ♀ en Pareja, Pikachu ♀ NO es último Pokémon ni última ♀
    expect(getPokemonExposureWarning(state, pikachuF.uid, 'habitat')).toBeNull();
    expect(getPokemonExposureWarning(state, pikachuF.uid, 'release')).toBeNull();

    // 2) Al activar autosuelta (sin autoReleaseFinalStageOnly), Pikachu ♀ sale al hábitat Eléctrico
    const autoRes = updateBreedingZoneOptions(state, 'electrico', zoneId, {
      autoRelease: true,
      autoReleaseFinalStageOnly: false,
    });
    expect(autoRes.ok).toBe(true);
    if (!autoRes.ok) return;
    const movedPika = autoRes.state.pokemon.find((p) => p.uid === pikachuF.uid)!;
    expect(movedPika.location).toBe('habitat');
    expect(movedPika.habitatId).toBe('electrico');
    expect(findBreedingZone(autoRes.state, 'electrico', zoneId)!.queueUids).toHaveLength(0);
  });

  it('mantiene protección de Último Pokémon para Pikachu ♀ único y para Raichu de Alola ♀ único junto a Raichu Kanto', () => {
    const rng = createSeededRng(7702);
    const soloPika = createPokemonInstance(
      { speciesId: 25, level: 12, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );
    const soloState: SaveState = {
      ...createInitialSaveState('electrico'),
      pokemon: [soloPika],
    };
    expect(getPokemonExposureWarning(soloState, soloPika.uid, 'habitat')?.kind).toBe('last_pokemon');

    const raichuM = createPokemonInstance(
      { speciesId: 26, level: 40, gender: 'M', location: 'pc', habitatId: null },
      rng,
    );
    const raichuF = createPokemonInstance(
      { speciesId: 26, level: 40, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );
    const raichuAlolaF = createPokemonInstance(
      { speciesId: 10000, level: 40, gender: 'F', location: 'pc', habitatId: null },
      rng,
    );
    const branchState: SaveState = {
      ...createInitialSaveState('electrico'),
      pokemon: [raichuM, raichuF, raichuAlolaF],
    };
    // Raichu de Alola ♀ es etapa final única: Raichu Kanto NO la desprotege
    expect(getPokemonExposureWarning(branchState, raichuAlolaF.uid, 'habitat')?.kind).toBe(
      'last_pokemon',
    );
  });
});
