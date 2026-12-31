# Paso 94.0 — Retadores Diarios en Combate

* **Estado:** Implementado (Congelado en `v0.95.0`)
* **Rama ejecutada:** `paso-94` (fusionada en `main`)
* **Nivel de Complejidad:** Media-Alta
* **Modelo de IA Utilizado:** Gemini 4 Neon

---

## Resumen de Implementación y Decisiones Cerradas

1. **Motor Puro de Retadores Diarios (`src/engine/dailyChallengeEngine.ts`, `src/types/battle.ts`, `src/types/index.ts`, `src/engine/leagueEngine.ts`):**
   - Campo opcional `dailyChallenge?: DailyChallengeState` en `SaveState` (`saveVersion: 2`), desbloqueado con `>= 1` medalla y fuera del tutorial, con reset por fecha local `YYYY-MM-DD`.
   - Generador determinista de equipos difíciles escalados por encima del progreso actual de Liga (`3→6` Pokémon, IVs, EVs, nivel de movimientos y `aiDifficulty`), con `DAILY_ELITE_CHANCE = 0.20` (`20 %` retos Élite).
   - **Anti-*save-scumming*:** `startDailyChallengeBattle` persiste inmediatamente `status = 'in_progress'`; recargar/cerrar a mitad dispara `closeAbandonedDailyChallengeOnBoot` marcando `'lost'`. Aplica daño/KO normal de PS y bloquea aceptar con `activeGauntlet` activo.
   - **Recompensas blindadas:** líneas evolutivas nuevas (etapa base/salvaje de regiones desbloqueadas, nunca Legendarios ni Ditto), género contrario faltante para pareja, objetos evolutivos, Menta/botín extra de respaldo, y objetos especiales de cría exclusivos de Élite al `5 %` (`0,20 × 0,05 = 1 %` total global).
2. **UI Prioritaria, Avisos y Ayuda (`src/store/gameStore.ts`, `src/components/NavBar.tsx`, `src/App.tsx`, `src/views/BattleView.tsx`, `src/components/BattleArenaScene.tsx`, `src/data/helpGuide.ts`):**
   - Punto ámbar de aviso en `Mundo` y en la subpestaña `Combatir` mientras exista un reto diario `pending`.
   - Tarjeta prioritaria en `BattleView.tsx` (Normal / `★ Retador Élite`), confirmación de rechazo y recuadro de premio en el modal de victoria de `BattleArenaScene.tsx`.
3. **Cobertura Vitest y Sanity Check:**
   - Nueva suite `tests/engine/dailyChallengeEngine.test.ts` (4 tests).
   - `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (`34` suites / `235` tests en verde) y `npm.cmd run build` (`tsc -b && vite build` PWA 78 entradas en verde).
