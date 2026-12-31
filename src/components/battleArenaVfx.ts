import type {
  BattleBlinkState,
  BattleConeState,
  BattleFighterRuntime,
  BattleGroundHazard,
  BattleProjectile,
  BattleSimulationState,
  BattleVisualEffect,
} from '../engine';
import type { PokemonType } from '../types';

export type VfxOrientation = 'horizontal' | 'vertical';

export interface TypeVfxPalette {
  dark: string;
  main: string;
  mid: string;
  core: string;
  glow: string;
}

export const TYPE_VFX_PALETTES: Readonly<Record<PokemonType, TypeVfxPalette>> = {
  Normal: { dark: '#334155', main: '#cbd5e1', mid: '#e2e8f0', core: '#ffffff', glow: 'rgba(226,232,240,0.42)' },
  Fuego: { dark: '#7c2d12', main: '#f97316', mid: '#facc15', core: '#fffbeb', glow: 'rgba(249,115,22,0.5)' },
  Agua: { dark: '#0c4a6e', main: '#0ea5e9', mid: '#7dd3fc', core: '#f0f9ff', glow: 'rgba(56,189,248,0.5)' },
  Planta: { dark: '#14532d', main: '#22c55e', mid: '#86efac', core: '#f0fdf4', glow: 'rgba(34,197,94,0.46)' },
  Eléctrico: { dark: '#713f12', main: '#eab308', mid: '#fef08a', core: '#ffffff', glow: 'rgba(250,204,21,0.55)' },
  Hielo: { dark: '#155e75', main: '#22d3ee', mid: '#a5f3fc', core: '#ffffff', glow: 'rgba(103,232,249,0.52)' },
  Lucha: { dark: '#7f1d1d', main: '#ef4444', mid: '#fca5a5', core: '#fff1f2', glow: 'rgba(239,68,68,0.5)' },
  Veneno: { dark: '#4c1d95', main: '#a855f7', mid: '#d8b4fe', core: '#faf5ff', glow: 'rgba(168,85,247,0.52)' },
  Tierra: { dark: '#451a03', main: '#d97706', mid: '#fcd34d', core: '#fffbeb', glow: 'rgba(217,119,6,0.46)' },
  Volador: { dark: '#1e3a8a', main: '#60a5fa', mid: '#bfdbfe', core: '#ffffff', glow: 'rgba(147,197,253,0.48)' },
  Psíquico: { dark: '#831843', main: '#ec4899', mid: '#f9a8d4', core: '#fdf2f8', glow: 'rgba(236,72,153,0.52)' },
  Bicho: { dark: '#365314', main: '#84cc16', mid: '#bef264', core: '#f7fee7', glow: 'rgba(132,204,22,0.48)' },
  Roca: { dark: '#292524', main: '#b45309', mid: '#d6a26d', core: '#fef3c7', glow: 'rgba(180,83,9,0.42)' },
  Fantasma: { dark: '#2e1065', main: '#7c3aed', mid: '#c4b5fd', core: '#f5f3ff', glow: 'rgba(124,58,237,0.55)' },
  Dragón: { dark: '#312e81', main: '#6366f1', mid: '#a5b4fc', core: '#eef2ff', glow: 'rgba(99,102,241,0.55)' },
  Siniestro: { dark: '#0f172a', main: '#475569', mid: '#94a3b8', core: '#e2e8f0', glow: 'rgba(100,116,139,0.46)' },
  Acero: { dark: '#1e293b', main: '#94a3b8', mid: '#cbd5e1', core: '#ffffff', glow: 'rgba(203,213,225,0.5)' },
  Hada: { dark: '#831843', main: '#f472b6', mid: '#fbcfe8', core: '#ffffff', glow: 'rgba(244,114,182,0.52)' },
};

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  outline?: string;
  age: number;
  life: number;
  drag: number;
  gravity?: number;
  shape: 'circle' | 'spark' | 'diamond' | 'leaf' | 'rock' | 'ring';
  rotation: number;
  spin: number;
  additive: boolean;
}

export interface VfxAfterimage {
  x: number;
  y: number;
  speciesId: number;
  speciesSlug: string;
  isShiny: boolean;
  isLarge: boolean;
  frameIdx: number;
  tint: string;
  isEvade?: boolean;
  age: number;
  life: number;
}

export interface VfxShockwave {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  coreColor: string;
  lineWidth: number;
  age: number;
  life: number;
  withRays?: boolean;
}

export interface ArenaVfxRuntime {
  particles: VfxParticle[];
  afterimages: VfxAfterimage[];
  shockwaves: VfxShockwave[];
  projectileTrails: Map<number, Array<{ x: number; y: number }>>;
  hpChipMap: Map<string, number>;
  seenEffectIds: Set<number>;
  shakeTimer: number;
  shakeDuration: number;
  shakeIntensity: number;
  impactFlashTimer: number;
  impactFlashDuration: number;
  impactFlashColor: string;
  /** Frames de hitstop puramente visual (solo 1×/2×, nunca altera el motor determinista). */
  hitstopFrames: number;
  emitTimer: number;
  afterimageTimer: number;
  time: number;
}

export function createArenaVfxRuntime(): ArenaVfxRuntime {
  return {
    particles: [],
    afterimages: [],
    shockwaves: [],
    projectileTrails: new Map(),
    hpChipMap: new Map(),
    seenEffectIds: new Set<number>(),
    shakeTimer: 0,
    shakeDuration: 0.16,
    shakeIntensity: 0,
    impactFlashTimer: 0,
    impactFlashDuration: 0.14,
    impactFlashColor: '#ffffff',
    hitstopFrames: 0,
    emitTimer: 0,
    afterimageTimer: 0,
    time: 0,
  };
}

const MAX_PARTICLES = 420;
const MAX_AFTERIMAGES = 22;
const MAX_TRAIL_POINTS = 12;
const MAX_SHOCKWAVES = 28;

function pushShockwave(vfx: ArenaVfxRuntime, sw: VfxShockwave): void {
  if (vfx.shockwaves.length >= MAX_SHOCKWAVES) {
    vfx.shockwaves.shift();
  }
  vfx.shockwaves.push(sw);
}

function triggerImpactFlash(
  vfx: ArenaVfxRuntime,
  color: string,
  duration = 0.14,
): void {
  vfx.impactFlashColor = color;
  vfx.impactFlashDuration = duration;
  vfx.impactFlashTimer = duration;
}

