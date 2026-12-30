import type {
  BattleProjectile,
  BattleSimulationState,
  BattleVisualEffect,
} from '../engine';
import type { PokemonType } from '../types';

export type VfxOrientation = 'horizontal' | 'vertical';

export interface TypeVfxPalette {
  main: string;
  mid: string;
  core: string;
  glow: string;
}

export const TYPE_VFX_PALETTES: Readonly<Record<PokemonType, TypeVfxPalette>> = {
  Normal: { main: '#cbd5e1', mid: '#e2e8f0', core: '#ffffff', glow: 'rgba(226,232,240,0.45)' },
  Fuego: { main: '#f97316', mid: '#facc15', core: '#fffbeb', glow: 'rgba(249,115,22,0.55)' },
  Agua: { main: '#0ea5e9', mid: '#7dd3fc', core: '#f0f9ff', glow: 'rgba(56,189,248,0.55)' },
  Planta: { main: '#22c55e', mid: '#86efac', core: '#f0fdf4', glow: 'rgba(34,197,94,0.5)' },
  Eléctrico: { main: '#eab308', mid: '#fef08a', core: '#ffffff', glow: 'rgba(250,204,21,0.6)' },
  Hielo: { main: '#22d3ee', mid: '#a5f3fc', core: '#ffffff', glow: 'rgba(103,232,249,0.55)' },
  Lucha: { main: '#ef4444', mid: '#fca5a5', core: '#fff1f2', glow: 'rgba(239,68,68,0.55)' },
  Veneno: { main: '#a855f7', mid: '#d8b4fe', core: '#faf5ff', glow: 'rgba(168,85,247,0.55)' },
  Tierra: { main: '#d97706', mid: '#fcd34d', core: '#fffbeb', glow: 'rgba(217,119,6,0.5)' },
  Volador: { main: '#60a5fa', mid: '#bfdbfe', core: '#ffffff', glow: 'rgba(147,197,253,0.5)' },
  Psíquico: { main: '#ec4899', mid: '#f9a8d4', core: '#fdf2f8', glow: 'rgba(236,72,153,0.55)' },
  Bicho: { main: '#84cc16', mid: '#bef264', core: '#f7fee7', glow: 'rgba(132,204,22,0.5)' },
  Roca: { main: '#b45309', mid: '#d6a26d', core: '#fef3c7', glow: 'rgba(180,83,9,0.45)' },
  Fantasma: { main: '#7c3aed', mid: '#c4b5fd', core: '#f5f3ff', glow: 'rgba(124,58,237,0.58)' },
  Dragón: { main: '#6366f1', mid: '#a5b4fc', core: '#eef2ff', glow: 'rgba(99,102,241,0.58)' },
  Siniestro: { main: '#475569', mid: '#94a3b8', core: '#e2e8f0', glow: 'rgba(100,116,139,0.5)' },
  Acero: { main: '#94a3b8', mid: '#cbd5e1', core: '#ffffff', glow: 'rgba(203,213,225,0.55)' },
  Hada: { main: '#f472b6', mid: '#fbcfe8', core: '#ffffff', glow: 'rgba(244,114,182,0.55)' },
};

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  life: number;
  drag: number;
  shape: 'circle' | 'spark' | 'diamond' | 'leaf' | 'rock';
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
  age: number;
  life: number;
}

export interface ArenaVfxRuntime {
  particles: VfxParticle[];
  afterimages: VfxAfterimage[];
  seenEffectIds: Set<number>;
  shakeTimer: number;
  shakeDuration: number;
  shakeIntensity: number;
  emitTimer: number;
  afterimageTimer: number;
  time: number;
}

export function createArenaVfxRuntime(): ArenaVfxRuntime {
  return {
    particles: [],
    afterimages: [],
    seenEffectIds: new Set<number>(),
    shakeTimer: 0,
    shakeDuration: 0.16,
    shakeIntensity: 0,
    emitTimer: 0,
    afterimageTimer: 0,
    time: 0,
  };
}

