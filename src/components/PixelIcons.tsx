import type { CSSProperties } from 'react';

export interface PixelIconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const baseProps = (size: number, className?: string, style?: CSSProperties) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  shapeRendering: 'crispEdges' as const,
  'aria-hidden': true as const,
  className: `inline-block shrink-0 ${className ?? ''}`.trim(),
  style,
});

/** Safari Ball clásica (camuflaje verde/arena + banda oscura + botón blanco) */
export function SafariBallIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Contorno */}
      <rect x="5" y="1" width="6" height="1" fill="#101820" />
      <rect x="3" y="2" width="2" height="1" fill="#101820" />
      <rect x="11" y="2" width="2" height="1" fill="#101820" />
      <rect x="2" y="3" width="1" height="2" fill="#101820" />
      <rect x="13" y="3" width="1" height="2" fill="#101820" />
      <rect x="1" y="5" width="1" height="6" fill="#101820" />
      <rect x="14" y="5" width="1" height="6" fill="#101820" />
      <rect x="2" y="11" width="1" height="2" fill="#101820" />
      <rect x="13" y="11" width="1" height="2" fill="#101820" />
      <rect x="3" y="13" width="2" height="1" fill="#101820" />
      <rect x="11" y="13" width="2" height="1" fill="#101820" />
      <rect x="5" y="14" width="6" height="1" fill="#101820" />
      {/* Mitad superior verde Safari con manchas camuflaje */}
      <rect x="5" y="2" width="6" height="1" fill="#4aa95c" />
      <rect x="3" y="3" width="10" height="2" fill="#4aa95c" />
      <rect x="2" y="5" width="12" height="2" fill="#3a8c4a" />
      <rect x="4" y="3" width="2" height="2" fill="#2b6b38" />
      <rect x="9" y="2" width="2" height="2" fill="#c7b26b" />
      <rect x="11" y="4" width="2" height="2" fill="#2b6b38" />
      <rect x="5" y="2" width="2" height="1" fill="#78d486" />
      {/* Banda central */}
      <rect x="2" y="7" width="12" height="2" fill="#1c2530" />
      {/* Mitad inferior blanca/crema */}
      <rect x="2" y="9" width="12" height="2" fill="#eef2f6" />
      <rect x="3" y="11" width="10" height="2" fill="#d3dce6" />
      <rect x="5" y="13" width="6" height="1" fill="#b4c2d1" />
      {/* Botón central */}
      <rect x="6" y="6" width="4" height="4" fill="#101820" />
      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

/** Mapa / Brújula de expedición estilo Pokégear Johto */
export function CompassMapIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="2" y="2" width="12" height="12" fill="#101820" />
      <rect x="3" y="3" width="10" height="10" fill="#e8d8a6" />
      {/* Pliegue central */}
      <rect x="7" y="3" width="1" height="10" fill="#bfa86f" />
      {/* Rutas / bosque / costa */}
      <rect x="4" y="4" width="3" height="3" fill="#4ca65b" />
      <rect x="8" y="4" width="4" height="2" fill="#5da6e8" />
      <rect x="9" y="6" width="3" height="2" fill="#4ca65b" />
      <rect x="4" y="8" width="3" height="4" fill="#d4a45c" />
      <rect x="8" y="9" width="4" height="3" fill="#74c27f" />
      {/* Ruta roja */}
      <rect x="5" y="7" width="4" height="1" fill="#d94545" />
      <rect x="8" y="7" width="1" height="3" fill="#d94545" />
      <rect x="8" y="9" width="2" height="1" fill="#d94545" />
    </svg>
  );
}

