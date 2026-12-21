import { useEffect } from 'react';
import { getGameStore } from '../store/gameStore';

const LIVE_TICK_INTERVAL_MS = 1000;
const AUTOSAVE_INTERVAL_MS = 10_000;

/**
 * Conecta el motor de simulación a 1 Hz con el ciclo de vida del navegador/PWA iOS:
 * - Tick en vivo cada 1 s mientras la pestaña está activa.
 * - Autoguardado periódico cada 10 s.
 * - Guardado inmediato al pasar a segundo plano (visibilitychange / pagehide)
 *   y cálculo de progreso offline al volver a primer plano.
 */
export function useGameLoop(): void {
  useEffect(() => {
    const store = getGameStore();

    const tickTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        store.tickLive();
      }
    }, LIVE_TICK_INTERVAL_MS);

    const saveTimer = window.setInterval(() => {
      store.persistNow({ passive: true });
    }, AUTOSAVE_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        store.persistNow({ passive: true });
      } else if (document.visibilityState === 'visible') {
        store.handleVisibilityResume();
      }
    };

    const handlePageHide = () => {
      store.persistNow({ passive: true });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      store.persistNow({ passive: true });
    };
  }, []);
}
