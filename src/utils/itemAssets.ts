import type { BreedingZoneItemId } from '../types';

export function getItemIconUrl(itemId: BreedingZoneItemId): string {
  return `${import.meta.env.BASE_URL}items/${itemId}.png`;
}