/** Caja del PC de Bill (estilo monitor / caja NDS) */
export function PcBoxIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Carcasa monitor */}
      <rect x="2" y="2" width="12" height="9" fill="#101820" />
      <rect x="3" y="3" width="10" height="7" fill="#c2d1e5" />
      <rect x="4" y="4" width="8" height="5" fill="#2c6eb5" />
      {/* Brillo pantalla + mini pokeball */}
      <rect x="5" y="5" width="2" height="1" fill="#7bc0ff" />
      <rect x="7" y="6" width="2" height="2" fill="#f5d35e" />
      {/* Base */}
      <rect x="6" y="11" width="4" height="1" fill="#101820" />
      <rect x="4" y="12" width="8" height="2" fill="#101820" />
      <rect x="5" y="12" width="6" height="1" fill="#92a7c4" />
    </svg>
  );
}

/** Poké Mart / Tienda estilo HGSS */
export function PokeMartIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Techo azul Mart */}
      <rect x="2" y="2" width="12" height="4" fill="#101820" />
      <rect x="3" y="3" width="10" height="2" fill="#3a84d6" />
      <rect x="3" y="3" width="10" height="1" fill="#6ab0fa" />
      {/* Fachada blanca */}
      <rect x="2" y="6" width="12" height="8" fill="#101820" />
      <rect x="3" y="6" width="10" height="7" fill="#eef3fa" />
      {/* Puerta y escaparate */}
      <rect x="4" y="8" width="3" height="5" fill="#465d82" />
      <rect x="5" y="9" width="1" height="3" fill="#8cc4ff" />
      <rect x="8" y="8" width="4" height="3" fill="#f2b830" />
      <rect x="9" y="9" width="2" height="1" fill="#fff2b2" />
    </svg>
  );
}

/** Pokédex / SafariDex estilo Johto HGSS */
export function PokeDexIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="3" y="1" width="10" height="14" fill="#101820" />
      <rect x="4" y="2" width="8" height="12" fill="#d94242" />
      <rect x="4" y="2" width="8" height="1" fill="#f26b6b" />
      {/* Lente azul */}
      <rect x="5" y="3" width="2" height="2" fill="#101820" />
      <rect x="5" y="3" width="1" height="1" fill="#7be0ff" />
      {/* LEDs */}
      <rect x="8" y="3" width="1" height="1" fill="#ffdf5d" />
      <rect x="10" y="3" width="1" height="1" fill="#63e084" />
      {/* Pantalla */}
      <rect x="5" y="6" width="6" height="5" fill="#101820" />
      <rect x="6" y="7" width="4" height="3" fill="#8de0a6" />
      {/* Cruceta */}
      <rect x="5" y="12" width="3" height="1" fill="#1f2937" />
      <rect x="10" y="12" width="1" height="1" fill="#ffdf5d" />
    </svg>
  );
}

/** Moneda PokéDólar ₽ dorada */
export function PokeDollarIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="5" y="1" width="6" height="1" fill="#101820" />
      <rect x="3" y="2" width="2" height="1" fill="#101820" />
      <rect x="11" y="2" width="2" height="1" fill="#101820" />
      <rect x="2" y="3" width="1" height="10" fill="#101820" />
      <rect x="13" y="3" width="1" height="10" fill="#101820" />
      <rect x="3" y="13" width="2" height="1" fill="#101820" />
      <rect x="11" y="13" width="2" height="1" fill="#101820" />
      <rect x="5" y="14" width="6" height="1" fill="#101820" />
      {/* Relleno dorado */}
      <rect x="5" y="2" width="6" height="12" fill="#f0b835" />
      <rect x="3" y="3" width="10" height="10" fill="#f0b835" />
      <rect x="4" y="3" width="8" height="2" fill="#ffe484" />
      <rect x="4" y="11" width="8" height="2" fill="#c78816" />
      {/* Letra P estilizada */}
      <rect x="6" y="4" width="1" height="8" fill="#5c3a04" />
      <rect x="7" y="4" width="3" height="1" fill="#5c3a04" />
      <rect x="9" y="5" width="1" height="2" fill="#5c3a04" />
      <rect x="7" y="7" width="3" height="1" fill="#5c3a04" />
      <rect x="5" y="9" width="5" height="1" fill="#5c3a04" />
    </svg>
  );
}

