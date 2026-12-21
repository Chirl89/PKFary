# Paso 31.0: Reemplazo en Hábitat Lleno con Fallback Compatible

* **Estado:** Implementado y congelado (`v0.32.0`)
* **Complejidad:** Baja
* **Modelo sugerido:** Gemini 4 Carbon / Hydrogen
* **Rama:** `paso-31` (fusionada en `main`)

---

## 1. Decisiones Técnicas Acordadas
1. **Fallback de reemplazo cuando todos los hábitats compatibles están llenos (`enforceAutoReleaseForGroup`):**
   - Si `targetHabitatId === null` (*"Solo soltar"*), se mantiene la liberación directa sin tocar ningún hábitat.
   - Si `targetHabitatId !== null`, se construye la lista ordenada de candidatos: primero `targetHabitatId` (solo si el ejemplar concreto es compatible) y después el resto de `getCompatibleHabitatIds(displacedSpecies)` desbloqueados con `capacity > 0`.
   - En el primer hábitat candidato donde exista un ocupante no-Shiny y no-Legendario con menor valor `₽` (`calculateVisitorCaptureReward`), el ejemplar desplazado lo sustituye (desempatando por menor `calculateGeneticScore`), resolviendo tanto pre-evoluciones con menos tipos que su etapa final (ej. *Charmander* en `Fuego` cuando *Charizard* apunta a `Volador`) como especies de doble tipo cuyo hábitat preferido está lleno de ejemplares más caros.

---

## 2. Verificación Final
- `npm.cmd run lint`: 0 errores / 0 warnings.
- `npm.cmd run test`: 87/87 tests en verde (14 suites).
- `npm.cmd run build`: `tsc -b && vite build` PWA en verde.
