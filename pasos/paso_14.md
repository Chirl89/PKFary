# Paso 14.0 — 4 Pestañas, Avistamientos (`seenSpeciesIds`) y Panel Lateral `2×9` de Hábitats en PC (CERRADO)

* **Estado:** Implementado y fusionado en `main` (`v0.15.0`).
* **Complejidad:** Media (simplificación de navegación, estado de avistamientos compatible con `saveVersion: 1` y rediseño responsive de Hábitats para PC).
* **Modelo utilizado:** Gemini 4 Neon.

## Decisiones clave cerradas con Carlos
1. **Navegación limpia en 4 pestañas (`Hábitats`, `Explorar`, `PC`, `SafariDex`):**
   - Eliminada la pestaña redundante `Nidos/Huevos` (`src/views/IncubatorView.tsx`), al estar ya integrada la incubación 1:1 en cada ficha de especie del PC Hub.
2. **Registro de avistamientos (`seenSpeciesIds`) separado de capturas (`discoveredSpeciesIds`):**
   - Cada encuentro salvaje en expedición registra la especie como vista en `state.seenSpeciesIds` (`markSpeciesSeen`, `getSeenSpeciesSet`) incluso si el Pokémon huye o el jugador escapa.
   - Ver una especie no desbloquea la región siguiente ni retira Legendarios únicos del pool hasta ser capturados.
   - Indicadores visuales actualizados en `CaptureScene` (mini-Pokéball), `ExpeditionView` y `SafariDexView`.
3. **Navegación de los 18 hábitats en PC — Opción 1A (Maestro-Detalle `2×9`):**
   - En escritorio (`lg:` ≥ 1024 px), `HabitatsView.tsx` usa un panel lateral izquierdo fijo (`lg:sticky lg:top-4`) con cuadrícula **`2×9`** (los 18 tipos visibles de un vistazo sin scroll horizontal ni vertical) y el prado + gestión a la derecha.
   - Añadido filtro rápido `Ver todos` / `Solo activos` (reubicando automáticamente la selección si el hábitat activo estaba bloqueado), resaltado en ámbar para hábitats llenos y en verde para hábitats bloqueados comprables.
   - En móvil/tablet (`< 1024 px`) se conserva el carrusel horizontal táctil de iOS Safari, y las listas de alojados/compatibles pasan a 2 columnas en `xl:` (`≥ 1280 px`).

## Verificación final
* `eslint .`: 0 errores, 0 warnings.
* `vitest run`: 13/13 suites, 61/61 tests en verde (incluyendo 2 nuevos tests de `seenSpeciesIds` en motor y store).
* `tsc -b && vite build`: build + PWA Service Worker en verde.
