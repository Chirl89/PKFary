import { useEffect, useMemo, useRef } from 'react';
import followerMeta from '../data/followerMeta.json';
import { getSpeciesById } from '../data/speciesCatalog';
import type { HabitatConfig, PokemonInstance } from '../types';
import { getFollowerSpriteUrl, getSpriteUrl } from '../utils/sprites';

/**
 * Canvas compacto y ligero (480×160, proporción 3:1) para la Zona de Cría individual:
 * - Izquierda (1/4 = 0..118 px): corral de la pareja criando (hasta 2 Pokémon).
 * - Valla de madera vertical en x = 120 px.
 * - Derecha (3/4 = 128..476 px): corral de la cola / evaluación (hasta 5 Pokémon).
 */
const CANVAS_WIDTH = 480;
const CANVAS_HEIGHT = 160;
const FENCE_X = 120;

type Direction = 'up' | 'down' | 'left' | 'right';

const DIR_FRAME_BASE: Readonly<Record<Direction, number>> = {
  up: 0,
  down: 2,
  left: 4,
  right: 6,
};

const LARGE_SPECIES_SET = new Set<number>(followerMeta.largeIds);

interface CachedSprite {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
  isFollower: boolean;
}

const spriteCache = new Map<string, CachedSprite>();

function getOrLoadSprite(speciesId: number, slug: string, isShiny: boolean): CachedSprite {
  const key = `${speciesId}:${isShiny ? 's' : 'n'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const img = new Image();
  const entry: CachedSprite = { img, status: 'loading', isFollower: true };
  spriteCache.set(key, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    if (entry.isFollower) {
      entry.isFollower = false;
      img.src = getSpriteUrl(slug, isShiny);
    } else {
      entry.status = 'error';
    }
  };
  img.src = getFollowerSpriteUrl(speciesId, isShiny);
  return entry;
}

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

function getPenBounds(pen: 'breeder' | 'queue'): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  if (pen === 'breeder') {
    return { minX: 28, maxX: FENCE_X - 24, minY: 46, maxY: CANVAS_HEIGHT - 22 };
  }
  return { minX: FENCE_X + 34, maxX: CANVAS_WIDTH - 28, minY: 46, maxY: CANVAS_HEIGHT - 22 };
}

function createWalker(mon: PokemonInstance, pen: 'breeder' | 'queue', index: number): PenWalker {
  const sp = getSpeciesById(mon.speciesId);
  const bounds = getPenBounds(pen);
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

function drawPenBackdrop(ctx: CanvasRenderingContext2D, accentColor: string, isBreedingActive: boolean) {
  // Fondo base cálido/tinte del bioma (más sencillo que el hábitat completo)
  ctx.fillStyle = '#182420';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Suelo con tinte suave del hábitat
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = accentColor;
  ctx.fillRect(8, 8, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 16);
  ctx.restore();

  // Cuadrícula de suelo sutil pixel-art (16×16)
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 16; y < CANVAS_HEIGHT - 12; y += 16) {
    for (let x = 16; x < CANVAS_WIDTH - 12; x += 32) {
      const offset = (y / 16) % 2 === 0 ? 0 : 16;
      ctx.fillRect(x + offset, y, 14, 14);
    }
  }

  // Corral izquierdo (1/4): suelo ligeramente más cálido para la pareja
  ctx.fillStyle = isBreedingActive ? 'rgba(244, 114, 182, 0.10)' : 'rgba(251, 191, 36, 0.06)';
  ctx.fillRect(8, 8, FENCE_X - 10, CANVAS_HEIGHT - 16);

  // Marco perimetral de madera
  ctx.strokeStyle = '#78502e';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, CANVAS_WIDTH - 10, CANVAS_HEIGHT - 10);
  ctx.strokeStyle = '#a16c3e';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 16);

  // Valla vertical divisoria en x = 120 (1/4 pareja | 3/4 cola)
  ctx.fillStyle = '#5c3b1e';
  ctx.fillRect(FENCE_X - 3, 8, 6, CANVAS_HEIGHT - 16);
  ctx.fillStyle = '#a16c3e';
  ctx.fillRect(FENCE_X - 2, 8, 2, CANVAS_HEIGHT - 16);
  for (let py = 16; py < CANVAS_HEIGHT - 12; py += 24) {
    ctx.fillStyle = '#c48b52';
    ctx.fillRect(FENCE_X - 4, py, 8, 10);
    ctx.fillStyle = '#5c3b1e';
    ctx.fillRect(FENCE_X - 4, py + 8, 8, 2);
  }

  // Etiquetas sutiles en la parte superior de cada corral
  ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.fillText(isBreedingActive ? '♥ PAREJA' : 'PAREJA', 16, 22);
  ctx.fillText('COLA / EVALUACIÓN (1× XP)', FENCE_X + 12, 22);
}

interface BreedingZoneSceneProps {
  habitat: HabitatConfig;
  breeders: readonly PokemonInstance[];
  queue: readonly PokemonInstance[];
  isBreedingActive: boolean;
}

export function BreedingZoneScene({
  habitat,
  breeders,
  queue,
  isBreedingActive,
}: BreedingZoneSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkersRef = useRef<PenWalker[]>([]);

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
      return createWalker(mon, pen, idx);
    });
    walkersRef.current = next;
  }, [visibleEntries]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      ctx.imageSmoothingEnabled = false;
      drawPenBackdrop(ctx, habitat.accentColor, isBreedingActive);

      const walkers = walkersRef.current;
      for (const w of walkers) {
        w.timer += dt;
        if (w.state === 'idle') {
          if (w.timer >= w.duration) {
            const bounds = getPenBounds(w.pen);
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
        const sprite = getOrLoadSprite(w.speciesId, w.slug, w.isShiny);

        // Sombra suave bajo el Pokémon
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(Math.round(w.x), Math.round(w.y + 1), w.isLarge ? 14 : 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (sprite.status === 'ready') {
          if (sprite.isFollower) {
            const frameSize = sprite.img.naturalHeight || 32;
            const frameOffset = w.state === 'walk' ? Math.floor(w.stepPhase) % 2 : 0;
            const frameIdx = DIR_FRAME_BASE[w.dir] + frameOffset;
            // Escala compacta: 32×32 exacto (y 48×48 para los grandes de 64×64)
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

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [habitat.accentColor, isBreedingActive]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-inner">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="block aspect-[3/1] w-full"
        style={{ imageRendering: 'pixelated' }}
        aria-label={`Corral visual de Zona de Cría en ${habitat.name}`}
      />
    </div>
  );
}
