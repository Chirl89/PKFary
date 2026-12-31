# Paso 91.0 — QoL de Cría, Hábitats, Equipo, Mentas (Opción A), EXP y Limpieza

* **Estado:** Implementado y congelado (`v0.91.0`, integrado en `main`)
* **Rama prevista:** `paso-91` (desde `main`)
* **Nivel de Complejidad:** Media-Alta (`10` bloques transversales en motor, tienda/inventario, Canvas 2D y UI HGSS)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5**

---

## Decisiones Cerradas con Carlos

1. **Menta de Naturaleza (Opción A — consumible, solo combate):**
   - **Única "Menta de Naturaleza"** genérica en la subpestaña `Especiales` de la Tienda (evita 21 entradas duplicadas).
   - **Precio:** **`15.000 ₽` + `2 PE`** (consumible, `1` unidad por uso).
   - Al aplicarla desde Mochila (o ficha del Pokémon), se elige el Pokémon y la naturaleza destino (mostrando `+Stat / -Stat`), guardando `mintNature?: NatureId` en `PokemonInstance` (`saveVersion: 2` retrocompatible).
   - `mintNature` se aplica únicamente a stats de combate (`teamEngine.ts` / `battleEngine.ts`); la cría (`breedingEngine.ts`) sigue heredando `pokemon.nature` original.
2. **Progresión de Ditto (4 Ligas y 9 Ligas):**
   - Al completar **`4` Ligas Regionales**: entrega automática (y retroactiva segura mediante `secondDittoRewardClaimed?: boolean` en `SaveState`) del **2.º Ditto**.
   - Al completar las **`9` Ligas Regionales**: Ditto pasa a ser capturable dinámicamente como encuentro raro en **1 área por región** (`DITTO_ENDGAME_ZONE_IDS`, inyectado en `getZoneEncounterPool` sin alterar `RAW_ZONES.speciesIds` ni el conteo regional):
     - Kanto: `kanto-cueva-celeste`
     - Johto: `johto-parque-nacional`
     - Hoenn: `hoenn-cascada-meteoro`
     - Sinnoh: `sinnoh-cueva-extravio`
     - Teselia: `teselia-bahia-arenisca`
     - Kalos: `kalos-bosque-extraviado`
     - Alola: `alola-monte-hokulani`
     - Galar: `galar-area-silvestre`
     - Paldea: `paldea-lago-cazola`
   - **Protección del último Ditto:** se mantiene el blindaje estricto cuando solo queda `1` Ditto protegido (`protectedDittoCount <= 1`).
3. **Reset completo al vaciar Zona de Cría (`groupId: null`):**
   - Centralizar un helper `resetEmptyBreedingZone()` en todos los puntos donde una zona queda vacía (`breedingZoneEngine.ts`, `teamEngine.ts`, `incubationEngine.ts`), restableciendo:
     - `groupId: null`
     - `useCustomSettings: false`
     - `targetNature: null`
     - `targetAbility: null`
     - (y limpieza de progreso/afinidad/candidato).
4. **Retirada de Exportar/Importar JSON en Ajustes:**
   - Eliminar completamente la UI de Exportar/Importar JSON de `SettingsModal.tsx` (actualizando `tests/e2e/pkfary.spec.ts` y `helpGuide.ts`).
   - Conservar internamente `exportSaveJson` / `importSaveJson` en `localSaveRepository.ts` porque las usan `LocalSaveRepository`, `FirebaseCloudSaveRepository` y las suites Vitest.

---

## Plan Técnico Detallado (10 bloques)

1. **Reset al vaciar Zona de Cría (`breedingZoneEngine.ts`, `teamEngine.ts`, `incubationEngine.ts`):**
   - Helper compartido que limpia `groupId`, `useCustomSettings`, `targetNature`, `targetAbility`, progreso y afinidad al vaciarse la zona.
2. **Eliminación de fondos procedurales antiguos y flash de carga (`HabitatScene.tsx`, borrado de `habitatTilemaps.ts`):**
   - Retirar `habitatTilemaps.ts` y cualquier fallback procedural.
   - Evitar el destello al cambiar/cargar mapa WebP en `HabitatScene.tsx` (sin pintar fondo antiguo ni parpadeo).
