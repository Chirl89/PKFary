# Paso 62.0 — Rediseño de Visitantes (Arquetipos de Entrenador y Afluencia) (+ micro-lote arte)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución en rama `paso-62` tras `"procede"`)
* **Rama prevista:** `paso-62` (desde `main` `v0.62.0`)
* **Nivel de Complejidad:** Alta (diseño de arquetipos de entrenador, afinidades por hábitat, sustitución del acelerador `×5` por `maxFillRatio`, integración con `VisitorReportModal` y posibles visitantes especiales con recompensa PE)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.62.0` (`main`, `eslint` 0/0, `vitest` 141/141, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 61.0 se implementó la crianza estilo Gen 9 (`3/5` IVs, Nat `20/20/60`, Hab `40/40/20` y `40/60` Ditto), los PE exclusivos por capturas (`+1` Perfecto, `+10` Shiny, `+10` Legendario, `0` PE pasivos) y el enrutamiento de huevos huérfanos al hábitat compatible (protegiendo Shinies/Legendarios en PC).

El **Paso 62.0** está dedicado 100 % a **rediseñar el sistema de visitantes del Safari** en `src/engine/economyEngine.ts`, `src/engine/constants.ts`, `src/types/index.ts` y `src/components/VisitorReportModal.tsx` (preservando `saveVersion: 2`).

### Objetivos de Diseño a Debatir con Carlos antes del `"procede"`
1. **Arquetipos de Entrenador (`VisitorArchetype`):**
   - Introducir tipos clásicos de entrenadores Pokémon (ej. *Cazabichos*, *Pescador*, *Montañero*, *Ornitólogo*, *Médium*, *Domadragón*, *Científico*, *Criador*, *Turista*, *Coleccionista*, etc.) con **afinidad por hábitats/tipos concretos** (priorizando los hábitats de su temática si están poblados).
   - Definir reglas diferenciadas por arquetipo: tasa de entrada, bonos/multiplicadores de captura o pago (`₽`), número de Safari Balls o preferencia de especie/rareza.
   - **Visitantes Especiales (idea apuntada por Carlos en Paso 61):** valorar incluir arquetipos poco frecuentes o visitantes especiales que busquen un Pokémon concreto (o un rasgo específico) y otorguen una recompensa extra en **`PE`** / **`₽`**, ayudando de forma orgánica a cubrir el gap de `PE` en *early/mid-game* sin reintroducir PE pasivos.
2. **Afluencia y Sustitución del Acelerador `×5` por `maxFillRatio`:**
   - Revisar `calculateHabitatOccupancyPressure()`, `calculateVisitorOccupancyFactor()` y `calculateVisitorArrivalIntervalSeconds()` en `src/engine/economyEngine.ts` para sustituir el acelerador agresivo `×5` basado únicamente en `maxFillRatio` por un modelo de afluencia más orgánico, predecible y equilibrado con los arquetipos (evitando tanto la saturación crónica como la inflación descontrolada de dinero/visitas).
3. **Reporte Detallado por Visitante (`VisitorReportModal.tsx`):**
   - Mostrar el arquetipo/nombre del entrenador visitante (y si fue un visitante especial o cumplió su objetivo) en cada entrada del modal `🎫`, con estética HGSS limpia y sin textos genéricos.

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
1. **`public/breeding/planta.webp`** (Zona de Cría dedicada Planta, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
2. Si responde bien y hay capacidad, **`public/breeding/agua.webp`** (Zona de Cría dedicada Agua, `480×160` WebP).
   *(Registrar los límites exactos de `breederBounds` y `queueBounds` en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

---

### Reglas y Validación
- No cambiar `saveVersion: 2`.
- No escribir ni modificar código antes de consensuar el diseño exacto de arquetipos y afluencia con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
