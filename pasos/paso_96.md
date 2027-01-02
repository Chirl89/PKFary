# Paso 96.0 — Fixes de Combate, Selector de Naturalezas 2-Pasos, Eevee por Piedras, Tienda Regional y Reparto de Familia

* **Estado:** Implementado (`v0.96.0` — 2027-01-02)
* **Rama:** `paso-96` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Baja-Media (ajustes quirúrgicos en motor de combate 2D, evolución por piedras de Eevee, filtrado regional de tienda/recompensas, componente reutilizable de selector de naturalezas en 2 pantallas y flujo rápido de reparto de familia Cría+Hábitat)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (equilibrio entre ajustes precisos en motor TypeScript, componentes React/Tailwind HGSS y tests Vitest)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.95.1`)
PKFary (`v0.95.1`, `saveVersion: 2`) es una PWA offline-first de Zona Safari + Cría + Expediciones + Combate 2D estilo Pokémon HeartGold/SoulSilver (`eslint` 0/0, `35` suites / `239` tests Vitest, `vite build` PWA 78 entradas). Todas las piedras evolutivas necesarias ya existen en `src/data/items.ts` con sus sprites `24×24` (`piedra_agua`, `piedra_trueno`, `piedra_fuego`, `piedra_hoja`, `piedra_hielo`, `piedra_solar`, `piedra_noche`, `piedra_dia`).

### Objetivos del Paso 96.0
1. **Movimientos autodestructivos en Combate 2D (`src/engine/battleEngine.ts`, `src/engine/battlePatterns.ts`, `src/engine/battleAi.ts`):**
   - Definir explícitamente el conjunto de movimientos de sacrificio (`explosion`, `self-destruct`, `misty-explosion`, y verificar si existe alguno más como `memento` o `final-gambit` en `src/data/battleMoves.json`).
   - Al ejecutar el movimiento (sin importar si el rival esquiva o es inmune Fantasma, salvo que se cancele antes de lanzar), el usuario queda inmediatamente debilitado (`hp = 0`, evento de KO y texto flotante coherente).
   - **Desempate de doble KO:** si ambos Pokémon caen a `0 PS` en el mismo tick por un movimiento autodestructivo, el usuario que lo lanzó pierde el desempate (igual que en Pokémon oficial).
   - **IA táctica no suicida:** ajustar `battleAi.ts` para que la IA no use `explosion`/`self-destruct` con el `100 %` de vida al inicio del combate (penalizar fuertemente su *score* por encima de ~`45 %` PS salvo que sea último recurso o desventaja extrema).
2. **Selector de Naturalezas en 2 Pasos (`src/components/NaturePickerModal.tsx`, `src/components/NatureMintModal.tsx`):**
   - Rediseñar la selección de naturaleza a un flujo rápido en **2 pantallas** (reutilizable tanto en `NaturePickerModal` para Zonas de Cría como en `NatureMintModal` para Mentas):
     - **Pantalla 1:** ¿Qué estadística quieres **subir (`+10 %`)**? → 5 botones grandes (`Ataque`, `Defensa`, `At. Esp.`, `Def. Esp.`, `Velocidad`) + botón **`Neutra (±0 %)`** (y opción `Ninguna` cuando sea selector de objetivo de Cría).
     - **Pantalla 2:** ¿Qué estadística quieres **bajar (`-10 %`)**? → Los 4 stats restantes, mostrando en cada tarjeta el **nombre oficial de la naturaleza resultante** (ej. `-At. Esp. → Firme`) y botón `← Cambiar stat a subir`.
     - En `NatureMintModal`, deshabilitar únicamente la combinación que coincide con la naturaleza efectiva actual del Pokémon.
3. **Objetos Evolutivos de Tienda Desbloqueados por Región (`src/data/items.ts`, `src/engine/shopEngine.ts`, `src/engine/dailyChallengeEngine.ts`, `src/views/ShopView.tsx`):**
   - Calcular de forma data-driven (desde `ITEM_EVOLUTION_RULES` + `getSpeciesRegionId()` / `REGIONS`) el índice mínimo de región (`minRegionIndex`) en el que algún Pokémon compatible con ese objeto evolutivo pasa a estar disponible.
   - Filtrar `ShopView` (subpestaña `Evolutivos`) y las recompensas de objetos evolutivos de `dailyChallengeEngine.ts` para mostrar/entregar **solo objetos evolutivos cuya región mínima ya esté desbloqueada** (en Kanto no deben aparecer `armadura_auspiciosa`, `armadura_maldita`, `manzana_*`, `mineral_negro`, etc.).
   - Si una partida guardada ya posee un objeto de una región posterior (p. ej. de versiones previas), conservarlo intacto en `Mochila` sin borrarlo.
4. **Eevee Evoluciona con Piedras y Fix de Compatibilidad Regional (`src/engine/constants.ts`, `src/engine/evolutionEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/views/SafariDexView.tsx`):**
   - Migrar todas las evoluciones de `Eevee` (`#133`) de `HABITAT_EVOLUTION_RULES` a `ITEM_EVOLUTION_RULES`:
     - `piedra_agua` → **Vaporeon** (`#134`)
     - `piedra_trueno` → **Jolteon** (`#135`)
     - `piedra_fuego` → **Flareon** (`#136`)
     - `piedra_solar` → **Espeon** (`#196`)
     - `piedra_noche` → **Umbreon** (`#197`)
     - `piedra_hoja` → **Leafeon** (`#470`)
     - `piedra_hielo` → **Glaceon** (`#471`)
     - `piedra_dia` → **Sylveon** (`#700`)
   - Respetar estrictamente `isSpeciesRegionUnlocked()` tanto en la aplicación de piedras como en la compatibilidad de cría/hábitat (`isSpeciesCompatibleWithHabitatBreeding`), cerrando el bug donde Eevee aparecía como compatible en Hábitat Hada sin tener desbloqueado Kalos/Sylveon.
   - Actualizar la guía evolutiva en `SafariDexView.tsx` y `src/data/helpGuide.ts` para reflejar el nuevo método por piedras sin spoilers de regiones bloqueadas.
