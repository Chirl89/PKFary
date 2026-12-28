# Paso 68.0 — Visitantes Especiales / Siguiente Prioridad de Gameplay (+ micro-lote arte)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-68` tras `"procede"`)
* **Rama prevista:** `paso-68` (desde `main` `v0.68.1`)
* **Nivel de Complejidad:** Media-Alta (a concretar alcance exacto con Carlos antes de `"procede"`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.68.1` (`main`, `eslint` 0/0, `vitest` 155/155, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`, tras auditoría integral de motor, Cloud Sync, UI/Gamepad y tests).
En el **Paso 67.0** se retiró el bloque de **Hábitats activos** (`15` pts) de la Felicidad del Safari en `src/engine/constants.ts`, `src/engine/economyEngine.ts` y `src/components/SafariHeader.tsx` (dado que los hábitats activos ya aportan variedad de entrenadores especialistas), redistribuyendo los `100` puntos en **`30` Población exhibida / `40` Variedad global / `20` Calidad genética media / `10` Especiales** (`0/100` en Safari vacío e invariancia al desbloquear hábitats vacíos).

Además se integraron las Zonas de Cría dedicadas `public/breeding/lucha.webp` y `public/breeding/psiquico.webp` (`12/18` completadas: `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`, `electrico`, `lucha`, `psiquico`).

### Objetivos Propuestos a Debatir con Carlos antes del `"procede"`
1. **Candidato principal (diferido del Paso 62):** **Visitantes Especiales / Tarjeta Diaria** (arquetipos especiales de alto perfil o eventos diarios en el Safari, manteniendo equilibrio económico y estética HGSS) **o** cualquier prioridad nueva de gameplay/UX que Carlos prefiera abordar primero.
2. **Micro-lote de Arte SoulSilver (solo tras `lint`, `vitest` y `build` en verde):**
   Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
   1. **`public/breeding/hielo.webp`** (Zona de Cría dedicada Hielo, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición y `public/habitats/hielo.webp` como paleta).
   2. Si responde bien y hay capacidad, **`public/breeding/fantasma.webp`** (Zona de Cría dedicada Fantasma, `480×160` WebP, usando `public/habitats/fantasma.webp` como paleta).
      *(Registrar límites en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

### Reglas y Validación
- No cambiar `saveVersion: 2` salvo necesidad justificada y acordada.
- No escribir ni modificar código antes de consensuar el alcance y los casos extremos con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
