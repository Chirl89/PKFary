# Paso 46.0 — Escalado Denso de Visibles `6→40` (iOS), Caché LRU, Limpieza del Visor PC y Auto-liberación de Zonas de Cría

* **Estado:** Implementado y congelado en `main` (`v0.47.0`, `2026-12-22`)
* **Rama ejecutada:** `paso-46` (fusionada en `main` y eliminada)
* **Verificación final:** `eslint` 0/0 · `vitest` 114/114 (`17/17` archivos) · `tsc -b && vite build` PWA 53 entradas OK.

---

## Decisiones y Resumen de Cierre
1. **Descarte de vallas procedurales y zoom progresivo:** Tras probar ambos visualmente en vivo sobre los mapas SoulSilver del Paso 45, se decidió mantener el mapa `640×320` limpio a escala `1:1` en todos los niveles y posponer las áreas visuales por nivel como *Nice to Have* (**Paso 50.0**) al final de `PLAN_DE_ACCION.md`.
2. **Escalado denso `6 → 40` + Caché LRU (iOS):** Implementados `LruCache<K, V>` (`spriteImageCache` `140`, `backdropImageCache` `6` con limpieza de `HTMLImageElement` al desalojar), `getMaxVisibleHabitatPokemon(level, capacity)` (`[6, 10, 14, 18, 22, 26, 30, 34, 37, 40]`) y `pickSpacedSpawnTiles()` para repartir hasta `40` Pokémon uniformemente sin apilamientos.
3. **Limpieza del Visor PC (`SpeciesDetailSheet` y `PcHubView`):** Eliminada toda la UI de cría global legacy (`speciesConfigs`, `assignToBreeding`, `replaceBreeder`). El PC pasa a ser visor puro con selectores `🧬 Enviar a Cría` (`getBreedingTargetsForPokemon`, indicando hábitats compatibles, Zonas de Cría y slots libres + soporte Ditto), `🌿 Soltar en hábitat` (indicando plazas libres + avisos de seguridad) y sección `🧬 En Zonas de Cría` para rescatar ejemplares `A PC` o reubicarlos.
4. **Auto-liberación de Zonas de Cría vacías:** `detachPokemonFromContainers()` y `detachPokemonFromAllZonesAndHabitats()` resetean automáticamente `groupId: null` cuando una Zona de Cría queda en `0/2` pareja y `0/5` cola sin huevos activos de esa zona.
