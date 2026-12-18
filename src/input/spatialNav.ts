export type NavDirection = 'up' | 'down' | 'left' | 'right';

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function getActiveFocusScope(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const modals = document.querySelectorAll<HTMLElement>('[data-focus-scope="modal"]');
  if (modals.length > 0) {
    return modals[modals.length - 1] ?? null;
  }
  return document.body;
}

function isElementVisible(el: HTMLElement): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function getFocusableElements(scope: HTMLElement): HTMLElement[] {
  const candidates = Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => isElementVisible(el));
}

export function moveSpatialFocus(direction: NavDirection): HTMLElement | null {
  const scope = getActiveFocusScope();
  if (!scope) return null;

  const focusables = getFocusableElements(scope);
  if (focusables.length === 0) return null;

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!active || !scope.contains(active) || !focusables.includes(active)) {
    const first = focusables[0];
    first.focus();
    first.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return first;
  }

  const originRect = active.getBoundingClientRect();
  const ox = originRect.left + originRect.width / 2;
  const oy = originRect.top + originRect.height / 2;

  let bestCandidate: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of focusables) {
    if (el === active) continue;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = cx - ox;
    const dy = cy - oy;

    let primary = 0;
    let secondary = 0;

    if (direction === 'up') {
      if (dy >= -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else if (direction === 'down') {
      if (dy <= 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (direction === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else {
      if (dx <= 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    }

    const score = primary + secondary * 2.5;
    if (score < bestScore) {
      bestScore = score;
      bestCandidate = el;
    }
  }

  if (bestCandidate) {
    bestCandidate.focus();
    bestCandidate.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return bestCandidate;
  }

  return active;
}

export function activateFocusedElement(): boolean {
  const scope = getActiveFocusScope();
  if (!scope) return false;

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!active || !scope.contains(active)) {
    const focusables = getFocusableElements(scope);
    if (focusables.length > 0) {
      focusables[0].focus();
      return true;
    }
    return false;
  }

  if (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT') {
    active.focus();
    return true;
  }

  active.click();
  return true;
}
