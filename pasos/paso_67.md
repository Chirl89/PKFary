# Paso 67.0 — Visitantes Especiales / Siguiente Prioridad de Gameplay (+ micro-lote arte)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-67` tras `"procede"`)
* **Rama prevista:** `paso-67` (desde `main` `v0.67.0`)
* **Nivel de Complejidad:** Media-Alta (a concretar alcance exacto con Carlos antes de `"procede"`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.67.0` (`main`, `eslint` 0/0, `vitest` 148/148, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 66.0** se eliminó la barra/botón superior de `Zonas de Cría` en `HabitatsView.tsx` (y sus props huérfanas) y se añadieron debajo de las 4 métricas (`Ocupación`, `Variedad`, `Especiales`, `Capturas (10)`) **2 tarjetas compactas HGSS** (`grid-cols-2`) que preservan 0 scroll en `Nv. 10`:
- **`🥚 Incubadoras`**, que abre el nuevo `HabitatIncubatorsModal` (`src/components/HabitatModals.tsx`) con huevos ordenados por menor tiempo restante, barras de progreso y botón `+ Incubadora`.
- **`🧬 Zonas de Cría`**, que muestra el badge `⚠️` y abre `HabitatBreedingPanel.tsx` simplificado (sin incubadoras duplicadas y con `← Volver a {Hábitat}`).

Además se integraron las Zonas de Cría dedicadas `public/breeding/roca.webp` y `public/breeding/electrico.webp` (`10/18` completadas: `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`, `electrico`).

### Objetivos Propuestos a Debatir con Carlos antes del `"procede"`
1. **Candidato principal (diferido del Paso 62):** **Visitantes Especiales / Tarjeta Diaria** (arquetipos especiales de alto perfil o eventos diarios en el Safari, manteniendo equilibrio económico y estética HGSS) **o** cualquier prioridad nueva de gameplay/UX que Carlos prefiera abordar primero.
2. **Micro-lote de Arte SoulSilver (solo tras `lint`, `vitest` y `build` en verde):**
   Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
   1. **`public/breeding/lucha.webp`** (Zona de Cría dedicada Lucha, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición y `public/habitats/lucha.webp` como paleta).
   2. Si responde bien y hay capacidad, **`public/breeding/psiquico.webp`** (Zona de Cría dedicada Psíquico, `480×160` WebP, usando `public/habitats/psiquico.webp` como paleta).
      *(Registrar límites en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

### Reglas y Validación
- No cambiar `saveVersion: 2` salvo necesidad justificada y acordada.
- No escribir ni modificar código antes de consensuar el alcance y los casos extremos con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
