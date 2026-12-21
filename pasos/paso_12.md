# Paso 12.0 — Herencia de Cría 40/40/20 en Naturaleza y Habilidad (CERRADO)

* **Estado:** Implementado y fusionado en `main` (`v0.13.0`).
* **Complejidad:** Baja.
* **Modelo utilizado:** Gemini 4 Neon.

## Decisiones clave cerradas con Carlos
1. **Herencia pura `40 % / 40 % / 20 %` en Naturaleza (`inheritNature`):**
   - `40 %` hereda la naturaleza del progenitor A, `40 %` del progenitor B y `20 %` aleatoria pura entre las 25 naturalezas (`NATURES`), eliminando el antiguo sesgo oculto ★ (`60 %` + `5 %` espontánea).
   - Con **Ditto**, mantiene el mismo `40 / 40 / 20` ya que Ditto posee una naturaleza válida.
2. **Herencia `40 % / 40 % / 20 %` en Habilidad (`inheritAbility`) con mapeo por slot:**
   - Pareja estándar: `40 %` progenitor A / `40 %` progenitor B / `20 %` aleatoria pura del pool de `childSpecies.abilities`.
   - Mapeo `mapParentAbilityToChild()`: busca coincidencia exacta por nombre en la etapa base y, si la evolución cambió el nombre de la habilidad (ej. *Butterfree* → *Caterpie*), mapea por índice de slot (`parentSpecies.abilities.indexOf(parent.ability)` → `childSpecies.abilities[slotIndex]`).
   - Con **Ditto (Opción B):** `40 %` del progenitor de la especie y `60 %` aleatoria pura de `childSpecies.abilities` (simétrico independientemente de qué progenitor sea Ditto).
3. **Evaluación de Naturaleza ★ sin cambios:**
   - Se mantiene la valoración de `bestNatures` por especie individual (no por etapa final), jugando con el `20 %` puro de mutación.

## Verificación final
* `eslint .`: 0 errores, 0 warnings.
* `vitest run`: 13/13 suites, 59/59 tests en verde (incluidos 2 nuevos tests estadísticos de `inheritNature`, `inheritAbility`, mapeo de slots y simetría con Ditto).
* `tsc -b && vite build`: build + PWA Service Worker en verde.