function pushParticle(vfx: ArenaVfxRuntime, p: VfxParticle): void {
  if (vfx.particles.length >= MAX_PARTICLES) {
    vfx.particles.shift();
  }
  vfx.particles.push(p);
}

export function triggerScreenShake(
  vfx: ArenaVfxRuntime,
  intensity: number,
  duration = 0.16,
): void {
  if (intensity >= vfx.shakeIntensity || vfx.shakeTimer <= 0) {
    vfx.shakeIntensity = intensity;
    vfx.shakeDuration = duration;
    vfx.shakeTimer = duration;
  }
}

function particleShapeForType(type: PokemonType): VfxParticle['shape'] {
  if (type === 'Planta' || type === 'Bicho') return 'leaf';
  if (type === 'Roca' || type === 'Tierra' || type === 'Acero') return 'rock';
  if (type === 'Hielo' || type === 'Hada' || type === 'Psíquico') return 'diamond';
  if (type === 'Eléctrico' || type === 'Fuego' || type === 'Dragón' || type === 'Lucha') {
    return 'spark';
  }
  return 'circle';
}

function spawnBurst(
  vfx: ArenaVfxRuntime,
  x: number,
  y: number,
  type: PokemonType,
  count: number,
  speedMin: number,
  speedMax: number,
  lifeMin: number,
  lifeMax: number,
): void {
  const pal = TYPE_VFX_PALETTES[type] ?? TYPE_VFX_PALETTES.Normal;
  const shape = particleShapeForType(type);
  const isHeavyDebris = type === 'Roca' || type === 'Tierra' || type === 'Acero';
  const additive = !isHeavyDebris && type !== 'Siniestro';
  for (let i = 0; i < count; i += 1) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    pushParticle(vfx, {
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - (isHeavyDebris ? 35 : 0),
      size: 3.2 + Math.random() * 4.2,
      color: i % 3 === 0 ? pal.core : i % 2 === 0 ? pal.mid : pal.main,
      outline: isHeavyDebris ? pal.dark : undefined,
      age: 0,
      life: lifeMin + Math.random() * (lifeMax - lifeMin),
      drag: isHeavyDebris ? 0.94 : 0.9,
      gravity: isHeavyDebris ? 180 : type === 'Fuego' ? -45 : 0,
      shape,
      rotation: ang,
      spin: (Math.random() - 0.5) * 11,
      additive,
    });
  }
}

