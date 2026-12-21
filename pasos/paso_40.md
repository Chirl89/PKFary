# Paso 40.0 — Nueva Partida (Inicial de Kanto + Ditto), IVs ~100 y Rebalanceo de Costes de Hábitats

* **Estado:** Implementado y congelado (`v0.41.0`)
* **Complejidad:** Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Rama:** `paso-40` (fusionada en `main` y eliminada)

---

## 1. Objetivo
Sustituir el arranque fijo en el *Claro de los Insectos* por un flujo completo de **Nueva Partida** con elección de inicial de Kanto (`Bulbasaur`, `Charmander` o `Squirtle`) + **Ditto** acompañante con IVs aleatorios razonables (media `~100`) y el hábitat del tipo elegido desbloqueado, además de **rebalancear los costes de hábitats** para que primero se desbloqueen las 18 áreas y después se suban de nivel según necesidad.

## 2. Decisiones Técnicas Consolidadas
1. **Selector de Inicial y flujo Nueva Partida (`src/components/NewGameStarterModal.tsx`, `src/components/SettingsModal.tsx`, `src/App.tsx`, `src/store/gameStore.ts`, `src/persistence/localSaveRepository.ts`):**
   * `KANTO_STARTER_CHOICES` (`#1 Bulbasaur → planta`, `#4 Charmander → fuego`, `#7 Squirtle → agua`), `createInitialSaveState(starterHabitatId?)` y `createStarterSaveState(starterSpeciesId, rng?)`.
   * El inicial y `Ditto (#132)` nacen a **Nv. 5 protegidos en el PC (`location: 'pc'`)** para evitar que visitantes capturen el inicial antes de poder criarlo.
   * En arranque limpio sin `localStorage` (`needsStarterSelection: true`) se abre automáticamente el modal con acceso secundario a Firebase Cloud Sync para jugadores que regresan desde otro dispositivo; desde Ajustes (`✨ Nueva partida`) el selector permite cancelar sin borrar la partida actual hasta confirmar.
   * `HabitatsView.tsx` selecciona dinámicamente el primer hábitat desbloqueado en lugar de hardcodear `'bicho'`.
2. **IVs iniciales razonables (`src/engine/pokemonFactory.ts`, `src/engine/constants.ts`):**
   * `rollReasonableStarterIvs(rng)` genera 6 stats en `[4, 30]` con suma total acotada en `[88, 112]` (media `~100`), impidiendo `6×31` y `6×1` mediante *rejection sampling* con fallback determinista.
3. **Rebalanceo de costes de hábitats (`src/engine/constants.ts`):**
   * `HABITAT_UNLOCK_COSTS` (`2.º → 18.º`): `500 → 15.500 ₽` (`97.250 ₽` totales).
   * `HABITAT_UPGRADE_COSTS` (`Nv. 1→2` hasta `Nv. 9→10`): `18.000 → 400.000 ₽`, garantizando que incluso el 18.º hábitat (`15.500 ₽`) sea más barato que la 1.ª mejora de nivel (`18.000 ₽`).

## 3. Validación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 95/95 tests Vitest en verde (14 suites), incluyendo test estadístico de `4.000` muestras para `rollReasonableStarterIvs` y cobertura completa de `startNewGame` / `createStarterSaveState`.
* `npm.cmd run build`: `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
