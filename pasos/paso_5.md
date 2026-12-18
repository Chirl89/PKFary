# Paso 5: Huerto y Crafteo (`pasos/paso_5.md`)

* **Estado:** Implementado y congelado (`v0.6.0`, fusionado en `main`)
* **Versión Objetivo:** `v0.5.0` → `v0.6.0` (al cerrar el Paso 5)
* **Rama de Trabajo:** `paso-5` (crear desde `main` al recibir `procede`: `git checkout -b paso-5`)
* **Nivel de Complejidad:** Media-Alta (motor puro de cultivo offline por delta `dt`, inventario de bonguris/bayas/consumibles, taller de crafteo y conexión con `CaptureScene` y `HabitatsView`)
* **Modelo Sugerido para Ejecución:** `Claude Sonnet 5.5`
* **Justificación de Modelo:** Combina un motor determinista acotado (`src/engine/gardenEngine.ts` + `src/data/recipes.ts` con tests Vitest) con una vista interactiva responsive (`src/views/GardenView.tsx`) e integración transversal en `CaptureScene` (Pokéballs especiales) y `HabitatsView` (comida/buffs temporales).

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 5:** Implementar el sistema completo de **Huerto de materiales/bonguris y Taller de Crafteo**, permitiendo cultivar ingredientes en tiempo real y offline (`dt`), fabricar **Pokéballs especiales** (ya preparadas en `POKEBALL_SPECS` de `expeditionEngine.ts`), **comida Pokémon** (buff temporal de ingresos/satisfacción en hábitats) y **pociones/aceleradores** (ej. acelerador de incubación o XP), e integrarlos en las vistas existentes.

### 1.1 Estado Actual del Repositorio (`v0.5.0`)
- Ya existen y están verificados (34/34 tests Vitest en verde, `eslint` y `tsc -b && vite build` PWA sin errores):
  - `src/types/index.ts`: tipos del dominio y `SaveState` (`saveVersion: 1`, campos opcionales con fallback por defecto para preservar compatibilidad).
  - `src/engine/rng.ts`: `Rng` con helpers puros `randomInt`, `pickRandom`, `shuffle`, `generateUid`.
  - `src/engine/simulationEngine.ts`: orquestador `simulateTick(state, dtSeconds, rng)` con sub-pasos de 60 s y tope offline de 8 h (`MAX_OFFLINE_DT_SECONDS`).
  - `src/engine/expeditionEngine.ts`: `POKEBALL_SPECS` ya define `'safari_ball' | 'ultra_safari_ball' | 'calm_ball' | 'heavy_ball'` y `performSafariAction()` ya acepta `{ ballId?: PokeballId }`.
  - `src/views/`: `HabitatsView`, `ExpeditionView` (`CaptureScene`), `PcHubView`, `IncubatorView`, `SafariDexView` + `NavBar` (con placeholder `🌱 Huerto (Paso 5)` en escritorio y 5 pestañas en móvil).
- **Nota de entorno Windows PowerShell:** Usar siempre `npm.cmd` y `npx.cmd`. Ejecutar siempre `npm.cmd run build` (`tsc -b && vite build`) además de `npm.cmd run lint` y `npm.cmd run test`.

### 1.2 Alcance Técnico Exacto
1. **Catálogo de Cultivos y Recetas (`src/data/recipes.ts`):**
   - Definir semillas/cultivos de Huerto (bonguris de colores y bayas/hierbas) con tiempo de crecimiento, coste de plantación y rendimiento de cosecha.
   - Definir recetas de Crafteo en 3 categorías claras:
     - **Pokéballs especiales** (`ultra_safari_ball`, `calm_ball`, `heavy_ball`) consumibles en `CaptureScene`.
     - **Comida Pokémon** (buff temporal por hábitat o global de ingresos/satisfacción).
     - **Pociones / Tónicos** (ej. *Tónico Incubador* que reduce tiempo restante de huevos activos o *Caramelo Safari* que otorga XP a un Pokémon/hábitat).
2. **Estado Compatible con `saveVersion: 1` (`src/types/index.ts`):**
   - Añadir campos opcionales en `SaveState` (`gardenPlots?`, `inventory?`, `activeBuffs?`) con inicialización lazy/fallback en el motor para no romper partidas guardadas de `v0.4.0`/`v0.5.0`.
3. **Motor Puro de Huerto y Crafteo (`src/engine/gardenEngine.ts` + integración en `simulationEngine.ts` + tests Vitest):**
   - Plantar, hacer crecer parcelas por delta `dt` (integrado en `simulateTick` con soporte offline), cosechar y desbloquear parcelas extra del huerto.
   - Craftear recetas validando inventario, y usar consumibles (aplicar buffs temporales en `economyEngine.ts` / acelerar incubadoras / usar Pokéballs especiales en `CaptureScene` descontando stock del inventario).
4. **Vista de Huerto y Crafteo (`src/views/GardenView.tsx`) e Integración UI:**
   - Activar la pestaña **Huerto** en `NavBar.tsx` y `App.tsx` (cuidando ergonomía móvil para 6 pestañas en `375px`, manteniendo áreas táctiles `≥ 44×44px`).
   - Pantalla dividida en **Parcelas del Huerto** (plantar / barra de progreso / cosechar todo) y **Taller de Crafteo + Inventario**.
   - Selector de Pokéball en `CaptureScene.tsx` (Safari Ball base + bolas especiales crafteadas en stock) y botón de uso de comida/tónicos en `HabitatsView.tsx` / `IncubatorView.tsx`.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** implementar todavía el mapeo completo de `Gamepad API` para ROG Ally X, pruebas E2E Playwright ni sincronización en nube (corresponde al Paso 6).
* **NO** romper `saveVersion: 1` ni omitir `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

---

## 3. Criterios de Aceptación y Sanity Check
- [x] Rama `paso-5` creada desde `main` y fusionada tras validación.
- [x] `src/engine/gardenEngine.ts` (crecimiento offline `dt`, cosecha, crafteo, consumo de bolas especiales y buffs) cubierto por tests deterministas en Vitest (39/39 en verde).
- [x] Pestaña **Huerto** operativa en móvil y escritorio: plantar, cosechar, craftear Pokéballs especiales / comida / tónicos y usarlos en Captura, Hábitats o Incubadoras.
- [x] `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`) pasan con 0 errores.
