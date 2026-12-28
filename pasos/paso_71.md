# Paso 71.0 — Hábitats Progresivos `Nv. 1` (Lote 2: Agua, Normal, Volador, Veneno, Tierra, Roca)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-71` tras `"procede"`)
* **Rama prevista:** `paso-71` (desde `main` `v0.71.0`)
* **Nivel de Complejidad:** Media (lote visual SoulSilver + calibración de hasta 6 máscaras conexas `24×12` + tests Vitest)
* **Modelo de IA Sugerido:** **Gemini 4 Neon** + subagente `image-generator`

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.71.0` (`main`, `eslint` 0/0, `vitest` 20 suites / 153 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 69.0** quedó fijada en `PLAN_DE_ACCION.md` la **regla oficial `18 × 10`** idéntica a `fuego` para todos los hábitats (`Nv. 1` `384×192` → `Nv. 10` `768×384`), se integraron `public/habitats/bicho_lv1.webp` (*Rincón de los Insectos*, `48` casillas) y `public/habitats/planta_lv1.webp` (*Claro Esmeralda*, `42` casillas) y se recolocó `planta_t1.webp` a `Nv. 4` (`512×256`, *Senda Esmeralda*). Actualmente están hechos **`3/18`** mapas `Nv. 1` (`fuego`, `bicho`, `planta`), quedando **15 pendientes**.

En el **Paso 70.0** se implementó el Resumen de Expedición + *Repetir zona*, badges tácticos (`Comiendo`/`Enfadado`) en `CaptureScene`, equipado en 1 clic de piedra evolutiva faltante en `BreedingZoneDetail`, limpieza de filtros redundantes en `PcHubView` y eliminación de los módulos muertos del Paso 11 (`GardenView`, `gardenEngine`, `recipes`, `eggShopEngine`).

### Objetivo del Paso 71.0
Generar 1 a 1 con `image-generator` (exigiendo *"Generate ONE single image (do NOT run a second refinement generation)"*, sin reintentos ante `503`/`429`, usando `public/habitats/fuego_lv1.webp` como referencia de escala/composición compacta y `public/habitats/<tipo>.webp` como referencia de paleta/bioma), recortar a `768×384` WebP (`10–180 KB`) con Pillow, calibrar las máscaras conexas `24×12` (`40–65` casillas caminables, estrictamente menores que la máscara base) apoyándose en un overlay de rejilla `24×12` en `scratch/`, e integrar en `src/data/habitatCollisions.ts` (`minLevel: 1, maxLevel: 1`, `canvasWidth: 384, canvasHeight: 192`) los **6 siguientes hábitats `Nv. 1`**:
1. `agua_lv1.webp` — *Charca Cristalina* (base: *Lago Cristalino*)
2. `normal_lv1.webp` — *Claro Sereno* (base: *Pradera Serena*)
3. `volador_lv1.webp` — *Risco del Viento* (base: *Mirador del Viento*)
4. `veneno_lv1.webp` — *Charco Carmesí* (base: *Pantano Carmesí*)
5. `tierra_lv1.webp` — *Rincón Ocre* (base: *Cañón Ocre*)
6. `roca_lv1.webp` — *Gruta Fósil* (base: *Cantera Fósil*)

### Reglas y Validación
- No cambiar `saveVersion: 2` ni lógica de motor.
- Si salta `HTTP 503`/`429` en medio del lote, no reintentar; integrar limpiamente los ya generados y pasar los restantes al Paso 72.0.
- Actualizar `tests/data/habitatAssets.test.ts` validando cada nuevo `lv1` (`384×192`, `lv1 < base`, conectividad BFS, dimensiones `768×384`, SHA-256 único y `getHabitatDisplayName`).
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
