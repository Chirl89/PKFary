import { useEffect, useMemo, useRef } from 'react';
import followerMeta from '../data/followerMeta.json';
import { hasIllustratedHabitatMap } from '../data/habitatCollisions';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  INCUBATORS_PER_BREEDING_ZONE,
  MAX_BACKLOG_PER_GROUP,
} from '../engine/constants';
import type { Egg, HabitatConfig, PokemonInstance, PokemonType } from '../types';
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
 * - Cero textos dentro del canvas; corazones pixel-art visibles únicamente cuando la pareja tiene afinidad consolidada.
 */
type Direction = 'up' | 'down' | 'left' | 'right';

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

/** Paleta compacta por tipo para el huevo pixel-art dentro de las 2 incubadoras del Rancho. */
const MINI_EGG_COLORS: Readonly<Record<PokemonType, { light: string; base: string; dark: string; spot: string }>> = {
  Normal: { light: '#fbf8f0', base: '#e5dfc9', dark: '#a89f85', spot: '#9ca3af' },
  Fuego: { light: '#fed7aa', base: '#f97316', dark: '#b43c0c', spot: '#facc15' },
  Agua: { light: '#bae6fd', base: '#38bdf8', dark: '#0369a1', spot: '#2563eb' },
  Planta: { light: '#bbf7d0', base: '#4ade80', dark: '#15803d', spot: '#a3e635' },
  Eléctrico: { light: '#fef9c3', base: '#facc15', dark: '#a16207', spot: '#f97316' },
  Hielo: { light: '#f0f9ff', base: '#bae6fd', dark: '#0284c7', spot: '#38bdf8' },
  Lucha: { light: '#fca5a5', base: '#dc2626', dark: '#7f1d1d', spot: '#f59e0b' },
  Veneno: { light: '#e9d5ff', base: '#a855f7', dark: '#581c87', spot: '#ec4899' },
  Tierra: { light: '#fde68a', base: '#d97706', dark: '#78350f', spot: '#a16207' },
  Volador: { light: '#eff6ff', base: '#93c5fd', dark: '#4f46e5', spot: '#60a5fa' },
  Psíquico: { light: '#fbcfe8', base: '#f472b6', dark: '#9d174d', spot: '#a855f7' },
  Bicho: { light: '#ecfccb', base: '#84cc16', dark: '#3f6212', spot: '#22c55e' },
  Roca: { light: '#f5f5f4', base: '#a8a29e', dark: '#57534e', spot: '#d97706' },
  Fantasma: { light: '#ddd6fe', base: '#7c3aed', dark: '#3b0764', spot: '#c084fc' },
  Dragón: { light: '#c7d2fe', base: '#6366f1', dark: '#312e81', spot: '#f43f5e' },
  Siniestro: { light: '#cbd5e1', base: '#475569', dark: '#0f172a', spot: '#f59e0b' },
  Acero: { light: '#f1f5f9', base: '#94a3b8', dark: '#475569', spot: '#38bdf8' },
  Hada: { light: '#fce7f3', base: '#f9a8d4', dark: '#be185d', spot: '#fde047' },
};

/**
 * Rectángulo reservado para las 2 incubadoras en la esquina superior derecha del Rancho
 * (los Pokémon del Rancho no spawnean ni caminan sobre estos 2 cuadros).
 */
function getIncubatorExclusionRect(bounds: {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}) {
  return {
    minX: bounds.maxX - 46,
    maxY: bounds.minY + 8,
  };
}

function samplePenPoint(
  rng: PenWalker,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  pen: 'breeder' | 'queue',
): { x: number; y: number } {
  const excl = pen === 'queue' ? getIncubatorExclusionRect(bounds) : null;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const x = bounds.minX + nextRand(rng) * Math.max(8, bounds.maxX - bounds.minX);
    const y = bounds.minY + nextRand(rng) * Math.max(8, bounds.maxY - bounds.minY);
    if (!excl || x < excl.minX || y > excl.maxY) {
      return { x, y };
    }
  }
  // Fallback garantizado fuera de la esquina reservada
  return {
    x: bounds.minX + nextRand(rng) * Math.max(8, (excl?.minX ?? bounds.maxX) - bounds.minX),
    y: bounds.minY + nextRand(rng) * Math.max(8, bounds.maxY - bounds.minY),
  };
}

