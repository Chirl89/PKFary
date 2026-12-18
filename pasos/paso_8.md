# Paso 8.0 — Economía Hardcore 100 % por Capturas y Pases de Expedición (CONGELADO)

* **Estado:** Implementado y fusionado en `main` (`v0.9.0`)
* **Fecha:** 2026-12-18
* **Complejidad:** Media
* **Modelo sugerido / ejecutor:** Gemini 4 Neon / Claude Sonnet 5.5

## Decisiones Técnicas Cerradas
1. **Eliminación total de costes pasivos e ingresos pasivos en ₽:** El saldo jamás decrece al dejar el juego inactivo. Las mejoras de hábitat y comida del huerto (*Pokécubo* / *Festín*) aumentan la **velocidad de afluencia de visitantes** sin alterar el pago fijo por especie.
2. **Ratio fijo por captura (`calculateVisitorCaptureReward`):** Determinado por rareza de aparición (evaluada sobre `baseStageId`), tiempo de cría (`BREEDING_CYCLE_SECONDS`), nivel (`1..100`), IVs (`0..186`), Naturaleza ★ (`×1.15`), Habilidad ★ (`×1.15`) y Shiny (`×2.0` + `5 PE`). Techo estricto: un Butterfree perfecto Shiny nunca supera `10 ₽`.
3. **Curva *hardcore*:** Se mantienen los precios de hábitats (`600 → 90.000 ₽`), expediciones y Tienda de Huevos, con saldo inicial `150 ₽`.
4. **Expedición inicial con coste y pases por tiempo:** *Sendero del Claro* cuesta `80 ₽`, con **1 pase gratuito cada 4 horas (`14.400 s`), acumulable hasta 6 pases máx.** (inicio con `2/6`), evitando tanto el farmeo infinito gratis como los *soft-locks*.

## Verificación
* `npm.cmd run lint`: 0 errores, 0 warnings.
* `npm.cmd run test`: 49/49 Vitest en verde.
* `npm.cmd run build`: `tsc -b && vite build` PWA en verde.
* `npm.cmd run test:e2e`: 1/1 Playwright E2E en verde.
