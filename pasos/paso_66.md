# Paso 66.0 — Visitantes Especiales / Siguiente Prioridad de Gameplay (+ micro-lote arte)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-66` tras `"procede"`)
* **Rama prevista:** `paso-66` (desde `main` `v0.66.0`)
* **Nivel de Complejidad:** Media-Alta (a concretar alcance exacto con Carlos antes de `"procede"`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.66.0` (`main`, `eslint` 0/0, `vitest` 148/148, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 65.0** se rediseñó la pestaña **Hábitats** para dejarla limpia y sin scroll innecesario: se movió la *Mejora de Área* a un botón compacto **`↑`** en la esquina superior derecha de `HabitatScene` (agrupado con `↻`), se eliminaron todos los bloques inferiores de `HabitatsView` y se convirtieron las **4 ventanas métricas** (`Ocupación`, `Variedad`, `Especiales` con `+PE` individual, `Capturas (10)` con acumulado en `₽`) en tarjetas interactivas que abren sus respectivos popups HGSS (`src/components/HabitatModals.tsx`). Además se integraron las Zonas de Cría dedicadas `public/breeding/veneno.webp` y `public/breeding/tierra.webp` (`8/18` completadas: `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`).

### Objetivos Propuestos a Debatir con Carlos antes del `"procede"`
1. **Candidato principal (diferido del Paso 62):** **Visitantes Especiales / Tarjeta Diaria** (arquetipos especiales de alto perfil o eventos diarios en el Safari, manteniendo equilibrio económico y estética HGSS) **o** cualquier prioridad nueva de gameplay/UX que Carlos prefiera abordar primero.
2. **Micro-lote de Arte SoulSilver (solo tras `lint`, `vitest` y `build` en verde):**
   Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
   1. **`public/breeding/roca.webp`** (Zona de Cría dedicada Roca, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
   2. Si responde bien y hay capacidad, **`public/breeding/electrico.webp`** (Zona de Cría dedicada Eléctrico, `480×160` WebP).
      *(Registrar límites en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

### Reglas y Validación
- No cambiar `saveVersion: 2` salvo necesidad justificada y acordada.
- No escribir ni modificar código antes de consensuar el alcance y los casos extremos con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
