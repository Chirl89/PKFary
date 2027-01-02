# Paso 98.0 — MTs Reutilizables (Tienda + Medallas Retroactivas) y Entrenamiento Activo por Oleadas desde el Equipo

* **Estado:** Pendiente
* **Rama prevista:** `paso-98` (desde `main`)
* **Nivel de Complejidad:** Alta (ETL de compatibilidad de MTs desde PokéAPI para las `1.052` especies, catálogo de MTs reutilizables en Tienda y entregas retroactivas por Medallas de Gimnasio, sistema de entrenamiento activo por combates/oleadas en 2D desde Equipo otorgando XP y EVs reales, y avisos/popups para aprender nuevos movimientos al subir de nivel)
* **Modelo de IA Sugerido:** **Claude Opus 5.5 / Claude Sonnet 5.5** (Opus para el diseño del ETL de MTs, la integración de recompensas XP/EVs en combates/oleadas sin romper determinismo y la migración retroactiva de medallas; Sonnet para la UI HGSS de Tienda/Mochila de MTs, Entrenamiento Activo y popup de nuevos movimientos)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.97.0`)
PKFary (`v0.97.0`, `saveVersion: 2`) es una PWA offline-first de Zona Safari + Cría + Expediciones + Combate 2D estilo Pokémon HeartGold/SoulSilver (`eslint` 0/0, `37` suites / `249` tests Vitest, `tsc -b && vite build` PWA 78 entradas).
Estado relevante de los sistemas relacionados:
- **Datos de combate (`src/data/moves.json`, `src/data/battleCatalog.ts`, Paso 79.0):** `691` movimientos con arquetipos 2D y learnsets estrictos por nivel para las `1.052` especies (sin MTs todavía).
- **Motor de combate 2D (`src/engine/battleEngine.ts`, `battlePatterns.ts`, `battleAi.ts`, `battleAbilities.ts`, `battleWeather.ts`, Pasos 81–96):** simulador determinista `1v1` (`6v6` con relevos), climas, `45` habilidades activas, `BattleArenaScene.tsx` (`1×/2×/4×` y `Saltar`), Liga Regional (`72` Gimnasios + `9` Alto Mando/Campeones + Revanchas) y Retadores Diarios.
- **Entrenamiento actual (`src/engine/trainingEngine.ts`, `src/components/TrainingSection.tsx`, Pasos 80 y 97):** entrenamiento pasivo en `6` plazas de Nivel (`0,5× XP`, `×2` con `Huevo Suerte` equipado) y `2` plazas de EVs (`~10,5 EVs/h`, sin XP). La Zona de Cría está en `0× XP` desde `v0.97.0`.

### Objetivos del Paso 98.0
1. **ETL de Compatibilidad de MTs (`tmMoves`) desde PokéAPI:**
   - Seleccionar un catálogo curado y útil de MTs (cubriendo los 18 tipos, golpes físicos/especiales, cobertura y movimientos tácticos presentes en `moves.json`) con compatibilidad oficial por especie extraída desde PokéAPI (script reproducible en `scripts/`).
   - Validar en Vitest que el 100 % de las MTs referencian `moveId` válidos en `moves.json` y especies válidas en `species.json`.
2. **MTs Reutilizables en Tienda + Entrega por Medallas (Retroactiva):**
   - MTs permanentes y reutilizables infinitas veces (como Gen 5–7), desbloqueables en Tienda (filtradas por región/progreso) y como recompensa al ganar Medallas de Gimnasio (`72` gimnasios).
   - Migración idempotente (`saveVersion: 2`) que entregue retroactivamente las MTs correspondientes a las Medallas que el jugador ya tenga ganadas en partidas existentes.
   - Integración en el editor de 4 movimientos (`PokemonDetailModal` / selector de movimientos) para equipar tanto movimientos por nivel como MTs compatibles desbloqueadas.
3. **Entrenamiento Activo por Oleadas desde el Equipo (XP + EVs en Combate):**
   - Nuevo modo de entrenamiento activo dentro de `Equipo` (sin salir a `Mundo`) que lance combates/oleadas 2D contra equipos temáticos de entrenamiento (p. ej. oleadas de Nivel y oleadas enfocadas a una estadística concreta de EVs: PS, Atq, Def, AtE, DfE, Vel).
   - Otorgar **XP y EVs reales** al combatir tanto en estas oleadas de entrenamiento como en los combates de Liga/Retadores Diarios (respetando topes `Nv. 100`, `252/stat` y `510` EVs totales, y potenciable con `Huevo Suerte` en XP).
4. **Aviso / Popup de Nuevos Movimientos al Subir de Nivel:**
   - Cuando un Pokémon con `movesCustomized === true` (o en general al subir de nivel y desbloquear un movimiento nuevo de su learnset) aprende nuevos ataques, mostrar un aviso/badge claro y un popup limpio para aprenderlo/sustituir uno de los 4 slots sin perder los movimientos personalizados silenciosamente.

### Criterios de Aceptación y Sanity Check
* Antes de escribir código, plantear a Carlos el diseño detallado (catálogo de MTs y mapeo a Medallas, curva de XP/EVs por combate y oleadas, desgaste de PS o curación en entrenamiento activo, y UX del aviso de nuevos movimientos), respetando el protocolo `"procede"`.
* Cubrir con tests Vitest: integridad del catálogo de MTs, entrega retroactiva por Medallas, enseñanza de MTs respetando compatibilidad, ganancia de XP/EVs en combates/oleadas (con topes y `Huevo Suerte`) y detección/aprendizaje de nuevos movimientos al subir de nivel.
* Dejar en verde: `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
