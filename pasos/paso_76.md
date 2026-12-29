# Paso 76.0 — Hábitats Progresivos: Cierre `Nv. 1` (`18/18`) y Arranque `Nv. 2` (`8/18`)

* **Estado:** Implementado y fusionado en `main` (`v0.77.0`)
* **Rama:** `paso-76` (fusionada `--no-ff` en `main` y eliminada)
* **Nivel de Complejidad:** Media (generación autónoma solo-artefactos de 11 mapas, recorte `768×384` WebP con Pillow, calibración visual `24×12` y validación Vitest)
* **Modelo de IA Sugerido:** **Gemini 4 Neon + `image-generator`**

---

## Resumen de Cierre (`v0.77.0`)
* **4 mapas `Nv. 1` (`384×192`, cerrando `18/18`):** `siniestro_lv1` (*Claro Sombrío*), `acero_lv1` (*Pozo Férreo*), `hada_lv1` (*Claro Encantado*) y `dragon_lv1` (*Atrio del Dragón*).
* **7 mapas `Nv. 2` (`416×208`, avanzando `1/18 → 8/18`):** `bicho_lv2` (*Senda de los Insectos*), `planta_lv2` (*Arboleda Esmeralda*), `agua_lv2` (*Cala Cristalina*), `normal_lv2` (*Pradera Serena*), `volador_lv2` (*Mirador de la Brisa*), `veneno_lv2` (*Ciénaga Carmesí*) y `tierra_lv2` (*Cañón Ocre*).
* **Validación:** `eslint` 0/0, `vitest` 21 suites / 163 tests (monotonía estricta `lv1 < lv2 < base` y `planta lv1 < lv2 < t1 < base`), `tsc -b && vite build` PWA 77 entradas en verde.

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.76.0` (`main`, `eslint` 0/0, `vitest` 21 suites / 163 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Ya están integrados `14/18` mapas `Nv. 1` (`fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`, `electrico`, `lucha`, `psiquico`, `hielo`, `fantasma`), `18/18` mapas base (`Nv. 7`), `10/10` de `fuego` y `18/18` Zonas de Cría dedicadas.

### Lectura Obligatoria Antes de Empezar
Leer **`docs/GUIA_LOTES_ARTE_HABITATS.md`** al completo. Ese documento define el protocolo oficial para todos los lotes de arte de hábitats (`Nv. 1 → Nv. 10`).

### Alcance del Paso 76.0 (Máximo de Mapas Posibles en la Sesión)
1. **Fase A — Generación Solo-Artefactos (sin tocar Git ni archivos del workspace):**
   - **Prioridad 1 (cerrar `Nv. 1` al `18/18`):** generar los **4 últimos mapas `Nv. 1`** (`384×192`, `minLevel: 1, maxLevel: 1`):
     1. `siniestro_lv1` — *Claro Sombrío*
     2. `acero_lv1` — *Pozo Férreo*
     3. `hada_lv1` — *Claro Encantado*
     4. `dragon_lv1` — *Atrio del Dragón*
   - **Prioridad 2 (aprovechar al máximo la sesión — Ronda `Nv. 2`, `416×208`, `minLevel: 2, maxLevel: 2`):** en cuanto se cierren los 4 de `Nv. 1`, continuar encadenando 1 a 1 los mapas **`Nv. 2`** (empezando por `bicho_lv2`, `planta_lv2`, `agua_lv2`, `normal_lv2`, `volador_lv2`, `veneno_lv2`, `tierra_lv2`, `roca_lv2`, `electrico_lv2`, `lucha_lv2`, `psiquico_lv2`, `hielo_lv2`, `fantasma_lv2`, `siniestro_lv2`, `acero_lv2`, `hada_lv2`, `dragon_lv2`) hasta completar el máximo posible de la sesión.
   - **Reglas estrictas de generación:**
     - Inspeccionar los mapas base (`public/habitats/<tipo>.webp`) y el nivel anterior (`<tipo>_lv1.webp` al hacer `Nv. 2`) antes de generar cada mapa.
     - Lanzar `image-generator` **de 1 en 1**, con **una sola llamada por mapa** (sin reintentos ni ediciones automáticas).
     - Ante **`HTTP 503`**: cortar la ronda y reintentar automáticamente cada **15 min** con `schedule` (`*/15 * * * *`).
     - Ante **`HTTP 429` (`RESOURCE_EXHAUSTED`)**: cancelar el cron de 15 min, hacer **parón limpio** y avisar a Carlos con la lista de mapas conseguidos.
2. **Fase B — Integración en Rama `paso-76` (cuando el repo esté libre y Carlos indique proceder/finalizar):**
   - Crear rama `paso-76` desde `main`, recortar todos los mapas generados a `768×384` WebP (`crop_top ≈ 54 %`) en `public/habitats/`, generar rejillas `24×12` en `scratch/grids/` para calibrar sus máscaras conexas (`lv1 < lv2 < base` en `Nv. 2`), registrar en `src/data/habitatCollisions.ts`, actualizar `tests/data/habitatAssets.test.ts` y `docs/GUIA_LOTES_ARTE_HABITATS.md`, y validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