/** Estrella PE (Puntos Especiales) */
export function StarPeIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="7" y="1" width="2" height="14" fill="#e879f9" />
      <rect x="1" y="7" width="14" height="2" fill="#e879f9" />
      <rect x="5" y="4" width="6" height="8" fill="#f0abfc" />
      <rect x="4" y="5" width="8" height="6" fill="#f0abfc" />
      <rect x="6" y="6" width="4" height="4" fill="#ffffff" />
    </svg>
  );
}

/** Corazón de Felicidad estilo HGSS */
export function HappinessHeartIcon({
  size = 16,
  tone = 'high',
  className,
  style,
}: PixelIconProps & { tone?: 'high' | 'mid' | 'low' }) {
  const fillMain =
    tone === 'high' ? '#52c77d' : tone === 'mid' ? '#f0b835' : '#e05365';
  const fillLight =
    tone === 'high' ? '#9bf0b8' : tone === 'mid' ? '#ffe58f' : '#ff9aa8';

  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="3" y="2" width="4" height="1" fill="#101820" />
      <rect x="9" y="2" width="4" height="1" fill="#101820" />
      <rect x="2" y="3" width="1" height="5" fill="#101820" />
      <rect x="7" y="3" width="2" height="1" fill="#101820" />
      <rect x="13" y="3" width="1" height="5" fill="#101820" />
      <rect x="3" y="8" width="1" height="2" fill="#101820" />
      <rect x="12" y="8" width="1" height="2" fill="#101820" />
      <rect x="4" y="10" width="2" height="1" fill="#101820" />
      <rect x="10" y="10" width="2" height="1" fill="#101820" />
      <rect x="6" y="11" width="1" height="2" fill="#101820" />
      <rect x="9" y="11" width="1" height="2" fill="#101820" />
      <rect x="7" y="13" width="2" height="1" fill="#101820" />
      {/* Interior */}
      <rect x="3" y="3" width="4" height="5" fill={fillMain} />
      <rect x="9" y="3" width="4" height="5" fill={fillMain} />
      <rect x="7" y="4" width="2" height="9" fill={fillMain} />
      <rect x="4" y="8" width="8" height="2" fill={fillMain} />
      <rect x="6" y="10" width="4" height="1" fill={fillMain} />
      <rect x="7" y="11" width="2" height="2" fill={fillMain} />
      <rect x="4" y="4" width="2" height="2" fill={fillLight} />
    </svg>
  );
}

/** Ticket de visitantes del Safari */
export function TicketIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="1" y="4" width="14" height="8" fill="#101820" />
      <rect x="2" y="5" width="12" height="6" fill="#f2d27a" />
      <rect x="2" y="5" width="12" height="1" fill="#fff0b8" />
      {/* Muescas laterales */}
      <rect x="1" y="7" width="2" height="2" fill="#101820" />
      <rect x="13" y="7" width="2" height="2" fill="#101820" />
      {/* Línea perforada */}
      <rect x="10" y="5" width="1" height="1" fill="#9c7322" />
      <rect x="10" y="7" width="1" height="2" fill="#9c7322" />
      <rect x="10" y="10" width="1" height="1" fill="#9c7322" />
      {/* Detalle Safari */}
      <rect x="4" y="7" width="4" height="2" fill="#3a8c4a" />
    </svg>
  );
}

/** Engranaje metálico de Ajustes estilo Pokégear */
export function GearIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="6" y="1" width="4" height="14" fill="#a8bede" />
      <rect x="1" y="6" width="14" height="4" fill="#a8bede" />
      <rect x="3" y="3" width="10" height="10" fill="#7c96bd" />
      <rect x="4" y="4" width="8" height="8" fill="#c7d8f0" />
      <rect x="6" y="6" width="4" height="4" fill="#1c283d" />
      <rect x="7" y="7" width="2" height="2" fill="#101820" />
    </svg>
  );
}

