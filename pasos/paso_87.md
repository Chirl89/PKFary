# Paso 87.0 — Confirmación y Reemplazo Bidireccional Cría ↔ Equipo

* **Estado:** Implementado y congelado (`v0.88.0`, rama `paso-87` fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media
* **Modelo Utilizado:** Gemini 4 Neon

---

## Resumen Cerrado
- **Sentido `Cría (Pareja) → Equipo de Combate`:**
  - `getBreederReplacementInfo()` y `addBreederToBattleTeam()` en `src/engine/breedingZoneEngine.ts` (con `keepReplacedInPc: true` en `replaceBreederInBreedingZone()` para que `autoRelease` nunca mande al hábitat al reproductor que va al Equipo).
  - Modal reutilizable `src/components/ConfirmBreederToTeamModal.tsx` integrado en `PokemonDetailModal.tsx`, `BreedingZoneDetail.tsx` y `SpeciesDetailSheet.tsx`.
- **Sentido `Equipo de Combate → Zona de Cría (Pareja / Rancho)`:**
  - `replaceOrDetachBattleTeamMember()` y `getBattleTeamReplacementCandidates()` en `src/engine/teamEngine.ts`, más soporte `{ detachFromBattleTeam, teamReplacementUid }` en `assignPokemonToBreedingZone()`.
  - Modal reutilizable `src/components/ConfirmTeamToBreedingModal.tsx` integrado en `BreedingZoneDetail.tsx` (junto con badge `⚔️ Equipo` y corrección `1× XP` → `0,1× XP`) y `SpeciesDetailSheet.tsx`.
  - Exclusión de miembros del Equipo en `assignFamilyToBreedingZone()`, `AssignPcToZoneModal.tsx` y `SendFamilyToBreedingModal.tsx`.
- **Verificación:** `eslint` 0/0, `vitest` 26 suites / 200 tests (3 tests nuevos en `tests/engine/teamAndFavorites.test.ts`) y `tsc -b && vite build` PWA 78 entradas en verde.
