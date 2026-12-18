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
  const spriteKey = `${slug}:${isShiny ? 'shiny' : 'normal'}`;
  const [errorState, setErrorState] = useState<{
    key: string;
    step: 'primary' | 'fallback' | 'failed';
  }>({ key: spriteKey, step: 'primary' });

  const currentStep = errorState.key === spriteKey ? errorState.step : 'primary';

  if (currentStep === 'failed') {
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

  const src =
    currentStep === 'fallback'
      ? getFallbackSpriteUrl(slug)
      : getSpriteUrl(slug, isShiny);

  return (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => {
        const fallbackUrl = getFallbackSpriteUrl(slug);
        if (currentStep === 'primary' && src !== fallbackUrl) {
          setErrorState({ key: spriteKey, step: 'fallback' });
        } else {
          setErrorState({ key: spriteKey, step: 'failed' });
        }
      }}
      className={`pixel-sprite object-contain ${className}`}
    />
  );
}
