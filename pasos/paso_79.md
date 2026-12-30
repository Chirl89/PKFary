# Paso 79.0 — Datos de Combate (ETL PokéAPI: Tabla de Tipos `18×18`, Movimientos ES, Learnsets y Liga Regional)

* **Estado:** En curso (rama `paso-79` creada desde `main` `v0.79.2`, `"procede"` aprobado por Carlos)
* **Rama prevista:** `paso-79` (desde `main` `v0.79.2`)
* **Nivel de Complejidad:** Media-Alta (procesamiento masivo de CSV oficiales de PokéAPI, clasificación de arquetipos 2D y diseño curado de 9 Ligas Regionales)
* **Modelo de IA Sugerido:** **Gemini 4 Neon** (procesamiento de contextos masivos y scripts ETL deterministas sobre `1.052` especies y cientos de movimientos oficiales ES)

---

## Decisiones Cerradas con Carlos (2026-12-30)
1. **Learnsets estrictos por nivel (`pokemon_move_method_id = 1`):**
   - Solo movimientos aprendidos por subida de nivel de la generación más reciente disponible por especie en PokéAPI (sin MTs por ahora; las MTs se diseñarán en un paso futuro desde Tienda).
   - **Sin herencia automática desde pre-evoluciones:** si un Pokémon evoluciona por piedra antes de aprender un movimiento, conserva sus 4 movimientos actuales y solo verá los de su propia especie (`level <= pokemon.level`). Los movimientos de evolución (`level = 0`) se normalizan a `level = 1`.
2. **Combates fijados a `Nv. 50` (`BATTLE_FLAT_LEVEL = 50`) y 6 Pokémon por Líder / Alto Mando / Campeón:**
   - Todos los combates recalculan estadísticas al **Nivel 50** (como el competitivo oficial), sin alterar evoluciones ni movimientos aprendidos.
   - Los 117 entrenadores principales (`8` Gimnasios + `4` Alto Mando + `1` Campeón × `9` regiones) llevan **6 Pokémon** (usando acompañantes canónicos de la misma región en tipos escasos).
   - **Dificultad progresiva:** etapa evolutiva/BST + `moveLevel` + IVs (`8 → 31`) + EVs (`0 → 510`) + Naturaleza.
   - **Gimnasios con entrenadores previos (`preTrainers`):** `1` entrenador previo en Kanto (`1–2` o `2–3` Pokémon) escalando a `2–3` en regiones avanzadas, combatidos **en cadena antes del Líder sin curar ni cambiar de equipo**, con opción de abandonar y empezar de 0 (`allowAbandon: true`).
   - **Alto Mando + Campeón (`isLeagueGauntlet: true`):** vencer a los 5 seguidos **sin cambiar de equipo ni entrenar**, pero **permitiendo curar entre combates** (y con opción de abandonar y empezar de 0).
   - **Combates de ruta de transición + Tutorial inicial:** `2` entrenadores sencillos fijos antes del Gimnasio 1 de Kanto (base del futuro tutorial) y `1–2` combates aleatorios de ruta entre gimnasios generados a partir de arquetipos temáticos de entrenador de cada región.
