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

### Objetivos del Paso 84.0
1. **`Mundo → Explorar` (`src/views/ExpeditionView.tsx`):**
   - Eliminar el título `"Expediciones por Región y Zona"`, el texto descriptivo (que además mencionaba el antiguo desbloqueo por 100 % regional), el carrusel horizontal con scrollbar de regiones y la caja dorada gigante de progreso regional.
   - Sustituir toda esa cabecera por una **única fila superior compacta**:
     - Izquierda: botón selector de región (abre modal/desplegable limpio de las 9 regiones) mostrando emblema + nombre + `(capturados/totales)`, p. ej. `Kanto (37/151) ▼`.
     - Derecha: pill compacto de pases gratuitos (`🎟️ 6/6`).
   - Mostrar las **8 zonas/rutas de la región en cuadrícula de 2 columnas** (`grid-cols-2`, coherente con el resto del juego) con tarjetas compactas y legibles (icono de terreno, nombre, `✓ 100%` o `Capt. X/Y`, y coste `₽`) para que entren de golpe sin scroll.
2. **`Mundo → Combatir` (`src/views/BattleView.tsx`):**
   - Retirar la caja dorada gigante de `Liga Añil`, texto explicativo, los 9 botones de región en 2 filas y el medallero de 8 medallas (que ya vive en la **Ficha de Entrenador** del Paso 83.0).
   - Sustituir la parte superior por:
     - **Una fila compacta de selector de región** (mismo patrón que `Explorar`, p. ej. `[⚔️ Kanto · 0/8 ▼]`) + banner de reto activo solo cuando haya uno en curso.
     - **Tira horizontal ultra-compacta de `Tu Equipo`** (mini-sprites con barra fina de PS / indicador `KO` en 1 sola línea clicable hacia `Equipo`, en lugar de la caja vertical actual).
   - Dejar el **Gimnasio / Ruta / Alto Mando activo** visible en primer plano **sin necesidad de scroll**.

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar en móvil (`390×844`) y PC que tanto las rutas de `Explorar` como el combate activo de `Combatir` aparecen inmediatamente sin scroll.
