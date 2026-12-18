import type { PokemonType } from '../types';

const TYPE_STYLES: Record<PokemonType, string> = {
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
}

export function TypeBadge({ type }: TypeBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${TYPE_STYLES[type]}`}
    >
      {type}
    </span>
  );
}