/** Nube pixel-art de sincronización */
export function CloudSyncIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="5" y="4" width="5" height="2" fill="#c8e3ff" />
      <rect x="3" y="6" width="9" height="4" fill="#e6f3ff" />
      <rect x="2" y="7" width="12" height="4" fill="#c8e3ff" />
      <rect x="3" y="10" width="10" height="2" fill="#90bbe8" />
    </svg>
  );
}

/** Triángulo de alerta pixel-art (sustituye ⚠️ en badges) */
export function AlertIcon({ size = 14, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="7" y="2" width="2" height="2" fill="#f5c344" />
      <rect x="6" y="4" width="4" height="2" fill="#f5c344" />
      <rect x="5" y="6" width="6" height="2" fill="#f5c344" />
      <rect x="4" y="8" width="8" height="2" fill="#f5c344" />
      <rect x="3" y="10" width="10" height="3" fill="#e09c19" />
      <rect x="7" y="5" width="2" height="4" fill="#141c2b" />
      <rect x="7" y="10" width="2" height="2" fill="#141c2b" />
    </svg>
  );
}

/** Destello pixel-art para evolución / shiny */
export function SparkleIcon({ size = 14, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="7" y="1" width="2" height="14" fill="#fde047" />
      <rect x="1" y="7" width="14" height="2" fill="#fde047" />
      <rect x="5" y="5" width="6" height="6" fill="#fef08a" />
      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

/** Mando pixel-art para indicador de Gamepad */
export function GamepadIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="2" y="5" width="12" height="6" fill="#101820" />
      <rect x="3" y="6" width="10" height="4" fill="#8ea7cc" />
      <rect x="4" y="7" width="3" height="1" fill="#141c2b" />
      <rect x="5" y="6" width="1" height="3" fill="#141c2b" />
      <rect x="10" y="6" width="1" height="1" fill="#52c77d" />
      <rect x="11" y="8" width="1" height="1" fill="#e05365" />
    </svg>
  );
}

/** Cebo Safari pixel-art (baya/manzana estilo HGSS) */
export function BaitIcon({ size = 18, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Hoja superior */}
      <rect x="8" y="1" width="3" height="2" fill="#3fa34d" />
      <rect x="7" y="2" width="2" height="2" fill="#2c7a38" />
      {/* Contorno */}
      <rect x="4" y="4" width="8" height="10" fill="#12161c" />
      <rect x="3" y="5" width="10" height="8" fill="#12161c" />
      {/* Cuerpo de fruta cálida */}
      <rect x="4" y="5" width="8" height="8" fill="#e86f3a" />
      <rect x="5" y="4" width="6" height="9" fill="#f39237" />
      {/* Brillo */}
      <rect x="5" y="6" width="2" height="2" fill="#ffd99a" />
      {/* Sombra inferior */}
      <rect x="5" y="11" width="6" height="2" fill="#b84a27" />
    </svg>
  );
}

/** Lodo Safari pixel-art (terrón estilo HGSS) */
export function MudIcon({ size = 18, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Contorno irregular */}
      <rect x="5" y="3" width="6" height="2" fill="#12161c" />
      <rect x="3" y="5" width="10" height="8" fill="#12161c" />
      <rect x="2" y="7" width="12" height="5" fill="#12161c" />
      {/* Cuerpo de barro */}
      <rect x="4" y="5" width="8" height="7" fill="#8b5a3c" />
      <rect x="3" y="7" width="10" height="4" fill="#73472d" />
      {/* Relieve claro */}
      <rect x="5" y="5" width="4" height="2" fill="#b37b56" />
      <rect x="4" y="7" width="2" height="2" fill="#a06946" />
      {/* Salpicaduras */}
      <rect x="2" y="4" width="2" height="2" fill="#8b5a3c" />
      <rect x="12" y="3" width="2" height="2" fill="#73472d" />
      <rect x="13" y="12" width="2" height="2" fill="#5e3822" />
    </svg>
  );
}

