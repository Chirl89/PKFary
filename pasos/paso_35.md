# Paso 35.0 — Paridad Económica `×1` en Formas Regionales

* **Estado:** Implementado y fusionado en `main` (`v0.36.0`)
* **Rama:** `paso-35` (fusionada y eliminada)
* **Complejidad:** Baja
* **Modelo sugerido:** Gemini 4 Carbon / Hydrogen

---

## 1. Objetivo
Eliminar el arbitraje económico `×6` que hacía que formas regionales nacidas de la misma etapa base y mismo coste de cría/evolución (como *Raichu de Alola* frente a *Raichu*) valieran seis veces más en capturas de visitantes, conservando intactos el identificador `species.isRegionalForm`, los filtros/badges de UI y las tasas de captura y huida.

## 2. Decisiones Técnicas
* **Desacoplo de rareza económica vs. rareza de aparición/huida (`src/engine/economyEngine.ts`):**
  - Añadida `REGIONAL_FORM_VALUE_MULTIPLIER = 1.0` como multiplicador económico explícito para formas regionales.
  - Introducida `getSpeciesEconomicRarity(species)` usada por `getSpeciesBaseCaptureValue(species)` para evaluar las formas regionales según su `growthTier` y el BST de su etapa base (evitando penalizar a formas regionales `slow`/`rare` como *Goodra de Hisui* o *Qwilfish de Hisui* por debajo de sus versiones normales).
  - Mantenida sin cambios `getSpeciesAppearanceRarity(species)` (sigue devolviendo `'special'` para formas regionales), preservando al 100 % las tasas de captura y huida en hábitats y expediciones, así como los multiplicadores de `Ditto` (`×6.0`) y Legendarios (`×11.0`).
* **Tests (`tests/engine/economyAndSimulation.test.ts`):**
  - Añadida prueba de paridad exacta entre *Raichu* (`#26`) y *Raichu de Alola* (`#10000`), y entre *Goodra* (`#756`) y *Goodra de Hisui* (`#10025`), verificando además la preservación de `isRegionalForm`, `getSpeciesAppearanceRarity() === 'special'`, `Ditto` y Legendarios.

## 3. Verificación
* `npx.cmd tsc --noEmit`: 0 errores.
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npx.cmd vitest run`: 14/14 suites, 90/90 tests en verde.
* `npm.cmd run build`: `tsc -b && vite build` sin avisos, PWA precache con 53 entradas.
