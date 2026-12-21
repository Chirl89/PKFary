# Paso 21.0 — Zona de Cría Móvil Minimalista, Exclusión de Hábitats y Avisos de Seguridad

* **Estado:** Congelado (Implementado en `v0.22.0`)
* **Complejidad:** Baja–Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Fecha de cierre:** `2026-12-21`

---

## 1. Objetivo
Optimizar la ergonomía móvil de la **Zona de Cría** (`PcHubView`), limpiar el ruido de Pokémon alojados en hábitats tanto en el listado global como dentro de la ficha de especie (`SpeciesDetailSheet`), y proteger al jugador con avisos claros al alojar en hábitat o soltar su último ejemplar o el último de un género.

---

## 2. Decisiones Técnicas y Cambios Realizados
1. **Motor de avisos (`src/engine/habitatEngine.ts`):**
   - Añadida `getPokemonExposureWarning(state, pokemonUid, action)` (`'last_pokemon' | 'last_of_gender'`), excluyendo Legendarios inmunes y movimientos entre hábitats.
2. **Zona de Cría responsive (`src/views/PcHubView.tsx`):**
   - Filtros compactos en móvil (`grid-cols-2` + chips horizontales deslizables) y cuadrícula minimalista de 2 columnas en `< sm`, conservando intactas las tarjetas completas en `sm:`/`lg:`.
   - Ocultación automática de especies que solo tienen Pokémon en hábitats (`breeders === 0`, `backlog === 0`, `eggs === 0`, `pendingEvo === 0`).
3. **Ficha de especie y Hábitats (`src/components/SpeciesDetailSheet.tsx`, `src/views/HabitatsView.tsx`):**
   - Listado principal estrictamente limitado a **En Reserva** (`pc` / `evaluation`), moviendo los ejemplares en hábitats a un acordeón colapsado por defecto al final (`▸ En hábitats (N)`).
   - Badges `⚠️ Último Pokémon` / `⚠️ Último ♂/♀ (sin cría)` y confirmación inline antes de enviar a hábitat o soltar cuando aplica riesgo.
4. **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`):**
   - Test unitario para `getPokemonExposureWarning` (**73/73 tests Vitest** en verde).
