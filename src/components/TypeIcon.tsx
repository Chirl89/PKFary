import { useState } from 'react';
import { HABITAT_BY_TYPE } from '../data/habitats';
import type { PokemonType } from '../types';
import { getTypeIconUrl } from '../utils/typeAssets';

interface TypeIconProps {
  type: PokemonType;
  size?: number;
  className?: string;
  decorative?: boolean;
}

export function TypeIcon({
  type,
  size = 18,
  className = '',
  decorative = true,
}: TypeIconProps) {
  const [failedType, setFailedType] = useState<PokemonType | null>(null);
  const hasFailed = failedType === type;

  if (hasFailed) {
    return (
      <span
        aria-hidden={decorative || undefined}
        className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.85)) }}
      >
        {HABITAT_BY_TYPE[type]?.icon ?? '●'}
      </span>
    );
  }

  return (
    <img
      src={getTypeIconUrl(type)}
      alt={decorative ? '' : type}
      title={type}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailedType(type)}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 select-none object-contain align-middle ${className}`}
    />
  );
}
