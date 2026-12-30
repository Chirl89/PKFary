# Paso 79.0 — Datos de Combate (ETL PokéAPI: Tabla de Tipos `18×18`, Movimientos ES, Learnsets y Liga Regional)

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-79` (desde `main` `v0.79.0`)
* **Nivel de Complejidad:** Media-Alta (procesamiento masivo de CSV oficiales de PokéAPI, clasificación de arquetipos 2D y diseño curado de 9 Ligas Regionales)
* **Modelo de IA Sugerido:** **Gemini 4 Neon** (procesamiento de contextos masivos y scripts ETL deterministas sobre `1.052` especies y cientos de movimientos oficiales ES)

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
