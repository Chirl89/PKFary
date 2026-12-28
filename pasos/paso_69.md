# Paso 69.0 — Visitantes Especiales / Siguiente Prioridad de Gameplay (+ inicio de mapas `Nv. 1`)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-69` tras `"procede"`)
* **Rama prevista:** `paso-69` (desde `main` `v0.69.1`)
* **Nivel de Complejidad:** Media–Alta (a concretar alcance exacto con Carlos antes de `"procede"`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote de arte final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.69.1` (`main`, `eslint` 0/0, `vitest` 21 suites / 156 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 68.0** se completó el **`18/18` (100 %)** de las **Zonas de Cría dedicadas SoulSilver** (`public/breeding/<type>.webp`, `480×160` WebP), incorporando `hielo`, `fantasma`, `siniestro`, `acero`, `hada` y `dragon` en `DEDICATED_BREEDING_ZONES` (`src/components/breedingZoneBackdrop.ts`) y blindando la cobertura `18/18` en `tests/data/habitatAssets.test.ts`. En **`v0.69.1`** se movió el acceso global de Zonas de Cría a un botón toggle `EggNestIcon` en `SafariHeader` (devolviendo `NavBar` a 4 pestañas) y se añadió el estado/filtro **`Sin criar`** (`bucket: 'inactive'`) con badges en `BreedingZoneCard`.

### Objetivos Propuestos a Debatir con Carlos antes del `"procede"`
1. **Candidato principal de gameplay (diferido del Paso 62):** **Visitantes Especiales / Tarjeta Diaria** (arquetipos especiales de alto perfil o eventos diarios en el Safari manteniendo equilibrio económico y estética HGSS) **o** cualquier prioridad nueva de gameplay/UX o lote puro de mapas `Nv. 1` que Carlos prefiera abordar primero.
2. **Siguiente fase de la Cola Continua de Arte SoulSilver (solo tras `lint`, `vitest` y `build` en verde):**
   Cerrado ya el `18/18` de Zonas de Cría, arranca la ronda de **mapas progresivos de Hábitat `Nv. 1`** (`768×384` WebP + máscara conexa `24×12` con `canvasWidth: 384, canvasHeight: 192` en `src/data/habitatCollisions.ts`, siguiendo el patrón de `fuego_lv1.webp` y pasando una única referencia de paleta/estilo a `image-generator`, estrictamente 1 a 1, sin reintentos ante `503`/`429` y exigiendo *"Generate ONE single image (do NOT run a second refinement generation)"*):
   - Siguientes tipos en orden para `Nv. 1`: **`bicho_lv1.webp`**, **`agua_lv1.webp`**, **`normal_lv1.webp`**, **`volador_lv1.webp`**... *(recordando que `fuego` ya tiene `10/10` y `planta` tiene `planta_t1.webp` para `Nv. 1`)*.
   - Validar cada mapa nuevo con inspección visual, máscara conexa `24×12` estrictamente menor que el mapa base y tests en `tests/data/habitatAssets.test.ts`.

### Reglas y Validación
- No cambiar `saveVersion: 2` salvo necesidad justificada y acordada.
- No escribir ni modificar código antes de consensuar el alcance y los casos extremos con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
