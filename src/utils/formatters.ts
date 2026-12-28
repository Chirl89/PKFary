export function formatMoney(amount: number): string {
  const rounded = Math.floor(amount);
  return `${rounded.toLocaleString('es-ES')} ₽`;
}

export function formatMoneyCompact(amount: number): string {
  const rounded = Math.floor(amount);
  const abs = Math.abs(rounded);
  if (abs >= 1_000_000_000) {
    const val = (rounded / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${val}B ₽`;
  }
  if (abs >= 1_000_000) {
    const val = (rounded / 1_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${val}M ₽`;
  }
  if (abs >= 100_000) {
    const val = (rounded / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val}k ₽`;
  }
  return `${rounded.toLocaleString('es-ES')} ₽`;
}

export function formatRate(perSec: number): string {
  if (perSec <= 0) return '0 ₽/s';
  if (perSec < 10) return `${perSec.toFixed(1)} ₽/s`;
  return `${Math.round(perSec).toLocaleString('es-ES')} ₽/s`;
}

export function formatSpecialPoints(points: number): string {
  if (points < 10 && points > 0) return points.toFixed(1);
  return Math.floor(points).toLocaleString('es-ES');
}

export function formatSpecialPointsCompact(points: number): string {
  if (points >= 10_000) {
    const val = (Math.floor(points) / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val}k`;
  }
  return formatSpecialPoints(points);
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

export function formatSpeciesNumber(id: number): string {
  return id >= 10000 ? `#${id}` : `#${String(id).padStart(3, '0')}`;
}
