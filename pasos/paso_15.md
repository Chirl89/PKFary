# Paso 15.0 — Desbloqueo de Hábitats por Cantidad, Capacidad Inicial 6 y Mejoras Uniformes (Nv. 1→10)

* **Estado:** Implementado (`v0.16.0`, fusionado en `main` y congelado)
* **Complejidad:** Baja-Media (Motor económico/hábitats + UI + Tests)
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo
Eliminar la hostilidad de los precios heredados por tipo (`600 ₽ → 90.000 ₽`, `396.200 ₽` totales) aplicando un modelo híbrido **B + A**:
1. **Desbloqueo libre por cantidad:** El jugador elige en qué orden desbloquear los 17 hábitats restantes (Bicho sigue siendo gratuito inicial). El precio depende exclusivamente de **cuántos hábitats ya estén desbloqueados**, sin penalizar tipos como Dragón, Hada o Fantasma.
2. **Capacidad inicial compacta (`6` plazas en Nv. 1 → `100` en Nv. 10):** Todos los hábitats nuevos arrancan con `6` plazas en Nv. 1 y escalan suavemente hasta `100` plazas en Nv. 10 (`[6, 12, 20, 30, 42, 55, 68, 80, 90, 100]`).
3. **Curva de mejoras uniforme y calibrada:** Desacoplar `getHabitatUpgradeCost()` del antiguo `config.cost * 0.6` y usar una tabla uniforme (`250 ₽` Nv.1→2 hasta `8.000 ₽` Nv.9→10) coherente con la economía por capturas de visitantes.

---

## 2. Tablas Calibradas
* **Costes de desbloqueo (`HABITAT_UNLOCK_COSTS`, 2.º → 18.º hábitat):**
  `200, 320, 480, 700, 950, 1.250, 1.600, 2.000, 2.500, 3.100, 3.800, 4.600, 5.600, 6.800, 8.200, 9.800, 12.000 ₽` (total `63.900 ₽`, vs. `396.200 ₽` anteriores).
* **Capacidad por nivel (`HABITAT_CAPACITY_BY_LEVEL`, Nv. 1 → 10):**
  `6, 12, 20, 30, 42, 55, 68, 80, 90, 100`.
* **Costes de mejora (`HABITAT_UPGRADE_COSTS`, Nv. 1→2 hasta Nv. 9→10):**
  `250, 450, 750, 1.200, 1.850, 2.800, 4.100, 5.800, 8.000 ₽` (total `25.200 ₽` por hábitat al máximo).

---

## 3. Compatibilidad con Partidas Existentes (`saveVersion: 1`)
* `createInitialSaveState()` inicializa todos los hábitats en `capacity: 6` (`HABITAT_CAPACITY_BY_LEVEL[0]`).
* Al desbloquear un hábitat bloqueado (incluso en partidas antiguas que guardasen `capacity: 12` en hábitats bloqueados), `unlockHabitat()` fija `capacity: getHabitatCapacityForLevel(level)` (`6` en Nv. 1).
* `syncHabitatCapacitiesToCurve()` sincroniza **en ambos sentidos** (`h.capacity !== expectedCap`) cualquier partida existente a la curva oficial (`6 → 100`). Si algún hábitat tenía alojados más Pokémon que la nueva capacidad, los excedentes se devuelven de forma segura al PC (`location: 'pc', habitatId: null`) sin perder ningún ejemplar.

---

## 4. Archivos Tocados
* `src/engine/constants.ts`
* `src/engine/habitatEngine.ts`
* `src/persistence/localSaveRepository.ts`
* `src/views/HabitatsView.tsx`
* `tests/engine/pokemonFactoryAndHabitats.test.ts`
* `tests/store/gameStore.test.ts`
