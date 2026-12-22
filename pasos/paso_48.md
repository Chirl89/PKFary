# Paso 48.0 — Formas Regionales y Reactivación de Ramas Evolutivas (Hábitat + Objeto)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución tras `"procede"`)
* **Rama prevista:** `paso-48` (desde `main` `v0.48.0`)
* **Nivel de Complejidad:** Media-Alta (revisión y reactivación controlada de las 27 formas regionales y 16 ramas secundarias actualmente desactivadas en `src/data/speciesCatalog.ts`, clasificación caso a caso entre evolución por **hábitat/entorno** vs. **objeto en Zona de Cría** vs. **género/pareja cruzada**, actualización de zonas de expedición y tests de alcanzabilidad 100 % sin soft-locks).
* **Modelo de IA Sugerido:** **Gemini 4 Neon / Claude Sonnet 5.5** (`Gemini 4 Neon` para auditar el catálogo completo de 1.052 especies, `expeditions.ts` y `regions.ts` sin soft-locks; `Claude Sonnet 5.5` para ajustar motor, UI de vista previa/SafariDex y tests Vitest).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.48.0` (`main`, `eslint` 0/0, `vitest` 119/119, `tsc -b && vite build` PWA 53 entradas en verde, `saveVersion: 2`).
En el **Paso 42** se desactivaron temporalmente en `src/data/speciesCatalog.ts`:
- Las **27 formas regionales** (`species.isRegionalForm === true`, IDs congelados `10000..10026`).
- **16 ramas secundarias** en `DISABLED_SECONDARY_BRANCH_IDS`: `182 Bellossom`, `186 Politoed`, `199 Slowking`, `268/269 Cascoon/Dustox`, `292 Shedinja`, `368 Gorebyss`, `414 Mothim`, `475 Gallade`, `478 Froslass`, `892 Appletun`, `950 Kleavor`, `954 Overqwil`, `987 Ceruledge`, `1061/1069 Dipplin/Hydrapple`.

En los **Pasos 44 y 47** ya se construyó toda la infraestructura necesaria:
- `HABITAT_EVOLUTION_RULES` en `src/engine/constants.ts` (estrenado con `Eevee`).
- `ITEM_EVOLUTION_RULES` en `src/engine/constants.ts` y `src/data/items.ts` con los 7 objetos evolutivos permanentes por unidades (`piedra_solar`, `roca_del_rey`, `piedra_alba`, `mineral_negro`, `manzana_dulce`, `manzana_melosa`, `armadura_maldita`), más `BreedingZoneState.equippedItemId` y prioridad estricta `objeto equipado > hábitat/entorno > evolución lineal`.
- Guía evolutiva sin spoilers en `SafariDexView.tsx` (`getSpeciesEvolutionGuide()` en `src/engine/evolutionEngine.ts`) y vista previa `Evoluciona aquí → ?` (`getZoneEvolutionPreview()`).

### Objetivo del Paso 48.0
1. **Decisión caso a caso con Carlos antes de `"procede"`:**
   - Acordar la clasificación exacta de cada forma regional y rama secundaria:
     - **Por objeto en Zona de Cría (`ITEM_EVOLUTION_RULES`):** `Gloom + Piedra Solar → Bellossom`, `Poliwhirl + Roca del Rey → Politoed`, `Slowpoke + Roca del Rey → Slowking`, `Scyther + Mineral Negro → Kleavor`, `Kirlia (♂) + Piedra Alba → Gallade`, `Snorunt (♀) + Piedra Alba → Froslass`, `Applin + Manzana Dulce → Appletun`, `Applin + Manzana Melosa → Dipplin → Hydrapple`, `Charcadet + Armadura Maldita → Ceruledge` (y valorar si alguna forma regional usa objeto o hábitat).
     - **Por hábitat/entorno (`HABITAT_EVOLUTION_RULES`):** p. ej. `Pikachu → Raichu de Alola` (Psíquico), `Exeggcute → Exeggutor de Alola` (Dragón), `Cubone → Marowak de Alola` (Fantasma/Fuego), `Koffing → Weezing de Galar` (Hada), `Quilava → Typhlosion de Hisui` (Fantasma), `Dewott → Samurott de Hisui` (Siniestro), `Dartrix → Decidueye de Hisui` (Lucha), `Petilil → Lilligant de Hisui` (Lucha), `Rufflet → Braviary de Hisui` (Psíquico), `Goomy → Sliggoo de Hisui` (Acero).
     - **Por género / pareja cruzada / especial:** `Clamperl ♂/♀ → Huntail ↔ Gorebyss` (añadir a `MALE_ONLY`/`FEMALE_ONLY`/`CROSS_SPECIES_BREEDING_PAIRS`), `Burmy ♂ → Mothim` / `♀ → Wormadam`, `Wurmple → Silcoon/Cascoon`, `Nincada → Ninjask/Shedinja` (o método específico acordado con Carlos).
     - **Formas regionales base salvajes:** asegurar que `Sandshrew/Vulpix/Geodude de Alola`, `Growlithe/Voltorb/Qwilfish/Zorua de Hisui`, etc. están presentes en sus zonas icónicas de Alola/Galar/Hisui en `src/data/expeditions.ts`.
2. **Reactivación en catálogo y motor (`src/data/speciesCatalog.ts`, `src/engine/constants.ts`, `src/engine/evolutionEngine.ts`, `src/engine/breedingZoneEngine.ts`):**
   - Retirar el bloqueo de formas regionales y ramas reactivadas en `speciesCatalog.ts` (manteniendo corrección de `Tranquill ↛ Zoroark` y `Zorua → Zoroark`).
   - Verificar compatibilidad de hábitat de cría (`isSpeciesCompatibleWithHabitatBreeding`), actualización segura de `zone.groupId` cuando una pre-evolución evoluciona por objeto o hábitat dentro de una Zona de Cría, y herencia/autosuelta correcta para especies con ramas.
   - Asegurar que `getSpeciesEvolutionGuide()` en `SafariDexView` refleje con precisión todas las nuevas reglas (objeto, hábitat, género) sin spoilers.
3. **Tests y Verificación:**
   - Verificar en `tests/engine/expeditionEngine.test.ts` el cierre transitivo de **1.052/1.052 especies** alcanzables región a región sin soft-locks.
   - Añadir tests unitarios específicos en Vitest cubriendo evoluciones por objeto (dos zonas de `Slowpoke` en el mismo hábitat Agua: sin objeto `→ Slowbro` vs. con `Roca del Rey → Slowking`), evoluciones por hábitat de formas regionales, y `Clamperl ♂/♀ → Huntail ↔ Gorebyss`.
   - Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` (motor puro desacoplado de React en `src/engine/`, compatibilidad 100 % con `saveVersion: 2`, cero código muerto).
- No romper la paridad económica `×1` en formas regionales (`REGIONAL_FORM_VALUE_MULTIPLIER = 1.0`, Paso 35).
