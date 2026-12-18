# Paso 3: PC Hub por Especie y Vista de Hábitats (`pasos/paso_3.md`)

* **Estado:** Implementado (Congelado en `v0.4.0` tras merge de `paso-3` en `main`)
* **Versión Objetivo:** `v0.3.0` → `v0.4.0` (al cerrar el Paso 3)
* **Rama de Trabajo:** `paso-3` (crear desde `main` al recibir `procede`: `git checkout -b paso-3`)
* **Nivel de Complejidad:** Media-Alta (Store reactivo puente con `src/engine/`, game loop con cálculo offline por delta `dt`, UI responsive iOS Safari / ROG Xbox Ally X / PC con sprites Gen 5 animados)
* **Modelo Sugerido para Ejecución:** `Claude Sonnet 5.5`
* **Justificación de Modelo:** Con el motor determinista ya cerrado y cubierto en Vitest (`src/engine/`), el foco de este paso es la experiencia interactiva principal en React 19 + Tailwind CSS v4: PC Hub agrupado por familia/especie, vista animada de los 18 hábitats y Zona de Incubadoras con ergonomía táctil (`≥ 44px`, `100dvh`, safe areas iOS).

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 3:** Conectar el motor puro `src/engine/` con un store reactivo + persistencia automática (`LocalSaveRepository`) y construir la **interfaz principal jugable de PKFary** responsive (iOS Safari PWA, ROG Ally X y PC): barra superior de estado del Safari, navegación inferior/lateral multiplataforma, **PC Hub agrupado por familia (`baseStageId`)**, **Vista Visual Animada de Hábitats** y **Zona de Incubadoras**.

### 1.1 Estado Actual del Repositorio (`v0.3.0`)
- Ya existen y están verificados (26/26 tests en verde):
  - `src/types/index.ts`: `Species`, `PokemonInstance` (con `xpProgress?`), `SpeciesBreedingConfig` (con `breedingProgress?`), `HabitatConfig`, `HabitatState`, `Egg`, `SaveState` (con `maxIncubators?`, `visitorGiftProgress?`).
  - `src/data/speciesCatalog.ts` + `src/data/species.json`: 1.052 especies (formas regionales `10000..10026`, `bestNatures`, `bestAbilities`, `evolvesTo`, `isBranchedEvolution`, `baseStageId`).
  - `src/data/habitats.ts`: 18 hábitats (Bicho inicial gratuito, 8 MOs básicas).
  - `src/persistence/localSaveRepository.ts`: `createInitialSaveState()`, `LocalSaveRepository`, exportar/importar JSON.
  - `src/engine/`: `simulateTick()`, `unlockHabitat()`, `assignPokemonToHabitat()`, `assignPokemonToBreeding()`, `movePokemonToEvaluation()`, `movePokemonToPc()`, `releasePokemon()`, `updateSpeciesBreedingConfig()`, `chooseEvolutionBranch()`, `calculateSafariEconomySnapshot()`, `calculateGeneticScore()`, `calculateIvPercent()`, `isBestNature()`, `isBestAbility()`, `createPokemonInstance()`, `getCompatibleHabitatIds()`.
  - `src/components/PokemonSprite.tsx` y `src/components/TypeBadge.tsx`.
- **Nota de entorno Windows PowerShell:** Usar siempre `npm.cmd` y `npx.cmd` (`npm.ps1` está bloqueado por `ExecutionPolicy`).

### 1.2 Alcance Técnico Exacto
1. **Store reactivo y bucle de juego (`src/store/gameStore.ts`, `src/hooks/useGameLoop.ts`):**
   - Store ligero en TypeScript (React Context o `useSyncExternalStore`) conectado a `LocalSaveRepository` (carga inicial + cálculo de progreso offline mediante `updatedAt` con tope `MAX_OFFLINE_DT_SECONDS` + autoguardado periódico y al salir).
   - Seed inicial jugable si la partida nueva está vacía (p. ej. 2–3 especies iniciales de tipo Bicho en el Claro de los Insectos o pareja inicial para que el Safari cobre vida desde el primer segundo, sin regalar recursos desbalanceados).
   - Acciones expuestas del store delegando siempre en `src/engine/` (cero lógica de negocio duplicada en componentes).

