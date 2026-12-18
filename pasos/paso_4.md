# Paso 4: Expediciones, Captura y MOs (`pasos/paso_4.md`)

* **Estado:** Implementado — Cerrado en `v0.5.0` (Fusionado en `main`, rama `paso-4` eliminada)
* **Versión Objetivo:** `v0.4.0` → `v0.5.0` (al cerrar el Paso 4)
* **Rama de Trabajo:** `paso-4` (crear desde `main` al recibir `procede`: `git checkout -b paso-4`)
* **Nivel de Complejidad:** Media-Alta (motor puro de expediciones y captura clásica por bioma + desbloqueo por MOs + calibración y compra de mejoras de área por hábitat + UI interactiva de mapa y captura)
* **Modelo Sugerido para Ejecución:** `Claude Sonnet 5.5`
* **Justificación de Modelo:** Combina un motor determinista acotado (`src/engine/expeditionEngine.ts` + catálogo de rutas en `src/data/expeditions.ts`) con una vista interactiva clave del bucle de juego (Mapa de Expediciones por bioma y Escena Clásica de Captura táctil/responsive para iOS Safari, ROG Ally X y PC).

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 4:** Implementar el sistema completo de **Expediciones por bioma y Escena Clásica de Captura** (conectado a las 8 MOs desbloqueadas por hábitats), junto con el diseño y compra de **mejoras de área por hábitat** (capacidad/calidad/ingresos calibrados sobre la economía real) y su integración en el store y la navegación principal.

### 1.1 Estado Actual del Repositorio (`v0.4.0`)
- Ya existen y están verificados (29/29 tests Vitest en verde, `tsc`, `eslint` y `vite build` PWA sin errores):
  - `src/types/index.ts`: tipos completos (`Species`, `PokemonInstance`, `HabitatConfig`, `HabitatState`, `Egg`, `SaveState` con `unlockedHms`, `discoveredSpeciesIds`, `money`, `specialPoints`).
  - `src/data/speciesCatalog.ts` + `src/data/species.json`: 1.052 especies ChirlGold (formas regionales `10000..10026`, Legendarios, Ditto `#132`, evoluciones lineales y ramificadas, `bestNatures`, `bestAbilities`).
  - `src/data/habitats.ts`: 18 hábitats con costes y las 8 MOs (`MO01 Corte`, `MO02 Vuelo`, `MO03 Surf`, `MO04 Fuerza`, `MO05 Destello`, `MO06 Golpe Roca`, `MO07 Cascada`, `MO08 Treparrocas`).
  - `src/engine/`: motor puro determinista (`habitatEngine`, `breedingEngine`, `incubationEngine`, `evolutionEngine`, `economyEngine`, `simulationEngine`, `pokemonFactory`, `rng`).
  - `src/store/gameStore.ts` + `src/hooks/useGameLoop.ts`: store reactivo con `useSyncExternalStore`, persistencia `LocalSaveRepository` y soporte offline iOS PWA.
  - `src/views/`: `HabitatsView`, `PcHubView`, `IncubatorView`, `SafariDexView` + `NavBar` (con placeholder actual de Expediciones).
- **Nota de entorno Windows PowerShell:** Usar siempre `npm.cmd` y `npx.cmd`.

### 1.2 Alcance Técnico Exacto
1. **Catálogo de Expediciones por Bioma (`src/data/expeditions.ts`):**
   - Definir rutas/zonas de expedición asociadas a los biomas del Safari, indicando hábitat o **MO requerida** (`requiredHm`), coste de entrada (`entryCost`), tabla de rareza (común, poco común, raro, regional/Ditto, Legendario de encuentro especial) y filtros automáticos sobre `SPECIES_LIST` para no hardcodear 1.052 IDs manualmente.
2. **Motor Puro de Expediciones y Captura (`src/engine/expeditionEngine.ts` + tests Vitest):**
   - Generación determinista (con `Rng` inyectable) de encuentros salvajes compatibles con el bioma/MO (incluyendo formas regionales, Ditto y encuentros raros/Legendarios).
   - Mecánica de **Escena Clásica de Captura Safari**: acciones táctiles claras (*Lanzar Pokéball*, *Lanzar Cebo* → reduce huida / baja ratio, *Lanzar Lodo/Roca* → sube ratio / aumenta riesgo de huida, *Huir*), cálculo transparente de probabilidad de captura y huida, y enrutamiento automático al capturar mediante `addPokemonAndRoute()` (respetando `targetHabitatId`, `autoRelease` protegido y `discoveredSpeciesIds`).
   - Gestión de stock básico de Safari Balls por expedición (sin duplicar aún las Pokéballs especiales crafteables del Paso 5, pero dejando el contrato extensible para ellas).
3. **Mejoras de Área por Hábitat (`src/engine/habitatEngine.ts` + `src/engine/economyEngine.ts`):**
   - Diseño equilibrado y compra de niveles/mejoras de área por hábitat (`HabitatState.level`, ej. ampliación de capacidad y/o bonificador moderado de ingresos/atractivo), manteniendo compatibilidad 100 % con `saveVersion: 1`.
   - Integración del botón de mejora en `HabitatsView.tsx` mostrando coste y beneficio exacto antes de comprar.
4. **Vista de Expediciones y Captura (`src/views/ExpeditionView.tsx`, `src/components/CaptureScene.tsx`):**
   - Activar la pestaña **Expediciones** en `NavBar.tsx` y `App.tsx`.
   - Selector de rutas mostrando bioma, MOs requeridas (bloqueadas/desbloqueadas), coste y vista previa de especies encontrables.
   - Escena clásica de captura con sprite Gen 5 animado (`image-rendering: pixelated`), indicador de shiny/Legendario/ya descubierto, contador de Safari Balls, barras/indicadores de estado del encuentro (calma/alerta) y botones táctiles `≥ 44×44px`.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** implementar todavía el Huerto de materiales/bonguris ni el sistema de crafteo (corresponde al Paso 5), aunque el tipo de Pokéball en captura debe quedar listo para recibir bolas crafteadas en el Paso 5.
* **NO** implementar todavía el mapeo completo de `Gamepad API` para ROG Ally X ni sincronización en nube (corresponde al Paso 6).
* **NO** romper `saveVersion: 1` ni omitir `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build`.

---

## 3. Criterios de Aceptación y Sanity Check
- [x] Rama `paso-4` creada desde `main`.
- [x] `src/engine/expeditionEngine.ts` y mejoras de hábitat cubiertos por tests deterministas en Vitest.
- [x] Pestaña **Expediciones** operativa: elegir bioma (validando MOs), iniciar expedición, interactuar en la escena clásica de captura (Pokéball / Cebo / Lodo / Huir) y recibir capturas en Hábitat/Evaluación/SafariDex.
- [x] Mejoras de área comprables desde `HabitatsView` reflejadas en capacidad/ingresos.
- [x] `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` pasan con 0 errores.
