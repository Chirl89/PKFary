import { useEffect, useMemo, useRef, useState } from 'react';
import followerMeta from '../data/followerMeta.json';
import {
  COLLISION_COLS,
  COLLISION_ROWS,
  getIllustratedCollisionMask,
  hasIllustratedHabitatMap,
} from '../data/habitatCollisions';
import { getSpeciesById } from '../data/speciesCatalog';
import { calculateVisitorCaptureReward } from '../engine';
import type { HabitatConfig, PokemonInstance } from '../types';
import { formatMoney } from '../utils/formatters';
import {
  getMaxVisibleHabitatPokemon,
  pickSpacedSpawnTiles,
  selectHabitatShowcasePokemon,
} from '../utils/habitatShowcase';
import { LruCache } from '../utils/lruCache';
import {
  getFollowerSpriteUrl,
  getHabitatBackdropUrl,
  getSpriteUrl,
} from '../utils/sprites';
import { getRenderedHabitatMap, type RenderedHabitatMap } from './habitatTilemaps';
import { TypeIcon } from './TypeIcon';

/**
 * Resolución lógica 640×320 (exacta 2:1):
 * - Los sprites acompañantes de ChirlGold (32×32 y 64×64) se dibujan a escala
 *   entera 1:1 exacta (cero deformación de píxeles) con proporción auténtica
 *   de Pokémon SoulSilver (10 % de la altura del mapa, bajo la copa de los árboles).
 */
const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 320;
const CELL_W = CANVAS_WIDTH / COLLISION_COLS;
const CELL_H = CANVAS_HEIGHT / COLLISION_ROWS;

type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Orden de frames verificado en las hojas extraídas de `a/0/8/1` (ChirlGold/HGSS):
 * 0-1: arriba (espalda), 2-3: abajo (frente), 4-5: izquierda, 6-7: derecha.
 */
const DIR_FRAME_BASE: Readonly<Record<Direction, number>> = {
  up: 0,
  down: 2,
  left: 4,
  right: 6,
};

const DIR_DELTAS: ReadonlyArray<{ dir: Direction; dc: number; dr: number }> = [
  { dir: 'up', dc: 0, dr: -1 },
  { dir: 'down', dc: 0, dr: 1 },
  { dir: 'left', dc: -1, dr: 0 },
  { dir: 'right', dc: 1, dr: 0 },
];

const LARGE_SPECIES_SET = new Set<number>(followerMeta.largeIds);

const MAX_CACHED_BACKDROPS = 6;
const MAX_CACHED_SPRITES = 140;

interface CachedBackdropEntry {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
}

const backdropImageCache = new LruCache<string, CachedBackdropEntry>(
  MAX_CACHED_BACKDROPS,
  (_key, evicted) => {
    evicted.img.onload = null;
    evicted.img.onerror = null;
    evicted.img.src = '';
  },
);