export function updateArenaVfx(
  vfx: ArenaVfxRuntime,
  sim: BattleSimulationState,
  project: (along: number, across: number) => { x: number; y: number },
  dt: number,
): void {
  vfx.time += dt;
  if (vfx.shakeTimer > 0) {
    vfx.shakeTimer = Math.max(0, vfx.shakeTimer - dt);
  }
  if (vfx.impactFlashTimer > 0) {
    vfx.impactFlashTimer = Math.max(0, vfx.impactFlashTimer - dt);
  }

  // Actualizar barras de daño retardado (chip bar) sobre los sprites activos
  for (const active of [
    sim.playerTeam[sim.playerActive.memberIndex],
    sim.enemyTeam[sim.enemyActive.memberIndex],
  ]) {
    if (!active) continue;
    const ratio = Math.max(0, Math.min(1, active.currentHp / Math.max(1, active.maxHp)));
    const prev = vfx.hpChipMap.get(active.uid);
    if (prev === undefined || prev < ratio) {
      vfx.hpChipMap.set(active.uid, ratio);
    } else if (prev > ratio) {
      vfx.hpChipMap.set(active.uid, Math.max(ratio, prev - dt * 0.55));
    }
  }

  // Avanzar ondas de choque visuales
  for (let i = vfx.shockwaves.length - 1; i >= 0; i -= 1) {
    const sw = vfx.shockwaves[i];
    sw.age += dt;
    if (sw.age >= sw.life) {
      vfx.shockwaves.splice(i, 1);
    }
  }

  // 0) Actualizar estelas (ribbons) de proyectiles vivos
  const activeProjIds = new Set<number>();
  for (const proj of sim.projectiles) {
    activeProjIds.add(proj.id);
    const pos = project(proj.along, proj.across);
    let trail = vfx.projectileTrails.get(proj.id);
    if (!trail) {
      trail = [];
      vfx.projectileTrails.set(proj.id, trail);
    }
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(pos.x - last.x, pos.y - last.y) >= 3.5) {
      trail.push({ x: pos.x, y: pos.y });
      if (trail.length > MAX_TRAIL_POINTS) {
        trail.shift();
      }
    }
  }
  for (const key of vfx.projectileTrails.keys()) {
    if (!activeProjIds.has(key)) {
      vfx.projectileTrails.delete(key);
    }
  }

  // 1) Reaccionar a nuevos efectos del motor (una sola vez por ID)
  for (const fx of sim.effects) {
    if (vfx.seenEffectIds.has(fx.id)) continue;
    vfx.seenEffectIds.add(fx.id);
    if (vfx.seenEffectIds.size > 220) {
      vfx.seenEffectIds.clear();
      vfx.seenEffectIds.add(fx.id);
    }

    const from = project(fx.fromAlong, fx.fromAcross);
    const to = project(fx.toAlong, fx.toAcross);

    if (fx.kind === 'hit') {
      const crit = fx.impactWeight === 'critical';
      const heavy = crit || fx.impactWeight === 'heavy' || fx.radius >= 28;
      const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
      spawnBurst(
        vfx,
        from.x,
        from.y,
        fx.type,
        crit ? 36 : heavy ? 24 : 13,
        70,
        crit ? 255 : heavy ? 195 : 135,
        0.2,
        0.5,
      );
      pushShockwave(vfx, {
        x: from.x,
        y: from.y,
        maxRadius: crit ? 54 : heavy ? 40 : 24,
        color: pal.main,
        coreColor: pal.core,
        lineWidth: crit ? 4.5 : heavy ? 3.2 : 2.2,
        age: 0,
        life: crit ? 0.34 : heavy ? 0.26 : 0.19,
        withRays: crit || heavy,
      });
      triggerScreenShake(vfx, crit ? 8.2 : heavy ? 5.6 : 2.4, crit ? 0.23 : heavy ? 0.18 : 0.11);
      if (crit) {
        vfx.hitstopFrames = Math.max(vfx.hitstopFrames, 4);
        triggerImpactFlash(vfx, '#fef08a', 0.14);
      } else if (heavy) {
        vfx.hitstopFrames = Math.max(vfx.hitstopFrames, 2);
        triggerImpactFlash(vfx, pal.mid, 0.09);
      }
    } else if (fx.kind === 'shockwave') {
      const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
      spawnBurst(vfx, from.x, from.y, fx.type, 16, 100, 195, 0.18, 0.36);
      pushShockwave(vfx, {
        x: from.x,
        y: from.y,
        maxRadius: Math.max(36, fx.radius * 0.95),
        color: pal.main,
        coreColor: pal.core,
        lineWidth: 3.5,
        age: 0,
        life: 0.28,
        withRays: true,
      });
    } else if (fx.kind === 'blink_vanish' || fx.kind === 'blink_appear') {
      const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
      spawnBurst(vfx, from.x, from.y, fx.type, 18, 60, 165, 0.18, 0.36);
      pushShockwave(vfx, {
        x: from.x,
        y: from.y,
        maxRadius: fx.kind === 'blink_appear' ? 42 : 28,
        color: pal.mid,
        coreColor: pal.core,
        lineWidth: fx.kind === 'blink_appear' ? 3.6 : 2.2,
        age: 0,
        life: 0.24,
        withRays: fx.kind === 'blink_appear',
      });
      if (fx.kind === 'blink_appear') {
        triggerScreenShake(vfx, 4.2, 0.14);
      }
    } else if (fx.kind === 'evade_dash') {
      spawnBurst(vfx, from.x, from.y, 'Volador', 12, 50, 130, 0.14, 0.28);
    } else if (fx.kind === 'beam') {
      spawnBurst(vfx, from.x, from.y, fx.type, 12, 50, 130, 0.18, 0.36);
      const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
      for (let i = 1; i <= 14; i += 1) {
        const frac = i / 15;
        const bx = from.x + (to.x - from.x) * frac;
        const by = from.y + (to.y - from.y) * frac;
        pushParticle(vfx, {
          x: bx + (Math.random() - 0.5) * 12,
          y: by + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90,
          size: 3.2 + Math.random() * 3.8,
          color: i % 2 === 0 ? pal.core : pal.mid,
          age: 0,
          life: 0.22 + Math.random() * 0.22,
          drag: 0.9,
          shape: 'spark',
          rotation: Math.random() * Math.PI * 2,
          spin: 8,
          additive: true,
        });
      }
      triggerScreenShake(vfx, 5.0, 0.19);
    } else if (fx.kind === 'aoe_pulse') {
      spawnBurst(vfx, from.x, from.y, fx.type, 22, 85, 180, 0.26, 0.5);
      triggerScreenShake(vfx, 4.2, 0.16);
    } else if (fx.kind === 'dash_slash') {
      spawnBurst(vfx, to.x, to.y, fx.type, 14, 60, 155, 0.2, 0.38);
      triggerScreenShake(vfx, 3.8, 0.14);
    } else if (fx.kind === 'switch') {
      spawnBurst(vfx, from.x, from.y - 6, 'Eléctrico', 16, 50, 130, 0.24, 0.45);
    } else if (fx.kind === 'heal' || fx.kind === 'buff' || fx.kind === 'debuff' || fx.kind === 'status') {
      const color =
        fx.kind === 'heal'
          ? '#4ade80'
          : fx.kind === 'buff'
            ? '#38bdf8'
            : fx.kind === 'debuff'
              ? '#fb7185'
              : (TYPE_VFX_PALETTES[fx.type]?.mid ?? '#f5d0fe');
      for (let i = 0; i < 12; i += 1) {
        pushParticle(vfx, {
          x: from.x + (Math.random() - 0.5) * 36,
          y: from.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 18,
          vy: fx.kind === 'debuff' ? 28 + Math.random() * 28 : -(34 + Math.random() * 40),
          size: 3.2 + Math.random() * 2.8,
          color,
          age: 0,
          life: 0.42 + Math.random() * 0.25,
          drag: 0.96,
          shape: fx.kind === 'heal' ? 'diamond' : 'circle',
          rotation: 0,
          spin: 5,
          additive: true,
        });
      }
    }
  }

  // 2) Emisión continua de partículas de estela, hazards y conos
  vfx.emitTimer += dt;
  if (vfx.emitTimer >= 0.026) {
    vfx.emitTimer = 0;

    for (const proj of sim.projectiles) {
      if (proj.isBasicStrike && Math.random() > 0.45) continue;
      const pos = project(proj.along, proj.across);
      const pal = TYPE_VFX_PALETTES[proj.move.type] ?? TYPE_VFX_PALETTES.Normal;
      const shape = particleShapeForType(proj.move.type);
      const isDebris = proj.move.type === 'Roca' || proj.move.type === 'Tierra' || proj.move.type === 'Acero';
      pushParticle(vfx, {
        x: pos.x + (Math.random() - 0.5) * 8,
        y: pos.y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 32,
        vy: (Math.random() - 0.5) * 32 + (proj.move.type === 'Fuego' ? -24 : 0),
        size: 2.8 + Math.random() * 3.4,
        color: Math.random() < 0.4 ? pal.core : pal.main,
        outline: isDebris ? pal.dark : undefined,
        age: 0,
        life: 0.18 + Math.random() * 0.16,
        drag: 0.91,
        shape,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 9,
        additive: !isDebris && proj.move.type !== 'Siniestro',
      });
    }

    for (const hz of sim.groundHazards) {
      if (Math.random() > 0.55) continue;
      const pos = project(hz.along, hz.across);
      const pal = TYPE_VFX_PALETTES[hz.move.type] ?? TYPE_VFX_PALETTES.Normal;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * hz.radius * 0.85;
      pushParticle(vfx, {
        x: pos.x + Math.cos(ang) * r,
        y: pos.y + Math.sin(ang) * r * 0.72,
        vx: (Math.random() - 0.5) * 20,
        vy: -(26 + Math.random() * 34),
        size: 2.8 + Math.random() * 2.8,
        color: Math.random() < 0.45 ? pal.core : pal.mid,
        age: 0,
        life: 0.34,
        drag: 0.94,
        shape: particleShapeForType(hz.move.type),
        rotation: ang,
        spin: 6,
        additive: hz.move.type !== 'Roca' && hz.move.type !== 'Tierra',
      });
    }

    for (const fighter of [sim.playerActive, sim.enemyActive]) {
      if (fighter.coneState) {
        const cone = fighter.coneState;
        const pos = project(fighter.along, fighter.across);
        const tip = project(
          fighter.along + Math.cos(cone.angle) * cone.range,
          fighter.across + Math.sin(cone.angle) * cone.range,
        );
        const scrAng = Math.atan2(tip.y - pos.y, tip.x - pos.x);
        const pal = TYPE_VFX_PALETTES[cone.move.type] ?? TYPE_VFX_PALETTES.Normal;
        for (let k = 0; k < 2; k += 1) {
          const spread = (Math.random() - 0.5) * cone.spreadRad * 1.9;
          const spd = 190 + Math.random() * 130;
          pushParticle(vfx, {
            x: pos.x + Math.cos(scrAng) * 16,
            y: pos.y + Math.sin(scrAng) * 16,
            vx: Math.cos(scrAng + spread) * spd,
            vy: Math.sin(scrAng + spread) * spd,
            size: 3.2 + Math.random() * 3.8,
            color: k === 0 ? pal.core : pal.mid,
            age: 0,
            life: 0.28 + Math.random() * 0.16,
            drag: 0.93,
            shape: particleShapeForType(cone.move.type),
            rotation: scrAng + spread,
            spin: 8,
            additive: true,
          });
        }
      }
      if (fighter.buffCast) {
        const pos = project(fighter.along, fighter.across);
        const pal = TYPE_VFX_PALETTES[fighter.buffCast.move.type] ?? TYPE_VFX_PALETTES.Normal;
        const ox = (Math.random() - 0.5) * 34;
        pushParticle(vfx, {
          x: pos.x + ox,
          y: pos.y + 10,
          vx: (Math.random() - 0.5) * 14,
          vy: -(52 + Math.random() * 44),
          size: 3.2 + Math.random() * 2.5,
          color: Math.random() < 0.45 ? pal.core : pal.mid,
          age: 0,
          life: 0.34,
          drag: 0.96,
          shape: 'diamond',
          rotation: 0,
          spin: 5,
          additive: true,
        });
      }
      if (!fighter.beamTelegraph) continue;
      const pos = project(fighter.along, fighter.across);
      const pal = TYPE_VFX_PALETTES[fighter.beamTelegraph.move.type] ?? TYPE_VFX_PALETTES.Normal;
      const ang = Math.random() * Math.PI * 2;
      const rad = 28 + Math.random() * 18;
      pushParticle(vfx, {
        x: pos.x + Math.cos(ang) * rad,
        y: pos.y + Math.sin(ang) * rad,
        vx: -Math.cos(ang) * rad * 3.4,
        vy: -Math.sin(ang) * rad * 3.4,
        size: 3.2,
        color: pal.core,
        age: 0,
        life: 0.22,
        drag: 0.98,
        shape: 'spark',
        rotation: ang,
        spin: 0,
        additive: true,
      });
    }
  }

  // 3) Actualizar partículas existentes
  const aliveParticles: VfxParticle[] = [];
  for (const p of vfx.particles) {
    p.age += dt;
    if (p.age >= p.life) continue;
    if (p.gravity) {
      p.vy += p.gravity * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(p.drag, dt * 60);
    p.vy *= Math.pow(p.drag, dt * 60);
    p.rotation += p.spin * dt;
    aliveParticles.push(p);
  }
  vfx.particles = aliveParticles;

  // 4) Actualizar afterimages
  vfx.afterimages = vfx.afterimages.filter((ai) => {
    ai.age += dt;
    return ai.age < ai.life;
  });
}

