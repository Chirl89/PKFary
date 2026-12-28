# Paso 59.0 — Vista Global de Zonas de Cría (Opción A en Hábitats) (+ micro-lote arte)

* **Estado:** Implementado y congelado en `main` (`v0.60.0` — `eslint` 0/0, `vitest` 140/140, `tsc -b && vite build` PWA 77 entradas; micro-lote `fuego_lv10` 10/10 y `breeding/bicho.webp` completados)
* **Rama prevista:** `paso-59` (desde `main` `v0.59.0`)
* **Nivel de Complejidad:** Baja-Media (helper puro de ordenación global en `src/engine/`, extracción de tarjeta compartida `BreedingZoneCard`, nueva sub-vista `AllBreedingZonesPanel` integrada en `HabitatsView` manteniendo 4 pestañas en `NavBar`, tests Vitest + micro-lote de arte SoulSilver)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.59.0` (`main`, `eslint` 0/0, `vitest` 139/139, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Carlos ha pedido añadir (sin eliminar la vista actual por hábitat) una **Vista Global de todas las Zonas de Cría** accesible directamente desde **`Hábitats`** (**Opción A**, manteniendo intactas las 4 pestañas principales en `NavBar.tsx`), para revisar y atender todas las zonas de cría de un solo vistazo sin recorrer hábitat por hábitat.

---

### Alcance Funcional y Técnico

1. **Helper puro de ordenación global (`src/engine/breedingEngine.ts` + export en `src/engine/index.ts`):**
   - Añadir `getOrderedGlobalBreedingZones(state: SaveState)` que recorra **solo los hábitats desbloqueados** en el orden personalizado del jugador (`getOrderedUnlockedHabitatIds(state)`) y recopile cada `(habitatId, zone, zoneIndex, status: BreedingZoneStatus)`.
   - Ordenación determinista en **3 bloques**:
     1. **Requieren atención** (`zone.groupId !== null && status.requiresAttention`) — ordenadas por el orden de hábitats (`habitatOrderIndex`) y luego por `zoneIndex`.
     2. **Ocupadas sin atención** (`zone.groupId !== null && !status.requiresAttention`) — mismo orden (`habitatOrderIndex`, `zoneIndex`).
     3. **Vacías** (`zone.groupId === null`) — al final, mismo orden (`habitatOrderIndex`, `zoneIndex`).

2. **Tarjeta compartida (`src/components/BreedingZoneCard.tsx`):**
   - Extraer la tarjeta de zona ocupada de `src/components/HabitatBreedingPanel.tsx` para evitar duplicación de badges, barras de afinidad/cría/incubación, `ItemIcon` de objetos equipados, avisos `⚠️` y previews evolutivos.
   - Soportar prop opcional `showHabitatBadge?: boolean` que renderice el **simbolito de tipo del hábitat** (`<TypeIcon type={HABITAT_MAP[habitatId].type} ... />` con `title` del hábitat) en una esquina/cabecera limpia de la tarjeta.

3. **Vista Global de Zonas de Cría (`src/components/AllBreedingZonesPanel.tsx`):**
   - Muestra resumen rápido en cabecera (`⚠️ N con atención · M activas · K vacías`) y filtros rápidos opcionales (`Todas`, `⚠️ Atención`, `Activas`, `Vacías`), arrancando siempre en `Todas` con el orden de 3 bloques.
   - **Tarjetas ocupadas:** usan `BreedingZoneCard` con `showHabitatBadge={true}`. Al pulsar una tarjeta, se abre `BreedingZoneDetail` **manteniendo el contexto de la Vista Global**, de forma que al pulsar `← Volver` el usuario regrese a la Vista Global para despachar las `⚠️` en cadena.
   - **Tarjetas vacías (al final):** renderizado compacto (1 línea / botón táctil `≥ 44px` con `TypeIcon` del hábitat + nombre/número de zona `#X · Vacía` + `+ Asignar del PC`) para evitar scroll excesivo cuando haya decenas de huecos libres. Al pulsar, abre el modal de asignación de especies compatibles del PC filtrado a ese `habitatId`, permaneciendo en la Vista Global.

4. **Integración Opción A en `src/views/HabitatsView.tsx`:**
   - Mantener intacto `NavBar.tsx` (4 pestañas principales).
   - Añadir acceso directo `🧬 Todas las Zonas` (con contador `⚠️ N` cuando `totalBreedingAttention > 0`):
     - En **PC (`lg+`)**: botón destacado en la parte superior del panel lateral `2×9` (al pulsar, el área principal muestra `AllBreedingZonesPanel`; al pulsar cualquier hábitat del `2×9`, vuelve al hábitat seleccionado).
     - En **móvil/tablet (`< lg`)**: botón compacto accesible en la barra rápida superior de `HabitatsView` (y/o cabecera del selector) para alternar en 1 toque entre el hábitat actual y la Vista Global, con estética HGSS coherente con el Paso 53 y 58.

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Siguiendo la cola continua de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, 1 llamada por imagen, sin reintentos ante `503`/`429` y sin bloquear el paso):
1. **`public/habitats/fuego_lv10.webp`** (*Santuario del Volcán*, `768×384`, `~180–196` casillas `> 164` de `lv9`) → cierra **Fuego `10/10`**.
2. Si `fuego_lv10` sale bien y hay capacidad, iniciar la cola de **17 Zonas de Cría dedicadas (`480×160` WebP)** con **`public/breeding/bicho.webp`** (plantilla validada de `public/breeding/fuego.webp`).

---

### Reglas y Validación
- No cambiar `saveVersion: 2`.
- Añadir tests unitarios en `tests/engine/breedingEngine.test.ts` verificando `getOrderedGlobalBreedingZones(state)`:
  - Agrupación estricta en 3 bloques (`atención` → `activas sin atención` → `vacías`).
  - Respeto estricto al orden personalizado de hábitats (`state.habitatOrder`) y desempate por índice de zona dentro de cada hábitat.
  - Exclusión de hábitats bloqueados.
- Validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