2. **Shell Multiplataforma y HUD (`src/App.tsx`, `src/components/SafariHeader.tsx`, `src/components/NavBar.tsx`):**
   - Layout `100dvh` con `env(safe-area-inset-*)`, áreas táctiles `≥ 44x44px`.
   - HUD superior compacto: saldo (`₽`), `specialPoints`, indicador de **Satisfacción** (0–100) e ingresos/s (`₽/s`), más acceso rápido a Ajustes / Exportar-Importar guardado.
   - Navegación principal entre vistas: **Hábitats**, **PC Hub**, **Incubadoras** (y pestañas placeholder limpias para Expediciones/Huerto o acceso al Catálogo).

3. **Vista Visual Animada de Hábitats (`src/views/HabitatsView.tsx`, `src/components/HabitatScene.tsx`):**
   - Selector de los 18 hábitats mostrando estado (desbloqueado / bloqueado con coste y MO asociada, botón de compra si hay saldo suficiente).
   - Escena viva del hábitat seleccionado: Pokémon alojados paseando suavemente con sprites Gen 5 (`image-rendering: pixelated`), indicador de shiny/Legendario, ocupación (`X/12`), variedad de especies e ingresos del hábitat.
   - Acceso rápido para añadir/retirar Pokémon compatibles (soportando doble tipo).

4. **PC Hub Agrupado por Especie/Familia estilo Pokémon HOME (`src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
   - Listado/cuadrícula de familias (`baseStageId`) que posee el jugador, con búsqueda/filtro por tipo y contador de ejemplares (Reproductores / Evaluación / Hábitat / PC).
   - Ficha detallada de familia:
     - **Zona de Cría (hasta 4 slots intocables):** asignar/retirar reproductores (incluyendo soporte para asignar un Ditto disponible), indicador de parejas válidas activas.
     - **Sección de Evaluación y PC:** tarjetas de ejemplares mostrando IVs (`%` y desglose), género `♂/♀`, indicadores **★** en naturaleza y habilidad, shiny, y acciones rápidas (Enviar a Cría, Enviar a Hábitat compatible, Soltar).
     - **Configuración de automatización por familia:** toggle `autoRelease`, selector `targetHabitatId` y toggle `autoEvolveBranch`.
     - **Selector manual de evolución ramificada:** cuando un ejemplar tiene `pendingEvolution === true`, mostrar modal/banner para elegir la rama (`chooseEvolutionBranch()`).

5. **Zona de Incubadoras (`src/views/IncubatorView.tsx`):**
   - Grid de slots activos (`maxIncubators`), mostrando huevos en incubación, origen (`breeding` / `visitor_gift`), barra de progreso y tiempo restante, badge Legendario/rama heredada, y resumen de eclosiones recientes.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** implementar todavía el Mapa de Expediciones ni la escena de captura clásica (corresponde al Paso 4).
* **NO** implementar el Huerto ni recetas de crafteo (corresponde al Paso 5).
* **NO** duplicar fórmulas de `src/engine/` dentro de componentes React.
* **NO** romper la compatibilidad con `saveVersion: 1` ni omitir `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build`.

---

## 3. Criterios de Aceptación y Sanity Check
- [x] Rama `paso-3` creada desde `main` (fusionada y eliminada en `v0.4.0`).
- [x] Store reactivo + bucle de juego + persistencia automática con soporte offline funcionando.
- [x] Vistas de Hábitats animados, PC Hub por especie y Zona de Incubadoras operables en móvil (390×844) y escritorio.
- [x] `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` pasan con 0 errores (29/29 tests en verde).
