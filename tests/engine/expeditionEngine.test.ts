import { describe, expect, it } from 'vitest';
import { EXPEDITION_ZONES, getExpeditionZonesByRegion } from '../../src/data/expeditions';
import {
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
  generateWildEncounter,
  getSeenSpeciesSet,
  getZoneEncounterPool,
  isWildEligibleInOwnRegion,
  LEGENDARY_RADAR_PE_COST,
  markSpeciesSeen,
  performSafariAction,
  processEconomyTick,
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

    // Verificar que cada especie del catálogo pertenece a exactamente 1 región
    const totalInRegions = REGIONS.reduce(
      (acc, r) => acc + getRegionSpecies(r.id).length,
      0,
    );
    expect(totalInRegions).toBe(SPECIES_LIST.length);

    // Simular progresión región por región: las capturables de la región + evoluciones alcanzables
    const obtainableIds = new Set<number>();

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
    };
    expect(canStartExpedition(stateReadyForJohto, 'johto-bosque-encinar').ok).toBe(true);
  });

  it('permite capturar solo 1 Legendario por especie, admite Radar Legendario por 10 PE y los hace inmunes en hábitat', () => {
    const rng = createSeededRng(1101);
    const torreMansion = EXPEDITION_ZONES.find((z) => z.id === 'kanto-torre-pokemon')!;
    const cuevaCeleste = EXPEDITION_ZONES.find((z) => z.id === 'kanto-cueva-celeste')!;
    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;

    // Mew (#151) en Torre Pokémon y Mansión, Mewtwo (#150) en Cueva Celeste, Zapdos (#145) en Central de Energía
    expect(getZoneEncounterPool(torreMansion).legendaries.some((s) => s.id === 151)).toBe(true);
    expect(getZoneEncounterPool(cuevaCeleste).legendaries.some((s) => s.id === 150)).toBe(true);
    expect(getZoneEncounterPool(centralEnergia).legendaries.some((s) => s.id === 145)).toBe(true);

    // Si ya descubrimos/capturamos a Mew (#151), desaparece del pool de Torre Pokémon y Mansión
    const afterMewPool = getZoneEncounterPool(torreMansion, [151]);
    expect(afterMewPool.legendaries.some((s) => s.id === 151)).toBe(false);
    expect(getZoneEncounterPool(cuevaCeleste, [151]).legendaries.some((s) => s.id === 150)).toBe(true);

    // Radar Legendario cuesta 10 PE
    const poorPeState: SaveState = {
      ...createInitialSaveState(),
      money: 5000,
      specialPoints: LEGENDARY_RADAR_PE_COST - 1,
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

    // Exhibición inmune en hábitat: los visitantes NO capturan Legendarios
    let habitatState: SaveState = {
      ...createInitialSaveState(),
      money: 50_000,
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

    const ecoAfter = processEconomyTick(placed.state, VISITOR_CAPTURE_THRESHOLD * 10, rng);
    expect(ecoAfter.visitorCaptures).toHaveLength(0);
    expect(ecoAfter.state.habitats.psiquico.pokemonUids).toEqual(['mew_1']);
    expect(ecoAfter.specialPointsEarned).toBeGreaterThan(0);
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

    // Marcar como visto a Zapdos (#145) no lo elimina del pool de Legendarios hasta capturarlo
    const withSeenZapdos = markSpeciesSeen(started.state, 145);
    expect(getSeenSpeciesSet(withSeenZapdos).has(145)).toBe(true);
    const centralEnergia = EXPEDITION_ZONES.find((z) => z.id === 'kanto-central-energia')!;
    expect(
      getZoneEncounterPool(centralEnergia, withSeenZapdos.discoveredSpeciesIds).legendaries.some(
        (sp) => sp.id === 145,
      ),
    ).toBe(true);
  });

  it('permite mejorar hábitats desbloqueados ampliando capacidad hasta 100', () => {
    let state: SaveState = { ...createInitialSaveState(), money: 200_000 };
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
});
