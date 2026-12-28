# Paso 63.0 — Rebalanceo de Tiempos Huevo-Cría y Precios de Pokémon (`₽`) (+ micro-lote arte)

* **Estado:** Implementado y congelado (`v0.64.0`, fusionado en `main` el `2026-12-28`, `eslint` 0/0, `vitest` 142/142, `tsc -b && vite build` PWA 77 entradas; micro-lote `planta.webp` y `agua.webp` completado `2/2`)
* **Rama prevista:** `paso-63` (desde `main` `v0.63.0`)
* **Nivel de Complejidad:** Alta (análisis matemático de la economía completa producción ↔ consumo, calibración de `BREEDING_CYCLE_SECONDS`, `INCUBATION_SECONDS`, `calculateVisitorCaptureReward()`, tasas de entrada y costes de progresión sin romper `saveVersion: 2`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5 / Gemini 4 Neon** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.63.0` (`main`, `eslint` 0/0, `vitest` 141/141, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En los dos últimos pasos se estabilizaron dos pilares clave de la economía:
- **Paso 61.0:** Herencia Gen 9 (`3/5` IVs, Nat `20/20/60`, Hab `40/40/20` y `40/60` Ditto), `0` PE pasivos y PE exclusivos por capturas (`+1` Perfecto, `+10` Shiny, `+10` Legendario), y huevos huérfanos al hábitat compatible.
- **Paso 62.0:** Visitantes con 12 arquetipos clásicos HGSS (`10` especialistas estrictos sin bonos económicos que se marchan si se vacían sus hábitats afines + `2` generalistas con peso `1`, ponderados por atractivo `5 × (0.7 + sqrt(appeal) × 0.3)`), ocupación global suave (`0.65× → 1.75×`) y cadencia pausada (`30 min` base, `0.95 + sqrt(pop) × 0.04`, suelo `3 min` → ~2/h inicio, ~3/h mid, ~15/h endgame).

El **Paso 63.0** está dedicado 100 % a **analizar y recalibrar los tiempos de afinidad/cría/incubación junto con la curva de precios de Pokémon (`₽`)** para frenar la inflación de dinero y ejemplares, logrando una progresión equilibrada desde *early game* hasta *endgame* (respetando `saveVersion: 2`).

### Objetivos de Análisis y Diseño a Debatir con Carlos antes del `"procede"`
1. **Auditoría cuantitativa actual (antes de proponer números):**
   - Leer `src/engine/constants.ts`, `src/engine/economyEngine.ts`, `src/engine/breedingEngine.ts`, `src/data/items.ts` y `src/data/expeditions.ts`.
   - Presentar a Carlos una tabla real de **producción por pareja/hora** (`BREEDING_CYCLE_SECONDS` + `INCUBATION_SECONDS` por `growthTier`: `fast`, `normal`, `slow`, `special`, `legendary`, con y sin `Campana Alivio` / `Amuleto Oval`) frente a la **demanda de visitantes/hora** recién calibrada en Paso 62.
   - Presentar una tabla real de **precios `₽` por captura** (`calculateVisitorCaptureReward`: `BASE_COMMON_FAST_CAPTURE_VALUE`, `APPEARANCE_RARITY_MULTIPLIER`, `breedingTimeFactor`, multiplicadores de nivel/IVs/★/Shiny y bono por etapa evolutiva `+0/+10/+20 ₽`) comparada con los **sumideros de dinero** (`HABITAT_UNLOCK_COSTS`, `HABITAT_UPGRADE_COSTS`, `BREEDING_ZONE_UNLOCK_COSTS`, `INCUBATOR_UNLOCK_COSTS`, expediciones y tienda evolutiva/especial).
2. **Recalibrado de Tiempos de Afinidad, Cría e Incubación:**
   - Evaluar si los tiempos actuales (`5/10/20/30/180 min` de incubación y `6m15s/12m30s/25m/37m30s/225m` de ciclo completo) siguen produciendo demasiados ejemplares respecto a la nueva cadencia pausada de visitantes del Paso 62, preservando la regla `40 % cría = 0,5 × incubación` (aprovechamiento 100 % de 2 incubadoras por pareja con afinidad).
3. **Recalibrado de Precios de Pokémon (`₽`) y Curva Económica:**
   - Detectar qué especies/tiers están generando inflación desproporcionada (ej. multiplicador combinado `rarityFactor × breedingTimeFactor` en `slow`/`special`/`legendary` o brechas excesivas entre `common` y `rare`) y proponer una curva limpia y coherente con los costes de hábitats, zonas de cría, expediciones y objetos.
   - Evaluar si conviene mantener `economyScale: 10` sin migración destructiva (no tocar el saldo existente de partidas salvo que Carlos lo pida explícitamente).

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
1. **`public/breeding/planta.webp`** (Zona de Cría dedicada Planta, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
2. Si responde bien y hay capacidad, **`public/breeding/agua.webp`** (Zona de Cría dedicada Agua, `480×160` WebP).
   *(Registrar los límites exactos de `breederBounds` y `queueBounds` en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

---

### Reglas y Validación
- No cambiar `saveVersion: 2`.
- No escribir ni modificar código antes de presentar el análisis cuantitativo a Carlos, consensuar la nueva tabla de tiempos/precios y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
