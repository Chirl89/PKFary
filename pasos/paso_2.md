# Paso 2: Motor de Simulación del Safari (`pasos/paso_2.md`)

* **Estado:** Implementado y congelado (`v0.3.0`, integrado en `main` el 2026-12-18)
* **Versión Objetivo:** `v0.2.0` → `v0.3.0` (al cerrar el Paso 2)
* **Rama de Trabajo:** `paso-2` (crear desde `main` al recibir `procede`: `git checkout -b paso-2`)
* **Nivel de Complejidad:** Alta (Lógica algorítmica pura, simulación por delta `dt` offline-friendly, genética 3+3 IVs + mutación, economía y evoluciones ramificadas heredables)
* **Modelo Sugerido para Ejecución:** `Claude Opus 5.5`
* **Justificación de Modelo:** Toda la integridad jugable de PKFary depende de funciones puras, deterministas y sin efectos colaterales en `src/engine/`, cubiertas por una batería sólida de tests unitarios en Vitest antes de construir la UI del PC Hub en el Paso 3.

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 2:** Implementar el **motor de simulación puro y determinista de PKFary** en `src/engine/` (cero dependencias de React o del DOM), apoyado en el catálogo tipado `src/data/species.json` (1.052 especies con IDs numéricos, formas regionales `10000..10026`, evoluciones orgánicas por nivel y ramificadas), los 18 hábitats base en `src/data/habitats.ts` y los tipos en `src/types/index.ts`, junto con tests exhaustivos en **Vitest** (`tests/`).

### 1.1 Estado Actual del Repositorio (`v0.2.0`)
- Ya existen y están verificados:
  - `src/types/index.ts`: `Species`, `PokemonInstance`, `SpeciesBreedingConfig`, `HabitatConfig` (`hm: string | null`, sin bonificaciones pasivas en hábitats base), `HabitatState`, `Egg`, `SaveState`.
  - `src/data/speciesCatalog.ts` + `src/data/species.json`: 1.052 especies reales (sin `#494`/`#495`), 27 formas regionales con ID numérico congelado `10000..10026`, `hasGender: true` 50/50 para todas salvo Ditto (`id === 132`, `hasGender: false`), `bestNatures`, `bestAbilities`, `evolvesTo` con niveles numéricos, `isBranchedEvolution` (incluye pre-evoluciones compartidas con formas regionales como *Pikachu → Raichu / Raichu de Alola*), `baseStageId`, `isFinalStage`, `isLegendary`, `growthTier`.
  - `src/data/habitats.ts`: 18 hábitats (Bicho desbloqueado gratis de inicio, 8 con MOs básicas; las mejoras de área se diseñarán en el Paso 4).
  - `src/persistence/localSaveRepository.ts`: `createInitialSaveState()`, `LocalSaveRepository`.
- **Nota de entorno Windows PowerShell:** Usar `npm.cmd` y `npx.cmd` (`npm.ps1` está bloqueado por `ExecutionPolicy`).

### 1.2 Alcance Técnico Exacto (`src/engine/`)
1. **RNG inyectable y generación de ejemplares (`src/engine/rng.ts`, `src/engine/pokemonFactory.ts`):**
   - Generador pseudoaleatorio inyectable (por defecto `Math.random`, con semilla determinista para tests) para que todas las pruebas sean 100% reproducibles.
   - Creación de `PokemonInstance`: asignación de género 50/50 salvo Ditto (`null`), IVs 0–31, naturaleza, habilidad válida de la especie, probabilidad shiny configurable, ubicación inicial y utilidades de puntuación genética (suma/porcentaje IVs, bonificación por naturaleza ★ y habilidad ★).

2. **Motor de Hábitats y Gestión de Especie (`src/engine/habitatEngine.ts`):**
   - Compra/desbloqueo de hábitats (validando saldo y activando su `hm` en `unlockedHms` si aplica).
   - Asignación de Pokémon a hábitats compatibles con **doble tipo** (un Pokémon Planta/Veneno puede alojarse tanto en `planta` como en `veneno`).
   - Respeto de capacidad del hábitat y regla de **Legendarios solo exhibición** (no capturables por visitantes, generan puntos especiales).
   - **Zona de Cría por especie** (sin reserva protegida en hábitat): hasta **4 reproductores intocables** (`location: 'breeding'`) + ejemplares en `'evaluation'` + envío automático a `targetHabitatId` o **suelta automática** (`autoRelease`) de excedentes no destacados.

