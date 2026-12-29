# Paso 72.0 — Selector Estratégico de Naturaleza y Habilidad en Zona de Cría

* **Estado:** Implementado y fusionado en `main` (`v0.73.0`) — **CONGELADO**
* **Rama:** `paso-72` (desde `main` `v0.72.0`)
* **Nivel de Complejidad:** Media-Alta (retirada de `bestNatures`/`bestAbilities` globales fijos, redefinición de `⭐ Perfecto` = `6×31 IVs`, selector opcional de Naturaleza y Habilidad objetivo por Zona de Cría con impacto en ranking, alertas `⚠️` y `autoReplaceBreeders`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5**

### Decisiones Técnicas Cerradas con Carlos
1. **Prioridad estricta por objetivos en Zona de Cría (Opción A):** con `targetNature`/`targetAbility` configurados, primero manda el número de objetivos cumplidos (`2 > 1 > 0`) y, a igualdad de objetivos, desempata por `comparePokemonQualityDesc` (IVs / `6×31` / etapa / nivel). Con `Ninguna`/`Ninguna`, igualdad total por IVs.
2. **Economía neutra por naturaleza/habilidad:** retirados los multiplicadores `×1,15` de naturaleza y habilidad en `calculateVisitorCaptureReward()`; la calidad económica depende solo de IVs, nivel, etapa y Shiny.
3. **`⭐ Perfecto` global = `6×31 IVs` puro:** retirada la exclusión de pre-evoluciones ramificadas (`isUnbranchedPreEvoGroup`); cualquier Pokémon `6×31` es `⭐ Perfecto`.
4. **Especie objetivo automática para el desplegable de Habilidad:** deducida automáticamente por etapa final del grupo o por evolución prevista por objeto/hábitat (`resolveZoneTargetSpecies`), dejando las reglas de formas regionales y cría universal para el **Paso 73.0**.
5. **Información inline de Naturalezas y Habilidades:** tabla oficial de las 25 naturalezas (`src/data/natures.ts`: `+Atq / -AtE`, `Neutra`, etc.) en el `<select>` y en fichas, y extracción reproducible de las `286/286` descripciones oficiales ES desde PokéAPI (`scripts/sync-pokeapi-ability-descriptions.mjs` → `src/data/abilityDescriptions.json`) mostradas como lista clicable compacta bajo el selector en `BreedingZoneDetail.tsx` y como tooltip en fichas.

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.72.0` (`main`, `eslint` 0/0, `vitest` 20 suites / 154 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 71.0 se sincronizó `src/data/species.json` contra PokéAPI con los **tipos y habilidades oficiales Gen 9 en español de España (WikiDex)** para las `1.052/1.052` especies (dejando `bestAbilities` saneado solo de forma temporal).

Carlos ha definido la siguiente secuencia prioritaria de gameplay:
- **Paso 71.0 (completado):** Catálogo oficial PokéAPI (tipos y habilidades WikiDex ES).
- **Paso 72.0 (este paso):** Retirar los `bestNatures` y `bestAbilities` fijos globales y sustituirlos por un **selector estratégico opcional en cada Zona de Cría**, manteniendo `⭐ Perfecto` global = `6×31 IVs`.
- **Paso 73.0:** Cría universal (excepto 19 bebés que evolucionan por tiempo escalado por `growthTier` + `Campana Alivio`) y bloqueo por mayor región desbloqueada.

### Requisitos y Decisiones Acordadas con Carlos
1. **Retirada de `bestNatures` / `bestAbilities` fijos globales:**
   - Eliminar la noción global rígida de "mejor naturaleza ★" y "mejor habilidad ★" en evaluación, ranking, PC, SafariDex y economía (ya no se marca ninguna naturaleza ni habilidad como ★ a nivel global).
   - Revisar si conviene limpiar o dejar inerte el cálculo basado en `species.bestNatures` / `species.bestAbilities` en `pokemonFactory.ts`, `economyEngine.ts`, `breedingZoneEngine.ts`, `evolutionEngine.ts` (`remapAbilityForEvolution`) y componentes UI (`PcHubView`, `SpeciesDetailSheet`, `BreedingZoneDetail`, `BreedingZoneCard`, `HabitatModals`, etc.).
2. **`⭐ Perfecto` global = `6×31 IVs`:**
   - Redefinir `isPerfectPokemon()` para que dependa exclusivamente de **`6×31 IVs`** (ignorando Shiny, Naturaleza y Habilidad), garantizando que los visitantes en hábitats (`+1 PE` por Perfecto), el valor económico en `economyEngine.ts`, las alertas/protecciones de Perfectos y los filtros de PC sigan funcionando de forma coherente y sin regresiones.
   - Revisar `calculateGeneticScore()` (y la fórmula económica de calidad genética / felicidad) para que no dependa de `bestNatures`/`bestAbilities` globales, manteniendo proporciones sanas.
3. **Selector estratégico opcional en cada Zona de Cría (`BreedingZoneState`):**
   - Añadir en cada Zona de Cría dos selectores opcionales:
     - **Naturaleza objetivo** (`targetNature?: NatureId | null`, por defecto `null` = `Ninguna`).
     - **Habilidad objetivo** (`targetAbility?: string | null`, por defecto `null` = `Ninguna`, listando las habilidades de la etapa final del grupo de la zona — o todas las relevantes si hay ramas).
   - **Comportamiento cuando es `Ninguna` (defecto):** igualdad total entre naturalezas/habilidades; el ranking, alertas de mejor reproductor y `autoReplaceBreeders` priorizan solo por IVs / `6×31` / etapa / nivel.
   - **Comportamiento cuando se elige Naturaleza y/o Habilidad objetivo:**
     - El ranking de candidatos de esa zona, las alertas `⚠️` de mejor reproductor disponible y la autosustitución (`autoReplaceBreeders`) potencian y priorizan los ejemplares que cumplan los objetivos elegidos en esa zona (proyectando habilidad por slot si es pre-evolución).
     - En la UI de `BreedingZoneDetail` (y badges de candidatos/padres dentro de la zona), resaltar visualmente cuándo un Pokémon cumple la naturaleza y/o habilidad objetivo configurada en esa zona.
     - Al vaciar la zona (`groupId: null`), resetear `targetNature: null` y `targetAbility: null`.
   - Mantener compatibilidad limpia con `saveVersion: 2` (campos opcionales en `BreedingZoneState`).
4. **Fuera de alcance en este paso:**
   - NO implementar todavía la cría universal, bebés por tiempo ni el bloqueo regional (eso pertenece al **Paso 73.0**).

### Reglas y Validación
- Analizar críticamente en `siguiente paso` cómo debe actuar `remapAbilityForEvolution()` al retirar `isBestAbility()` (ej. coincidencia exacta → mismo índice de slot → fallback slot 0) y qué peso exacto deben tener `targetNature` y `targetAbility` en el comparador de zona frente a los IVs.
- Actualizar y añadir tests unitarios en Vitest cubriendo `isPerfectPokemon` (`6×31`), igualdad total con `Ninguna`, prioridad de `targetNature`/`targetAbility` en alertas y `autoReplaceBreeders`, y reseteo al vaciar zona.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
