# Paso 59.0 — Crianza Gen 9 (IVs 3/5, Nat 20/20/60, Hab 40/40/20 y 40/60 Ditto), PE Solo Capturas y Huevos Huérfanos (+ micro-lote arte)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución en rama `paso-59` tras `"procede"`)
* **Rama prevista:** `paso-59` (desde `main` `v0.59.0`)
* **Nivel de Complejidad:** Media-Alta (refactor de herencia genética en `breedingEngine.ts`, recalibrado de PE en `economyEngine.ts`, corrección de huevos huérfanos en `incubationEngine.ts` + actualización de textos de Tienda y suite Vitest + micro-lote de arte SoulSilver)
* **Modelo de IA Sugerido:** **Claude Opus 5.5 / Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.59.0` (`main`, `eslint` 0/0, `vitest` 139/139, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Carlos ha acordado ajustar tres pilares del motor de cría/incubación y de Puntos Especiales (`PE`), manteniendo **sin cambios** los costes actuales en `PE` (`5 PE` buscar pareja, `10 PE` Radar Legendario, `15–50 PE` objetos especiales de Tienda):

1. **Crianza estilo últimas generaciones (WikiDex) con herencia repartida:**
   - **IVs (`src/engine/breedingEngine.ts` + `src/engine/constants.ts`):** sustituir el modelo actual `2+2+2` con deriva `±5` por herencia oficial Gen 6–9:
     - Sin **Lazo Destino**: se heredan **3 IVs** al azar de entre las 6 estadísticas (cada estadística elegida toma el valor del progenitor A o del B al 50/50, sin repetir estadística); los **3 IVs restantes** se generan de forma totalmente aleatoria en `0..31`.
     - Con **Lazo Destino** equipado en la Zona de Cría: se heredan **5 IVs** al azar entre ambos progenitores (50/50 por estadística elegida); el **1 IV restante** se genera aleatoriamente en `0..31`.
   - **Naturaleza (`inheritNature`):**
     - Sin **Piedra Eterna**: **`20 %` progenitor A / `20 %` progenitor B / `60 %` aleatoria** entre las 25 naturalezas (`40 %` total de heredar de los padres).
     - Con **Piedra Eterna**: **`50 %` progenitor A / `50 %` progenitor B** (`0 %` aleatoria).
   - **Habilidad (`inheritAbility`):** mantener el reparto exacto acordado con Carlos: **`40 %` progenitor A / `40 %` progenitor B / `20 %` aleatoria** (con mapeo por índice de slot entre etapa final y etapa base) y **`40 %` progenitor no-Ditto / `60 %` aleatoria** al criar con Ditto.
   - Actualizar las descripciones de `Lazo Destino` y `Piedra Eterna` en `src/data/items.ts` para reflejar los porcentajes y reglas exactas.

2. **PE exclusivamente por capturas de visitantes (`src/engine/economyEngine.ts`):**
   - Eliminar el PE pasivo por segundo (`specialPointsPerSec = 0` en hábitats).
   - En `calculateVisitorCaptureReward(pokemon)`:
     - **`+1 PE`** si es **Pokémon Perfecto** (`isPerfectPokemon(pokemon)` en lugar de `calculateGeneticScore >= 170`).
     - **`+10 PE`** si es **Shiny** (`pokemon.isShiny`).
     - **`+10 PE`** si es **Legendario** (`species.isLegendary`).
     - Acumulativos: un **Legendario Shiny Perfecto** otorga exactamente **`21 PE`** (`10 + 10 + 1`).
   - **NO** multiplicar ningún coste de PE en Tienda ni en Expediciones.

3. **Huevos huérfanos directos al hábitat compatible (`src/engine/incubationEngine.ts`):**
   - Bug actual: `if (targetZone && targetZone.groupId !== null)` no comprueba si la zona sigue ocupada por la **misma especie/familia** que puso el huevo; si la zona se vació va al PC, y si se puso otra especie distinta se cuela en la cola de esa otra especie.
   - Comportamiento requerido: verificar que `targetZone.groupId === getPokemonGroupId(newborn)` (misma familia). Si la especie que puso el huevo ya fue retirada o sustituida de esa Zona de Cría, **enviar al recién nacido directamente a un hábitat compatible con hueco** (priorizando `egg.habitatId` si es compatible y tiene hueco; si no, otro hábitat compatible desbloqueado con hueco; y solo al PC si no hay ningún hábitat compatible con plaza libre).

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Siguiendo la cola continua de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, 1 llamada por imagen, sin reintentos ante `503`/`429` y sin bloquear el paso):
1. **`public/habitats/fuego_lv10.webp`** (*Santuario del Volcán*, `768×384`, `~180–196` casillas `> 164` de `lv9`) → cierra **Fuego `10/10`**.
2. Si `fuego_lv10` sale bien y hay capacidad, iniciar la cola de **17 Zonas de Cría dedicadas (`480×160` WebP)** con **`public/breeding/bicho.webp`** (plantilla validada de `public/breeding/fuego.webp`: corral central ~76 % con 1/4 nido + 3/4 patio y márgenes laterales temáticos de bosque/troncos/telarañas ~12 % a cada lado).

---

### Reglas y Validación
- No cambiar `saveVersion: 2`.
- Actualizar tests unitarios existentes en `tests/engine/breedingEngine.test.ts`, `tests/engine/economyAndSimulation.test.ts`, `tests/engine/rebalanceAndEggShop.test.ts`, `tests/engine/incubationAndEvolution.test.ts` y añadir tests explícitos para:
  - Herencia Gen 9 (`3` IVs sin Lazo / `5` IVs con Lazo + aleatorios `0..31`).
  - Naturaleza `20/20/60` (`50/50` con Piedra Eterna) y Habilidad `40/40/20` (`40/60` Ditto).
  - PE `0` pasivo y recompensas exactas `1 / 10 / 10 / 21`.
  - Huevo huérfano (zona vaciada o cambiada a otra especie) enviado automáticamente a hábitat compatible.
- Validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