/** Icono pixel-art de Huir (flecha/carrera estilo botón Huir de HGSS) */
export function RunBootIcon({ size = 18, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Líneas de velocidad */}
      <rect x="1" y="5" width="4" height="2" fill="#93c5fd" />
      <rect x="2" y="9" width="3" height="2" fill="#93c5fd" />
      {/* Flecha de retirada nítida */}
      <rect x="6" y="6" width="5" height="4" fill="#12161c" />
      <rect x="9" y="3" width="2" height="10" fill="#12161c" />
      <rect x="11" y="5" width="2" height="6" fill="#12161c" />
      <rect x="13" y="7" width="2" height="2" fill="#12161c" />
      <rect x="6" y="7" width="6" height="2" fill="#f3f6fa" />
      <rect x="10" y="5" width="2" height="6" fill="#e0f2fe" />
      <rect x="12" y="7" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

/** Candado metálico pixel-art (sustituye 🔒 en zonas/regiones bloqueadas) */
export function LockIcon({ size = 14, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Arco superior */}
      <rect x="5" y="1" width="6" height="1" fill="#101820" />
      <rect x="4" y="2" width="2" height="5" fill="#101820" />
      <rect x="10" y="2" width="2" height="5" fill="#101820" />
      <rect x="5" y="2" width="6" height="1" fill="#cbd5e1" />
      <rect x="5" y="3" width="1" height="4" fill="#94a3b8" />
      <rect x="10" y="3" width="1" height="4" fill="#94a3b8" />
      {/* Cuerpo dorado */}
      <rect x="2" y="6" width="12" height="9" fill="#101820" />
      <rect x="3" y="7" width="10" height="7" fill="#e5a935" />
      <rect x="3" y="7" width="10" height="2" fill="#fde073" />
      <rect x="3" y="12" width="10" height="2" fill="#b87b16" />
      {/* Cerradura */}
      <rect x="7" y="9" width="2" height="2" fill="#101820" />
      <rect x="7" y="11" width="2" height="2" fill="#291d08" />
    </svg>
  );
}

/** Corona pixel-art para Legendarios (sustituye ♛ en Expediciones) */
export function CrownIcon({ size = 14, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Puntas */}
      <rect x="1" y="4" width="2" height="2" fill="#101820" />
      <rect x="7" y="2" width="2" height="3" fill="#101820" />
      <rect x="13" y="4" width="2" height="2" fill="#101820" />
      {/* Base contorno */}
      <rect x="2" y="5" width="12" height="8" fill="#101820" />
      {/* Cuerpo corona */}
      <rect x="2" y="5" width="1" height="6" fill="#facc15" />
      <rect x="7" y="3" width="2" height="8" fill="#facc15" />
      <rect x="13" y="5" width="1" height="6" fill="#facc15" />
      <rect x="3" y="7" width="10" height="5" fill="#eab308" />
      <rect x="3" y="10" width="10" height="2" fill="#ca8a04" />
      {/* Gemas */}
      <rect x="4" y="8" width="2" height="2" fill="#e879f9" />
      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
      <rect x="10" y="8" width="2" height="2" fill="#e879f9" />
    </svg>
  );
}

