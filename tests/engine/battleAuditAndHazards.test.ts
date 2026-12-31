import { describe, expect, it } from 'vitest';
import movesData from '../../src/data/moves.json';
import {
  assignPokemonToBreedingZone,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import {
  BATTLE_ARENA_ACROSS,
  BATTLE_ARENA_ALONG,
  BATTLE_FIXED_DT,
  createBattleState,
  resolveBattleToCompletion,
  stepBattle,
} from '../../src/engine/battleEngine';
import { createSeededRng } from '../../src/engine/rng';
import { computeHazardAvoidanceSteering } from '../../src/engine/battleAi';
import {
  resolveBattleAttackPattern,
  resolveEffectiveArchetype2D,
} from '../../src/engine/battlePatterns';
import type { MoveDefinition } from '../../src/types';

const ALL_MOVES = movesData as MoveDefinition[];
const MOVE_BY_SLUG = new Map<string, MoveDefinition>(ALL_MOVES.map((m) => [m.slug, m]));

function requireMove(slug: string): MoveDefinition {
  const found = MOVE_BY_SLUG.get(slug);
  if (!found) throw new Error(`Movimiento no encontrado en moves.json: ${slug}`);
  return found;
}

describe('Paso 92.0 — Auditoría de los 691 movimientos y evasión real de hazards', () => {
  it('audita los 691 movimientos con arquetipo efectivo y patrón válidos', () => {
    expect(ALL_MOVES.length).toBe(691);
    const validArch = new Set([
      'melee_dash',
      'projectile',
      'beam',
      'aoe_pulse',
      'buff_self',
      'debuff_target',
      'heal',
    ]);
    for (const move of ALL_MOVES) {
      const resolved = resolveBattleAttackPattern(move);
      expect(validArch.has(resolved.effectiveArchetype2D)).toBe(true);
      expect(resolved.damageScale).toBeGreaterThan(0);
    }
  });

  it('clasifica Ascuas y físicos a distancia como proyectil/abanico/boomerang (no melee ni cono)', () => {
    // Ascuas debe ser proyectil estándar, nunca cono corto
    const ember = resolveBattleAttackPattern(requireMove('ember'));
    expect(ember.pattern).toBe('standard');
    expect(ember.effectiveArchetype2D).toBe('projectile');

    // Físicos a distancia simples -> proyectil
    for (const slug of [
      'rock-throw',
      'rock-tomb',
      'stone-edge',
      'smack-down',
      'poison-sting',
      'ice-shard',
      'spirit-shackle',
      'gunk-shot',
      'pyro-ball',
    ]) {
      const r = resolveBattleAttackPattern(requireMove(slug));
      expect(r.effectiveArchetype2D, slug).toBe('projectile');
      expect(r.pattern, slug).toBe('standard');
    }

    // Físicos y especiales en abanico -> fan_barrage + projectile
    for (const slug of [
      'razor-leaf',
      'rock-slide',
      'rock-blast',
      'pin-missile',
      'icicle-spear',
      'bullet-seed',
      'pay-day',
      'leafage',
      'attack-order',
    ]) {
      const r = resolveBattleAttackPattern(requireMove(slug));
      expect(r.pattern, slug).toBe('fan_barrage');
      expect(r.effectiveArchetype2D, slug).toBe('projectile');
    }

    // Boomerangs a distancia
    for (const slug of ['bonemerang', 'psycho-cut', 'aqua-cutter', 'anchor-shot']) {
      const r = resolveBattleAttackPattern(requireMove(slug));
      expect(r.pattern, slug).toBe('boomerang');
      expect(r.effectiveArchetype2D, slug).toBe('projectile');
    }

    // Rayos reales no degradados a cono
    for (const slug of ['ice-beam', 'psybeam', 'aurora-beam', 'aeroblast']) {
      const r = resolveBattleAttackPattern(requireMove(slug));
      expect(r.effectiveArchetype2D, slug).toBe('beam');
      expect(r.pattern, slug).toBe('standard');
    }

    // Contacto real corregido a melee_dash (no aoe_pulse ni homing_orb ni boomerang)
    for (const slug of ['wing-attack', 'peck', 'drill-peck', 'leaf-blade', 'x-scissor', 'gyro-ball']) {
      expect(resolveEffectiveArchetype2D(requireMove(slug)), slug).toBe('melee_dash');
    }
  });

  it('prioriza salida inmediata de un hazard incluso con dificultad baja (Brock) y bordea junto a la pared', () => {
    // 1) Dentro de un hazard con aiDifficulty baja (Brock ~0.40) intentando avanzar hacia el centro del hazard
    const escapeCenter = computeHazardAvoidanceSteering({
      fighterAlong: 205,
      fighterAcross: 210,
      fighterRadius: 18,
      desiredAlong: 1,
      desiredAcross: 0,
      strafeDir: 1,
      hazards: [{ along: 220, across: 210, radius: 54 }],
      minAlong: 34,
      maxAlong: BATTLE_ARENA_ALONG - 34,
      minAcross: 34,
      maxAcross: BATTLE_ARENA_ACROSS - 34,
      aiDifficulty: 0.25,
    });
    expect(escapeCenter.mode).toBe('escape');
    // Debe alejarse del centro del hazard (hacia along negativo)
    expect(escapeCenter.along).toBeLessThan(0);

    // 2) Hazard pegado al borde izquierdo: debe escapar bordeando hacia el borde libre sin empujar fuera del mapa
    const escapeNearWall = computeHazardAvoidanceSteering({
      fighterAlong: 48,
      fighterAcross: 210,
      fighterRadius: 18,
      desiredAlong: -1,
      desiredAcross: 0,
      strafeDir: 1,
      hazards: [{ along: 74, across: 210, radius: 54 }],
      minAlong: 34,
      maxAlong: BATTLE_ARENA_ALONG - 34,
      minAcross: 34,
      maxAcross: BATTLE_ARENA_ACROSS - 34,
      aiDifficulty: 0.4,
    });
    expect(escapeNearWall.mode).toBe('escape');
    // No debe empujar hacia la pared izquierda (along < -0.5), sino deslizarse a lo largo del borde (|across| alto)
    expect(escapeNearWall.along).toBeGreaterThan(-0.35);
    expect(Math.abs(escapeNearWall.across)).toBeGreaterThan(0.5);
  });

  it('resuelve 2 hazards solapados y realiza rodeo tangencial preventivo en ruta', () => {
    // 1) Atrapado entre 2 hazards solapados en vertical -> debe salir horizontalmente hacia zona despejada
    const escapeDouble = computeHazardAvoidanceSteering({
      fighterAlong: 260,
      fighterAcross: 210,
      fighterRadius: 18,
      desiredAlong: 0,
      desiredAcross: 1,
      strafeDir: 1,
      hazards: [
        { along: 260, across: 178, radius: 52 },
        { along: 260, across: 242, radius: 52 },
      ],
      minAlong: 34,
      maxAlong: BATTLE_ARENA_ALONG - 34,
      minAcross: 34,
      maxAcross: BATTLE_ARENA_ACROSS - 34,
      aiDifficulty: 0.45,
    });
    expect(escapeDouble.mode).toBe('escape');
    expect(Math.abs(escapeDouble.along)).toBeGreaterThan(0.6);

    // 2) Fuera del hazard pero caminando directo hacia él -> rodeo tangencial (`detour`)
    const detour = computeHazardAvoidanceSteering({
      fighterAlong: 130,
      fighterAcross: 210,
      fighterRadius: 18,
      desiredAlong: 1,
      desiredAcross: 0,
      strafeDir: 1,
      hazards: [{ along: 220, across: 210, radius: 48 }],
      minAlong: 34,
      maxAlong: BATTLE_ARENA_ALONG - 34,
      minAcross: 34,
      maxAcross: BATTLE_ARENA_ACROSS - 34,
      aiDifficulty: 0.4,
    });
    expect(detour.mode).toBe('detour');
    expect(Math.abs(detour.across)).toBeGreaterThan(0.45);
  });

  it('sale activamente de un hazard en simulación real y mantiene 100 % de determinismo', () => {
    const options = {
      playerTeam: [
        {
          uid: 'p1',
          speciesId: 4, // Charmander
          level: 50,
          nature: 'Miedosa' as const,
          ability: 'Mar Llamas',
          ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
          evs: { hp: 0, atk: 0, def: 0, spa: 252, spd: 4, spe: 252 },
          isShiny: false,
          gender: 'M' as const,
          location: 'pc' as const,
          habitatId: null,
          moveIds: [requireMove('ember').id, requireMove('scratch').id],
        },
      ],
      enemyTeam: [
        {
          speciesId: 95, // Onix (Brock)
          moveLevel: 20,
          ivValue: 12,
          evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          nature: 'Firme' as const,
        },
      ],
      enemyTrainerName: 'Brock',
      enemyTrainerTitle: 'Líder',
      arenaTheme: 'Roca' as const,
      aiDifficulty: 0.4,
    };

    // Colocar manualmente un hazard hostil justo bajo el jugador y avanzar 1,2 s
    const sim = createBattleState(options);
    const startAlong = sim.playerActive.along;
    const startAcross = sim.playerActive.across;
    sim.groundHazards.push({
      id: 999,
      side: 'enemy',
      attackerMemberIndex: 0,
      move: requireMove('stealth-rock'),
      along: startAlong,
      across: startAcross,
      radius: 54,
      age: 0,
      duration: 6,
      tickTimer: 0.5,
      tickInterval: 0.72,
      slowFactor: 0.86,
      damageScale: 0.42,
    });

    const rng = createSeededRng(4242);
    for (let i = 0; i < 72; i += 1) {
      stepBattle(sim, BATTLE_FIXED_DT, rng);
    }
    const distFromHazard = Math.hypot(
      sim.playerActive.along - startAlong,
      sim.playerActive.across - startAcross,
    );
    expect(distFromHazard).toBeGreaterThan(54);

    // Determinismo bit-a-bit entre dos ejecuciones con la misma semilla
    const runA = resolveBattleToCompletion(createBattleState(options), createSeededRng(7777));
    const runB = resolveBattleToCompletion(createBattleState(options), createSeededRng(7777));
    expect(runA.winner).toBe(runB.winner);
    expect(runA.elapsedSeconds).toBe(runB.elapsedSeconds);
    expect(runA.playerResults).toEqual(runB.playerResults);
  });

  it('permite asignar un Pokémon en Entrenamiento a una Zona de Cría solo con detachFromTraining: true', () => {
    const base = createInitialSaveState();
    const mon = {
      uid: 'train-caterpie-1',
      speciesId: 10,
      gender: 'M' as const,
      isShiny: false,
      nature: 'Firme' as const,
      ability: 'Polvo Escudo',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      level: 10,
      location: 'training' as const,
      habitatId: null,
      trainingMode: 'ev' as const,
      trainingEvStat: 'atk' as const,
    };
    const state = {
      ...base,
      pokemon: [...base.pokemon, mon],
    };
    const zoneId = state.habitats.bicho.breedingZones?.[0]?.id ?? '';
    expect(zoneId).not.toBe('');

    // Sin confirmación explícita sigue bloqueado
    const blocked = assignPokemonToBreedingZone(state, 'bicho', zoneId, mon.uid, 'breeder');
    expect(blocked.ok).toBe(false);

    // Con confirmación (`detachFromTraining: true`) se retira de Entrenamiento y entra a la Zona de Cría
    const allowed = assignPokemonToBreedingZone(state, 'bicho', zoneId, mon.uid, 'breeder', {
      detachFromTraining: true,
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      const updated = allowed.state.pokemon.find((p) => p.uid === mon.uid);
      expect(updated?.location).toBe('breeding');
      expect(updated?.trainingMode).toBeUndefined();
      expect(updated?.trainingEvStat).toBeUndefined();
      expect(allowed.state.habitats.bicho.breedingZones?.[0]?.breederUids).toContain(mon.uid);
    }
  });
});