3. **Movimientos rivales deterministas:** `moves?: number[]` opcional en `league.ts`, resueltos determinísticamente con `pickDefaultMovesForSpecies(speciesId, moveLevel)`.

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.79.0` (`main`, `eslint` 0/0, `vitest` 22 suites / 170 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 78.0 se preparó la navegación (`Mundo → Explorar / Combatir`, `Equipo → Equipo de Combate / Entrenamiento`), el sistema de `❤️ Favoritos` + `battleTeamUids`, el cálculo oficial de estadísticas de combate (`calculatePokemonBattleStats` en `src/engine/teamEngine.ts`) y los campos opcionales `evs?` y `moves?` en `PokemonInstance`.

Este **Paso 79.0** construye la base de datos estática y determinista de combate que alimentará a la Zona de Entrenamiento (Paso 80), al Motor + Arena 2D Automática (Paso 81) y a la Liga Regional (Paso 82).

### Objetivos del Paso 79.0
1. **Tabla oficial de efectividad de tipos `18×18` (`src/data/typeChart.ts`):**
   - Matriz completa Gen 6–9 para los 18 `PokemonType` en español (`0×`, `0,5×`, `1×`, `2×`) con helper puro `getTypeEffectiveness(moveType, defenderTypes)` (soportando doble tipo: `0×`, `0,25×`, `0,5×`, `1×`, `2×`, `4×`).
2. **Script ETL reproducible desde CSV oficiales de PokéAPI (`scripts/sync-pokeapi-battle-data.mjs`):**
   - Reutilizar la técnica probada del Paso 71 (CSV de `PokeAPI/pokeapi/master/data/v2/csv`, sin peticiones REST una a una y respetando el hueco interno NDS `#494–#543` y las 27 formas regionales `10000..10026`).
   - Generar catálogos tipados compactos en `src/data/` (ej. `moves.json` y `learnsets.json`, cuidando el tamaño del bundle / `manualChunks` en `vite.config.ts` para evitar alertas innecesarias):
     - **Movimientos en español de España (WikiDex / `local_language_id === '7'`):** `id`, `slug`, `name`, `type` (`PokemonType`), `category` (`'physical' | 'special' | 'status'`), `power`, `accuracy`, `pp`, `priority`, `archetype2D` (clasificación determinista para la Arena 2D del Paso 81: ej. `melee_dash`, `projectile`, `beam`, `aoe_pulse`, `buff_self`, `debuff_target`, `heal`), y efecto secundario simplificado si aplica.
     - **Learnsets por especie (`1.052/1.052` especies):** lista curada/compacta de movimientos aprendibles por nivel (y/o MT clave si una especie tiene pocos movimientos por nivel, garantizando que **ninguna de las 1.052 especies** quede sin movimientos ofensivos válidos, salvo casos especiales como Ditto/Magikarp con sus movimientos icónicos *Transformación* / *Salpicadura* + *Placaje*).
3. **Catálogo de Liga Regional (`src/data/league.ts`):**
   - Definir las **9 Ligas Regionales** (Kanto → Paldea), cada una con **8 Líderes de Gimnasio** + **Alto Mando (4 + Campeón)** + configuración de **Revanchas del Alto Mando** (desbloqueables al 100 % de la Pokédex regional en el Paso 82).
   - Cada entrenador debe definir: `id`, `regionId`, `order`, `role` (`'gym' | 'elite4' | 'champion'`), `name`, `title`, `specialtyType`, `badgeName` (para gimnasios), `rewardMoney`, `rewardPe`, `rematchRewardMoney`, `rematchRewardPe`, y su equipo (`speciesId`, `level`, `moves` opcionales o autoseleccionados del learnset, `ivs`, `evs`), validando que **todos los `speciesId` existen en `species.json`** y pertenecen a la progresión coherente de su región.
4. **Tests Vitest de integridad (`tests/data/battleData.test.ts`):**
   - Validar tabla `18×18` (inmunidades, dobles resistencias, `4×`, neutrales).
   - Validar `1.052/1.052` especies con learnset válido y 100 % de referencias a `moves.json` existentes y con nombre ES no vacío.
   - Validar `9` regiones × (`8` gimnasios + Alto Mando + Campeón) con equipos válidos y progresión creciente de niveles.
   - Verificar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

### Reglas de Gobierno
- Respetar el protocolo `"procede"`: antes de escribir código o ejecutar el ETL, presentar a Carlos el diseño de los arquetipos 2D, el criterio de filtrado de learnsets (tamaño estimado del JSON para no inflar la PWA en iOS) y la curva de niveles de los 8 Gimnasios + Alto Mando por región, y esperar su confirmación + `"procede"`.
