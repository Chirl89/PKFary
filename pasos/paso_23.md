# Paso 23.0 — Búsqueda de Pareja con PE, Filtro Sin Pareja y Compatibles en Hábitats Bloqueados

* **Estado:** Implementado y congelado (`v0.24.0`)
* **Complejidad:** Media
* **Modelo utilizado:** Gemini 4 Neon

---

## 1. Objetivo
1. Añadir un botón **`💞 Buscar pareja`** dentro de la ficha de especie (`SpeciesDetailSheet`) que redirija a la zona donde se capturó el Pokémon (con fallback automático), indicando su coste y permitiendo gastar **PE** para mejorar la probabilidad de encontrar el género contrario de esa especie.
2. Añadir el filtro rápido **`Sin pareja`** en Zona de Cría (`PcHubView`).
3. Mostrar en los **hábitats sin desbloquear** (`HabitatsView`) la cantidad de especies compatibles que posee el jugador (destacando las urgentes sin ningún hábitat abierto) para priorizar qué hábitat desbloquear antes.

---

## 2. Decisiones Técnicas Consolidadas
- **`capturedZoneId?: string`** añadido de forma opcional en `PokemonInstance` (`saveVersion: 1` retrocompatible).
- **Cebo de Pareja (`5 PE`):** `MATE_SEARCH_PE_COST = 5`, `MATE_SEARCH_SPECIES_CHANCE = 0.45` (45 % por encuentro de aparecer la especie objetivo) y `MATE_SEARCH_GENDER_CHANCE = 0.85` (85 % de salir del género contrario).
- **Exclusiones:** Legendarios (captura única), Ditto (sin género) y especies que ya tienen `♂ + ♀` no muestran el botón ni entran en el filtro `Sin pareja`.
- **Hábitats bloqueados:** `getLockedHabitatCompatibleStats()` cuenta especies distintas poseídas compatibles y separa `urgentSpeciesIds` (sin ningún hábitat abierto aún), visible en el carrusel móvil, el panel `2×9` de PC y la tarjeta de desbloqueo con sprites.

---

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 75/75 tests en verde.
- `npm.cmd run build`: `tsc -b && vite build` + PWA en verde.
