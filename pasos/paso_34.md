# Paso 34.0 — Reescalado Económico Global `×10` y Migración Idempotente

* **Estado:** Implementado y fusionado en `main` (`v0.35.0`)
* **Rama:** `paso-34` (fusionada y eliminada)
* **Complejidad:** Media
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo
Resolver el colapso de redondeo entero en especies comunes (donde un *Butterfree* Nv. 17 y uno Nv. 58 empataban en `5 ₽` por tener base `1.65 ₽`) mediante un reescalado económico global `×10` que preserva intactas el 100 % de las proporciones entre rarezas, niveles, IVs, ★ y costes, acompañado de migración automática e idempotente para partidas existentes (local, JSON y Firebase).

## 2. Decisiones Técnicas
* **Reescalado `×10` completo (`src/engine/constants.ts`, `src/engine/economyEngine.ts`, `src/data/regions.ts`, `src/data/expeditions.ts`, `src/data/habitats.ts`, `src/engine/eggShopEngine.ts`, `src/data/recipes.ts`, `src/engine/gardenEngine.ts`):**
  - Añadidos `ECONOMY_SCALE = 10` e `INITIAL_MONEY = 1500`.
  - `BASE_COMMON_FAST_CAPTURE_VALUE = 16.5` y `evolutionBonus = getEvolutionStageIndex(species.id) * ECONOMY_SCALE` (`+0/+10/+20 ₽`).
  - Reescalados `VISITOR_ENTRY_FEE_MIN/MAX` (`10–200 ₽`), `HABITAT_UNLOCK_COSTS` (`2.000–120.000 ₽`), `HABITAT_UPGRADE_COSTS` (`2.500–80.000 ₽`), `baseCost` de las 9 regiones (`800–12.000 ₽`) con redondeo a múltiplos de `100 ₽` en las 72 zonas, y precios legacy de tienda/huerto.
* **Migración idempotente (`src/types/index.ts`, `src/engine/economyEngine.ts`, `src/persistence/localSaveRepository.ts`, `src/store/gameStore.ts`):**
  - Añadido campo opcional `economyScale?: number` en `SaveState` manteniendo `saveVersion: 1`.
  - `migrateEconomyScaleToCurrent()` escala `money`, `recentVisitorCaptures[].moneyEarned`, `topVisitorCaptures[].moneyEarned` y `eggShop.offers[].priceMoney` una sola vez al cargar desde `localStorage`, importar JSON o descargar desde Firebase.

## 3. Verificación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 14/14 suites, 89/89 tests en verde (incluyendo progresión visible por nivel en *Butterfree* y test de idempotencia de migración).
* `npm.cmd run build`: `tsc -b && vite build` sin avisos, PWA precache con 53 entradas.
