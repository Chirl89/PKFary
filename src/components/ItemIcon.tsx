import { useState } from 'react';
import { getShopItemById, isConsumableShopItemId } from '../data/items';
import type { ShopItemId } from '../types';
import { getItemIconUrl } from '../utils/itemAssets';

interface ItemIconProps {
  itemId: ShopItemId;
  size?: number;
  className?: string;
}

export function ItemIcon({ itemId, size = 24, className = '' }: ItemIconProps) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const item = getShopItemById(itemId);
  const hasError = failedId === itemId;

  if (itemId === 'menta_naturaleza') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`inline-block shrink-0 select-none ${className}`}
      >
        {/* Hoja de Menta pixel-art HGSS */}
        <rect x="6" y="12" width="2" height="3" fill="#166534" />
        <rect x="4" y="4" width="8" height="8" fill="#15803d" />
        <rect x="3" y="5" width="10" height="6" fill="#22c55e" />
        <rect x="5" y="3" width="6" height="9" fill="#22c55e" />
        <rect x="6" y="2" width="4" height="2" fill="#4ade80" />
        <rect x="5" y="4" width="4" height="3" fill="#86efac" />
        <rect x="7" y="5" width="2" height="6" fill="#166534" />
        <rect x="9" y="6" width="2" height="1" fill="#166534" />
        <rect x="5" y="8" width="2" height="1" fill="#166534" />
        <rect x="11" y="3" width="2" height="2" fill="#fde047" />
      </svg>
    );
  }

  if (hasError || isConsumableShopItemId(itemId)) {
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
