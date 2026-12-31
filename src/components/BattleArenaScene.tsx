import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BATTLE_ARENA_ACROSS,
  BATTLE_ARENA_ALONG,
  BATTLE_FIXED_DT,
  BATTLE_WEATHER_META,
  createBattleState,
  createSeededRng,
  forfeitBattle,
  resolveBattleToCompletion,
  stepBattle,
  type BattleFighterRuntime,
  type BattleLogEntry,
  type BattleOutcome,
  type BattleSimulationState,
  type BattleTeamMember,
  type BattleWeatherKind,
  type CreateBattleOptions,
  type PersistentBattleStatus,
} from '../engine';
import {
  resolveAvailableArenaBackdropId,
  type ArenaChallengeKind,
} from '../data/arenaBackdrops';
import type { DailyChallengeRewardSummary, PokemonType } from '../types';
import {
  getOrLoadArenaBackdrop,
  getOrLoadFollowerSprite,
} from '../utils/canvasAssetCache';
import { formatDuration } from '../utils/formatters';
import {
  createArenaVfxRuntime,
  drawBlinkIndicator,
  drawConeBreath,
  drawGroundHazard,
  drawImpactFlash,
  drawParticles,
  drawShockwaves,
  drawStyledEffect,
  drawStyledProjectile,
  drawWeatherOverlay,
  pushDashAfterimage,
  TYPE_VFX_PALETTES,
  updateArenaVfx,
  type ArenaVfxRuntime,
} from './battleArenaVfx';
import { ItemIcon } from './ItemIcon';
import { GenderIcon } from './PixelIcons';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

type ArenaOrientation = 'horizontal' | 'vertical';
type BattleSpeed = 1 | 2 | 4;
type SpriteDir = 'up' | 'down' | 'left' | 'right';

const DIR_FRAME_BASE: Readonly<Record<SpriteDir, number>> = {
  up: 0,
  down: 2,
  left: 4,
  right: 6,
};

const TYPE_EFFECT_COLORS: Readonly<Record<PokemonType, { main: string; core: string }>> = {
  Normal: { main: '#cbd5e1', core: '#ffffff' },
  Fuego: { main: '#f97316', core: '#fef08a' },
  Agua: { main: '#38bdf8', core: '#e0f2fe' },
  Planta: { main: '#22c55e', core: '#dcfce7' },
  Eléctrico: { main: '#facc15', core: '#fef9c3' },
  Hielo: { main: '#67e8f9', core: '#ecfeff' },
  Lucha: { main: '#ef4444', core: '#fecaca' },
  Veneno: { main: '#a855f7', core: '#f3e8ff' },
  Tierra: { main: '#d97706', core: '#fde68a' },
  Volador: { main: '#93c5fd', core: '#eff6ff' },
  Psíquico: { main: '#ec4899', core: '#fce7f3' },
  Bicho: { main: '#84cc16', core: '#ecfccb' },
  Roca: { main: '#b45309', core: '#fef3c7' },
  Fantasma: { main: '#7c3aed', core: '#ddd6fe' },
  Dragón: { main: '#6366f1', core: '#e0e7ff' },
  Siniestro: { main: '#475569', core: '#cbd5e1' },
  Acero: { main: '#94a3b8', core: '#f1f5f9' },
  Hada: { main: '#f472b6', core: '#fdf2f8' },
};

interface ArenaPalette {
  outerWall: string;
  outerBrick: string;
  trimGold: string;
  floorA: string;
  floorB: string;
  speck: string;
  line: string;
  centerFill: string;
}

function getArenaPalette(theme: PokemonType | 'Variado'): ArenaPalette {
  switch (theme) {
    case 'Roca':
    case 'Tierra':
      return {
        outerWall: '#3d3026',
        outerBrick: '#4f3f31',
        trimGold: '#c99b52',
        floorA: '#7a634b',
        floorB: '#6e5842',
        speck: '#5c4835',
        line: 'rgba(248, 232, 200, 0.45)',
        centerFill: '#644f3b',
      };
    case 'Agua':
    case 'Hielo':
      return {
        outerWall: '#1e3547',
        outerBrick: '#294861',
        trimGold: '#7dd3fc',
        floorA: '#2d6c88',
        floorB: '#27617a',
        speck: '#4aa3c7',
        line: 'rgba(224, 242, 254, 0.5)',
        centerFill: '#24576e',
      };
    case 'Fuego':
      return {
        outerWall: '#3b1f1c',
        outerBrick: '#522923',
        trimGold: '#f59e0b',
        floorA: '#663a2b',
        floorB: '#5c3326',
        speck: '#8a4628',
        line: 'rgba(254, 215, 170, 0.45)',
        centerFill: '#4d2a1f',
      };
    case 'Eléctrico':
    case 'Acero':
      return {
        outerWall: '#222a36',
        outerBrick: '#2f3a4a',
        trimGold: '#facc15',
        floorA: '#435061',
        floorB: '#3a4657',
        speck: '#58697f',
        line: 'rgba(254, 240, 138, 0.45)',
        centerFill: '#323d4c',
      };
    case 'Psíquico':
    case 'Fantasma':
    case 'Siniestro':
    case 'Veneno':
      return {
        outerWall: '#261d36',
        outerBrick: '#35284a',
        trimGold: '#c084fc',
        floorA: '#423359',
        floorB: '#392c4d',
        speck: '#564373',
        line: 'rgba(233, 213, 255, 0.42)',
        centerFill: '#302442',
      };
    case 'Variado':
    case 'Dragón':
      return {
        outerWall: '#1f2937',
        outerBrick: '#2e3b4e',
        trimGold: '#e5b856',
        floorA: '#35495e',
        floorB: '#2e4054',
        speck: '#465f78',
        line: 'rgba(254, 243, 199, 0.5)',
        centerFill: '#273748',
      };
    default:
      // Estadio clásico HGSS de césped + borde piedra
      return {
        outerWall: '#2a343d',
        outerBrick: '#384552',
        trimGold: '#d4a64a',
        floorA: '#3c6b42',
        floorB: '#345e3a',
        speck: '#2a4f30',
        line: 'rgba(240, 253, 244, 0.48)',
        centerFill: '#315736',
      };
  }
}

const STATUS_BADGE: Readonly<
  Record<PersistentBattleStatus, { short: string; cls: string }>
> = {
  paralysis: { short: 'PAR', cls: 'bg-amber-400 text-slate-950' },
  burn: { short: 'QUE', cls: 'bg-orange-500 text-white' },
  poison: { short: 'ENV', cls: 'bg-purple-500 text-white' },
  bad_poison: { short: 'TOX', cls: 'bg-fuchsia-600 text-white' },
  sleep: { short: 'DOR', cls: 'bg-indigo-400 text-slate-950' },
  freeze: { short: 'CON', cls: 'bg-cyan-300 text-slate-950' },
};

function detectOrientation(): ArenaOrientation {
  if (typeof window === 'undefined') return 'horizontal';
  return window.innerWidth >= window.innerHeight ? 'horizontal' : 'vertical';
}

function projectPoint(
  along: number,
  across: number,
  orientation: ArenaOrientation,
): { x: number; y: number } {
  if (orientation === 'horizontal') {
    return { x: along, y: across };
  }
  return { x: across, y: BATTLE_ARENA_ALONG - along };
}

