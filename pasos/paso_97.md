# Paso 97.0 — Cría 2.0: XP `0×`, Piedras Consumibles, Objetos por Progenitor y `Huevo Suerte` en Entrenamiento

* **Estado:** Implementado (`v0.97.0`, fusionado en `main`)
* **Rama:** `paso-97` (eliminada tras merge)
* **Nota de cierre:** El Criadero unificado sin tipo se difirió por decisión de Carlos al **Paso 102.0** (junto con la Zona Safari única grande). El resto de objetivos quedó 100 % implementado y verificado (`eslint` 0/0, `37` suites / `249` tests Vitest, `vite build` PWA `78` entradas).
* **Nivel de Complejidad:** Alta (refactor estructural del sistema de cría para desacoplar las Zonas de Cría de los 18 hábitats, congelar la XP en cría, migrar objetos evolutivos a consumibles con reembolso/migración justa de partidas existentes y habilitar 2 slots de objetos especiales por zona)
* **Modelo de IA Sugerido:** **Claude Opus 5.5 / Claude Sonnet 5.5** (Opus para el diseño de migración de `SaveState` y reglas de compatibilidad/slots sin regresiones; Sonnet para la UI HGSS del Criadero unificado y tests)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.96.0`)
PKFary (`v0.96.0`, `saveVersion: 2`) es una PWA offline-first de Zona Safari + Cría + Expediciones + Combate 2D estilo Pokémon HeartGold/SoulSilver (`eslint` 0/0, `36` suites / `244` tests Vitest, `vite build` PWA 78 entradas).
Hasta `v0.96.0`, cada uno de los 18 hábitats contenía sus propias Zonas de Cría tipadas (`habitat.breedingZones`), otorgaba `0,1× XP` pasiva en Cría/Rancho, contaba con 1 slot de objeto evolutivo permanente (`equippedEvolutionItemId`) + 1 slot de objeto especial permanente (`equippedSpecialItemId`), y los objetos evolutivos eran permanentes reutilizables (1 unidad = 1 Zona de Cría o aplicación libre desde Mochila).

### Objetivos del Paso 97.0
1. **Criadero Unificado con Zonas de Cría sin Tipo:**
   - Desacoplar las Zonas de Cría de los 18 hábitats temáticos para que cualquier especie/familia válida pueda criar en cualquier Zona de Cría sin depender del tipo elemental del hábitat.
   - Definir migración limpia y retrocompatible en `SaveState` (conservar todas las parejas, ranchos, candidatos de equipo, huevos en incubación, ajustes y enlaces de abastecimiento 1:1 de partidas previas sin pérdida de Pokémon ni progreso).
   - Revisar y adaptar la navegación/UI del Criadero (`AllBreedingZonesPanel`, `BreedingZoneDetail`, `HabitatsView`, `AssignPcToZoneModal`, `SendFamilyToBreedingModal`) y la curva de desbloqueo de nuevas Zonas de Cría globales.
2. **Congelación de XP (`0×`) en Cría y Rancho:**
   - Establecer `BREEDING_XP_RATE_FACTOR = 0` para que la Zona de Cría y su Rancho no suban nivel ni disparen evoluciones por nivel automáticamente (los 19 bebés mantienen su crecimiento por tiempo `BABY_GROWTH_SECONDS` si aplica, y el entrenamiento de nivel queda centrado en Equipo / Zona de Entrenamiento).
   - Actualizar textos informativos, avisos y `helpGuide.ts`.
3. **Piedras y Objetos Evolutivos Consumibles + Retirada del Slot Evolutivo en Cría:**
   - Retirar el slot `equippedEvolutionItemId` de las Zonas de Cría (y desequipar limpiamente cualquier objeto evolutivo equipado al migrar partidas antiguas).
   - Convertir los objetos evolutivos (`piedra_*`, `manzana_*`, `armadura_*`, `cordon_union`, etc.) a **objetos consumibles** aplicados desde la Mochila/ficha del Pokémon (gastando 1 unidad por evolución).
   - Rebalancear precios de compra en `src/data/items.ts` acorde a su naturaleza consumible y definir una migración justa para partidas existentes que ya los compraron al precio permanente antiguo (p. ej. conversión a unidades/reembolso parcial documentado).
4. **2 Slots de Objetos Especiales por Zona de Cría (1 por progenitor) y Reubicación/Retirada de `Huevo Suerte`:**
   - Sustituir el slot único de objeto especial por **2 slots de objetos especiales por Zona de Cría** (`equippedSpecialItemIds` o par `[slot1, slot2]`, 1 por progenitor), evitando duplicados del mismo objeto salvo regla explícita documentada.
   - Evaluar y ejecutar la retirada o reubicación de `Huevo Suerte` (`huevo_suerte`) al quedar la Cría en `0× XP` (p. ej. mover su utilidad a Entrenamiento o reembolsar/reconvertir limpiamente en migración).

### Criterios de Aceptación y Sanity Check
* Antes de tocar código, plantear a Carlos el diseño detallado de migración de `SaveState`, curva de zonas globales, rebalanceo de precios consumibles y destino de `Huevo Suerte` (respetando el protocolo `"procede"`).
* Cubrir con tests Vitest: migración sin pérdida desde `v0.96.0`, cría universal sin restricción de tipo de hábitat, XP `0×` en cría/rancho, consumo real de piedras evolutivas y validación de los 2 slots de objetos especiales.
* Dejar en verde: `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
