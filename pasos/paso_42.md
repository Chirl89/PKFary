# Paso 42.0 — Catálogo Limpio, Tiempos/Rarezas por Etapa Final, Monogénero, Ditto Único y Fixes Rápidos

* **Estado:** Implementado y congelado (`v0.43.0`, fusionado en `main`)
* **Rama prevista:** `paso-42` (desde `main` `v0.42.0`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Sugerido:** **Gemini 4 Neon** (auditoría transversal de catálogo/tests de 1.052 especies y 72 zonas) o **Claude Sonnet 5.5** (implementación ágil de motor + UI).

---

## 1. Objetivo del Paso
Corregir las inconsistencias estructurales del catálogo y la progresión antes de construir los popups (Paso 43) y la gran refactorización de Zona de Cría por Hábitat (Paso 44):

1. **Tiempos reales de cría e incubación (`growthTier` por etapa final):**
   - Corregir `src/engine/breedingEngine.ts` para usar el `growthTier` de la **etapa final de la línea** (`groupSpecies.growthTier`) en lugar de `baseSpecies.growthTier` (que clasificaba erróneamente como `fast` a 273 especies base, incluyendo iniciales y pseudolegendarios).
   - Sin alterar precios de captura (`economyEngine.ts` ya evaluaba `species.growthTier`).
2. **Rarezas reales de expedición por etapa final:**
   - Corregir `getStaticBaseZonePool()` en `src/engine/expeditionEngine.ts` para clasificar `common / uncommon / rare / special` usando la **etapa final de la línea** (y marcando iniciales/pseudolegendarios/Eevee como `rare`), de modo que `Weedle`/`Caterpie` sean comunes y `Bulbasaur`/`Charmander`/`Squirtle`/`Dratini` sean claramente menos probables.
3. **Desactivación temporal de 27 formas regionales y ramas secundarias:**
   - Filtrar limpiamente en `src/data/speciesCatalog.ts` (mediante conjunto `DISABLED_SPECIES_IDS`, sin borrar datos del extractor para reactivación futura) las **27 formas regionales** (`10000..10026`) y las **ramas evolutivas secundarias**, corrigiendo además el enlace anómalo `Tranquill → Zoroark`.
   - Mantener intactas todas las evoluciones lineales cross-gen (`Scyther → Scizor`, `Onix → Steelix`, etc.) y a **`Eevee`** (preparado para evolución por zona de cría de hábitat en Paso 44).
   - Recalibrar automáticamente los contadores de `regions.ts`, `expeditions.ts` y tests de alcanzabilidad (`0` soft-locks).
4. **Especies monogénero, parejas cruzadas y evoluciones especiales (`Tyrogue` y `Cosmoem`):**
   - Solo llevan género fijo (`male_only` / `female_only`) las especies con contraparte natural; el resto (incluyendo `Chansey/Blissey`, `Kangaskhan`, `Jynx`, `Throh`, `Sawk`, `Combee/Vespiquen`, `Salandit/Salazzle`, `Lilligant`, `Florges`, `Tinkaton`, etc.) mantienen género `50/50` (`♂ / ♀`).
   - **Parejas cruzadas (`♂ ↔ ♀` y `50/50` con Ditto):**
     - `Nidoking ♂` (`Nidoran♂/Nidorino`) ↔ `Nidoqueen ♀` (`Nidoran♀/Nidorina`) → `50 %` `Nidoran♂` / `50 %` `Nidoran♀`.
     - `Tauros ♂` ↔ `Miltank ♀` → `50 %` `Tauros` / `50 %` `Miltank`.
     - `Volbeat ♂` ↔ `Illumise ♀` → `50 %` `Volbeat` / `50 %` `Illumise`.
     - `Braviary ♂` (`Rufflet`) ↔ `Mandibuzz ♀` (`Vullaby`) → `50 %` `Rufflet` / `50 %` `Vullaby`.
     - `Grimmsnarl ♂` (`Impidimp/Morgrem`) ↔ `Hatterene ♀` (`Hatenna/Hattrem`) → `50 %` `Impidimp` / `50 %` `Hatenna`.
     - `Solgaleo ♂` ↔ `Lunala ♀` → `Cosmog` (y `Cosmoem` evoluciona automáticamente según la hora local: **08:00–19:59 → `Solgaleo ♂`**, **20:00–07:59 → `Lunala ♀`**).
     - **Familia `Tyrogue` (`50/50 ♂/♀`):** `Hitmonchan ♂` (`male_only`), `Hitmonlee ♀` (`female_only`) y `Hitmontop` (`♂/♀`). Evolución automática de `Tyrogue`: si `♂` → `80 %` `Hitmonchan ♂` / `20 %` `Hitmontop ♂` (`40 % / 10 %` global); si `♀` → `80 %` `Hitmonlee ♀` / `20 %` `Hitmontop ♀` (`40 % / 10 %` global). Cría compatible entre cualquier `♂` (`Hitmonchan`/`Hitmontop`) y cualquier `♀` (`Hitmonlee`/`Hitmontop`), produciendo `Tyrogue`.
   - **Ramas secundarias desactivadas temporalmente (12 líneas):** `Bellossom`, `Politoed`, `Slowking`, `Kleavor`, `Cascoon/Dustox`, `Gallade`, `Shedinja`, `Froslass`, `Gorebyss`, `Mothim`, `Appletun/Dipplin/Hydrapple`, `Ceruledge` (+ las 27 formas regionales y corrección de `Tranquill → Zoroark`). `Eevee`, `Tyrogue` y `Cosmoem` quedan activos con sus reglas especiales.
5. **Ditto único en toda la partida:**
   - Excluir a `Ditto` (`#132`) del pool salvaje de expediciones si el jugador ya posee un Ditto.
   - Bloquear la suelta manual y el alojamiento en hábitats del Ditto único (protección permanente en PC/Cría).
6. **Fixes rápidos de UI:**
   - Eliminar el bloque de `★ Naturalezas` en `src/views/SafariDexView.tsx`.
   - En `src/views/HabitatsView.tsx`, mostrar en los hábitats bloqueados como pendientes **únicamente** las especies que actualmente **no pueden entrar en ningún otro hábitat desbloqueado** (`urgentSpeciesIds`, ej. si `Planta` está desbloqueado, `Bulbasaur` no cuenta como pendiente en `Veneno`).

---

## 2. Riesgos y Puntos de Validación Crítica
* **Soft-locks en expediciones/regiones:** Al desactivar 27 formas regionales y ramas secundarias, ninguna zona de las 72 puede quedar vacía ni impedir el 100 % de ninguna región. Se validará con el test exhaustivo de cierre transitivo en `tests/engine/expeditionEngine.test.ts`.
* **Evoluciones `Tyrogue` (`Hitmonlee`/`Hitmonchan`/`Hitmontop`) y `Cosmoem` (`Solgaleo`/`Lunala`):** Pendiente de confirmar con Carlos si `Hitmonchan` (Kanto) y `Lunala` (Legendario) se desactivan temporalmente o se mantienen como especies independientes.
* **Tests existentes:** Varios tests en `tests/engine/` asumen `1.052` especies activas, formas regionales activas o `Bulbasaur` en `common`. Se actualizarán en sincronía con las nuevas invariantes.

---

## 3. Notas de Decisión (Cerradas por Carlos)
* `Tyrogue` (`50/50`): `♂ → 80 % Hitmonchan ♂ / 20 % Hitmontop ♂`; `♀ → 80 % Hitmonlee ♀ / 20 % Hitmontop ♀`; cruces válidos entre `Hitmonchan ♂`, `Hitmonlee ♀` y `Hitmontop ♂/♀`.
* `Cosmoem`: evoluciona automáticamente por hora local (`08:00–19:59` → `Solgaleo ♂`, `20:00–07:59` → `Lunala ♀`) y `Solgaleo ♂ ↔ Lunala ♀` crían `Cosmog`.
* Todas las especies sin contraparte (incluidas `Vespiquen`, `Salazzle`, `Chansey`, `Kangaskhan`, `Throh`, `Sawk`, etc.) se mantienen `50/50`.
* Listo para ejecutar en rama `paso-42` tras recibir `"procede"`.