/** Dibuja una incubadora pixel-art HGSS (20×24 px) centrada horizontalmente en `cx` con base en `baseY`. */
function drawPixelIncubator(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  egg: Egg | null,
  fallbackType: PokemonType,
  nowMs: number,
  slotIdx: number,
) {
  const x = Math.round(cx - 10);
  const y = Math.round(baseY - 22);

  // Sombra suave bajo la incubadora
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.fillRect(x + 2, baseY - 1, 16, 3);

  // Cúpula trasera (interior oscuro si vacía, brillo tenue índigo si llena)
  ctx.fillStyle = egg ? 'rgba(99, 102, 241, 0.24)' : 'rgba(15, 23, 42, 0.36)';
  ctx.fillRect(x + 3, y + 3, 14, 14);
  ctx.fillRect(x + 5, y + 1, 10, 2);

  // Cojín interior de la base
  ctx.fillStyle = egg ? '#312e81' : '#334155';
  ctx.fillRect(x + 4, y + 15, 12, 2);

  // Huevo pixel-art (10×12 px) si la incubadora está ocupada (sin tiempo ni texto)
  if (egg) {
    const sp = getSpeciesById(egg.speciesId);
    const primaryType = sp?.types[0] ?? fallbackType;
    const secondaryType = sp?.types[1] ?? null;
    const pal = MINI_EGG_COLORS[primaryType] ?? MINI_EGG_COLORS.Normal;
    const spotColor = secondaryType
      ? (MINI_EGG_COLORS[secondaryType]?.base ?? pal.spot)
      : pal.spot;

    // Leve balanceo sutil alterno para dar vida a la incubadora ocupada
    const wobble = Math.sin(nowMs / 700 + slotIdx * 2.1) > 0.85 ? 1 : 0;
    const ex = x + 5 + wobble;
    const ey = y + 5;

    // Contorno del huevo
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(ex + 3, ey, 4, 1);
    ctx.fillRect(ex + 2, ey + 1, 6, 1);
    ctx.fillRect(ex + 1, ey + 2, 8, 2);
    ctx.fillRect(ex, ey + 4, 10, 5);
    ctx.fillRect(ex + 1, ey + 9, 8, 2);
    ctx.fillRect(ex + 2, ey + 11, 6, 1);

    // Cuerpo base
    ctx.fillStyle = pal.base;
    ctx.fillRect(ex + 3, ey + 1, 4, 1);
    ctx.fillRect(ex + 2, ey + 2, 6, 2);
    ctx.fillRect(ex + 1, ey + 4, 8, 5);
    ctx.fillRect(ex + 2, ey + 9, 6, 2);

    // Sombra inferior derecha
    ctx.fillStyle = pal.dark;
    ctx.fillRect(ex + 6, ey + 5, 3, 4);
    ctx.fillRect(ex + 3, ey + 9, 5, 2);

    // Luz superior izquierda + brillo especular
    ctx.fillStyle = pal.light;
    ctx.fillRect(ex + 2, ey + 3, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex + 3, ey + 3, 1, 2);

    // Manchas características del huevo
    ctx.fillStyle = spotColor;
    ctx.fillRect(ex + 5, ey + 4, 2, 2);
    ctx.fillRect(ex + 2, ey + 7, 2, 2);
  }

  // Contorno metálico superior de la cúpula de cristal
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 5, y, 10, 1);
  ctx.fillRect(x + 3, y + 1, 2, 1);
  ctx.fillRect(x + 15, y + 1, 2, 1);
  ctx.fillRect(x + 2, y + 2, 1, 14);
  ctx.fillRect(x + 17, y + 2, 1, 14);

  // Reflejo de cristal (izquierda)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.fillRect(x + 4, y + 3, 1, 5);
  ctx.fillRect(x + 5, y + 2, 2, 1);

  // Pedestal metálico HGSS
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 1, y + 16, 18, 6);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(x + 2, y + 17, 16, 2);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + 2, y + 19, 16, 2);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 3, y + 17, 14, 1);

  // LED de estado en el centro del pedestal (verde brillante = llena, gris apagado = vacía)
  ctx.fillStyle = egg ? '#4ade80' : '#334155';
  ctx.fillRect(x + 9, y + 18, 2, 2);
  if (egg) {
    ctx.fillStyle = '#bbf7d0';
    ctx.fillRect(x + 9, y + 18, 1, 1);
  }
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
  const { x, y } = samplePenPoint(rng, bounds, pen);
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

