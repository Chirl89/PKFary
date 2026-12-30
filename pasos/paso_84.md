# Paso 84.0 — Rediseño Cero-Scroll de `Mundo` (`Explorar` en 2 Cols y `Combatir` Directo)

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-84` (desde `main` `v0.84.0`)
* **Nivel de Complejidad:** Baja-Media (refactorización de maquetación responsive en `ExpeditionView.tsx` y `BattleView.tsx`, sin cambios en motor ni en `saveVersion: 2`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (desarrollo frontend React + Tailwind HGSS y ergonomía móvil cero-scroll).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.84.0` (`main`, `eslint` 0/0, `vitest` 26 suites / 193 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* En el Paso 83.0 se implementó el Hub Central de Hábitats, la limpieza del mapa vacío, el acceso a Visitantes desde el saldo `₽` y la **Ficha de Entrenador (`TrainerCardModal`)** que ya contiene el **Estuche de Medallas de Liga** de las 9 regiones.
* Ahora toca eliminar el ruido y el scroll innecesario en las vistas principales de **`Mundo`** (`Explorar` y `Combatir`) para que la acción principal quede visible de inmediato sin hacer scroll en móvil (`390×844`) ni en PC.

### Objetivos del Paso 84.0 (Decisiones cerradas con Carlos)
1. **Selector de Región en Popup Compartido (`src/components/RegionSelectorModal.tsx`):**
   - Botón compacto en la cabecera de ambas vistas (`[Emblema Kanto · 37/151 ▼]` en `Explorar`; `[Emblema Kanto · 0/8 ▼]` en `Combatir`).
   - Al pulsarlo abre un modal HGSS (`data-focus-scope="modal"` + `data-modal-close`, compatible con Gamepad ROG Ally X) con las 9 regiones mostrando progreso (`X/Y especies` en `Explorar`, `X/8 medallas` + `♛` en `Combatir`).
   - Al pulsar una región bloqueada (`🔒`), se muestra dentro del propio popup un aviso claro con la razón del bloqueo (`getRegionLockReason`: superar el Alto Mando de la región anterior) sin salir de la región activa.
2. **`Mundo → Explorar` (`src/views/ExpeditionView.tsx`):**
   - Eliminar el título `"Expediciones por Región y Zona"`, el texto descriptivo obsoleto, el carrusel horizontal con scrollbar y la caja dorada gigante de progreso regional.
   - Fila superior única: izquierda botón selector de región (`Kanto · 37/151 ▼`), derecha botón pill `🎟️ X/6` que al pulsarse abre un **menú flotante (popover)** con el tiempo restante para el siguiente pase (`+1 en Xh Ym` o estado al máximo).
   - **8 zonas/rutas en cuadrícula `grid-cols-2`:** tarjeta compacta de 2 líneas:
     - Línea 1: `ExpeditionZoneIcon` (`20px`) + nombre `truncate` + `🔒`/`✓`/`♛`.
     - Línea 2: `Capt. X/Y` a la izquierda + coste `₽` en ámbar a la derecha (`Vistos` se consulta en `ExpeditionDetailModal`).
3. **`Mundo → Combatir` (`src/views/BattleView.tsx`):**
   - Retirar la caja dorada gigante de `Liga Añil`, texto explicativo, los 9 botones de región y el medallero de 8 medallas (ya en `TrainerCardModal`).
   - Fila superior única con el botón selector de región (`Kanto · 0/8 ▼`) + banner de reto activo solo cuando haya uno en curso.
   - **Tira horizontal ultra-compacta de `Tu Equipo`:** `grid-cols-6 gap-1` en 1 sola línea (mini-sprite + barra fina de PS + indicador `KO`) clicable hacia `Equipo` (aviso compacto si está vacío).
   - **Tarjetas compactas de todos los entrenadores del reto:** se mantienen todos visibles pero reducidos a 2 líneas — Línea 1 (`#idx Nombre` + `Líder`/`Campeón` + estado `Siguiente`/`Vencido ✓`/`En espera`, sin título largo ni recompensas que ya salen al ganar) y Línea 2 (fila de **solo sprites** `28px` con `title={sp.name}`). Limpiar además el texto duplicado `"Medalla Medalla ..."`.
   - Botón principal `Combatir contra [Entrenador] (Nv. 50)` visible de inmediato sin scroll.

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar en móvil (`390×844`) y PC que tanto las rutas de `Explorar` como el combate activo de `Combatir` aparecen inmediatamente sin scroll.
