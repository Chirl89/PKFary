import { useEffect, useMemo, useRef } from 'react';
import followerMeta from '../data/followerMeta.json';
import { hasIllustratedHabitatMap } from '../data/habitatCollisions';
import { getSpeciesById } from '../data/speciesCatalog';
import type { HabitatConfig, PokemonInstance } from '../types';
import {
  getOrLoadBreedingBackdrop,
  getOrLoadFollowerSprite,
  getOrLoadHabitatBackdrop,
} from '../utils/canvasAssetCache';
import {
  BREEDING_BIOME_THEMES,
  BREEDING_CANVAS_HEIGHT,
  BREEDING_CANVAS_WIDTH,
  getBreedingNestCenterX,
  getBreedingPenBounds,
  hasDedicatedBreedingBackdrop,
  renderBreedingZoneStaticBackdrop,
} from './breedingZoneBackdrop';

/**
 * Canvas compacto y diegético (480×160, proporción 3:1) para la Zona de Cría:
 * - Fondo estático pre-renderizado una sola vez en canvas auxiliar (terreno SoulSilver 1:1,
 *   nido temático por bioma en el cuarto izquierdo, separador temático y props en la zona de cola).
 * - Cero textos dentro del canvas; partículas pixel-art diferencian Afinidad vs. Cría activa.
 */
type Direction = 'up' | 'down' | 'left' | 'right';

export type BreedingVisualPhase = 'affinity' | 'breeding' | 'paused' | 'idle';

const DIR_FRAME_BASE: Readonly<Record<Direction, number>> = {
  up: 0,
  down: 2,
  left: 4,
  right: 6,
};

const LARGE_SPECIES_SET = new Set<number>(followerMeta.largeIds);

