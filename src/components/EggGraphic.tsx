import type { PokemonType } from '../types';

const TYPE_EGG_PALETTE: Readonly<
  Record<PokemonType, { base: string; spot: string }>
> = {
  Normal: { base: '#d6d3c4', spot: '#9ca3af' },
  Fuego: { base: '#f97316', spot: '#fde047' },
  Agua: { base: '#38bdf8', spot: '#1d4ed8' },
  Planta: { base: '#4ade80', spot: '#15803d' },
  Eléctrico: { base: '#facc15', spot: '#ca8a04' },
  Hielo: { base: '#bae6fd', spot: '#0284c7' },
  Lucha: { base: '#dc2626', spot: '#7f1d1d' },
  Veneno: { base: '#a855f7', spot: '#581c87' },
  Tierra: { base: '#d97706', spot: '#78350f' },
  Volador: { base: '#93c5fd', spot: '#6366f1' },
  Psíquico: { base: '#f472b6', spot: '#be185d' },
  Bicho: { base: '#a3e635', spot: '#3f6212' },
  Roca: { base: '#b45309', spot: '#57534e' },
  Fantasma: { base: '#6366f1', spot: '#312e81' },
  Dragón: { base: '#4f46e5', spot: '#06b6d4' },
  Siniestro: { base: '#475569', spot: '#0f172a' },
  Acero: { base: '#cbd5e1', spot: '#64748b' },
  Hada: { base: '#f9a8d4', spot: '#db2777' },
};

interface EggGraphicProps {
  primaryType: PokemonType;
  secondaryType?: PokemonType | null;
  size?: number;
  className?: string;
}

/**
 * Huevo estilizado inspirado en PokéFarm Q:
 * - El cascarón toma el color del tipo primario.
 * - Las manchas/patrón toman el color del tipo secundario (o el acento del primario si es monotipo).
 * - Nunca revela si el huevo es shiny antes de eclosionar.
 */
export function EggGraphic({
  primaryType,
  secondaryType = null,
  size = 48,
  className = '',
}: EggGraphicProps) {
  const primary = TYPE_EGG_PALETTE[primaryType] ?? TYPE_EGG_PALETTE.Normal;
  const spotColor = secondaryType
    ? (TYPE_EGG_PALETTE[secondaryType]?.base ?? primary.spot)
    : primary.spot;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Sombra inferior */}
      <ellipse cx="32" cy="58" rx="16" ry="3.5" fill="rgba(0,0,0,0.35)" />
      {/* Cascarón principal */}
      <path
        d="M32 7C21 7 13 24 13 38C13 49.5 21.2 56 32 56C42.8 56 51 49.5 51 38C51 24 43 7 32 7Z"
        fill={primary.base}
        stroke="#0f172a"
        strokeWidth="3"
      />
      {/* Manchas / patrón de tipo secundario */}
      <circle cx="24" cy="30" r="5.5" fill={spotColor} opacity="0.9" />
      <circle cx="40" cy="38" r="6.5" fill={spotColor} opacity="0.9" />
      <circle cx="28" cy="46" r="4" fill={spotColor} opacity="0.85" />
      <circle cx="38" cy="22" r="3.5" fill={spotColor} opacity="0.85" />
      {/* Brillo superior izquierdo */}
      <path
        d="M23 19C20.5 23 19 28 19 33"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
