# Paso 72.1 — Rediseño Minimalista Móvil (Cría/PC/SafariDex), Rancho `4` Plazas y Fix Incubadoras

* **Estado:** Implementado y fusionado en `main` (`v0.73.1`)
* **Rama:** `paso-72.1` *(fusionada y eliminada)*
* **Nivel de Complejidad:** Media (pulido UX transversal en móvil iOS + ajuste `MAX_BACKLOG_PER_GROUP = 4` con migración segura al PC + fix de bloqueo prematuro de incubadoras)
* **Modelo de IA Utilizado:** Gemini 4 Neon

---

## Resumen de Cambios Aplicados
1. **`BreedingZoneDetail.tsx` y `BreedingZoneScene.tsx`:**
   - Cabecera en 1 sola línea (`←`, Sprite + Nombre + solo `TypeIcon`, `+` desplegable, `⚙️` solo icono).
   - Desplegable compacto de 2 filas (`Slot Evolutivo | Slot Especial` y `Naturaleza | Habilidad [i]`) entre cabecera y escena, con efecto de objetos dentro del desplegable y descripciones de habilidades en popup modal.
   - `💞 Buscar pareja` movido al slot vacío faltante (o menú de Ditto) y `✨ Evoluciona aquí` como badge pequeño por Pokémon.
   - Eliminada tarjeta de progreso/cuenta atrás (solo tira ámbar de 1 línea si hay pausa real); corazones del canvas exclusivamente cuando `affinityEstablished === true`.
   - Pareja (`♂` | `♀`) y **Rancho (`x/4`)** en cuadrícula `grid-cols-2` con IVs `3×2` móvil / `6×1` PC, sin `% IVs` ni `Score`, popup de acciones `⋯` y huecos vacíos `+`.
2. **Motor (`constants.ts`, `breedingEngine.ts`, `breedingZoneEngine.ts`, `gameStore.ts`):**
   - `MAX_BACKLOG_PER_GROUP = 4` (`2` pareja + `4` rancho = `6` máx.) + migración idempotente `trimBreedingZoneQueuesToCap()` que devuelve excedentes `> 4` al PC.
   - Fix de incubadoras llenas: gesta normalmente hasta `100 %` y solo pausa en `incubators_full` si al llegar al `100 %` siguen sin quedar huecos libres.
3. **Navegación Hábitats, Zonas de Cría, PC y SafariDex:**
   - `HabitatsView.tsx` / `App.tsx`: barra móvil de selección de hábitat oculta en submenús de cría y retorno directo al último hábitat visitado al pulsar `Hábitats` en el menú inferior.
   - `BreedingZoneCard.tsx`, `AllBreedingZonesPanel.tsx`, `HabitatBreedingPanel.tsx`: cuadrícula `grid-cols-2`, sin `Auto`/`Auto-padres`/cuenta atrás/barra, `Rancho X/4` e iconos limpios.
   - `SpeciesDetailSheet.tsx`: tarjetas `grid-cols-2` con IVs `3×2`, sin `% IVs`/`Score` y popup de acciones `⋯`.
   - `SafariDexView.tsx`: cuadrícula `grid-cols-2 lg:grid-cols-3`, orden estricto por `#número` (con `?` obtenibles intercalados en su número) y eliminación del filtro `10000+`.
4. **Verificación:** `eslint` `0/0`, `vitest` `20` suites / `157` tests, `tsc -b && vite build` PWA `77` entradas.