export function pushDashAfterimage(
  vfx: ArenaVfxRuntime,
  item: Omit<VfxAfterimage, 'age' | 'life'>,
): void {
  if (vfx.afterimages.length >= MAX_AFTERIMAGES) {
    vfx.afterimages.shift();
  }
  vfx.afterimages.push({
    ...item,
    age: 0,
    life: 0.22,
  });
}

export function drawParticles(ctx: CanvasRenderingContext2D, vfx: ArenaVfxRuntime): void {
  for (const p of vfx.particles) {
    const t = p.age / Math.max(0.01, p.life);
    const alpha = Math.max(0, 1 - t);
    const sz = Math.max(1.2, p.size * (1 - t * 0.45));

    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.additive) {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, sz, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'spark') {
      ctx.fillRect(-sz * 1.45, -sz * 0.42, sz * 2.9, sz * 0.84);
    } else if (p.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.3);
      ctx.lineTo(sz * 0.85, 0);
      ctx.lineTo(0, sz * 1.3);
      ctx.lineTo(-sz * 0.85, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'leaf') {
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 1.35, sz * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // rock con contorno oscuro DS
      if (p.outline) {
        ctx.fillStyle = p.outline;
        ctx.fillRect(-sz * 1.05, -sz * 1.05, sz * 2.1, sz * 2.1);
      }
      ctx.fillStyle = p.color;
      ctx.fillRect(-sz * 0.8, -sz * 0.8, sz * 1.6, sz * 1.6);
    }
    ctx.restore();
  }
}

