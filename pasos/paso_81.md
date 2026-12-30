# Paso 81.0 — Motor Puro + Arena 2D Automática Visual (estilo Poke2D Arena HGSS)

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-81` (desde `main` `v0.81.0`)
* **Nivel de Complejidad:** Alta (simulador determinista `1v1` en tiempo real con física 2D, 7 arquetipos espaciales de movimiento, relevos tácticos automáticos hasta `6v6`, y renderizado Canvas 2D HGSS con sprites acompañantes y efectos pixel-art por los 18 tipos)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (lógica algorítmica compleja y determinista de combate en tiempo real + arquitectura limpia desacoplada entre `src/engine/battleEngine.ts` y `BattleArenaScene.tsx`)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.81.0` (`main`, `eslint` 0/0, `vitest` 24 suites / 180 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* **Paso 78.0** (+ `v0.79.1`/`v0.79.2`): pestaña `Equipo` (`2×3` con arrastre físico y `battleTeamUids`), `❤️ Favoritos`, `Mundo` (`Explorar` · `Combatir` placeholder · `Tienda`) y `Mochila`.
* **Paso 79.0** (`v0.80.0`): datos estáticos de combate en `src/types/battle.ts` (`BATTLE_FLAT_LEVEL = 50`), `src/data/typeChart.ts` (`18×18`), `src/data/moves.json` (`691` movimientos ES con `archetype2D`), `src/data/learnsets.json` (`1.052/1.052` especies), `src/data/battleCatalog.ts` y `src/data/league.ts` (`9` Ligas Regionales).
* **Paso 80.0** (`v0.81.0`): Zona de Entrenamiento `6 + 2` (`location: 'training'`, Nivel `1×` + EVs `~10,5/h`), exclusividad Equipo/Entrenamiento frente a Cría, 4 movimientos editables (`getEffectivePokemonMoves`, `setPokemonMoves`), ficha única `PokemonDetailModal` con toggle `Nv. real / Nv. 50` y piedras libres aplicables desde Mochila.

### Objetivos del Paso 81.0
1. **Motor Puro y Determinista de Combate 2D (`src/engine/battleEngine.ts`):**
   - Simulador en tiempo real `1v1` (equipos hasta `6v6` con relevos tácticos automáticos) 100 % desacoplado de React y del DOM, con RNG inyectable (`Rng`) y paso de simulación fijo (`fixedDt`, p. ej. `1/30 s` o `1/60 s`) para garantizar determinismo e invarianza ante velocidades `1× / 2× / 4×`.
   - **Cálculo de estadísticas al Nivel 50 (`BATTLE_FLAT_LEVEL`):** usar `calculatePokemonBattleStats(pokemon, BATTLE_FLAT_LEVEL)` para el equipo del jugador y la misma fórmula Gen 3+ para los Pokémon rivales de `league.ts` (respetando IVs, EVs, Naturaleza y Shedinja `1 PS`).
   - **Daño oficial + tabla `18×18` + STAB:** categoría `physical` (`Atq`/`Def`) vs `special` (`AtE`/`DfE`), multiplicador `getTypeEffectiveness()`, STAB `1.5×`, críticos, precisión y estados alterados básicos (`paralysis`, `burn`, `poison`/`bad_poison`, `sleep`, `freeze`) + `statChanges` (`-6..+6`).
   - **7 Arquetipos espaciales 2D (`MoveArchetype2D`):**
     - `melee_dash`: aproximación y embestida cuerpo a cuerpo.
     - `projectile`: disparo dirigido con velocidad y hitbox.
     - `beam`: rayo lineal instantáneo/sostenido con telegráfico breve.
     - `aoe_pulse`: onda radial alrededor del lanzador.
     - `buff_self` / `debuff_target` / `heal`: habilidades tácticas con cooldown propio.
   - **IA táctica y relevos automáticos:** selección inteligente de movimiento (priorizando efectividad, STAB y distancia), esquiva/posicionamiento básico según rol (`melee` vs `ranged`) y relevo automático al caer debilitado (`KO`) o ante desventaja extrema si quedan reservas.
   - **Contrato limpio para Paso 82:** devolver al terminar el combate el `hpRemaining` (PS restantes / `0` si `KO`) de cada miembro del equipo del jugador para que el Paso 82 pueda aplicar la recuperación pasiva por vida perdida (`10 % = 6 min`, `KO = 60 min`) y el encadenado sin curar en Gimnasios.
2. **Escena Visual Canvas 2D HGSS (`src/components/BattleArenaScene.tsx`):**
   - Renderizado Canvas 2D a escala entera pixel-art estilo Pokémon HeartGold/SoulSilver usando los sprites acompañantes ya extraídos en `public/followers/` (`32×32` / `64×64`, 4 direcciones × 2 frames, normal + shiny).
   - Efectos visuales pixel-art diferenciados por los **18 tipos** y los **7 arquetipos** (proyectiles, rayos, ondas, impactos, destellos de estado, números flotantes de daño y `¡Súper eficaz!`/`No muy eficaz`).
   - HUD de combate HGSS: barras de PS de ambos combatientes, pokéballs de estado del equipo (`6v6`), log compacto de combate y controles de velocidad **`1×` · `2×` · `4×`** + botón de **Retirarse / Saltar resultado**.
3. **Banco de pruebas jugable en `Mundo → Combatir`:**
   - Conectar un modo de **Combate de Prueba / Entrenamiento** dentro de `Mundo → Combatir` (contra los entrenadores introductorios o un rival de muestra de `league.ts`) para que Carlos pueda ver y probar la Arena 2D en vivo con su equipo real de `Equipo de Combate` antes de montar toda la progresión de Liga/curación en el Paso 82.
4. **Tests Vitest (`tests/engine/battleEngine.test.ts`):**
   - Determinismo con mismo seed `Rng` e invarianza entre paso continuo y velocidades `1×/2×/4×`.
   - Efectividad de tipos (`0×`, `0.5×`, `2×`, `4×`), STAB, estados alterados, arquetipos 2D y relevos `6v6` hasta victoria/derrota sin bucles infinitos (timeout de seguridad por combate).
   - Verificar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

### Reglas de Gobierno
- Respetar el protocolo `"procede"`: presentar arquitectura del motor 2D, duración media estimada de un combate `6v6` en `1×`/`2×`/`4×`, reglas de relevo táctico y riesgos de rendimiento en iOS Safari antes de crear la rama `paso-81`.
