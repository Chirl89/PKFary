import { useState } from 'react';
import type { PokemonType } from '../types';
import { getTypeBadgeUrl } from '../utils/typeAssets';

const TYPE_FALLBACK_STYLES: Record<PokemonType, string> = {
  Normal: 'bg-stone-500/25 text-stone-200 border-stone-400/40',
  Fuego: 'bg-red-500/25 text-red-200 border-red-400/40',
  Agua: 'bg-blue-500/25 text-blue-200 border-blue-400/40',
  Planta: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
  Eléctrico: 'bg-yellow-500/25 text-yellow-200 border-yellow-400/40',
  Hielo: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/40',
  Lucha: 'bg-orange-600/25 text-orange-200 border-orange-500/40',
  Veneno: 'bg-purple-500/25 text-purple-200 border-purple-400/40',
  Tierra: 'bg-amber-600/25 text-amber-200 border-amber-500/40',
  Volador: 'bg-sky-500/25 text-sky-200 border-sky-400/40',
  Psíquico: 'bg-pink-500/25 text-pink-200 border-pink-400/40',
  Bicho: 'bg-lime-500/25 text-lime-200 border-lime-400/40',
  Roca: 'bg-yellow-700/30 text-amber-200 border-amber-600/40',
  Fantasma: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40',
  Dragón: 'bg-violet-600/25 text-violet-200 border-violet-400/40',
  Siniestro: 'bg-slate-600/35 text-slate-200 border-slate-500/50',
  Acero: 'bg-slate-400/25 text-slate-200 border-slate-300/40',
  Hada: 'bg-rose-400/25 text-rose-200 border-rose-300/40',
};

interface TypeBadgeProps {
  type: PokemonType;
  size?: 'sm' | 'md';
  className?: string;
}

export function TypeBadge({ type, size = 'sm', className = '' }: TypeBadgeProps) {
  const [failedType, setFailedType] = useState<PokemonType | null>(null);
  const hasFailed = failedType === type;

  if (hasFailed) {
    return (
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${TYPE_FALLBACK_STYLES[type]} ${className}`}
      >
        {type}
      </span>
    );
  }

  const heightClass = size === 'md' ? 'h-[22px]' : 'h-[18px]';
  const widthPx = size === 'md' ? 92 : 75;
  const heightPx = size === 'md' ? 22 : 18;

  return (
    <img
      src={getTypeBadgeUrl(type)}
      alt={type}
      title={type}
      width={widthPx}
      height={heightPx}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedType(type)}
      className={`inline-block ${heightClass} w-auto shrink-0 select-none rounded-sm object-contain align-middle ${className}`}
    />
  );
}
