# Paso 80.0 — Zona de Entrenamiento (`N` Plazas Ampliables: Nivel `1×`, EVs `~10,5/h` y 4 Movimientos)

* **Estado:** Implementado y congelado en `main` (`v0.81.0`, `eslint` 0/0, `vitest` 24 suites / 180 tests, `tsc -b && vite build` PWA 78 entradas)
* **Rama prevista:** `paso-80` (desde `main` `v0.80.0`)
* **Nivel de Complejidad:** Media-Alta (nueva ubicación protegida `training`, simulación offline `dt` de nivel `1×` + EVs `~10,5/h`, gestión de 4 movimientos aprendibles por nivel y UI responsive iOS/PC/Gamepad dentro de `Equipo`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (desarrollo frontend React/Tailwind HGSS + integración de motor puro, store y tests Vitest)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.80.0` (`main`, `eslint` 0/0, `vitest` 23 suites / 175 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
* En el **Paso 78.0** (+ parches `v0.79.1`/`v0.79.2`) se creó la pestaña principal **`Equipo`** con dos subpestañas (`Equipo de Combate` + placeholder `Entrenamiento`), la cuadrícula `2×3` con arrastre físico y modal de detalle de combate (`calculatePokemonBattleStats`), el sistema de `❤️ Favoritos` / `battleTeamUids` protegidos contra hábitats, los campos opcionales `evs?` y `moves?` en `PokemonInstance`, y se redujo la XP pasiva en Cría/Rancho/Hábitats a `0,1×`.
* En el **Paso 79.0** (`v0.80.0`) se añadió la base de datos estática de combate: `src/types/battle.ts` (`BATTLE_FLAT_LEVEL = 50`), `src/data/typeChart.ts` (`18×18`), `src/data/moves.json` (`691` movimientos ES con `archetype2D`), `src/data/learnsets.json` (`1.052/1.052` especies, **solo subida de nivel sin herencia de pre-evoluciones**), `src/data/battleCatalog.ts` (`getLearnableMovesAtLevel`, `pickDefaultMovesForSpecies`) y `src/data/league.ts` (9 Ligas Regionales).

### Objetivos del Paso 80.0
1. **Nueva ubicación protegida `location: 'training'` (`src/types/index.ts`, `src/engine/trainingEngine.ts`):**
   - Añadir `'training'` a `PokemonLocation` (100 % retrocompatible con `saveVersion: 2`, sin romper migraciones ni Cloud Sync).
   - Un Pokémon en `'training'` está 100 % protegido contra suelta/captura en hábitats y puede convivir con `battleTeamUids` e `isFavorite` (debe integrarse limpiamente en `isPokemonProtectedFromHabitat()` y en `PcHubView` / `TeamView`).
   - Plazas de entrenamiento ampliables con `₽` (ej. empezar con `2` plazas y ampliar progresivamente hasta `6–12` plazas; acordar con Carlos curva exacta de plazas/costes antes de `"procede"`).
2. **Simulación offline por `dt` (`src/engine/simulationEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/trainingEngine.ts`):**
   - **Nivel `1×`:** los Pokémon en `location === 'training'` ganan XP a ritmo **`1×`** (`TRAINING_XP_RATE_FACTOR = 1`) frente al `0,1×` de Hábitats/Cría y `0×` del PC, permitiendo evolucionar por nivel (y por tiempo en los 19 bebés) mientras entrenan.
   - **Entrenamiento de EVs (`0–252` por stat, tope global `510`):**
     - Cada plaza (o Pokémon en entrenamiento) selecciona una estadística objetivo (`hp | atk | def | spa | spd | spe`) o `Ninguna` (solo nivel).
     - Velocidad objetivo acordada: **`~252 EVs / día` ≈ `10,5 EVs / hora`** (con acumulador fraccional `evProgress?` invariante a `dt` offline, deteniéndose automáticamente al alcanzar `252` en esa stat o `510` totales).
     - Incluir opción de **resetear EVs** (individual o total, gratis o con pequeño coste en `₽` a confirmar con Carlos) para corregir builds.
3. **Gestión de 4 Movimientos (`moves?: number[]`):**
   - Al asignar/inspeccionar un Pokémon en `Equipo` o `Entrenamiento` (y en el modal de detalle de combate de `TeamView.tsx`), permitir elegir hasta **4 movimientos** de su `getLearnableMovesAtLevel(pokemon.speciesId, pokemon.level)` respetando estrictamente `move.level <= pokemon.level`.
   - **Regla cerrada en Paso 79:** si un Pokémon ya conocía un movimiento de su pre-evolución (porque lo aprendió antes de evolucionar por piedra o nivel), **conserva** ese movimiento en sus 4 ranuras mientras no lo borre, pero el selector solo muestra los movimientos de su especie actual hasta su nivel actual.
   - Si `pokemon.moves` está vacío/`undefined` en un Pokémon existente, inicializar o previsualizar con `pickDefaultMovesForSpecies(speciesId, level)` de forma limpia y editable.
   - Mostrar cada movimiento con su **nombre ES**, **tipo (`TypeBadge`/`TypeIcon`)**, **categoría (`Físico`/`Especial`/`Estado`)**, **potencia**, **precisión** y **arquetipo 2D**.
   - **Nota UX de `Nv. 50`:** en el modal de detalle de combate de `TeamView.tsx`, mostrar claramente el cálculo de estadísticas al **Nivel 50 de combate** (`BATTLE_FLAT_LEVEL`) para que el jugador vea en tiempo real el impacto exacto de sus IVs, EVs y Naturaleza en combate (sin ocultar el nivel real del Pokémon para evoluciones y aprendizaje de movimientos).
4. **UI HGSS de la Zona de Entrenamiento (`src/views/TeamView.tsx` + componentes dedicados):**
   - Sustituir el placeholder de `Equipo → Entrenamiento` por la vista real multiplataforma (iOS PWA, ROG Ally X Gamepad, PC) con:
     - Plazas activas + botón de desbloquear siguiente plaza con `₽`.
     - Selector de Pokémon (reutilizando el patrón limpio `2×3` sin ir a ciegas), selector de stat de EV objetivo, barra de progreso de EVs (`X/252` y `Y/510`) y nivel/XP en vivo.
     - Acceso directo al selector de **4 movimientos** y **reset de EVs**.
5. **Tests Vitest (`tests/engine/trainingEngine.test.ts`):**
   - Cubrir plazas ampliables, asignación/retirada, protección frente a hábitats, ganancia de nivel `1×` vs `0,1×`, ganancia offline de EVs (`~10,5/h`, topes `252` y `510`), reset de EVs y selección/conservación de 4 movimientos respetando `move.level <= pokemon.level`.
   - Verificar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

### Reglas de Gobierno
- Respetar el protocolo `"procede"`: antes de editar código, proponer a Carlos el número inicial/máximo de plazas y su curva de costes en `₽`, el coste (o gratuidad) del reset de EVs, y si en `TeamView` mostramos stats a Nv. 50 de combate (o toggle Nivel real / Nv. 50), y esperar su orden `"procede"`.
