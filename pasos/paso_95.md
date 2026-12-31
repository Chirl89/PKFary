# Paso 95.0 — Abastecimiento de Pareja entre Zonas de Cría, Popup de Naturaleza y Tope Offline `24 h`

* **Estado:** Implementado (Congelado en `v0.94.0`, adelantado antes del Paso 94.0)
* **Rama ejecutada:** `paso-95` (fusionada en `main`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Utilizado:** Gemini 4 Neon

---

## Resumen de Implementación y Decisiones Cerradas

1. **Abastecimiento de Pareja 1:1 entre Zonas de Cría (`src/types/index.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/incubationEngine.ts`, `src/engine/evolutionEngine.ts`, `src/store/gameStore.ts`):**
   - Campo opcional retrocompatible `supplySource?: { habitatId: HabitatId; zoneId: string } | null` en `BreedingZoneState` (`saveVersion: 2`).
   - Elegibilidad estricta **1:1** (`getEligibleSupplySourceZones`): zona origen activa compatible por etapa final (o evolución por entorno) con el hábitat destino, con ambos géneros posibles (`getSpeciesGenderMode === 'both'`) y sin abastecer ya a otra zona.
   - Transferencia automática (`processBreedingZoneSupplyForSource`) ejecutada tras `autoReplaceBreeders` y `syncZoneTeamCandidate` e **independientemente de `autoRelease`**: transfiere el primer `♂` y la primera `♀` excedentes del Rancho origen a `breederUids` de la zona destino hasta completar `2/2`, **excluyendo Shinies, Favoritos y los 19 Pokémon bebé** (Opción A: los bebés crecen en el Rancho origen y se transfieren automáticamente al evolucionar).
   - Auto-desactivación automática al completar `2/2`, asignar manualmente en la zona destino, vaciar/cambiar la zona origen o desvincular manualmente.
   - UI integrada en `AssignPcToZoneModal.tsx` (pestaña `🔗 Desde otra zona`), `HabitatBreedingPanel.tsx`, `AllBreedingZonesPanel.tsx`, `BreedingZoneCard.tsx` y `BreedingZoneDetail.tsx`.
2. **Popup HGSS de Naturaleza Objetivo (`src/components/NaturePickerModal.tsx`, `src/components/BreedingZoneDetail.tsx`):**
   - Reemplazado el `<select>` nativo de naturaleza objetivo por un botón que abre un modal HGSS con `Ninguna` y las `25` naturalezas con chips `+10% Stat` (verde), `-10% Stat` (rojo) y `Neutra (±0%)`.
3. **Tope de Progreso Offline `24 h` (`src/engine/constants.ts`, `src/components/OfflineSummaryModal.tsx`, `src/data/helpGuide.ts`):**
   - `MAX_OFFLINE_DT_SECONDS` ampliado de `28_800` (`8 h`) a **`86_400` (`24 h`)**; actualizados badge `"Tope máximo 24 h"` y `helpGuide.ts`.
4. **Cobertura Vitest y Sanity Check:**
   - Nueva suite `tests/engine/breedingZoneSupply.test.ts` (5 tests) y actualización de `tests/engine/economyAndSimulation.test.ts`.
   - `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (`33` suites / `231` tests en verde) y `npm.cmd run build` (`tsc -b && vite build` PWA 78 entradas en verde).
