# Paso 39.0 — Paridad `10` Safari Balls y `6` Encuentros en Visitantes y Expediciones

* **Estado:** Implementado y congelado (`v0.40.0`)
* **Complejidad:** Baja
* **Modelo sugerido:** Gemini 4 Carbon / Hydrogen
* **Rama:** `paso-39` (fusionada en `main` y eliminada)

---

## 1. Objetivo
Unificar las reglas de captura en **10 Safari Balls y hasta 6 encuentros** tanto para cada visitante del Safari como para las 72 expediciones de las 9 regiones, eliminando asimetrías y valores literales dispersos en el catálogo y la UI.

## 2. Decisiones Técnicas Consolidadas
1. **Constantes centralizadas (`src/engine/constants.ts`):**
   * `VISITOR_SAFARI_BALLS = 10` y `VISITOR_MAX_ENCOUNTERS = 6`.
   * `EXPEDITION_SAFARI_BALLS = 10` y `EXPEDITION_ENCOUNTERS_PER_RUN = 6`.
2. **Tope de encuentros en visitantes (`src/engine/economyEngine.ts`):**
   * En `processEconomyTick()`, al iniciar un nuevo encuentro (`!activeEncounter`), el visitante concluye su visita si `visitEncounters.length >= VISITOR_MAX_ENCOUNTERS` (`6`), incluso si aún le sobran Safari Balls; mientras permanezca en un encuentro activo puede lanzar hasta agotar las `10` balls.
3. **Catálogo de expediciones uniforme (`src/data/expeditions.ts`):**
   * Eliminados los overrides de `kanto-bosque-verde` (`8/5`) y de las 12 zonas finales (`12/6`), delegando las `72/72` zonas en `EXPEDITION_SAFARI_BALLS` y `EXPEDITION_ENCOUNTERS_PER_RUN`.
4. **UI y Tests (`src/views/HabitatsView.tsx`, `src/components/SafariHeader.tsx`, `tests/engine/`):**
   * Sustituido el literal `"5 Balls"` en `HabitatsView` y actualizado el modal de felicidad en `SafariHeader` consumiendo directamente las constantes del motor.
   * Validados ambos topes de visitantes (`6` encuentros con sobrante de balls y `10` balls en 1 encuentro rebelde) en `rebalanceAndEggShop.test.ts` y la uniformidad `10/6` en las `72/72` zonas en `expeditionEngine.test.ts`.

## 3. Validación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 94/94 tests Vitest en verde (14 suites).
* `npm.cmd run build`: `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