5. **Reparto Rápido de Línea Evolutiva (Cría + Hábitat) (`src/components/SendFamilyToBreedingModal.tsx`, `src/components/AssignPcToZoneModal.tsx`, `src/engine/breedingZoneEngine.ts`):**
   - Añadir/destacar una acción directa de 1 clic para traer **todos los ejemplares compatibles de una línea evolutiva** (incluyendo ramas compatibles en evoluciones ramificadas y protegiendo Equipo, Entrenamiento, Favoritos y Shinies/Perfectos según confirmación) eligiendo el reparto:
     - **2 mejores a Cría + resto a Hábitat** (preseleccionado o accesible en 1 clic desde PC/Zona de Cría cuando hay `≥ 3` ejemplares de la familia, p. ej. 5 Charmander → 2 mejores a pareja de Cría y los otros 3 directos al Hábitat compatible).
     - **Todos al Hábitat** (desde ficha de familia en PC, con protección individual de Shinies/Perfectos y aviso de último ejemplar/género).

### Criterios de Aceptación y Sanity Check
* Añadir/actualizar tests unitarios Vitest (`tests/engine/paso96FixesAndEevee.test.ts` o suites existentes) cubriendo:
  1. `explosion` / `self-destruct` debilitando al usuario, desempate de doble KO y penalización IA con HP alto.
  2. Filtrado regional de objetos evolutivos en tienda y Retadores Diarios (Kanto excluye armaduras/manzanas; Galar/Paldea los habilita).
  3. Las 8 evoluciones de Eevee por piedra respetando bloqueo regional, y `isSpeciesCompatibleWithHabitatBreeding(133, 'hada') === false` en Kanto.
  4. Reparto de línea evolutiva (5 Charmander → 2 mejores a Cría + 3 a Hábitat, respetando Shinies/Equipo).
* Ejecutar y dejar en verde: `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