function drawProjectileRibbon(
  ctx: CanvasRenderingContext2D,
  trail: Array<{ x: number; y: number }>,
  pal: TypeVfxPalette,
  maxWidth: number,
  isDarkOrb: boolean,
): void {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i += 1) {
    const frac = i / (trail.length - 1);
    const p0 = trail[i - 1];
    const p1 = trail[i];
    ctx.globalAlpha = frac * 0.58;
    ctx.strokeStyle = isDarkOrb ? pal.dark : pal.main;
    ctx.lineWidth = Math.max(2, maxWidth * frac);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    ctx.globalAlpha = frac * 0.72;
    ctx.strokeStyle = isDarkOrb ? pal.mid : pal.core;
    ctx.lineWidth = Math.max(1, maxWidth * 0.42 * frac);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStyledProjectile(
  ctx: CanvasRenderingContext2D,
  proj: BattleProjectile,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
  vfx?: ArenaVfxRuntime,
): void {
  const pos = project(proj.along, proj.across);
  const tailPos = project(proj.along - proj.vx * 0.08, proj.across - proj.vy * 0.08);
  const angle = Math.atan2(pos.y - tailPos.y, pos.x - tailPos.x);
  const pal = TYPE_VFX_PALETTES[proj.move.type] ?? TYPE_VFX_PALETTES.Normal;
  const type = proj.move.type;
  const isDarkOrb = type === 'Fantasma' || type === 'Siniestro';

  // 1) Estela ribbon siguiendo la trayectoria real (curvas homing y retorno boomerang)
  const trail = vfx?.projectileTrails.get(proj.id);
  if (trail && trail.length >= 2) {
    drawProjectileRibbon(
      ctx,
      trail,
      pal,
      proj.isBasicStrike ? 6 : proj.isBoomerang ? 10 : 12,
      isDarkOrb,
    );
  }

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  // Halo luminoso aditivo sutil
  if (!isDarkOrb) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(0, 0, proj.isBasicStrike ? 10 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Proyectil estilizado de debuff/estado
  if (proj.isDebuff) {
    const pulse = 1 + Math.sin(time * 22) * 0.14;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(0, -5);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return;
  }

  // Boomerang (media luna / cuchilla giratoria con arco de corte)
  if (proj.isBoomerang) {
    ctx.rotate(time * 24);
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 1.4);
    ctx.stroke();

    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(15, -2);
    ctx.quadraticCurveTo(2, -13, -13, -8);
    ctx.quadraticCurveTo(-2, -1, -13, 8);
    ctx.quadraticCurveTo(2, 13, 15, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(12, -1.5);
    ctx.quadraticCurveTo(2, -10, -10, -6);
    ctx.quadraticCurveTo(-1, -1, -10, 6);
    ctx.quadraticCurveTo(2, 10, 12, 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pulso básico rápido entre cooldowns
  if (proj.isBasicStrike) {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.ellipse(0.5, 0, 7.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(2.5, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Anillo de seguimiento para proyectiles teledirigidos (`homing_orb`)
  if (proj.homingTurnRate) {
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, time * 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (type === 'Fuego' || type === 'Dragón') {
    const flicker = Math.sin(time * 32 + proj.id) * 2.5;
    // Contorno oscuro flameante
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.quadraticCurveTo(4, -12, -18, -5 + flicker);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-18, 5 - flicker);
    ctx.quadraticCurveTo(4, 12, 16, 0);
    ctx.fill();

    // Cuerpo flameante
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.quadraticCurveTo(3, -9.5, -14, -3.5 + flicker * 0.7);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-14, 3.5 - flicker * 0.7);
    ctx.quadraticCurveTo(3, 9.5, 13, 0);
    ctx.fill();

    // Núcleo amarillo + blanco
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.ellipse(3, 0, 7.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(5, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Eléctrico') {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i += 1) {
      const a = time * 18 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.lineTo(Math.cos(a + 0.35) * 11, Math.sin(a + 0.35) * 11);
      ctx.lineTo(Math.cos(a - 0.15) * 16, Math.sin(a - 0.15) * 16);
      ctx.stroke();
    }
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Agua') {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(4, -10.5, -14, 0);
    ctx.quadraticCurveTo(4, 10.5, 15, 0);
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(12.5, 0);
    ctx.quadraticCurveTo(3, -8, -11, 0);
    ctx.quadraticCurveTo(3, 8, 12.5, 0);
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.ellipse(2, -1.5, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(5, -2.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Hielo') {
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(0, -8.5);
    ctx.lineTo(-13, 0);
    ctx.lineTo(0, 8.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(14.5, 0);
    ctx.lineTo(0, -6.5);
    ctx.lineTo(-10.5, 0);
    ctx.lineTo(0, 6.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(0, -3);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'Planta' || type === 'Bicho') {
    ctx.rotate(time * 16);
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
  } else if (type === 'Roca' || type === 'Tierra' || type === 'Acero') {
    ctx.rotate(time * 10);
    ctx.fillStyle = '#141210';
    ctx.beginPath();
    ctx.moveTo(11.5, -2.5);
    ctx.lineTo(6.5, -11);
    ctx.lineTo(-7.5, -9);
    ctx.lineTo(-11.5, 2.5);
    ctx.lineTo(-4, 11);
    ctx.lineTo(9, 8.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(9, -1.5);
    ctx.lineTo(5, -8.5);
    ctx.lineTo(-6, -6.5);
    ctx.lineTo(-9, 2);
    ctx.lineTo(-3, 8.5);
    ctx.lineTo(7, 6.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2.5, 1.5);
    ctx.lineTo(5, -1);
    ctx.closePath();
    ctx.fill();
  } else if (isDarkOrb) {
    // Bola Sombra / Pulso Umbrío estilo DS: aura energética exterior + núcleo abisal oscuro
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, time * 12, time * 12 + Math.PI * 1.1);
    ctx.stroke();
  } else {
    // Orbe energético con contorno DS y doble anillo orbital
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 5.5, time * 9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawStyledEffect(
  ctx: CanvasRenderingContext2D,
  fx: BattleVisualEffect,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
): void {
  const t = Math.min(1, fx.age / Math.max(0.01, fx.duration));
  const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
  const from = project(fx.fromAlong, fx.fromAcross);
  const to = project(fx.toAlong, fx.toAcross);

  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - t * 0.85);

  if (fx.kind === 'beam') {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const pulse = 1 - t * 0.45;
    const isElectric = fx.type === 'Eléctrico';

    // Contorno oscuro base para que el rayo contraste fuerte contra la arena
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = Math.max(10, 24 * pulse);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = Math.max(14, 34 * pulse);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    const segments = 18;
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = Math.max(6, 16 * pulse);
    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const frac = i / segments;
      const amp = i === 0 || i === segments ? 0 : isElectric ? 10 : 4.5;
      const wave = isElectric
        ? Math.sin(i * 4.7 + time * 44) * amp
        : Math.sin(i * 1.8 - time * 28) * amp;
      const px = from.x + dx * frac + nx * wave;
      const py = from.y + dy * frac + ny * wave;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = Math.max(2.5, 7 * pulse);
    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const frac = i / segments;
      const amp = i === 0 || i === segments ? 0 : isElectric ? 5.5 : 2;
      const wave = Math.sin(i * 2.4 - time * 32) * amp;
      const px = from.x + dx * frac + nx * wave;
      const py = from.y + dy * frac + ny * wave;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Destello de boca (muzzle flash) de 8 puntas
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(from.x, from.y, 15 * pulse, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + time * 8;
      const arm = (i % 2 === 0 ? 24 : 14) * pulse;
      ctx.strokeStyle = pal.mid;
      ctx.lineWidth = 2.5 * pulse;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(from.x + Math.cos(a) * arm, from.y + Math.sin(a) * arm);
      ctx.stroke();
    }
    ctx.restore();
  } else if (fx.kind === 'aoe_pulse') {
    const r = Math.max(12, fx.radius * (0.2 + 0.8 * t));
    // Anillo oscuro exterior + onda aditiva interior
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 9 * (1 - t * 0.45);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.glow;
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.36);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 6 * (1 - t * 0.4);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(from.x, from.y, Math.max(4, r - 8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'dash_slash') {
    const style = fx.meleeStyle ?? 'impact';
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.save();
    ctx.translate(to.x, to.y);
    ctx.rotate(ang);

    if (style === 'slash') {
      ctx.lineCap = 'round';
      for (const offset of [-11, 0, 11]) {
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 9 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-20, offset - 13);
        ctx.lineTo(20, offset + 13);
        ctx.stroke();

        ctx.strokeStyle = pal.main;
        ctx.lineWidth = 5.5 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-19, offset - 12);
        ctx.lineTo(19, offset + 12);
        ctx.stroke();

        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 2.2 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-16, offset - 10);
        ctx.lineTo(16, offset + 10);
        ctx.stroke();
      }
    } else if (style === 'bite') {
      const gap = Math.max(2, (1 - t) * 20);
      ctx.fillStyle = pal.main;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 2.5;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-18, sign * (gap + 12));
        ctx.lineTo(-10, sign * gap);
        ctx.lineTo(-3, sign * (gap + 10));
        ctx.lineTo(4, sign * gap);
        ctx.lineTo(11, sign * (gap + 10));
        ctx.lineTo(18, sign * gap);
        ctx.lineTo(18, sign * (gap + 14));
        ctx.lineTo(-18, sign * (gap + 14));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'flurry') {
      ctx.globalCompositeOperation = 'lighter';
      for (const [ox, oy, a] of [
        [-11, -11, -0.35],
        [5, 0, 0],
        [-9, 12, 0.35],
      ] as const) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(a);
        ctx.fillStyle = pal.main;
        ctx.beginPath();
        ctx.ellipse(0, 0, 16 * (1 - t * 0.35), 5 * (1 - t * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.core;
        ctx.beginPath();
        ctx.ellipse(2, 0, 9 * (1 - t * 0.35), 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      const ringR = 11 + t * 26;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 10 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = pal.main;
      ctx.lineWidth = 6 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 8; i += 1) {
        const ra = (i * Math.PI) / 4 + t * 0.5;
        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 2.6 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * 7, Math.sin(ra) * 7);
        ctx.lineTo(Math.cos(ra) * (ringR + 10), Math.sin(ra) * (ringR + 10));
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (fx.kind === 'buff') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rise = t * 28;
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3.5 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.ellipse(from.x, from.y + 8 - rise, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(from.x, from.y + 2 - rise * 1.25, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'debuff') {
    const drop = t * 24;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3.8 * (1 - t * 0.45);
    ctx.beginPath();
    ctx.ellipse(from.x, from.y - 16 + drop, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(from.x, from.y - 10 + drop * 1.15, 16, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'hit') {
    const r = 9 + t * fx.radius;
    // Flash blanco instantáneo al impactar (primer 28 % de vida)
    if (t < 0.28) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - t / 0.28) * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(from.x, from.y, fx.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Estrella de 8 puntas con contorno oscuro DS + núcleo brillante
    const arm = (1 - t * 0.35) * (fx.radius * 1.05);
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(t * 0.4);
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? (i % 4 === 0 ? arm + 3 : arm * 0.65 + 2) : 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? (i % 4 === 0 ? arm : arm * 0.62) : 3.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3.2 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'shockwave') {
    const r = Math.max(12, fx.radius * (0.25 + 0.85 * t));
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = Math.max(2, 7.5 * (1 - t));
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = Math.max(1.5, 4.5 * (1 - t));
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = Math.max(1, 2.8 * (1 - t));
    ctx.beginPath();
    ctx.arc(from.x, from.y, Math.max(5, r * 0.7), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'blink_vanish' || fx.kind === 'blink_appear') {
    const h = 44 * (1 - t * 0.35);
    const w = 18 * (fx.kind === 'blink_vanish' ? 1 - t : t);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.ellipse(from.x, from.y - 6, Math.max(3, w), h * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2.8 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.ellipse(from.x, from.y + 4, 20 * (0.4 + t * 0.85), 8 * (0.4 + t * 0.85), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'evade_dash') {
    // 3 líneas paralelas de velocidad estilo anime DS
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const px = -dy / len;
    const py = dx / len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const offset of [-8, 0, 8]) {
      ctx.strokeStyle = offset === 0 ? '#ffffff' : '#7dd3fc';
      ctx.lineWidth = (offset === 0 ? 3.5 : 2) * (1 - t);
      ctx.beginPath();
      ctx.moveTo(from.x + px * offset, from.y + py * offset);
      ctx.lineTo(to.x + px * offset, to.y + py * offset);
      ctx.stroke();
    }
    ctx.restore();
  } else if (fx.kind === 'switch') {
    const r = Math.max(8, fx.radius * (0.3 + t * 0.95));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4.5 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawGroundHazard(
  ctx: CanvasRenderingContext2D,
  hazard: BattleGroundHazard,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
): void {
  const pos = project(hazard.along, hazard.across);
  const pal = TYPE_VFX_PALETTES[hazard.move.type] ?? TYPE_VFX_PALETTES.Normal;
  const remaining = Math.max(0, hazard.duration - hazard.age);
  const fade = remaining < 0.7 ? remaining / 0.7 : Math.min(1, hazard.age / 0.22);
  const pulse = 1 + Math.sin(time * 7 + hazard.id) * 0.045;
  const rx = hazard.radius * pulse;
  const ry = hazard.radius * 0.7 * pulse;
  const cy = pos.y + 4;
  const type = hazard.move.type;

  ctx.save();
  ctx.globalAlpha = 0.88 * fade;

  if (type === 'Fuego' || type === 'Dragón') {
    // Suelo chamuscado + anillo de 8 lenguas de fuego giratorias
    ctx.fillStyle = 'rgba(28, 12, 8, 0.52)';
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i += 1) {
      const a = time * 2.4 + (i * Math.PI) / 4 + hazard.id;
      const fx = pos.x + Math.cos(a) * rx * 0.76;
      const fy = cy + Math.sin(a) * ry * 0.76;
      const h = 11 + Math.sin(time * 16 + i * 2) * 3.5;

      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.moveTo(fx - 7, fy + 2);
      ctx.quadraticCurveTo(fx, fy - h - 3, fx + 7, fy + 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.moveTo(fx - 5.5, fy + 1);
      ctx.quadraticCurveTo(fx, fy - h, fx + 5.5, fy + 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy + 1);
      ctx.quadraticCurveTo(fx, fy - h * 0.58, fx + 3, fy + 1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'Roca' || type === 'Tierra' || type === 'Acero') {
    // Grietas oscuras en el suelo + 7 rocas/púas poligonales con sombra y facetas
    ctx.fillStyle = 'rgba(28, 22, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3 + hazard.id * 0.5;
      ctx.beginPath();
      ctx.moveTo(pos.x, cy);
      ctx.lineTo(pos.x + Math.cos(a) * rx * 0.85, cy + Math.sin(a) * ry * 0.85);
      ctx.stroke();
    }

    for (let i = 0; i < 7; i += 1) {
      const a = (i * Math.PI * 2) / 7 + hazard.id * 0.35;
      const distF = i === 0 ? 0.15 : 0.68;
      const sx = pos.x + Math.cos(a) * rx * distF;
      const sy = cy + Math.sin(a) * ry * distF;

      ctx.fillStyle = 'rgba(9, 13, 18, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 4, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 11);
      ctx.lineTo(sx + 7, sy + 4);
      ctx.lineTo(sx - 7, sy + 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8.5);
      ctx.lineTo(sx + 5, sy + 3);
      ctx.lineTo(sx - 5, sy + 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8.5);
      ctx.lineTo(sx + 1, sy + 3);
      ctx.lineTo(sx - 4.5, sy + 3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'Agua' || type === 'Hielo') {
    // Remolino concéntrico giratorio con 3 brazos de espuma blanca
    ctx.fillStyle = pal.dark;
    ctx.globalAlpha = 0.45 * fade;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.85 * fade;
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let arm = 0; arm < 3; arm += 1) {
      const baseA = time * 3.6 + (arm * Math.PI * 2) / 3;
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let s = 0; s <= 10; s += 1) {
        const frac = s / 10;
        const a = baseA + frac * 1.9;
        const px = pos.x + Math.cos(a) * rx * (0.18 + frac * 0.72);
        const py = cy + Math.sin(a) * ry * (0.18 + frac * 0.72);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else {
    // Charco / campo orgánico burbujeante (Veneno, Planta, Bicho, Eléctrico, etc.)
    ctx.fillStyle = pal.dark;
    ctx.globalAlpha = 0.52 * fade;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.globalAlpha = 0.48 * fade;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.84, ry * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(pos.x, cy, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i += 1) {
      const phase = (time * 1.8 + i * 0.37) % 1;
      const a = (i * Math.PI) / 3 + hazard.id;
      const bx = pos.x + Math.cos(a) * rx * 0.55;
      const by = cy + Math.sin(a) * ry * 0.55 - phase * 6;
      const br = 2.5 + Math.sin(phase * Math.PI) * 3.5;
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, br * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawConeBreath(
  ctx: CanvasRenderingContext2D,
  fighter: BattleFighterRuntime,
  cone: BattleConeState,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
): void {
  const origin = project(fighter.along, fighter.across);
  const tip = project(
    fighter.along + Math.cos(cone.angle) * cone.range,
    fighter.across + Math.sin(cone.angle) * cone.range,
  );
  const screenAngle = Math.atan2(tip.y - origin.y, tip.x - origin.x);
  const screenRange = Math.hypot(tip.x - origin.x, tip.y - origin.y);
  const pal = TYPE_VFX_PALETTES[cone.move.type] ?? TYPE_VFX_PALETTES.Normal;
  const progress = Math.min(1, cone.elapsed / Math.max(0.01, cone.duration));
  const alpha = progress > 0.82 ? (1 - progress) / 0.18 : Math.min(1, progress / 0.12);
  const reachFrac = Math.min(1, progress / 0.22);
  const isIce = cone.move.type === 'Hielo';
  const isWater = cone.move.type === 'Agua';

  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.rotate(screenAngle);

  // Chorro volumétrico de 14 eslabones animados crecientes (adiós cono plano de linterna)
  const linkCount = 14;
  for (let i = 0; i < linkCount; i += 1) {
    const flowPhase = ((i / linkCount) + time * 2.6) % 1;
    const dist = 14 + flowPhase * (screenRange - 18) * reachFrac;
    const sway = Math.sin(time * 22 + i * 1.45) * (4 + flowPhase * 15);
    const radius = 6.5 + flowPhase * 16.5;
    const linkAlpha = alpha * (flowPhase > 0.82 ? (1 - flowPhase) / 0.18 : 1);

    ctx.save();
    ctx.globalAlpha = 0.9 * linkAlpha;
    ctx.translate(dist, sway);

    if (isIce) {
      // Cristales angulosos de Rayo Hielo / Ventisca
      ctx.rotate(time * 6 + i);
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.moveTo(radius * 1.15, 0);
      ctx.lineTo(0, -radius * 0.72);
      ctx.lineTo(-radius * 1.15, 0);
      ctx.lineTo(0, radius * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.moveTo(radius * 0.92, 0);
      ctx.lineTo(0, -radius * 0.55);
      ctx.lineTo(-radius * 0.92, 0);
      ctx.lineTo(0, radius * 0.55);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Puffs volumétricos con contorno DS (Fuego, Dragón, Agua, Veneno, Viento...)
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.main;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.arc(radius * 0.12, -radius * 0.08, radius * 0.64, 0, Math.PI * 2);
      ctx.fill();

      if (flowPhase < 0.65 || isWater) {
        ctx.fillStyle = pal.core;
        ctx.beginPath();
        ctx.arc(
          isWater ? -radius * 0.22 : radius * 0.15,
          isWater ? -radius * 0.25 : 0,
          radius * (isWater ? 0.28 : 0.34),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Destello vivo en la boca del lanzador
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85 * alpha;
  ctx.fillStyle = pal.core;
  ctx.beginPath();
  ctx.arc(14, 0, 10 + Math.sin(time * 36) * 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawShockwaves(
  ctx: CanvasRenderingContext2D,
  vfx: ArenaVfxRuntime,
): void {
  if (vfx.shockwaves.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sw of vfx.shockwaves) {
    const t = Math.min(1, sw.age / Math.max(0.01, sw.life));
    const easeOut = 1 - (1 - t) * (1 - t);
    const r = 6 + sw.maxRadius * easeOut;
    const alpha = Math.max(0, 1 - t);

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - t * 0.55));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = sw.coreColor;
    ctx.lineWidth = Math.max(1, sw.lineWidth * 0.45 * (1 - t * 0.5));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();

    if (sw.withRays && t < 0.72) {
      const rayAlpha = (1 - t / 0.72) * 0.85;
      ctx.globalAlpha = rayAlpha;
      ctx.strokeStyle = sw.coreColor;
      ctx.lineWidth = 2;
      const rayCount = 8;
      for (let i = 0; i < rayCount; i += 1) {
        const ang = (Math.PI * 2 * i) / rayCount + 0.3;
        const innerR = r * 0.55;
        const outerR = r * 1.18;
        ctx.beginPath();
        ctx.moveTo(sw.x + Math.cos(ang) * innerR, sw.y + Math.sin(ang) * innerR);
        ctx.lineTo(sw.x + Math.cos(ang) * outerR, sw.y + Math.sin(ang) * outerR);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawImpactFlash(
  ctx: CanvasRenderingContext2D,
  vfx: ArenaVfxRuntime,
  width: number,
  height: number,
): void {
  if (vfx.impactFlashTimer <= 0) return;
  const frac = Math.min(1, vfx.impactFlashTimer / Math.max(0.01, vfx.impactFlashDuration));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = frac * 0.2;
  ctx.fillStyle = vfx.impactFlashColor;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawBlinkIndicator(
  ctx: CanvasRenderingContext2D,
  blink: BattleBlinkState,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
): void {
  const frac = Math.min(1, blink.elapsed / Math.max(0.01, blink.duration * 0.85));
  const curAlong = blink.originAlong + (blink.targetAlong - blink.originAlong) * frac;
  const curAcross = blink.originAcross + (blink.targetAcross - blink.originAcross) * frac;
  const pos = project(curAlong, curAcross);
  const targetPos = project(blink.targetAlong, blink.targetAcross);
  const pal = TYPE_VFX_PALETTES[blink.move.type] ?? TYPE_VFX_PALETTES.Normal;

  // Telegrafiado estilo PokeRivalsRoyale en el punto de aterrizaje / reaparición
  ctx.save();
  const teleRadius = 26;
  ctx.globalAlpha = 0.22 + frac * 0.28;
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.arc(targetPos.x, targetPos.y, teleRadius * frac, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = pal.mid;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(targetPos.x, targetPos.y, teleRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  if (blink.style === 'dig') {
    // Montículo de tierra con piedras saltando
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 4, 18, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 3, 14, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6a26d';
    ctx.fillRect(pos.x - 7, pos.y - 2, 4, 4);
    ctx.fillRect(pos.x + 4, pos.y - 3, 4, 4);
  } else if (blink.style === 'dive') {
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 4, 16 + Math.sin(time * 12) * 3, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 4, 15 + Math.sin(time * 12) * 3, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (blink.style === 'fly') {
    // Sombra proyectada que se contrae al acercarse el picado
    ctx.fillStyle = 'rgba(9, 13, 18, 0.55)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 6, 18 - frac * 4, 8 - frac * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 13 + Math.sin(time * 16) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Capa atmosférica de clima sobre el Canvas 2D (0 shadowBlur, determinista por `time`).
 * - `sun`: tinte cálido + haces diagonales suaves y motas doradas.
 * - `rain`: tinte azulado frío + 42 gotas diagonales rápidas.
 * - `sandstorm`: tinte ocre + ráfagas horizontales y 48 granos de arena.
 * - `snow`: tinte gélido + 38 copos pixelados con deriva sinusoidal.
 */
export function drawWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  weatherKind: 'sun' | 'rain' | 'sandstorm' | 'snow',
  width: number,
  height: number,
  time: number,
): void {
  ctx.save();

  if (weatherKind === 'sun') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.11)';
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.06 + Math.sin(time * 2.4) * 0.025;
    ctx.fillStyle = `rgba(254, 240, 138, ${pulse.toFixed(3)})`;
    for (let i = 0; i < 4; i += 1) {
      const x0 = ((i * 155 + time * 12) % (width + 180)) - 90;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + 54, 0);
      ctx.lineTo(x0 - 46, height);
      ctx.lineTo(x0 - 100, height);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(254, 249, 195, 0.45)';
    for (let i = 0; i < 16; i += 1) {
      const seed = i * 73.17;
      const x = ((seed * 19 + time * 18) % width + width) % width;
      const y = ((seed * 31 + Math.sin(time * 2 + i) * 14) % height + height) % height;
      ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
  } else if (weatherKind === 'rain') {
    ctx.fillStyle = 'rgba(30, 64, 175, 0.14)';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 44; i += 1) {
      const seed = i * 97.31;
      const speed = 260 + (i % 4) * 45;
      const x = ((seed * 13 - time * speed * 0.28) % (width + 40) + width + 40) % (width + 40) - 20;
      const y = ((seed * 29 + time * speed) % (height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  } else if (weatherKind === 'sandstorm') {
    ctx.fillStyle = 'rgba(180, 120, 48, 0.16)';
    ctx.fillRect(0, 0, width, height);

    // Ráfagas rápidas de viento ocre
    ctx.strokeStyle = 'rgba(253, 224, 155, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const seed = i * 61.9;
      const x = ((seed * 23 + time * 310) % (width + 120)) - 60;
      const y = ((seed * 41) % height) + Math.sin(time * 4 + i) * 6;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 42, y - 4);
    }
    ctx.stroke();

    // Granos de arena
    for (let i = 0; i < 48; i += 1) {
      const seed = i * 53.7;
      const speed = 190 + (i % 5) * 40;
      const x = ((seed * 17 + time * speed) % (width + 20)) - 10;
      const y = ((seed * 37 + Math.sin(time * 5 + i) * 10) % height + height) % height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 243, 199, 0.58)' : 'rgba(217, 119, 6, 0.62)';
      const sz = i % 3 === 0 ? 3 : 2;
      ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
    }
  } else if (weatherKind === 'snow') {
    ctx.fillStyle = 'rgba(165, 243, 252, 0.12)';
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 38; i += 1) {
      const seed = i * 83.13;
      const speed = 42 + (i % 4) * 18;
      const x =
        ((seed * 19 + Math.sin(time * 1.8 + i) * 18 + time * 14) % (width + 20) + width + 20) %
          (width + 20) -
        10;
      const y = ((seed * 31 + time * speed) % (height + 20)) - 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(186, 230, 253, 0.72)';
      const sz = i % 4 === 0 ? 4 : 3;
      ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
    }
  }

  ctx.restore();
}
