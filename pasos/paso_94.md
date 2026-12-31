# Paso 94.0 — Retadores Diarios en Combate

* **Estado:** Pendiente
* **Rama prevista:** `paso-94` (desde `main`)
* **Nivel de Complejidad:** Media-Alta (motor puro diario con fecha local `YYYY-MM-DD`, generador determinista de equipos difíciles escalados a la Liga, cálculo inteligente de recompensas de Pokédex/parejas/objetos sin romper progresión, persistencia `saveVersion: 2` y UI prioritaria en `Mundo → Combatir` con aviso estilo huevos)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Claude Opus 5.5** (equilibrio entre motor puro determinista de retos/recompensas y UI HGSS sin fricción en `BattleView` y `NavBar`)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.94.0`)
PKFary (`v0.94.0`, `saveVersion: 2`, tras adelantar el Paso 95.0 de abastecimiento 1:1, popup de naturaleza y tope offline `24 h`) cuenta con un sistema completo de Liga Regional en `Mundo → Combatir` (`src/engine/leagueEngine.ts`, `src/data/league.ts`, `src/views/BattleView.tsx`, `src/components/BattleArenaScene.tsx`) y un simulador 2D determinista con 4 climas y 45 habilidades activas (`src/engine/battleEngine.ts`, `battleWeather.ts`, `battleAbilities.ts`).

### Objetivos y Reglas Cerradas con Carlos para el Paso 94.0
1. **Motor Puro de Retadores Diarios (`src/engine/dailyChallengeEngine.ts` + `src/types/index.ts`):**
   - **Frecuencia y reset:** `1` reto diario por fecha local `YYYY-MM-DD` (persistido en un campo opcional de `SaveState`, retrocompatible con `saveVersion: 2` y Firestore).
   - **Desbloqueo:** se activa únicamente **tras ganar la 1.ª medalla** (total de medallas ≥ `1`) y fuera del tutorial.
   - **Dificultad:** equipo rival difícil de ganar, escalado **un escalón por encima** del progreso actual de Liga del jugador (con variedad de categorías, incluyendo retos **Élite** puntuales).
   - **1 único intento diario:**
     - El jugador puede **Aceptar** (combatir) o **Rechazar** (desaparece hasta el día siguiente).
     - Si **pierde** el combate (o se retira), **no hay reintento**: el retador se marcha hasta el día siguiente.
     - No debe interrumpir ni reiniciar una racha activa de Gimnasio o Alto Mando (solo se permite lanzarlo cuando no haya un gauntlet a medias, o bien sin afectar al gauntlet en curso).
2. **Sistema de Recompensas Jugosas (Blindado contra *exploits* y atajos):**
   - **Especies de regalo:**
     - Priorizar especies que le falten al jugador en `discoveredSpeciesIds` dentro de las **regiones ya desbloqueadas**, o bien un ejemplar del **género faltante** para completar una pareja de cría existente.
     - **Prohibición estricta:** **NUNCA Legendarios ni Ditto**, y **NUNCA especies de regiones aún bloqueadas**.
   - **Objetos evolutivos:** piedras/objetos evolutivos de la tienda (priorizando los que el jugador aún no tenga o necesite).
   - **Objetos especiales (`Lazo Destino`, `Piedra Eterna`, `Huevo Suerte`, `Amuleto Oval`, `Campana Alivio`…):** **únicamente en retos de categoría Élite con una probabilidad del `1 %`**, para no trivializar la Tienda Especial.
   - **Respaldo limpio:** si el jugador ya tiene todas las especies no-legendarias de sus regiones desbloqueadas y parejas completas, otorgar recompensa jugosa alternativa (`PE` + `₽` y/o `Menta de Naturaleza`).
3. **UI Prioritaria y Aviso en `Mundo → Combatir` (`BattleView.tsx`, `NavBar.tsx`, `WorldView.tsx`):**
   - Mostrar un **aviso visual** (estilo indicador de atención/huevos) en `Mundo` / subpestaña `Combatir` mientras exista un Retador Diario pendiente de aceptar o rechazar hoy.
   - En `BattleView.tsx`, colocar la tarjeta del Retador Diario **arriba como combate prioritario** mostrando arquetipo/categoría (Normal / Élite), vista previa de su equipo, resumen de la recompensa potencial y botones claros **Aceptar combate** / **Rechazar** (con confirmación breve al rechazar).
   - Popup de victoria mostrando exactamente la recompensa obtenida (sprite + género si es Pokémon regalado enviado al PC, icono de objeto, `₽`/`PE`).
   - Actualizar también `src/data/helpGuide.ts` con la sección de Retadores Diarios.
4. **Cobertura Vitest (`tests/engine/dailyChallengeEngine.test.ts`):**
   - Desbloqueo tras 1.ª medalla, reset por fecha `YYYY-MM-DD`, 1 único intento (rechazo y derrota consumen el día), exclusión absoluta de Legendarios/Ditto/regiones bloqueadas, probabilidad `1 %` de objetos especiales solo en retos Élite y entrega atómica de recompensas.

### Criterios de Aceptación y Sanity Check
* `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
