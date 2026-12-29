# Paso 77.0 — Hábitats Progresivos: Cierre `Nv. 2` (`18/18`) y Arranque `Nv. 3`

* **Estado:** Pendiente (listo para `siguiente paso` cuando se retome la cola de arte; o sustituible por un hito del Backlog de Gameplay)
* **Rama prevista:** `paso-77` (desde `main` `v0.77.0`, **solo en Fase B al integrar/recortar**)
* **Nivel de Complejidad:** Media (generación autónoma solo-artefactos con bucle, recorte `768×384` WebP con Pillow, calibración visual `24×12` y validación Vitest)
* **Modelo de IA Sugerido:** **Gemini 4 Neon + `image-generator`**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.77.0` (`main`, `eslint` 0/0, `vitest` 21 suites / 163 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Ya están integrados:
* **`18/18`** mapas `Nv. 1` (`384×192`), **`18/18`** mapas base (`Nv. 7`, `640×320`), **`10/10`** de `fuego` y **`18/18`** Zonas de Cría dedicadas (`480×160`).
* **`8/18`** mapas `Nv. 2` (`416×208`): `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`.

### Lectura Obligatoria Antes de Empezar
Leer **`docs/GUIA_LOTES_ARTE_HABITATS.md`** al completo.

### Alcance del Paso 77.0
1. **Fase A — Generación Solo-Artefactos (sin tocar Git ni archivos del workspace):**
   - **Prioridad 1 (cerrar `Nv. 2` al `18/18`, `416×208`, `minLevel: 2, maxLevel: 2`):** generar los **10 últimos mapas `Nv. 2`**:
     `roca_lv2`, `electrico_lv2`, `lucha_lv2`, `psiquico_lv2`, `hielo_lv2`, `fantasma_lv2`, `siniestro_lv2`, `acero_lv2`, `hada_lv2`, `dragon_lv2`.
   - **Prioridad 2 (encadenar Ronda `Nv. 3`, `448×224`, `minLevel: 3, maxLevel: 3`):** al cerrar `Nv. 2`, continuar con `bicho_lv3` → `dragon_lv3` (`17` pendientes salvo `fuego`).
   - **Política del bucle:** 1 a 1 con 1 sola llamada por mapa, temporizador único de **15 min** (`900 s`) ante `HTTP 503`, y temporizador único ajustado al tiempo exacto de renovación + `30–70 s` de margen ante `HTTP 429` (sin reintentos intermedios).
2. **Fase B — Integración en Rama `paso-77` (cuando Carlos lo indique):**
   - Crear rama `paso-77` desde `main`, recortar todos los mapas a `768×384` WebP (`crop_top ≈ 54 %`) en `public/habitats/`, generar rejillas `24×12` en `scratch/grids/`, calibrar máscaras conexas (`lv1 < lv2 < lv3 < base`), registrar en `src/data/habitatCollisions.ts`, actualizar `tests/data/habitatAssets.test.ts` y `docs/GUIA_LOTES_ARTE_HABITATS.md`, y validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
