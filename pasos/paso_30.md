# Paso 30.0: Marca de Perfectos (`⭐`/`🌟`), Desempates Deterministas y Tasa Shiny Escalonada

* **Estado:** Implementado y congelado (`v0.31.0`)
* **Complejidad:** Baja–Media
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5
* **Rama:** `paso-30` (fusionada en `main`)

---

## 1. Decisiones Técnicas Acordadas
1. **Definición de Pokémon Perfecto (`isPerfectPokemon`):**
   - `6×31` IVs (`186`) + Naturaleza ★ + Habilidad ★ proyectadas a la etapa final de evaluación, **ignorando `isShiny`**.
   - Excluye pre-evoluciones ramificadas sin rama definida (`Eevee`/`Pikachu` salvaje) y contempla especies sin habilidades listadas (`#851 Magearna`).
   - En tarjetas de especie (`PcHubView`): **`⭐`** con 1 perfecto y **`🌟`** con 2 o más perfectos, más filtro rápido `⭐ Perfectos`.
2. **Desempates deterministas (`comparePokemonQualityDesc`):**
   - Jerarquía compartida entre motor y UI: `calculateGeneticScore` → `isPerfectPokemon` → etapa evolutiva (`isFinalStage` / `getEvolutionStageIndex`) → mayor nivel (`level`) → `uid`.
3. **Shiny unificado (`✨`/`💫`) y probabilidad escalonada:**
   - Todos los indicadores de Shiny pasan de `★` a **`✨`** (dejando `★` exclusivamente para Naturaleza/Habilidad); las parejas con **2 padres Shiny** muestran **`💫`** (`💫 2× Shiny · 1/2048`).
   - Se mantiene `+40` de `isShiny` en `calculateGeneticScore`, reforzando su peso real en cría con: **`1/8192`** (0 padres shiny), **`1/4096`** (1 padre shiny) y **`1/2048`** (2 padres shiny).

---

## 2. Verificación Final
- `npm.cmd run lint`: 0 errores / 0 warnings.
- `npm.cmd run test`: 85/85 tests en verde (14 suites).
- `npm.cmd run build`: `tsc -b && vite build` PWA en verde.