const MAX_PARTICLES = 180;
const MAX_AFTERIMAGES = 12;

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
  const additive = type !== 'Roca' && type !== 'Tierra' && type !== 'Siniestro';
  for (let i = 0; i < count; i += 1) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    pushParticle(vfx, {
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: 3 + Math.random() * 4,
      color: i % 3 === 0 ? pal.core : i % 2 === 0 ? pal.mid : pal.main,
      age: 0,
      life: lifeMin + Math.random() * (lifeMax - lifeMin),
      drag: 0.91,
      shape,
      rotation: ang,
      spin: (Math.random() - 0.5) * 9,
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

  // 1) Reaccionar a nuevos efectos del motor (una sola vez por ID)
  for (const fx of sim.effects) {
    if (vfx.seenEffectIds.has(fx.id)) continue;
    vfx.seenEffectIds.add(fx.id);
    if (vfx.seenEffectIds.size > 200) {
      vfx.seenEffectIds.clear();
      vfx.seenEffectIds.add(fx.id);
    }

    const from = project(fx.fromAlong, fx.fromAcross);
    const to = project(fx.toAlong, fx.toAcross);

    if (fx.kind === 'hit') {
      const heavy = fx.radius >= 28;
      spawnBurst(vfx, from.x, from.y, fx.type, heavy ? 18 : 11, 55, heavy ? 170 : 120, 0.22, 0.45);
      triggerScreenShake(vfx, heavy ? 5.5 : 2.5, heavy ? 0.2 : 0.12);
    } else if (fx.kind === 'beam') {
      spawnBurst(vfx, from.x, from.y, fx.type, 10, 40, 110, 0.18, 0.35);
      // Chispas a lo largo del haz
      const pal = TYPE_VFX_PALETTES[fx.type] ?? TYPE_VFX_PALETTES.Normal;
      for (let i = 1; i <= 12; i += 1) {
        const frac = i / 13;
        const bx = from.x + (to.x - from.x) * frac;
        const by = from.y + (to.y - from.y) * frac;
        pushParticle(vfx, {
          x: bx + (Math.random() - 0.5) * 10,
          y: by + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 70,
          vy: (Math.random() - 0.5) * 70,
          size: 3 + Math.random() * 3.5,
          color: i % 2 === 0 ? pal.core : pal.mid,
          age: 0,
          life: 0.22 + Math.random() * 0.2,
          drag: 0.9,
          shape: 'spark',
          rotation: Math.random() * Math.PI * 2,
          spin: 6,
          additive: true,
        });
      }
      triggerScreenShake(vfx, 4.5, 0.18);
    } else if (fx.kind === 'aoe_pulse') {
      spawnBurst(vfx, from.x, from.y, fx.type, 20, 80, 165, 0.28, 0.5);
      triggerScreenShake(vfx, 3.8, 0.16);
    } else if (fx.kind === 'dash_slash') {
      spawnBurst(vfx, to.x, to.y, fx.type, 12, 50, 140, 0.2, 0.38);
      triggerScreenShake(vfx, 3.5, 0.14);
    } else if (fx.kind === 'switch') {
      spawnBurst(vfx, from.x, from.y - 6, 'Eléctrico', 14, 45, 115, 0.25, 0.45);
    } else if (fx.kind === 'heal' || fx.kind === 'buff' || fx.kind === 'debuff' || fx.kind === 'status') {
      const color =
        fx.kind === 'heal'
          ? '#4ade80'
          : fx.kind === 'buff'
            ? '#38bdf8'
            : fx.kind === 'debuff'
              ? '#fb7185'
              : (TYPE_VFX_PALETTES[fx.type]?.mid ?? '#f5d0fe');
      for (let i = 0; i < 10; i += 1) {
        pushParticle(vfx, {
          x: from.x + (Math.random() - 0.5) * 34,
          y: from.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 16,
          vy: fx.kind === 'debuff' ? 25 + Math.random() * 25 : -(30 + Math.random() * 35),
          size: 3 + Math.random() * 2.5,
          color,
          age: 0,
          life: 0.45 + Math.random() * 0.25,
          drag: 0.96,
          shape: fx.kind === 'heal' ? 'diamond' : 'circle',
          rotation: 0,
          spin: 4,
          additive: true,
        });
      }
    }
  }

  // 2) Emisión continua de estelas para proyectiles y cargas de rayo
  vfx.emitTimer += dt;
  if (vfx.emitTimer >= 0.028) {
    vfx.emitTimer = 0;

    for (const proj of sim.projectiles) {
      const pos = project(proj.along, proj.across);
      const pal = TYPE_VFX_PALETTES[proj.move.type] ?? TYPE_VFX_PALETTES.Normal;
      const shape = particleShapeForType(proj.move.type);
      const additive = proj.move.type !== 'Roca' && proj.move.type !== 'Tierra' && proj.move.type !== 'Siniestro';
      for (let k = 0; k < 2; k += 1) {
        pushParticle(vfx, {
          x: pos.x + (Math.random() - 0.5) * 7,
          y: pos.y + (Math.random() - 0.5) * 7,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28 + (proj.move.type === 'Fuego' ? -18 : 0),
          size: 2.5 + Math.random() * 3.5,
          color: k === 0 ? pal.mid : pal.main,
          age: 0,
          life: 0.18 + Math.random() * 0.18,
          drag: 0.92,
          shape,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 8,
          additive,
        });
      }
    }

    // Partículas convergiendo durante la carga de `beam`
    for (const fighter of [sim.playerActive, sim.enemyActive]) {
      if (fighter.buffCast) {
        const pos = project(fighter.along, fighter.across);
        const pal = TYPE_VFX_PALETTES[fighter.buffCast.move.type] ?? TYPE_VFX_PALETTES.Normal;
        const ox = (Math.random() - 0.5) * 34;
        pushParticle(vfx, {
          x: pos.x + ox,
          y: pos.y + 10,
          vx: (Math.random() - 0.5) * 14,
          vy: -(48 + Math.random() * 42),
          size: 3 + Math.random() * 2.5,
          color: Math.random() < 0.45 ? pal.core : pal.mid,
          age: 0,
          life: 0.35,
          drag: 0.96,
          shape: 'diamond',
          rotation: 0,
          spin: 4,
          additive: true,
        });
      }
      if (!fighter.beamTelegraph) continue;
      const pos = project(fighter.along, fighter.across);
      const pal = TYPE_VFX_PALETTES[fighter.beamTelegraph.move.type] ?? TYPE_VFX_PALETTES.Normal;
      const ang = Math.random() * Math.PI * 2;
      const rad = 26 + Math.random() * 16;
      pushParticle(vfx, {
        x: pos.x + Math.cos(ang) * rad,
        y: pos.y + Math.sin(ang) * rad,
        vx: -Math.cos(ang) * rad * 3.2,
        vy: -Math.sin(ang) * rad * 3.2,
        size: 3,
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
    const sz = Math.max(1, p.size * (1 - t * 0.45));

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
      ctx.fillRect(-sz * 1.3, -sz * 0.45, sz * 2.6, sz * 0.9);
    } else if (p.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.2);
      ctx.lineTo(sz * 0.85, 0);
      ctx.lineTo(0, sz * 1.2);
      ctx.lineTo(-sz * 0.85, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'leaf') {
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 1.3, sz * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // rock
      ctx.fillRect(-sz * 0.85, -sz * 0.85, sz * 1.7, sz * 1.7);
    }
    ctx.restore();
  }
}

export function drawStyledProjectile(
  ctx: CanvasRenderingContext2D,
  proj: BattleProjectile,
  project: (along: number, across: number) => { x: number; y: number },
  time: number,
): void {
  const pos = project(proj.along, proj.across);
  const tailPos = project(proj.along - proj.vx * 0.08, proj.across - proj.vy * 0.08);
  const angle = Math.atan2(pos.y - tailPos.y, pos.x - tailPos.x);
  const pal = TYPE_VFX_PALETTES[proj.move.type] ?? TYPE_VFX_PALETTES.Normal;
  const type = proj.move.type;

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  // Halo luminoso exterior
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Proyectil estilizado de debuff/estado (`Malicioso`, `Gruñido`, `Onda Trueno`, etc.)
  if (proj.isDebuff) {
    const pulse = 1 + Math.sin(time * 22) * 0.14;
    // Estela de ondas en espiral
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const x = -i * 2.4;
      const y = Math.sin(time * 26 + i * 0.9) * (3 + i * 0.35);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Doble anillo giratorio con núcleo contrastado
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(0, -4.5);
    ctx.lineTo(-5, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return;
  }

  if (type === 'Fuego' || type === 'Dragón') {
    // Cometa de fuego/dragón con cola flameante y núcleo blanco
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.quadraticCurveTo(2, -9, -15, -4);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-15, 4);
    ctx.quadraticCurveTo(2, 9, 12, 0);
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.ellipse(2, 0, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Eléctrico') {
    // Orbe de plasma + arcos eléctricos zig-zag alrededor
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 16 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.lineTo(Math.cos(a + 0.35) * 10, Math.sin(a + 0.35) * 10);
      ctx.lineTo(Math.cos(a - 0.15) * 14, Math.sin(a - 0.15) * 14);
      ctx.stroke();
    }

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Agua') {
    // Gota/torrente hidrodinámico con reflejo
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.quadraticCurveTo(3, -8, -12, 0);
    ctx.quadraticCurveTo(3, 8, 12, 0);
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.ellipse(2, -1, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'Hielo') {
    // Carámbano cristalino afilado
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(-10, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(-5, 0);
    ctx.lineTo(0, 2.5);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'Planta' || type === 'Bicho') {
    // Hoja/aguijón giratorio
    ctx.rotate(time * 14);
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
  } else if (type === 'Roca' || type === 'Tierra' || type === 'Acero') {
    // Peñasco poligonal giratorio con faceta iluminada
    ctx.rotate(time * 9);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.lineTo(5, -9);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-9, 2);
    ctx.lineTo(-3, 9);
    ctx.lineTo(7, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.moveTo(7, -1);
    ctx.lineTo(4, -7);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-7, 2);
    ctx.lineTo(-2, 7);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(3, -5);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-2, 1);
    ctx.lineTo(4, -1);
    ctx.closePath();
    ctx.fill();
  } else {
    // Orbe energético con anillo orbital (Psíquico, Fantasma, Hada, Veneno, Volador, Lucha, Normal, Siniestro)
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, time * 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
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

    // Capa 1: glow aditivo exterior
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = Math.max(10, 28 * pulse);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    // Capa 2: cuerpo ondulado / zig-zag animado
    const segments = 18;
    ctx.strokeStyle = pal.main;
    ctx.lineWidth = Math.max(5, 14 * pulse);
    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const frac = i / segments;
      const amp = i === 0 || i === segments ? 0 : isElectric ? 9 : 4;
      const wave = isElectric
        ? Math.sin(i * 4.7 + time * 42) * amp
        : Math.sin(i * 1.8 - time * 26) * amp;
      const px = from.x + dx * frac + nx * wave;
      const py = from.y + dy * frac + ny * wave;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Capa 3: núcleo blanco incandescente
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = Math.max(2, 6 * pulse);
    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const frac = i / segments;
      const amp = i === 0 || i === segments ? 0 : isElectric ? 5 : 2;
      const wave = Math.sin(i * 2.4 - time * 30) * amp;
      const px = from.x + dx * frac + nx * wave;
      const py = from.y + dy * frac + ny * wave;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Esfera de energía en la boca del lanzador
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.arc(from.x, from.y, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (fx.kind === 'aoe_pulse') {
    const r = Math.max(10, fx.radius * (0.2 + 0.8 * t));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.glow;
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.35);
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
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(from.x, from.y, Math.max(4, r - 8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'dash_slash') {
    const style = fx.meleeStyle ?? 'impact';
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(to.x, to.y);
    ctx.rotate(ang);

    if (style === 'slash') {
      // 3 zarpazos luminosos paralelos + corte cruzado
      ctx.lineCap = 'round';
      for (const offset of [-10, 0, 10]) {
        ctx.strokeStyle = pal.main;
        ctx.lineWidth = 6 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-18, offset - 12);
        ctx.lineTo(18, offset + 12);
        ctx.stroke();

        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 2.2 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-15, offset - 10);
        ctx.lineTo(15, offset + 10);
        ctx.stroke();
      }
    } else if (style === 'bite') {
      // Mandíbulas energéticas superior e inferior cerrándose al centro
      const gap = Math.max(2, (1 - t) * 18);
      ctx.fillStyle = pal.main;
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 1.8;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-16, sign * (gap + 11));
        ctx.lineTo(-9, sign * gap);
        ctx.lineTo(-3, sign * (gap + 9));
        ctx.lineTo(3, sign * gap);
        ctx.lineTo(9, sign * (gap + 9));
        ctx.lineTo(16, sign * gap);
        ctx.lineTo(16, sign * (gap + 13));
        ctx.lineTo(-16, sign * (gap + 13));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'flurry') {
      // Ráfaga de 3 destellos rápidos en abanico
      for (const [ox, oy, a] of [
        [-10, -10, -0.35],
        [4, 0, 0],
        [-8, 11, 0.35],
      ] as const) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(a);
        ctx.fillStyle = pal.main;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14 * (1 - t * 0.35), 4.5 * (1 - t * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.core;
        ctx.beginPath();
        ctx.ellipse(2, 0, 8 * (1 - t * 0.35), 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // impact: onda de choque concéntrica + núcleo radial fuerte
      const ringR = 10 + t * 24;
      ctx.strokeStyle = pal.main;
      ctx.lineWidth = 8 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, ringR - 6), 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 6; i += 1) {
        const ra = (i * Math.PI) / 3 + t * 0.6;
        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 2.5 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * 6, Math.sin(ra) * 6);
        ctx.lineTo(Math.cos(ra) * (ringR + 8), Math.sin(ra) * (ringR + 8));
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (fx.kind === 'buff') {
    // Aura ascendente de potenciación
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rise = t * 26;
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.ellipse(from.x, from.y + 8 - rise, 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(from.x, from.y + 2 - rise * 1.2, 16, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (fx.kind === 'debuff') {
    // Anillos descendentes morados al impactar un debuff
    const drop = t * 22;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3.5 * (1 - t * 0.45);
    ctx.beginPath();
    ctx.ellipse(from.x, from.y - 16 + drop, 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(from.x, from.y - 10 + drop * 1.15, 15, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'hit') {
    // Starburst + anillo de impacto aditivo
    const r = 8 + t * fx.radius;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 3 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Cruz de destello en estrella
    const arm = (1 - t * 0.4) * (fx.radius * 0.9);
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - arm);
    ctx.lineTo(from.x + 3.5, from.y - 3.5);
    ctx.lineTo(from.x + arm, from.y);
    ctx.lineTo(from.x + 3.5, from.y + 3.5);
    ctx.lineTo(from.x, from.y + arm);
    ctx.lineTo(from.x - 3.5, from.y + 3.5);
    ctx.lineTo(from.x - arm, from.y);
    ctx.lineTo(from.x - 3.5, from.y - 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (fx.kind === 'switch') {
    const r = Math.max(8, fx.radius * (0.3 + t * 0.95));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