function projectFacingToDir(
  facingAlong: number,
  facingAcross: number,
  orientation: ArenaOrientation,
): SpriteDir {
  const sx = orientation === 'horizontal' ? facingAlong : facingAcross;
  const sy = orientation === 'horizontal' ? facingAcross : -facingAlong;
  if (Math.abs(sx) >= Math.abs(sy)) {
    return sx >= 0 ? 'right' : 'left';
  }
  return sy >= 0 ? 'down' : 'up';
}

function createArenaBackdropCanvas(
  orientation: ArenaOrientation,
  theme: PokemonType | 'Variado',
  illustratedImg?: HTMLImageElement | null,
): HTMLCanvasElement {
  const w = orientation === 'horizontal' ? BATTLE_ARENA_ALONG : BATTLE_ARENA_ACROSS;
  const h = orientation === 'horizontal' ? BATTLE_ARENA_ACROSS : BATTLE_ARENA_ALONG;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  if (illustratedImg && illustratedImg.naturalWidth > 0 && illustratedImg.naturalHeight > 0) {
    ctx.imageSmoothingEnabled = false;
    if (orientation === 'horizontal') {
      ctx.drawImage(illustratedImg, 0, 0, w, h);
    } else {
      ctx.save();
      ctx.translate(0, h);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(illustratedImg, 0, 0, BATTLE_ARENA_ALONG, BATTLE_ARENA_ACROSS);
      ctx.restore();
    }
    return off;
  }

  const pal = getArenaPalette(theme);
  const border = 22;

  // 1) Muro perimetral de estadio HGSS con ladrillos pixel-art
  ctx.fillStyle = pal.outerWall;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = pal.outerBrick;
  for (let x = 4; x < w - 4; x += 24) {
    ctx.fillRect(x, 4, 20, 12);
    ctx.fillRect(x, h - 16, 20, 12);
  }
  for (let y = 20; y < h - 20; y += 24) {
    ctx.fillRect(4, y, 12, 20);
    ctx.fillRect(w - 16, y, 12, 20);
  }

  // Focos/pilares dorados en las 4 esquinas
  ctx.fillStyle = pal.trimGold;
  const cornerSize = 8;
  ctx.fillRect(6, 6, cornerSize, cornerSize);
  ctx.fillRect(w - 6 - cornerSize, 6, cornerSize, cornerSize);
  ctx.fillRect(6, h - 6 - cornerSize, cornerSize, cornerSize);
  ctx.fillRect(w - 6 - cornerSize, h - 6 - cornerSize, cornerSize, cornerSize);

  // 2) Suelo interior de estadio con franjas alternas + textura sutil determinista
  const innerX = border;
  const innerY = border;
  const innerW = w - border * 2;
  const innerH = h - border * 2;

  ctx.fillStyle = pal.floorA;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  const stripe = 36;
  ctx.fillStyle = pal.floorB;
  if (orientation === 'horizontal') {
    for (let x = innerX; x < innerX + innerW; x += stripe * 2) {
      ctx.fillRect(x, innerY, Math.min(stripe, innerX + innerW - x), innerH);
    }
  } else {
    for (let y = innerY; y < innerY + innerH; y += stripe * 2) {
      ctx.fillRect(innerX, y, innerW, Math.min(stripe, innerY + innerH - y));
    }
  }

  // Motas pixel-art deterministas de textura en el suelo
  ctx.fillStyle = pal.speck;
  for (let i = 0; i < 64; i += 1) {
    const px = innerX + 10 + ((i * 73) % (innerW - 20));
    const py = innerY + 10 + ((i * 137) % (innerH - 20));
    ctx.fillRect(px, py, 4, 2);
  }

  // Sombra interior bajo el muro superior e izquierdo (profundidad NDS)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(innerX, innerY, innerW, 6);
  ctx.fillRect(innerX, innerY, 4, innerH);

  // Filete dorado/oscuro del borde del campo
  ctx.strokeStyle = '#121820';
  ctx.lineWidth = 4;
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(innerX + 10, innerY + 10, innerW - 20, innerH - 20);

  // 3) Línea central y símbolo Pokéball del estadio
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (orientation === 'horizontal') {
    ctx.moveTo(cx, innerY + 10);
    ctx.lineTo(cx, innerY + innerH - 10);
  } else {
    ctx.moveTo(innerX + 10, cy);
    ctx.lineTo(innerX + innerW - 10, cy);
  }
  ctx.stroke();

  ctx.fillStyle = pal.centerFill;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.floorA;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4) Plataformas ovaladas de salida (jugador azul / rival rojo)
  const pStart = projectPoint(104, BATTLE_ARENA_ACROSS / 2, orientation);
  const eStart = projectPoint(BATTLE_ARENA_ALONG - 104, BATTLE_ARENA_ACROSS / 2, orientation);

  const drawPad = (x: number, y: number, fill: string, ring: string) => {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawPad(pStart.x, pStart.y, 'rgba(56, 189, 248, 0.16)', 'rgba(125, 211, 252, 0.45)');
  drawPad(eStart.x, eStart.y, 'rgba(244, 63, 94, 0.16)', 'rgba(253, 164, 175, 0.45)');

  return off;
}

