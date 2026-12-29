# Paso 74.0 — Hábitats Progresivos `Nv. 1` (Lote 2: Agua, Normal, Volador, Veneno, Tierra, Roca)

* **Estado:** Pendiente (listo para `siguiente paso` y ejecución en rama `paso-74` tras `"procede"`)
* **Rama prevista:** `paso-74` (desde `main` `v0.74.0`)
* **Nivel de Complejidad:** Media (generación de 6 mapas pixel-art SoulSilver `768×384` WebP con `image-generator`, recorte con Pillow, calibración visual de máscaras conexas `24×12` en `habitatCollisions.ts` y validación automática en `habitatAssets.test.ts`)
* **Modelo de IA Sugerido:** **Gemini 4 Neon / Image Generator**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.74.0` (`main`, `eslint` 0/0, `vitest` 21 suites / 162 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 69.0 se fijó la **regla oficial `18 × 10` idéntica a `fuego`** para los 18 hábitats (`Nv. 1` en `384×192`, `minLevel: 1, maxLevel: 1`, máscara conexa `24×12` con ~40–55 casillas caminables y nombre propio) y se completaron `3/18` mapas `Nv. 1` (`fuego_lv1`, `bicho_lv1`, `planta_lv1`).

### Alcance del Paso 74.0
Generar 1 a 1, recortar a `768×384` WebP, calibrar visualmente sobre rejilla `24×12` e integrar en `src/data/habitatCollisions.ts` los **6 siguientes hábitats `Nv. 1`** (`agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`), avanzando la ronda `Nv. 1` de `3/18` a **`9/18`**:
1. `public/habitats/agua_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)
2. `public/habitats/normal_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)
3. `public/habitats/volador_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)
4. `public/habitats/veneno_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)
5. `public/habitats/tierra_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)
6. `public/habitats/roca_lv1.webp` (`384×192`, `minLevel: 1, maxLevel: 1`)

### Reglas y Validación
- **Modo Arquitecto primero:** presentar los nombres propuestos por nivel, revisar `src/data/habitatCollisions.ts` y `tests/data/habitatAssets.test.ts` y esperar `"procede"`.
- Si `image-generator` devuelve `HTTP 429` o `HTTP 503`, **no reintentar en bucle**: integrar los ya generados con éxito y pasar los restantes al Paso 75.0.
- Generar copia con rejilla `24×12` etiquetada `(c,r)` en `scratch/` para calibrar cada máscara sin solapes ni casillas aisladas.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