function getOrLoadHabitatBackdrop(habitatId: string): CachedBackdropEntry {
  const existing = backdropImageCache.get(habitatId);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedBackdropEntry = { img, status: 'loading' };
  backdropImageCache.set(habitatId, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = getHabitatBackdropUrl(habitatId);
  return entry;
}

interface CachedSpriteEntry {
  img: HTMLImageElement;
  status: 'loading' | 'ready' | 'error';
  isFollowerSheet: boolean;
}

const spriteImageCache = new LruCache<string, CachedSpriteEntry>(
  MAX_CACHED_SPRITES,
  (_key, evicted) => {
    evicted.img.onload = null;
    evicted.img.onerror = null;
    evicted.img.src = '';
  },
);

function getOrLoadSprite(
  speciesId: number,
  slug: string,
  isShiny: boolean,
): CachedSpriteEntry {
  const key = `${speciesId}:${isShiny ? 's' : 'n'}`;
  const existing = spriteImageCache.get(key);
  if (existing) return existing;

  const img = new Image();
  const entry: CachedSpriteEntry = {
    img,
    status: 'loading',
    isFollowerSheet: true,
  };
  spriteImageCache.set(key, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    if (entry.isFollowerSheet) {
      entry.isFollowerSheet = false;
      img.src = getSpriteUrl(slug, isShiny);
    } else {
      entry.status = 'error';
    }
  };
  img.src = getFollowerSpriteUrl(speciesId, isShiny);
  return entry;
}

interface WalkerEntity {
  uid: string;
  pokemon: PokemonInstance;
  speciesName: string;
  speciesSlug: string;
  isLegendary: boolean;
  isLarge: boolean;
  col: number;
  row: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  x: number;
  y: number;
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

function nextRand(entity: WalkerEntity): number {
  let t = (entity.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function cellFootX(col: number): number {
  return (col + 0.5) * CELL_W;
}

function cellFootY(row: number): number {
  return (row + 0.85) * CELL_H;
}

interface HabitatSceneProps {
  habitat: HabitatConfig;
  level?: number;
  capacity?: number;
  pokemonList: PokemonInstance[];
  onSelectPokemon: (pokemon: PokemonInstance) => void;
}

export function HabitatScene({
  habitat,
  level = 1,
  capacity,
  pokemonList,
  onSelectPokemon,
}: HabitatSceneProps) {
  const [pageOffset, setPageOffset] = useState(0);
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkersRef = useRef<WalkerEntity[]>([]);
  const onSelectRef = useRef(onSelectPokemon);
  useEffect(() => {
    onSelectRef.current = onSelectPokemon;
  }, [onSelectPokemon]);

  const maxVisible = getMaxVisibleHabitatPokemon(level, capacity);

  const showcase = useMemo(
    () => selectHabitatShowcasePokemon(pokemonList, pageOffset, maxVisible),
    [pokemonList, pageOffset, maxVisible],
  );

  const { visible: visiblePokemon, uniqueSpeciesCount, totalPages } = showcase;

  const visibleSignature = useMemo(
    () =>
      visiblePokemon
        .map((m) => `${m.uid}:${m.speciesId}:${m.isShiny ? 1 : 0}`)
        .join('|'),
    [visiblePokemon],
  );

  const visiblePokemonRef = useRef(visiblePokemon);
  useEffect(() => {
    visiblePokemonRef.current = visiblePokemon;
    const byUid = new Map(visiblePokemon.map((m) => [m.uid, m]));
    for (const w of walkersRef.current) {
      const fresh = byUid.get(w.uid);
      if (fresh) w.pokemon = fresh;
    }
  }, [visiblePokemon]);

  // Sincronizar entidades caminantes usando la máscara de colisión exacta del bioma
  useEffect(() => {
    const currentList = visiblePokemonRef.current;
    const collisionMask = getIllustratedCollisionMask(habitat.id);
    const fallbackMap: RenderedHabitatMap | null = collisionMask
      ? null
      : getRenderedHabitatMap(habitat.id);

    const walkableList = collisionMask ? collisionMask.walkable : (fallbackMap?.walkable ?? []);
    const isCellWalkable = (c: number, r: number) =>
      collisionMask
        ? collisionMask.isWalkable(c, r)
        : Boolean(fallbackMap?.isWalkable(c, r));

    const prevByUid = new Map(walkersRef.current.map((w) => [w.uid, w]));
    const occupied = new Set<string>();
    const nextWalkers: WalkerEntity[] = [];
    const toSpawn: Array<{
      mon: PokemonInstance;
      speciesName: string;
      speciesSlug: string;
      isLegendary: boolean;
      isLarge: boolean;
    }> = [];

    for (const mon of currentList) {
      const species = getSpeciesById(mon.speciesId);
      if (!species) continue;

      const prev = prevByUid.get(mon.uid);
      if (prev && isCellWalkable(prev.col, prev.row)) {
        occupied.add(`${prev.col},${prev.row}`);
        prev.pokemon = mon;
        prev.speciesName = species.name;
        prev.speciesSlug = species.slug;
        prev.isLegendary = species.isLegendary;
        prev.isLarge = LARGE_SPECIES_SET.has(species.id);
        nextWalkers.push(prev);
      } else {
        toSpawn.push({
          mon,
          speciesName: species.name,
          speciesSlug: species.slug,
          isLegendary: species.isLegendary,
          isLarge: LARGE_SPECIES_SET.has(species.id),
        });
      }
    }

    if (toSpawn.length > 0) {
      const spawnSeed = hashSeed(`${habitat.id}:${toSpawn[0].mon.uid}`);
      const spacedTiles = pickSpacedSpawnTiles(walkableList, occupied, toSpawn.length, spawnSeed);
      const dirs: Direction[] = ['down', 'left', 'right', 'up'];

      toSpawn.forEach((item, idx) => {
        const seed = hashSeed(`${habitat.id}:${item.mon.uid}`);
        const startTile = spacedTiles[idx] ?? walkableList[0] ?? { col: 11, row: 5 };
        const sx = cellFootX(startTile.col);
        const sy = cellFootY(startTile.row);

        nextWalkers.push({
          uid: item.mon.uid,
          pokemon: item.mon,
          speciesName: item.speciesName,
          speciesSlug: item.speciesSlug,
          isLegendary: item.isLegendary,
          isLarge: item.isLarge,
          col: startTile.col,
          row: startTile.row,
          fromX: sx,
          fromY: sy,
          toX: sx,
          toY: sy,
          x: sx,
          y: sy,
          dir: dirs[seed % dirs.length],
          state: 'idle',
          timer: 0,
          duration: 0.15 + ((seed >> 4) % 8) * 0.08,
          stepPhase: 0,
          rngState: seed || 1,
        });
      });
    }

    walkersRef.current = nextWalkers;
  }, [habitat.id, visibleSignature]);

  // Bucle de renderizado Canvas 2D pixel-art (pausa automáticamente si la pestaña está oculta)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const collisionMask = getIllustratedCollisionMask(habitat.id);
    const hasIllustrated = hasIllustratedHabitatMap(habitat.id);
    const backdrop = hasIllustrated ? getOrLoadHabitatBackdrop(habitat.id) : null;
    const fallbackMap = getRenderedHabitatMap(habitat.id);

    const canWalkAt = (c: number, r: number) =>
      collisionMask ? collisionMask.isWalkable(c, r) : fallbackMap.isWalkable(c, r);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    const renderFrame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.1, Math.max(0, rawDt));
      elapsedTotal += dt;

      const walkers = walkersRef.current;

      // 1. Actualizar IA de paseo respetando la máscara de colisión exacta
      if (walkers.length > 0) {
        const reserved = new Set<string>();
        for (const w of walkers) {
          reserved.add(`${w.col},${w.row}`);
        }

        for (const w of walkers) {
          if (w.state === 'walk') {
            w.timer += dt;
            const t = Math.min(1, w.timer / w.duration);
            w.x = w.fromX + (w.toX - w.fromX) * t;
            w.y = w.fromY + (w.toY - w.fromY) * t;
            w.stepPhase = t < 0.5 ? 1 : 0;

            if (t >= 1) {
              w.x = w.toX;
              w.y = w.toY;
              w.stepPhase = 0;
              w.timer = 0;

              if (nextRand(w) < 0.55) {
                const candidates = DIR_DELTAS.filter(({ dc, dr }) => {
                  const nc = w.col + dc;
                  const nr = w.row + dr;
                  return canWalkAt(nc, nr) && !reserved.has(`${nc},${nr}`);
                });
                if (candidates.length > 0) {
                  const sameDir = candidates.find((c) => c.dir === w.dir);
                  const pick =
                    sameDir && nextRand(w) < 0.65
                      ? sameDir
                      : candidates[Math.floor(nextRand(w) * candidates.length)];
                  reserved.delete(`${w.col},${w.row}`);
                  w.col += pick.dc;
                  w.row += pick.dr;
                  reserved.add(`${w.col},${w.row}`);
                  w.dir = pick.dir;
                  w.fromX = w.x;
                  w.fromY = w.y;
                  w.toX = cellFootX(w.col);
                  w.toY = cellFootY(w.row);
                  w.duration = 0.45 + nextRand(w) * 0.16;
                  continue;
                }
              }

              w.state = 'idle';
              w.duration = 0.5 + nextRand(w) * 1.1;
            }
          } else {
            w.timer += dt;
            if (w.timer >= w.duration) {
              w.timer = 0;
              if (nextRand(w) < 0.85) {
                const candidates = DIR_DELTAS.filter(({ dc, dr }) => {
                  const nc = w.col + dc;
                  const nr = w.row + dr;
                  return canWalkAt(nc, nr) && !reserved.has(`${nc},${nr}`);
                });

                if (candidates.length > 0) {
                  const pick = candidates[Math.floor(nextRand(w) * candidates.length)];
                  reserved.delete(`${w.col},${w.row}`);
                  w.col += pick.dc;
                  w.row += pick.dr;
                  reserved.add(`${w.col},${w.row}`);
                  w.dir = pick.dir;
                  w.fromX = w.x;
                  w.fromY = w.y;
                  w.toX = cellFootX(w.col);
                  w.toY = cellFootY(w.row);
                  w.state = 'walk';
                  w.duration = 0.45 + nextRand(w) * 0.16;
                  continue;
                }
              }

              const dirs: Direction[] = ['up', 'down', 'left', 'right'];
              w.dir = dirs[Math.floor(nextRand(w) * dirs.length)];
              w.duration = 0.5 + nextRand(w) * 0.9;
            }
          }
        }
      }

      // 2. Dibujar fondo de ruta HGSS
      if (backdrop && backdrop.status === 'ready') {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(backdrop.img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fallbackMap.canvas, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }

      // 3. Y-sorting y renderizado 1:1 exacto (32×32 / 64×64) de los acompañantes
      ctx.imageSmoothingEnabled = false;
      const sorted = [...walkers].sort((a, b) => a.y - b.y);
      for (const w of sorted) {
        const sprite = getOrLoadSprite(w.pokemon.speciesId, w.speciesSlug, w.pokemon.isShiny);
        const cx = Math.round(w.x);
        const cy = Math.round(w.y);

        // Sombra ovalada estilo SoulSilver bajo los pies
        const shadowRx = w.isLarge ? 13 : 8;
        const shadowRy = w.isLarge ? 5 : 3;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();

        if (sprite.status === 'ready') {
          if (sprite.isFollowerSheet) {
            const frameCount = 8;
            const frameW = Math.floor(sprite.img.naturalWidth / frameCount) || 32;
            const frameH = sprite.img.naturalHeight || 32;
            const frameIdx = DIR_FRAME_BASE[w.dir] + (w.state === 'walk' ? w.stepPhase : 0);
            const bounce = w.state === 'walk' && w.stepPhase === 1 ? -1 : 0;
            // Escala 1:1 exacta sobre 640×320: cero distorsión de píxeles y proporción DS real
            const dx = Math.round(cx - frameW / 2);
            const dy = Math.round(cy - frameH + 4 + bounce);
            ctx.drawImage(
              sprite.img,
              frameIdx * frameW,
              0,
              frameW,
              frameH,
              dx,
              dy,
              frameW,
              frameH,
            );
          } else {
            const drawSize = 36;
            ctx.drawImage(
              sprite.img,
              Math.round(cx - drawSize / 2),
              Math.round(cy - drawSize + 4),
              drawSize,
              drawSize,
            );
          }
        }

        // Destello dorado sutil en Shinies
        if (w.pokemon.isShiny) {
          const sparklePhase = (elapsedTotal * 3 + (w.rngState % 7)) % 2;
          const alpha = sparklePhase < 1 ? 0.95 : 0.45;
          const sx = cx + 11;
          const sy = cy - (w.isLarge ? 42 : 24);
          ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
          ctx.fillRect(sx, sy - 2, 1, 5);
          ctx.fillRect(sx - 2, sy, 5, 1);
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.fillRect(sx, sy, 1, 1);
        }

        // Corona discreta en Legendarios
        if (w.isLegendary) {
          const lx = cx - 12;
          const ly = cy - (w.isLarge ? 42 : 24);
          ctx.fillStyle = '#e879f9';
          ctx.fillRect(lx - 2, ly, 5, 2);
          ctx.fillRect(lx - 2, ly - 1, 1, 1);
          ctx.fillRect(lx, ly - 2, 1, 2);
          ctx.fillRect(lx + 2, ly - 1, 1, 1);
        }
      }

      if (!document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [habitat.id]);

  const findWalkerAtClientPoint = (clientX: number, clientY: number): WalkerEntity | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const px = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const py = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;

    let best: WalkerEntity | null = null;
    let bestDistSq = 24 * 24;

    for (const w of walkersRef.current) {
      const cx = w.x;
      const cy = w.y - (w.isLarge ? 20 : 12);
      const dx = px - cx;
      const dy = py - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = w;
      }
    }
    return best;
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findWalkerAtClientPoint(event.clientX, event.clientY);
    if (hit) {
      onSelectRef.current(hit.pokemon);
    }
  };

  const handleCanvasMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findWalkerAtClientPoint(event.clientX, event.clientY);
    if (hit) {
      const reward = calculateVisitorCaptureReward(hit.pokemon);
      const shinyTag = hit.pokemon.isShiny ? ' ✨' : '';
      const peTag = reward.specialPoints > 0 ? ` +${reward.specialPoints} PE` : '';
      setHoveredInfo(
        `${hit.speciesName}${shinyTag} Nv.${hit.pokemon.level} · ${formatMoney(reward.money)}${peTag}`,
      );
    } else if (hoveredInfo !== null) {
      setHoveredInfo(null);
    }
  };

  return (
    <div className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 shadow-inner">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMove}
        onMouseLeave={() => setHoveredInfo(null)}
        role="img"
        aria-label={`Ruta ${habitat.name} con ${visiblePokemon.length} Pokémon paseando`}
        className={`pixel-sprite block h-full w-full ${
          hoveredInfo ? 'cursor-pointer' : 'cursor-default'
        }`}
      />

      {/* Cartel de madera estilo ruta Pokémon SoulSilver */}
      <div
        className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 rounded-md border-2 border-[#4e2d12] bg-gradient-to-b from-[#d8a25e] via-[#c48742] to-[#9f6528] px-2.5 py-1 shadow-[0_3px_0_rgba(32,16,4,0.75),inset_0_1px_0_rgba(255,236,196,0.6)]"
        style={{ imageRendering: 'pixelated' }}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#5a3518] shadow-[inset_0_1px_0_rgba(255,220,170,0.45)]" />
        <TypeIcon
          type={habitat.type}
          size={15}
          className="drop-shadow-[0_1px_0_rgba(0,0,0,0.5)]"
        />
        <span className="text-[11px] font-extrabold tracking-wide text-[#fff8e7] drop-shadow-[0_1px_0_#4a280e] sm:text-xs">
          {habitat.name}
        </span>
        <span className="rounded bg-[#4e2d12]/70 px-1 py-0.5 text-[10px] font-bold text-[#fde68a]">
          Nv.{level}
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#5a3518] shadow-[inset_0_1px_0_rgba(255,220,170,0.45)]" />
      </div>

      {/* Control de rotación si hay más de `maxVisible` especies únicas */}
      {totalPages > 1 && (
        <button
          type="button"
          onClick={() => setPageOffset((p) => (p + 1) % totalPages)}
          className="absolute top-2.5 right-2.5 z-10 flex min-h-9 items-center gap-1.5 rounded-lg border-2 border-[#4e2d12] bg-[#8f5b28]/95 px-2.5 py-1 text-[11px] font-bold text-[#fff8e7] shadow-[0_2px_0_rgba(32,16,4,0.7)] transition hover:bg-[#a66c32]"
          title={`Rotar los ${maxVisible} Pokémon visibles en la ruta`}
        >
          <span>
            {visiblePokemon.length}/{uniqueSpeciesCount} esp.
          </span>
          <span aria-hidden="true">↻</span>
        </button>
      )}

      {/* Tooltip discreto al pasar el cursor por un Pokémon en PC */}
      {hoveredInfo && (
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 rounded-lg border border-slate-700/90 bg-slate-950/85 px-2.5 py-1 text-[11px] font-semibold text-amber-100 shadow backdrop-blur-sm">
          {hoveredInfo}
        </div>
      )}

      {/* Aviso cuando el hábitat está vacío */}
      {visiblePokemon.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center">
          <div className="rounded-xl border-2 border-[#4e2d12] bg-[#2a1a0e]/85 px-4 py-3 shadow-lg backdrop-blur-sm">
            <div className="flex justify-center">
              <TypeIcon type={habitat.type} size={28} />
            </div>
            <p className="mt-1 text-xs font-bold text-[#fff8e7] sm:text-sm">
              Ruta sin Pokémon exhibidos
            </p>
            <p className="mt-0.5 max-w-xs text-[11px] text-amber-100/85">
              Añade especies de tipo {habitat.type} desde el panel inferior o la Zona de Cría.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
