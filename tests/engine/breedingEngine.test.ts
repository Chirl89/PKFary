import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreeding,
  assignPokemonToBreedingZone,
  BREEDING_CYCLE_SECONDS,
  buyHabitatBreedingZone,
  canPairBreed,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  getHabitatBreedingZones,
  getOrderedGlobalBreedingZones,
  inheritAbility,
  inheritIvs,
  inheritNature,
  IV_KEYS,
  processBreedingTick,
  resolveInheritedBranchId,
  unlockHabitat,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

describe('BreedingEngine: genética 2+2+2, Ditto, ramas heredables y ciclos', () => {
  it('aplica herencia 2+2+2 IVs con base 50/50 y deriva ±5 acotada en 0..31', () => {
    const parentA = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const parentB = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const rng = createSeededRng(12345);

    let positiveDeltas = 0;
    let negativeDeltas = 0;
    let zeroDeltas = 0;

    for (let i = 0; i < 200; i += 1) {
      const res = inheritIvs(parentA, parentB, rng);
      expect(res.fromParentA).toHaveLength(2);
      expect(res.fromParentB).toHaveLength(2);
      expect(res.variedStats).toHaveLength(2);

      const variedKeys = res.variedStats.map((entry) => entry.stat);
      // Unión de los 6 stats sin repetidos
      expect(new Set([...res.fromParentA, ...res.fromParentB, ...variedKeys]).size).toBe(6);

      for (const key of res.fromParentA) {
        expect(res.ivs[key]).toBe(31);
      }
      for (const key of res.fromParentB) {
        expect(res.ivs[key]).toBe(0);
      }
      for (const entry of res.variedStats) {
        expect(entry.delta).toBeGreaterThanOrEqual(-5);
        expect(entry.delta).toBeLessThanOrEqual(5);
        const base = entry.baseParent === 'A' ? 31 : 0;
        const expected = Math.max(0, Math.min(31, base + entry.delta));
        expect(res.ivs[entry.stat]).toBe(expected);
        if (entry.delta > 0) positiveDeltas += 1;
        else if (entry.delta < 0) negativeDeltas += 1;
        else zeroDeltas += 1;
      }
    }

    expect(positiveDeltas).toBeGreaterThan(0);
    expect(negativeDeltas).toBeGreaterThan(0);
    expect(zeroDeltas).toBeGreaterThan(0);
  });

  it('produce mayoría de 6×31 (~56,25 %) con padres perfectos y deriva simétrica ±5 con padres medios', () => {
    const perfect = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const rngPerfect = createSeededRng(202638);
    const samples = 4000;

    let count6x31 = 0;
    let count5x31 = 0;
    let count4x31 = 0;

    for (let i = 0; i < samples; i += 1) {
      const { ivs } = inheritIvs(perfect, perfect, rngPerfect);
      const perfectStats = IV_KEYS.filter((k) => ivs[k] === 31).length;
      expect(perfectStats).toBeGreaterThanOrEqual(4);
      for (const k of IV_KEYS) {
        expect(ivs[k]).toBeGreaterThanOrEqual(26);
        expect(ivs[k]).toBeLessThanOrEqual(31);
      }
      if (perfectStats === 6) count6x31 += 1;
      else if (perfectStats === 5) count5x31 += 1;
      else if (perfectStats === 4) count4x31 += 1;
    }

    // Teórico: 56,25 % (6×31), 37,5 % (5×31), 6,25 % (4×31)
    expect(count6x31 / samples).toBeGreaterThan(0.53);
    expect(count6x31 / samples).toBeLessThan(0.6);
    expect(count5x31 / samples).toBeGreaterThan(0.34);
    expect(count5x31 / samples).toBeLessThan(0.41);
    expect(count4x31 / samples).toBeGreaterThan(0.04);
    expect(count4x31 / samples).toBeLessThan(0.09);

    // Con padres medios (15), la distribución de los 2 stats variables es simétrica: 50 % igual / 25 % sube / 25 % baja
    const mid = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
    const rngMid = createSeededRng(9938);
    let improved = 0;
    let worsened = 0;
    let unchanged = 0;

    for (let i = 0; i < samples; i += 1) {
      const res = inheritIvs(mid, mid, rngMid);
      for (const entry of res.variedStats) {
        const val = res.ivs[entry.stat];
        expect(val).toBeGreaterThanOrEqual(10);
        expect(val).toBeLessThanOrEqual(20);
        if (val > 15) improved += 1;
        else if (val < 15) worsened += 1;
        else unchanged += 1;
      }
    }

    const totalVaried = samples * 2;
    expect(unchanged / totalVaried).toBeGreaterThan(0.47);
    expect(unchanged / totalVaried).toBeLessThan(0.53);
    expect(improved / totalVaried).toBeGreaterThan(0.22);
    expect(improved / totalVaried).toBeLessThan(0.28);
    expect(worsened / totalVaried).toBeGreaterThan(0.22);
    expect(worsened / totalVaried).toBeLessThan(0.28);
  });

  it('valida reglas de emparejamiento: etapa final M+F, Ditto+especie, nunca Ditto+Ditto ni pre-evoluciones', () => {
    const rng = createSeededRng(11);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);
    const bfM2 = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m2' }, rng);
    const caterpieM = createPokemonInstance({ speciesId: 10, gender: 'M', uid: 'cat_m' }, rng);
    const caterpieF = createPokemonInstance({ speciesId: 10, gender: 'F', uid: 'cat_f' }, rng);
    const ditto1 = createPokemonInstance({ speciesId: 132, uid: 'd1' }, rng);
    const ditto2 = createPokemonInstance({ speciesId: 132, uid: 'd2' }, rng);
    const mewtwo = createPokemonInstance({ speciesId: 150, gender: 'M', uid: 'm2' }, rng);

    expect(canPairBreed(bfM, bfF)).toBe(true);
    expect(canPairBreed(bfM, bfM2)).toBe(false);
    expect(canPairBreed(caterpieM, caterpieF)).toBe(false); // No son etapa final
    expect(canPairBreed(ditto1, bfM)).toBe(true);
    expect(canPairBreed(ditto1, mewtwo)).toBe(true);
    expect(canPairBreed(ditto1, ditto2)).toBe(false); // Nunca Ditto + Ditto
  });

  it('hereda rama evolutiva en Eevee cuando corresponde y usa growthTier de la etapa final', () => {
    const rng = createSeededRng(77);
    const umbreonM = createPokemonInstance({ speciesId: 197, gender: 'M' }, rng);
    const umbreonF = createPokemonInstance({ speciesId: 197, gender: 'F' }, rng);
    const espeonF = createPokemonInstance({ speciesId: 196, gender: 'F' }, rng);
    const flareonF = createPokemonInstance({ speciesId: 136, gender: 'F' }, rng);
    const ditto = createPokemonInstance({ speciesId: 132 }, rng);

    // 2 Umbreon -> hereda Umbreon (197)
    expect(resolveInheritedBranchId(umbreonM, umbreonF)).toBe(197);
    const eggUmbreon = createEggFromParents(umbreonM, umbreonF, rng);
    expect(eggUmbreon.speciesId).toBe(133); // Nace Eevee
    expect(eggUmbreon.inheritedBranchId).toBe(197);

    // Umbreon + Espeon -> ramas finales distintas no pueden mezclarse en cría
    expect(canPairBreed(umbreonM, espeonF)).toBe(false);
    expect(resolveInheritedBranchId(umbreonM, espeonF)).toBeUndefined();

    // Flareon + Ditto -> hereda rama 136
    expect(resolveInheritedBranchId(flareonF, ditto)).toBe(136);
    const eggFlareon = createEggFromParents(flareonF, ditto, rng);
    expect(eggFlareon.inheritedBranchId).toBe(136);

    // Tiempos de incubación según growthTier de la etapa final (Venusaur = slow, Butterfree = fast)
    const venusaurM = createPokemonInstance({ speciesId: 3, gender: 'M' }, rng);
    const venusaurF = createPokemonInstance({ speciesId: 3, gender: 'F' }, rng);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F' }, rng);
    const eggBulba = createEggFromParents(venusaurM, venusaurF, rng);
    const eggCat = createEggFromParents(bfM, bfF, rng);
    expect(eggBulba.totalTicks).toBeGreaterThan(eggCat.totalTicks);
  });

  it('soporta parejas cruzadas monogénero (Nidoking/Nidoqueen, Tauros/Miltank, familia Tyrogue, Solgaleo/Lunala) e incluso con Ditto', () => {
    const rng = createSeededRng(4242);
    const nidoking = createPokemonInstance({ speciesId: 34 }, rng);
    const nidoqueen = createPokemonInstance({ speciesId: 31 }, rng);
    const tauros = createPokemonInstance({ speciesId: 128 }, rng);
    const miltank = createPokemonInstance({ speciesId: 241 }, rng);
    const hitmonchan = createPokemonInstance({ speciesId: 107 }, rng);
    const hitmonlee = createPokemonInstance({ speciesId: 106 }, rng);
    const hitmontopM = createPokemonInstance({ speciesId: 237, gender: 'M' }, rng);
    const hitmontopF = createPokemonInstance({ speciesId: 237, gender: 'F' }, rng);
    const solgaleo = createPokemonInstance({ speciesId: 841 }, rng);
    const lunala = createPokemonInstance({ speciesId: 842 }, rng);
    const ditto = createPokemonInstance({ speciesId: 132 }, rng);

    expect(nidoking.gender).toBe('M');
    expect(nidoqueen.gender).toBe('F');
    expect(hitmonchan.gender).toBe('M');
    expect(hitmonlee.gender).toBe('F');
    expect(solgaleo.gender).toBe('M');
    expect(lunala.gender).toBe('F');

    expect(canPairBreed(nidoking, nidoqueen)).toBe(true);
    expect(canPairBreed(tauros, miltank)).toBe(true);
    expect(canPairBreed(hitmonchan, hitmonlee)).toBe(true);
    expect(canPairBreed(hitmonchan, hitmontopF)).toBe(true);
    expect(canPairBreed(hitmontopM, hitmonlee)).toBe(true);
    expect(canPairBreed(solgaleo, lunala)).toBe(true);

    // Tauros + Ditto produce tanto Tauros (♂) como Miltank (♀)
    const taurosDittoOffspring = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      const egg = createEggFromParents(tauros, ditto, rng);
      taurosDittoOffspring.add(egg.speciesId);
    }
    expect(taurosDittoOffspring.has(128)).toBe(true);
    expect(taurosDittoOffspring.has(241)).toBe(true);

    // Hitmonchan + Hitmonlee -> Tyrogue sin inheritedBranchId
    const eggTyrogue = createEggFromParents(hitmonchan, hitmonlee, rng);
    expect(eggTyrogue.speciesId).toBe(236);
    expect(eggTyrogue.inheritedBranchId).toBeUndefined();

    // Solgaleo + Lunala -> Cosmog sin inheritedBranchId
    const eggCosmog = createEggFromParents(solgaleo, lunala, rng);
    expect(eggCosmog.speciesId).toBe(839);
    expect(eggCosmog.inheritedBranchId).toBeUndefined();
  });

  it('genera 1 huevo por ciclo de growthTier y pausa la cría al 0 % mientras incuba', () => {
    const rng = createSeededRng(2026);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m' }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f' }, rng);

    let state: SaveState = {
      ...createInitialSaveState(),
      pokemon: [bfM, bfF],
    };

    const a1 = assignPokemonToBreeding(state, 'bf_m');
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    const a2 = assignPokemonToBreeding(a1.state, 'bf_f');
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    state = a2.state;

    // Aunque avancen varios ciclos, cada línea evolutiva pone 1 huevo y pasa a incubarlo (progreso 0)
    const tick = processBreedingTick(state, BREEDING_CYCLE_SECONDS.fast * 5, rng);
    expect(tick.eggsCreated).toHaveLength(1);
    expect(tick.state.eggs).toHaveLength(1);
    expect(tick.state.eggs[0].speciesId).toBe(10); // Caterpie (baseStageId)
    expect(tick.state.speciesConfigs[12].breedingProgress ?? 0).toBe(0);
  });

  it('hereda naturaleza con reparto 40 % padre A / 40 % padre B / 20 % aleatoria pura', () => {
    const rng = createSeededRng(404020);
    const parentA = createPokemonInstance({ speciesId: 12, gender: 'M', nature: 'Firme' }, rng);
    const parentB = createPokemonInstance({ speciesId: 12, gender: 'F', nature: 'Modesta' }, rng);

    const samples = 4000;
    let countA = 0;
    let countB = 0;
    const distinctNewNatures = new Set<string>();

    for (let i = 0; i < samples; i += 1) {
      const nature = inheritNature(parentA, parentB, rng);
      if (nature === 'Firme') {
        countA += 1;
      } else if (nature === 'Modesta') {
        countB += 1;
      } else {
        distinctNewNatures.add(nature);
      }
    }

    const rateA = countA / samples;
    const rateB = countB / samples;
    const newRate = (samples - countA - countB) / samples;

    // 40 % + (20 % / 25) = 40.8 % por padre; 20 % * 23/25 = 18.4 % nuevas naturalezas
    expect(rateA).toBeGreaterThan(0.37);
    expect(rateA).toBeLessThan(0.45);
    expect(rateB).toBeGreaterThan(0.37);
    expect(rateB).toBeLessThan(0.45);
    expect(newRate).toBeGreaterThan(0.15);
    expect(newRate).toBeLessThan(0.22);
    expect(distinctNewNatures.size).toBeGreaterThanOrEqual(15);
  });

  it('hereda habilidad 40/40/20 mapeando slots entre etapa final y base, y 40/60 con Ditto', () => {
    const rng = createSeededRng(9001);
    const caterpie = getSpeciesById(10)!; // ['Polvo Escudo', 'Cromolente']
    // Butterfree (#12) tiene ['Ojo Compuesto', 'Cromolente'] -> slot 0 mapea a 'Polvo Escudo'
    const bfSlot0M = createPokemonInstance(
      { speciesId: 12, gender: 'M', ability: 'Ojo Compuesto' },
      rng,
    );
    const bfSlot0F = createPokemonInstance(
      { speciesId: 12, gender: 'F', ability: 'Ojo Compuesto' },
      rng,
    );
    const ditto = createPokemonInstance({ speciesId: 132, ability: 'Flexibilidad' }, rng);

    const samples = 4000;

    // 1. Ambos padres con slot 0 ('Ojo Compuesto' -> 'Polvo Escudo'):
    // 80 % heredado + 10 % (mitad del 20 % aleatorio) = ~90 % 'Polvo Escudo', ~10 % 'Cromolente'
    let unlockedHiddenCount = 0;
    for (let i = 0; i < samples; i += 1) {
      const ab = inheritAbility(bfSlot0M, bfSlot0F, caterpie, rng);
      expect(caterpie.abilities).toContain(ab);
      if (ab === 'Cromolente') {
        unlockedHiddenCount += 1;
      }
    }
    const unlockedRate = unlockedHiddenCount / samples;
    expect(unlockedRate).toBeGreaterThan(0.07);
    expect(unlockedRate).toBeLessThan(0.13);

    // 2. Pareja con Ditto (Opción B: 40 % padre especie / 60 % aleatoria pura):
    // En 2 habilidades: 40 % + 30 % = ~70 % 'Polvo Escudo', ~30 % 'Cromolente' (simétrico A/B)
    for (const [pA, pB] of [
      [bfSlot0M, ditto],
      [ditto, bfSlot0M],
    ] as const) {
      let otherCount = 0;
      for (let i = 0; i < samples; i += 1) {
        const ab = inheritAbility(pA, pB, caterpie, rng);
        expect(caterpie.abilities).toContain(ab);
        if (ab === 'Cromolente') {
          otherCount += 1;
        }
      }
      const otherRate = otherCount / samples;
      expect(otherRate).toBeGreaterThan(0.26);
      expect(otherRate).toBeLessThan(0.34);
    }
  });

  it('ordena Zonas de Cría globales en 3 bloques (atención -> activas -> vacías), respetando habitatOrder y excluyendo bloqueados', () => {
    const rng = createSeededRng(5901);

    // Creamos ejemplares en etapa final:
    // - Fuego: Charizard ♂ en pareja + Charizard ♀ en cola -> canCompletePair = needsAttention = true
    // - Agua: Blastoise ♂ y ♀ en pareja completa (activa sin atención)
    // - Bicho: Butterfree ♂ y ♀ (activa sin atención) en zona 0, y Beedrill ♂ + ♀ en cola en zona 1 (atención)
    const charM = createPokemonInstance({ speciesId: 6, gender: 'M', uid: 'char_m', level: 40 }, rng);
    const charF = createPokemonInstance({ speciesId: 6, gender: 'F', uid: 'char_f', level: 40 }, rng);
    const sqM = createPokemonInstance({ speciesId: 9, gender: 'M', uid: 'sq_m', level: 40 }, rng);
    const sqF = createPokemonInstance({ speciesId: 9, gender: 'F', uid: 'sq_f', level: 40 }, rng);
    const bfM = createPokemonInstance({ speciesId: 12, gender: 'M', uid: 'bf_m', level: 20 }, rng);
    const bfF = createPokemonInstance({ speciesId: 12, gender: 'F', uid: 'bf_f', level: 20 }, rng);
    const catM = createPokemonInstance({ speciesId: 15, gender: 'M', uid: 'cat_m', level: 20 }, rng);
    const catF = createPokemonInstance({ speciesId: 15, gender: 'F', uid: 'cat_f', level: 20 }, rng);

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 500_000,
      pokemon: [charM, charF, sqM, sqF, bfM, bfF, catM, catF],
    };

    // Desbloqueamos Fuego y Agua (Bicho ya está desbloqueado; el resto permanecen bloqueados)
    const uFuego = unlockHabitat(state, 'fuego');
    expect(uFuego.ok).toBe(true);
    if (!uFuego.ok) return;
    state = uFuego.state;

    const uAgua = unlockHabitat(state, 'agua');
    expect(uAgua.ok).toBe(true);
    if (!uAgua.ok) return;
    state = uAgua.state;

    // Subimos Bicho y Fuego a Nv. 2 para comprar 2.ª zona de cría (max 2 en Nv. 2)
    state = {
      ...state,
      habitats: {
        ...state.habitats,
        bicho: { ...state.habitats.bicho, level: 2 },
        fuego: { ...state.habitats.fuego, level: 2 },
        agua: { ...state.habitats.agua, level: 2 },
      },
      // Orden personalizado: Agua primero, luego Fuego, luego Bicho
      habitatOrder: ['agua', 'fuego', 'bicho'],
    };

    for (const hId of ['bicho', 'fuego', 'agua'] as const) {
      const bought = buyHabitatBreedingZone(state, hId);
      expect(bought.ok).toBe(true);
      if (!bought.ok) return;
      state = bought.state;
    }

    const aguaZones = getHabitatBreedingZones(state.habitats.agua);
    const fuegoZones = getHabitatBreedingZones(state.habitats.fuego);
    const bichoZones = getHabitatBreedingZones(state.habitats.bicho);

    // Agua zona 0: Squirtle ♂ + ♀ (activa sin atención), Agua zona 1: vacía
    const r1 = assignPokemonToBreedingZone(state, 'agua', aguaZones[0].id, 'sq_m', 'breeder');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const r2 = assignPokemonToBreedingZone(r1.state, 'agua', aguaZones[0].id, 'sq_f', 'breeder');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    state = r2.state;

    // Fuego zona 0: vacía; Fuego zona 1: Charmander ♂ en pareja + Charmander ♀ en cola -> atención (canCompletePair)
    const r3 = assignPokemonToBreedingZone(state, 'fuego', fuegoZones[1].id, 'char_m', 'breeder');
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    const r3q = assignPokemonToBreedingZone(r3.state, 'fuego', fuegoZones[1].id, 'char_f', 'queue');
    expect(r3q.ok).toBe(true);
    if (!r3q.ok) return;
    state = r3q.state;

    // Bicho zona 0: Butterfree ♂ + ♀ (activa sin atención); Bicho zona 1: Caterpie ♂ + Caterpie ♀ en cola -> atención
    const r4 = assignPokemonToBreedingZone(state, 'bicho', bichoZones[0].id, 'bf_m', 'breeder');
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    const r5 = assignPokemonToBreedingZone(r4.state, 'bicho', bichoZones[0].id, 'bf_f', 'breeder');
    expect(r5.ok).toBe(true);
    if (!r5.ok) return;
    const r6 = assignPokemonToBreedingZone(r5.state, 'bicho', bichoZones[1].id, 'cat_m', 'breeder');
    expect(r6.ok).toBe(true);
    if (!r6.ok) return;
    const r6q = assignPokemonToBreedingZone(r6.state, 'bicho', bichoZones[1].id, 'cat_f', 'queue');
    expect(r6q.ok).toBe(true);
    if (!r6q.ok) return;
    state = r6q.state;

    const ordered = getOrderedGlobalBreedingZones(state);

    // Solo los 3 hábitats desbloqueados × 2 zonas = 6 entradas (ningún hábitat bloqueado)
    expect(ordered).toHaveLength(6);
    expect(ordered.every((e) => state.habitats[e.habitatId].unlocked)).toBe(true);

    // Orden exacto esperado según habitatOrder = ['agua', 'fuego', 'bicho']:
    // Bloque 1 (attention): fuego#1 -> bicho#1
    // Bloque 2 (active):    agua#0  -> bicho#0
    // Bloque 3 (empty):     agua#1  -> fuego#0
    expect(ordered.map((e) => `${e.bucket}:${e.habitatId}:${e.zoneIndex}`)).toEqual([
      'attention:fuego:1',
      'attention:bicho:1',
      'active:agua:0',
      'active:bicho:0',
      'empty:agua:1',
      'empty:fuego:0',
    ]);

    // Si invertimos habitatOrder a ['bicho', 'fuego', 'agua'], cambia el orden dentro de cada bloque
    const reversed = getOrderedGlobalBreedingZones({
      ...state,
      habitatOrder: ['bicho', 'fuego', 'agua'],
    });
    expect(reversed.map((e) => `${e.bucket}:${e.habitatId}:${e.zoneIndex}`)).toEqual([
      'attention:bicho:1',
      'attention:fuego:1',
      'active:bicho:0',
      'active:agua:0',
      'empty:fuego:0',
      'empty:agua:1',
    ]);
  });
});
