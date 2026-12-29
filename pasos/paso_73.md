# Paso 73.0 — Cría Universal (excepto 19 Bebés por Tiempo) y Bloqueo Regional

* **Estado:** Implementado y congelado (`v0.74.0`, fusionado en `main` el `2026-12-29`)
* **Rama prevista:** `paso-73` (desde `main` `v0.73.1`)
* **Nivel de Complejidad:** Alta (reestructuración profunda de reglas de cría, 19 Pokémon bebé con evolución por tiempo escalada por `growthTier` + `Campana Alivio`, mezcla de etapas/formas regionales, bloqueo transversal por mayor región desbloqueada en evoluciones/cría/SafariDex y caso especial `Tauros + Ditto`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.73.1` (`main`, `eslint` 0/0, `vitest` 20 suites / 157 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 71.0 se sincronizaron tipos y habilidades oficiales Gen 9 ES desde PokéAPI (`1.052/1.052` especies) y en el Paso 72.0 se retiraron `bestNatures`/`bestAbilities` globales, dejando `⭐ Perfecto = 6×31 IVs`, selectores estratégicos opcionales en Zona de Cría (Opción A) y datos oficiales de 25 naturalezas + 286 descripciones ES de habilidades.

### Requisitos y Decisiones Acordadas con Carlos
1. **Cría Universal (excepto los 19 Pokémon Bebé):**
   - Habilitar la cría para **todas las etapas evolutivas** (no solo etapa final), salvo los **19 Pokémon bebé oficiales** verificados en `src/data/species.json`: `Pichu (#172)`, `Cleffa (#173)`, `Igglybuff (#174)`, `Togepi (#175)`, `Tyrogue (#236)`, `Smoochum (#238)`, `Elekid (#239)`, `Magby (#240)`, `Azurill (#298)`, `Wynaut (#360)`, `Budew (#406)`, `Chingling (#433)`, `Bonsly (#438)`, `Mime Jr. (#439)`, `Happiny (#440)`, `Munchlax (#446)`, `Riolu (#447)`, `Mantyke (#458)` y `Toxel (#898)`.
   - Permitir criar distintas etapas dentro de la **misma línea / mismo `baseStageId`** (ej. *Charmander + Charizard*, *Pikachu + Raichu*, *Eevee + Eevee*), **sin permitir parejas de distinto `baseStageId` ni parejas mixtas** entre formas regionales o ramas distintas (manteniendo intactas las `CROSS_SPECIES_BREEDING_PAIRS` existentes para monogénero).
2. **19 Pokémon Bebé congelados en Nv. 1 con evolución por tiempo:**
   - Los 19 bebés permanecen congelados en **Nv. 1** (sin ganar niveles/XP normal) y evolucionan automáticamente tras acumular tiempo en `babyGrowthProgress?: number` (`saveVersion: 2`), escalado por `getLineGrowthTier()` (`15 / 30 / 60 / 90 min`, acelerable `×1,5` con `Campana Alivio` equipada en la Zona de Cría, y **pausado en PC**).
   - Al evolucionar mantienen Nv. 1 y a partir de ahí ganan XP normal.
3. **Bloqueo por Mayor Región Desbloqueada (regla transversal única):**
   - Calcular `maxRegionOrder` a partir de las regiones desbloqueadas (Kanto → Johto → Hoenn → Sinnoh → Teselia → Kalos → Alola → Galar/Hisui → Paldea).
   - **Evoluciones:** bloquear cualquier evolución cuya especie destino pertenezca a una región aún bloqueada (manteniendo el sistema actual de Hábitat/Objeto para formas regionales sin añadir selectores nuevos; p. ej. *Pikachu + Piedratrueno* en Psíquico da *Raichu* hasta desbloquear Alola).
   - **Etapa final efectiva (`isEffectiveFinalStage`):** toda especie sin evoluciones desbloqueadas en la región actual cuenta como etapa final efectiva para `autoReleaseFinalStageOnly` y pausas del Rancho (evitando atascos con *Golbat*, *Onix*, *Scyther*, etc. en Kanto).
   - **Pre-evoluciones y parejas cruzadas al criar:** filtrar candidatos de huevo por región desbloqueada. Si la pre-evolución bebé está bloqueada, el huevo nace en la etapa más temprana desbloqueada. En parejas cruzadas/familia Tyrogue con Ditto:
     - `Tauros (Kanto) + Ditto`: en Kanto (`Miltank` bloqueada) → `100 % Tauros`; al desbloquear Johto → `50/50` al azar (`Tauros` / `Miltank`).
     - `Hitmonlee (Kanto) + Ditto` (o `Hitmonchan + Ditto`): en Kanto (`Tyrogue` bloqueado, ambos Hitmon desbloqueados) → `50/50` al azar (`Hitmonlee` / `Hitmonchan`); al desbloquear Johto → `100 % Tyrogue`.
   - **`SafariDex`:** ocultar completamente de `getObtainableMissingDexEntries` (`? Obtenibles`) y de `getSpeciesEvolutionGuide` cualquier especie o evolución perteneciente a regiones aún bloqueadas (no aparece ni el `?` hasta desbloquear su región), manteniendo intacto `getRegionDexProgress` y los desbloqueos al 100 %.
4. **Nivel 100 sin evolución retroactiva por nivel:**
   - Confirmar y blindar en tests que un Pokémon en **Nv. 100** no evoluciona retroactivamente por nivel (sí puede evolucionar por objeto evolutivo si cumple nivel mínimo y región desbloqueada).

### Reglas y Validación
- **Modo Arquitecto primero:** presentar análisis crítico de *edge cases* (compatibilidad `saveVersion: 2`, migración de zonas/grupos, anti-soft-lock de las `1.052/1.052` especies región por región, y convivencia con `HABITAT_EVOLUTION_RULES` / `ITEM_EVOLUTION_RULES`) y esperar `"procede"` antes de tocar código.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
