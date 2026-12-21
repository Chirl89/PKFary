# Paso 41.0 — Orden Personalizable de Hábitats, Desplegable Móvil y Etapa Más Alta en Zona de Cría

* **Estado:** Implementado y congelado (`v0.42.0`)
* **Complejidad:** Baja–Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Rama:** `paso-41` (fusionada en `main` y eliminada)

---

## 1. Objetivo
Permitir reordenar libremente los hábitats desbloqueados (con el orden de compra por defecto), reemplazar el carrusel horizontal en móvil por un desplegable vertical más cómodo, y evitar spoilers/sustos en Zona de Cría mostrando siempre la etapa evolutiva más alta que el jugador posee en Cría/Reserva (manteniendo búsqueda por toda la línea).

## 2. Decisiones Técnicas Consolidadas
1. **Orden de Hábitats y Desplegable Móvil (`src/types/index.ts`, `src/persistence/localSaveRepository.ts`, `src/engine/habitatEngine.ts`, `src/store/gameStore.ts`, `src/views/HabitatsView.tsx`):**
   * Añadido campo opcional `habitatOrder?: HabitatId[]` en `SaveState` (100 % retrocompatible con `saveVersion: 1` y sincronizable en Firebase Cloud).
   * `createInitialSaveState()` y `unlockHabitat()` registran cada hábitat desbloqueado al final de `habitatOrder` (orden de compra por defecto); `getOrderedHabitatIds()` coloca los desbloqueados primero y los bloqueados detrás en orden de catálogo.
   * Modo `↕️ Ordenar` multiplataforma (táctil iOS `≥ 44×44px`, PC y Gamepad, evitando *drag & drop* HTML5) con `moveHabitatOrder(state, habitatId, -1 | 1)`: botones `↑`/`↓` en el desplegable móvil y `◀`/`▶` en la cuadrícula `2×9` de PC.
   * Sustituido el carrusel horizontal (`overflow-x-auto`) en `< lg` por un desplegable vertical custom con `TypeIcon`, nivel, plazas/coste y especies compatibles.
2. **Etapa Evolutiva Más Alta en Zona de Cría y Ficha (`src/engine/habitatEngine.ts`, `src/data/speciesCatalog.ts`, `src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
   * `getDisplaySpeciesForGroup(state, groupId)` inspecciona únicamente ejemplares en Zona de Cría y Reserva (`location !== 'habitat'`, Opción B) y selecciona la especie de mayor `getEvolutionStageIndex()` (fallback a especie del huevo si solo existe un huevo).
   * `PcHubView` (tarjetas móvil y PC) y `SpeciesDetailSheet` (cabecera) renderizan sprite, nombre, número Pokédex y tipos de `displaySpecies` sin alterar `groupId` interno ni `speciesConfigs`.
   * `getSearchableSpeciesForGroup(groupId)` precalcula todas las etapas de la línea evolutiva para que el buscador de Zona de Cría encuentre el grupo buscando tanto pre-evoluciones como etapa final.

## 3. Validación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 97/97 tests Vitest en verde (14 suites), incluyendo tests de orden de compra, reordenación, compatibilidad legacy sin `habitatOrder`, `getDisplaySpeciesForGroup` (con exclusión de hábitats) y `getSearchableSpeciesForGroup`.
* `npm.cmd run build`: `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
