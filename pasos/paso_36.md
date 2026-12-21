# Paso 36.0 — Visitantes por Hábitat Más Lleno y Reporte Detallado por Visitante

* **Estado:** Implementado y congelado (`v0.37.0`)
* **Rama:** `paso-36` (fusionada en `main` y eliminada)
* **Complejidad:** Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon

---

## Objetivo
1. Hacer que la velocidad de llegada de visitantes venga dada al 100 % por la ocupación del **hábitat más lleno** (`maxFillRatio`), evitando que hábitats poco poblados (`1/6`) frenen el drenaje de hábitats saturados (`6/6`) y eliminando la rotación forzada (`withoutLast`) que vaciaba hábitats con un solo Pokémon.
2. Sustituir el antiguo Registro de Actividad (`ActivityLogModal.tsx` / `activityLog`) por un **Reporte de Visitantes (`VisitorReportModal.tsx`)** que muestre por cada visitante cuánto paga (entrada + capturas + PE), cuántas Safari Balls usa y cada encuentro (capturado, huyó o sin balls).

---

## Decisiones Técnicas Clave
- `calculateHabitatOccupancyPressure()` en `src/engine/economyEngine.ts` devuelve directamente `maxFillRatio`.
- `processEconomyTick()` selecciona siempre `populated[0]` tras cada captura o huida y genera un `VisitorVisitReport` con encuentros agrupados por Pokémon (`caught | fled | out_of_balls`).
- Persistencia local en `localStorage` (`pkfary_visitor_reports_v1`, tope `100` visitas) sin alterar `saveVersion: 1` ni el tamaño del documento en Firestore.
- Reemplazo limpio sin código muerto: eliminado `ActivityLogModal.tsx` y actualizado el botón del HUD a `🎫` en `SafariHeader.tsx`.

---

## Verificación
- `npm.cmd run lint` → 0 errores, 0 warnings.
- `npm.cmd run test` → 14/14 suites, 90/90 tests en verde.
- `npm.cmd run build` → `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
