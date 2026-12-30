# Paso 83.0 — Hub Central de Hábitats, Mapa Limpio, Ficha de Entrenador y Visitas en `₽`

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-83` (desde `main` `v0.83.0`)
* **Nivel de Complejidad:** Media (refactorización de navegación y vistas en `HabitatsView`, `HabitatScene`, `SafariHeader` y nuevo modal `TrainerCardModal`, sin romper `saveVersion: 2` ni la ergonomía táctil iOS)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (desarrollo frontend React + Tailwind HGSS, responsive iOS/PC y componentes modales).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.83.0` (`main`, `eslint` 0/0, `vitest` 26 suites / 193 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* El arco de **Entrenamiento + Combate Arena 2D + Liga Regional** (Pasos `78.0` → `82.0`) está 100 % completado.
* Carlos abre un nuevo arco de **UX Cero-Scroll + Combate 2D Espectacular + Arenas Temáticas** (Pasos `83.0` → `86.0`), comenzando por este Paso 83.0.

### Decisiones de Diseño Ya Aprobadas por Carlos
1. **Hub Central de Hábitats como pantalla de inicio y vista raíz de `Hábitats`:**
   - Al abrir la app y al pulsar la pestaña `Hábitats` en `NavBar`, se abre directamente la vista **Hub Central de los 18 Hábitats** (cuadrícula `3×6` compacta en móvil, `6×3` o `3×6` en PC, sin scroll en iOS).
   - Al tocar un hábitat desbloqueado se entra a su vista de detalle (con botón `← Hábitats` + `◀`/`▶` para navegar entre hábitats sin modal redundante). Al tocar un hábitat bloqueado se ofrece desbloquearlo igual que antes.
   - **Contenido de cada tarjeta desbloqueada en el Hub (SIN mostrar `Nv.X`):**
     - Cabecera: `TypeIcon` oficial + nombre del tipo + badge `⚠️` si alguna zona de cría de ese hábitat requiere atención.
     - Ocupación visual: barra fina de ocupación + `X/Y` (coloreada si lleno/activo/vacío).
     - **Zona de cría visual (fila fija de altura uniforme):**
       - En móvil (`< sm`): hasta **3 mini-sprites** (`~22×22 px`, estilo *stack* compacto) de especies criando activamente en ese hábitat + pill `+N` si hay más de 3 (en PC hasta `5–6` + `+N`).
       - Prioridad de los sprites mostrados: primero los que tienen `⚠️` alerta, luego los que tienen huevo incubando, luego el resto.
       - Si no hay especies criando, mostrar un indicador discreto (`0/N cría`) manteniendo la misma altura de tarjeta en las 18 celdas.
   - Mantener los botones de reordenación (`habitatOrder`) y filtro (`Todos` / `Activos`) integrados limpiamente en la cabecera del Hub.
2. **Eliminación definitiva del cartel `"Ruta sin Pokémon exhibidos"`:**
   - En `HabitatScene.tsx`, eliminar el overlay/cartel central marrón que tapaba el mapa SoulSilver cuando un hábitat está en `0/X`. El mapa debe verse limpio en todo momento; la tarjeta `Ocupación 0 / X` justo debajo ya informa y permite añadir Pokémon.
3. **Pastilla de dinero (`₽`) táctil → Visitantes (manteniendo 4 botones en cabecera):**
   - En `SafariHeader.tsx`, convertir el bloque de dinero (`₽`) en un botón táctil accesible que abra `VisitorReportModal` (conservando el puntito verde de novedades cuando haya nuevas visitas sin leer).
   - Esto libera el hueco del antiguo botón `Ticket` para mantener exactamente **4 botones amplios** del tamaño actual en iOS: **`[Entrenador] [Cría] [PC] [Ajustes]`**.
4. **Ficha de Entrenador (`TrainerCardModal` estilo HGSS):**
   - Nuevo icono pixel-art de Entrenador (carita/gorra HGSS en `PixelIcons.tsx`) situado a la izquierda del icono del huevo (`Cría`) en `SafariHeader`.
   - Al pulsar abre `TrainerCardModal` (`z-[75]` o coherente con el resto de modales) con:
     - Resumen global del entrenador/Safari (especies descubiertas en SafariDex, capturas/ejemplares, Shinies, Perfectos, hábitats abiertos, medallas totales, etc.).
     - **Estuche / Medallero de Liga** con todas las regiones y sus 8 medallas + estado del Alto Mando (preparando el terreno para retirar el bloque gigante de medallas de `BattleView` en el Paso 84.0).

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar visualmente en móvil (`375–390 px`) y PC que el Hub `3×6` y la cabecera de 4 botones + `₽` clicable caben sin desbordamiento ni scroll innecesario.
