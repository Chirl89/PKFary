# Paso 77.0 — Fix de Protección de Género y Autosuelta en Pre-evoluciones Ramificadas

* **Estado:** Implementado y congelado (`v0.78.0`, fusionado en `main`)
* **Rama:** `paso-77` (eliminada tras merge `--no-ff`)
* **Nivel de Complejidad:** Baja
* **Modelo de IA Sugerido:** **Gemini 4 Carbon / Hydrogen**

---

## Resumen de lo Ejecutado
1. Exportada `canSpeciesReach()` en `src/data/speciesCatalog.ts`.
2. Creado `isPokemonProtectedLineageBackup()` en `src/engine/habitatEngine.ts` e integrado en `getPokemonExposureWarning()` y `enforceAutoReleaseForBreedingZone()` (`src/engine/breedingZoneEngine.ts`):
   - Pre-evoluciones ramificadas (`Pikachu`, `Pichu`, `Eevee`, `Poliwhirl`, `Gloom`, `Slowpoke`, etc.) reconocen a sus descendientes evolucionados protegidos (`Raichu`, `Vaporeon`, etc.) como respaldo de especie y género.
   - Etapas finales (ej. `Raichu de Alola`, `Flareon`) siguen exigiendo coincidencia estricta de `groupId` para no desproteger nunca el último ejemplar de una rama o forma regional.
3. Añadidos 2 tests de regresión en `tests/engine/breedingZonesV2.test.ts` (**21 suites / 165 tests** en verde, `eslint` 0/0, `tsc -b && vite build` PWA 77 entradas).