/** Huevo Pokémon pixel-art HGSS para la pestaña global de Zonas de Cría */
export function EggNestIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Contorno del huevo */}
      <rect x="6" y="1" width="4" height="1" fill="#101820" />
      <rect x="5" y="2" width="1" height="2" fill="#101820" />
      <rect x="10" y="2" width="1" height="2" fill="#101820" />
      <rect x="4" y="4" width="1" height="3" fill="#101820" />
      <rect x="11" y="4" width="1" height="3" fill="#101820" />
      <rect x="3" y="7" width="1" height="5" fill="#101820" />
      <rect x="12" y="7" width="1" height="5" fill="#101820" />
      <rect x="4" y="12" width="1" height="2" fill="#101820" />
      <rect x="11" y="12" width="1" height="2" fill="#101820" />
      <rect x="5" y="14" width="6" height="1" fill="#101820" />
      {/* Cascarón crema */}
      <rect x="6" y="2" width="4" height="2" fill="#fef3c7" />
      <rect x="5" y="4" width="6" height="3" fill="#fef3c7" />
      <rect x="4" y="7" width="8" height="5" fill="#fde68a" />
      <rect x="5" y="12" width="6" height="2" fill="#eab308" />
      {/* Brillo superior */}
      <rect x="6" y="3" width="2" height="2" fill="#ffffff" />
      {/* Manchas verdes clásicas */}
      <rect x="8" y="6" width="2" height="2" fill="#22c55e" />
      <rect x="5" y="9" width="2" height="2" fill="#16a34a" />
      <rect x="9" y="10" width="2" height="2" fill="#16a34a" />
    </svg>
  );
}

/** Corazón pixel-art para marcar Pokémon Favoritos (rojo-rosa relleno o contorno) */
export function FavoriteHeartIcon({
  size = 15,
  filled = true,
  className,
  style,
}: PixelIconProps & { filled?: boolean }) {
  const fillMain = filled ? '#f43f5e' : 'none';
  const fillLight = filled ? '#fda4af' : 'none';
  const stroke = filled ? '#101820' : '#94a3b8';

  return (
    <svg {...baseProps(size, className, style)}>
      <rect x="3" y="2" width="4" height="1" fill={stroke} />
      <rect x="9" y="2" width="4" height="1" fill={stroke} />
      <rect x="2" y="3" width="1" height="5" fill={stroke} />
      <rect x="7" y="3" width="2" height="1" fill={stroke} />
      <rect x="13" y="3" width="1" height="5" fill={stroke} />
      <rect x="3" y="8" width="1" height="2" fill={stroke} />
      <rect x="12" y="8" width="1" height="2" fill={stroke} />
      <rect x="4" y="10" width="2" height="1" fill={stroke} />
      <rect x="10" y="10" width="2" height="1" fill={stroke} />
      <rect x="6" y="11" width="1" height="2" fill={stroke} />
      <rect x="9" y="11" width="1" height="2" fill={stroke} />
      <rect x="7" y="13" width="2" height="1" fill={stroke} />
      {filled && (
        <>
          <rect x="3" y="3" width="4" height="5" fill={fillMain} />
          <rect x="9" y="3" width="4" height="5" fill={fillMain} />
          <rect x="7" y="4" width="2" height="9" fill={fillMain} />
          <rect x="4" y="8" width="8" height="2" fill={fillMain} />
          <rect x="6" y="10" width="4" height="1" fill={fillMain} />
          <rect x="7" y="11" width="2" height="2" fill={fillMain} />
          <rect x="4" y="4" width="2" height="2" fill={fillLight} />
        </>
      )}
    </svg>
  );
}

/** Icono pixel-art HGSS de Equipo de Combate (cinturón/estuche con 6 Poké Balls) */
export function BattleTeamIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Contorno estuche */}
      <rect x="1" y="3" width="14" height="10" fill="#101820" />
      <rect x="2" y="4" width="12" height="8" fill="#2c3e5a" />
      <rect x="2" y="4" width="12" height="1" fill="#46608a" />
      {/* 6 mini Poké Balls (2 filas × 3 columnas) */}
      <rect x="3" y="5" width="2" height="2" fill="#ef4444" />
      <rect x="3" y="6" width="2" height="1" fill="#f8fafc" />
      <rect x="7" y="5" width="2" height="2" fill="#ef4444" />
      <rect x="7" y="6" width="2" height="1" fill="#f8fafc" />
      <rect x="11" y="5" width="2" height="2" fill="#ef4444" />
      <rect x="11" y="6" width="2" height="1" fill="#f8fafc" />

      <rect x="3" y="9" width="2" height="2" fill="#ef4444" />
      <rect x="3" y="10" width="2" height="1" fill="#f8fafc" />
      <rect x="7" y="9" width="2" height="2" fill="#ef4444" />
      <rect x="7" y="10" width="2" height="1" fill="#f8fafc" />
      <rect x="11" y="9" width="2" height="2" fill="#ef4444" />
      <rect x="11" y="10" width="2" height="1" fill="#f8fafc" />
    </svg>
  );
}