3. **Motor de Cría, Genética 3+3 IVs con Mutación y Ditto (`src/engine/breedingEngine.ts`):**
   - Solo crían parejas válidas en Zona de Cría (etapa final o especie sin evolución): pareja `M + F` de la misma línea evolutiva, o **Ditto + cualquier especie (salvo otro Ditto)**.
   - **Herencia genética 3+3 IVs + mutación:** 3 stats heredados del progenitor A, 3 stats heredados del progenitor B, más pequeña probabilidad de mutación positiva/negativa controlada en 1 stat para permitir mejora genética progresiva hacia 31×6.
   - Herencia ponderada de naturaleza/habilidad (con posibilidad de mejorar hacia ★) y probabilidad shiny.
   - El huevo siempre nace de `baseStageId`. Si ambos padres pertenecen a la misma rama de una evolución ramificada (ej. dos *Umbreon* o dos *Raichu de Alola*), el huevo recibe `inheritedBranchId` para heredar esa rama al evolucionar.
   - Ritmo de cría según `growthTier` (`fast`, `normal`, `slow`, `special`, `legendary` extremo).

4. **Motor de Incubadoras y Evoluciones (`src/engine/incubationEngine.ts`, `src/engine/evolutionEngine.ts`):**
   - Progreso de incubación por delta `dt` (offline-friendly con tope seguro de tiempo acumulado).
   - Eclosión de huevos hacia `'evaluation'` (o auto-gestión según `SpeciesBreedingConfig`: enviar a hábitat destino o suelta automática si el ejemplar es inferior a los reproductores y no es shiny/★).
   - Ganancia orgánica de nivel en hábitat/cría y **evolución automática por nivel** en líneas lineales.
   - En especies con `isBranchedEvolution === true`: si tienen `inheritedBranchId` y `autoEvolveBranch` está activo, evolucionan automáticamente a esa rama; si no, marcan `pendingEvolution: true` para selección manual del jugador (`chooseEvolutionBranch()`).

5. **Motor de Economía, Satisfacción y Regalos de Huevos (`src/engine/economyEngine.ts`):**
   - Cálculo de ingresos por tick/delta `dt` basado en: variedad de especies exhibidas en hábitats desbloqueados, calidad genética (IVs + ★ naturaleza/habilidad), shinies y exhibición de Legendarios (ingresos + `specialPoints`).
   - Cálculo de **Satisfacción** (0–100) y probabilidad controlada de **regalos de huevos por visitantes** (`source: 'visitor_gift'`) al mantener satisfacción alta.
   - Función maestra pura `simulateTick(state: SaveState, dtSeconds: number, rng?: Rng): TickResult` que orquesta hábitats, economía, cría, incubadoras, subida de nivel y evoluciones de forma inmutable y determinista.

6. **Suite de Tests Unitarios (`tests/engine/*.test.ts`):**
   - Cobertura completa con Vitest (semilla determinista) de: genética 3+3 + mutación, Ditto (sí cría con otras especies, nunca Ditto+Ditto), evolución lineal y ramificada con/sin `inheritedBranchId` (incluyendo *Eevee* y *Pikachu → Raichu de Alola*), doble tipo en hábitats, economía + satisfacción + regalos de huevos, y simulación offline por `dt` largo.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** construir todavía las vistas definitivas del PC Hub ni animaciones de hábitats (corresponde al Paso 3).
* **NO** introducir dependencias de React, `window` ni `localStorage` dentro de `src/engine/`.
* **NO** inventar bonificaciones pasivas en hábitats base (las mejoras de área se diseñarán en el Paso 4 tras calibrar la economía aquí).
* **NO** omitir `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run test` ni `npm.cmd run build` antes de entregar.

---

## 3. Criterios de Aceptación y Sanity Check
- [x] Rama `paso-2` creada desde `main` (e integrada/eliminada al cierre).
- [x] `src/engine/` 100% puro (sin imports de React/DOM) y tipado estricto.
- [x] `npx.cmd tsc --noEmit` y `npm.cmd run lint` pasan con 0 errores.
- [x] `npm.cmd run test` (Vitest) pasa en verde cubriendo todos los módulos del motor (26/26 tests).
- [x] `npm.cmd run build` genera el bundle + PWA sin errores.
