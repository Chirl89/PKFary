# Paso 64.0 — Pestaña Global de Cría, Settings en Cascada y Flujo PC ↔ Cría ↔ SafariDex (+ micro-lote arte)

* **Estado:** Implementado y congelado en `main` (`v0.65.0`)
* **Rama ejecutada:** `paso-64` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media-Alta (5.ª pestaña de navegación para Zona Global de Cría, herencia en bloque `Global → Hábitat → Zona` retrocompatible con `saveVersion: 2`, guía `?` sin spoilers de obtenibles por cría/evolución en `SafariDexView`, flujo de asignación inteligente con avisos de línea no descubierta y envío masivo seguro con revisión individual de Shinies/Perfectos)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Decisiones Acordadas con Carlos

### 1. Navegación Principal de 5 Botones (`NavBar`) con Zona Global de Cría en 2.º Lugar
- Orden en `MAIN_TAB_ORDER` (`src/input/types.ts`) y `NavBar.tsx` (`grid-cols-5` en móvil iOS + barra superior en PC):
  1. **Hábitats** (`habitats`)
  2. **Cría** (`breeding` — nueva pestaña principal que alberga `AllBreedingZonesPanel` + acceso rápido a `Settings globales de cría`)
  3. **Explorar** (`expeditions`)
  4. **PC** (`pc`, con sub-pestaña `SafariDex`)
  5. **Tienda** (`shop`)
- El badge `⚠️` de zonas que requieren atención pasa a la pestaña **Cría** (manteniéndose en el selector de hábitats para localizar el bioma).
- Se elimina la sub-vista global redundante de `HabitatsView` (cada hábitat conserva sus propias pestañas `Safari` / `Zonas de Cría` locales y el acceso directo a `BreedingZoneDetail`).

### 2. Settings de Cría en Cascada (`Global → Hábitat → Zona`, en bloque)
- Campos opcionales retrocompatibles (`saveVersion: 2`) en `src/types/index.ts`:
  - `SaveState.globalBreedingSettings?: BreedingZoneSettings` (editable desde `SettingsModal` y desde la cabecera de la pestaña **Cría**).
  - `HabitatState.breedingSettingsOverride?: BreedingZoneSettings | null` (override opcional en bloque por hábitat, activable con toggle *"Personalizar en este hábitat"* / *"Usar global"*).
  - `BreedingZoneState.useCustomSettings?: boolean` (`false` por defecto en zonas nuevas → hereda en vivo `Hábitat ?? Global`; al editar cualquier toggle local pasa a `true` con botón *"Restablecer a ajuste del hábitat/global"*).
- **Migración segura:** las zonas ya existentes en partidas cargadas que difieran de los valores iniciales por defecto conservan `useCustomSettings: true` para no pisar configuraciones previas del jugador.
- Helper único `resolveEffectiveZoneSettings(state, habitat, zone)` en `src/engine/breedingZoneEngine.ts` usado por el motor y la UI.

### 3. Guía de Faltantes Obtenibles (`?`) en `SafariDexView` (Cero Spoilers)
- **NO** mostrar salvajes faltantes de regiones (eso ya se consulta en Expediciones).
- Mostrar tarjetas **`?`** (sin imagen ni nombre) **únicamente para especies aún no descubiertas que YA son obtenibles por evolución o cría** a partir de especies ya descubiertas (`discoveredSpeciesIds`):
  - **Evolución directa** de una especie ya descubierta (leída directamente de `evolvesTo`, `HABITAT_EVOLUTION_RULES` e `ITEM_EVOLUTION_RULES` para garantizar 100 % exactitud): ej. con *Pikachu* descubierto aparecen `?` para *Raichu* (*"Evoluciona de Pikachu en Eléctrico con Piedra Trueno"* o la regla exacta del motor) y `?` para *Raichu de Alola* (*"Evoluciona de Pikachu en Psíquico con Piedra Trueno"*).
  - **Pre-evolución / bebé obtenible por cría** cuando ya existe al menos una especie descubierta de su familia (`baseStageId`): ej. con *Pikachu* descubierto aparece `?` para *Pichu* (*"Se obtiene por cría con la línea evolutiva de Pikachu"*).
- Filtro rápido dedicado **`Obtenibles (?)`** en `SafariDexView` (además de aparecer integradas al explorar `Todos`), respetando filtros de región y búsqueda.

### 4. Flujo Inteligente PC ↔ Zonas de Cría (y Aviso de Línea No Descubierta)
- **Aviso de línea evolutiva no descubierta:** al abrir el selector para asignar un Pokémon/familia a una Zona de Cría (tanto en `AssignPcToZoneModal` desde Cría/Hábitats como desde `PcHubView`), mostrar un badge claro (ej. `📖 Evo pendiente` / `❓ Faltan X en Dex`, y marca extra si el hábitat actual desbloquea una evolución concreta faltante) en las familias cuya línea evolutiva no esté 100 % en `discoveredSpeciesIds`. Las familias ya completas en Dex (ej. línea *Bulbasaur* completa) salen normales.
- **Filtro *"Evo faltante en Dex"* en `PcHubView`:** destaca rápidamente las familias en PC que tienen evoluciones o bebés aún no descubiertos en SafariDex.
- **Acción *"Enviar familia a Zona de Cría"* (desde PC y al asignar especie a zona):**
  1. Elegir hábitat compatible y zona (libres primero; zonas ocupadas con confirmación de desalojo mostrando si pierde afinidad, tiene huevos en curso o devuelve objetos a la mochila).
  2. **Preguntar modo de entrada a la pareja:**
     - **Solo uno** (el mejor o elegir manualmente) **vs.** **Mejor pareja** (`♂ + ♀`).
  3. **Si quedan más Pokémon de esa familia en PC**, preguntar qué hacer con esos excedentes:
     - **Traer a la cola de la Zona de Cría** (hasta llenar los `5` huecos de cola, priorizando pre-evoluciones con mejor proyección genética / mejor score),
     - **Mandar directamente al hábitat compatible** (si hay hueco, protegiendo Shinies/Perfectos o pidiendo confirmación individual si los hubiera), o
     - **Dejar en el PC**.

### 5. Acción Masiva *"Mandar todos a hábitat compatible"* desde PC
- Función pura de vista previa (*dry-run*) + ejecución en `src/engine/`:
  - **Nunca mueve:** Pokémon en Zonas de Cría (`breeding`/`evaluation`), `Ditto`, `Legendarios`, Pokémon con `pendingEvolution`, ni los **2 mejores ejemplares (mejor `♂` y mejor `♀`)** de cada especie/familia (o el mejor/único en especies monogénero/sin género).
  - **Revisión individual de Shinies y Perfectos sobrantes:** si entre los excedentes que no entran en ese Top 2 hay algún **Shiny** o **Perfecto (`6×31` + ★/★)**, el modal de confirmación los muestra en una lista dedicada donde Carlos decide **individualmente** para cada uno (`Mantener en PC` [por defecto] vs. `Enviar a hábitat`), mientras el resto de excedentes normales se envían al confirmar.
  - **Orden de llenado cuando hay menos huecos que excedentes:** menor puntuación genética primero (conservando los mejores en PC), repartidos siguiendo `habitatOrder`.

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
1. **`public/breeding/normal.webp`** (Zona de Cría dedicada Normal, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
2. Si responde bien y hay capacidad, **`public/breeding/volador.webp`** (Zona de Cría dedicada Volador, `480×160` WebP).
   *(Registrar los límites exactos de `breederBounds` y `queueBounds` en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

---

### Reglas y Validación
- Mantener `saveVersion: 2` intacto (solo campos opcionales retrocompatibles).
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
