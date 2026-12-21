# Paso 37.0 — Cola de Espera para Hábitats, Drenaje por Cola Más Larga y Envío al Cambiar Reproductor

* **Estado:** Implementado y congelado (`v0.38.0`)
* **Complejidad:** Media-Alta
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Rama:** `paso-37` (fusionada en `main` y eliminada)

---

## 1. Objetivo
Evitar la pérdida de excedentes de `autoRelease` cuando un hábitat compatible está lleno o aún no ha sido desbloqueado, reteniendo hasta `5` ejemplares en Reserva con marcador `⏳ En espera de hábitat`, drenándolos equitativamente por **cola más larga primero** en cuanto se abre espacio o se construye un hábitat nuevo, y enviando directamente al hábitat al reproductor sustituido cuando la autosuelta está activa.

## 2. Decisiones Técnicas Consolidadas
1. **Campo retrocompatible (`saveVersion: 1`):** `pendingAutoRelease?: boolean` en `PokemonInstance` (`src/types/index.ts`), limpiado automáticamente al mover a hábitat/cría, desactivar `autoRelease` o convertirse en mejora de reproductor.
2. **Modo automático en `targetHabitatId: null` (Opción A):** con `autoRelease: true` y sin área fija seleccionada, el excedente entra en cualquier hábitat compatible desbloqueado con hueco (o sustituye al más barato en `₽`); si no hay espacio ni área abierta, espera en cola hasta `5` y solo libera al superar `5` (sin pausar la cría ni bloquear `waiting_evolution`).
3. **Drenaje equitativo por cola más larga (`drainPendingAutoReleaseToHabitats`):** por cada plaza libre en un hábitat (al desbloquearlo, mejorarlo, tras capturas de visitantes en `simulateTick` o al retirar/liberar ocupantes), toma `1` ejemplar (el más caro en `₽`) del grupo compatible con la cola `pendingAutoRelease` más larga, garantizando reparto equitativo (ej. 6 especies × cola 5 → 6 × cola 4 + 1 de cada en el nuevo hábitat).
4. **Reemplazo de reproductor con autosuelta (`replaceBreederInGroup`):** fuerza el envío del reproductor saliente al hábitat/cola mediante `forceDisplaceUids`, protegiendo siempre a **Ditto** (vuelve a PC) y a **Shinies intocables** (`autoReleaseShinies: false`).
5. **UI:** badge `⏳ En espera de hábitat` en `SpeciesDetailSheet.tsx`, contador `⏳ N` en `PcHubView.tsx` y actualización de textos de autosuelta/hábitat destino.

## 3. Validación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 93/93 tests Vitest en verde (14 suites).
* `npm.cmd run build`: `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
