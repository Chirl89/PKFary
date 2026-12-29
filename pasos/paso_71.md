# Paso 71.0 — Catálogo Oficial PokéAPI (Tipos y Habilidades WikiDex ES)

* **Estado:** Implementado y congelado (`v0.72.0`, integrado en `main`)
* **Rama ejecutada:** `paso-71` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media-Alta (script ETL reproducible contra PokéAPI sobre `1.052` especies + formas regionales `10000..10026`, normalización de nombres oficiales en español de España, remapeo de habilidades y verificación integral de tests)
* **Modelo de IA Sugerido:** **Gemini 4 Neon**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.71.0` (`main`, `eslint` 0/0, `vitest` 20 suites / 153 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Hasta ahora `src/data/species.json` (`1.052` especies, incluidas las `27` formas regionales congeladas en IDs `10000..10026` en `scripts/regional-id-map.json`) obtenía sus **tipos** y **habilidades** desde el ROM-hack *Pokémon ChirlGold* (`scripts/extract-chirlgold.mjs`), que incluye buffs/tipos modificados y habilidades no oficiales o recortadas.

Carlos ha aprobado una nueva secuencia de 3 pasos prioritarios antes de retomar los lotes de arte `Nv. 1` (ahora Pasos 74.0 y 75.0):
- **Paso 71.0 (este paso):** Sustituir **tipos** y **habilidades** en `src/data/species.json` por los datos oficiales **Gen 9 en español de España** (equivalentes 1:1 a **WikiDex**) usando **PokéAPI** como fuente estructurada reproducible.
- **Paso 72.0:** Retirar `bestNatures`/`bestAbilities` globales fijos, añadir selector estratégico de Naturaleza/Habilidad objetivo en cada Zona de Cría y fijar `⭐ Perfecto` global = `6×31 IVs`.
- **Paso 73.0:** Cría universal (excepto 19 bebés que evolucionan por tiempo escalado por `growthTier` + `Campana Alivio`) y bloqueo por mayor región desbloqueada.

### Decisiones Acordadas con Carlos
1. **Fuente de datos:** Usar **PokéAPI** (tipos y habilidades oficiales Gen 9, incluyendo habilidad oculta, con nombres oficiales en español de España equivalentes a WikiDex), sin scraping HTML frágil.
2. **Partidas existentes:** Carlos indicó que no hace falta complicar el motor por compatibilidad retroactiva de partidas antiguas (incluso acepta borrado limpio), aunque conviene mantener `remapAbilityForEvolution` y remapeo limpio de slots de habilidad sin romper `saveVersion: 2`.
3. **Alcance estricto del Paso 71.0:**
   - Crear un script ETL reproducible (p. ej. `scripts/sync-pokeapi-types-abilities.mjs`) que:
     - Mapee las `1.052` especies de `src/data/species.json` (incluyendo las `27` formas regionales `10000..10026` y slugs especiales como `nidoran-f`, `nidoran-m`, `basculin-white-striped`, Paradoja, etc.) contra PokéAPI.
     - Actualice únicamente `types` (en español oficial válido dentro de los 18 tipos de `HabitatType`) y `abilities` (en orden oficial slot 1, slot 2, oculta, sin duplicados y en español oficial WikiDex).
     - Conserve intactos `id`, `rawId`, `isRegionalForm`, `name`, `slug`, `stats`, `evolvesTo`, `baseStageId`, `isFinalStage`, `isLegendary`, `isDitto`, `hasGender`, `growthTier`.
     - Actualice `bestAbilities` de forma temporal/consistente (solo para que no queden habilidades inexistentes antes del Paso 72.0, donde se retirarán `bestNatures`/`bestAbilities` fijos globales).
   - Verificar que todas las funciones de remapeo de habilidades (`remapAbilityForEvolution`, `mapParentAbilityToChild`), el catálogo `speciesCatalog.ts`, las `72` zonas de `expeditions.ts` (que derivan sus tipos de `species.json`) y las reglas de hábitat/evolución siguen 100 % coherentes.
   - NO implementar todavía el selector manual de Naturaleza/Habilidad (Paso 72.0) ni los cambios de cría/bebés/bloqueo regional (Paso 73.0).

### Reglas y Validación
- Verificar que las `1.052/1.052` especies tienen `1–2` tipos válidos (de los 18 de PKFary) y `1–3` habilidades no vacías en español oficial sin textos en inglés ni duplicados.
- Revisar y actualizar los tests Vitest que dependan de tipos/habilidades concretos de ChirlGold que hayan cambiado al oficial (ej. especies con tipo o habilidad distinta en Gen 9).
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