interface PenWalker {
  uid: string;
  speciesId: number;
  slug: string;
  isShiny: boolean;
  isLarge: boolean;
  pen: 'breeder' | 'queue';
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  dir: Direction;
  state: 'idle' | 'walk';
  timer: number;
  duration: number;
  stepPhase: number;
  rngState: number;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(w: PenWalker): number {
  let t = (w.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function createWalker(
  habitatId: HabitatConfig['id'],
  mon: PokemonInstance,
  pen: 'breeder' | 'queue',
  index: number,
): PenWalker {
  const sp = getSpeciesById(mon.speciesId);
  const bounds = getBreedingPenBounds(habitatId, pen);
  const seed = hashSeed(`${mon.uid}:${pen}:${index}`);
  const rng = { rngState: seed } as PenWalker;
  const x = bounds.minX + nextRand(rng) * Math.max(8, bounds.maxX - bounds.minX);
  const y = bounds.minY + nextRand(rng) * Math.max(8, bounds.maxY - bounds.minY);
  const dirs: Direction[] = ['down', 'left', 'right', 'up'];
  return {
    uid: mon.uid,
    speciesId: mon.speciesId,
    slug: sp?.slug ?? 'pikachu',
    isShiny: mon.isShiny,
    isLarge: LARGE_SPECIES_SET.has(mon.speciesId),
    pen,
    x,
    y,
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    dir: dirs[seed % dirs.length],
    state: 'idle',
    timer: 0,
    duration: 0.7 + nextRand(rng) * 1.4,
    stepPhase: 0,
    rngState: rng.rngState,
  };
}

/** Corazón pixel-art 5×5 (escala 1:1 o 2:2) sin antialiasing */
function drawPixelHeart(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(rx + 1, ry, 2, 1);
  ctx.fillRect(rx + 4, ry, 2, 1);
  ctx.fillRect(rx, ry + 1, 7, 2);
  ctx.fillRect(rx + 1, ry + 3, 5, 1);
  ctx.fillRect(rx + 2, ry + 4, 3, 1);
  ctx.fillRect(rx + 3, ry + 5, 1, 1);
}

/** Destello/estrella pixel-art 5×5 */
function drawPixelSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(rx + 2, ry, 1, 5);
  ctx.fillRect(rx, ry + 2, 5, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx + 2, ry + 2, 1, 1);
}

const PARTICLE_SLOTS: ReadonlyArray<{ xOffset: number; phaseOffset: number; sway: number }> = [
  { xOffset: -24, phaseOffset: 0.0, sway: 4 },
  { xOffset: 0, phaseOffset: 0.33, sway: -3 },
  { xOffset: 22, phaseOffset: 0.66, sway: 3 },
  { xOffset: -12, phaseOffset: 0.5, sway: -4 },
];

function drawBreedingParticles(
  ctx: CanvasRenderingContext2D,
  nowMs: number,
  phase: BreedingVisualPhase,
  affinityColor: string,
  breedingColor: string,
  nestCenterX: number,
) {
  if (phase !== 'affinity' && phase !== 'breeding') return;

  const isBreeding = phase === 'breeding';
  const count = isBreeding ? 4 : 3;
  const cycleSec = isBreeding ? 2.6 : 3.4;
  const tBase = nowMs / 1000 / cycleSec;

  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const slot = PARTICLE_SLOTS[i];
    const progress = (tBase + slot.phaseOffset) % 1;
    const alpha =
      progress < 0.18
        ? progress / 0.18
        : progress > 0.72
          ? (1 - progress) / 0.28
          : 1;
    ctx.globalAlpha = Math.max(0, Math.min(0.9, alpha * (isBreeding ? 0.9 : 0.78)));

    const x = nestCenterX + slot.xOffset + Math.sin(progress * Math.PI * 2) * slot.sway;
    const y = 76 - progress * 44;

    if (isBreeding && i % 2 === 1) {
      drawPixelSparkle(ctx, x, y, breedingColor);
    } else {
      drawPixelHeart(ctx, x, y, isBreeding ? breedingColor : affinityColor);
    }
  }
  ctx.restore();
}

interface BreedingZoneSceneProps {
  habitat: HabitatConfig;
  breeders: readonly PokemonInstance[];
  queue: readonly PokemonInstance[];
  isBreedingActive: boolean;
  breedingPhase?: BreedingVisualPhase;
}

export function BreedingZoneScene({
  habitat,
  breeders,
  queue,
  isBreedingActive,
  breedingPhase,
}: BreedingZoneSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkersRef = useRef<PenWalker[]>([]);

  const effectivePhase: BreedingVisualPhase =
    breedingPhase ?? (isBreedingActive ? 'breeding' : 'idle');

  const visibleEntries = useMemo(
    () => [
      ...breeders.slice(0, 2).map((mon, idx) => ({ mon, pen: 'breeder' as const, idx })),
      ...queue.slice(0, 5).map((mon, idx) => ({ mon, pen: 'queue' as const, idx })),
    ],
    [breeders, queue],
  );

  useEffect(() => {
    const prevMap = new Map(walkersRef.current.map((w) => [`${w.uid}:${w.pen}`, w]));
    const next: PenWalker[] = visibleEntries.map(({ mon, pen, idx }) => {
      const existing = prevMap.get(`${mon.uid}:${pen}`);
      if (existing && existing.speciesId === mon.speciesId && existing.isShiny === mon.isShiny) {
        return existing;
      }
      return createWalker(habitat.id, mon, pen, idx);
    });
    walkersRef.current = next;
  }, [habitat.id, visibleEntries]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = BREEDING_BIOME_THEMES[habitat.id];
    const hasDedicated = hasDedicatedBreedingBackdrop(habitat.id);
    const hasIllustrated = hasIllustratedHabitatMap(habitat.id);
    const backdropEntry = hasDedicated
      ? getOrLoadBreedingBackdrop(habitat.id)
      : hasIllustrated
        ? getOrLoadHabitatBackdrop(habitat.id)
        : null;
    const nestCenterX = getBreedingNestCenterX(habitat.id);

    // Canvas auxiliar HTML (100 % compatible con iOS Safari/WebKit) para pre-renderizar el fondo estático
    const staticCanvas = document.createElement('canvas');
    staticCanvas.width = BREEDING_CANVAS_WIDTH;
    staticCanvas.height = BREEDING_CANVAS_HEIGHT;
    const staticCtx = staticCanvas.getContext('2d');

    let renderedBackdropStatus: 'none' | 'loading' | 'ready' | 'error' = 'none';

    const syncStaticBackdrop = () => {
      if (!staticCtx) return;
      const nextStatus = backdropEntry ? backdropEntry.status : 'error';
      if (nextStatus === renderedBackdropStatus) return;
      renderedBackdropStatus = nextStatus;
      renderBreedingZoneStaticBackdrop(
        staticCtx,
        habitat.id,
        nextStatus === 'ready' && backdropEntry ? backdropEntry.img : null,
        hasDedicated && nextStatus === 'ready',
      );
    };

    syncStaticBackdrop();

    let rafId = 0;
    let isStopped = false;
    let lastTime = performance.now();

    const frame = (now: number) => {
      if (isStopped) return;
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      syncStaticBackdrop();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(staticCanvas, 0, 0);

      const walkers = walkersRef.current;
      for (const w of walkers) {
        w.timer += dt;
        if (w.state === 'idle') {
          if (w.timer >= w.duration) {
            const bounds = getBreedingPenBounds(habitat.id, w.pen);
            const targetX =
              bounds.minX + nextRand(w) * Math.max(8, bounds.maxX - bounds.minX);
            const targetY =
              bounds.minY + nextRand(w) * Math.max(8, bounds.maxY - bounds.minY);
            const dx = targetX - w.x;
            const dy = targetY - w.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 6) {
              w.fromX = w.x;
              w.fromY = w.y;
              w.toX = targetX;
              w.toY = targetY;
              w.dir =
                Math.abs(dx) >= Math.abs(dy)
                  ? dx >= 0
                    ? 'right'
                    : 'left'
                  : dy >= 0
                    ? 'down'
                    : 'up';
              w.state = 'walk';
              w.timer = 0;
              w.duration = Math.max(0.55, Math.min(2.2, dist / 28));
            } else {
              w.timer = 0;
              w.duration = 0.9 + nextRand(w) * 1.4;
            }
          }
        } else {
          const t = Math.min(1, w.timer / Math.max(0.1, w.duration));
          w.x = w.fromX + (w.toX - w.fromX) * t;
          w.y = w.fromY + (w.toY - w.fromY) * t;
          w.stepPhase += dt * 6;
          if (t >= 1) {
            w.state = 'idle';
            w.timer = 0;
            w.duration = 1.0 + nextRand(w) * 1.8;
          }
        }
      }

      const sorted = [...walkers].sort((a, b) => a.y - b.y);
      for (const w of sorted) {
        const sprite = getOrLoadFollowerSprite(w.speciesId, w.slug, w.isShiny);

        // Sombra suave bajo el Pokémon
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(
          Math.round(w.x),
          Math.round(w.y + 1),
          w.isLarge ? 14 : 10,
          4,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        if (sprite.status === 'ready') {
          if (sprite.isFollowerSheet) {
            const frameSize = sprite.img.naturalHeight || 32;
            const frameOffset = w.state === 'walk' ? Math.floor(w.stepPhase) % 2 : 0;
            const frameIdx = DIR_FRAME_BASE[w.dir] + frameOffset;
            // Escala compacta: 32×32 exacto (y 48×48 para los grandes de 64×64 en el corral compacto)
            const drawSize = frameSize > 32 ? 48 : 32;
            ctx.drawImage(
              sprite.img,
              frameIdx * frameSize,
              0,
              frameSize,
              frameSize,
              Math.round(w.x - drawSize / 2),
              Math.round(w.y - drawSize + 6),
              drawSize,
              drawSize,
            );
          } else {
            const drawSize = 36;
            ctx.drawImage(
              sprite.img,
              Math.round(w.x - drawSize / 2),
              Math.round(w.y - drawSize + 6),
              drawSize,
              drawSize,
            );
          }
        }

        if (w.isShiny) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(Math.round(w.x + 9), Math.round(w.y - 24), 3, 3);
        }
      }

      drawBreedingParticles(
        ctx,
        now,
        effectivePhase,
        theme.affinityParticle,
        theme.breedingParticle,
        nestCenterX,
      );

      rafId = window.requestAnimationFrame(frame);
    };

    const handleVisibility = () => {
      if (isStopped) return;
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(frame);
    }
    return () => {
      isStopped = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      // Liberar textura GPU del canvas auxiliar al desmontar (iOS Safari)
      staticCanvas.width = 0;
      staticCanvas.height = 0;
    };
  }, [habitat.id, effectivePhase]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-inner">
      <canvas
        ref={canvasRef}
        width={BREEDING_CANVAS_WIDTH}
        height={BREEDING_CANVAS_HEIGHT}
        className="block aspect-[3/1] w-full"
        style={{ imageRendering: 'pixelated' }}
        aria-label={`Corral visual de Zona de Cría en ${habitat.name}`}
      />
    </div>
  );
}
