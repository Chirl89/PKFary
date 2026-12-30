# Paso 82.0 — Liga Regional (Gimnasios + Alto Mando), Recuperación por Vida Perdida y Revanchas *(CONGELADO — Implementado en v0.83.0)*

* **Estado:** Implementado y fusionado en `main` (`v0.83.0`)
* **Rama ejecutada:** `paso-82` (eliminada tras merge a `main`)
* **Nivel de Complejidad:** Alta (persistencia de progreso de Liga por región en `SaveState`, gauntlets de Gimnasios sin curar ni cambiar equipo, rutas de transición, desbloqueo regional por victoria ante Alto Mando + migración segura de partidas existentes, recuperación pasiva offline por vida perdida `10 % = 6 min` / `KO = 60 min`, Revanchas al 100 % Pokédex regional y recompensas `₽`/`PE`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5 / Claude Sonnet 5.5** (Opus para el motor puro `leagueEngine.ts` + recuperación pasiva determinista y migración segura; Sonnet para la UI HGSS en `BattleView.tsx` y `TeamView.tsx`)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.82.0` (`main`, `eslint` 0/0, `vitest` 25 suites / 184 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* **Paso 79.0 (`v0.80.0`):** catálogo completo en `src/data/league.ts` (`9` Ligas Regionales con `introTrainers`, `8` Gimnasios con `preTrainers` + Líder de `6` Pokémon + `routeCheckpointAfter`, `4` Alto Mando + Campeón de `6` Pokémon y configuración `rematch*`).
* **Paso 80.0 (`v0.81.0`):** Zona de Entrenamiento `6 + 2`, exclusividad Equipo/Entrenamiento/Cría y 4 movimientos editables.
* **Paso 81.0 (`v0.82.0`):** motor puro determinista `src/engine/battleEngine.ts` (con contrato `initialHpByUid` de entrada y `BattleOutcome.playerResults` con `hpRemaining` / `fainted` de salida), Arena 2D HGSS a pantalla completa adaptativa (`src/components/BattleArenaScene.tsx` + `src/components/battleArenaVfx.ts`) y `src/views/BattleView.tsx` mostrando la progresión secuencial en memoria local.

### Objetivos del Paso 82.0
1. **Persistencia de Liga Regional en `SaveState` (`saveVersion: 2` retrocompatible) y Motor Puro (`src/engine/leagueEngine.ts`):**
   - Almacenar el progreso persistente de Liga por región:
     - Entrenadores introductorios vencidos.
     - Medallas / Gimnasios completados (`1..8`), progreso de `routeCheckpointAfter` entre gimnasios y estado del gauntlet en curso (sin curar ni cambiar equipo entre entrenadores previos y el Líder; con opción de abandonar).
     - Reto del Alto Mando + Campeón (`5` combates seguidos sin cambiar/entrenar equipo, permitiendo curar entre combates y abandonar) y estado de **Revanchas** desbloqueadas al alcanzar el 100 % de la Pokédex de esa región.
   - **Desbloqueo de la siguiente región:** pasar a desbloquear la siguiente región al vencer al Alto Mando + Campeón de la región anterior (con migración segura para partidas que ya tuvieran regiones desbloqueadas por Pokédex 100 % para no bloquear nada que ya tenían abierto).
   - **Recompensas reales:** otorgar `₽` y `PE` definidos en `league.ts` al vencer entrenadores previos, rutas, Líderes de Gimnasio, Alto Mando, Campeón y Revanchas (con trazabilidad en el store y cloud sync reactivo).
2. **Recuperación Pasiva por Vida Perdida (`src/engine/battleEngine.ts` / `leagueEngine.ts` / `simulationEngine.ts`):**
   - Persistir en `PokemonInstance` el daño actual (`battleCurrentHp?` / `battleRecoveryProgress?` o equivalente retrocompatible `saveVersion: 2`).
   - Al terminar un combate real de Liga, aplicar `outcome.playerResults` sobre los Pokémon del Equipo:
     - **`10 %` de PS máx. recuperados cada `6 min`** (`360 s`, invariante a saltos offline `dt` dentro de `simulateTick`).
     - Un Pokémon **herido (`> 0 PS`) puede combatir** entrando con su PS actual (`initialHpByUid`).
     - Un Pokémon **`KO` (`0 PS`) queda bloqueado** para combatir hasta completar su recuperación (`60 min` / `3600 s` hasta 100 %, o regla exacta que se acuerde con Carlos en planificación).
   - Mostrar las barras de PS reales y estado `KO / Recuperando` en `TeamView.tsx` y `BattleView.tsx`.
3. **UI Completa de Liga Regional en `Mundo → Combatir` (`src/views/BattleView.tsx`):**
   - Selector de región desbloqueada, medallero regional (`8` medallas), vista secuencial del reto actual (entrenadores previos + Líder o ruta de transición o Alto Mando/Campeón), encadenado real con `initialHpByUid`, botón de abandonar gauntlet y acceso a **Revanchas del Alto Mando** al completar el 100 % de la Pokédex regional.
4. **Tests Vitest (`tests/engine/leagueEngine.test.ts`):**
   - Progresión persistente de intro → Gimnasios (gauntlet sin curar) → rutas → Alto Mando/Campeón → desbloqueo regional.
   - Recuperación pasiva offline (`10 % = 6 min`, herido combatible, `KO = 60 min` bloqueado).
   - Recompensas `₽`/`PE`, Revanchas al 100 % Pokédex y retrocompatibilidad `saveVersion: 2`.
   - Verificar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

### Reglas de Gobierno
- Respetar el protocolo `"procede"`: presentar el diseño de `LeagueProgressState`, la regla exacta de desbloqueo regional (incluyendo migración de partidas existentes), la mecánica de recuperación de `KO` vs herido y posibles *edge cases* (ej. qué pasa si todos quedan `KO` a mitad de un Gimnasio) antes de crear la rama `paso-82`.
