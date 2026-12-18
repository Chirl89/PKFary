import { useState } from 'react';
import { getFallbackSpriteUrl, getSpriteUrl } from '../utils/sprites';

interface PokemonSpriteProps {
  slug: string;
  name: string;
  isShiny?: boolean;
  size?: number;
  className?: string;
}

export function PokemonSprite({
  slug,
  name,
  isShiny = false,
  size = 64,
  className = '',
}: PokemonSpriteProps) {
  const [src, setSrc] = useState(() => getSpriteUrl(slug, isShiny));
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-lg bg-slate-800/80 text-xs font-bold text-slate-400 ${className}`}
        aria-label={name}
      >
        ?
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => {
        const fallback = getFallbackSpriteUrl(slug);
        if (src !== fallback) {
          setSrc(fallback);
        } else {
          setFailed(true);
        }
      }}
      className={`pixel-sprite object-contain ${className}`}
    />
  );
}