/** Espadas cruzadas pixel-art HGSS para la subpestaña Combatir */
export function BattleSwordsIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Hoja izquierda-arriba a derecha-abajo */}
      <rect x="2" y="2" width="2" height="2" fill="#e2e8f0" />
      <rect x="4" y="4" width="2" height="2" fill="#cbd5e1" />
      <rect x="6" y="6" width="2" height="2" fill="#94a3b8" />
      <rect x="8" y="8" width="2" height="2" fill="#cbd5e1" />
      {/* Hoja derecha-arriba a izquierda-abajo */}
      <rect x="12" y="2" width="2" height="2" fill="#e2e8f0" />
      <rect x="10" y="4" width="2" height="2" fill="#cbd5e1" />
      <rect x="8" y="6" width="2" height="2" fill="#e2e8f0" />
      <rect x="6" y="8" width="2" height="2" fill="#94a3b8" />
      {/* Guardas doradas */}
      <rect x="3" y="10" width="3" height="2" fill="#f59e0b" />
      <rect x="10" y="10" width="3" height="2" fill="#f59e0b" />
      {/* Empuñaduras */}
      <rect x="2" y="12" width="2" height="2" fill="#92400e" />
      <rect x="12" y="12" width="2" height="2" fill="#92400e" />
    </svg>
  );
}

/** Pesa pixel-art HGSS para la subpestaña Zona de Entrenamiento */
export function TrainingDumbbellIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Discos izquierdos */}
      <rect x="1" y="5" width="2" height="6" fill="#101820" />
      <rect x="2" y="6" width="1" height="4" fill="#38bdf8" />
      <rect x="3" y="4" width="2" height="8" fill="#101820" />
      <rect x="4" y="5" width="1" height="6" fill="#7dd3fc" />
      {/* Barra central */}
      <rect x="5" y="7" width="6" height="2" fill="#cbd5e1" />
      {/* Discos derechos */}
      <rect x="11" y="4" width="2" height="8" fill="#101820" />
      <rect x="11" y="5" width="1" height="6" fill="#7dd3fc" />
      <rect x="13" y="5" width="2" height="6" fill="#101820" />
      <rect x="13" y="6" width="1" height="4" fill="#38bdf8" />
    </svg>
  );
}

/** Mochila clásica Pokémon pixel-art HGSS para la pestaña Mochila */
export function BackpackIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Asa superior */}
      <rect x="6" y="1" width="4" height="1" fill="#101820" />
      <rect x="5" y="2" width="1" height="2" fill="#101820" />
      <rect x="10" y="2" width="1" height="2" fill="#101820" />
      {/* Contorno del cuerpo */}
      <rect x="3" y="3" width="10" height="1" fill="#101820" />
      <rect x="2" y="4" width="12" height="10" fill="#101820" />
      <rect x="3" y="14" width="10" height="1" fill="#101820" />
      {/* Solapa superior (rojo HGSS) */}
      <rect x="3" y="4" width="10" height="4" fill="#dc2626" />
      <rect x="4" y="4" width="8" height="2" fill="#ef4444" />
      {/* Cuerpo inferior */}
      <rect x="3" y="8" width="10" height="6" fill="#b91c1c" />
      {/* Bolsillo frontal */}
      <rect x="4" y="9" width="8" height="4" fill="#7f1d1d" />
      <rect x="5" y="10" width="6" height="3" fill="#e2e8f0" />
      {/* Hebilla dorada */}
      <rect x="7" y="7" width="2" height="2" fill="#f59e0b" />
      <rect x="7" y="7" width="2" height="1" fill="#fde68a" />
    </svg>
  );
}

