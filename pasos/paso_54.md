# Paso 54.0 — Escalera Visual `Nv. 1–10` (Piloto Fuego `Nv. 1, 2, 3, 5`) y Zona de Cría SoulSilver

* **Estado:** Implementado y congelado en `v0.56.0` (`2026-12-22`)
* **Rama:** `paso-54` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media-Alta
* **Modelo de IA:** Gemini 4 Neon / Image Generator

---

## Decisiones y Alcance Final Implementado

Durante el análisis previo se redefinió el enfoque de mapas progresivos: en lugar de limitarse a 3 tramos planos (`t1`/`t2`/`base`), se implementó una **escalera visual `Nv. 1 → Nv. 10` con resolución lógica de canvas creciente (`2:1`)** y arte pixel-art SoulSilver dedicado para las **Zonas de Cría (`480×160`)**, usando **Fuego** como piloto de referencia:

1. **Infraestructura `Nv. 1..10` y escala progresiva de canvas:**
   - `ILLUSTRATED_LEVEL_VARIANTS`, `resolveHabitatVisualVariant()` y `getHabitatCanvasDimensions()` en `src/data/habitatCollisions.ts`.
   - `HabitatScene.tsx` adapta dinámicamente `canvas.width`/`canvas.height` por nivel manteniendo sprites `32×32` a escala `1:1` exacta y recolocando suavemente los walkers al cambiar de nivel.
2. **Piloto de Fuego (`Nv. 1, 2, 3, 5` generados y calibrados):**
   - `public/habitats/fuego_lv1.webp` (`384×192`, `52` casillas conexas): *Rincón volcánico minúsculo* (6 Pokémon visibles a tamaño grande en iOS).
   - `public/habitats/fuego_lv2.webp` (`416×208`, `89` casillas): *Claro de brasas* (2 rocas de magma + brasas).
   - `public/habitats/fuego_lv3.webp` (`448×224`, `100` casillas): *Terraza volcánica* (2 mini-pozas de lava arriba + entrada adoquinada).
   - `public/habitats/fuego_t1.webp` reubicado a `Nv. 4` (`512×256`, `106` casillas).
   - `public/habitats/fuego_lv5.webp` (`544×272`, `125` casillas): *Paso de adoquín* (camino curvo en L + poza de lava superior izquierda + 2 braseros).
   - `fuego_t2.webp` (`Nv. 6`, `576×288`) y `fuego.webp` (`Nv. 7–10`, `640×320`) quedan como provisionales hasta completar `Nv. 6, 8, 9, 10` en el **Paso 56.0**.
3. **Zona de Cría SoulSilver dedicada para Fuego:**
   - `public/breeding/fuego.webp` (`480×160` WebP, `BREEDING_BACKDROP_VERSION = 2`): corral central con valla de madera/piedra, nido circular de piedra y brasas a la izquierda, separador con portezuela (`x = 194`), farolillo + abrevadero + cuenco de bayas arriba a la derecha, y **márgenes laterales con 4 pozas de lava, grietas de magma y 2 braseros** para identificar al instante el tipo Fuego.
   - `DEDICATED_BREEDING_ZONES` y render limpio sin overlays procedurales en `src/components/breedingZoneBackdrop.ts` y `src/components/BreedingZoneScene.tsx`, más caché Workbox `pkfary-breeding-hgss-v1` en `vite.config.ts`.

## Verificación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npx.cmd vitest run --no-file-parallelism`: 18/18 suites · 136/136 tests en verde (incluyendo `tests/data/habitatAssets.test.ts` 7/7).
* `npm.cmd run build`: `tsc -b && vite build` OK (PWA 77 entradas).
