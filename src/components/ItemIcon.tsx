import { useState } from 'react';
import { getBreedingItemById } from '../data/items';
import type { BreedingZoneItemId } from '../types';
import { getItemIconUrl } from '../utils/itemAssets';

interface ItemIconProps {
  itemId: BreedingZoneItemId;
  size?: number;
  className?: string;
}

export function ItemIcon({ itemId, size = 24, className = '' }: ItemIconProps) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const item = getBreedingItemById(itemId);
  const hasError = failedId === itemId;

  if (hasError) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.72)) }}
        aria-hidden="true"
      >
        {item?.icon ?? '📦'}
      </span>
    );
  }

  return (
    <img
      src={getItemIconUrl(itemId)}
      alt={item?.name ?? itemId}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailedId(itemId)}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
}
