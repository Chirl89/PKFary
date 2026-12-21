# Paso 28.0 — Separación de Ramas Evolutivas y Limpieza de `inheritedBranchId`

* **Estado:** Congelado (Implementado y fusionado en `main`)
* **Versión resultante:** `0.29.0`
* **Complejidad:** Baja
* **Modelo utilizado:** Gemini 4 Neon (recomendado: Gemini 4 Carbon / Hydrogen / Neon)

---

## 1. Problema Detectado
Al criar una especie con evolución ramificada (ej. pareja de **Raichu `#26`**), las crías (*Pichu* / *Pikachu*) nacen con `inheritedBranchId: 26`. Si el jugador elegía evolucionar manualmente ese *Pikachu* a otra rama (**Raichu de Alola `#10000`**):
1. `applyEvolutionToInstance()` solo eliminaba `inheritedBranchId` cuando `inheritedBranchId === newSpecies.id`, dejando `inheritedBranchId: 26` pegado al **Raichu de Alola**.
2. `getSpeciesGroupId()` comprobaba `inheritedBranchId` antes que `resolveSingleFinalStageId(speciesId)`, atrapando a **Raichu de Alola (`#10000`)** dentro de la tarjeta de **Raichu (`#26`)**, evaluando sus ★ contra las mejores naturalezas/habilidades de Raichu y mostrando la etiqueta residual `Rama: Raichu`.

## 2. Solución Implementada
1. **`src/data/speciesCatalog.ts` (`getSpeciesGroupId`):** Invertido el orden de precedencia para resolver siempre `resolveSingleFinalStageId(speciesId)` primero y aplicar `inheritedBranchId` únicamente cuando la especie sigue siendo una pre-evolución ramificada sin rama física decidida (`singleFinal === null`).
2. **`src/engine/evolutionEngine.ts` (`applyEvolutionToInstance`):** Limpieza de `inheritedBranchId` siempre que `newSpecies.isFinalStage`, `inheritedBranchId === newSpecies.id` o `!canReachEvolutionTarget(newSpecies.id, inheritedBranchId)` (cubre también ramificaciones intermedias como *Wurmple → Cascoon*).
3. **`src/engine/habitatEngine.ts` (`migrateSpeciesConfigsToFinalStage`):** Saneamiento automático de partidas existentes al cargar local, importar JSON o sincronizar desde la nube: elimina `inheritedBranchId` obsoleto en Pokémon con etapa final única y reubica en su propia tarjeta cualquier reproductor que hubiera quedado mezclado en `breederUids` de otra rama.
4. **`tests/engine/incubationAndEvolution.test.ts`:** Añadidos 2 tests unitarios verificando la evolución manual *Pikachu (rama Raichu) → Raichu de Alola* y la migración de partidas ya afectadas (**81/81 tests Vitest** en verde).
