# Paso 65.0 — Visitantes Especiales / Siguiente Prioridad de Gameplay (+ micro-lote arte)

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-65` tras `"procede"`)
* **Rama prevista:** `paso-65` (desde `main` `v0.65.0`)
* **Nivel de Complejidad:** Media-Alta (a concretar alcance exacto con Carlos antes de `"procede"`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.65.0` (`main`, `eslint` 0/0, `vitest` 148/148, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 64.0** se implementó la 5.ª pestaña principal **`Cría`** en 2.º lugar de `NavBar` (`EggNestIcon` + badge `⚠️`), la cascada de settings de cría en bloque (`Global → Hábitat → Zona`) con `SettingsModal` organizado en 3 pestañas (`Cría` / `Cuenta y datos` / `Dev` solo en desarrollo), tarjetas `?` sin spoilers en `SafariDexView` únicamente para especies obtenibles por evolución o cría, avisos de línea evolutiva no descubierta, flujo de asignación inteligente (`Solo uno` / `Mejor pareja` / `Completar con Ditto` + excedentes `PC`/`Cola`/`Hábitat` + desalojo confirmado), envío masivo seguro al hábitat con revisión individual de Shinies/Perfectos sobrantes, requisitos exactos de evolución en tarjetas de Zona de Cría (con alerta ámbar si falta objeto evolutivo) y las Zonas de Cría dedicadas `public/breeding/normal.webp` y `public/breeding/volador.webp` (`6/18` completadas: `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`).

### Objetivos Propuestos a Debatir con Carlos antes del `"procede"`
1. **Candidato principal (diferido del Paso 62):** **Visitantes Especiales / Tarjeta Diaria** (arquetipos especiales de alto perfil o eventos diarios en el Safari, manteniendo equilibrio económico y estética HGSS) **o** cualquier prioridad nueva de gameplay/UX que Carlos prefiera abordar primero.
2. **Micro-lote de Arte SoulSilver (solo tras `lint`, `vitest` y `build` en verde):**
   Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
   1. **`public/breeding/veneno.webp`** (Zona de Cría dedicada Veneno, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
   2. Si responde bien y hay capacidad, **`public/breeding/tierra.webp`** (Zona de Cría dedicada Tierra, `480×160` WebP).
      *(Registrar límites en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

### Reglas y Validación
- No cambiar `saveVersion: 2` salvo necesidad justificada y acordada.
- No escribir ni modificar código antes de consensuar el alcance y los casos extremos con Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
