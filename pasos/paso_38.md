# Paso 38.0 — Herencia de IVs `2+2+2` con Deriva Simétrica `±5`

* **Estado:** Implementado y congelado (`v0.39.0`)
* **Complejidad:** Baja
* **Modelo sugerido:** Gemini 4 Carbon / Hydrogen
* **Rama:** `paso-38` (fusionada en `main` y eliminada)

---

## 1. Objetivo
Reemplazar la herencia de IVs `3+3` con mutación del 25 % (que actuaba casi como una fotocopiadora en padres perfectos con `93,75 %` de `6×31` y progresaba despacio desde padres silvestres) por un modelo `2+2+2` con deriva controlada `±5`, manteniendo mayoría de perfectos con padres `6×31` pero introduciendo variabilidad natural y margen simétrico de mejora y empeora.

## 2. Decisiones Técnicas Consolidadas
1. **Constantes de dominio (`src/engine/constants.ts`):** sustituidas `IV_MUTATION_CHANCE` y `IV_MUTATION_POSITIVE_BIAS` por `IV_INHERITED_PER_PARENT = 2`, `IV_VARIATION_CHANCE = 0.5` e `IV_VARIATION_MAX_DELTA = 5`.
2. **Herencia `2+2+2` Opción B (`src/engine/breedingEngine.ts`):**
   * `2` stats heredados exactamente del progenitor A (`fromParentA`).
   * `2` stats heredados exactamente del progenitor B (`fromParentB`).
   * `2` stats variables (`variedStats`): cada stat elige como base uno de los dos progenitores al azar (`50 %` A / `50 %` B, evitando regresión a la media cuando los padres difieren) y aplica deriva simétrica: `50 %` mantiene el valor exacto (`0`), `25 %` mejora `+1..+5` y `25 %` empeora `-1..-5`, siempre acotado en `0..31`.
   * Resultado con padres `6×31`: `56,25 %` `6×31` (`0,75²`), `37,5 %` `5×31` (`26..30`) y `6,25 %` `4×31`.
3. **Retrocompatibilidad total (`saveVersion: 1`):** cero cambios en `SaveState`, UI o migraciones.
4. **Tests (`tests/engine/breedingEngine.test.ts`):** validación estructural `2+2+2` sin repetidos y tests estadísticos deterministas (`4.000` muestras) verificando distribución con padres `6×31` y simetría `50/25/25` con padres medios (`15/31`).

## 3. Validación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 94/94 tests Vitest en verde (14 suites).
* `npm.cmd run build`: `tsc -b && vite build` PWA (53 entradas precacheadas) en verde.