function drawPokeballPixel(ctx: CanvasRenderingContext2D, x: number, y: number, size = 12): void {
  const half = Math.floor(size / 2);
  const sx = Math.round(x - half);
  const sy = Math.round(y - half);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(sx - 1, sy - 1, size + 2, size + 2);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(sx, sy, size, half);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(sx, sy + half, size, size - half);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(sx, sy + half - 1, size, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx + half - 2, sy + half - 2, 4, 4);
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  fighter: BattleFighterRuntime,
  team: BattleTeamMember[],
  orientation: ArenaOrientation,
  vfx: ArenaVfxRuntime,
  finishOutroSec = 0,
): void {
  // Animación de cambio de Pokémon (`switchAnim`)
  if (fighter.switchAnim) {
    const sw = fighter.switchAnim;
    const progress = Math.min(1, sw.elapsed / Math.max(0.01, sw.duration));
    const isPlayer = fighter.side === 'player';

    if (progress < 0.32) {
      // Fase 1: haz rojo absorbe al saliente
      const p = progress / 0.32;
      const pos = projectPoint(sw.fromAlong, sw.fromAcross, orientation);
      const prevMon = sw.prevMemberIndex !== null ? team[sw.prevMemberIndex] : null;
      if (prevMon) {
        const spriteEntry = getOrLoadFollowerSprite(prevMon.speciesId, prevMon.speciesSlug, prevMon.isShiny);
        const baseSize = prevMon.isLarge ? 60 : 42;
        const size = Math.max(8, Math.round(baseSize * (1 - p * 0.75)));
        ctx.save();
        ctx.globalAlpha = Math.max(0.15, 1 - p);
        if (spriteEntry.status === 'ready') {
          if (spriteEntry.isFollowerSheet) {
            const cellW = Math.floor(spriteEntry.img.naturalWidth / 8);
            const sheetH = spriteEntry.img.naturalHeight;
            if (cellW > 0 && sheetH > 0) {
              ctx.drawImage(
                spriteEntry.img,
                2 * cellW,
                0,
                cellW,
                sheetH,
                Math.round(pos.x - size / 2),
                Math.round(pos.y - size + 10),
                size,
                size,
              );
            }
          } else {
            ctx.drawImage(
              spriteEntry.img,
              Math.round(pos.x - size / 2),
              Math.round(pos.y - size + 10),
              size,
              size,
            );
          }
        }
        ctx.restore();
      }
      // Haz rojo de retorno
      ctx.save();
      ctx.globalAlpha = 0.7 * (1 - p * 0.5);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(Math.round(pos.x - 10), Math.round(pos.y - 36), 20, 44);
      ctx.restore();
      return;
    }

    if (progress < 0.65) {
      // Fase 2: Pokéball en arco desde el borde del entrenador hasta la plataforma de salida
      const p = (progress - 0.32) / 0.33;
      const originAlong = isPlayer ? 16 : BATTLE_ARENA_ALONG - 16;
      const originAcross = BATTLE_ARENA_ACROSS / 2;
      const curAlong = originAlong + (sw.toAlong - originAlong) * p;
      const curAcross = originAcross + (sw.toAcross - originAcross) * p;
      const ground = projectPoint(curAlong, curAcross, orientation);
      const arcHeight = Math.sin(p * Math.PI) * 56;
      // Sombra en el suelo
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(Math.round(ground.x - 6), Math.round(ground.y + 4), 12, 4);
      drawPokeballPixel(ctx, ground.x, ground.y - arcHeight, 12);
      return;
    }

    // Fase 3: destello dorado y entrada del nuevo Pokémon con escala creciente
    const p = (progress - 0.65) / 0.35;
    const pos = projectPoint(sw.toAlong, sw.toAcross, orientation);
    const nextMon = team[sw.nextMemberIndex];
    if (nextMon) {
      const spriteEntry = getOrLoadFollowerSprite(nextMon.speciesId, nextMon.speciesSlug, nextMon.isShiny);
      const baseSize = nextMon.isLarge ? 60 : 42;
      const size = Math.round(baseSize * (0.45 + 0.55 * p));
      if (spriteEntry.status === 'ready') {
        if (spriteEntry.isFollowerSheet) {
          const cellW = Math.floor(spriteEntry.img.naturalWidth / 8);
          const sheetH = spriteEntry.img.naturalHeight;
          const dir = projectFacingToDir(isPlayer ? 1 : -1, 0, orientation);
          const frameIdx = DIR_FRAME_BASE[dir];
          if (cellW > 0 && sheetH > 0) {
            ctx.drawImage(
              spriteEntry.img,
              frameIdx * cellW,
              0,
              cellW,
              sheetH,
              Math.round(pos.x - size / 2),
              Math.round(pos.y - size + 10),
              size,
              size,
            );
          }
        } else {
          ctx.drawImage(
            spriteEntry.img,
            Math.round(pos.x - size / 2),
            Math.round(pos.y - size + 10),
            size,
            size,
          );
        }
      }
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 10, 26 * (1 - p * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const member = team[fighter.memberIndex];
  if (!member || member.fainted) return;

  const { x, y } = projectPoint(fighter.along, fighter.across, orientation);
  // Knockback visual al recibir un golpe
  const knockMag = member.hitFlashTimer > 0 ? Math.sin((member.hitFlashTimer / 0.22) * Math.PI) * 6 : 0;
  const knockVec = projectPoint(
    fighter.along - fighter.facingAlong * knockMag,
    fighter.across - fighter.facingAcross * knockMag,
    orientation,
  );
  const sx = Math.round(knockVec.x);
  const sy = Math.round(knockVec.y);
  const isPlayer = fighter.side === 'player';

  // Sombra ovalada + aro de bando
  ctx.fillStyle = 'rgba(8, 12, 16, 0.48)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y) + 9, member.isLarge ? 20 : 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isPlayer ? 'rgba(56, 189, 248, 0.7)' : 'rgba(244, 63, 94, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Telegráfico de rayo (`beam`) estilo PokeRivalsRoyale: carril relleno progresivo + núcleo convergente
  if (fighter.beamTelegraph) {
    const target = projectPoint(
      fighter.beamTelegraph.targetAlong,
      fighter.beamTelegraph.targetAcross,
      orientation,
    );
    const pal = TYPE_VFX_PALETTES[fighter.beamTelegraph.move.type] ?? TYPE_VFX_PALETTES.Normal;
    const chargePct = Math.min(1, fighter.beamTelegraph.elapsed / Math.max(0.01, fighter.beamTelegraph.duration));
    const dx = target.x - sx;
    const dy = target.y - (sy - 6);
    const ang = Math.atan2(dy, dx);
    const len = Math.hypot(dx, dy);

    ctx.save();
    ctx.translate(sx, sy - 6);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.22 + chargePct * 0.24;
    ctx.fillStyle = pal.main;
    ctx.fillRect(0, -10, len * chargePct, 20);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(0, -10, len, 20);
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(sx, sy - 6, 11 + chargePct * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy - 6, Math.max(4, 24 * (1 - chargePct)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Telegráfico de onda (`aoe_pulse`) estilo PokeRivalsRoyale: disco que se llena hasta detonar
  if (fighter.pulseTelegraph) {
    const pal = TYPE_VFX_PALETTES[fighter.pulseTelegraph.move.type] ?? TYPE_VFX_PALETTES.Normal;
    const chargePct = Math.min(
      1,
      fighter.pulseTelegraph.elapsed / Math.max(0.01, fighter.pulseTelegraph.duration),
    );
    ctx.save();
    ctx.globalAlpha = 0.16 + chargePct * 0.24;
    ctx.fillStyle = pal.main;
    ctx.beginPath();
    ctx.arc(sx, sy, fighter.pulseTelegraph.radius * chargePct, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = pal.mid;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(sx, sy, fighter.pulseTelegraph.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Secuencia final de debilitamiento y retorno a la Pokéball del último Pokémon caído
  if (member.fainted && finishOutroSec > 0) {
    const isPlayer = fighter.side === 'player';
    const ballOrigin = projectPoint(
      isPlayer ? 18 : BATTLE_ARENA_ALONG - 18,
      BATTLE_ARENA_ACROSS / 2,
      orientation,
    );
    if (finishOutroSec >= 0.8) {
      // Ya regresó a su Pokéball: desaparecer de la arena
      return;
    }
    const spriteEntry = getOrLoadFollowerSprite(member.speciesId, member.speciesSlug, member.isShiny);
    const baseSize = member.isLarge ? 60 : 42;
    const isShaking = finishOutroSec < 0.28;
    const p = isShaking ? 0 : Math.min(1, (finishOutroSec - 0.28) / 0.52);
    const size = Math.max(6, Math.round(baseSize * (1 - p * 0.82)));
    const shakeX = isShaking ? Math.round(Math.sin(finishOutroSec * 70) * 4) : 0;
    const drawX = Math.round(sx + shakeX - size / 2);
    const drawY = Math.round(sy - size + 10);

    // Sprite parpadeando y encogiéndose al volver a la Pokéball
    if (spriteEntry.status === 'ready') {
      ctx.save();
      ctx.globalAlpha = isShaking ? (Math.floor(finishOutroSec * 24) % 2 === 0 ? 0.5 : 1) : Math.max(0.1, 1 - p);
      if (spriteEntry.isFollowerSheet) {
        const cellW = Math.floor(spriteEntry.img.naturalWidth / 8);
        const sheetH = spriteEntry.img.naturalHeight;
        if (cellW > 0 && sheetH > 0) {
          ctx.drawImage(spriteEntry.img, 2 * cellW, 0, cellW, sheetH, drawX, drawY, size, size);
        }
      } else {
        ctx.drawImage(spriteEntry.img, drawX, drawY, size, size);
      }
      ctx.restore();
    }

    // Haz de retorno rojo hacia la Pokéball del entrenador
    if (!isShaking) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = Math.max(3, 14 * (1 - p * 0.65));
      ctx.beginPath();
      ctx.moveTo(ballOrigin.x, ballOrigin.y);
      ctx.lineTo(sx, sy - 6);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 228, 230, 0.9)';
      ctx.lineWidth = Math.max(1.5, 5 * (1 - p * 0.65));
      ctx.beginPath();
      ctx.moveTo(ballOrigin.x, ballOrigin.y);
      ctx.lineTo(sx, sy - 6);
      ctx.stroke();

      ctx.fillStyle = `rgba(244, 63, 94, ${Math.max(0, 0.75 * (1 - p))})`;
      ctx.beginPath();
      ctx.arc(sx, sy - 6, 18 * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawPokeballPixel(ctx, ballOrigin.x, ballOrigin.y, 14);
    }
    return;
  }

  // Salto / inmersión / blink: mientras es invulnerable, mostrar indicador en el suelo en lugar del sprite
  if (fighter.blinkState && !fighter.blinkState.reappeared) {
    drawBlinkIndicator(
      ctx,
      fighter.blinkState,
      (along, across) => projectPoint(along, across, orientation),
      fighter.blinkState.elapsed * 4,
    );
    return;
  }

  // Sprite acompañante ChirlGold
  const spriteEntry = getOrLoadFollowerSprite(member.speciesId, member.speciesSlug, member.isShiny);
  const dir = projectFacingToDir(fighter.facingAlong, fighter.facingAcross, orientation);
  const moving = Math.hypot(fighter.vx, fighter.vy) > 4 || fighter.dash !== null;
  const frameOffset = moving ? Math.floor(fighter.stepPhase) % 2 : 0;
  const frameIdx = DIR_FRAME_BASE[dir] + frameOffset;

  const drawSize = member.isLarge ? 60 : 42;
  const drawY = Math.round(sy - drawSize + 10);

  // Squash & Stretch + rebote suave de paso estilo PokeRivalsRoyale
  let scaleX = 1;
  let scaleY = 1;
  const bobY = moving ? Math.abs(Math.sin(fighter.stepPhase * Math.PI)) * -2.5 : 0;
  if (member.hitFlashTimer > 0) {
    const hitT = Math.min(1, member.hitFlashTimer / 0.22);
    scaleX = 1 - hitT * 0.14;
    scaleY = 1 + hitT * 0.14;
  } else if (fighter.dash !== null) {
    scaleX = 1.14;
    scaleY = 0.88;
  } else if (fighter.beamTelegraph || fighter.pulseTelegraph) {
    const pulse = Math.sin(vfx.time * 28) * 0.05;
    scaleX = 1 + pulse;
    scaleY = 1 - pulse;
  }

  if (spriteEntry.status === 'ready') {
    ctx.save();
    ctx.translate(sx, sy + 10 + bobY);
    ctx.scale(scaleX, scaleY);
    if (member.hitFlashTimer > 0) {
      ctx.globalAlpha = Math.floor(member.hitFlashTimer * 36) % 2 === 0 ? 0.6 : 1;
    }
    const localX = -drawSize / 2;
    const localY = -drawSize;
    if (spriteEntry.isFollowerSheet) {
      const sheetW = spriteEntry.img.naturalWidth;
      const sheetH = spriteEntry.img.naturalHeight;
      const cellW = Math.floor(sheetW / 8);
      if (cellW > 0 && sheetH > 0) {
        ctx.drawImage(
          spriteEntry.img,
          frameIdx * cellW,
          0,
          cellW,
          sheetH,
          localX,
          localY,
          drawSize,
          drawSize,
        );
      }
    } else {
      ctx.drawImage(spriteEntry.img, localX, localY, drawSize, drawSize);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = isPlayer ? '#38bdf8' : '#f43f5e';
    ctx.fillRect(sx - 12, sy - 20, 24, 24);
  }

  // Destello de impacto radial limpio (sin cuadrado blanco artificial)
  if (member.hitFlashTimer > 0) {
    const flashFrac = Math.min(1, member.hitFlashTimer / 0.22);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = flashFrac * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy - drawSize * 0.35, member.isLarge ? 22 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Mini barra de PS sobre el sprite con chip bar de daño retardado
  const barW = 44;
  const barH = 5;
  const bx = sx - Math.floor(barW / 2);
  const by = drawY - 7;
  const hpRatio = Math.max(0, Math.min(1, member.currentHp / Math.max(1, member.maxHp)));
  const chipRatio = Math.max(hpRatio, vfx.hpChipMap.get(member.uid) ?? hpRatio);
  ctx.fillStyle = '#090d12';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  if (chipRatio > hpRatio) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx, by, Math.round(barW * chipRatio), barH);
  }
  ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.2 ? '#facc15' : '#f43f5e';
  ctx.fillRect(bx, by, Math.round(barW * hpRatio), barH);

  // Indicador visual claro de recarga tras Hiperrayo / Gigaimpacto / similares
  if (fighter.rechargeTimer > 0 && !fighter.castBanner) {
    ctx.save();
    ctx.font = 'bold 10px monospace';
    const label = 'Recargando…';
    const pillW = Math.ceil(ctx.measureText(label).width) + 10;
    const pillH = 15;
    const px = Math.round(sx - pillW / 2);
    const py = by - 21;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px, py, pillW, pillH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, sx, py + pillH / 2 + 0.5);
    ctx.restore();
  }

  // Pastilla con el nombre del movimiento al lanzarlo
  if (fighter.castBanner) {
    const colors = TYPE_EFFECT_COLORS[fighter.castBanner.type] ?? TYPE_EFFECT_COLORS.Normal;
    const alpha =
      fighter.castBanner.timer > fighter.castBanner.duration * 0.7
        ? Math.max(
            0,
            (fighter.castBanner.duration - fighter.castBanner.timer) /
              (fighter.castBanner.duration * 0.3),
          )
        : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 11px monospace';
    const textW = ctx.measureText(fighter.castBanner.text).width;
    const pillW = Math.ceil(textW) + 12;
    const pillH = 16;
    const px = Math.round(sx - pillW / 2);
    const py = by - 22;
    ctx.fillStyle = 'rgba(12, 18, 28, 0.9)';
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pillW, pillH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colors.core;
    ctx.fillText(fighter.castBanner.text, sx, py + pillH / 2 + 0.5);
    ctx.restore();
  }
}

function renderArenaFrame(
  ctx: CanvasRenderingContext2D,
  backdrop: HTMLCanvasElement,
  state: BattleSimulationState,
  orientation: ArenaOrientation,
  vfx: ArenaVfxRuntime,
  finishOutroSec = 0,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.save();

  // Screen shake sutil en impactos fuertes / rayos / KO
  if (vfx.shakeTimer > 0) {
    const ratio = vfx.shakeTimer / Math.max(0.01, vfx.shakeDuration);
    const mag = vfx.shakeIntensity * ratio;
    const ox = Math.round((Math.random() - 0.5) * 2 * mag);
    const oy = Math.round((Math.random() - 0.5) * 2 * mag);
    ctx.translate(ox, oy);
  }

  ctx.drawImage(backdrop, 0, 0);
  const project = (along: number, across: number) => projectPoint(along, across, orientation);

  // 0) Zonas persistentes / hazards en el suelo (debajo de combatientes)
  for (const hz of state.groundHazards) {
    drawGroundHazard(ctx, hz, project, vfx.time);
  }

  // 1) Afterimages de embestida (`melee_dash`) y dash evasivo detrás de los Pokémon
  for (const ai of vfx.afterimages) {
    const spriteEntry = getOrLoadFollowerSprite(ai.speciesId, ai.speciesSlug, ai.isShiny);
    if (spriteEntry.status !== 'ready') continue;
    const alpha = Math.max(0, (1 - ai.age / ai.life) * (ai.isEvade ? 0.5 : 0.44));
    const drawSize = ai.isLarge ? 60 : 42;
    const drawX = Math.round(ai.x - drawSize / 2);
    const drawY = Math.round(ai.y - drawSize + 10);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (ai.isEvade) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(ai.x, ai.y + 4, 15, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (spriteEntry.isFollowerSheet) {
      const cellW = Math.floor(spriteEntry.img.naturalWidth / 8);
      const sheetH = spriteEntry.img.naturalHeight;
      if (cellW > 0 && sheetH > 0) {
        ctx.drawImage(
          spriteEntry.img,
          ai.frameIdx * cellW,
          0,
          cellW,
          sheetH,
          drawX,
          drawY,
          drawSize,
          drawSize,
        );
      }
    } else {
      ctx.drawImage(spriteEntry.img, drawX, drawY, drawSize, drawSize);
    }
    ctx.restore();
  }

  // 2) Combatientes ordenados por Y en pantalla
  const fighters = [
    {
      fighter: state.playerActive,
      team: state.playerTeam,
      sy: project(state.playerActive.along, state.playerActive.across).y,
    },
    {
      fighter: state.enemyActive,
      team: state.enemyTeam,
      sy: project(state.enemyActive.along, state.enemyActive.across).y,
    },
  ].sort((a, b) => a.sy - b.sy);

  for (const item of fighters) {
    drawFighter(ctx, item.fighter, item.team, orientation, vfx, finishOutroSec);
  }

  // 2b) Conos / alientos continuos activos (`coneState`)
  for (const fighter of [state.playerActive, state.enemyActive]) {
    if (fighter.coneState) {
      drawConeBreath(ctx, fighter, fighter.coneState, project, vfx.time);
    }
  }

  // 3) Ondas de choque, partículas vivas y efectos espaciales multi-capa
  drawShockwaves(ctx, vfx);
  drawParticles(ctx, vfx);
  for (const fx of state.effects) {
    drawStyledEffect(ctx, fx, project, vfx.time);
  }

  // 4) Proyectiles multi-capa con silueta por tipo y estela ribbon
  for (const proj of state.projectiles) {
    drawStyledProjectile(ctx, proj, project, vfx.time, vfx);
  }

  // 5) Textos flotantes de daño / efectividad / KO con contorno negro completo y pop-in elástico
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of state.floatingTexts) {
    const t = Math.min(1, ft.age / Math.max(0.01, ft.duration));
    const pos = project(ft.along, ft.across);
    const tx = Math.round(pos.x);
    const ty = Math.round(pos.y - 18 - t * 28);
    const popScale =
      ft.age < 0.14
        ? (ft.isBig ? 1.45 : 1.22) - (ft.age / 0.14) * (ft.isBig ? 0.45 : 0.22)
        : 1;
    ctx.save();
    ctx.globalAlpha = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
    ctx.translate(tx, ty);
    ctx.scale(popScale, popScale);
    ctx.font = ft.isBig ? '900 15px monospace' : '800 12px monospace';
    ctx.lineJoin = 'round';
    ctx.lineWidth = ft.isBig ? 4 : 3.2;
    ctx.strokeStyle = '#090d12';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }

  // 5b) Capa atmosférica de clima activo (Sol, Lluvia, Arena, Nieve)
  if (state.weather) {
    drawWeatherOverlay(ctx, state.weather.kind, backdrop.width, backdrop.height, vfx.time);
  }

  // 6) Destello breve de pantalla en impactos críticos / pesados
  drawImpactFlash(ctx, vfx, backdrop.width, backdrop.height);

  ctx.restore();
}

interface HudSnapshot {
  elapsed: number;
  finished: boolean;
  outcome: BattleOutcome | null;
  playerActive: BattleTeamMember | null;
  enemyActive: BattleTeamMember | null;
  playerBalls: Array<{ fainted: boolean; active: boolean }>;
  enemyBalls: Array<{ fainted: boolean; active: boolean }>;
  recentLogs: BattleLogEntry[];
  weather: { kind: BattleWeatherKind; remainingSeconds: number } | null;
}

function extractHudSnapshot(state: BattleSimulationState): HudSnapshot {
  return {
    elapsed: state.elapsed,
    finished: state.finished,
    outcome: state.outcome,
    playerActive: state.playerTeam[state.playerActive.memberIndex] ?? null,
    enemyActive: state.enemyTeam[state.enemyActive.memberIndex] ?? null,
    playerBalls: state.playerTeam.map((m, idx) => ({
      fainted: m.fainted || m.currentHp <= 0,
      active: idx === state.playerActive.memberIndex,
    })),
    enemyBalls: state.enemyTeam.map((m, idx) => ({
      fainted: m.fainted || m.currentHp <= 0,
      active: idx === state.enemyActive.memberIndex,
    })),
    recentLogs: state.log.slice(0, 2),
    weather: state.weather
      ? { kind: state.weather.kind, remainingSeconds: state.weather.remainingSeconds }
      : null,
  };
}

function FighterHudCard({
  label,
  member,
  balls,
  align = 'left',
}: {
  label: string;
  member: BattleTeamMember | null;
  balls: Array<{ fainted: boolean; active: boolean }>;
  align?: 'left' | 'right';
}) {
  const hpRatio = member
    ? Math.max(0, Math.min(1, member.currentHp / Math.max(1, member.maxHp)))
    : 0;
  const barColor =
    hpRatio > 0.5 ? 'bg-emerald-400' : hpRatio > 0.2 ? 'bg-amber-400' : 'bg-rose-500';
  const statusInfo = member?.status ? STATUS_BADGE[member.status] : null;
  const stageEntries: Array<{ label: string; value: number }> = member
    ? (
        [
          ['Atq', member.statStages.atk],
          ['Def', member.statStages.def],
          ['AtE', member.statStages.spa],
          ['DfE', member.statStages.spd],
          ['Vel', member.statStages.spe],
        ] as const
      )
        .filter(([, val]) => val !== 0)
        .map(([lbl, value]) => ({ label: lbl, value }))
    : [];

  return (
    <div className="hgss-plate px-2.5 py-1.5">
      <div
        className={`flex items-center justify-between gap-2 ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <div className={`min-w-0 ${align === 'right' ? 'text-right' : ''}`}>
          <div className="truncate text-[10px] font-bold tracking-wide text-slate-400 uppercase">
            {label}
          </div>
          <div
            className={`flex items-center gap-1 ${
              align === 'right' ? 'justify-end' : ''
            }`}
          >
            <span className="truncate text-xs font-extrabold text-white">
              {member?.speciesName ?? '—'}
            </span>
            {member?.types.map((t) => (
              <TypeIcon key={t} type={t} size={13} />
            ))}
            {statusInfo && (
              <span
                className={`rounded px-1 py-0.2 text-[9px] font-black ${statusInfo.cls}`}
              >
                {statusInfo.short}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {balls.map((ball, idx) => (
            <span
              key={idx}
              className={`inline-block h-2.5 w-2.5 rounded-full border ${
                ball.fainted
                  ? 'border-slate-600 bg-slate-800'
                  : ball.active
                    ? 'border-amber-200 bg-amber-400'
                    : 'border-rose-300 bg-rose-500'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="mt-1 flex items-center gap-2">
        <div className="relative h-2 flex-1 overflow-hidden rounded-sm border border-slate-950 bg-slate-900">
          {/* Chip bar de daño retardado estilo PokeRivalsRoyale */}
          <div
            className="absolute inset-y-0 left-0 bg-amber-200/90 transition-[width] duration-500 ease-out"
            style={{ width: `${Math.round(hpRatio * 100)}%` }}
          />
          <div
            className={`relative h-full transition-[width] duration-100 ${barColor}`}
            style={{ width: `${Math.round(hpRatio * 100)}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[10px] font-bold text-slate-200">
          {member ? `${member.currentHp}/${member.maxHp}` : '0/0'}
        </span>
      </div>

      {stageEntries.length > 0 && (
        <div
          className={`mt-1 flex flex-wrap gap-1 ${align === 'right' ? 'justify-end' : ''}`}
        >
          {stageEntries.map((entry) => (
            <span
              key={entry.label}
              className={`rounded px-1 py-0.2 font-mono text-[9px] font-extrabold ${
                entry.value > 0
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40'
              }`}
            >
              {entry.label} {entry.value > 0 ? `+${entry.value}` : entry.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export interface BattleArenaSceneProps {
  battleOptions: CreateBattleOptions;
  seed?: number;
  isPracticeMode?: boolean;
  challengeKind?: ArenaChallengeKind;
  gymId?: string | null;
  rewardSummary?: {
    money: number;
    pe: number;
    unlockedRegionName?: string | null;
    healedFull?: boolean;
    dailyReward?: DailyChallengeRewardSummary | null;
  } | null;
  onComplete?: (outcome: BattleOutcome) => void;
  onContinueNext?: () => void;
  continueLabel?: string;
  closeLabel?: string;
  onRematch?: () => void;
  onClose: () => void;
}

export function BattleArenaScene({
  battleOptions,
  seed = 1337,
  isPracticeMode = false,
  challengeKind,
  gymId = null,
  rewardSummary = null,
  onComplete,
  onContinueNext,
  continueLabel = 'Siguiente combate →',
  closeLabel = 'Cerrar',
  onRematch,
  onClose,
}: BattleArenaSceneProps) {
  const [orientation, setOrientation] = useState<ArenaOrientation>(detectOrientation);
  const [speed, setSpeed] = useState<BattleSpeed>(1);
  const speedRef = useRef<BattleSpeed>(1);
  const orientationRef = useRef<ArenaOrientation>(orientation);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const bakedArenaKeyRef = useRef<string | null>(null);

  const simRef = useRef<BattleSimulationState | null>(null);
  const vfxRef = useRef<ArenaVfxRuntime>(createArenaVfxRuntime());
  const rngRef = useRef(createSeededRng(seed));
  const completedNotifiedRef = useRef(false);
  const finishOutroRef = useRef(0);
  const [showOutcomeModal, setShowOutcomeModal] = useState(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const arenaTheme = battleOptions.arenaTheme ?? 'Normal';
  const arenaBackdropId = useMemo(
    () =>
      resolveAvailableArenaBackdropId({
        arenaTheme,
        challengeKind: challengeKind ?? (isPracticeMode ? 'practice' : undefined),
        gymId,
      }),
    [arenaTheme, challengeKind, gymId, isPracticeMode],
  );
  const initialSim = useMemo(() => createBattleState(battleOptions), [battleOptions]);

  const [hud, setHud] = useState<HudSnapshot>(() => extractHudSnapshot(initialSim));

  useEffect(() => {
    rngRef.current = createSeededRng(seed);
    const fresh = createBattleState(battleOptions);
    simRef.current = fresh;
    vfxRef.current = createArenaVfxRuntime();
    completedNotifiedRef.current = false;
    finishOutroRef.current = 0;
    setShowOutcomeModal(false);
    setHud(extractHudSnapshot(fresh));
  }, [battleOptions, seed]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    orientationRef.current = orientation;
    if (arenaBackdropId) {
      const entry = getOrLoadArenaBackdrop(arenaBackdropId);
      if (entry.status === 'ready') {
        backdropRef.current = createArenaBackdropCanvas(orientation, arenaTheme, entry.img);
        bakedArenaKeyRef.current = `${arenaBackdropId}:${orientation}`;
        return;
      }
    }
    backdropRef.current = createArenaBackdropCanvas(orientation, arenaTheme);
    bakedArenaKeyRef.current = null;
  }, [arenaBackdropId, arenaTheme, orientation]);

  useEffect(() => {
    const handleResize = () => {
      const next = detectOrientation();
      setOrientation((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!backdropRef.current) {
      backdropRef.current = createArenaBackdropCanvas(orientationRef.current, arenaTheme);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudTimer = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;
      if (sim) {
        const vfx = vfxRef.current;
        const hitstopActive = vfx.hitstopFrames > 0 && speedRef.current <= 2;
        if (hitstopActive) {
          vfx.hitstopFrames -= 1;
        } else if (!sim.finished) {
          accumulator += rawDt * speedRef.current;
          let steps = 0;
          const maxStepsPerFrame = speedRef.current * 4;
          while (accumulator >= BATTLE_FIXED_DT && !sim.finished && steps < maxStepsPerFrame) {
            stepBattle(sim, BATTLE_FIXED_DT, rngRef.current);
            accumulator -= BATTLE_FIXED_DT;
            steps += 1;
          }
          if (sim.finished && sim.outcome && !completedNotifiedRef.current) {
            setHud(extractHudSnapshot(sim));
          }
        } else if (sim.outcome && !completedNotifiedRef.current) {
          // Secuencia visual de KO + retorno a la Pokéball (1,15 s) antes de abrir el popup
          finishOutroRef.current += rawDt;
          if (finishOutroRef.current >= 1.15) {
            completedNotifiedRef.current = true;
            setHud(extractHudSnapshot(sim));
            setShowOutcomeModal(true);
            onCompleteRef.current?.(sim.outcome);
          }
        }

        const curOrientation = orientationRef.current;
        const project = (along: number, across: number) =>
          projectPoint(along, across, curOrientation);
        updateArenaVfx(vfx, sim, project, rawDt * speedRef.current);

        // Afterimages durante `melee_dash` y dash evasivo táctico (`evadeDashTimer > 0`)
        vfx.afterimageTimer += rawDt * speedRef.current;
        if (vfx.afterimageTimer >= 0.042) {
          vfx.afterimageTimer = 0;
          for (const pair of [
            { fighter: sim.playerActive, team: sim.playerTeam },
            { fighter: sim.enemyActive, team: sim.enemyTeam },
          ]) {
            const isDashing = pair.fighter.dash !== null || pair.fighter.evadeDashTimer > 0;
            if (!isDashing) continue;
            const mon = pair.team[pair.fighter.memberIndex];
            if (!mon || mon.fainted) continue;
            const pos = project(pair.fighter.along, pair.fighter.across);
            const dir = projectFacingToDir(
              pair.fighter.facingAlong,
              pair.fighter.facingAcross,
              curOrientation,
            );
            const frameIdx = DIR_FRAME_BASE[dir] + (Math.floor(pair.fighter.stepPhase) % 2);
            const tint = pair.fighter.dash
              ? (TYPE_VFX_PALETTES[pair.fighter.dash.move.type]?.main ?? '#ffffff')
              : '#38bdf8';
            pushDashAfterimage(vfx, {
              x: pos.x,
              y: pos.y,
              speciesId: mon.speciesId,
              speciesSlug: mon.speciesSlug,
              isShiny: mon.isShiny,
              isLarge: mon.isLarge,
              frameIdx,
              tint,
              isEvade: pair.fighter.evadeDashTimer > 0 && pair.fighter.dash === null,
            });
          }
        }

        const canvas = canvasRef.current;
        if (arenaBackdropId) {
          const desiredKey = `${arenaBackdropId}:${curOrientation}`;
          if (bakedArenaKeyRef.current !== desiredKey) {
            const entry = getOrLoadArenaBackdrop(arenaBackdropId);
            if (entry.status === 'ready') {
              backdropRef.current = createArenaBackdropCanvas(
                curOrientation,
                arenaTheme,
                entry.img,
              );
              bakedArenaKeyRef.current = desiredKey;
            } else if (entry.status === 'error') {
              bakedArenaKeyRef.current = desiredKey;
            }
          }
        }
        const backdrop = backdropRef.current;
        if (canvas && backdrop) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderArenaFrame(ctx, backdrop, sim, curOrientation, vfx, finishOutroRef.current);
          }
        }

        hudTimer += rawDt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          setHud(extractHudSnapshot(sim));
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [arenaBackdropId, arenaTheme]);

  const handleSkip = () => {
    const sim = simRef.current;
    if (!sim || sim.finished) return;
    const outcome = resolveBattleToCompletion(sim, rngRef.current);
    if (!completedNotifiedRef.current) {
      completedNotifiedRef.current = true;
      finishOutroRef.current = 1.15;
      setShowOutcomeModal(true);
      onComplete?.(outcome);
    }
    setHud(extractHudSnapshot(sim));
  };

  const handleForfeit = () => {
    const sim = simRef.current;
    if (!sim || sim.finished) return;
    const outcome = forfeitBattle(sim);
    if (!completedNotifiedRef.current) {
      completedNotifiedRef.current = true;
      finishOutroRef.current = 1.15;
      setShowOutcomeModal(true);
      onComplete?.(outcome);
    }
    setHud(extractHudSnapshot(sim));
  };

  const canvasW = orientation === 'horizontal' ? BATTLE_ARENA_ALONG : BATTLE_ARENA_ACROSS;
  const canvasH = orientation === 'horizontal' ? BATTLE_ARENA_ACROSS : BATTLE_ARENA_ALONG;
  const isVertical = orientation === 'vertical';
  const outcome = hud.outcome;

  const controlsBar = (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <div className="flex items-center gap-1">
        {([1, 2, 4] as const).map((mult) => (
          <button
            key={mult}
            type="button"
            disabled={hud.finished}
            onClick={() => setSpeed(mult)}
            className={`min-h-9 min-w-10 rounded border px-2 text-xs font-black transition ${
              speed === mult
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
            }`}
          >
            {mult}×
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={hud.finished}
          onClick={handleSkip}
          className="hgss-btn hgss-btn-safari min-h-9 px-2.5 text-[11px] font-black uppercase disabled:opacity-40"
        >
          Saltar
        </button>
        <button
          type="button"
          disabled={hud.finished}
          onClick={handleForfeit}
          className="hgss-btn hgss-btn-steel min-h-9 px-2.5 text-[11px] font-black uppercase disabled:opacity-40"
        >
          Retirarse
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-focus-scope="modal"
      className="fixed inset-0 z-[75] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0e141a]"
      style={{
        paddingTop: 'max(env(safe-area-inset-top), 6px)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 6px)',
        paddingLeft: 'max(env(safe-area-inset-left), 6px)',
        paddingRight: 'max(env(safe-area-inset-right), 6px)',
      }}
    >
      {isVertical ? (
        <div className="mx-auto w-full max-w-[520px] shrink-0 space-y-1.5 px-1">
          <FighterHudCard
            label={`${battleOptions.enemyTrainerTitle ?? 'Rival'} · ${battleOptions.enemyTrainerName}`}
            member={hud.enemyActive}
            balls={hud.enemyBalls}
          />
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-[980px] shrink-0 grid-cols-2 gap-2 px-2">
          <FighterHudCard
            label="Tu Equipo (Nv. 50)"
            member={hud.playerActive}
            balls={hud.playerBalls}
            align="left"
          />
          <FighterHudCard
            label={`${battleOptions.enemyTrainerTitle ?? 'Rival'} · ${battleOptions.enemyTrainerName}`}
            member={hud.enemyActive}
            balls={hud.enemyBalls}
            align="right"
          />
        </div>
      )}

      {/* Arena 2D ocupando todo el espacio central disponible */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-1">
        {hud.weather && (
          <div
            className="pointer-events-none absolute top-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded border border-[#d4a64a]/80 bg-[#0e141a]/88 px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase shadow-md"
            style={{ color: BATTLE_WEATHER_META[hud.weather.kind].color }}
          >
            <span>
              {hud.weather.kind === 'sun'
                ? '☀️'
                : hud.weather.kind === 'rain'
                  ? '🌧️'
                  : hud.weather.kind === 'sandstorm'
                    ? '🌪️'
                    : '❄️'}
            </span>
            <span>{BATTLE_WEATHER_META[hud.weather.kind].name}</span>
            <span className="font-mono text-slate-300">
              {Math.ceil(hud.weather.remainingSeconds)}s
            </span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          className="pixel-sprite max-h-full max-w-full rounded border-2 border-[#d4a64a] bg-[#223326] shadow-2xl"
          style={{
            aspectRatio: `${canvasW} / ${canvasH}`,
            height: '100%',
            width: 'auto',
            objectFit: 'contain',
          }}
        />
      </div>

      <div
        className={`mx-auto w-full shrink-0 space-y-1.5 px-1 ${
          isVertical ? 'max-w-[520px]' : 'max-w-[980px] px-2'
        }`}
      >
        {isVertical && (
          <FighterHudCard
            label="Tu Equipo (Nv. 50)"
            member={hud.playerActive}
            balls={hud.playerBalls}
          />
        )}

        <div className="hgss-window space-y-1.5 px-2.5 py-2">
          {controlsBar}
          {hud.recentLogs.length > 0 && (
            <div className="space-y-0.5 border-t border-slate-700/70 pt-1 text-[11px] leading-tight">
              {hud.recentLogs.map((entry) => (
                <p
                  key={entry.id}
                  className={`truncate ${
                    entry.tone === 'ko'
                      ? 'font-bold text-rose-300'
                      : entry.tone === 'effective'
                        ? 'font-bold text-amber-300'
                        : entry.tone === 'status'
                          ? 'text-fuchsia-300'
                          : 'text-slate-200'
                  }`}
                >
                  • {entry.text}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Popup Modal HGSS de Resultado al finalizar (tras la secuencia de KO y retorno a la Pokéball) */}
      {outcome && showOutcomeModal && (
        <div
          data-focus-scope="modal"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-xs"
        >
          <div className="hgss-window max-h-[88dvh] w-full max-w-md overflow-y-auto p-4">
            <div className="text-center">
              <div
                className={`hgss-pixel-shadow text-lg font-black tracking-wide uppercase ${
                  outcome.winner === 'player'
                    ? 'text-emerald-300'
                    : outcome.reason === 'forfeit'
                      ? 'text-slate-300'
                      : 'text-rose-300'
                }`}
              >
                {outcome.winner === 'player'
                  ? '¡Victoria!'
                  : outcome.reason === 'forfeit'
                    ? 'Retirada'
                    : 'Derrota'}
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                vs {battleOptions.enemyTrainerName} · {formatDuration(Math.ceil(outcome.elapsedSeconds))} simulados
                {outcome.reason === 'timeout' ? ' (tiempo límite)' : ''}
              </p>
              {isPracticeMode && (
                <p className="mt-1 text-[11px] font-semibold text-amber-300/90">
                  Modo práctica: sin pérdida de PS ni recompensas.
                </p>
              )}
              {!isPracticeMode && outcome.winner === 'player' && rewardSummary && (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
                  {rewardSummary.money > 0 && (
                    <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                      +{rewardSummary.money.toLocaleString('es-ES')} ₽
                    </span>
                  )}
                  {rewardSummary.pe > 0 && (
                    <span className="rounded border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-fuchsia-200">
                      +{rewardSummary.pe} PE
                    </span>
                  )}
                  {rewardSummary.healedFull && (
                    <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                      Equipo curado al 100 %
                    </span>
                  )}
                  {rewardSummary.unlockedRegionName && (
                    <span className="rounded border border-sky-400/50 bg-sky-500/20 px-2 py-0.5 text-sky-100">
                      ¡Región {rewardSummary.unlockedRegionName} desbloqueada!
                    </span>
                  )}
                </div>
              )}
              {!isPracticeMode &&
                outcome.winner === 'player' &&
                rewardSummary?.dailyReward &&
                (rewardSummary.dailyReward.pokemonSpeciesId ||
                  rewardSummary.dailyReward.itemId) && (
                  <div className="mt-2.5 flex items-center justify-center gap-2.5 rounded-lg border border-amber-400/50 bg-amber-950/35 px-3 py-2 text-left">
                    {rewardSummary.dailyReward.pokemonSpeciesId &&
                      rewardSummary.dailyReward.pokemonSlug && (
                        <>
                          <PokemonSprite
                            slug={rewardSummary.dailyReward.pokemonSlug}
                            name={rewardSummary.dailyReward.pokemonName ?? 'Pokémon'}
                            isShiny={false}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-extrabold text-white">
                              <span className="truncate">
                                {rewardSummary.dailyReward.pokemonName}
                              </span>
                              {rewardSummary.dailyReward.pokemonGender && (
                                <span
                                  className={
                                    rewardSummary.dailyReward.pokemonGender === 'M'
                                      ? 'text-sky-300'
                                      : 'text-pink-300'
                                  }
                                >
                                  <GenderIcon
                                    gender={rewardSummary.dailyReward.pokemonGender}
                                    size={11}
                                  />
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] font-bold text-amber-200">
                              {rewardSummary.dailyReward.kind === 'missing_gender'
                                ? '¡Género para pareja! Enviado a tu PC'
                                : '¡Nueva especie! Enviado a tu PC'}
                            </p>
                          </div>
                        </>
                      )}
                    {rewardSummary.dailyReward.itemId && (
                      <>
                        <ItemIcon
                          itemId={rewardSummary.dailyReward.itemId}
                          size={28}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-white">
                            {rewardSummary.dailyReward.itemName}
                          </div>
                          <p
                            className={`text-[10px] font-bold ${
                              rewardSummary.dailyReward.isSpecialItem
                                ? 'text-fuchsia-200'
                                : 'text-emerald-200'
                            }`}
                          >
                            {rewardSummary.dailyReward.isSpecialItem
                              ? '★ Objeto Especial añadido a tu Mochila'
                              : rewardSummary.dailyReward.kind === 'mint_pack'
                                ? 'Consumible añadido a tu Mochila'
                                : 'Objeto evolutivo añadido a tu Mochila'}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}
            </div>

            <div className="mt-3 space-y-1.5">
              {outcome.playerResults.map((res) => {
                const member = simRef.current?.playerTeam.find((m) => m.uid === res.uid);
                const pct = Math.round((res.hpRemaining / Math.max(1, res.maxHp)) * 100);
                return (
                  <div
                    key={res.uid}
                    className={`flex items-center justify-between gap-2 rounded border px-2 py-1.5 text-xs ${
                      res.fainted
                        ? 'border-rose-500/35 bg-rose-950/30'
                        : 'border-slate-700/80 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {member && (
                        <PokemonSprite
                          slug={member.speciesSlug}
                          name={res.speciesName}
                          isShiny={member.isShiny}
                          size={30}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">{res.speciesName}</div>
                        <div className="text-[10px] text-slate-400">
                          Daño: {res.damageDealt} · KOs: {res.kos}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] font-bold">
                      {res.fainted ? (
                        <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-rose-200">
                          KO
                        </span>
                      ) : (
                        <span className="text-emerald-300">
                          {res.hpRemaining}/{res.maxHp} ({pct}%)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {outcome.winner === 'player' && onContinueNext ? (
                <button
                  type="button"
                  onClick={onContinueNext}
                  className="hgss-btn hgss-btn-safari min-h-11 flex-1 px-4 text-xs font-black uppercase"
                >
                  {continueLabel}
                </button>
              ) : (
                onRematch && (
                  <button
                    type="button"
                    onClick={onRematch}
                    className="hgss-btn hgss-btn-safari min-h-11 flex-1 px-4 text-xs font-black uppercase"
                  >
                    Reintentar
                  </button>
                )
              )}
              <button
                type="button"
                data-modal-close="true"
                onClick={onClose}
                className="hgss-btn hgss-btn-steel min-h-11 flex-1 px-4 text-xs font-black uppercase"
              >
                {closeLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
