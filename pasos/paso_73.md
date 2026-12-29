# Paso 73.0 — Cría Universal (excepto 19 Bebés por Tiempo) y Bloqueo Regional

* **Estado:** Pendiente (listo para debate con Carlos con `siguiente paso` y ejecución en rama `paso-73` tras `"procede"`)
* **Rama prevista:** `paso-73` (desde `main` `v0.73.0`)
* **Nivel de Complejidad:** Alta (reestructuración profunda de reglas de cría, 19 Pokémon bebé con evolución por tiempo escalada por `growthTier` + `Campana Alivio`, mezcla de etapas/formas regionales, bloqueo transversal por mayor región desbloqueada en evoluciones/cría/SafariDex y caso especial `Tauros + Ditto`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.73.0` (`main`, `eslint` 0/0, `vitest` 20 suites / 156 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el Paso 71.0 se sincronizaron tipos y habilidades oficiales Gen 9 ES desde PokéAPI (`1.052/1.052` especies) y en el Paso 72.0 se retiraron `bestNatures`/`bestAbilities` globales, dejando `⭐ Perfecto = 6×31 IVs`, selectores estratégicos opcionales en Zona de Cría (Opción A) y datos oficiales de 25 naturalezas + 286 descripciones ES de habilidades.

### Requisitos y Decisiones Acordadas con Carlos
1. **Cría Universal (excepto los 19 Pokémon Bebé):**
   - Habilitar la cría para **todas las etapas evolutivas** (no solo etapa final), salvo los **19 Pokémon bebé oficiales** (p. ej. Pichu, Cleffa, Igglybuff, Togepi, Tyrogue, Smoochum, Elekid, Magby, Azurill, Wynaut, Budew, Chingling, Bonsly, Mime Jr., Happiny, Munchlax, Riolu, Mantyke, Toxel — auditar IDs exactos en `src/data/species.json`).
   - Permitir mezclar etapas de la misma línea evolutiva y formas regionales en pareja (ej. *Charmander + Charizard*, *Eevee + Eevee* en Normal, *Raichu + Raichu de Alola*, *Vulpix + Vulpix de Alola*).
   - Si una pareja mezcla formas regionales o ramas, determinar la forma/rama de la cría según el **criterio de hábitat/objeto** de la zona cuando aplique, o **al azar (50/50)** si no hay criterio determinante.
   - Caso especial: **`Tauros + Ditto` → 100 % `Tauros`** (no mezclar con Miltank cuando cría con Ditto).
2. **19 Pokémon Bebé congelados en Nv. 1 con evolución por tiempo:**
   - Los 19 bebés permanecen congelados en **Nv. 1** (sin ganar niveles/XP normal) y evolucionan automáticamente tras acumular un **tiempo de crecimiento** escalado por `growthTier` (`15 / 30 / 60 / 90 min`, acelerable `×1,5` con `Campana Alivio` equipada en la Zona de Cría, y **pausado en PC**).
   - Evaluar en `siguiente paso` el campo opcional necesario en `PokemonInstance` (ej. `babyGrowthProgress?: number`) manteniendo compatibilidad con `saveVersion: 2`.
3. **Bloqueo por Mayor Región Desbloqueada:**
   - Calcular la mayor región desbloqueada por el jugador (Kanto → Johto → Hoenn → Sinnoh → Teselia → Kalos → Alola → Galar/Hisui → Paldea).
   - Aplicar el bloqueo regional de forma coherente en:
     - **Evoluciones** (no evolucionar a especies de una región aún bloqueada; ej. *Golbat* no evoluciona a *Crobat* ni *Pikachu* a *Raichu de Alola* hasta desbloquear Johto / Alola).
     - **Pre-evoluciones al criar** (si la pre-evolución bebé pertenece a una región aún bloqueada, ej. *Pichu* en Kanto antes de Johto, el huevo nace en la etapa más temprana de región desbloqueada, ej. *Pikachu*).
     - **Formas regionales** (no accesibles por evolución/cría antes de su región).
     - **`SafariDex`** (ocultar o marcar adecuadamente especies/siluetas de regiones aún bloqueadas sin romper el cómputo de 100 % regional ni soft-locks).
   - **Nota abierta heredada del Paso 72:** revisar junto a Carlos en `siguiente paso` si las formas regionales con evolución ramificada (ej. *Raichu* vs. *Raichu de Alola*) siguen decidiéndose por hábitat/objeto o incorporan selector en Zona de Cría una vez exista el bloqueo regional.
4. **Nivel 100 sin evolución retroactiva por nivel:**
   - Confirmar/mantener que un Pokémon en **Nv. 100** no evoluciona retroactivamente por nivel (sí puede evolucionar por objeto evolutivo si cumple condiciones).

### Reglas y Validación
- **Modo Arquitecto primero:** presentar análisis crítico de *edge cases* (compatibilidad `saveVersion: 2`, migración de zonas/grupos, anti-soft-lock de las `1.052/1.052` especies región por región, y convivencia con `HABITAT_EVOLUTION_RULES` / `ITEM_EVOLUTION_RULES`) y esperar `"procede"` antes de tocar código.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