/** Carita/gorra de Entrenador Pokémon pixel-art HGSS para la Ficha de Entrenador */
export function TrainerIcon({ size = 16, className, style }: PixelIconProps) {
  return (
    <svg {...baseProps(size, className, style)}>
      {/* Contorno gorra y cabeza */}
      <rect x="4" y="1" width="8" height="1" fill="#101820" />
      <rect x="3" y="2" width="10" height="1" fill="#101820" />
      <rect x="2" y="3" width="12" height="3" fill="#101820" />
      <rect x="3" y="6" width="10" height="5" fill="#101820" />
      <rect x="4" y="11" width="8" height="1" fill="#101820" />
      {/* Gorra roja estilo Ethan/HGSS */}
      <rect x="4" y="2" width="8" height="2" fill="#dc2626" />
      <rect x="5" y="2" width="5" height="1" fill="#f87171" />
      {/* Visera y detalle dorado */}
      <rect x="3" y="4" width="10" height="2" fill="#b91c1c" />
      <rect x="6" y="4" width="4" height="1" fill="#fde047" />
      <rect x="11" y="5" width="3" height="1" fill="#101820" />
      {/* Cara y pelo */}
      <rect x="4" y="6" width="8" height="5" fill="#f8d4b0" />
      <rect x="4" y="6" width="1" height="2" fill="#1f2937" />
      <rect x="11" y="6" width="1" height="2" fill="#1f2937" />
      {/* Ojos */}
      <rect x="5" y="7" width="2" height="2" fill="#101820" />
      <rect x="9" y="7" width="2" height="2" fill="#101820" />
      <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
      <rect x="9" y="7" width="1" height="1" fill="#ffffff" />
      {/* Mejillas / sonrisa */}
      <rect x="7" y="10" width="2" height="1" fill="#c97a58" />
      {/* Cuello y chaqueta roja/azul HGSS */}
      <rect x="3" y="12" width="10" height="3" fill="#101820" />
      <rect x="4" y="12" width="8" height="2" fill="#dc2626" />
      <rect x="6" y="12" width="4" height="2" fill="#eef2f6" />
      <rect x="7" y="13" width="2" height="1" fill="#f59e0b" />
    </svg>
  );
}

/** Símbolo de género pixel-art simétrico (inmune a desalineaciones Unicode ♂/♀ en iOS Safari) */
export function GenderIcon({
  gender,
  size = 12,
  className,
  style,
}: PixelIconProps & { gender: 'M' | 'F' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 11 11"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-label={gender === 'M' ? 'Macho' : 'Hembra'}
      className={`inline-block shrink-0 align-middle ${className ?? ''}`.trim()}
      style={style}
    >
      {gender === 'M' ? (
        <>
          {/* Aro 5x5 inferior izquierdo */}
          <rect x="2" y="5" width="3" height="1" />
          <rect x="1" y="6" width="1" height="3" />
          <rect x="5" y="6" width="1" height="3" />
          <rect x="2" y="9" width="3" height="1" />
          {/* Flecha diagonal superior derecha */}
          <rect x="5" y="5" width="1" height="1" />
          <rect x="6" y="4" width="1" height="1" />
          <rect x="7" y="3" width="1" height="1" />
          <rect x="8" y="2" width="1" height="1" />
          <rect x="6" y="1" width="4" height="1" />
          <rect x="9" y="1" width="1" height="4" />
        </>
      ) : (
        <>
          {/* Aro 5x5 superior centrado */}
          <rect x="4" y="1" width="3" height="1" />
          <rect x="3" y="2" width="1" height="3" />
          <rect x="7" y="2" width="1" height="3" />
          <rect x="4" y="5" width="3" height="1" />
          {/* Cruz inferior centrada */}
          <rect x="5" y="6" width="1" height="4" />
          <rect x="3" y="8" width="5" height="1" />
        </>
      )}
    </svg>
  );
}