const PARTICLE_SLOTS: ReadonlyArray<{ xOffset: number; phaseOffset: number; sway: number }> = [
  { xOffset: -24, phaseOffset: 0.0, sway: 4 },
  { xOffset: 0, phaseOffset: 0.33, sway: -3 },
  { xOffset: 22, phaseOffset: 0.66, sway: 3 },
];

function drawAffinityHearts(
  ctx: CanvasRenderingContext2D,
  nowMs: number,
  hasAffinity: boolean,
  heartColor: string,
  nestCenterX: number,
) {
  if (!hasAffinity) return;

  const tBase = nowMs / 1000 / 3.0;

  ctx.save();
  for (let i = 0; i < PARTICLE_SLOTS.length; i += 1) {
    const slot = PARTICLE_SLOTS[i];
    const progress = (tBase + slot.phaseOffset) % 1;
    const alpha =
      progress < 0.18
        ? progress / 0.18
        : progress > 0.72
          ? (1 - progress) / 0.28
          : 1;
    ctx.globalAlpha = Math.max(0, Math.min(0.9, alpha * 0.88));

    const x = nestCenterX + slot.xOffset + Math.sin(progress * Math.PI * 2) * slot.sway;
    const y = 76 - progress * 44;

    drawPixelHeart(ctx, x, y, heartColor);
  }
  ctx.restore();
}

interface BreedingZoneSceneProps {
  habitat: HabitatConfig;
  breeders: readonly PokemonInstance[];
  queue: readonly PokemonInstance[];
  eggs?: readonly Egg[];
  hasAffinity?: boolean;
}

export function BreedingZoneScene({
  habitat,
  breeders,
  queue,
  eggs = [],
  hasAffinity = false,
}: BreedingZoneSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkersRef = useRef<PenWalker[]>([]);
  const eggsRef = useRef<readonly Egg[]>(eggs);

  useEffect(() => {
    eggsRef.current = eggs;
  }, [eggs]);

  const visibleEntries = useMemo(
    () => [
      ...breeders.slice(0, 2).map((mon, idx) => ({ mon, pen: 'breeder' as const, idx })),
      ...queue.slice(0, MAX_BACKLOG_PER_GROUP).map((mon, idx) => ({ mon, pen: 'queue' as const, idx })),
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
            const { x: targetX, y: targetY } = samplePenPoint(w, bounds, w.pen);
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

      const queueBounds = getBreedingPenBounds(habitat.id, 'queue');
      const incBaseY = queueBounds.minY - 8;
      const incCenters = [queueBounds.maxX - 22, queueBounds.maxX + 2];
      const currentEggs = eggsRef.current;

      const sorted = [...walkers].sort((a, b) => a.y - b.y);
      let incubatorsDrawn = false;
      const drawIncubators = () => {
        if (incubatorsDrawn) return;
        incubatorsDrawn = true;
        for (let idx = 0; idx < INCUBATORS_PER_BREEDING_ZONE; idx += 1) {
          drawPixelIncubator(
            ctx,
            incCenters[idx],
            incBaseY,
            currentEggs[idx] ?? null,
            habitat.type,
            now,
            idx,
          );
        }
      };

      for (const w of sorted) {
        if (!incubatorsDrawn && w.y >= incBaseY) {
          drawIncubators();
        }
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
      drawIncubators();

      drawAffinityHearts(ctx, now, hasAffinity, theme.affinityParticle, nestCenterX);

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
  }, [habitat.id, habitat.type, hasAffinity]);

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