3. **Rejilla `3×2` de IVs en candidato de Equipo (`BreedingZoneDetail.tsx`):**
   - Renderizar los `6` IVs (`PS/Atq/Def/AtE/DfE/Vel`, `31` destacado) en la tarjeta del candidato guardado para Equipo.
4. **2.º Ditto (4 Ligas) y Ditto salvaje en 9 áreas (9 Ligas) (`leagueEngine.ts`, `expeditionEngine.ts`, `habitatEngine.ts`, `localSaveRepository.ts`, `gameStore.ts`):**
   - Recompensa del 2.º Ditto al alcanzar `4` Ligas completadas (incluyendo comprobación retroactiva al cargar/migrar).
   - Inyección dinámica de Ditto en `DITTO_ENDGAME_ZONE_IDS` cuando las `9` Ligas estén completadas (mostrándolo también en `ExpeditionDetailModal`).
   - Ajustar protecciones de Ditto para exigir siempre conservar al menos `1` Ditto protegido.
5. **Filtros de origen en Equipo y Entrenamiento (`TeamView.tsx`, `TrainingSection.tsx`):**
   - Añadir barra compacta de filtros de origen (`Todos`, `PC`, `Entrenamiento`/`Equipo`, `Reserva Equipo`, `Cría/Rancho`, `❤️`) en los selectores de asignación.
6. **EXP de Entrenamiento a `0,5×` (`constants.ts`, `TrainingSection.tsx`, `helpGuide.ts`, tests):**
   - Cambiar `TRAINING_XP_RATE_FACTOR = 0.5` (conservando `BREEDING_XP_RATE_FACTOR = 0.1` y `HABITAT_XP_RATE_FACTOR = 0.1`).
7. **Popup reutilizable de naturaleza (`NatureInfoPopover.tsx` / modal compacto):**
   - Al tocar el nombre de la naturaleza en fichas/tarjetas (`PokemonDetailModal`, `BreedingZoneDetail`, `SpeciesDetailSheet`), mostrar su efecto exacto (`+Stat / -Stat` o `Neutra`) desde `src/data/natures.ts`.
8. **Menta de Naturaleza consumible (`types/index.ts`, `data/items.ts`, `engine/shopEngine.ts`, `engine/teamEngine.ts`, `views/ShopView.tsx`, `views/BagView.tsx`, `components/PokemonDetailModal.tsx`):**
   - Añadir `menta_naturaleza` (`15.000 ₽ + 2 PE`, `consumable: true`) en Tienda (`Especiales`) y Mochila.
   - Acción `applyNatureMint(state, pokemonUid, newNature)` que consume `1` unidad y fija `pokemon.mintNature = newNature` (o limpia si coincide con `pokemon.nature`).
   - Usar `pokemon.mintNature ?? pokemon.nature` en `calculatePokemonBattleStats()` y mostrar indicador claro en UI sin alterar `breedingEngine.ts`.
9. **Popup visual de evolución al aplicar objetos desde Mochila (`ShopView.tsx` / `BagView.tsx`, `EvolutionResultModal`):**
   - Al evolucionar un Pokémon con piedra/objeto libre desde Mochila, abrir modal HGSS `[Sprite pre-evo] → [Sprite evo]` con *"¡X ha evolucionado a Y!"* respetando Shiny.
10. **Limpieza de Exportar/Importar JSON (`SettingsModal.tsx`, `helpGuide.ts`, `tests/e2e/pkfary.spec.ts`):**
    - Retirar la sección de Exportar/Importar JSON de la pestaña `☁️ Cuenta` en `SettingsModal.tsx`.

---

## Sanity Check Obligatorio Pre-Entrega
* `npm.cmd run lint` (`0` errores / `0` warnings)
* `npx.cmd vitest run --no-file-parallelism` (100 % verde + nuevos tests de Paso 91)
* `npm.cmd run build` (`tsc -b && vite build` PWA sin errores)
