# Registro Cronológico de Avances — PKFary (`AVANCES.md`)

Documento vivo de seguimiento paso a paso del proyecto. Se actualiza **exclusivamente al recibir la orden `"paso finalizado"`**. Explica qué se implementó, cómo se hizo a nivel técnico y las decisiones tomadas para que cualquier sesión nueva o modelo pueda retomar el contexto leyendo este fichero.

---

## [v0.1.0] - Paso 0.0: Definición del Plan y Arquitectura
* **Fecha:** 2026-12-17
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Inicialización completa del proyecto **PKFary** con la metodología `suite-maestra`, enlace con el repositorio GitHub `https://github.com/Chirl89/PKFary` en rama `main`, y definición integral de la arquitectura y mecánicas de juego con **cero código fuente**.

### 2. Cómo se hizo (Detalle Técnico)
- **Archivos creados/configurados:** `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `ARQUITECTURA.md`, `PLAN_DE_ACCION.md`, `AVANCES.md`, `LECCIONES_APRENDIDAS.md`, `VERSION` (`0.1.0`), `pasos/paso_0.md` (congelado) y `pasos/paso_1.md` (prompt autocontenido listo para ejecución).
- **Stack acordado:** Vite + React 19 + TypeScript estricto + Tailwind CSS + PWA (`vite-plugin-pwa`) optimizada para iOS Safari, con capa de entrada unificada (Táctil + `Gamepad API` para Asus ROG Xbox Ally X + Teclado/Ratón), motor de simulación puro en `src/engine/` testeable con Vitest y persistencia desacoplada `SaveRepository`.
- **Mecánicas consolidadas:** Opción A (Gestión de Zona Safari + Expediciones por bioma + Escena clásica de captura + Vista animada de Hábitats), catálogo y sprites Gen 5 desde Pokémon ChirlGold (`HeartGold-Generations/guia_web/js/data.js`), 18 hábitats (inicio Bicho, soporte doble tipo, MOs y bonificadores), género universal salvo Ditto (criador universal), cría natural en nidos de etapas finales → Incubadoras, reserva protegida variable por especie, regalos de huevos por satisfacción, Legendarios solo exhibición con cría extrema y Huerto/Crafteo en Paso 5.

### 3. Resultado Operativo
- El Paso 0 queda cerrado en `v0.1.0`. El proyecto está listo para ejecutar el **Paso 1** en rama aislada `paso-1` tras `/clear` y el comando `siguiente paso` / `procede`.


---

## [v0.2.0] - Paso 1.0: Inicialización, PWA y Catálogo ChirlGold
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Scaffolding completo de **PKFary** (Vite 6 + React 19 + TypeScript estricto + Tailwind CSS v4 + ESLint + Vitest + PWA iOS con `vite-plugin-pwa`), extracción y normalización del catálogo completo de **Pokémon ChirlGold** (1.052 especies con 100 % de sprites Gen 5 verificados), definición de los 18 hábitats base con MOs, tipos globales del dominio, persistencia local `LocalSaveRepository` y pantalla inicial responsive de diagnóstico/catálogo.

### 2. Cómo se hizo (Detalle Técnico)
- **PWA y Layout Multiplataforma:** Configurado `vite-plugin-pwa` con caché *Cache-First* para sprites Gen 5 de Showdown, iconos PNG generados en `public/icons/` (`scripts/generate-icons.mjs`), `100dvh`, `env(safe-area-inset-*)`, `overscroll-behavior: none` e `image-rendering: pixelated`.
- **Extractor ETL ChirlGold (`scripts/extract-chirlgold.mjs` → `src/data/species.json`):**
  - Excluidas las 2 entradas internas de NDS (`#494 Huevo` y `#495 Huevo Malo`), resultando en **1.052 especies reales**.
  - Las 27 formas regionales reciben IDs numéricos congelados **`10000..10026`** en `scripts/regional-id-map.json` para búsquedas uniformes y protección de partidas ante futuras actualizaciones.
  - Árboles evolutivos extraídos desde `family_tree`, tratando las pre-evoluciones compartidas con formas regionales (ej. *Pikachu → Raichu / Raichu de Alola*) como evolución ramificada igual que *Eevee* (26 ramificadas en total).
  - Reparados 31 slugs truncados/especiales (`nidoranf`, `nidoranm`, `flabebe`, `basculin-whitestriped`, Paradoja y truncados NDS a 10 letras) verificando **1.052/1.052 sprites HTTP 200**.
  - Género 50/50 salvo Ditto (`#132`), cálculo automático de `bestNatures` (con `scripts/nature-overrides.json`) y `bestAbilities` (con `scripts/ability-tiers.json` sobre las 249 habilidades).
- **18 Hábitats Base (`src/data/habitats.ts`):** Eliminadas bonificaciones pasivas artificiales desde minuto 0; se dejan limpias las 8 MOs básicas y se posponen las mejoras de área comprables al Paso 4.
- **Persistencia (`src/persistence/localSaveRepository.ts`):** Interfaz `SaveRepository` + `LocalSaveRepository` (`pkfary_save_v1`) con validación de esquema, exportar/importar JSON y suite Vitest (9/9 tests en verde).

### 3. Resultado Operativo
- El Paso 1 queda cerrado y fusionado en `main` en `v0.2.0` (`tsc`, `eslint`, `vitest` y `vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 2 (Motor de Simulación del Safari)** en rama `paso-2` tras `/clear`.


---

## [v0.3.0] - Paso 2.0: Motor de Simulación del Safari
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementado el **motor de simulación puro y determinista de PKFary** en `src/engine/` (cero dependencias de React o del DOM), cubriendo RNG inyectable, fábrica de Pokémon, 18 hábitats con doble tipo y MOs, Zona de Cría por familia (`baseStageId`) con hasta 4 reproductores, herencia genética 3+3 IVs + mutación controlada, Ditto, incubadoras con tope seguro, evoluciones lineales y ramificadas heredables, economía por variedad/calidad/Legendarios, satisfacción con regalos de huevos de visitantes y simulación offline por delta `dt`, respaldado por 26 tests unitarios en Vitest.

### 2. Cómo se hizo (Detalle Técnico)
- **Compatibilidad de guardado (`src/types/index.ts`):** Añadidos campos opcionales con fallback por defecto (`xpProgress?`, `breedingProgress?`, `visitorGiftProgress?`, `maxIncubators?`) para lograr simulación continua invariante al paso `dt` sin romper `saveVersion: 1`.
- **Módulos puros en `src/engine/`:**
  - `constants.ts` y `rng.ts`: PRNG Mulberry32 (`createSeededRng`) y topes seguros (`MAX_OFFLINE_DT_SECONDS = 28_800`, sub-pasos de 60 s, `MAX_BREEDERS_PER_SPECIES = 4`, `DEFAULT_MAX_INCUBATORS = 6`).
  - `pokemonFactory.ts`: género 50/50 salvo Ditto (`null`), IVs 0–31, detección de naturaleza ★ y habilidad ★, y puntuación genética unificada (`calculateGeneticScore`).
  - `habitatEngine.ts`: desbloqueo de hábitats + activación de MOs, soporte de doble tipo, transiciones atómicas entre contenedores (`habitat`, `breeding`, `evaluation`, `pc`), regla Ditto único por familia y `autoRelease` con protecciones duras (nunca suelta shinies, Legendarios, Ditto, ejemplares únicos ni ejemplares superiores a los reproductores).
  - `breedingEngine.ts`: parejas válidas en etapa final (`M + F` o `Ditto + especie != Ditto`), herencia 3+3 IVs + mutación sesgada al alza, herencia ponderada de naturaleza/habilidad ★ y `inheritedBranchId` para familias con evolución ramificada (Eevee, Pichu/Pikachu → Raichu / Raichu de Alola).
  - `incubationEngine.ts` y `evolutionEngine.ts`: cuenta atrás de incubadoras activas, eclosión con enrutamiento automático, subida orgánica de nivel, evolución lineal automática, evolución ramificada (automática si `inheritedBranchId` + `autoEvolveBranch`, o `pendingEvolution` + `chooseEvolutionBranch()`) y salvaguarda de compatibilidad de hábitat tras evolucionar.
  - `economyEngine.ts` y `simulationEngine.ts`: ingresos por variedad, calidad genética, shinies y Legendarios (`money` + `specialPoints`), convergencia exponencial de satisfacción, huevos `visitor_gift` y orquestador maestro `simulateTick()`.
- **Tests (`tests/engine/*.test.ts`):** 4 suites deterministas en Vitest (17 tests nuevos + 9 previos = 26/26 en verde).

### 3. Resultado Operativo
- El Paso 2 queda cerrado e integrado en `main` en `v0.3.0` (`tsc`, `eslint`, `vitest` y `vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 3 (PC Hub por Especie y Vista de Hábitats)** en rama `paso-3` tras `/clear`.


---

## [v0.4.0] - Paso 3.0: PC Hub por Especie y Vista de Hábitats
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementada la **interfaz principal jugable y responsive de PKFary** (iOS Safari PWA, ROG Ally X y PC) conectada al motor puro `src/engine/` mediante store reactivo con autoguardado y progreso offline: HUD superior en vivo, navegación multiplataforma, **Vista Visual Animada de Hábitats**, **PC Hub agrupado por familia estilo Pokémon HOME**, **Zona de Incubadoras** y **SafariDex** integrado con estado de descubrimiento.

### 2. Cómo se hizo (Detalle Técnico)
- **Store reactivo y Game Loop (`src/store/gameStore.ts`, `src/hooks/useGameLoop.ts`, `src/utils/formatters.ts`):**
  - Store externo (`GameStore` + `useSyncExternalStore`) conectado a `LocalSaveRepository` delegando el 100 % de la lógica en `src/engine/`.
  - *Seed* inicial jugable (`createPlayableInitialSaveState()`) en el *Claro de los Insectos* (pareja *Butterfree* ♂/♀ Nv. 14 + *Caterpie* Nv. 5) para poder probar ingresos, cría, incubadoras y evolución desde el primer minuto.
  - Bucle a `1 Hz` + autoguardado cada 10 s + manejo de ciclo de vida iOS PWA (`visibilitychange` / `pagehide`) con cálculo de progreso offline (`dt` con tope 8 h) y banner resumen cuando `dt ≥ 60 s`.
- **Shell Multiplataforma y HUD (`src/App.tsx`, `src/components/SafariHeader.tsx`, `src/components/NavBar.tsx`, `src/components/SettingsModal.tsx`):**
  - Layout `100dvh` con `env(safe-area-inset-*)`, áreas táctiles `≥ 44×44px`, barra inferior fija en móvil y barra superior en escritorio, más modal de Exportar/Importar JSON y reinicio con confirmación.
- **Hábitats Animados e Incubadoras (`src/views/HabitatsView.tsx`, `src/components/HabitatScene.tsx`, `src/views/IncubatorView.tsx`, `src/index.css`):**
  - Escena viva animada con keyframes CSS acelerados por GPU (`transform: translate3d`) y trayectorias deterministas por `uid` sin re-renders de React por frame (`image-rendering: pixelated`, `prefers-reduced-motion`).
  - Selector de los 18 hábitats con compra directa (`unlockHabitat()`), métricas en vivo y gestión de ocupantes/compatibles con soporte de doble tipo.
  - Zona de Incubadoras con slots activos, origen (`breeding` / `visitor_gift`), cuenta atrás, badges de Legendario/rama heredada y registro reciente de eclosiones.
- **PC Hub por Familia y SafariDex (`src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/views/SafariDexView.tsx`, `src/components/PokemonSprite.tsx`):**
  - Agrupación por `baseStageId`, Zona de Cría (4 slots intocables + selector explícito **"+ Añadir Ditto libre"** + barra de ciclo), automatización (`autoRelease`, `targetHabitatId`, `autoEvolveBranch`), selector manual de evolución ramificada (`pendingEvolution` → `chooseEvolutionBranch()`), desglose de 6 IVs + ★ en naturaleza/habilidad y actualización reactiva de `PokemonSprite` al evolucionar.
- **Tests (`tests/store/gameStore.test.ts`):** 3 nuevos tests de store (29/29 tests totales en verde).

### 3. Resultado Operativo
- El Paso 3 queda cerrado y fusionado en `main` en `v0.4.0` (`tsc --noEmit`, `eslint`, `vitest` 29/29 y `vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 4 (Expediciones, Captura y MOs)** en rama `paso-4` tras `/clear`.



---

## [v0.5.0] - Paso 4.0: Expediciones, Captura y MOs
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementado el sistema completo de **Expediciones por bioma y Escena Clásica de Captura Safari**, conectado a las 8 MOs desbloqueadas por los hábitats, junto con el sistema de **mejoras de área por hábitat** (niveles `1 → 5` con ampliación de capacidad e ingresos) y su integración en el store y la navegación multiplataforma.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo de Expediciones (`src/data/expeditions.ts`):**
  - Definidas 8 rutas que cubren los 18 tipos y las 8 MOs (`MO01 Corte` … `MO08 Treparrocas`), comenzando por **Sendero del Claro** gratuita (`0 ₽`, 8 Safari Balls) hasta **Cumbres Astrales** y el **Santuario de las Leyendas** (coste `2.500 ₽ + 15 PE`, encuentros Legendarios garantizados y `★ x2`), usando filtrado dinámico sobre `SPECIES_LIST` (etapas base, formas regionales base, Ditto y Legendarios).
- **Motor Puro de Expediciones y Captura (`src/engine/expeditionEngine.ts`):**
  - Generación determinista de encuentros con `Rng` inyectable (`randomInt`, `pickRandom`, `generateUid`).
  - Mecánica clásica Safari (**Lanzar Safari Ball**, **Lanzar Cebo**, **Lanzar Lodo**, **Huir**) con cálculo transparente de captura/huida, contrato `PokeballId` extensible (`safari_ball`, `ultra_safari_ball`, `calm_ball`, `heavy_ball`) listo para el Paso 5 y enrutamiento automático vía `addPokemonAndRoute()`.
- **Mejoras de Área por Hábitat (`src/engine/habitatEngine.ts`, `src/engine/economyEngine.ts`, `src/engine/constants.ts`):**
  - Niveles `1 → 5` (`MAX_HABITAT_LEVEL = 5`), `+2` capacidad por mejora (hasta 20, adaptando `HabitatScene` a 5 columnas cuando supera 12) y `+15 %` de multiplicador de ingresos por nivel (`getHabitatIncomeMultiplier()`), manteniendo compatibilidad 100 % con `saveVersion: 1`.
- **UI y Store (`src/store/gameStore.ts`, `src/views/ExpeditionView.tsx`, `src/components/CaptureScene.tsx`, `src/views/HabitatsView.tsx`, `src/components/NavBar.tsx`, `src/App.tsx`):**
  - Sesión de expedición en memoria del store con persistencia inmediata en `LocalSaveRepository` al iniciar y tras cada captura; barra inferior móvil ampliada a 5 columnas (`grid-cols-5`, `≥ 44×44px`) e indicador de compatibilidad de hábitat en la escena de captura.
- **Tests (`tests/engine/expeditionEngine.test.ts`, `tests/store/gameStore.test.ts`):** 5 tests nuevos (34/34 tests totales en verde).

### 3. Resultado Operativo
- El Paso 4 queda cerrado y fusionado en `main` en `v0.5.0` (`eslint`, `vitest` 34/34 y `tsc -b && vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 5 (Huerto y Crafteo)** en rama `paso-5` tras `/clear`.

---

## [v0.6.0] - Paso 5.0: Huerto y Crafteo
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementado el sistema completo de **Huerto de bonguris/bayas/hierbas y Taller de Crafteo**, totalmente integrado con la simulación offline (`dt`), las expediciones de captura (Pokéballs especiales), los hábitats (comida con buffs temporales y caramelos de nivel) y las incubadoras (tónicos aceleradores).

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo de Cultivos y Recetas (`src/data/recipes.ts`, `src/types/index.ts`):**
  - Añadidos campos opcionales `gardenPlots?`, `inventory?` y `activeBuffs?` en `SaveState` preservando 100 % de compatibilidad con `saveVersion: 1`.
  - Definidos 5 cultivos (*Baya Aranja*, *Bonguri Rojo*, *Bonguri Azul*, *Bonguri Negro*, *Hierba Vital*) y 7 recetas en 3 categorías: Pokéballs especiales (`Ultra Safari Ball`, `Cebo Ball`, `Peso Ball`), Comida Pokémon (`Pokécubo Safari`, `Festín Gourmet`) y Tónicos (`Tónico Incubador`, `Caramelo Safari`).
- **Motor Puro y Simulación Offline (`src/engine/gardenEngine.ts`, `src/engine/simulationEngine.ts`, `src/engine/economyEngine.ts`, `src/engine/expeditionEngine.ts`):**
  - Plantado, crecimiento offline por `dt`, cosecha individual/global y desbloqueo de parcelas (`4 → 8`).
  - Decaimiento de `activeBuffs` procesado dentro de cada sub-paso de `60 s` de `simulateTick` (invariante a saltos offline largos) y extensión de duración acotada a 60 min al reutilizar comida en lugar de apilar multiplicadores.
  - Pokéballs especiales en `performSafariAction()` descontando solo stock de `state.inventory` sin gastar `ballsRemaining` de la expedición, manteniendo viva la expedición mientras quede stock especial.
- **UI Multiplataforma y Store (`src/views/GardenView.tsx`, `src/components/CaptureScene.tsx`, `src/views/HabitatsView.tsx`, `src/views/IncubatorView.tsx`, `src/components/NavBar.tsx`, `src/components/SafariHeader.tsx`, `src/store/gameStore.ts`, `src/App.tsx`):**
  - Pestaña **🌱 Huerto** con selector rápido de semillas, 8 parcelas, barra de buffs activos y Taller de Crafteo filtrable.
  - Selector de Pokéball en `CaptureScene` con recálculo en vivo de captura/huida y fallback automático; botones rápidos de consumibles en `HabitatsView` e `IncubatorView`.
  - Barra inferior móvil mantenida en 5 pestañas amplias (`Hábitats`, `Explorar`, `PC`, `Huevos`, `Huerto`) moviendo `📖 SafariDex` al HUD superior móvil (`SafariHeader`), conservando las 6 pestañas en escritorio.
- **Tests (`tests/engine/gardenEngine.test.ts`):** 5 nuevos tests deterministas (39/39 tests totales en verde).

### 3. Resultado Operativo
- El Paso 5 queda cerrado y fusionado en `main` en `v0.6.0` (`eslint`, `vitest` 39/39 y `tsc -b && vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 6 (Pulido Multiplataforma, Gamepad y Nube)** en rama `paso-6` tras `/clear`.

---

## [v0.7.0] - Paso 6.0: Pulido Multiplataforma, Gamepad y Nube
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Completado el pulido multiplataforma de **PKFary** (iOS Safari PWA + Asus ROG Xbox Ally X + PC): capa de entrada unificada con `Gamepad API` y navegación espacial 2D, optimización de chunks/PWA en Vite, suite E2E automatizada con Playwright y sincronización real *offline-first* en **Firebase** (Google Sign-In + Cloud Firestore con reglas de seguridad estrictas desplegadas en producción).

### 2. Cómo se hizo (Detalle Técnico)
- **Entrada Unificada y `Gamepad API` (`src/input/`, `src/hooks/useInputMode.ts`, `src/hooks/useGamepadNav.ts`, `src/components/ActionPrompt.tsx`):**
  - Mapeo estándar Xbox/ROG Xbox Ally X (`D-Pad`/Stick con *deadzone* `0.35`, `A`/`B`/`X`, `LB`/`RB`), navegación espacial 2D por geometría con *focus trap* en modales (`data-focus-scope="modal"`) y *polling* activado solo con mando conectado (0 % de coste CPU en iOS sin gamepad).
  - Detección automática `touch | gamepad | keyboard`, *prompts* contextuales (`ActionPrompt`), barra de ayuda en modo mando y `:focus-visible` en `src/index.css`.
- **Optimización PWA / Bundle y Versión (`vite.config.ts`, `src/App.tsx`, `src/persistence/localSaveRepository.ts`, `src/vite-env.d.ts`):**
  - `manualChunks` (`species-data`, `react-vendor`, `firebase-auth`, `firebase-firestore`) + `React.lazy` en vistas secundarias, reduciendo el chunk inicial de ~866 kB a **126.9 kB** (35.7 kB gzip) sin avisos de Vite y manteniendo precaché offline Workbox (22 entradas).
  - Inyección automática de `__APP_VERSION__` desde `VERSION`.
- **Sincronización en Nube Firebase (`src/persistence/firebaseClient.ts`, `src/persistence/cloudSaveRepository.ts`, `src/hooks/useCloudSync.ts`, `src/components/SettingsModal.tsx`, `firestore.rules`, `firebase.json`, `.firebaserc`):**
  - Arquitectura *offline-first* desacoplada: `LocalSaveRepository` permanece síncrono (fiable en `pagehide` de iOS) y `FirebaseCloudSaveRepository` gestiona `pull`/`push` asíncronos sobre `/saves/{uid}` con Google Sign-In inteligente (popup + fallback `signInWithRedirect` para iOS PWA standalone) y diálogo de resolución de conflictos por `updatedAt`.
  - Proyecto real `pkfary-safari-chirl89-e495a` enlazado con `.env.local` (gitignored), App Web registrada y `firestore.rules` generadas con el especialista `firestore-rules-author` y desplegadas en `cloud.firestore`.
- **Testing (`tests/input/inputManager.test.ts`, `tests/persistence/cloudSaveRepository.test.ts`, `tests/e2e/pkfary.spec.ts`, `playwright.config.ts`):**
  - 4 nuevos tests unitarios (43/43 en Vitest) y suite E2E Playwright en Chromium validando carga inicial, navegación por pestañas, expedición/captura, huerto, PC Hub, SafariDex, Ajustes/Cloud y Exportar/Importar JSON.

### 3. Resultado Operativo
- El Paso 6 queda cerrado y fusionado en `main` en `v0.7.0` (`eslint` 0 errores/0 warnings, `vitest` 43/43, `tsc -b && vite build` PWA 0 avisos y Playwright E2E 1/1 en verde), completando el 100 % del roadmap inicial (`Pasos 0.0–6.0`).


---

## [v0.8.0] - Paso 7.0: Despliegue GitHub Pages, Economía por Capturas y Tienda de Huevos PokéFarm Q
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el despliegue en **GitHub Pages** (`/PKFary/`) mediante workflow automático de GitHub Actions y soporte dinámico de `VITE_BASE_PATH`, y realizado un **rebalanceo integral del Safari**: economía impulsada por **capturas de visitantes** con costes de alimentación/mantenimiento, curva progresiva de XP, tiempos realistas de cría/incubación, tasa shiny clásica `1/8192` (`1/4096` solo con ambos padres shiny) y nueva **Tienda de Huevos estilo PokéFarm Q** con huevos misteriosos coloreados por tipo.

### 2. Cómo se hizo (Detalle Técnico)
- **GitHub Pages y PWA en subruta (`vite.config.ts`, `index.html`, `src/components/SafariHeader.tsx`, `.github/workflows/deploy.yml`):**
  - Añadido `base: process.env.VITE_BASE_PATH || '/'` en Vite y en `manifest.start_url`/`scope`, sustituidas las rutas absolutas `/icons/...` por rutas relativas / `import.meta.env.BASE_URL` y creado workflow `actions/deploy-pages@v4` compilando `dist/` con `VITE_BASE_PATH=/PKFary/`.
- **Economía real de Zona Safari (`src/engine/economyEngine.ts`, `src/engine/constants.ts`, `src/views/HabitatsView.tsx`, `src/components/SafariHeader.tsx`):**
  - Cualquier Pokémon suelto en un hábitat Safari es capturable por visitantes (**PC** y **Zona de Cría** permanecen 100 % protegidos), libera su hueco y paga `calculateVisitorCaptureReward()` según rareza, etapa evolutiva, genética (IVs + ★), nivel, shiny (`×6` + PE) y nivel/buffs del hábitat.
  - Entradas pasivas modestas basadas en variedad de especies contrarrestadas por mantenimiento/alimentación (`HABITAT_UPKEEP_PER_SEC`, `POKEMON_UPKEEP_PER_SEC`), evitando que el dinero escale a infinito con copias repetidas.
- **Rebalanceo de XP, Cría, Incubación y Shiny (`src/engine/constants.ts`, `src/engine/breedingEngine.ts`, `src/engine/evolutionEngine.ts`):**
  - `BASE_SHINY_CHANCE = 1 / 8192` y `BOTH_SHINY_PARENTS_CHANCE = 1 / 4096` (solo si ambos progenitores son shiny).
  - Cría `15 min → 6 h` e incubación `10 min → 4 h` según `growthTier`, más curva progresiva `getSecondsForNextLevel()` para que Nv. 100 sea un objetivo de largo plazo.
- **Tienda de Huevos estilo PokéFarm Q (`src/engine/eggShopEngine.ts`, `src/components/EggGraphic.tsx`, `src/views/IncubatorView.tsx`, `src/store/gameStore.ts`):**
  - Eliminados los regalos automáticos gratuitos (`visitor_gift`).
  - Vitrina de 6 huevos comprables (rotación cada 20 min o refresco manual por `250 ₽`). Los huevos de especies no descubiertas en SafariDex se muestran como **"Huevo Misterioso"** con cascarón y manchas coloreadas según sus tipos; los ya descubiertos muestran **"Huevo de [Nombre]"**, sin revelar nunca si es shiny antes de eclosionar.
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts`, `tests/e2e/pkfary.spec.ts`):** 4 nuevos tests unitarios (47/47 en Vitest) + validación E2E Playwright de la Tienda de Huevos.

### 3. Resultado Operativo
- El Paso 7 queda cerrado y fusionado en `main` en `v0.8.0` (`eslint` 0/0, `vitest` 47/47, `tsc -b && vite build` en `/` y `/PKFary/` y Playwright E2E 1/1 en verde).


---

## [v0.9.0] - Paso 8.0: Economía Hardcore 100 % por Capturas y Pases de Expedición
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituida la economía con mantenimiento pasivo por un modelo **100 % basado en beneficios fijos por captura de visitantes** (sin drenaje de dinero por inactividad), manteniendo la curva de precios *hardcore* (`600 → 90.000 ₽` en hábitats, `150 ₽` iniciales) y pasando *Sendero del Claro* a expedición de pago (`80 ₽`) con **1 pase gratuito cada 4 horas acumulable hasta 6 pases**.

### 2. Cómo se hizo (Detalle Técnico)
- **Economía sin costes pasivos y ratio fijo por captura (`src/engine/economyEngine.ts`, `src/engine/constants.ts`, `src/persistence/localSaveRepository.ts`):**
  - Eliminados `HABITAT_UPKEEP_PER_SEC`, `POKEMON_UPKEEP_PER_SEC` y los ingresos pasivos en ₽ (`moneyPerSec = 0`, `upkeepPerSec = 0`).
  - Implementados `getSpeciesAppearanceRarity()` (clasificación por familia/`baseStageId`), `getSpeciesBaseCaptureValue()` (combinando ratio de aparición y `BREEDING_CYCLE_SECONDS`) y `calculateVisitorCaptureReward()` (nivel, IVs, Naturaleza ★, Habilidad ★ y Shiny `×2` + `5 PE`), garantizando que un **Butterfree Nv. 100 6×31 ★/★ Shiny nunca supere `10 ₽`**.
  - Las mejoras de hábitat y la comida del huerto (*Pokécubo*, *Festín*) incrementan `visitorRateMultiplier` (afluencia de visitas) sin inflar el precio fijo por especie.
- **Expediciones de pago y pases recargables (`src/data/expeditions.ts`, `src/engine/expeditionEngine.ts`, `src/engine/simulationEngine.ts`, `src/types/index.ts`):**
  - Añadidos `starterExpeditionPasses?` y `starterExpeditionPassProgress?` a `SaveState` (compatibles con `saveVersion: 1`), `processExpeditionPassTick()` dentro de `simulateTick()` (1 pase cada `14.400 s` / 4 h, tope `6`, inicio `2`) y coste `80 ₽` en *Sendero del Claro* cuando no quedan pases.
- **UI y Tests (`src/components/SafariHeader.tsx`, `src/views/HabitatsView.tsx`, `src/views/ExpeditionView.tsx`, `tests/`):**
  - HUD limpio (`Por capturas`), valor fijo de captura visible en cada Pokémon alojado y contador de pases `🎟️ X/6` + cuenta atrás en Expediciones.
  - Suite ampliada a **49/49 tests Vitest** + **1/1 Playwright E2E**.

### 3. Resultado Operativo
- El Paso 8 queda cerrado y fusionado en `main` en `v0.9.0` (`eslint` 0/0, `vitest` 49/49, `tsc -b && vite build` PWA y Playwright E2E 1/1 en verde).


---

## [v0.10.0] - Paso 9.0: Grupos por Etapa Final, Cría/Incubación 1:1 y Log de Actividad
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Refactorizado el sistema de cría e incubación hacia un modelo **1:1 por línea evolutiva final** escalable a cientos/miles de especies simultáneas sin inanición (*starvation*), con **1 pareja por especie**, **pausa de cría al 0 % durante la incubación**, **incubadora de tienda dedicada de 1 solo huevo**, **backlog Top 5 rotativo** con protección de Shinies, **hábitat destino estrictamente ligado a `autoRelease`** y un **Registro de Actividad global (`📜`)** limpio para móvil.

### 2. Cómo se hizo (Detalle Técnico)
- **Grupos por Etapa Final y Backlog Top 5 (`src/data/speciesCatalog.ts`, `src/engine/habitatEngine.ts`, `src/types/index.ts`):**
  - Agrupación indexada por etapa evolutiva final (`getSpeciesGroupId`, migración automática `migrateSpeciesConfigsToFinalStage`) manteniendo separadas las ramas evolutivas y conservando el Top 5 en backlog (`evaluation` + `pc`) cuando `autoRelease = true`, con opción `autoReleaseShinies`.
  - Con `autoRelease = false`, toda cría o captura entra siempre a `evaluation` sin enviarse nunca automáticamente al hábitat destino.
- **Cría e Incubación 1:1 (`src/engine/constants.ts`, `src/engine/breedingEngine.ts`, `src/engine/incubationEngine.ts`, `src/engine/eggShopEngine.ts`):**
  - `MAX_BREEDERS_PER_SPECIES = 2` (con migración automática que conserva la mejor pareja válida y mueve excedentes al PC) y `MAX_SHOP_INCUBATORS = 1`.
  - Cada línea evolutiva final incuba su propio huevo en paralelo (`source === 'breeding'`) y pausa su ciclo de cría en `0 %` (`pauseReason = 'incubating'`) hasta eclosionar, momento en que se evalúa si el backlog alcanza el tope de `5`.
  - La Tienda de Huevos usa exclusivamente su incubadora dedicada (`0/1` o `1/1`).
- **Log de Actividad y UI (`src/store/gameStore.ts`, `src/components/ActivityLogModal.tsx`, `src/components/SafariHeader.tsx`, `src/views/IncubatorView.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/views/PcHubView.tsx`):**
  - *Ring buffer* de 100 entradas en `localStorage` (`pkfary_activity_log_v1`) con botón `📜` en `SafariHeader` (puntito verde si hay novedades) y filtros (`Todo`, `Capturas`, `Huevos`, `Evolución`, `Otros`).
  - `IncubatorView` dividida en **Incubadora de Tienda** y **Nidos de Cría** (ordenados por tiempo restante con búsqueda y paginación de 24 en 24).
  - Tarjeta viva del huevo en incubación (`EggGraphic`, cuenta atrás y barra de progreso) dentro de `SpeciesDetailSheet` y badge `🥚 MM:SS` en `PcHubView`.
- **Tests (`tests/engine/backlogAndFinalStageGroups.test.ts`, `tests/engine/breedingEngine.test.ts`, `tests/engine/incubationAndEvolution.test.ts`, `tests/engine/pokemonFactoryAndHabitats.test.ts`, `tests/store/gameStore.test.ts`):**
  - Suite ampliada a **57/57 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 9 queda cerrado y fusionado en `main` en `v0.10.0` (`eslint` 0/0, `vitest` 57/57 y `tsc -b && vite build` PWA en verde).


---

## [v0.11.0] - Paso 10.0: XP en PC/Eval, Huevos 64×64, Prados Ilustrados, Capacidad 100 y Estabilidad iOS/Nube
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregida la progresión de niveles (XP a `1×` en PC y Evaluación y congelada a `0×` en Zona de Cría), rediseñados los huevos a pixel-art `64×64` optimizado y los 18 prados con 1 sprite limpio por especie (sin texto y con tope visual rotable de 16), ampliada la capacidad de hábitats hasta `100` en 10 niveles, rediseñadas las tarjetas de reproductores con desglose completo de los 6 IVs y resueltos los cuelgues de pestañas, la pérdida de sesión y la falta de sincronización automática en iOS PWA ↔ PC.

### 2. Cómo se hizo (Detalle Técnico)
- **XP y Capacidad de Hábitats (`src/engine/evolutionEngine.ts`, `src/engine/habitatEngine.ts`, `src/engine/constants.ts`, `src/views/HabitatsView.tsx`, `src/store/gameStore.ts`):**
  - `processLevelingAndEvolutionTick()` otorga XP `1×` a `habitat`, `pc` y `evaluation`, y `0×` a `breeding` (`BREEDING_XP_RATE_FACTOR = 0`).
  - `MAX_HABITAT_LEVEL = 10` con curva `HABITAT_CAPACITY_BY_LEVEL = [12, 18, 24, 32, 40, 50, 60, 75, 90, 100]` y migración automática al alza (`syncHabitatCapacitiesToCurve`) sin romper `saveVersion: 1`.
- **Huevos `64×64` y 18 Prados Ilustrados (`src/components/EggGraphic.tsx`, `src/components/HabitatBackdrop.tsx`, `src/components/HabitatScene.tsx`):**
  - Generador pixel-art `64×64` con sombreado esférico de 4 tonos, 9 patrones temáticos y renderizado SVG RLE (`~10` `<path>` por huevo).
  - 18 escenarios SVG offline en capas por bioma; `HabitatScene` muestra 1 sprite representativo por especie sin texto debajo (priorizando Shiny/nivel) con tope de 16 especies simultáneas y botón `↻` de rotación.
- **Vista de Cría (`src/components/SpeciesDetailSheet.tsx`):**
  - Cabecera compacta con chips de estado y tarjetas de reproductores con Naturaleza ★, Habilidad ★, IVs %/Score y rejilla coloreada de los 6 IVs (`31` en dorado).
- **Estabilidad iOS, Login Persistente y Auto-Sync Nube (`src/App.tsx`, `src/components/TabErrorBoundary.tsx`, `src/persistence/firebaseClient.ts`, `src/persistence/cloudSaveRepository.ts`, `src/hooks/useCloudSync.ts`, `src/components/SafariHeader.tsx`):**
  - Eliminado `React.lazy` en las 5 vistas principales + añadido `TabErrorBoundary` para eliminar cuelgues al cambiar de pestaña en iOS PWA.
  - `initializeAuth` con persistencia `[indexedDBLocalPersistence, browserLocalPersistence]` + `signInWithPopup` prioritario en iOS y `waitForAuthReady`.
  - Auto-sync en `useCloudSync` al iniciar sesión, al volver de segundo plano (`visibilitychange`), cada 60 s y en `pagehide`, usando `getSyncAnchorUpdatedAt()` en `GameStore` para evitar que el tick offline al arrancar pise una partida más reciente en la nube, e indicador `☁️✓`/`☁️↻`/`☁️!` en `SafariHeader`.
- **Tests (`tests/engine/incubationAndEvolution.test.ts`, `tests/persistence/cloudSaveRepository.test.ts`, `tests/store/gameStore.test.ts`):**
  - Suite ampliada a **58/58 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 10 queda cerrado y fusionado en `main` en `v0.11.0` (`eslint` 0/0, `vitest` 58/58 y `tsc -b && vite build` PWA en verde).


---

## [v0.12.0] - Paso 11.0: Expediciones por Región/Bioma, Legendarios Únicos y Simplificación del Bucle
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Reestructurado el mapa de expediciones hacia **9 regiones × 4 sub-biomas** (36 rutas) desbloqueadas secuencialmente al completar el **100 % de la Pokédex de la región anterior** (Legendarios incluidos), incorporados los **Legendarios únicos** (1 captura por especie, inmunes en hábitats y con **Radar Legendario por `10 PE`**), eliminados **MOs**, **Huerto** y **Tienda de Huevos** para simplificar el bucle a 5 pestañas limpias, añadido filtro y progreso regional en **SafariDex**, y unificado el enrutamiento directo a **`PC`** al retirar de cría/hábitat, eclosionar huevos o capturar sin suelta automática.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo de Regiones y Sub-biomas (`src/data/regions.ts`, `src/data/expeditions.ts`):**
  - Mapeo exacto de las 1.052 especies de ChirlGold respetando el salto interno NDS (`#494–#543`): Kanto (`#1–151`), Johto (`#152–251`), Hoenn (`#252–386`), Sinnoh (`#387–493`), Teselia (`#544–699`), Kalos (`#700–771`), Alola (`#772–859` + `_alola`), Galar/Hisui (`#860–955` + `_galar`/`_hisui`) y Paldea (`#956–1075`).
  - 4 sub-biomas por región (*Pradera y Bosque*, *Costa y Glaciar*, *Montaña y Caverna*, *Santuario Místico*) cubriendo los 18 tipos (0 especies huérfanas), con **Kanto · Pradera y Bosque** (`kanto-pradera`) como ruta inicial compatible con los pases gratis cada 4 h.
  - Regla `isWildEligibleInOwnRegion()` en `src/engine/expeditionEngine.ts` para hacer capturable la etapa más temprana disponible en su región cuando su pre-evolución bebé pertenece a una generación posterior (ej. Pikachu en Kanto → Pichu al criar).
- **Legendarios Únicos, Radar `10 PE` e Inmunidad en Hábitat (`src/engine/expeditionEngine.ts`, `src/engine/economyEngine.ts`, `src/engine/constants.ts`):**
  - `getZoneEncounterPool(zone, discoveredSpeciesIds)` excluye automáticamente cualquier Legendario ya descubierto/capturado; si huye o falla la captura sigue pudiendo salir.
  - Toggle opcional **Radar Legendario (`LEGENDARY_RADAR_PE_COST = 10` PE)** que multiplica `×5` el peso de aparición de Legendarios pendientes en el sub-bioma.
  - `processEconomyTick()` excluye a los Legendarios de las capturas de visitantes en hábitats (exhibición pura que genera `PE/s` y satisfacción).
- **Limpieza de MOs, Huerto y Tienda de Huevos + Envío directo al PC (`src/data/habitats.ts`, `src/engine/habitatEngine.ts`, `src/engine/incubationEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/simulationEngine.ts`, `src/views/`, `src/components/`):**
  - Eliminadas MOs en hábitats y expediciones, retiradas las vistas/controles de Huerto y Tienda de Huevos conservando compatibilidad total con partidas `saveVersion: 1`, y unificada la barra de navegación en 5 pestañas (`Hábitats`, `Explorar`, `PC`, `Huevos`, `SafariDex`).
  - `addPokemonAndRoute()`, `hatchEggToPokemon()`, `ensureHabitatCompatibilityAfterEvolution()`, `SpeciesDetailSheet` (*Retirar al PC*) y `HabitatsView` (*Al PC*) enrutan directamente a `location: 'pc'`.
- **Tests (`tests/engine/expeditionEngine.test.ts` y suites actualizadas):**
  - Test exhaustivo verificando **1.052/1.052 especies** 100 % alcanzables región a región sin soft-locks; **57/57 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 11 queda cerrado y fusionado en `main` en `v0.12.0` (`eslint` 0/0, `vitest` 57/57 y `tsc -b && vite build` PWA en verde).


---

## [v0.13.0] - Paso 12.0: Herencia de Cría 40/40/20 (Naturaleza y Habilidad)
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituida la herencia oculta con sesgo ★ en la Zona de Cría por un modelo transparente y determinista **`40 %` progenitor A / `40 %` progenitor B / `20 %` aleatorio puro** tanto en naturalezas como en habilidades, permitiendo desbloquear nuevas combinaciones mediante cría y corrigiendo el mapeo de habilidades entre etapas finales y etapas base.

### 2. Cómo se hizo (Detalle Técnico)
- **Constante de dominio (`src/engine/constants.ts`):** Añadida `BREEDING_PARENT_INHERIT_CHANCE = 0.4`.
- **Motor de Cría (`src/engine/breedingEngine.ts`):**
  - `inheritNature()`: `40 %` padre A, `40 %` padre B y `20 %` aleatorio puro sobre las 25 `NATURES` (mismo comportamiento con Ditto).
  - `inheritAbility()` + `mapParentAbilityToChild()`: mapea cada habilidad de progenitor no-Ditto por nombre exacto o por índice de slot hacia `childSpecies.abilities` (evitando perder herencia en líneas como *Butterfree* → *Caterpie*), aplicando `40 / 40 / 20` en parejas estándar y `40 %` progenitor / `60 %` aleatorio puro en parejas con Ditto (simétrico para `A` y `B`).
- **Tests (`tests/engine/breedingEngine.test.ts`):** Añadidos 2 tests estadísticos deterministas (4.000 muestras) validando frecuencias `40/40/20`, desbloqueo de habilidades nuevas, mapeo por slot y regla `40/60` con Ditto (**59/59 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 12 queda cerrado y fusionado en `main` en `v0.13.0` (`eslint` 0/0, `vitest` 59/59 y `tsc -b && vite build` PWA en verde).


---

## [v0.14.0] - Paso 13.0: 72 Zonas Icónicas WikiDex por Región
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituidos los 4 sub-biomas genéricos por región por **72 zonas icónicas con nomenclatura oficial WikiDex** (**8 zonas por cada una de las 9 regiones**, de Kanto a Paldea), con fauna curada por zona, solapes naturales propios de Pokémon, ubicación temática de iniciales/fósiles/regalos/Legendarios/Singulares y validación matemática de cobertura 100 % sin soft-locks.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo de Zonas Icónicas (`src/data/expeditions.ts`):**
  - Reemplazado `BIOME_TEMPLATES` por `RAW_ZONES` (72 zonas con `speciesIds` explícitos, descripciones temáticas, costes escalados dentro de cada región y derivación automática de `types` por frecuencia).
  - *Bosque Verde* (`kanto-bosque-verde`) pasa a ser la zona inicial compatible con los pases gratuitos cada 4 h (`STARTER_EXPEDITION_ZONE_ID` en `src/engine/constants.ts`), sin afectar a `saveVersion: 1`.
- **Motor y UI (`src/engine/expeditionEngine.ts`, `src/views/ExpeditionView.tsx`):**
  - `getStaticBaseZonePool()` construye los pools directamente desde `zone.speciesIds` conservando la clasificación de rarezas, Legendarios únicos y Radar Legendario (`10 PE`).
  - `ExpeditionView` muestra el nombre y descripción de cada zona, hasta 4 badges de tipos predominantes (`+N`) y un badge `✓ 100%` cuando se han descubierto todas las especies de esa zona.
- **Tests (`tests/engine/expeditionEngine.test.ts`, `tests/engine/rebalanceAndEggShop.test.ts`, `tests/store/gameStore.test.ts`):**
  - Validación automática de 9 regiones × 8 zonas = 72 zonas, 0 zonas vacías, 0 especies fuera de región o no elegibles, y **1.052/1.052 especies** alcanzables sin soft-locks (**59/59 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 13 queda cerrado y fusionado en `main` en `v0.14.0` (`eslint` 0/0, `vitest` 59/59 y `tsc -b && vite build` PWA en verde).


---

## [v0.15.0] - Paso 14.0: 4 Pestañas, Avistamientos (`seenSpeciesIds`) y Panel Lateral `2×9` de Hábitats en PC
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Simplificada la navegación global a **4 pestañas limpias** eliminando la vista redundante de incubadoras (`IncubatorView.tsx`), añadido el **registro de especies avistadas (`seenSpeciesIds`)** en expediciones/captura/SafariDex sin alterar desbloqueos ni Legendarios, y rediseñada la navegación de los **18 hábitats en PC** con un panel lateral fijo **`2×9`** (Opción 1A) que elimina el scroll horizontal en escritorio.

### 2. Cómo se hizo (Detalle Técnico)
- **4 Pestañas y Limpieza (`src/App.tsx`, `src/components/NavBar.tsx`, `src/input/types.ts`, eliminación de `src/views/IncubatorView.tsx`):**
  - Eliminada la pestaña `incubators` en barra superior de PC y barra inferior móvil (`grid-cols-4`), manteniendo `Hábitats`, `Explorar`, `PC` y `SafariDex`.
- **Avistamientos en Expediciones (`src/types/index.ts`, `src/engine/expeditionEngine.ts`, `src/store/gameStore.ts`, `src/components/CaptureScene.tsx`, `src/views/ExpeditionView.tsx`, `src/views/SafariDexView.tsx`, `src/data/expeditions.ts`):**
  - Añadido campo opcional `seenSpeciesIds?: number[]` en `SaveState` (100 % compatible con `saveVersion: 1`) con helpers `getSeenSpeciesSet()` y `markSpeciesSeen()` invocados al iniciar expedición y al pasar al siguiente encuentro.
  - Diferenciación visual entre visto y capturado en `SafariDexView`, `ExpeditionView` y `CaptureScene` (icono mini-Pokéball), sin desbloquear regiones ni retirar Legendarios del pool antes de su captura real.
- **Panel Lateral `2×9` de Hábitats en PC (`src/views/HabitatsView.tsx`):**
  - Layout Maestro-Detalle en `lg:` (`lg:grid-cols-[296px_minmax(0,1fr)]`) con panel izquierdo `lg:sticky` en cuadrícula `2×9` (18 hábitats visibles sin scroll), toggle `Ver todos` / `Solo activos`, resaltado en ámbar de hábitats llenos y en verde de hábitats comprables, manteniendo intacto el carrusel horizontal táctil en `< lg` y pasando las listas inferiores a `xl:grid-cols-2`.
- **Tests (`tests/engine/expeditionEngine.test.ts`, `tests/store/gameStore.test.ts`):**
  - Añadidos 2 tests unitarios verificando el registro de `seenSpeciesIds` y la permanencia de Legendarios no capturados (**61/61 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 14 queda cerrado y fusionado en `main` en `v0.15.0` (`eslint` 0/0, `vitest` 61/61 y `tsc -b && vite build` PWA en verde).



---

## [v0.16.0] - Paso 15.0: Desbloqueo de Hábitats por Cantidad, Capacidad `6→100` y Mejoras Uniformes
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Rebalanceada la progresión de los 18 hábitats eliminando la barrera hostil heredada por tipo (`600 → 90.000 ₽`, `396.200 ₽` totales): el jugador elige libremente en qué orden desbloquear cualquier tipo pagando según **cuántos hábitats lleve abiertos** (`200 → 12.000 ₽`, `63.900 ₽` totales), todos los hábitats comienzan con **`6` plazas en Nv. 1** escalando hasta **`100` en Nv. 10**, las mejoras de área usan una **curva uniforme** (`250 → 8.000 ₽`) calibrada a la economía por capturas, y las partidas existentes se migran bidireccionalmente sin pérdida de Pokémon.

### 2. Cómo se hizo (Detalle Técnico)
- **Curvas económicas y de capacidad (`src/engine/constants.ts`, `src/persistence/localSaveRepository.ts`):**
  - `HABITAT_CAPACITY_BY_LEVEL = [6, 12, 20, 30, 42, 55, 68, 80, 90, 100]` (`6` plazas iniciales en `createInitialSaveState()`).
  - `HABITAT_UNLOCK_COSTS` (17 tramos del 2.º al 18.º hábitat: `200 → 12.000 ₽`) y `HABITAT_UPGRADE_COSTS` (9 tramos Nv. 1→10: `250 → 8.000 ₽`).
- **Motor de Hábitats y Migración Segura (`src/engine/habitatEngine.ts`):**
  - Añadidos `getUnlockedHabitatsCount()`, `getNextHabitatUnlockCost()` y `getHabitatUnlockCost()`; actualizados `unlockHabitat()` y `getHabitatUpgradeCost()` para operar por cantidad de hábitats desbloqueados y nivel uniforme.
  - Actualizado `syncHabitatCapacitiesToCurve()` para sincronizar en ambos sentidos (`h.capacity !== expectedCap`) devolviendo de forma segura al PC (`location: 'pc', habitatId: null`) cualquier excedente en partidas heredadas.
- **UI y Tests (`src/views/HabitatsView.tsx`, `tests/engine/pokemonFactoryAndHabitats.test.ts`, `tests/store/gameStore.test.ts`):**
  - Carrusel móvil, panel lateral `2×9` en PC y tarjeta de desbloqueo conectados a `getNextHabitatUnlockCost(state)` con desglose de `#hábitat/18` y `6 → 100` plazas.
  - Suite ampliada a **62/62 tests Vitest** en verde cubriendo precio por cantidad independiente del tipo, mejoras uniformes hasta 100 y migración bidireccional `12 → 6` con excedentes al PC.

### 3. Resultado Operativo
- El Paso 15 queda cerrado y fusionado en `main` en `v0.16.0` (`eslint` 0/0, `vitest` 62/62 y `tsc -b && vite build` PWA en verde).



---

## [v0.17.0] - Paso 16.0: Zona de Cría, Ordenación por Atención y Evaluación en Etapa Final / por Género
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Renombrada la pestaña `PC Hub` a **🧬 Zona de Cría** (`Cría` en móvil) con textos coherentes de `Reserva` / `Retirar` sin romper `saveVersion: 1`, añadido selector de ordenación con **`Requiere atención` por defecto**, proyectada la evaluación genética (naturaleza ★, habilidad ★ y `Score`) a la **última etapa evolutiva**, bloqueada estrictamente la asignación de parejas del mismo género o `Ditto+Ditto` con botón de reemplazo en 1 clic, y aplicada la **evaluación estricta por género** tanto en alertas de mejores reproductores como en la retención Top 5 de `autoRelease`.

### 2. Cómo se hizo (Detalle Técnico)
- **Evaluación genética en etapa final (`src/engine/pokemonFactory.ts`, `src/engine/evolutionEngine.ts`):**
  - Centralizado `remapAbilityForEvolution()` y añadidos `getEvaluationSpecies()`, `projectAbilityToEvaluationSpecies()`, `isBestNatureForEvaluation()` e `isBestAbilityForEvaluation()`.
  - `calculateGeneticScore()` evalúa ahora cualquier pre-evolución lineal o con `inheritedBranchId` usando los criterios de su etapa final (ej. *Caterpie* evaluado como *Butterfree*), manteniendo su propia especie únicamente en pre-evoluciones ramificadas sin rama decidida.
- **Bloqueo de mismo género, reemplazo 1-clic y evaluación por género (`src/engine/habitatEngine.ts`, `src/store/gameStore.ts`):**
  - `assignPokemonToBreeding()` valida `areBreedersCompatible()` cuando ya existe 1 reproductor, bloqueando `♂+♂`, `♀+♀`, `Ditto+Ditto` y `Sin género + Sin género`; `migrateSpeciesConfigsToFinalStage()` limpia automáticamente parejas inválidas en partidas previas.
  - Añadidos `replaceBreederInGroup()` (`store.replaceBreeder`), `evaluateGroupBreedingAttention()` y `countGroupsNeedingAttention()` comparando estrictamente por género sobre candidatos en etapa final en reserva/PC.
  - `addPokemonAndRoute()` (`autoRelease = true`) prioriza dentro del Top 5 a los ejemplares que superan al reproductor de su propio género para evitar que excedentes de un género desplacen mejoras del otro.
- **UI y Tests (`src/components/NavBar.tsx`, `src/App.tsx`, `src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`, `tests/engine/pokemonFactoryAndHabitats.test.ts`, `tests/engine/backlogAndFinalStageGroups.test.ts`):**
  - Selector `Ordenar por` (`Requiere atención`, `N.º Pokédex`, `Nombre (A–Z)`, `Mejor puntuación genética`, `Cantidad`), filtro rápido `Atención`, badges visuales (`✨ Evo`, `💞 Pareja lista`, `⬆️ Mejor ♂/♀`) y badge vivo en `NavBar`.
  - Suite ampliada a **63/63 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 16 queda cerrado y fusionado en `main` en `v0.17.0` (`eslint` 0/0, `vitest` 63/63 y `tsc -b && vite build` PWA en verde).


---

## [v0.18.0] - Paso 17.0: Sincronización Reactiva en Nube y Blindaje Anti-Sobrescritura
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Blindado el sistema de guardado y sincronización en la nube (Firebase Firestore) para eliminar riesgos de pérdida de progreso entre dispositivos (iOS PWA ↔ PC): ahora sube automáticamente tras cada acción relevante del jugador (agrupando clics rápidos con *debounce* de `2,5 s` y subiendo en `400 ms` tras capturas o fin de expedición), mantiene el respaldo cada `60 s` solo cuando existen cambios pendientes, reconcilia obligatoriamente contra la nube antes de permitir ningún `push` al abrir o volver de segundo plano, impide que una partida virgen recién creada pise una partida existente en la nube y muestra estado vivo `☁️•` en el HUD.

### 2. Cómo se hizo (Detalle Técnico)
- **Mutaciones reactivas y anclas temporales (`src/store/gameStore.ts`, `src/persistence/localSaveRepository.ts`):**
  - Añadido `subscribeMutations` con prioridades `'debounced'` (gestión de cría, suelta, hábitats, evolución, eventos en vivo) e `'immediate'` (captura en expedición, salida de expedición, importar/reiniciar partida).
  - `handleVisibilityResume()` congela `resumeAnchorUpdatedAt` con el `updatedAt` previo al tick offline hasta completar la reconciliación cloud; `isFreshUntouchedSave()` identifica partidas vírgenes en dispositivos nuevos sin acciones del usuario.
  - `exportSaveJson(..., { preserveUpdatedAt: true })` usado en `LocalSaveRepository.save()` y `FirebaseCloudSaveRepository.push()` para mantener `updatedAt` exacto entre el documento Firestore y el `payloadJson`.
- **Reconciliación blindada y cola anti-colisión (`src/persistence/cloudSaveRepository.ts`, `src/hooks/useCloudSync.ts`):**
  - `compareLocalAndRemoteSave()` protege partidas vírgenes (`localIsFreshStarter` → `'remote_newer'`) y detecta escrituras intermedias de otro dispositivo vía `lastKnownRemoteUpdatedAt` (adopta remoto si solo hubo ticks pasivos; abre conflicto si hubo acciones locales divergentes).
  - `useCloudSync` bloquea cualquier push automático hasta cerrar la reconciliación inicial o tras volver a `visible` (`reconciledRef`), encadena mutaciones concurrentes mediante `pendingPushRef` y reintenta automáticamente al recuperar conexión (`window.online`).
- **UI y Tests (`src/components/SafariHeader.tsx`, `src/components/SettingsModal.tsx`, `tests/persistence/cloudSaveRepository.test.ts`, `tests/store/gameStore.test.ts`):**
  - Nuevo estado `CloudSyncStatus = 'pending'` (`☁️•` en `SafariHeader`, *"Pendiente de subir"* en `SettingsModal`).
  - Añadidos 3 tests unitarios de regresión (**66/66 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 17 queda cerrado y fusionado en `main` en `v0.18.0` (`eslint` 0/0, `vitest` 66/66 y `tsc -b && vite build` PWA en verde).

---

## [v0.19.0] - Paso 18.0: Reconciliación Cloud Persistente al Abrir, Refrescar y Volver al Foco
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el fallo por el que al abrir el juego o refrescar (`F5`) no descargaba automáticamente la partida más reciente de la nube: ahora los metadatos de sincronización sobreviven a cierres y refrescos (`pkfary_cloud_meta_v1`), las lecturas consultan directamente al servidor de Firestore (`getDocFromServer`), los ticks pasivos y `pagehide` ya no envenenan el `updatedAt` local antes de reconciliar, volver al foco en PC (`window.focus`) también comprueba la nube y descargar una partida remota calcula y muestra su progreso offline (`offlineSummary` + log `📜`) sin perder tiempo offline.

### 2. Cómo se hizo (Detalle Técnico)
- **Metadatos persistentes y lectura de servidor (`src/persistence/cloudSaveRepository.ts`):**
  - Añadidos `CloudSyncMeta`, `loadCloudSyncMeta()`, `saveCloudSyncMeta()` y `clearCloudSyncMeta()` sobre `pkfary_cloud_meta_v1` (`uid`, `lastSyncedRemoteUpdatedAt`, `hasUnsyncedUserAction`, `lastUserActionAt`), manteniendo 100 % de compatibilidad con `saveVersion: 1`.
  - `FirebaseCloudSaveRepository.pull()` prioriza `getDocFromServer(ref)` cuando hay red (con fallback a `getDoc(ref)`).
  - `compareLocalAndRemoteSave()` detecta cualquier subida posterior de otro dispositivo aunque difiera en `< 5 s` y prioriza la nube siempre que `!localHasUserChanges` (abriendo conflicto si hubo acciones locales divergentes).
- **Protección de arranque/F5 y resumen offline cloud (`src/store/gameStore.ts`, `src/hooks/useGameLoop.ts`, `src/hooks/useCloudSync.ts`):**
  - `GameStore.constructor()` deja `dirtySinceLastSave = true` en lugar de sobrescribir `localStorage` antes de reconciliar; `persistNow({ passive: true })` (usado por el autosave de 10 s y `pagehide`) evita pisar `updatedAt` mientras haya sesión cloud pendiente de reconciliación sin acciones del jugador.
  - `replaceStateFromCloud()` puebla `offlineSummary`, `recentHatches`, `recentVisitorCaptures` y `activityLog` al simular el `dt` transcurrido desde `remoteState.updatedAt`.
  - `useCloudSync` restaura `lastKnownRemoteUpdatedAt` desde `pkfary_cloud_meta_v1`, evita ejecutar `persistNow()` antes de `pull()` y añade listener `window.focus` (con *cooldown* de `5 s`).
- **Tests (`tests/persistence/cloudSaveRepository.test.ts`, `tests/store/gameStore.test.ts`):**
  - Añadidos 2 tests unitarios de regresión (**68/68 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 18 queda cerrado y fusionado en `main` en `v0.19.0` (`eslint` 0/0, `vitest` 68/68 y `tsc -b && vite build` PWA en verde).


---

## [v0.20.0] - Paso 19.0: Autosuelta por Mejoras, Última Etapa Evolutiva y Bono por Evolución
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Refinada la lógica de **Suelta automática** para que, habiendo reproductores activos, la Reserva conserve **únicamente ejemplares que mejoren a los padres** (por género o frente a Ditto, máx. 5) y Shinies intocables, enviando el resto al instante al hábitat destino o soltándolo; añadida la opción **"Soltar solo última etapa evolutiva"** para retener crías pre-evolucionadas en Reserva hasta que evolucionen a su etapa final; e incorporado un **bono económico exacto por evolución (`+0 / +1 / +2 ₽`)** para que esperar a evolucionar siempre compense en todas las líneas evolutivas.

### 2. Cómo se hizo (Detalle Técnico)
- **Tipos y Catálogo (`src/types/index.ts`, `src/data/speciesCatalog.ts`):**
  - Añadido campo opcional `autoReleaseFinalStageOnly?: boolean` en `SpeciesBreedingConfig` (100 % retrocompatible con `saveVersion: 1`).
  - Precomputado `EVOLUTION_STAGE_DEPTH_MAP` con `getEvolutionStageIndex()` (`0` base, `1` 1.ª evolución, `2` 2.ª evolución) y `groupHasPreEvolutions()`.
- **Economía (`src/engine/economyEngine.ts`):**
  - `calculateVisitorCaptureReward()` suma `+getEvolutionStageIndex(species.id)` al valor de captura (ej. *Caterpie* `x` → *Metapod* `x+1` → *Butterfree* `x+2`, techo Butterfree perfecto Shiny `12 ₽`).
- **Motor de Autosuelta y Evolución (`src/engine/habitatEngine.ts`, `src/engine/evolutionEngine.ts`):**
  - Extraída función pura `enforceAutoReleaseForGroup(state, groupId, newcomerUid?)` usada por `addPokemonAndRoute()`, `updateSpeciesBreedingConfig()`, `processLevelingAndEvolutionTick()` y `chooseEvolutionBranch()`.
  - Con `breeders.length >= 1`, solo retiene intocables y mejoras reales de los reproductores (o el mejor del género faltante si hay 1 reproductor); con `0` reproductores conserva el Top 5 como salvaguarda.
  - Con `autoReleaseFinalStageOnly = true`, los excedentes no finales esperan en los huecos libres de Reserva (`5/5` activa pausa pasiva `pauseReason: 'waiting_evolution'` sin disparar alerta crítica) y salen automáticamente al hábitat destino (aprovechando su 2.º tipo) al evolucionar a etapa final.
- **UI y Tests (`src/components/SpeciesDetailSheet.tsx`, `src/views/PcHubView.tsx`, `src/store/gameStore.ts`, `tests/engine/backlogAndFinalStageGroups.test.ts`, `tests/engine/rebalanceAndEggShop.test.ts`):**
  - Checkbox **"Soltar solo última etapa evolutiva"** en líneas con evolución y chip `⏳ Esperando evo`.
  - Suite ampliada a **71/71 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 19 queda cerrado y fusionado en `main` en `v0.20.0` (`eslint` 0/0, `vitest` 71/71 y `tsc -b && vite build` PWA en verde).


---

## [v0.21.0] - Paso 20.0: Historial de Capturas de Visitantes por Hábitat (10 Últimas + Top 10 Más Caras)
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Dividido el bloque de **capturas de visitantes** en la vista de hábitats en dos paneles independientes guardados **por hábitat**: **🕒 10 últimas capturas** (orden cronológico inverso) y **💎 Top 10 más caras** (ranking histórico `#1–#10`), persistidos dentro de `SaveState` para sobrevivir a refrescos (`F5`), cierres de iOS PWA y sincronización en nube.

### 2. Cómo se hizo (Detalle Técnico)
- **Tipos y Persistencia (`src/types/index.ts`):**
  - Definida interfaz compacta `HabitatCaptureRecord` (`id`, `speciesId`, `level`, `isShiny`, `geneticScore`, `moneyEarned`, `specialPointsEarned`) y añadidos los campos opcionales `recentVisitorCaptures?` y `topVisitorCaptures?` en `HabitatState` (100 % retrocompatible con `saveVersion: 1` y ~75 KB en el peor caso con los 18 hábitats llenos, muy por debajo del límite de `800 KB` en `firestore.rules`).
- **Motor Económico (`src/engine/constants.ts`, `src/engine/economyEngine.ts`):**
  - Añadida `MAX_HABITAT_CAPTURE_HISTORY = 10` y la función pura `appendHabitatCaptureHistory()` invocada en `processEconomyTick()` al registrar cada captura (Top 10 ordenado por `moneyEarned` → `specialPointsEarned` → `level` → `geneticScore` → recencia).
- **Store y UI (`src/store/gameStore.ts`, `src/App.tsx`, `src/views/HabitatsView.tsx`):**
  - Eliminado el array global redundante `recentVisitorCaptures` en RAM del store y su prop en `App.tsx`, manteniendo `ActivityLogModal` (`📜`) como registro global.
  - Rediseñada la sección inferior de `HabitatsView` en `grid-cols-1 xl:grid-cols-2` leyendo directamente `selectedState.recentVisitorCaptures` y `selectedState.topVisitorCaptures`.
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts`):**
  - Añadido test de aislamiento por hábitat, tope de 10, orden cronológico, retención del Top 10 histórico, desempates y persistencia en exportar/importar JSON (**72/72 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 20 queda cerrado, fusionado en `main` y subido a GitHub en `v0.21.0` (`eslint` 0/0, `vitest` 72/72 y `tsc -b && vite build` PWA en verde).


---

## [v0.22.0] - Paso 21.0: Zona de Cría Móvil Minimalista, Exclusión de Hábitats y Avisos de Seguridad
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Rediseñada la **Zona de Cría en móvil** hacia una **cuadrícula minimalista de 2 columnas** con filtros compactos (manteniendo intactas las tarjetas amplias en PC), eliminadas del listado global de Zona de Cría las especies que solo tienen ejemplares en hábitats, separado el listado de la ficha de especie en **En Reserva** + **acordeón colapsado `En hábitats (N)`**, e incorporados **avisos con confirmación** al enviar a un hábitat o soltar el **último Pokémon** de una especie o el **último de su género** (pérdida de opción de cría `♂+♀`).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor puro de avisos (`src/engine/habitatEngine.ts`):**
  - Añadida `getPokemonExposureWarning(state, pokemonUid, action)` que detecta si alojar en un hábitat (para no Legendarios fuera de hábitat) o soltar deja al jugador con `0` ejemplares protegidos (`last_pokemon`) o con `0` ejemplares protegidos de ese género (`last_of_gender`).
- **Zona de Cría responsive y filtrado (`src/views/PcHubView.tsx`):**
  - Ocultación en `groups` de especies con `breeders === 0`, `backlog === 0`, `eggs === 0` y `pendingEvo === 0`, y contador `managedCount` enfocado únicamente en cría/reserva.
  - Filtros en 2 columnas + chips deslizables en `< sm` y cuadrícula `grid-cols-2` minimalista en móvil (`sprite 40px`, `×N`, badge prioritario, nombre y barra `🧬/📦/🥚`), preservando la tarjeta completa en `sm:`/`lg:`.
- **Ficha de Especie y Hábitats (`src/components/SpeciesDetailSheet.tsx`, `src/views/HabitatsView.tsx`):**
  - Separación de `reserveMembers` (listado principal) y `habitatMembers` (acordeón cerrado por defecto al final).
  - Badges `⚠️ Último Pokémon` / `⚠️ Último ♂/♀ (sin cría)` y confirmación inline antes de alojar o soltar cuando existe riesgo, manteniendo 1 clic directo cuando hay excedentes o con Legendarios.
- **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - Añadido test unitario de `getPokemonExposureWarning` cubriendo último ejemplar, pareja única `♂+♀`, excedentes, ejemplares ya en hábitat e inmunidad de Legendarios (**73/73 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 21 queda cerrado y fusionado en `main` en `v0.22.0` (`eslint` 0/0, `vitest` 73/73 y `tsc -b && vite build` PWA en verde).


---

## [v0.23.0] - Paso 22.0: Pases Gratuitos Universales de Expedición y Doble Botón (Pase / Pagar)
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Extendidos los **pases gratuitos de expedición** (`1 cada 4 h`, máx. `6`) para que puedan utilizarse en **cualquier área desbloqueada** de cualquier región (no únicamente en *Kanto · Bosque Verde*), añadiendo en cada tarjeta de zona un **doble botón (`🎟️ Pase gratis` / `Pagar X ₽`)** para que el jugador elija al instante si gastar un pase o pagar en `₽` y reservar los pases para zonas más caras.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor de Expediciones (`src/engine/expeditionEngine.ts`, `src/engine/constants.ts`):**
  - Eliminada la restricción `zone.id === STARTER_EXPEDITION_ZONE_ID` (y retirada la constante huérfana) en `canStartExpedition()` manteniendo `getRegionLockReason` (regiones cerradas siguen bloqueadas) y el coste adicional de `10 PE` del Radar Legendario.
  - Añadido `useFreePass?: boolean` en `StartExpeditionOptions` para soportar pago explícito en `₽` aun teniendo pases disponibles, conservando intactos los campos persistidos `starterExpeditionPasses` y `starterExpeditionPassProgress` en `SaveState` (`saveVersion: 1`).
- **UI y Catálogo (`src/views/ExpeditionView.tsx`, `src/data/expeditions.ts`):**
  - Actualizado el badge superior a `🎟️ Pases gratis: X/6` y limpiada la descripción de *Bosque Verde*.
  - Precio base visible siempre en la esquina superior derecha de cada tarjeta; cuando la región está desbloqueada y hay pases (`starterPasses > 0`), se muestran dos botones `grid-cols-2` (`min-h-11`) para elegir entre **`🎟️ Pase gratis`** y **`Pagar X ₽`** (con `+ 10 PE` si el Radar está activo), colapsando a un único botón limpio con `0` pases o regiones bloqueadas.
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts`):**
  - Ampliado el test de pases gratuitos cubriendo cualquier zona desbloqueada, `useFreePass: false`, bloqueo de regiones cerradas y Radar Legendario (**73/73 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 22 queda cerrado y fusionado en `main` en `v0.23.0` (`eslint` 0/0, `vitest` 73/73 y `tsc -b && vite build` PWA en verde).


---

## [v0.24.0] - Paso 23.0: Búsqueda de Pareja con PE, Filtro Sin Pareja y Compatibles en Hábitats Bloqueados
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Añadido el botón **`💞 Buscar pareja`** dentro de la ficha de especie (`SpeciesDetailSheet`) para lanzar directamente una expedición en la zona donde se capturó el Pokémon (con fallback automático para ejemplares existentes, huevos o ramas) indicando su coste en `₽`/pases y con toggle opcional de **Cebo de Pareja (`5 PE`)** que aumenta la probabilidad de encontrar esa especie (`45 %`) y el género contrario (`85 %`), incorporado el filtro rápido **`Sin pareja`** en Zona de Cría (`PcHubView`) y añadido el contador de **especies compatibles y urgentes** (con vista previa de sprites) en los hábitats sin desbloquear (`HabitatsView`).

### 2. Cómo se hizo (Detalle Técnico)
- **Tipos y Constantes (`src/types/index.ts`, `src/engine/constants.ts`):**
  - Añadido `capturedZoneId?: string` en `PokemonInstance` (100 % retrocompatible con `saveVersion: 1`) y definidas `MATE_SEARCH_PE_COST = 5`, `MATE_SEARCH_SPECIES_CHANCE = 0.45` y `MATE_SEARCH_GENDER_CHANCE = 0.85`.
- **Motor Puro (`src/engine/expeditionEngine.ts`, `src/engine/habitatEngine.ts`):**
  - `performSafariAction()` persiste `capturedZoneId: session.zoneId` en cada captura.
  - `findMateSearchInfoForGroup()` prioriza la zona de captura del grupo y cae a la zona desbloqueada más económica/concentrada donde aparece su familia (`baseStageId`), excluyendo Legendarios, Ditto y especies ya emparejadas.
  - `canStartExpedition()`, `startExpedition()`, `advanceExpeditionEncounter()` y `generateWildEncounter()` soportan `MateSearchBoost` con validación/descuento de `PE` y sesgo determinista de especie + género contrario.
  - Añadida `getLockedHabitatCompatibleStats()` que devuelve `compatibleSpeciesIds` (especies distintas poseídas compatibles) y `urgentSpeciesIds` (las que aún no tienen ningún hábitat desbloqueado).
- **UI y Navegación (`src/App.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/components/CaptureScene.tsx`, `src/views/PcHubView.tsx`, `src/views/HabitatsView.tsx`):**
  - Bloque `💞 Buscar pareja` renderizado incluso en pre-evoluciones sin rama (`Eevee`, `Pikachu`), con doble botón pase/pago, toggle de `5 PE` y salto directo a `Explorar` mostrando el badge `💞 Cebo: [Especie] ♂/♀` en `CaptureScene`.
  - Nuevo chip `Sin pareja (N)` en `PcHubView` filtrando únicamente especies con género sin pareja activa a las que les falta `♂` o `♀`.
  - Contador `X esp.` en todos los hábitats bloqueados (carrusel móvil y panel `2×9` de PC, resaltado en ámbar si hay especies urgentes) + desglose con sprites en la tarjeta de desbloqueo.
- **Tests (`tests/engine/expeditionEngine.test.ts`):**
  - 2 nuevos tests deterministas verificando `capturedZoneId`, fallback, exclusiones, validación/sesgo estadístico del Cebo de Pareja y cálculo de especies compatibles/urgentes (**75/75 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 23 queda cerrado y fusionado en `main` en `v0.24.0` (`eslint` 0/0, `vitest` 75/75 y `tsc -b && vite build` PWA en verde).


---

## [v0.25.0] - Paso 24.0: Filtro "Con Cría" Estricto (2/2) y Barra de Progreso Global en Zona de Cría
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el filtro rápido **`Con Cría (N)`** en la vista global de **Zona de Cría** (`PcHubView`) para mostrar únicamente especies con pareja válida (`2/2`), excluyendo especies con un solo reproductor (`1/2`), y añadida una **barra de progreso en vivo** en cada tarjeta de especie en cría activa (verde) o incubación (índigo) tanto en PC como en móvil.

### 2. Cómo se hizo (Detalle Técnico)
- **Filtro y métricas de progreso (`src/views/PcHubView.tsx`):**
  - Sustituida la condición `g.breederCount === 0` por `g.validPairsCount === 0` en el filtro `breeding` y añadido contador dinámico `Con Cría (N)`.
  - Calculados `breedingProgressPct`, `breedingSecondsRemaining` (sobre `BREEDING_CYCLE_SECONDS[baseSpecies.growthTier]`) e `incubatingProgressPct` directamente en `GroupSummary`.
  - Renderizada barra `h-1.5` con estado, `%` y cuenta atrás (`🧬 Criando` / `🥚 Incubando`) en escritorio (`sm+`) y barra ultrafina `h-1` sin texto extra en la cuadrícula móvil de 2 columnas (`< sm`), omitiéndola cuando la pareja está pausada (`5/5` o `⏳ Evo`).

### 3. Resultado Operativo
- El Paso 24 queda cerrado y fusionado en `main` en `v0.25.0` (`eslint` 0/0, `vitest` 75/75 y `tsc -b && vite build` PWA en verde).


---

## [v0.26.0] - Paso 25.0: Visitantes Realistas (5 Safari Balls), Cría/Evolución Ágiles y Legendarios Capturables
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el desequilibrio que vaciaba los hábitats y rediseñado el sistema de visitantes hacia una simulación realista: cada visitante llega según **felicidad × población exhibida**, paga una **tasa de entrada escalada (`1–20 ₽`) según la variedad global exhibida**, trae **5 Safari Balls** con las mismas probabilidades de captura/huida que el jugador y rota tras cada captura al **siguiente hábitat más poblado**. Además, se aceleraron **cría/incubación** y **evolución (curva XP en 2 tramos)**, se añadió un **modal interactivo de desglose de Felicidad (`😊`)** en el HUD y se habilitaron los **Legendarios capturables en hábitat** con re-aparición en expediciones al completar los Legendarios del área.

### 2. Cómo se hizo (Detalle Técnico)
- **Cría, Incubación y Curva XP en 2 tramos (`src/engine/constants.ts`, `src/engine/evolutionEngine.ts`):**
  - Acelerados `BREEDING_CYCLE_SECONDS` + `INCUBATION_SECONDS`: `fast` `8+5=13 min`, `normal` `14+10=24 min`, `slow` `25+20=45 min`, `special` `40+30=70 min` y `legendary` `4h+3h=7h`.
  - Rediseñada `getSecondsForNextLevel()` en 2 tramos: ágil en `Nv. 1–55` (`20 × tierMult × (1 + lv^1.35 × 0.06)`) para evolucionar sin atascar la Reserva de 5 huecos (`autoReleaseFinalStageOnly`), y endurecida en `Nv. 56–100` (`+(lv - 55)^1.8 × 0.08`) manteniendo Nv. 100 como objetivo de largo plazo (`11–31 h`).
- **Simulación realista de Visitantes y Felicidad (`src/engine/economyEngine.ts`, `src/engine/simulationEngine.ts`):**
  - Centralizadas `BASE_CATCH_BY_TIER` y `BASE_FLEE_BY_RARITY` en `src/engine/constants.ts` como fuente única compartida entre jugador (`expeditionEngine.ts`) y visitantes (`economyEngine.ts`).
  - `calculateVisitorEntryFee()` escala de `1` a `20 ₽` con curva `sqrt` sobre `1..1.000` especies distintas exhibidas (`0 ₽` si vacío).
  - `calculateVisitorArrivalIntervalSeconds()` aplica `max(10, 1200 / (factorFelicidad × factorPoblación))` (`0.5..2.0×` por felicidad y `0.5 + totalExhibited × 0.03` por población) para equilibrar inicio y endgame masivo sin saturar hábitats.
  - Cada visitante lanza sus `5` Safari Balls empezando por el hábitat más poblado y cambiando tras cada captura al siguiente más poblado; `targetSatisfaction` se recalibra en `SatisfactionBreakdown` (`25` base + `20` ocupación + `25` variedad + `15` genética + `15` especiales).
- **Legendarios Capturables y Expediciones (`src/engine/economyEngine.ts`, `src/engine/expeditionEngine.ts`, `src/engine/habitatEngine.ts`):**
  - Eliminada la inmunidad de Legendarios en hábitat (`14 %` por ball, recompensa alta + `20 PE`) y reactivado el aviso de seguridad `getPokemonExposureWarning()` al alojar el último Legendario o el último de su género.
  - `getZoneEncounterPool()` prioriza Legendarios no capturados del área y vuelve a habilitar todos los Legendarios de la zona cuando ya no queda ninguno nuevo por capturar.
- **UI, Store y Tests (`src/components/SafariHeader.tsx`, `src/views/HabitatsView.tsx`, `src/store/gameStore.ts`, `src/App.tsx`, `tests/`):**
  - Modal interactivo al pulsar `😊` en `SafariHeader` con desglose completo de felicidad, cadencia de visitantes y tasa de entrada; registro de visitas/entradas en `ActivityLogModal` y `OfflineSummary`.
  - Suite ampliada a **76/76 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 25 queda cerrado y fusionado en `main` en `v0.26.0` (`eslint` 0/0, `vitest` 76/76 y `tsc -b && vite build` PWA en verde).


---

## [v0.27.0] - Paso 26.0: Ganancia de XP (`1×`) en Zona de Cría
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Activada la subida orgánica de nivel a ritmo **`1×`** para todos los Pokémon asignados a la **Zona de Cría** (`location === 'breeding'`), funcionando de forma idéntica tanto en tiempo real como durante los saltos de simulación offline.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor de XP (`src/engine/constants.ts`, `src/engine/evolutionEngine.ts`):**
  - Actualizado `BREEDING_XP_RATE_FACTOR` de `0` a `1` y conectado directamente dentro de `processLevelingAndEvolutionTick()` para aplicar `dtSeconds * BREEDING_XP_RATE_FACTOR` a `location === 'breeding'`.
  - Mantenida compatibilidad 100 % con `saveVersion: 1` y sincronización cloud sin añadir campos nuevos.
- **Tests (`tests/engine/incubationAndEvolution.test.ts`):**
  - Actualizado el test de progresión de XP para validar paridad exacta (`1×`) entre Zona de Cría y Hábitat (**76/76 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 26 queda cerrado y fusionado en `main` en `v0.27.0` (`eslint` 0/0, `vitest` 76/76 y `tsc -b && vite build` PWA en verde).


---

## [v0.28.0] - Paso 27.0: Hábitats estilo Rutas Pokémon SoulSilver y Sprites Acompañantes
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituida la escena SVG estática de los hábitats por **18 rutas pixel-art estilo Pokémon SoulSilver** con **cartel de madera HGSS** y los **1.052 sprites acompañantes reales de ChirlGold** (normal y shiny, 4 direcciones × 2 frames) caminando en vivo en Canvas 2D con colisiones individuales por mapa y selección de los **Top 10 Pokémon únicos más caros** (con relleno hasta 10 si hay menos de 10 especies).

### 2. Cómo se hizo (Detalle Técnico)
- **Extractor de acompañantes ChirlGold (`scripts/extract-followers.py`, `public/followers/`, `src/data/followerMeta.json`):**
  - Decodificación `BTX0/TEX0` desde `Pokemon ChirlGold.nds` (`a/0/2/8` + tabla secuencial de seguidores en `Overlay 131` desde `0x248A` + `a/0/8/1`), extrayendo `1.052/1.052` pares normal/shiny (`4,03 MB`, 0 faltantes, 31 especies `64×64`).
- **18 Rutas SoulSilver y Colisiones (`public/habitats/*.webp`, `src/data/habitatCollisions.ts`, `src/components/habitatTilemaps.ts`):**
  - 18 mapas `768×384` WebP (12 nativos + 6 variantes espejadas y adaptadas por paleta para `hielo`, `fantasma`, `siniestro`, `acero`, `hada` y `dragon`) con su máscara de colisión `24×12` individual bloqueando árboles, vallas, acantilados, edificios, agua y lava.
- **Escena Canvas 2D y Top 10 (`src/components/HabitatScene.tsx`, `src/utils/habitatShowcase.ts`, `src/utils/sprites.ts`, `vite.config.ts`):**
  - Canvas `640×320` (`aspect-[2/1]` sin recorte `object-cover`) renderizando sprites `32×32` y `64×64` a escala entera exacta `1:1`, *Y-sorting*, sombras ovaladas, destello Shiny, corona Legendaria, cartel de madera SoulSilver y eliminación del antiguo `HabitatBackdrop.tsx`.
  - Excluidos `**/followers/**` y `**/habitats/**` del precaché Workbox (`17 entries`) con reglas `CacheFirst` en `runtimeCaching` y URLs relativas a `import.meta.env.BASE_URL`.
- **Tests (`tests/utils/habitatShowcase.test.ts`):**
  - 3 nuevos tests unitarios validando Top 10 únicos más caros, paginación `↻` y relleno hasta 10 (**79/79 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 27 queda cerrado y fusionado en `main` en `v0.28.0` (`eslint` 0/0, `vitest` 79/79 y `tsc -b && vite build` PWA en verde).


---

## [v0.29.0] - Paso 28.0: Separación de Ramas Evolutivas y Limpieza de `inheritedBranchId`
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el bug que agrupaba formas regionales o ramas evolutivas distintas (como **Raichu `#26`** y **Raichu de Alola `#10000`**) en la misma tarjeta de Zona de Cría cuando una pre-evolución con `inheritedBranchId` se evolucionaba manualmente hacia otra rama, con saneamiento automático de partidas existentes (locales, importadas y en la nube).

### 2. Cómo se hizo (Detalle Técnico)
- **Precedencia de grupo por etapa final real (`src/data/speciesCatalog.ts`):** `getSpeciesGroupId()` resuelve ahora primero `resolveSingleFinalStageId(speciesId)` y solo aplica `inheritedBranchId` mientras el Pokémon siga en una pre-evolución ramificada sin rama física definida (`singleFinal === null`).
- **Limpieza al evolucionar (`src/engine/evolutionEngine.ts`):** `applyEvolutionToInstance()` borra `inheritedBranchId` siempre que `newSpecies.isFinalStage`, `inheritedBranchId === newSpecies.id` o `!canReachEvolutionTarget(newSpecies.id, inheritedBranchId)`.
- **Saneamiento de partidas existentes (`src/engine/habitatEngine.ts`):** `migrateSpeciesConfigsToFinalStage()` elimina `inheritedBranchId` obsoletos en Pokémon con etapa final única y separa en su propia tarjeta cualquier ejemplar que hubiera quedado mezclado en `breederUids` de otra rama, manteniendo 100 % compatibilidad con `saveVersion: 1`.
- **Tests (`tests/engine/incubationAndEvolution.test.ts`):** 2 nuevos tests validando la separación de *Raichu* / *Raichu de Alola*, la evaluación genética correcta (`Miedosa`/`Modesta` + `Cola Surf`) y la migración de saves existentes (**81/81 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 28 queda cerrado y fusionado en `main` en `v0.29.0` (`eslint` 0/0, `vitest` 81/81 y `tsc -b && vite build` PWA en verde).



---

## [v0.30.0] - Paso 29.0: Autosuelta Opción A, Felicidad Global y Termostato de Visitantes 50–60 %
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Mejorada la **autosuelta automática (`autoRelease`)** con estrategia **Opción A** ante hábitats llenos (fallback a 2.º hábitat compatible en doble tipo + sustitución del ejemplar más barato no-Shiny/no-Legendario si el nuevo vale más `₽`), reajustada la **Felicidad del Safari (`😊`)** a valores absolutos globales sin penalizar la expansión, y calibrado el **ciclo de visitantes** con un termostato centrado en el **50–60 % de ocupación por hábitat**, cadencia estable y cuenta atrás en vivo `Próximo visitante`.

### 2. Cómo se hizo (Detalle Técnico)
- **Autosuelta Opción A (`src/engine/habitatEngine.ts`):**
  - `enforceAutoReleaseForGroup()` busca primero hueco en `targetHabitatId`, luego en cualquier otro hábitat compatible desbloqueado (priorizando el de menor ocupación) y, si todos están llenos, reemplaza al ocupante más barato en `₽` (protegiendo Shinies y Legendarios) cuando el recién llegado tiene mayor valor de captura.
- **Felicidad global y termostato de visitantes (`src/engine/economyEngine.ts`, `src/engine/constants.ts`):**
  - Nuevo desglose `SatisfactionBreakdown` sobre techos absolutos (`SATISFACTION_HABITATS_CAP = 18`, `SATISFACTION_POPULATION_CAP = 1000`, `SATISFACTION_VARIETY_CAP = 1000`, `SATISFACTION_SPECIALS_CAP = 50`) con curvas `sqrt` para que expandir el Safari siempre sume.
  - `calculateHabitatOccupancyPressure()` y `calculateVisitorOccupancyFactor()` centrados en `VISITOR_TARGET_OCCUPANCY = 0.55` (`0.40× → 1.0× → 5.0×`, `VISITOR_ARRIVAL_BASE_SECONDS = 900`, `MIN_VISITOR_ARRIVAL_SECONDS = 2`), ordenando la ruta del visitante por mayor `%` de ocupación (`fillRatio`) y manteniendo selección uniforme por ejemplar dentro de cada hábitat.
  - Cálculo de `visitorIntervalSeconds` sobre `targetSatisfaction` (eliminando la deriva ascendente mientras converge `state.satisfaction`) y exposición de `nextVisitorInSeconds` en `SafariEconomySnapshot`.
- **UI y Tests (`src/components/SafariHeader.tsx`, `tests/engine/*.test.ts`):**
  - Actualizado el modal `😊` con los nuevos bloques globales y la fila descendente **Próximo visitante**.
  - Añadidos 2 tests unitarios validando la Opción A de autosuelta, la felicidad global no decreciente al expandir y el termostato de ocupación (**83/83 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 29 queda cerrado y fusionado en `main` en `v0.30.0` (`eslint` 0/0, `vitest` 83/83 y `tsc -b && vite build` PWA en verde).




---

## [v0.31.0] - Paso 30.0: Marca de Perfectos (`⭐`/`🌟`), Desempates Deterministas y Tasa Shiny Escalonada
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Añadida la **marca de Pokémon Perfectos** (`6×31` IVs + Naturaleza ★ + Habilidad ★, ignorando Shiny) con **`⭐`** (1 perfecto) y **`🌟`** (2+ perfectos) en Zona de Cría, implementado un **desempate determinista unificado** para empates en el techo genético (`222`/`262`), migrados todos los iconos de **Shiny** a **`✨`** (con **`💫`** para parejas doble-Shiny) y escalonada la probabilidad shiny de cría a **`1/8192` → `1/4096` → `1/2048`**.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor puro (`src/engine/pokemonFactory.ts`, `src/engine/habitatEngine.ts`, `src/engine/constants.ts`, `src/engine/breedingEngine.ts`):**
  - Añadidos `isPerfectPokemon()` (con guarda para `#851 Magearna` sin `bestAbilities` y exclusión de pre-evoluciones ramificadas sin rama) y `comparePokemonQualityDesc()` (`score` → `isPerfectPokemon` → etapa evolutiva → `level` → `uid`), más guarda en `createPokemonInstance()` para especies sin habilidades listadas.
  - Conectado el desempate en `enforceAutoReleaseForGroup()`, `evaluateGroupBreedingAttention()` y `migrateSpeciesConfigsToFinalStage()`.
  - Añadidas `ONE_SHINY_PARENT_CHANCE = 1 / 4096`, `BOTH_SHINY_PARENTS_CHANCE = 1 / 2048` y `getBreedingShinyChance()`.
- **UI (`src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/views/HabitatsView.tsx`, `src/components/HabitatScene.tsx`, `src/components/CaptureScene.tsx`, `src/components/SafariHeader.tsx`, `src/engine/expeditionEngine.ts`):**
  - Tarjetas de Zona de Cría (PC y móvil `< sm`) con `⭐` / `🌟`, `✨` / `💫` y filtro rápido `⭐ Perfectos`.
  - Cabecera de Cría en `SpeciesDetailSheet` con badges `✨ 1× Shiny · 1/4096` y `💫 2× Shiny · 1/2048`, badge `⭐ Perfecto` en ejemplares y ordenación con `comparePokemonQualityDesc`.
  - Unificación global de Shiny a `✨` (y `🔮 Evo` para evoluciones pendientes) evitando colisiones visuales con `★` (Naturaleza/Habilidad).
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts`, `tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - 2 nuevos tests y ampliación de la suite shiny (**85/85 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 30 queda cerrado y fusionado en `main` en `v0.31.0` (`eslint` 0/0, `vitest` 85/85 y `tsc -b && vite build` PWA en verde).


---

## [v0.32.0] - Paso 31.0: Reemplazo en Hábitat Lleno con Fallback Compatible
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Extendida la estrategia **Opción A** de suelta automática (`autoRelease`) para que, cuando todos los hábitats compatibles estén llenos y exista un `targetHabitatId` configurado, el reemplazo del ocupante más barato (protegiendo siempre Shinies y Legendarios) evalúe también los **hábitats compatibles de fallback** (resolviendo pre-evoluciones con menos tipos que su etapa final, como *Charmander* en `Fuego` cuando *Charizard* apunta a `Volador`, así como especies de doble tipo cuyo hábitat destino está lleno de ejemplares más caros).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor puro (`src/engine/habitatEngine.ts`):**
  - En `enforceAutoReleaseForGroup()`, el bloque de sustitución del más barato construye una lista ordenada de hábitats compatibles desbloqueados: primero `config.targetHabitatId` (si es compatible con `displaced.speciesId`) y a continuación el resto de `getCompatibleHabitatIds(displacedSpecies)`, manteniendo intacta la regla de liberación directa cuando `targetHabitatId === null`.
- **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - Añadidos 2 tests deterministas validando el enrutamiento y reemplazo de *Charmander* en `Fuego` (con hueco libre, lleno con ocupante más barato, y bloqueado por Shinies/Legendarios) y el fallback de reemplazo de *Charizard* de `Volador` lleno de ejemplares caros hacia `Fuego` (**87/87 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 31 queda cerrado y fusionado en `main` en `v0.32.0` (`eslint` 0/0, `vitest` 87/87 y `tsc -b && vite build` PWA en verde).



---

## [v0.33.0] - Paso 32.0: Imágenes Oficiales de Tipos Pokémon desde WikiDex
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituidas todas las pastillas CSS y emojis de tipos Pokémon de la interfaz por las **imágenes oficiales descargadas desde WikiDex (`https://www.wikidex.net/wiki/Tipo`)**: los **18 cartuchos rectangulares LPZA** (`150×36` px, variante español de España) en `TypeBadge` y los **18 iconos circulares vectoriales EP (SVG)** en el nuevo componente `TypeIcon`, alojados localmente en `public/types/` (`39,8 KB` totales) con precaché offline automático en la PWA.

### 2. Cómo se hizo (Detalle Técnico)
- **Script de extracción reproducible y assets locales (`scripts/fetch-wikidex-types.mjs`, `public/types/*.png`, `public/types/icons/*.svg`):**
  - Descarga y valida la cabecera PNG (`150×36` px) de los 18 badges `Tipo_*_LPZA.png` (eligiendo explícitamente `lucha` y `bicho` frente a las variantes Hispanoamérica `pelea`/`insecto`) y los 18 iconos `Tipo_*_icono_EP.svg` con nombres ASCII sin tildes (`electrico`, `psiquico`, `dragon`) para máxima compatibilidad en GitHub Pages (`/PKFary/`) y Workbox (`53` entradas en precaché PWA).
- **Componentes y resolución de rutas (`src/utils/typeAssets.ts`, `src/components/TypeBadge.tsx`, `src/components/TypeIcon.tsx`):**
  - Rutas resueltas mediante `import.meta.env.BASE_URL` y estado de fallback por tipo para degradar limpiamente al estilo previo si fallara una carga.
- **Reemplazo completo en vistas (`src/views/HabitatsView.tsx`, `src/components/HabitatScene.tsx`, `src/components/CaptureScene.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
  - Reemplazados todos los `habitat.icon` (panel lateral `2×9`, carrusel móvil, cabecera de hábitat bloqueado, cartel HGSS, pantalla vacía, indicador de hábitat compatible en captura, badge de ubicación y botones `→ [Tipo]` en ficha de especie) y actualizados automáticamente `PcHubView` y `SafariDexView` vía `TypeBadge`.

### 3. Resultado Operativo
- El Paso 32 queda cerrado y fusionado en `main` en `v0.33.0` (`eslint` 0/0, `vitest` 87/87 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.34.0] - Paso 33.0: Desbloqueo de Legendarios tras Completar No-Legendarios por Región
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Restringida la aparición y visibilidad de ubicación de los Pokémon Legendarios/Singulares en expediciones en las **9 regiones** hasta que el jugador haya capturado el **100 % de las especies no-legendarias** de esa región (`146/146` en Kanto, `94` Johto, `125` Hoenn, `93` Sinnoh, `143` Teselia, `66` Kalos, `82` Alola, `101` Galar/Hisui y `108` Paldea), manteniendo `X/total` en la cabecera regional sin revelar en qué zonas se esconden hasta el desbloqueo.

### 2. Cómo se hizo (Detalle Técnico)
- **Progreso de no-legendarios (`src/data/regions.ts`):**
  - Ampliada la interfaz `RegionDexProgress` con `nonLegendaryDiscovered`, `nonLegendaryTotal` y `legendariesUnlocked`, y exportado el helper `areRegionLegendariesUnlocked(regionId, discoveredSpeciesIds)`.
- **Motor de expediciones (`src/engine/expeditionEngine.ts`):**
  - Actualizado `getZoneEncounterPool(zone, discoveredSpeciesIds)` para excluir completamente los Legendarios del pool (`legendaries: []`) mientras `!areRegionLegendariesUnlocked(zone.regionId, discoveredSpeciesIds)`, conservando el pool estático completo cuando se invoca sin `discoveredSpeciesIds`.
  - Actualizado `canStartExpedition()` para rechazar `useLegendaryRadar: true` antes de completar los no-legendarios de la región.
- **Vista sin spoilers de zona (`src/views/ExpeditionView.tsx`):**
  - Conservado `X/total` en la cabecera regional y filtrado `visiblePoolSpecies`, `totalLegendaries` y `radarEnabled` en cada tarjeta de zona para que, mientras `!legendariesUnlocked`, no se muestre el badge `♛`, no aparezca el toggle `✨ Radar Legendario` y los contadores `Vistos / Capturados` y `✓ 100%` solo cuenten especies no-legendarias.
- **Tests (`tests/engine/expeditionEngine.test.ts`, `tests/engine/rebalanceAndEggShop.test.ts`):**
  - Añadido test específico verificando bloqueo con `145/146`, 0 encuentros Legendarios en 200 tiradas, desbloqueo exacto al llegar a `146/146` en Kanto y ausencia de zonas vacías en las 72 zonas (**88/88 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 33 queda cerrado y fusionado en `main` en `v0.34.0` (`eslint` 0/0, `vitest` 88/88 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.35.0] - Paso 34.0: Reescalado Económico Global ×10 y Migración Idempotente
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Reescalada en bloque toda la economía de **PKFary** por un factor **`×10`** (capturas de visitantes, bono por etapa evolutiva, tasa de entrada, saldo inicial, desbloqueos y mejoras de hábitats, las 72 expediciones regionales y precios secundarios de tienda/huerto) para eliminar el colapso por redondeo entero en especies comunes (como *Butterfree* empatando en `5 ₽` desde Nv. 17 hasta Nv. 58) manteniendo intacto el 100 % de las proporciones entre rarezas, junto con una migración automática e idempotente (`economyScale: 10`) para partidas guardadas localmente, importadas por JSON o sincronizadas en Firebase.

### 2. Cómo se hizo (Detalle Técnico)
- **Escala económica `×10` (`src/engine/constants.ts`, `src/engine/economyEngine.ts`, `src/data/regions.ts`, `src/data/expeditions.ts`, `src/data/habitats.ts`, `src/engine/eggShopEngine.ts`, `src/data/recipes.ts`, `src/engine/gardenEngine.ts`):**
  - Definidos `ECONOMY_SCALE = 10` e `INITIAL_MONEY = 1500`; actualizado `BASE_COMMON_FAST_CAPTURE_VALUE` a `16.5` y `evolutionBonus` a `getEvolutionStageIndex(species.id) * ECONOMY_SCALE` (`+0 / +10 / +20 ₽`).
  - Reescalados `VISITOR_ENTRY_FEE_MIN/MAX` (`10 → 200 ₽`), `HABITAT_UNLOCK_COSTS` (`2.000 → 120.000 ₽`), `HABITAT_UPGRADE_COSTS` (`2.500 → 80.000 ₽`), `baseCost` de las 9 regiones (`800 → 12.000 ₽`, con redondeo a múltiplos de `100 ₽` en las 72 zonas) y costes auxiliares de tienda/huerto.
- **Migración idempotente retrocompatible (`src/types/index.ts`, `src/engine/economyEngine.ts`, `src/persistence/localSaveRepository.ts`, `src/store/gameStore.ts`):**
  - Añadido campo opcional `economyScale?: number` en `SaveState` preservando `saveVersion: 1`, inicializado a `10` en `createInitialSaveState()`.
  - Implementada `migrateEconomyScaleToCurrent(state)` e invocada en `GameStore.constructor()`, `importJson()` y `replaceStateFromCloud()` para multiplicar `×10` una sola vez `money`, `recentVisitorCaptures`, `topVisitorCaptures` y `eggShop.offers` en partidas antiguas (`economyScale` ausente o `< 10`).
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts` y suites actualizadas):**
  - Actualizadas las aserciones económicas a `×10`, verificada la progresión estricta de *Butterfree* (`Nv. 17 < Nv. 58 < Nv. 100`) y añadido test específico de idempotencia para `migrateEconomyScaleToCurrent()` (**89/89 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 34 queda cerrado y fusionado en `main` en `v0.35.0` (`eslint` 0/0, `vitest` 89/89 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.35.1] - Hotfix: Recorte Visual de Filtros en Registro de Actividad
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado (Hotfix UI)

### 1. Qué se ha hecho
- Corregido el bug visual del modal **Registro de Actividad** (`📜`) donde la barra de filtros (`Todo`, `Capturas`, `Huevos`, `Evolución`, `Otros`) se recortaba verticalmente y mostraba una barra de scroll vertical no deseada al acumular decenas de eventos.

### 2. Cómo se hizo (Detalle Técnico)
- **Layout Flexbox (`src/components/ActivityLogModal.tsx`):**
  - Añadido `shrink-0` a la cabecera y a la barra de filtros (`overflow-x-auto`) para evitar que Flexbox comprima su altura por debajo de los botones `min-h-11` (`44px`) cuando la lista inferior desborda `max-h-[85dvh]`.
  - Añadido `min-h-0` al contenedor desplazable de eventos (`flex-1 overflow-y-auto`) para garantizar un scroll consistente en escritorio y Safari iOS.

### 3. Resultado Operativo
- Hotfix verificado e integrado en `main` en `v0.35.1` (`eslint` 0/0, `vitest` 89/89 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.36.0] - Paso 35.0: Paridad Económica ×1 en Formas Regionales
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Eliminado el salto económico `×6` que recibían automáticamente las formas regionales en las capturas de visitantes (ej. *Raichu de Alola* valiendo `288 ₽` frente a un *Raichu* equivalente de `63 ₽`), estableciendo un multiplicador económico explícito `×1.0` sobre su tier natural de `growthTier` y BST de etapa base, sin eliminar `isRegionalForm` ni modificar las tasas de captura/huida en hábitats ni expediciones.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor económico (`src/engine/economyEngine.ts`):**
  - Exportada la constante `REGIONAL_FORM_VALUE_MULTIPLIER = 1.0`.
  - Añadida `getSpeciesEconomicRarity(species)` para `getSpeciesBaseCaptureValue(species)` de modo que las 27 formas regionales conserven paridad económica con sus contrapartes normales (incluyendo `uncommon`/`rare` como *Goodra de Hisui* o *Exeggutor de Alola*), manteniendo intactos `Ditto` (`special ×6.0`) y Legendarios (`legendary ×11.0`).
  - Preservada sin cambios `getSpeciesAppearanceRarity(species)` para no alterar la probabilidad de huida ante visitantes en hábitat ni el comportamiento de expediciones.
- **Tests (`tests/engine/economyAndSimulation.test.ts`):**
  - Añadido test de paridad económica y preservación de `isRegionalForm` y rareza de huida (**90/90 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 35 queda cerrado y fusionado en `main` en `v0.36.0` (`eslint` 0/0, `vitest` 90/90 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.37.0] - Paso 36.0: Visitantes por Hábitat Más Lleno y Reporte Detallado por Visitante
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregida la saturación asimétrica de hábitats haciendo que la velocidad de llegada de visitantes venga determinada al 100 % por el **hábitat más lleno** (`maxFillRatio`) y eliminando la rotación forzada tras cada captura para drenar primero las zonas saturadas sin vaciar hábitats con pocos ejemplares; además, se ha sustituido por completo el antiguo Registro de Actividad (`📜`) por un **Reporte de Visitantes (`🎫`)** que detalla por cada visitante cuánto pagó de entrada y capturas, cuántas Safari Balls lanzó y qué Pokémon capturó, cuáles huyeron y cuáles resistieron sin balls.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor económico y simulación (`src/engine/economyEngine.ts`, `src/engine/simulationEngine.ts`):**
  - Actualizado `calculateHabitatOccupancyPressure()` para devolver directamente `maxFillRatio` (evitando que hábitats con `1/6` diluyan la presión de un hábitat saturado `6/6` de `5.0×` a `2.67×`).
  - Eliminada la exclusión forzada `withoutLast` en `processEconomyTick()` para priorizar siempre `populated[0]` (mayor `%` de llenado) en cada encuentro.
  - Añadidos `VisitorEncounterOutcome` (`'caught' | 'fled' | 'out_of_balls'`), `VisitorEncounterRecord` y `VisitorVisitReport`, propagando `visitorReports` en `EconomyTickResult` y `TickResult`.
- **Store y persistencia local (`src/store/gameStore.ts`):**
  - Reemplazado `activityLog` (`pkfary_activity_log_v1`) por `visitorReports` (`pkfary_visitor_reports_v1`, máx. `100` visitas) con `unreadVisitorReportsCount`, `markVisitorReportsRead()` y `clearVisitorReports()`, sin modificar `saveVersion: 1` ni engordar Firestore.
- **UI de Reporte de Visitantes (`src/components/VisitorReportModal.tsx`, `src/components/SafariHeader.tsx`, `src/App.tsx`, eliminación de `src/components/ActivityLogModal.tsx`):**
  - Nuevo modal responsive con KPIs agregados (recaudación entradas/capturas, media de capturas/visita y escapes/sin balls), barra de filtros `shrink-0` (`Todos`, `Con capturas`, `Sin capturas`, `Con fugas`) y tarjetas individuales por visitante con `TypeIcon` por encuentro.
- **Tests (`tests/engine/rebalanceAndEggShop.test.ts`, `tests/engine/economyAndSimulation.test.ts`, `tests/store/gameStore.test.ts`):**
  - Validados el escenario asimétrico `6/6` vs. `1/6`, la coherencia matemática de `visitorReports` y el ciclo de lectura/limpieza en `GameStore` (**90/90 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 36 queda cerrado y fusionado en `main` en `v0.37.0` (`eslint` 0/0, `vitest` 90/90 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.38.0] - Paso 37.0: Cola de Espera para Hábitats, Drenaje por Cola Más Larga y Envío al Cambiar Reproductor
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituida la liberación inmediata de excedentes cuando un hábitat está lleno o aún no existe un área compatible desbloqueada por una **cola de espera en Reserva** (`pendingAutoRelease: true`, máx. `5` por especie) con drenaje automático equitativo por **cola más larga primero** al abrirse/ampliarse un hábitat o quedar plazas libres; además, al **reemplazar un reproductor** con `autoRelease` activo, el ejemplar saliente se envía directamente al hábitat correspondiente (o a la cola de espera) protegiendo siempre a **Ditto** y a **Shinies intocables**.

### 2. Cómo se hizo (Detalle Técnico)
- **Tipos retrocompatibles (`src/types/index.ts`):**
  - Añadido `pendingAutoRelease?: boolean` opcional en `PokemonInstance` sin alterar `saveVersion: 1`.
- **Motor de Hábitats y Simulación (`src/engine/habitatEngine.ts`, `src/engine/simulationEngine.ts`):**
  - Actualizado `enforceAutoReleaseForGroup()` para operar en modo automático cuando `targetHabitatId === null`, ordenar desplazables por valor en `₽` descendente y encolar excedentes no alojados con `pendingAutoRelease: true` hasta `MAX_BACKLOG_PER_GROUP` (`5`), liberando únicamente los sobrantes por encima de `5`.
  - Implementado `drainPendingAutoReleaseToHabitats()` con selección iterativa de la especie con mayor longitud de cola `pendingAutoRelease` (desempate por valor `₽` y calidad), conectado en `unlockHabitat()`, `upgradeHabitat()`, `simulateTick()` (tras capturas de visitantes), `updateSpeciesBreedingConfig()` y movimientos/sueltas desde hábitat.
  - Actualizado `replaceBreederInGroup()` con `forceDisplaceUids` para enviar al reproductor sustituido directo al hábitat/cola cuando `autoRelease` está activo, excluyendo `Ditto` y respetando `isUntouchableInBacklog` (Shinies).
  - Ajustado `getGroupBacklogStats()` (`pendingAutoReleaseCount`) para que ejemplares en cola descartables no bloqueen falsamente `waiting_evolution`.
- **UI y Tests (`src/components/SpeciesDetailSheet.tsx`, `src/views/PcHubView.tsx`, `tests/engine/backlogAndFinalStageGroups.test.ts`, `tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - Añadidos badge `⏳ En espera de hábitat` en tarjetas de Reserva, indicador `⏳ N` en tarjetas de Zona de Cría y actualización del texto del selector `Automático (esperar hábitat compatible)`.
  - Añadidos 3 tests unitarios validando cola llena/drenaje, reemplazo de reproductores (normal, Ditto y Shiny) y desbloqueo de hábitat con 6 especies en cola `5` → `6×4` + `1` de cada en hábitat (**93/93 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 37 queda cerrado y fusionado en `main` en `v0.38.0` (`eslint` 0/0, `vitest` 93/93 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.39.0] - Paso 38.0: Herencia de IVs `2+2+2` con Deriva Simétrica `±5`
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituida la herencia genética de IVs `3+3` + mutación 25 % (`93,75 %` de crías `6×31` con padres perfectos) por un modelo **`2+2+2` con deriva simétrica `±5`** (Opción B), logrando que con padres `6×31` la mayoría de crías sigan saliendo perfectas (`56,25 %`) pero con variabilidad real (`37,5 %` `5×31`, `6,25 %` `4×31`) y un margen mucho más dinámico y simétrico de mejora/empeora al criar desde padres imperfectos.

### 2. Cómo se hizo (Detalle Técnico)
- **Constantes de dominio (`src/engine/constants.ts`):**
  - Reemplazadas `IV_MUTATION_CHANCE` y `IV_MUTATION_POSITIVE_BIAS` por `IV_INHERITED_PER_PARENT = 2`, `IV_VARIATION_CHANCE = 0.5` e `IV_VARIATION_MAX_DELTA = 5`.
- **Motor de Cría (`src/engine/breedingEngine.ts`):**
  - Actualizados `InheritIvsResult` (`variedStats: VariedIvEntry[]`) e `inheritIvs()` para heredar `2` stats exactos de A, `2` de B y resolver los `2` restantes tomando un progenitor base al azar (`50 %` A / `50 %` B) con `50 %` de mantener el valor, `25 %` de mejorar `+1..+5` y `25 %` de empeorar `-1..-5` (acotado en `0..31`), sin tocar `saveVersion: 1`.
- **Tests (`tests/engine/breedingEngine.test.ts`):**
  - Actualizado el test estructural `2+2+2` y añadido test estadístico determinista (`4.000` muestras) validando la distribución `56,25 % / 37,5 % / 6,25 %` con padres `6×31` y la simetría `50/25/25` con padres medios (**94/94 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 38 queda cerrado y fusionado en `main` en `v0.39.0` (`eslint` 0/0, `vitest` 94/94 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.40.0] - Paso 39.0: Paridad `10` Safari Balls y `6` Encuentros en Visitantes y Expediciones
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Unificadas las reglas de captura a **`10` Safari Balls en un máximo de `6` encuentros** tanto para los visitantes del parque Safari como para las **72 expediciones** de las 9 regiones, sincronizando textos de interfaz y pruebas automatizadas sin afectar a `saveVersion: 1`.

### 2. Cómo se hizo (Detalle Técnico)
- **Constantes de dominio (`src/engine/constants.ts`):**
  - Actualizado `VISITOR_SAFARI_BALLS` a `10` y añadidos `VISITOR_MAX_ENCOUNTERS = 6`, `EXPEDITION_SAFARI_BALLS = 10` y `EXPEDITION_ENCOUNTERS_PER_RUN = 6`.
- **Motor de visitantes y catálogo de expediciones (`src/engine/economyEngine.ts`, `src/data/expeditions.ts`):**
  - Incorporada en `processEconomyTick()` la guarda `if (!activeEncounter && visitEncounters.length >= VISITOR_MAX_ENCOUNTERS) break;` para detener la visita al completar `6` encuentros aunque sobren balls, manteniendo la persistencia en un mismo encuentro hasta captura, huida o fin de las `10` balls.
  - Eliminados los overrides manuales de `safariBalls` y `encountersPerRun` en `RAW_ZONES` (`kanto-bosque-verde` `8/5` y 12 zonas finales `12/6`) para garantizar `10/6` en las 72 zonas.
- **UI y Tests (`src/views/HabitatsView.tsx`, `src/components/SafariHeader.tsx`, `tests/engine/rebalanceAndEggShop.test.ts`, `tests/engine/expeditionEngine.test.ts`):**
  - Eliminado el texto literal `"5 Balls"` en `HabitatsView` y actualizado el desglose de Felicidad en `SafariHeader` usando las constantes del motor.
  - Ampliadas las aserciones de Vitest cubriendo corte por `6` encuentros, corte por `10` balls y uniformidad `10/6` en las `72/72` zonas (**94/94 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 39 queda cerrado y fusionado en `main` en `v0.40.0` (`eslint` 0/0, `vitest` 94/94 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.41.0] - Paso 40.0: Nueva Partida (Inicial de Kanto + Ditto), IVs ~100 y Rebalanceo de Costes de Hábitats
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementado el flujo completo de **Nueva Partida** con selector visual de inicial de Kanto (**Bulbasaur**, **Charmander** o **Squirtle** a Nv. 5) + **Ditto** (Nv. 5) protegidos en el PC, desbloqueando exclusivamente el hábitat del tipo elegido (*Bosque Esmeralda*, *Caldera Volcánica* o *Lago Cristalino*) con IVs aleatorios razonables de media `~100`, y rebalanceados los costes de hábitats para priorizar el desbloqueo de las 18 áreas antes de subir niveles.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor y Constantes (`src/engine/constants.ts`, `src/engine/pokemonFactory.ts`, `src/persistence/localSaveRepository.ts`):**
  - Añadidos `KANTO_STARTER_CHOICES`, `STARTER_INITIAL_LEVEL = 5`, `DITTO_SPECIES_ID = 132` y `rollReasonableStarterIvs()` (cada stat en `4..30`, suma total garantizada en `88..112`, media `~100`, nunca `6×31` ni `6×1`).
  - Parametrizado `createInitialSaveState(starterHabitatId?)` preservando retrocompatibilidad con `saveVersion: 1`.
  - Rebalanceados `HABITAT_UNLOCK_COSTS` (`500 → 15.500 ₽`, total `97.250 ₽`) y `HABITAT_UPGRADE_COSTS` (`18.000 → 400.000 ₽`) de modo que incluso el 18.º hábitat sea más barato que mejorar un área de Nv. 1 a Nv. 2.
- **Store y UI (`src/store/gameStore.ts`, `src/components/NewGameStarterModal.tsx`, `src/components/SettingsModal.tsx`, `src/views/HabitatsView.tsx`, `src/App.tsx`):**
  - Añadidos `createStarterSaveState()`, `startNewGame()` y `needsStarterSelection` en `GameStore` (mostrando el selector automáticamente en arranques sin partida local, con acceso directo a Google Sign-In para bajar partidas de la nube sin pisarlas).
  - Sustituido el reinicio directo en `SettingsModal` por **✨ Nueva partida**, que abre `NewGameStarterModal` permitiendo cancelar sin borrar la partida actual hasta confirmar el inicial.
  - Eliminado el hardcodeo `'bicho'` en `HabitatsView` seleccionando dinámicamente el primer hábitat desbloqueado.
- **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`, `tests/store/gameStore.test.ts`, `tests/engine/expeditionEngine.test.ts`, `tests/engine/backlogAndFinalStageGroups.test.ts`):**
  - Añadidos tests de distribución (`4.000` muestras) para `rollReasonableStarterIvs`, verificación de los 3 iniciales + Ditto en `GameStore` y aserción de la regla `HABITAT_UNLOCK_COSTS[last] < HABITAT_UPGRADE_COSTS[0]` (**95/95 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 40 queda cerrado y fusionado en `main` en `v0.41.0` (`eslint` 0/0, `vitest` 95/95 y `tsc -b && vite build` PWA 53 entradas en verde).




---

## [v0.42.0] - Paso 41.0: Orden Personalizable de Hábitats, Desplegable Móvil y Etapa Más Alta en Zona de Cría
* **Fecha:** 2026-12-21
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Añadido orden personalizable de hábitats desbloqueados (con el **orden de compra por defecto**), sustituido el scroll horizontal de hábitats en móvil por un **desplegable vertical** con acceso a reordenación, y actualizada la **Zona de Cría** (`PcHubView` + cabecera de `SpeciesDetailSheet`) para mostrar imagen, nombre, número y tipos de la **etapa evolutiva más alta poseída en Cría/Reserva**, manteniendo búsqueda por toda la línea evolutiva.

### 2. Cómo se hizo (Detalle Técnico)
- **Orden de hábitats (`src/types/index.ts`, `src/persistence/localSaveRepository.ts`, `src/engine/habitatEngine.ts`, `src/store/gameStore.ts`):**
  - Añadido `habitatOrder?: HabitatId[]` en `SaveState` (`saveVersion: 1`, sincronizable en nube), poblado en `createInitialSaveState()` y actualizado al final en `unlockHabitat()`.
  - Implementados `getOrderedUnlockedHabitatIds()`, `getOrderedHabitatIds()` y `moveHabitatOrder(state, habitatId, -1 | 1)` con fallback limpio para partidas legacy.
- **Desplegable móvil y modo `↕️ Ordenar` (`src/views/HabitatsView.tsx`):**
  - En `< lg`, reemplazado el carrusel horizontal por un botón selector compacto + lista desplegable vertical con `TypeIcon`, ocupación/coste, especies compatibles y botones `↑`/`↓` (`≥ 44×44px`) en modo ordenación.
  - En `lg+`, mantenido el panel lateral `2×9` respetando `habitatOrder` con controles `◀`/`▶` en modo ordenación.
- **Etapa evolutiva visible y búsqueda de línea (`src/engine/habitatEngine.ts`, `src/data/speciesCatalog.ts`, `src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
  - Añadido `getDisplaySpeciesForGroup(state, groupId)` contando exclusivamente ejemplares en `breeding`/`pc`/`evaluation` (`location !== 'habitat'`), y `getSearchableSpeciesForGroup(groupId)` para que buscar cualquier etapa (ej. *Charmander*, *Charmeleon* o *Charizard*) encuentre el grupo.
- **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - Añadidos 2 tests unitarios cubriendo orden de compra/reordenación/legacy y resolución de etapa visible + búsqueda de línea (**97/97 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 41 queda cerrado y fusionado en `main` en `v0.42.0` (`eslint` 0/0, `vitest` 97/97 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.43.0] - Paso 42.0: Catálogo Limpio, Tiempos/Rarezas por Etapa Final, Monogénero, Ditto Único y Fixes Rápidos
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregida la inconsistencia raíz de `growthTier` y rarezas por etapa base: tanto los ciclos de cría/incubación como las rarezas de aparición en las 72 expediciones evalúan ahora la **etapa final de la línea evolutiva** con ponderación por especie (`Weedle` común ~4,5× más probable que `Bulbasaur` raro en *Bosque Verde*).
- Desactivadas temporalmente las **27 formas regionales** y las **ramas secundarias** manteniendo intactas las evoluciones lineales cross-gen (`Scyther → Scizor`), corrigiendo `Tranquill → Zoroark` y restaurando `Zorua → Zoroark` (`0` soft-locks en las 9 regiones).
- Implementados géneros exclusivos únicamente en especies monogénero con pareja cruzada (`Nidoking/Nidoqueen`, `Tauros/Miltank`, `Volbeat/Illumise`, `Braviary/Mandibuzz`, `Grimmsnarl/Hatterene`, `Solgaleo/Lunala` y familia `Tyrogue`), evolución automática de `Tyrogue` (`40/40/10/10`) y `Cosmoem` por hora local (`08:00–19:59 Solgaleo ♂` / `20:00–07:59 Lunala ♀`), y blindaje de **Ditto único**.
- Limpieza de UI: eliminadas `★ Naturalezas` en `SafariDexView` y ajustados los hábitats bloqueados en `HabitatsView` para contar únicamente especies pendientes sin ningún hábitat desbloqueado compatible (`urgentSpeciesIds`).

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo (`src/data/speciesCatalog.ts`, `src/types/index.ts`):**
  - Añadido `SpeciesGenderMode`, `DISABLED_SECONDARY_BRANCH_IDS`, `CROSS_SPECIES_BREEDING_PAIRS`, `getLineGrowthTier()`, `getLineMaxFinalBst()` y `areSpeciesCrossBreedable()`, filtrando formas regionales y ramas secundarias sin borrar el extractor.
- **Motor (`src/engine/pokemonFactory.ts`, `src/engine/breedingEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/habitatEngine.ts`, `src/engine/expeditionEngine.ts`, `src/engine/simulationEngine.ts`):**
  - `rollGender()` y `createPokemonInstance()` respetan `genderMode`; `canPairBreed()`, `createEggFromParents()` y `assignPokemonToBreeding()` soportan parejas cruzadas (incluyendo nacimiento `50/50` de contraparte con Ditto).
  - `processLevelingAndEvolutionTick()` incorpora evolución automática de `Tyrogue` y `Cosmoem` con `rng` y `currentHour` inyectables.
  - `getZoneEncounterPool()` excluye a `Ditto` si `#132` ya está descubierto y `assignPokemonToHabitat()`/`releasePokemon()` protegen al Ditto único.
  - `pickEncounterRarityAndSpecies()` pondera cada cubeta por `rarityWeight × list.length` para evitar que un único raro acapare la cubeta entera.
- **UI y Tests (`src/views/SafariDexView.tsx`, `src/views/HabitatsView.tsx`, `tests/`):**
  - Eliminado pie de naturalezas en `SafariDexView`; `HabitatsView` muestra `X pend.` usando `urgentSpeciesIds`.
  - Suite Vitest ampliada a **100/100 tests** en verde (`14/14` archivos).

### 3. Resultado Operativo
- El Paso 42 queda cerrado y fusionado en `main` en `v0.43.0` (`eslint` 0/0, `vitest` 100/100 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.44.0] - Paso 43.0: Popups de Progreso Offline (`≥ 1 h`) y Expediciones con Modal
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Eliminado el banner superior intrusivo de progreso offline (`dt ≥ 60 s`) y sustituido por un **modal dedicado (`OfflineSummaryModal`)** que solo aparece tras ausencias de **`≥ 1 hora` (`3600 s`)**, mostrando desglose completo de ingresos (entradas vs. capturas), `PE`, visitantes, capturas, huevos, eclosiones, evoluciones y destacados de Shinies/Perfectos.
- Rediseñada la vista de **Expediciones (`ExpeditionView`)** a tarjetas ultra-compactas de 2 líneas optimizadas para iOS (sin barra de progreso, sin tipos ni niveles para mantener la sorpresa) y añadido un **modal de detalle (`ExpeditionDetailModal`)** montado en la raíz de `App.tsx` con fauna agrupada por rareza real (cero spoilers con `? Desconocido`), etiqueta `✓ Capturado (único)` para Ditto, modo solo lectura en regiones bloqueadas (`🔒`), Radar Legendario (`10 PE`) y botones `🎟️ Pase gratis` / `Pagar X ₽`.

### 2. Cómo se hizo (Detalle Técnico)
- **Store (`src/store/gameStore.ts`):** Exportada constante `OFFLINE_SUMMARY_MIN_SECONDS = 3600` aplicada en `constructor`, `tickLive`, `handleVisibilityResume` y `replaceStateFromCloud`, y ampliado `OfflineSummary` con `capturesMoneyEarned`, `hatchedShiniesCount` y `hatchedPerfectsCount` calculados mediante `isPerfectPokemon()`.
- **Modales y Navegación (`src/components/OfflineSummaryModal.tsx`, `src/components/ExpeditionDetailModal.tsx`, `src/views/ExpeditionView.tsx`, `src/App.tsx`):**
  - Ambos modales montados en el nivel raíz de `App.tsx` (fuera de `<main>` y `space-y-4`) con `data-focus-scope="modal"`, `shrink-0` / `min-h-0` y cierre/bloqueo integrado con `Gamepad API` (`B`, `LB/RB`, `X`).
  - Eliminados `TypeIcon` y rangos de nivel tanto de las tarjetas compactas como de la cabecera de `ExpeditionDetailModal`.
  - Mantenido `💞 Buscar pareja` directo en 1 clic desde `SpeciesDetailSheet` sin duplicar controles en el modal de expediciones.
- **Tests (`tests/store/gameStore.test.ts`):** Ampliada la suite a **101/101 tests Vitest** verificando que `< 3600 s` simula progreso sin abrir modal y `≥ 3600 s` genera `OfflineSummary` completo tanto en local como tras `replaceStateFromCloud`.

### 3. Resultado Operativo
- El Paso 43 queda cerrado y fusionado en `main` en `v0.44.0` (`eslint` 0/0, `vitest` 101/101 y `tsc -b && vite build` PWA 53 entradas en verde).



---

## [v0.45.0] - Paso 44.0: Zona de Cría e Incubadoras por Hábitat, Afinidad, Eevee por Entorno y Rediseño UX (`saveVersion: 2`)
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Refactorizada la cría e incubación hacia un sistema de **Zonas de Cría e Incubadoras independientes por hábitat** (arranque en Nv. 1 con `1` Zona de Cría y `2` Incubadoras, ampliables con topes `Nv. 1→10` hasta `12` zonas y `24` incubadoras siempre más baratas que la siguiente mejora de hábitat), con salto limpio a **`saveVersion: 2`** descartando partidas legacy `< 2` en local, JSON y nube.
- Implementada la **Fase de Afinidad en 3 etapas (`60 %` Afinidad / `40 %` Cría = `½` Incubación)**: las parejas naturales consolidan afinidad tras su primer huevo (manteniendo `2` incubadoras al `100 %` de uso continuo sin tiempos muertos), mientras **Ditto** recorre siempre el ciclo completo (`100 %`).
- Movida la ganancia de **XP exclusivamente a hábitats y zonas/colas de cría** (`0× XP` en PC general), implementada la **espera automática de evolución en doble tipo** y creado el **motor genérico de evolución por hábitat (`HABITAT_EVOLUTION_RULES`)** estrenado con `Eevee` (y preparado para el Paso 47) con indicador sin spoilers (`Evoluciona aquí → ?`).
- Integrado el apartado visual **`🧬 Zonas de Cría`** dentro de cada hábitat (`HabitatsView`) con incubadoras arriba, listado de zonas abajo (manteniendo la lista de compatibles en PC en la vista Safari) y **canvas compacto `480×160`** al abrir una zona ocupada con valla vertical separando `1/4` pareja vs `3/4` cola de hasta 5 Pokémon, slots fijos `♂`/`♀` con silueta, rejilla de 6 IVs, `💞 Buscar pareja` arriba, popup `⚙️ Opciones` de autosuelta sin selector de hábitat, marca `🟣 Ditto único` + aviso de pareja natural disponible, y avisos globales de último género / locales de mejor reproductor.

### 2. Cómo se hizo (Detalle Técnico)
- **Esquema y Persistencia (`src/types/index.ts`, `src/engine/constants.ts`, `src/persistence/localSaveRepository.ts`, `src/persistence/cloudSaveRepository.ts`):**
  - Añadido `BreedingZoneState`, `HabitatState.breedingZones?`/`incubatorCount?`, `PokemonInstance.breedingZoneId?` y `Egg.habitatId?`/`breedingZoneId?`.
  - Elevado `CURRENT_SAVE_VERSION = 2` (`pkfary_save_v2`); snapshots `< 2` se rechazan en `importSaveJson` y se ignoran en `FirebaseCloudSaveRepository.pull()` / `compareLocalAndRemoteSave()` sin necesidad de modificar `firestore.rules` (que ya permitía `1..100`).
- **Motor Puro (`src/engine/breedingZoneEngine.ts`, `breedingEngine.ts`, `incubationEngine.ts`, `evolutionEngine.ts`, `habitatEngine.ts`, `src/store/gameStore.ts`):**
  - Creado módulo puro `breedingZoneEngine.ts` con compras de plazas/incubadoras, asignación/vaciado/reemplazo de zonas, autosuelta local dirigida al propio hábitat con espera automática en doble tipo, `getHabitatEvolutionTarget`/`getHabitatEvolutionPreview`, y `evaluateBreedingZoneStatus` (evaluando mejoras estrictamente en la cola de esa zona).
  - `processBreedingTick` aplica Afinidad `60/40` por zona y pausa por incubadoras llenas del hábitat; `processIncubationTick` enruta crías a la cola de su zona de origen; `processLevelingAndEvolutionTick` aplica `PC_XP_RATE_FACTOR = 0` y resuelve `HABITAT_EVOLUTION_RULES`.
- **UI y Tests (`src/components/BreedingZoneScene.tsx`, `BreedingZoneDetail.tsx`, `HabitatBreedingPanel.tsx`, `src/views/HabitatsView.tsx`, `PcHubView.tsx`, `src/App.tsx`, `tests/engine/breedingZonesV2.test.ts`):**
  - Un único canvas ligero `480×160` montado solo al inspeccionar una zona concreta (rendimiento óptimo en iOS Safari).
  - Suite Vitest ampliada a **107/107 tests** en verde (`15/15` archivos).

### 3. Resultado Operativo
- El Paso 44 queda cerrado y fusionado en `main` en `v0.45.0` (`eslint` 0/0, `vitest` 107/107 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.46.0] - Paso 45.0: 6 Hábitats Artísticos Faltantes (SoulSilver)
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituidas las 6 variantes espejadas/recoloreadas de hábitat (`hielo`, `fantasma`, `siniestro`, `acero`, `hada` y `dragon`) por **6 mapas pixel-art SoulSilver 100 % originales (`768×384` WebP)** en `public/habitats/`, completando **`18/18` biomas únicos** con claros centrales amplios preparados para los Pasos 46 y 48.
- Calibradas las **6 máscaras de colisión exactas `24×12`** en `src/data/habitatCollisions.ts` sobre rejillas visuales superpuestas (eliminando el helper `mirrorMask()`), añadido *cache-buster* PWA (`?v=2` + `pkfary-habitats-hgss-v2`) para forzar la actualización en iOS Safari, y creada suite automatizada de integridad binaria y conectividad BFS.

### 2. Cómo se hizo (Detalle Técnico)
- **Assets SoulSilver (`public/habitats/*.webp`):** Generados 6 biomas propios (`hielo` `74,1 KB`, `fantasma` `56,0 KB`, `siniestro` `56,2 KB`, `acero` `72,8 KB`, `hada` `78,6 KB`, `dragon` `64,1 KB`) recortados en proporción `2:1` exacta (`768×384`) sin deformación.
- **Colisiones (`src/data/habitatCollisions.ts`):** Sustituidas las 6 llamadas a `mirrorMask(...)` por matrices `24×12` propias trazadas sobre rejilla visual, manteniendo bordes y obstáculos sólidos (`'0'`) y una única componente conexa caminable (`'1'`).
- **Invalidación Caché PWA (`src/utils/sprites.ts`, `vite.config.ts`):** Exportado `HABITAT_BACKDROP_VERSION = 2` en `getHabitatBackdropUrl()` (`?v=2`) y actualizada la regla `CacheFirst` en `vite.config.ts` (`cacheName: 'pkfary-habitats-hgss-v2'`, regex `/\/habitats\/[a-z]+\.(?:webp|png)(?:\?.*)?$/i`) preservando `globIgnores: ['**/habitats/**']`.
- **Tests (`tests/data/habitatAssets.test.ts`):** 3 nuevos tests verificando los `18/18` archivos `.webp` (cabecera WebP, dimensiones exactas `768×384`, SHA-256 únicos), conectividad BFS de las 18 máscaras y URL versionada (**110/110 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 45 queda cerrado y fusionado en `main` en `v0.46.0` (`eslint` 0/0, `vitest` 110/110 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.47.0] - Paso 46.0: Escalado Denso de Visibles `6→40` (iOS), Caché LRU, Limpieza del Visor PC y Auto-liberación de Zonas de Cría
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Implementado el **escalado denso de Pokémon visibles por nivel de hábitat (`6 → 40`)** con distribución inicial espaciada sin apilamientos y **caché LRU (`LruCache`)** en `spriteImageCache` (`140` hojas) y `backdropImageCache` (`6` mapas) para estabilidad de memoria en iOS Safari PWA.
- Descartadas las capas procedurales de valla/sombreado y el zoom progresivo sobre los mapas SoulSilver por resultar artificiales, posponiendo las áreas visuales por nivel como *Nice to Have* (**Paso 50.0**) al final del plan.
- Corregido el bug heredado del **PC (`SpeciesDetailSheet` y `PcHubView`)**, eliminando toda la UI de cría global legacy (`speciesConfigs`, `assignToBreeding`, `replaceBreeder`) para dejar el PC como **visor puro** con selectores **`🧬 Enviar a Cría`** (hábitats y Zonas de Cría compatibles indicando slots libres de Pareja/Cola y soporte especial para Ditto), **`🌿 Soltar en hábitat`** (hábitats compatibles con plazas libres + aviso de último ejemplar/género) y rescate directo **`A PC`** / reubicación de ejemplares alojados en Zonas de Cría.
- Corregido el bloqueo de Zonas de Cría vacías: al retirar o mover el último Pokémon de una Zona de Cría (`0/2` pareja y `0/5` cola, sin huevos activos de esa zona), su `groupId` se resetea automáticamente a `null` quedando libre de inmediato.

### 2. Cómo se hizo (Detalle Técnico)
- **Caché LRU y Escalado `6 → 40` (`src/utils/lruCache.ts`, `src/utils/habitatShowcase.ts`, `src/components/HabitatScene.tsx`, `src/views/HabitatsView.tsx`):**
  - `LruCache<K, V>` en `O(1)` con callback `onEvict` que limpia `onload`/`onerror`/`src` al desalojar texturas antiguas.
  - `getMaxVisibleHabitatPokemon(level, capacity)` (`[6, 10, 14, 18, 22, 26, 30, 34, 37, 40]`) y `pickSpacedSpawnTiles()` (muestreo determinista *farthest-point*) para repartir hasta `40` Pokémon uniformemente en `640×320` a escala `1:1`.
- **Motor de Destinos PC y Auto-liberación de Zonas (`src/engine/breedingZoneEngine.ts`, `src/engine/habitatEngine.ts`):**
  - Añadidos `getBreedingTargetsForPokemon()` y `getGroupActiveBreedingZones()` (cubriendo especies normales, pre-evoluciones, evolución por entorno y Ditto en zonas ocupadas).
  - Actualizados `detachPokemonFromContainers()` y `detachPokemonFromAllZonesAndHabitats()` para resetear `groupId: null` cuando la zona queda vacía (`0/2` y `0/5`) sin huevos propios en incubación.
- **Limpieza de PC (`src/components/SpeciesDetailSheet.tsx`, `src/views/PcHubView.tsx`):**
  - Eliminada toda referencia a la cría global legacy; añadidas secciones `En PC`, `🧬 En Zonas de Cría` (con rescate `A PC` y reubicación) y acordeón colapsado `En hábitats`.
- **Tests (`tests/utils/habitatShowcase.test.ts`, `tests/utils/habitatProgressionAndLru.test.ts`):**
  - Suite ampliada a **114/114 tests Vitest** en verde (`17/17` archivos).

### 3. Resultado Operativo
- El Paso 46 queda cerrado y fusionado en `main` en `v0.47.0` (`eslint` 0/0, `vitest` 114/114 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.48.0] - Paso 47.0: Tienda de Objetos Permanentes, Slot por Zona de Cría y SafariDex en PC
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Reubicado **`SafariDex`** como sub-pestaña dentro de **`PC`** (`📦 Almacén PC` / `📖 SafariDex`) incorporando una **guía evolutiva sin spoilers** por especie (nivel, hábitat/entorno, objeto, hora, género/aleatorio), liberando la 4.ª pestaña principal para la nueva **`🏪 Tienda`**.
- Creada la **Tienda de Objetos Permanentes por Unidades (`1 unidad = 1 Zona de Cría` a la vez, no consumibles)** con **7 Objetos Evolutivos** (`₽`, todos disponibles y equipables listos para las ramas del Paso 48) y **5 Objetos Especiales de Cría/Entrenamiento** (`₽ + PE`, activos de inmediato: *Piedra Eterna*, *Huevo Suerte*, *Campana Alivio*, *Amuleto Oval* y *Lazo Destino*).
- Añadido el **slot individual de objeto por Zona de Cría** (`BreedingZoneState.equippedItemId?`), motor genérico `ITEM_EVOLUTION_RULES` con prioridad explícita `objeto > hábitat > lineal`, devolución automática al inventario al retirar/cambiar objeto o vaciar la zona, y herramienta de pruebas locales (`+100.000 ₽` / `+100 PE`) en `SettingsModal.tsx` exclusivamente bajo `import.meta.env.DEV`.
- Intercambiados en `PLAN_DE_ACCION.md` los antiguos Pasos 48 y 49 para priorizar la reactivación de formas regionales y ramas evolutivas en el nuevo **Paso 48.0**.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo y Esquema (`src/data/items.ts`, `src/types/index.ts`, `src/engine/constants.ts`):**
  - Añadidos `BreedingZoneItemId`, `SaveState.ownedZoneItems?` (con fallback retrocompatible a `unlockedItems?`) y `BreedingZoneState.equippedItemId?` manteniendo `saveVersion: 2`.
  - Definidos `BREEDING_SHOP_ITEMS`, `ITEM_EVOLUTION_RULES` y multiplicadores de objetos especiales (`LUCKY_EGG_XP_MULTIPLIER = 2`, `SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER = 1.5`, `OVAL_CHARM_INCUBATION_FACTOR = 0.75`, `DESTINY_KNOT_EXTRA_INHERITED_IVS = 1`).
- **Motor Puro (`src/engine/shopEngine.ts`, `breedingEngine.ts`, `evolutionEngine.ts`, `breedingZoneEngine.ts`, `habitatEngine.ts`):**
  - `shopEngine.ts`: compra por unidades a precio fijo (`buyShopItem`), cálculo derivado en vivo `getEquippedItemCount`/`getAvailableItemCount` (fuente única de verdad sin desincronizaciones) y `setBreedingZoneEquippedItem` validando stock libre.
  - Limpieza automática de `equippedItemId: null` al vaciar una Zona de Cría en `detachPokemonFromAllZonesAndHabitats`, `clearBreedingZone` y `detachPokemonFromContainers`.
  - Efectos de objetos especiales integrados en `processLevelingAndEvolutionTick` (`2× XP` con Huevo Suerte), `processBreedingTick` (`×1,5` con Campana Alivio) y `createEggFromParents` (Piedra Eterna `50/50`, Lazo Destino `5 IVs + 1 variable`, Amuleto Oval `-25 %` incubación), más `getSpeciesEvolutionGuide()` y `getZoneEvolutionPreview()`.
- **UI y Tests (`src/input/types.ts`, `src/components/NavBar.tsx`, `src/App.tsx`, `src/views/ShopView.tsx`, `src/views/SafariDexView.tsx`, `src/components/BreedingZoneDetail.tsx`, `src/components/HabitatBreedingPanel.tsx`, `src/components/SettingsModal.tsx`, `src/store/gameStore.ts`, `tests/engine/shopAndZoneItems.test.ts`):**
  - Suite Vitest ampliada a **119/119 tests** en verde (`18/18` archivos).

### 3. Resultado Operativo
- El Paso 47 queda cerrado y fusionado en `main` en `v0.48.0` (`eslint` 0/0, `vitest` 119/119 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.49.0] - Paso 48.0: Formas Regionales, Ramas Evolutivas, 2 Slots por Zona y Variante A
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Reactivadas las **27 formas regionales** y las **16 ramas secundarias** en el catálogo maestro (`1.052/1.052` especies activas y alcanzables región a región sin soft-locks), manteniendo paridad económica `×1` en formas regionales (`REGIONAL_FORM_VALUE_MULTIPLIER = 1.0`).
- Ampliada la Tienda permanente a **19 objetos evolutivos** (las **10 piedras clásicas**, `Cordón Unión` y todas las ramas específicas incluyendo `Revest. Metálico`, `Manzana Ácida` y `Armadura Auspiciosa`) + los **5 objetos especiales**, y actualizadas todas las Zonas de Cría a **2 slots independientes (`Slot Evolutivo` + `Slot Especial`)** para evitar cualquier conflicto entre piedras evolutivas y objetos de cría (`Lazo Destino`, `Huevo Suerte`, `Campana Alivio`, etc.).
- Añadido un **aviso inteligente** al configurar *«Esperar última etapa evolutiva»* (`autoReleaseFinalStageOnly`) cuando la línea requiere un objeto evolutivo que no está equipado en el Slot Evolutivo (p. ej. `Growlithe → Arcanine` sin `Piedra Fuego`).
- Implantada la **Variante A de único género con parejas cruzadas** (`Gallade ♂ ↔ Gardevoir ♀`, `Glalie ♂ ↔ Froslass ♀`, `Huntail ♂ ↔ Gorebyss ♀`, `Mothim ♂ ↔ Wormadam ♀` y `Braviary de Hisui ♂ ↔ Mandibuzz ♀`), reglas combinadas **Objeto + Hábitat** (`Pikachu + Piedratrueno en Psíquico → Raichu de Alola`, `Exeggcute + Piedra Hoja en Dragón → Exeggutor de Alola`, `Petilil + Piedra Solar en Lucha → Lilligant de Hisui`) con guía sin spoilers en `SafariDex`, evoluciones regionales/ambientales por hábitat (`Cubone`, `Koffing`, `Quilava`, `Dewott`, `Rufflet`, `Goomy`, `Dartrix`, `Nincada → Shedinja`, `Wurmple → Cascoon`), botón dev `+⚡ Pikachu Nv. 30` y corrección de cuenta atrás `/ 1,5` para `Campana Alivio`.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo y Géneros (`src/data/speciesCatalog.ts`, `src/types/index.ts`, `src/data/items.ts`):**
  - Vacío `DISABLED_SECONDARY_BRANCH_IDS` y eliminado el filtrado de `isRegionalForm`; actualizados `MALE_ONLY_SPECIES_IDS`, `FEMALE_ONLY_SPECIES_IDS`, `CROSS_SPECIES_BREEDING_PAIRS` y `areSpeciesCrossBreedable` (usando `.some()` para soportar `Braviary` y `Braviary de Hisui` con `Mandibuzz`).
  - Añadidos `equippedEvolutionItemId?` y `equippedSpecialItemId?` en `BreedingZoneState` (con fallback retrocompatible a `equippedItemId` legacy) y helpers `isEvolutionShopItemId`/`isSpecialBreedingItemId`.
- **Motor Evolutivo, 2 Slots y Aviso (`src/engine/constants.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/shopEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/breedingEngine.ts`, `src/engine/habitatEngine.ts`):**
  - `ItemEvolutionRule` soporta `requiredHabitatId?` y entradas múltiples por objeto (`ItemEvolutionRuleEntry`), resolviendo en `processLevelingAndEvolutionTick` por prioridad estricta: **Objeto (+ hábitat/género) > Especiales (`Tyrogue`/`Cosmoem`/`Clamperl`/`Burmy`) > Hábitat > Por defecto (no bloqueada por objeto/hábitat y compatible en género)**, evitando falsos `pendingEvolution` y colisiones de nivel (`Slowpoke` Nv. 36→37, `Poliwhirl` Nv. 30→36).
  - Corregida la actualización de `zone.groupId` en cadenas de 3 etapas (`isUnbranchedPreEvoGroup(zone.groupId)` + `resolveSingleFinalStageId`), añadido `getZoneMissingEvolutionItemWarning()`, y dividido `secondsRemaining` entre `SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER` (`1,5`) en `evaluateBreedingZoneStatus()`.
- **UI y Tests (`src/components/BreedingZoneDetail.tsx`, `src/components/HabitatBreedingPanel.tsx`, `src/views/ShopView.tsx`, `src/components/SettingsModal.tsx`, `src/store/gameStore.ts`, `tests/`):**
  - Doble selector `Slot Evolutivo` + `Slot Especial` en `BreedingZoneDetail`, badges diferenciados en `HabitatBreedingPanel`, aviso ámbar en popup de opciones y detalle de zona, y suite Vitest ampliada a **121/121 tests** en verde (`18/18` archivos).

### 3. Resultado Operativo
- El Paso 48 queda cerrado y fusionado en `main` en `v0.49.0` (`eslint` 0/0, `vitest` 121/121 y `tsc -b && vite build` PWA 53 entradas en verde).


---

## [v0.50.0] - Paso 49.0: Tienda con Subpestañas, Sprites ChirlGold, Cero Spoilers y Mochila Interactiva
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Extraídos los **24 sprites pixel-art `24×24`** oficiales de todos los objetos de la Tienda (19 evolutivos + 5 especiales) directamente desde `Pokemon ChirlGold.nds` (`a/0/1/8`, `11,6 KB` totales precacheados en la PWA), reemplazando los emojis por `ItemIcon` en Tienda, Mochila, selectores de slots y tarjetas de Zonas de Cría para mantener 100 % la estética sprite.
- Reorganizada la **`🏪 Tienda`** en **3 subpestañas** (`💠 Evolutivos` abierta siempre por defecto, `✨ Especiales` y `🎒 Mochila`) y eliminados todos los spoilers de especies y combinaciones de hábitat en `shortEffect` y `description` de los 19 objetos evolutivos.
- Implementada la **`🎒 Mochila`** con los objetos poseídos (`owned > 0`), mostrando `×total`, `libres` y `equipados`, un **desplegable por objeto equipado** listando exactamente en qué Hábitat, `Zona #X` y especie se encuentra, y **salto directo a esa Zona de Cría** al pulsar una fila para poder revisarla y retirar el objeto.

### 2. Cómo se hizo (Detalle Técnico)
- **Sprites pixel-art ChirlGold (`scripts/extract-items.py`, `public/items/*.png`, `src/utils/itemAssets.ts`, `src/components/ItemIcon.tsx`):**
  - Decodificación NCGR (`RAHC`, 4bpp `4×4` tiles recortados a `24×24`) + NCLR (`TTLP`, índice `0` transparente): los 15 objetos clásicos se resuelven por `sItemArchiveIDs` en `arm9` (`0x10019C`, 1-indexado) y los 9 añadidos de Gen 5–9 (`id ≥ 537`) mediante la fórmula secuencial exacta `icon = 807 + (id - 537) * 2`, `pal = icon + 1`.
  - Componente `ItemIcon` con `image-rendering: pixelated` y fallback seguro al emoji, integrado en `ShopView`, `BreedingZoneDetail` y `HabitatBreedingPanel`.
- **Cero spoilers y motor de Mochila (`src/data/items.ts`, `src/engine/shopEngine.ts`, `tests/engine/shopAndZoneItems.test.ts`):**
  - Reescritura sin spoilers de los 19 objetos evolutivos y añadido `getItemEquippedLocations(state, itemId)` respetando `getOrderedHabitatIds(state)`.
  - Test automático en Vitest que valida cero menciones a especies de `SPECIES_LIST` en objetos evolutivos, validez PNG `24×24` de los 24 ficheros en `public/items/` y exactitud de `getItemEquippedLocations`.
- **Subpestañas y salto directo (`src/views/ShopView.tsx`, `src/App.tsx`, `src/views/HabitatsView.tsx`, `src/components/HabitatBreedingPanel.tsx`):**
  - Estado `pendingBreedingTarget` en `App.tsx` consumido al montar `HabitatsView` para abrir directamente el hábitat, subvista `'breeding'` y `selectedZoneId` exactos (reseteando limpiamente al volver o cambiar de hábitat).

### 3. Resultado Operativo
- El Paso 49 queda cerrado y fusionado en `main` en `v0.50.0` (`eslint` 0/0, `vitest` 122/122 y `tsc -b && vite build` PWA 77 entradas en verde).


---

## [v0.50.1] - Ajuste de Cría: Afinidad Activa con Incubadoras o Cola Llenas
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (iteración sobre `v0.50.0`)

### 1. Qué se ha hecho
- Desacoplado el avance de la **fase de Afinidad (`60 %`)** respecto a las pausas de puesta de huevo (`incubators_full`, `backlog_full`, `untouchables_full`, `waiting_evolution`): ahora una pareja nueva sigue construyendo su relación aunque no haya huecos libres en las incubadoras del hábitat (o la cola esté llena), pausándose únicamente la fase de puesta de huevo (`40 %`).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor (`src/engine/breedingEngine.ts`, `src/engine/breedingZoneEngine.ts`):**
  - `processBreedingTick()` permite avanzar `breedingProgress` hasta `affinityDuration` (`60 %`) durante pausas de puesta de huevo (respetando `Campana Alivio`). Al completar afinidad, las parejas naturales consolidan de inmediato `affinityEstablished = true` y reinician `breedingProgress = 0` listas para **Cría rápida (`40 %`)** en cuanto se libere un hueco; las parejas con Ditto avanzan hasta `affinityDuration` sin consolidar afinidad permanente.
  - `evaluateBreedingZoneStatus()` mantiene `phase = 'affinity'` (barra rosa, etapas `1/3 → 3/3` y cuenta atrás hasta fin de afinidad) mientras falte afinidad aunque exista `pauseReason`.
- **UI y Tests (`src/components/BreedingZoneDetail.tsx`, `src/components/HabitatBreedingPanel.tsx`, `tests/engine/breedingZonesV2.test.ts`):**
  - Añadidos avisos/badges informativos (`🥚 Puesta en espera`, `❤️ Afinidad completada · 🥚 Pausado: ...`) y test determinista en Vitest (**123/123 tests** en verde).

### 3. Resultado Operativo
- Ajuste fusionado en `main` en `v0.50.1` (`eslint` 0/0, `vitest` 123/123 y `tsc -b && vite build` PWA 77 entradas en verde).


---

## [v0.51.0] - Paso 50.0: Autosustitución de Padres, Control de Mejores en Cola y Alertas `⚠️` en Cascada
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Añadido el toggle **`Autosustituir padres por mejores 🔄`** (`autoReplaceBreeders`) dentro de `⚙️ Opciones de Zona de Cría`: cuando una cría en etapa final de la cola supera al progenitor actual del mismo género (o aparece pareja natural frente a Ditto), lo sustituye automáticamente (asumiendo el reinicio de afinidad) y envía al progenitor anterior al hábitat (protegiendo siempre a Ditto único y a Shinies intocables hacia el PC).
- Implementada la regla de **mejor candidato pendiente por género** cuando `autoReplaceBreeders` y `autoRelease` están activos: la cola conserva únicamente el mejor pre-evolucionado de cada género (`1 ♂`, `1 ♀` o `1` sin género), liberando al hábitat cualquier candidato inferior del mismo género (ej. `+3` desplazado por `+4`).
- Añadido el toggle **`Guardar mejores en cola`** (`autoReleaseKeepUpgrades`, por defecto `true`) para permitir zonas de producción pura donde todas las crías no-intocables salen al hábitat.
- Implantada la **cascada visual de alertas `⚠️`** en los 3 niveles solicitados (`🌿 Hábitats` en `NavBar` → listado de hábitats en panel `2×9` PC y desplegable móvil → botón `🧬 Zonas de Cría` y tarjeta concreta de zona) con alto contraste (`bg-slate-950` + borde ámbar), retirado el contador legacy obsoleto de `📦 PC` y restaurado el botón `⏩ +2 horas` (`devFastForwardSeconds(7200)`) en el panel solo-dev de Ajustes.

### 2. Cómo se hizo (Detalle Técnico)
- **Esquema y Motor (`src/types/index.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/incubationEngine.ts`, `src/engine/evolutionEngine.ts`):**
  - Añadidos `autoReleaseKeepUpgrades?: boolean` y `autoReplaceBreeders?: boolean` en `BreedingZoneState` (100 % retrocompatible con `saveVersion: 2`).
  - Añadidos `trySendPokemonToHabitatDirectly()`, `applyAutoReplaceBreedersForZone()`, `getHabitatBreedingAttentionCount()` y `getTotalBreedingAttentionCount()`, ejecutando `applyAutoReplaceBreedersForZone` antes que `enforceAutoReleaseForBreedingZone` al activar la opción, eclosionar un huevo o evolucionar un miembro de la cola, e incluyendo `missingEvolutionItem` y `pendingEvolution` en `needsAttention`.
- **Store, UI y Tests (`src/store/gameStore.ts`, `src/components/BreedingZoneDetail.tsx`, `src/components/HabitatBreedingPanel.tsx`, `src/views/HabitatsView.tsx`, `src/components/NavBar.tsx`, `src/App.tsx`, `src/components/SettingsModal.tsx`, `tests/engine/breedingZonesV2.test.ts`):**
  - Eliminado `evaluationBadge`/`countGroupsNeedingAttention` de `NavBar` y `App.tsx`, añadidos badges `⚠️` de alto contraste y 3 nuevos tests deterministas en Vitest (**126/126 tests** en verde).

### 3. Resultado Operativo
- El Paso 50 queda cerrado y fusionado en `main` en `v0.51.0` (`eslint` 0/0, `vitest` 126/126 y `tsc -b && vite build` PWA 77 entradas en verde).


---

## [v0.51.1] - Ajuste de Ditto Único: Exclusión en Hábitat Normal, Ficha PC y Expediciones
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (iteración sobre `v0.51.0`)

### 1. Qué se ha hecho
- Retirado **Ditto (`#132`)** de la lista *Disponibles compatibles* del Hábitat Normal, del conteo de especies compatibles/urgentes de hábitats bloqueados y de los botones no aplicables (`🌿 Soltar en hábitat` y `Liberar`) en su ficha de PC.
- Eliminado **Ditto (`#132`)** definitivamente de los pools de expediciones (*Torre Pokémon y Mansión* y *Cueva Celeste*) y marcado como no capturable en estado salvaje, al entregarse siempre al iniciar nueva partida.

### 2. Cómo se hizo (Detalle Técnico)
- **Hábitats y PC (`src/views/HabitatsView.tsx`, `src/engine/habitatEngine.ts`, `src/components/SpeciesDetailSheet.tsx`):**
  - Filtrado `!getSpeciesById(p.speciesId)?.isDitto` en `compatibleAvailable` y en `getLockedHabitatCompatibleStats()` (sin alterar `isSpeciesCompatibleWithHabitat()`, usada también por Zonas de Cría).
  - Ocultados los botones `🌿 Soltar en hábitat` y `Liberar` cuando `sp.isDitto` es `true`, manteniendo `🧬 Enviar a Cría` y `A PC`.
- **Expediciones y Tests (`src/data/expeditions.ts`, `src/engine/expeditionEngine.ts`, `tests/engine/expeditionEngine.test.ts`):**
  - Eliminado `132` de `kanto-torre-mansion` y `kanto-cueva-celeste`, `isWildEligibleInOwnRegion()` devuelve `false` para Ditto y `getStaticBaseZonePool()` lo excluye defensivamente.
  - Actualizado el test de cierre de 1.052 especies (sembrando `DITTO_SPECIES_ID` como especie inicial regalada) y la batería de Ditto único (**126/126 tests Vitest** en verde).

### 3. Resultado Operativo
- Ajuste cerrado en `main` en `v0.51.1` (`eslint` 0/0, `vitest` 126/126 y `tsc -b && vite build` PWA 77 entradas en verde).


---

## [v0.51.2] - Ajuste de Zona de Cría: Movimientos Directos a Cola, Hábitat y Otra Zona sin PC
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (iteración sobre `v0.51.1`)

### 1. Qué se ha hecho
- Añadidos controles directos en las tarjetas de **Pareja de Cría** para mover cualquier reproductor a la **Cola (`↓ A cola`)**, enviarlo al **Hábitat para captura (`🌿 Al hábitat` / `🌿 A <Tipo>`)** con aviso de seguridad de último ejemplar/género, o trasladarlo directamente a **otra Zona de Cría (`🧬 Otra zona`)** sin pasar por el PC (incluyendo la rotación directa de **Ditto único** entre zonas ocupadas).
- Añadido también **`🧬 Otra zona`** y envío a hábitat compatible alternativo en cada tarjeta de la **Cola / Evaluación**.
- Garantizado que mover el único Pokémon entre Pareja y Cola de la **misma zona** conserva los objetos equipados, mientras que mover el último Pokémon **fuera** de la zona la vacía limpiamente y devuelve sus objetos equipados a la **🎒 Mochila**.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor (`src/engine/breedingZoneEngine.ts`):**
  - En `assignPokemonToBreedingZone()`, preservados `equippedEvolutionItemId`, `equippedSpecialItemId` y `equippedItemId` cuando `isSameZone === true`, manteniendo el reseteo y devolución a Mochila cuando se mueve el último miembro fuera de la zona.
  - Extendido `getBreedingTargetsForPokemon()` con `{ excludeZoneId?: string }` y ordenación mediante `getOrderedUnlockedHabitatIds(state)`.
- **UI y Tests (`src/components/BreedingZoneDetail.tsx`, `tests/engine/breedingZonesV2.test.ts`):**
  - Añadida barra inferior de acciones en `renderBreederSlot`, botón `🧬 Otra zona` en Cola y modal reutilizable *Mover a otra Zona de Cría* con selección directa `A Pareja` / `A Cola (1× XP)`.
  - Añadidos 2 tests unitarios deterministas en Vitest (**128/128 tests** en verde).

### 3. Resultado Operativo
- Ajuste cerrado en `main` en `v0.51.2` (`eslint` 0/0, `vitest` 128/128 y `tsc -b && vite build` PWA 77 entradas en verde).



---

## [v0.51.3] - Ajuste de Catálogo: 1 Única Habilidad ★ por Especie (Tier > Oculta Oficial > Slot 2)
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (iteración sobre `v0.51.2`)

### 1. Qué se ha hecho
- Eliminados los `244` empates dobles en `bestAbilities` de `src/data/species.json`, garantizando **estrictamente `1` única habilidad `★`** en las `1.051/1.051` especies con habilidades (`#851 Magearna` permanece con `[]`).
- Implementado desempate determinista en el extractor ETL priorizando la **Habilidad Oculta oficial** (cruzada desde los CSV oficiales de PokeAPI en español y congelada en `scripts/hidden-abilities.json`) y cayendo al slot 2 únicamente cuando ninguna de las dos habilidades empatadas es oculta.

### 2. Cómo se hizo (Detalle Técnico)
- **Mapa congelado de ocultas (`scripts/fetch-hidden-abilities.mjs`, `scripts/hidden-abilities.json`):**
  - Descarga reproducible desde `PokeAPI/pokeapi` (`pokemon.csv`, `pokemon_abilities.csv`, `ability_names.csv` en ES) con normalización de abreviaturas NDS de ChirlGold (`347` especies con oculta oficial presente en ChirlGold).
- **Extractor y catálogo (`scripts/extract-chirlgold.mjs`, `src/data/species.json`):**
  - Actualizado `computeBestAbilities()` para devolver siempre `1` única habilidad: mayor tier en `scripts/ability-tiers.json` → Habilidad Oculta oficial en empate (`89` empates resueltos, incluidos `11` en slot 1 como *Heracross → Autoestima* y *Breloom → Experto*) → último slot en empate sin oculta (`155` empates).
- **Tests (`tests/engine/pokemonFactoryAndHabitats.test.ts`, `tests/engine/breedingZonesV2.test.ts`):**
  - Añadido test de invariante sobre las `1.052` especies y ajustados 2 fixtures que asumían 2 habilidades `★` en *Butterfree* (**129/129 tests Vitest** en verde).

### 3. Resultado Operativo
- Ajuste cerrado en `main` en `v0.51.3` (`eslint` 0/0, `vitest` 129/129 y `tsc -b && vite build` PWA 77 entradas en verde).



---

## [v0.52.0] - Paso 51.0: Rediseño Visual de la Zona de Cría (Nido Temático por Bioma y Sin Textos)
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituido el canvas plano con textos pixelados (`PAREJA` / `COLA / EVALUACIÓN (1× XP)`) en `BreedingZoneScene.tsx` por una escena diegética coherente con los 18 biomas SoulSilver (`480×160`, proporción `3:1`, **cero textos en el canvas**).
- Reutilizados los `18/18` mapas SoulSilver (`public/habitats/<type>.webp`, `768×384`) mediante recorte nativo `1:1` (`15×5` tiles = `480×160 px`) en la zona más despejada de cada mapa, pre-renderizado en un `<canvas>` auxiliar HTML con nido/lecho temático por bioma, separador temático, props de crianza en la franja superior segura de la cola y partículas pixel-art diferenciadas entre **Afinidad** y **Cría activa**.
- Unificada la caché LRU de mapas y sprites acompañantes entre `HabitatScene.tsx` y `BreedingZoneScene.tsx` para evitar fugas de memoria en iOS Safari PWA.

### 2. Cómo se hizo (Detalle Técnico)
- **Caché LRU compartida (`src/utils/canvasAssetCache.ts`, `src/components/HabitatScene.tsx`):**
  - Extraídas `backdropImageCache` (`máx. 6`) y `spriteImageCache` (`máx. 140`) con evicción limpia de `HTMLImageElement` y reutilizadas en ambas escenas Canvas, eliminando el `Map` sin límite de `BreedingZoneScene.tsx`.
- **Recorte `1:1` y 18 temas diegéticos (`src/components/breedingZoneBackdrop.ts`):**
  - `getOptimalBackdropCrop()` evalúa todas las ventanas `15×5` sobre `getIllustratedCollisionMask(habitatId)` (`24×12`) para recortar `480×160 px` nativos sin reescalado y con `≥ 50/75` celdas caminables en los 18 biomas.
  - `BREEDING_BIOME_THEMES` + `renderBreedingZoneStaticBackdrop()` componen en un solo paso el terreno SoulSilver, nido temático en el cuarto izquierdo (10 estilos pixel-art: hojas, piedra volcánica, charca/nenúfar, cristales de hielo, círculo rúnico, plataforma metálica, pétalos, nube, arena/guijarros y paja), separador en `x = 120` (6 estilos: madera, seto, piedra, cristal, metal y pilares rúnicos), comedero/bebedero en la franja superior (`y = 16..30`, por encima de `minY = 50`) y marco perimetral temático.
- **Escena pre-renderizada y partículas (`src/components/BreedingZoneScene.tsx`, `src/components/BreedingZoneDetail.tsx`):**
  - Pre-renderizado del fondo estático en `<canvas>` HTML auxiliar (`document.createElement('canvas')`, liberando `width = height = 0` en cleanup para WebKit iOS) y partículas pixel-art puras en función del reloj (corazones rosas en `affinity`, corazones + destellos vivos en `breeding`).
- **Tests (`tests/data/habitatAssets.test.ts`):**
  - Añadidos 2 tests validando los 18 recortes `480×160` despejados y `0` llamadas a `fillText`/`strokeText` (**131/131 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 51 queda cerrado y fusionado en `main` en `v0.52.0` (`eslint` 0/0, `vitest` 131/131 y `tsc -b && vite build` PWA 77 entradas en verde).




---

## [v0.53.0] - Paso 53.0: Rediseño Visual Global estilo Pokémon HeartGold/SoulSilver (HGSS)
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (rama paralela `paso-53` fusionada en `main`; `paso-52` permanece activa en paralelo)

### 1. Qué se ha hecho
- Sustituida la estética genérica de dashboard oscuro Tailwind (`slate-950`, `rounded-2xl`, `backdrop-blur`, emojis de sistema y exceso de cajas anidadas) por un sistema visual unificado inspirado en **Pokémon HeartGold / SoulSilver (Nintendo DS)**.
- Implementados los marcos icónicos de cuadro de diálogo HGSS (contorno carbón `#12161c` + filete dorado `#d4a64a` + bisel gris grafito `#464e58`), placas planas estilo marcador de combate (`.hgss-plate`), botones táctiles NDS con relieve presionable y una librería de **14 iconos SVG pixel-art `16×16` propios** (`shape-rendering="crispEdges"`, `0 KB` de red).
- Simplificada la jerarquía visual eliminando recuadros redundantes: tira HUD unificada (`₽ | PE | ♥`) en cabecera, subpestañas planas estilo separador HGSS con subrayado dorado en **PC** y **Tienda**, y retirada de cajas envolventes en textos informativos e iconos internos.

### 2. Cómo se hizo (Detalle Técnico)
- **Sistema de diseño global (`src/index.css`, `index.html`):**
  - Redefinidos en `@theme` de Tailwind v4 los tonos `slate` hacia gris-carbón NDS, verde Safari Johto y dorado HeartGold `#d4a64a`, junto a radios compactos (`4–6 px`) propagados automáticamente a toda la app.
  - Creadas las clases utilitarias `.hgss-shell`, `.hgss-header-bar`, `.hgss-bottom-bar`, `.hgss-window`, `.hgss-plate`, `.hgss-hud-strip`, `.hgss-tab-strip` / `.hgss-tab-active` y `.hgss-btn*`.
- **Iconografía pixel-art (`src/components/PixelIcons.tsx`):**
  - `SafariBallIcon`, `CompassMapIcon`, `PcBoxIcon`, `PokeMartIcon`, `PokeDexIcon`, `PokeDollarIcon`, `StarPeIcon`, `HappinessHeartIcon` (`high`/`mid`/`low`), `TicketIcon`, `GearIcon`, `CloudSyncIcon`, `AlertIcon`, `SparkleIcon` y `GamepadIcon`.
- **Shell, vistas y modales (`src/components/SafariHeader.tsx`, `NavBar.tsx`, `ActionPrompt.tsx`, `SettingsModal.tsx`, `VisitorReportModal.tsx`, `ExpeditionDetailModal.tsx`, `src/App.tsx`, `HabitatsView.tsx`, `ExpeditionView.tsx`, `PcHubView.tsx`, `ShopView.tsx`):**
  - Aplicados marcos `.hgss-window` a modales y paneles principales, `.hgss-plate` a tarjetas y barra lateral, `.hgss-tab-strip` a subpestañas y `.hgss-btn` táctiles a navegación PC/móvil y acciones.

### 3. Resultado Operativo
- El Paso 53 queda cerrado y fusionado en `main` en `v0.53.0` (`eslint` 0/0, `vitest` 131/131 y `tsc -b && vite build` PWA 77 entradas en verde). La rama paralela `paso-52` queda intacta para continuar los mapas progresivos por nivel.




---

## [v0.54.0] - Paso 52.0: Infraestructura de Mapas Progresivos por Nivel y Piloto Fuego + Planta
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (el resto de los 16 biomas `Nv. 1–3` queda planificado en el Paso 54.0)

### 1. Qué se ha hecho
- Implementada la infraestructura completa de **mapas visuales progresivos por tramos de nivel (`Nv. 1–3`, `Nv. 4–7`, `Nv. 8–10`)** con fallback automático al mapa completo para los biomas sin variante aún generada y manteniendo `BreedingZoneScene` siempre sobre el mapa completo.
- Generados, convertidos a `768×384` WebP y calibrados con máscaras conexas `24×12` los primeros **3 mapas progresivos SoulSilver**:
  - **Fuego (progresión completa en 3 etapas):** `public/habitats/fuego_t1.webp` (`56,3 KB`, `Nv. 1–3`, `106` casillas), `public/habitats/fuego_t2.webp` (`59,8 KB`, `Nv. 4–7`, `131` casillas) → `fuego.webp` (`Nv. 8–10`, `142` casillas).
  - **Planta (2 etapas):** `public/habitats/planta_t1.webp` (`90,3 KB`, `Nv. 1–3`, `72` casillas) → `planta.webp` (`Nv. 4–10`, `141` casillas).

### 2. Cómo se hizo (Detalle Técnico)
- **Resolución de tramos y máscaras (`src/data/habitatCollisions.ts`):**
  - Añadidos `HabitatVisualTier` (`1 | 2 | 3`), `getHabitatVisualTier(level)`, `resolveHabitatVisualTier(habitatId, level)`, `getAvailableHabitatVisualTiers()` e `ILLUSTRATED_TIER_MASKS` con `FUEGO_T1_MASK`, `FUEGO_T2_MASK` y `PLANTA_T1_MASK`.
- **URLs, caché LRU y escena (`src/utils/sprites.ts`, `src/utils/canvasAssetCache.ts`, `src/components/HabitatScene.tsx`, `vite.config.ts`):**
  - Versionado `HABITAT_BACKDROP_VERSION = 3` (`?v=3`), caché LRU indexada por `(habitatId, tier)` (`máx. 6`), reactividad inmediata al subir de nivel en `HabitatScene.tsx` y regla Workbox actualizada (`pkfary-habitats-hgss-v3`, regex `/\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i`, `maxEntries: 80`).
- **Tests (`tests/data/habitatAssets.test.ts`):**
  - Añadido test automático que valida todas las variantes registradas en `ILLUSTRATED_TIER_MASKS` (existencia, SHA-256 único, `768×384` WebP, peso `10–180 KB`, BFS conexo `24×12`, mínimo `60` casillas en Tier 1 / `90` en Tier 2 y progresión estricta `T1 < T2 < T3`).

### 3. Resultado Operativo
- El Paso 52 queda cerrado y fusionado en `main` en `v0.54.0` (`eslint` 0/0, `vitest` 132/132 y `tsc -b && vite build` PWA 77 entradas en verde). Los 16 biomas restantes de `Nv. 1–3` pasan al **Paso 54.0** (`pasos/paso_54.md`).




---

## [v0.55.0] - Paso 55.0: Congelación Total del PC, Evolución al Subir de Nivel y Rebalanceo de Curva XP
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (el **Paso 54.0** de mapas progresivos `Nv. 1–3` permanece pendiente como siguiente hito)

### 1. Qué se ha hecho
- Corregido el bug por el que Pokémon capturados a nivel igual o superior a su nivel de evolución (p. ej. Weedle `Nv. 7–10` en Kanto) evolucionaban automáticamente dentro del PC en el siguiente tick pese a estar a `0×` XP.
- Refactorizada la lógica evolutiva al estándar clásico de Pokémon: las evoluciones por nivel, hábitat, hora o género se comprueban **únicamente al subir de nivel** (máximo `1` evolución por nivel ganado, incluso en ticks offline largos), mientras que las **piedras y objetos evolutivos** evolucionan de forma **inmediata** al cumplir el nivel mínimo del objeto (incluido `Nv. 100`, Opción A).
- Corregido el cálculo de XP para usar el `growthTier` real de la línea evolutiva (`getLineGrowthTier`) en lugar del de la etapa base, y recalibrada la curva de experiencia (`×2` más pausada en `Nv. 1–55` y tramo `56–100` endurecido a `38–104,5 h`).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor de evolución y XP (`src/engine/evolutionEngine.ts`, `src/engine/gardenEngine.ts`):**
  - Dividido el bloque evolutivo de `processLevelingAndEvolutionTick()` en `trySingleLevelUpEvolution()` (invocado 1 vez por cada `level += 1` dentro del bucle `while`, y mediante `forcedLevelUpUids` para subidas externas como Caramelo Safari) y `trySingleItemEvolution()` (evaluado en cada tick cuando `location !== 'pc'` y `equippedEvolutionItemId !== null`).
  - Excluido estrictamente `location === 'pc'` de cualquier comprobación evolutiva.
  - Reemplazado `species.growthTier` por `getLineGrowthTier(species.id)` en el bucle de XP y recalibrado `getSecondsForNextLevel()` (`base 40 s`, `highLevelExtra = (nivel - 55)^1.9 * 0.14`).
- **Tests (`tests/engine/incubationAndEvolution.test.ts`, `tests/engine/rebalanceAndEggShop.test.ts`, `tests/engine/shopAndZoneItems.test.ts`):**
  - Añadidos tests para congelación total del PC (`Weedle Nv. 8/10`), evolución 1:1 por nivel (`Weedle 70 → 71 Kakuna → 72 Beedrill`, `Nv. 100` sin evo), piedras inmediatas en `Nv. 100` (`Pikachu + Piedratrueno`), `getLineGrowthTier` en XP (`Weedle` vs. `Bulbasaur`) y nueva curva XP (**135/135** en Vitest).

### 3. Resultado Operativo
- El Paso 55 queda cerrado y fusionado en `main` en `v0.55.0` (`eslint` 0/0, `vitest` 135/135 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito pendiente en el plan sigue siendo el **Paso 54.0** (`pasos/paso_54.md`).

---

## [v0.56.0] - Paso 54.0: Escalera Visual `Nv. 1–10` (Piloto Fuego `Nv. 1, 2, 3, 5`) y Zona de Cría SoulSilver
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (los niveles restantes de Fuego `Nv. 6, 8, 9, 10` y el resto de los 17 tipos pasan al **Paso 56.0**)

### 1. Qué se ha hecho
- Evolucionada la infraestructura de mapas progresivos de 3 tramos fijos a una **escalera nativa `Nv. 1..10`** con **resolución lógica de canvas progresiva (`384×192 → 640×320` en proporción `2:1`)**, logrando que en niveles iniciales los 6 Pokémon se vean más grandes y nítidos (ideal en iOS) y el hábitat crezca tanto en escala como en superficie real al subir de nivel.
- Generados, convertidos a `768×384` WebP y calibrados con máscaras conexas `24×12` los nuevos escalones de **Fuego**:
  - `public/habitats/fuego_lv1.webp` (`Nv. 1`, `384×192`, `52` casillas): *Rincón volcánico minúsculo*.
  - `public/habitats/fuego_lv2.webp` (`Nv. 2`, `416×208`, `89` casillas): *Claro de brasas* (2 rocas de magma + brasas).
  - `public/habitats/fuego_lv3.webp` (`Nv. 3`, `448×224`, `100` casillas): *Terraza volcánica* (2 mini-pozas de lava arriba + entrada adoquinada).
  - `fuego_t1.webp` reubicado a `Nv. 4` (`512×256`, `106` casillas).
  - `public/habitats/fuego_lv5.webp` (`Nv. 5`, `544×272`, `125` casillas): *Paso de adoquín* (camino curvo en L + poza de lava superior izquierda + 2 braseros).
- Implementado el soporte de **arte pixel-art SoulSilver dedicado para Zonas de Cría (`public/breeding/<type>.webp`, `480×160`)** eliminando vallas, nidos y props procedurales donde exista arte propio, estrenado con `public/breeding/fuego.webp` (corral central con nido de piedra/brasas, valla con portezuela, farolillo/abrevadero/bayas y **márgenes laterales con 4 pozas de lava, grietas y 2 braseros**).

### 2. Cómo se hizo (Detalle Técnico)
- **Variantes `1..10` y escala de canvas (`src/data/habitatCollisions.ts`, `src/components/HabitatScene.tsx`, `src/utils/sprites.ts`, `src/utils/canvasAssetCache.ts`):**
  - Reemplazado `ILLUSTRATED_TIER_MASKS` por `ILLUSTRATED_LEVEL_VARIANTS` (`HabitatVisualVariant` con `fileSuffix`, `minLevel`, `maxLevel`, `canvasWidth`, `canvasHeight`, `mask`), `resolveHabitatVisualVariant()` y `getHabitatCanvasDimensions()`.
  - `HabitatScene.tsx` adapta dinámicamente `canvasWidth`/`canvasHeight` y recoloca suavemente los walkers cuando el nivel cambia la escala del canvas.
- **Zonas de Cría dedicadas y caché PWA (`src/components/breedingZoneBackdrop.ts`, `src/components/BreedingZoneScene.tsx`, `vite.config.ts`):**
  - Añadidos `DEDICATED_BREEDING_ZONES`, `hasDedicatedBreedingBackdrop()`, `getBreedingPenBounds()`, `getBreedingNestCenterX()`, `getBreedingBackdropUrl()` (`BREEDING_BACKDROP_VERSION = 2`) y `getOrLoadBreedingBackdrop()` en LRU.
  - Añadida exclusión `**/breeding/**` y regla Workbox `CacheFirst` (`pkfary-breeding-hgss-v1`, `maxEntries: 40`) ampliando `pkfary-habitats-hgss-v3` a `maxEntries: 200`.
- **Tests (`tests/data/habitatAssets.test.ts`):**
  - Validación automática de variantes `1..10`, progresión estricta `lv1 < lv2 < lv3 < t1 < lv5 < t2 < base`, dimensiones `480×160` WebP y límites de corral de `DEDICATED_BREEDING_ZONES` (**136/136** en Vitest).

### 3. Resultado Operativo
- El Paso 54 queda cerrado y fusionado en `main` en `v0.56.0` (`eslint` 0/0, `vitest` 136/136 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 56.0** (`pasos/paso_56.md`).


---

## [v0.57.0] - Paso 56.0: Sprites de Combate ChirlGold y Escena de Captura Safari HeartGold
* **Fecha:** 2026-12-22
* **Estado en el Plan:** Implementado (la generación de mapas `Nv. 6, 8, 9, 10` de Fuego y resto de biomas/zonas de cría pasa al **Paso 57.0**)

### 1. Qué se ha hecho
- Extraídos los **1.052/1.052 sprites frontales de combate** (`160×80` PNG = 2 frames de `80×80`, normal y shiny, `5,34 MB` totales, sin diferencia de género) y el icono oficial `24×24` de la **Safari Ball** directamente desde `Pokemon ChirlGold.nds` (`a/0/0/4` y `a/0/1/8`).
- Integrados en exclusiva en `CaptureScene.tsx` mediante `BattlePokemonSprite` a escala entera **`2×` (`160×160` px)** con animación continua de 2 frames estilo combate HGSS y caché PWA `CacheFirst` (`pkfary-battle-hgss-v1`, 0 KB añadidos al precaché inicial).
- Rediseñada por completo la escena de captura (`CaptureScene.tsx`) con la estética de **doble pantalla Nintendo DS de Pokémon HeartGold Safari**: horizonte pixel-art por bioma, placa de estado `.hgss-battle-plate` con barras integradas de *Captura %* y *Huida %*, cuadro de diálogo oficial `.hgss-window`, menú táctil inferior `.hgss-touch-tray` con 4 botones NDS (`.hgss-touch-btn`) e iconos pixel-art propios (`BaitIcon`, `MudIcon`, `RunBootIcon`), eliminando emojis de sistema.
- Implementada la **secuencia animada completa de Safari Ball** (persistiendo el resultado en el motor al instante): lanzamiento en arco parabólico → apertura en 2 mitades (`OpenSafariBall`) con haz rojo/blanco y absorción del Pokémon → 3 botes amortiguados → 1 a 3 sacudidas pausadas (`1... 2... 3...`) → *clic* + 3 estrellitas doradas en captura o apertura + salida del Pokémon al escapar/huir, más toque en arena para saltar al instante y animaciones de Cebo/Lodo.

### 2. Cómo se hizo (Detalle Técnico)
- **Extracción binaria NDS (`scripts/extract-battle-sprites.py`):**
  - Decodificación 4bpp lineal de `a/0/0/4` (`pokegra`) con desencriptado LCG Gen 4 hacia delante (`seed = w[0]`, `seed = (seed * 0x41C64E6D + 0x6073) & 0xFFFF`), fallback automático a `base + 2` (hembra) en especies 100 % femeninas, soporte para paletas NCLR de 15 colores (`70 B`) y mapeo verificado visualmente de las 27 formas regionales (`10000..10026`, situando `#10020 Basculin Raya Blanca` en el slot `1198`).
  - Extracción de `public/battle/safari_ball.png` (`24×24`) desde `a/0/1/8` (`ítem #5` vía `arm9`).
- **UI, Caché PWA y Animaciones (`src/components/BattlePokemonSprite.tsx`, `src/components/CaptureScene.tsx`, `src/components/PixelIcons.tsx`, `src/utils/sprites.ts`, `src/index.css`, `vite.config.ts`):**
  - `BattlePokemonSprite` renderiza la tira `160×80` a `320×160` dentro de un marco `160×160` desplazando `-50%` con `steps(1, end)` y fallback automático a `PokemonSprite`.
  - Excluido `**/battle/**` de `globIgnores` en `vite.config.ts` y añadida regla `CacheFirst` (`pkfary-battle-hgss-v1`, `maxEntries: 2500`).
  - Eliminado el bloqueo de `prefers-reduced-motion` sobre las animaciones de combate/captura para evitar congelación en Windows.
- **Tests (`tests/data/battleSprites.test.ts`):**
  - Validación automática de `1.052/1.052` PNGs normal + shiny (`160×80`), `safari_ball.png` (`24×24`) y helpers de URL (**139/139** en Vitest).

### 3. Resultado Operativo
- El Paso 56 queda cerrado y fusionado en `main` en `v0.57.0` (`eslint` 0/0, `vitest` 139/139 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 57.0** (`pasos/paso_57.md`).


---

## [v0.58.0] - Paso 57.0: Escalera Visual de Fuego (`Nv. 6` y `Nv. 8`) y Retirada de `fuego_t2`
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (`fuego_lv9`, `fuego_lv10` y resto de biomas/zonas de cría pasan al **Paso 58.0** tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`)

### 1. Qué se ha hecho
- Generados, convertidos a `768×384` WebP y calibrados con máscaras conexas `24×12` dos nuevos escalones de la escalera visual `Nv. 1–10` de **Fuego**, elevando la cobertura a **`8/10` niveles únicos**:
  - `public/habitats/fuego_lv6.webp` (`Nv. 6`, `576×288`, `132` casillas, `71,8 KB`): *Plaza volcánica* octogonal adoquinada con entrada inferior y 2 pozas de lava en los flancos izquierdo y derecho, sustituyendo y retirando el provisional `public/habitats/fuego_t2.webp`.
  - `public/habitats/fuego_lv8.webp` (`Nv. 8`, `672×336`, `156` casillas, `59,3 KB`): *Cruce de magma* con calzada en cruz, plaza central y 4 pozas de lava en las esquinas.
- Mantenido el fallback limpio al mapa base `fuego.webp` (`640×320`) para `Nv. 9` y `Nv. 10` hasta completarlos en el Paso 58.0.

### 2. Cómo se hizo (Detalle Técnico)
- **Variantes y máscaras (`src/data/habitatCollisions.ts`):**
  - Sustituida `FUEGO_T2_MASK` (`fileSuffix: 't2'`) por `FUEGO_LV6_MASK` (`fileSuffix: 'lv6'`, `576×288`, `132` casillas) y añadida `FUEGO_LV8_MASK` (`fileSuffix: 'lv8'`, `672×336`, `156` casillas) en `ILLUSTRATED_LEVEL_VARIANTS.fuego`.
- **Tests (`tests/data/habitatAssets.test.ts`):**
  - Actualizada la validación de URLs, dimensiones y progresión estricta de área caminable `lv1 (52) < lv2 (89) < lv3 (100) < t1 (106) < lv5 (125) < lv6 (132) < base (142) < lv8 (156)` (**139/139** en Vitest).

### 3. Resultado Operativo
- El Paso 57 queda cerrado y fusionado en `main` en `v0.58.0` (`eslint` 0/0, `vitest` 139/139 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 58.0** (`pasos/paso_58.md`).


---

## [v0.59.0] - Paso 58.0: Rediseño Móvil iOS, Fix Sticky Safe-Area, Navegación Rápida de Hábitats y `fuego_lv9`
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (`fuego_lv10` pasa al micro-lote del **Paso 59.0** tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`)

### 1. Qué se ha hecho
- Corregido el desplazamiento de la barra superior al hacer scroll en iOS Safari PWA y compactado el encabezado móvil a **1 sola línea fija** sin saltos de botón con cifras grandes (`1,17M ₽`).
- Rediseñada la navegación de hábitats en móvil/tablet (`< lg`) eliminando títulos repetidos y el desplegable largo: nueva barra táctil **`◀` / selector central / `▶`** + modal de **cuadrícula visual `3×6`** con los 18 hábitats accesibles en 1 toque y botón de Zonas de Cría integrado, ganando ~180–200 px verticales.
- Generado y calibrado **`public/habitats/fuego_lv9.webp`** (*Puentes del cráter*, `704×352`, `59,9 KB`, **`164` casillas** conexas), llevando la escalera visual de **Fuego a `9/10`**.
- Reorganizado `PLAN_DE_ACCION.md` (`Pasos 58.0 → 62.0`) con la **Cola Continua de Arte SoulSilver** por micro-lotes al cierre de cada paso.

### 2. Cómo se hizo (Detalle Técnico)
- **Fix `sticky` Safe-Area y Header 1 línea (`src/index.css`, `src/utils/formatters.ts`, `src/components/SafariHeader.tsx`):**
  - Movido `padding-top: env(safe-area-inset-top)` de `body` a `.hgss-header-bar` para que el fondo de la cabecera cubra la zona superior de iOS y el contenido nunca suba bajo la Dynamic Island al hacer scroll.
  - Añadidos `formatMoneyCompact()` (`1,17M ₽` desde `100k`) y `formatSpecialPointsCompact()` (`12,4k` desde `10k`); en `< sm` la tira HUD y botones (`🎫`, `⚙️` con insignia `☁️` integrada) permanecen en `flex-nowrap` sin wrap.
- **Navegación Rápida de Hábitats (`src/views/HabitatsView.tsx`):**
  - En `< lg`: flechas `◀`/`▶` ciclando hábitats activos, botón central que abre modal `3×6` (`data-focus-scope="modal"`, cierre con `Escape`, filtros `Activos/Todos` y modo `↕` de reordenación en lista táctil `↑`/`↓`), y sub-barra compacta sin repetir el nombre del hábitat (conservando el panel lateral `2×9` en `lg+`).
- **Arte `fuego_lv9` (`public/habitats/fuego_lv9.webp`, `src/data/habitatCollisions.ts`, `tests/data/habitatAssets.test.ts`):**
  - Añadida `FUEGO_LV9_MASK` (`164` casillas, evitando lava y 4 braseros) y validada progresión estricta `lv1 (52) < lv2 (89) < lv3 (100) < t1 (106) < lv5 (125) < lv6 (132) < base (142) < lv8 (156) < lv9 (164)` (**139/139** en Vitest).

### 3. Resultado Operativo
- El Paso 58 queda cerrado y fusionado en `main` en `v0.59.0` (`eslint` 0/0, `vitest` 139/139 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 59.0** (`pasos/paso_59.md`).



---

## [v0.60.0] - Paso 59.0: Vista Global de Zonas de Cría (Opción A en Hábitats), `fuego_lv10` (10/10) y Zona de Cría `bicho`
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Añadida una **Vista Global de todas las Zonas de Cría** accesible directamente dentro de `Hábitats` (Opción A, manteniendo 4 pestañas limpias en `NavBar`) para revisar y despachar todas las zonas de cría de todos los hábitats desbloqueados desde una sola pantalla.
- Ordenación determinista en **3 bloques** (`⚠️ Atención` → `Activas` → `Vacías` compactas/colapsables) respetando el orden personalizado de hábitats (`getOrderedUnlockedHabitatIds`), mostrando el **icono oficial actual del hábitat** (`TypeIcon` en su píldora `accentColor`) en cada tarjeta y conservando el retorno `← Volver` a la Vista Global desde `BreedingZoneDetail`.
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generado y calibrado `public/habitats/fuego_lv10.webp` (*Santuario del Volcán*, `768×384`, `188` casillas conexas, cerrando **Fuego `10/10`**) y estrenada `public/breeding/bicho.webp` (`480×160` WebP) como segunda Zona de Cría dedicada tras `fuego.webp`.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor puro (`src/engine/breedingZoneEngine.ts`, `tests/engine/breedingEngine.test.ts`):**
  - Añadido `getOrderedGlobalBreedingZones(state)` devolviendo `GlobalBreedingZoneEntry[]` en 3 buckets (`attention`, `active`, `empty`), desempatando por `habitatOrderIndex` y `zoneIndex` y excluyendo hábitats bloqueados, con test unitario dedicado (**140/140** en Vitest).
- **Componentes compartidos y Vista Global (`src/components/BreedingZoneCard.tsx`, `src/components/AssignPcToZoneModal.tsx`, `src/components/AllBreedingZonesPanel.tsx`, `src/components/HabitatBreedingPanel.tsx`, `src/views/HabitatsView.tsx`):**
  - Extraídas `BreedingZoneCard` (con `showHabitatBadge` usando `<TypeIcon />` + `accentColor`) y `AssignPcToZoneModal`, eliminando ~270 líneas duplicadas en `HabitatBreedingPanel`.
  - Integrado acceso `🧬 Todas las Zonas` (con contador `⚠️ N` oscuro/ámbar) encima del `2×9` en PC (`lg+`) y botón compacto `🧬` en la barra rápida móvil (`< lg`), saliendo automáticamente al pulsar cualquier hábitat o `◀`/`▶`.
- **Arte SoulSilver (`public/habitats/fuego_lv10.webp`, `public/breeding/bicho.webp`, `src/data/habitatCollisions.ts`, `src/components/breedingZoneBackdrop.ts`, `tests/data/habitatAssets.test.ts`):**
  - Añadida `FUEGO_LV10_MASK` (`188` casillas, `768×384`, progresión estricta `52 < 89 < 100 < 106 < 125 < 132 < 142 < 156 < 164 < 188`) y límites de corral exactos para `DEDICATED_BREEDING_ZONES.bicho`.

### 3. Resultado Operativo
- El Paso 59 queda cerrado y fusionado en `main` en `v0.60.0` (`eslint` 0/0, `vitest` 140/140 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 60.0** (`pasos/paso_60.md`).



---

## [v0.61.0] - Paso 60.0: Iconos Pixel-Art HGSS en Expediciones
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituidos todos los emojis genéricos de **Expediciones** (9 regiones, 72 zonas icónicas y badges `🔒`, `♛`, `🎟️`, `✨`) por iconos SVG pixel-art `16×16` (`crispEdges`) coherentes con el lenguaje visual Nintendo DS HeartGold/SoulSilver del resto de la aplicación.
- Reordenado `PLAN_DE_ACCION.md` desplazando los pasos pendientes (`60→61`, `61→62`, `62→63`, `63→64`) para mantener la continuidad sin tocar motor ni `saveVersion: 2`.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo SVG pixel-art (`src/components/ExpeditionIcons.tsx`, `src/components/PixelIcons.tsx`):**
  - Creados `RegionEmblemIcon` (9 emblemas regionales derivados directamente de `RegionId`) y `ExpeditionZoneIcon` (14 arquetipos de terreno/lugar: `forest`, `meadow`, `cave`, `mountain`, `volcano`, `water`, `ice`, `desert`, `ruins`, `tower`, `power`, `flower`, `dragon`, `mystic`), manteniendo cero spoilers de tipos de fauna en tarjetas.
  - Añadidos `LockIcon` y `CrownIcon` en `PixelIcons.tsx` reutilizando además `TicketIcon` y `SparkleIcon`.
- **Datos y UI (`src/data/expeditions.ts`, `src/data/regions.ts`, `src/views/ExpeditionView.tsx`, `src/components/ExpeditionDetailModal.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
  - Definido `ExpeditionZoneIconId` en `src/data/expeditions.ts` para conservar la dirección de dependencias limpia (`components -> data`) y tipadas las `72/72` zonas; retirado el campo emoji `icon` de `RegionConfig`.

### 3. Resultado Operativo
- El Paso 60 queda cerrado y fusionado en `main` en `v0.61.0` (`eslint` 0/0, `vitest` 140/140 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 61.0** (`pasos/paso_61.md`).



---

## [v0.62.0] - Paso 61.0: Crianza Gen 9, PE Solo Capturas y Huevos Huérfanos
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (micro-lote `breeding/planta` y `breeding/agua` pospuesto al **Paso 62.0** tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`)

### 1. Qué se ha hecho
- Refactorizada la herencia genética de cría al estándar **Gen 6–9 (WikiDex)**: **`3` IVs heredados + `3` aleatorios `0..31`** (`5 + 1` con **Lazo Destino**), **Naturaleza `20 % A / 20 % B / 60 % azar`** (`50/50` con **Piedra Eterna**) y **Habilidad `40/40/20`** (`40/60` con Ditto), actualizando las descripciones en la Tienda sin romper `saveVersion: 2`.
- Eliminada la generación pasiva de Puntos Especiales (`specialPointsPerSec = 0`): los **PE** ahora se obtienen exclusivamente por capturas de visitantes (**`+1`** Perfecto `isPerfectPokemon`, **`+10`** Shiny, **`+10`** Legendario = **`21 PE`** acumulativos), manteniendo intactos los costes en PE de Tienda y Expediciones.
- Corregida la eclosión de **huevos huérfanos** (cuando la Zona de Cría se vació o cambió a otra familia): los recién nacidos normales van directos a un **hábitat desbloqueado compatible con hueco libre** (priorizando `egg.habitatId`, luego otro compatible, y solo al `PC` si están llenos), protegiendo siempre en el **`PC`** a los huérfanos **Shiny o Legendarios** y respetando cría cruzada y pre-evoluciones ramificadas mediante `canMemberBelongToZoneGroup()`.

### 2. Cómo se hizo (Detalle Técnico)
- **Herencia Gen 9 (`src/engine/constants.ts`, `src/engine/breedingEngine.ts`, `src/data/items.ts`):**
  - Retiradas las constantes `2+2+2 ±5` (`IV_INHERITED_PER_PARENT`, `IV_VARIATION_CHANCE`, `IV_VARIATION_MAX_DELTA`, `DESTINY_KNOT_EXTRA_INHERITED_IVS`) y sustituidas por `BREEDING_BASE_INHERITED_IVS = 3`, `DESTINY_KNOT_INHERITED_IVS = 5`, `BREEDING_NATURE_PARENT_INHERIT_CHANCE = 0.2` y `BREEDING_ABILITY_PARENT_INHERIT_CHANCE = 0.4`.
  - Reescrito `inheritIvs()` devolviendo `{ ivs, fromParentA, fromParentB, randomStats }` con selección aleatoria sin repetición y `50/50` por estadística heredada.
- **PE Exclusivos por Capturas (`src/engine/economyEngine.ts`, `src/engine/simulationEngine.ts`):**
  - Puesto `specialPointsPerSec: 0` en `calculateHabitatIncomePerSecond()` y conectado `calculateVisitorCaptureReward()` a `isPerfectPokemon(pokemon)` (`+1`), `pokemon.isShiny` (`+10`) y `species.isLegendary` (`+10`).
- **Huevos Huérfanos (`src/engine/breedingZoneEngine.ts`, `src/engine/incubationEngine.ts`):**
  - Exportado `canMemberBelongToZoneGroup()` y usado en `processIncubationTick()` antes de añadir un recién nacido a `queueUids`; en caso de orfandad, protege Shinies/Legendarios en `PC` y coloca el resto directamente en el primer hábitat desbloqueado compatible con hueco libre (`egg.habitatId` primero).
- **Tests (`tests/engine/breedingEngine.test.ts`, `economyAndSimulation.test.ts`, `expeditionEngine.test.ts`, `rebalanceAndEggShop.test.ts`, `incubationAndEvolution.test.ts`):**
  - Suite ampliada y verificada en **141/141 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 61 queda cerrado y fusionado en `main` en `v0.62.0` (`eslint` 0/0, `vitest` 141/141 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 62.0** (`pasos/paso_62.md`).



---

## [v0.63.0] - Paso 62.0: Rediseño de Visitantes (Arquetipos Estrictos y Afluencia Pausada)
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (micro-lote `breeding/planta` y `breeding/agua` pospuesto al **Paso 63.0** tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`; visitantes especiales diferidos para futura mecánica de tarjeta diaria)

### 1. Qué se ha hecho
- Introducido un catálogo de **12 arquetipos clásicos HGSS** (`10` especialistas estrictos cubriendo los `18/18` tipos de hábitat + `2` generalistas *Turista* y *Entrenador Guay*), sin bonos ni multiplicadores económicos: los especialistas solo visitan sus hábitats afines y se marchan si se vacían aunque les sobren Safari Balls.
- Implementada ponderación dinámica del sorteo de arquetipos: los generalistas mantienen peso bajo fijo (`1` cada uno), mientras cada especialista elegible escala desde base `5` según cantidad, rareza (`1.0` común → `3.0` Legendario), etapa evolutiva (`+0.2`/etapa) y Shiny (`+1.0`) en sus hábitats afines (`5 × (0.7 + sqrt(appeal) × 0.3)`), logrando exactamente `5/7` para *Cazabichos* cuando solo hay 1 común en *Bicho*.
- Sustituido el acelerador global `×5` por `maxFillRatio` y el escalado lineal de población por una **curva de afluencia pausada por ocupación global**: base `30 min` (`1.800 s`, ~2 visitas/h al inicio), modulador suave de ocupación global (`0.65×` vacío → `1.0×` en `55 %` → `1.75×` al `100 %`), factor de población sublineal (`0.95 + sqrt(totalExhibited) × 0.04`) y suelo mínimo de **`3 min` (`180 s`)** en endgame.
- Actualizados `VisitorReportModal.tsx` (nombre del arquetipo + `TypeIcon` de hábitats afines o `Todos`, placas `.hgss-plate` e iconos pixel-art retrocompatibles) y el texto explicativo del modal de felicidad/visitantes en `SafariHeader.tsx`.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo de Arquetipos (`src/data/visitorArchetypes.ts`):** Definidos `VisitorArchetypeId`, `VisitorArchetype`, `VISITOR_ARCHETYPES`, `VISITOR_ARCHETYPE_MAP` y `getVisitorArchetypeById()` cubriendo los 18 `HabitatId`.
- **Motor Económico y Constantes (`src/engine/constants.ts`, `src/engine/economyEngine.ts`):**
  - Añadidas `VISITOR_OCCUPANCY_MIN_FACTOR = 0.65`, `VISITOR_OCCUPANCY_MAX_FACTOR = 1.75`, `VISITOR_ARRIVAL_BASE_SECONDS = 1800` y `MIN_VISITOR_ARRIVAL_SECONDS = 180`.
  - Implementadas `getEligibleVisitorArchetypes()`, `calculatePokemonArchetypeAppeal()`, `calculateVisitorArchetypeWeights()` y `pickVisitorArchetype()`.
  - Filtrado estricto de `populated` por `allowedHabitatSet` dentro del bucle de visita de `processEconomyTick()` y persistencia retrocompatible de `archetypeId?`, `archetypeName?` y `allowedHabitats?` en `VisitorVisitReport` sin tocar `saveVersion: 2`.
- **UI y Tests (`src/components/VisitorReportModal.tsx`, `src/components/SafariHeader.tsx`, `tests/engine/rebalanceAndEggShop.test.ts`, `tests/store/gameStore.test.ts`):**
  - Suite completa verificada en **141/141 tests Vitest** en verde cubriendo cobertura `18/18`, restricción estricta por hábitat, reparto exacto `5/7`, ponderación por cantidad/rareza y nueva curva de ocupación global.

### 3. Resultado Operativo
- El Paso 62 queda cerrado y fusionado en `main` en `v0.63.0` (`eslint` 0/0, `vitest` 141/141 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 63.0** (`pasos/paso_63.md`).



---

## [v0.64.0] - Paso 63.0: Rebalanceo de Tiempos Huevo-Cría y Precios de Pokémon (`₽`)
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (incluye micro-lote de arte SoulSilver `2/2`: `breeding/planta.webp` y `breeding/agua.webp`)

### 1. Qué se ha hecho
- Unificada toda la clasificación de progresión, cría, incubación, XP y economía en **5 niveles coherentes basados en el BST de etapa final** (`getLineGrowthTier`): `fast` (`< 435`), `normal` (`435–519`), `slow` (`520–579`, colocando a todos los iniciales, Eeveeluciones, Snorlax, Lapras...), `special` (`≥ 580`, dando su hueco real a todos los pseudo-legendarios `600`, Paradojas élite y Ditto) y `legendary`, con **paridad exacta `×1.0` y misma rareza** en formas regionales (ej. *Raichu* y *Raichu de Alola*).
- Recalibrados los tiempos de afinidad, cría e incubación (`×3` sobre los valores anteriores, `×2` en Legendarios): incubación de **`15 / 30 / 60 / 90 min` y `6 h`**, conservando intacta la proporción `40 % cría = ½ incubación` (`7m30s / 15m / 30m / 45m / 3h` con afinidad) para aprovechar al `100 %` 2 incubadoras por zona sin inundar los hábitats frente a la cadencia pausada de visitantes del Paso 62.
- Eliminada la doble multiplicación cuadrática `rarityFactor × breedingTimeFactor` en `economyEngine.ts` (que disparaba un Legendario hasta `~22.700 ₽`), sustituida por una tabla explícita `BASE_CAPTURE_VALUE_BY_TIER` (`18 / 32 / 70 / 140 / 500 ₽`) + multiplicadores de nivel/IVs/★/Shiny y bono por etapa evolutiva (`+0/+10/+20 ₽`), manteniendo `saveVersion: 2` y `economyScale: 10` intactos.
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generados, recortados e integrados `public/breeding/planta.webp` y `public/breeding/agua.webp` (`480×160` WebP) con sus límites de corral en `DEDICATED_BREEDING_ZONES`.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo unificado (`src/data/speciesCatalog.ts`):** `LINE_GROWTH_TIER_MAP` derivado directamente de `LINE_MAX_FINAL_BST_MAP` (`<435` → `fast`, `435–519` → `normal`, `520–579` → `slow`, `≥580` o Ditto → `special`, Legendarios → `legendary`).
- **Constantes y Economía (`src/engine/constants.ts`, `src/engine/economyEngine.ts`):**
  - Actualizados `BREEDING_CYCLE_SECONDS` (`1125 / 2250 / 4500 / 6750 / 27000`) e `INCUBATION_SECONDS` (`900 / 1800 / 3600 / 5400 / 21600`) y añadida `BASE_CAPTURE_VALUE_BY_TIER`.
  - Unificados `getSpeciesAppearanceRarity()` y `getSpeciesBaseCaptureValue()` sobre `getLineGrowthTier(species.id)` y `REGIONAL_FORM_VALUE_MULTIPLIER = 1.0`.
- **Arte SoulSilver y Tests (`public/breeding/planta.webp`, `public/breeding/agua.webp`, `src/components/breedingZoneBackdrop.ts`, `tests/engine/*.test.ts`):**
  - Registrados `planta` y `agua` en `DEDICATED_BREEDING_ZONES` y verificados automáticamente en `tests/data/habitatAssets.test.ts`.
  - Actualizados tests heredados a fórmulas proporcionales y añadido test dedicado del Paso 63 en `tests/engine/rebalanceAndEggShop.test.ts` (**142/142 tests Vitest** en verde).

### 3. Resultado Operativo
- El Paso 63 queda cerrado y fusionado en `main` en `v0.64.0` (`eslint` 0/0, `vitest` 142/142 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 64.0** (`pasos/paso_64.md`).



---

## [v0.64.1] - Ajuste Móvil iOS y Nombres Propios de Mapas por Nivel (Fuego 1–10)
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (iteración de pulido previa al **Paso 64.0**)

### 1. Qué se ha hecho
- Simplificado el botón central del selector de hábitats en móvil iOS (`HabitatsView.tsx`) dejando únicamente `[Icono] + [Tipo]` (y `🔒` si está bloqueado) más `▾` (y `⚠️N` solo si hay avisos en otros hábitats), eliminando `Nv.X`, `ocupación/capacidad`, coste y `X/18` redundantes para evitar truncados como `"F..."`.
- Añadidos los 10 nombres propios de la escalera visual de **Fuego** (`Nv. 1` *Rincón Volcánico* → `Nv. 7` *Caldera Volcánica* → `Nv. 10` *Santuario del Volcán*) y propagados a toda la UI y mensajes del juego mediante `getHabitatDisplayName(habitatId, level)` con fallback automático al nombre base del bioma.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo y variantes (`src/data/habitatCollisions.ts`, `src/data/habitats.ts`):** Añadido `name?: string` a `HabitatVisualVariant` en los 9 escalones de Fuego (`lv1..lv10`, con `Nv. 7` usando *Caldera Volcánica*) y exportado `getHabitatDisplayName()`.
- **UI y Motor (`HabitatScene.tsx`, `HabitatsView.tsx`, `HabitatBreedingPanel.tsx`, `AllBreedingZonesPanel.tsx`, `BreedingZoneCard.tsx`, `BreedingZoneDetail.tsx`, `AssignPcToZoneModal.tsx`, `SpeciesDetailSheet.tsx`, `ShopView.tsx`, `CaptureScene.tsx`, `NewGameStarterModal.tsx`, `constants.ts`, `habitatEngine.ts`, `breedingZoneEngine.ts`, `shopEngine.ts`, `gameStore.ts`):** Sustituido el nombre estático `config.name` por `getHabitatDisplayName(habitatId, level)` en todos los contextos vinculados al nivel real del hábitat.
- **Tests (`tests/data/habitatAssets.test.ts`):** Añadido test de los 10 nombres de Fuego y fallback por defecto (**143/143** tests Vitest en verde).

### 3. Resultado Operativo
- Iteración cerrada e integrada en `main` en `v0.64.1` (`eslint` 0/0, `vitest` 143/143 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado sigue siendo el **Paso 64.0** (`pasos/paso_64.md`).



---

## [v0.65.0] - Paso 64.0: Pestaña Global de Cría, Settings en Cascada y Flujo PC ↔ Cría ↔ SafariDex
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (incluye micro-lote de arte SoulSilver `2/2`: `breeding/normal.webp` y `breeding/volador.webp`)

### 1. Qué se ha hecho
- Promovida la Vista Global de Zonas de Cría a **5.ª pestaña principal (`Cría`, en 2.º lugar de `NavBar`)** con nuevo icono pixel-art `EggNestIcon` y el badge `⚠️` de alertas (`grid-cols-5` en móvil iOS + barra superior PC), eliminando el botón redundante dentro de `HabitatsView`.
- Implementada la **cascada de Settings de Cría en bloque (`Global → Hábitat → Zona`)** 100 % retrocompatible con `saveVersion: 2`: valores globales por defecto editables en `SettingsModal` (reorganizado en **3 pestañas**: `🧬 Cría`, `☁️ Cuenta y datos` y `🛠️ Dev` solo en desarrollo) y desde la cabecera de `Cría`, override opcional por hábitat en `HabitatBreedingPanel`, y override/restablecimiento por zona en `BreedingZoneDetail`, conservando intactas las zonas personalizadas previas.
- Añadidas en `SafariDexView` tarjetas **`?` sin spoilers** (sin nombre ni imagen) **únicamente para especies faltantes ya obtenibles** mediante evolución directa o cría desde especies descubiertas (ej. con *Pikachu* aparecen 3 `?`: *Raichu*, *Raichu de Alola* y *Pichu*), con filtro rápido `Obtenibles ?`.
- Renovado el flujo **`PC ↔ Cría ↔ Hábitats`**:
  - Aviso visual de **línea evolutiva no descubierta** en los selectores de asignación a Zona de Cría y filtro `📖 Evo faltante` en `PcHubView`.
  - Flujo de asignación inteligente (`AssignPcToZoneModal` y `SendFamilyToBreedingModal`) con elección **`Solo uno`** / **`Mejor pareja (♂+♀)`** / **`Completar con Ditto`** (cuando falta un género o es especie sin género y hay Ditto libre en PC), gestión de excedentes (`Dejar en PC` / `Traer a cola de Cría` / `Mandar al hábitat`) y opción confirmada de liberar zonas ocupadas devolviendo Pokémon al PC y objetos a la mochila.
  - Acción masiva **`🌿 Mandar excedentes a hábitats`** en `PcHubView` (`BulkSendToHabitatModal`) que protege los **2 mejores (1 `♂` y 1 `♀`)** de cada especie, Ditto, Legendarios y Zonas de Cría, y solicita **decisión individual** dentro del modal para cada Shiny o Perfecto sobrante.
  - Visualización directa del **requisito exacto de evolución** en la tarjeta de cada pre-evolución dentro de `BreedingZoneDetail` (con alerta ámbar cuando falta un objeto evolutivo en el Slot Evolutivo).
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generados e integrados `public/breeding/normal.webp` y `public/breeding/volador.webp` (`480×160` WebP, `6/18` Zonas de Cría dedicadas).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor (`src/types/index.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/habitatEngine.ts`, `src/engine/breedingEngine.ts`, `src/engine/incubationEngine.ts`):**
  - Añadidos `BreedingZoneSettings`, `resolveEffectiveZoneSettings()`, `updateGlobalBreedingSettings()`, `updateHabitatBreedingSettingsOverride()`, `resetBreedingZoneOptionsToInherited()`, `getZoneVacateSummary()`, `vacateBreedingZone()` y `assignFamilyToBreedingZone()`.
  - Añadidos `getObtainableMissingDexEntries()` y `getFamilyMissingDexInfo()` en `evolutionEngine.ts`, y `previewBulkSendPcToHabitats()` / `executeBulkSendPcToHabitats()` en `habitatEngine.ts`.
- **Store y UI (`src/store/gameStore.ts`, `src/input/types.ts`, `src/components/NavBar.tsx`, `src/components/BreedingSettingsEditor.tsx`, `src/components/SendFamilyToBreedingModal.tsx`, `src/components/BulkSendToHabitatModal.tsx`, `src/components/SettingsModal.tsx`, `src/components/AssignPcToZoneModal.tsx`, `src/components/AllBreedingZonesPanel.tsx`, `src/components/HabitatBreedingPanel.tsx`, `src/components/BreedingZoneDetail.tsx`, `src/views/PcHubView.tsx`, `src/views/SafariDexView.tsx`, `src/views/HabitatsView.tsx`, `src/App.tsx`):**
  - Integración completa de la 5.ª pestaña `breeding`, 3 pestañas en `SettingsModal` y todos los nuevos flujos con DRY.
- **Arte y Tests (`public/breeding/normal.webp`, `public/breeding/volador.webp`, `src/components/breedingZoneBackdrop.ts`, `tests/engine/step64Flows.test.ts`):**
  - Suite ampliada a **148/148 tests Vitest** en verde.

### 3. Resultado Operativo
- El Paso 64 queda cerrado y fusionado en `main` en `v0.65.0` (`eslint` 0/0, `vitest` 148/148 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 65.0** (`pasos/paso_65.md`).



---

## [v0.66.0] - Paso 65.0: Rediseño Minimalista de Hábitats con Popups HGSS y Arte Veneno/Tierra
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (incluye micro-lote de arte SoulSilver `2/2`: `breeding/veneno.webp` y `breeding/tierra.webp`)

### 1. Qué se ha hecho
- Rediseñada por completo la pestaña **Hábitats** para eliminar el scroll vertical innecesario en iOS y PC manteniendo acceso instantáneo a toda la gestión mediante popups HGSS (`.hgss-window`):
  - Eliminada la tarjeta fija de *Mejora de Área* y sustituida por un botón compacto **`↑`** en la esquina superior derecha de `HabitatScene` (agrupado limpiamente con `↻` cuando hay varias páginas, resaltado cuando hay saldo suficiente y con badge `MAX` en `Nv. 10`), que abre el **Popup de Mejora de Área** con plazas, visibles en ruta y topes de cría/incubación.
  - Eliminados todos los bloques inferiores (*Alojados*, *Disponibles compatibles*, *10 últimas* y *Top 10*) y sustituida la barra de 3 métricas por **4 ventanas métricas clicables** (`grid-cols-2 sm:grid-cols-4`):
    1. **Ocupación (`X / Y`):** abre el popup de **Alojados** con botón `A PC` y una ranura destacada **`+ Alojar en hueco libre (N plazas)`** que conmuta dentro del mismo modal a **Disponibles compatibles** (con búsqueda rápida y confirmación de seguridad `⚠️` al exponer último ejemplar/género).
    2. **Variedad (`N especies`):** abre el listado limpio de **1 línea por especie** alojada en el hábitat con su cantidad (`×N`), sin mezclar datos de PC ni Cría.
    3. **Especiales (`✨ X · ♛ Y` + `⭐ Z` si hay perfectos):** abre el listado de especiales alojados mostrando la aportación exacta en **`+PE`** de cada ejemplar (`✨ +10`, `♛ +10`, `⭐ +1` y total).
    4. **Capturas (10):** muestra en la tarjeta el acumulado en `₽` de las **10 últimas capturas** del hábitat y al pulsar abre el popup con pestañas **`🕒 10 últimas`** y **`💎 Top 10 caras`**.
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generados, recortados a `480×160` WebP e integrados `public/breeding/veneno.webp` (`27,6 KB`) y `public/breeding/tierra.webp` (`23,8 KB`) en `DEDICATED_BREEDING_ZONES` (`8/18` Zonas de Cría dedicadas).

### 2. Cómo se hizo (Detalle Técnico)
- **Modales extraídos (`src/components/HabitatModals.tsx`):** creados `HabitatUpgradeModal`, `HabitatOccupancyModal`, `HabitatVarietyModal`, `HabitatSpecialsModal` y `HabitatCapturesModal` con `data-focus-scope="modal"`, cierre por `Escape`/backdrop y estética HGSS, reduciendo `HabitatsView.tsx` en `~260` líneas sin alterar `saveVersion: 2`.
- **Escena y vista (`src/components/HabitatScene.tsx`, `src/views/HabitatsView.tsx`):** integración de controles agrupados `↻` + `↑` en `top-2.5 right-2.5` y cierre automático del modal activo al cambiar de hábitat.
- **Arte y Tests (`public/breeding/veneno.webp`, `public/breeding/tierra.webp`, `src/components/breedingZoneBackdrop.ts`, `tests/data/habitatAssets.test.ts`):** validación automática de dimensiones `480×160` y límites de corral en `148/148` tests Vitest.

### 3. Resultado Operativo
- El Paso 65 queda cerrado y fusionado en `main` en `v0.66.0` (`eslint` 0/0, `vitest` 148/148 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 66.0** (`pasos/paso_66.md`).




---

## [v0.67.0] - Paso 66.0: Tarjetas Inferiores de Incubadoras y Zonas de Cría en Hábitats y Arte Roca/Eléctrico
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (incluye micro-lote de arte SoulSilver `2/2`: `breeding/roca.webp` y `breeding/electrico.webp`)

### 1. Qué se ha hecho
- Eliminada la barra/botón superior de `🧬 Zonas de Cría` encima de `HabitatScene` en la pestaña **Hábitats** (`HabitatsView.tsx`), dejando el mapa directamente al principio tanto en móvil como en PC, y retiradas las props huérfanas `initialBreedingTarget` / `onConsumeBreedingTarget`.
- Añadidas debajo de las 4 métricas (`Ocupación`, `Variedad`, `Especiales`, `Capturas (10)`) **2 tarjetas compactas HGSS** (`grid-cols-2`) que mantienen 0 scroll vertical incluso en `Nv. 10`:
  1. **`🥚 Incubadoras`:** muestra `X / Y` activas y la cuenta atrás del próximo huevo (o disponibilidad/coste de la siguiente incubadora), abriendo el nuevo popup HGSS `HabitatIncubatorsModal` (huevos ordenados por menor tiempo restante, barras de progreso, huecos libres y botón `+ Incubadora`).
  2. **`🧬 Zonas de Cría`:** muestra `X / Y` ocupadas y badge `⚠️ N` (con borde ámbar) cuando hay avisos en el hábitat, abriendo `HabitatBreedingPanel` simplificado (centrado exclusivamente en las Zonas de Cría con retorno limpio `← Volver a {Hábitat}`, sin incubadoras duplicadas).
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generados, recortados a `480×160` WebP e integrados `public/breeding/roca.webp` (`25,6 KB`) y `public/breeding/electrico.webp` (`27,1 KB`) en `DEDICATED_BREEDING_ZONES` (`10/18` Zonas de Cría dedicadas).

### 2. Cómo se hizo (Detalle Técnico)
- **UI y Modales (`src/views/HabitatsView.tsx`, `src/components/HabitatModals.tsx`, `src/components/HabitatBreedingPanel.tsx`):**
  - Añadido `HabitatIncubatorsModal` en `HabitatModals.tsx` con `data-focus-scope="modal"` y cierre por `Escape`/backdrop; eliminado el bloque duplicado de incubadoras de `HabitatBreedingPanel.tsx` y añadido `onBack` directo a la vista del hábitat; al cambiar de hábitat se resetea `habitatSubView` a `'safari'`.
- **Arte y Tests (`public/breeding/roca.webp`, `public/breeding/electrico.webp`, `src/components/breedingZoneBackdrop.ts`, `tests/data/habitatAssets.test.ts`):**
  - Registro en `DEDICATED_BREEDING_ZONES` y verificación automática de dimensiones `480×160` y límites seguros de corral en `148/148` tests Vitest (`saveVersion: 2` intacto).

### 3. Resultado Operativo
- El Paso 66 queda cerrado y fusionado en `main` en `v0.67.0` (`eslint` 0/0, `vitest` 148/148 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 67.0** (`pasos/paso_67.md`).




---

## [v0.68.0] - Paso 67.0: Ajuste de Felicidad sin Hábitats Activos (Opción A) y Arte Lucha/Psíquico
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (incluye micro-lote de arte SoulSilver `2/2`: `breeding/lucha.webp` y `breeding/psiquico.webp`)

### 1. Qué se ha hecho
- Retirado el sumando de **Hábitats activos** (`15` pts) de la fórmula de Felicidad del Safari (`SatisfactionBreakdown`), ya que los hábitats activos cumplen su papel aportando variedad de arquetipos especialistas de entrenadores y no deben inflar la felicidad estando vacíos.
- Redistribuidos los `100` puntos de Felicidad según la **Opción A**:
  - **Población exhibida (`0..1000`):** `30` pts *(+5)*
  - **Variedad global (`0..1000` esp.):** `40` pts *(+5)*
  - **Calidad genética media (IVs y ★):** `20` pts *(+5)*
  - **Especiales (`✨` y `♛`):** `10` pts *(sin cambios)*
- Actualizado el modal de desglose de Felicidad en `SafariHeader.tsx` (4 filas limpias con sus nuevos topes) y los tests en `rebalanceAndEggShop.test.ts` (validando `0/100` en Safari vacío e invariancia al desbloquear hábitats vacíos).
- Completado el **micro-lote de arte SoulSilver (`2/2`)**: generados, recortados a `480×160` WebP e integrados `public/breeding/lucha.webp` (`27,4 KB`) y `public/breeding/psiquico.webp` (`26,9 KB`) en `DEDICATED_BREEDING_ZONES` (`12/18` Zonas de Cría dedicadas).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor y UI (`src/engine/constants.ts`, `src/engine/economyEngine.ts`, `src/components/SafariHeader.tsx`, `tests/engine/rebalanceAndEggShop.test.ts`):**
  - Eliminada `SATISFACTION_HABITATS_CAP` y el campo `habitats` de `SatisfactionBreakdown`; actualizados pesos a `30/40/20/10` sin cambios en `saveVersion: 2`.
- **Arte y Tests (`public/breeding/lucha.webp`, `public/breeding/psiquico.webp`, `src/components/breedingZoneBackdrop.ts`, `tests/data/habitatAssets.test.ts`):**
  - Registro en `DEDICATED_BREEDING_ZONES` y verificación automática de dimensiones `480×160` y límites seguros de corral en `148/148` tests Vitest.

### 3. Resultado Operativo
- El Paso 67 queda cerrado y fusionado en `main` en `v0.68.0` (`eslint` 0/0, `vitest` 148/148 y `tsc -b && vite build` PWA 77 entradas en verde). El siguiente hito planificado es el **Paso 68.0** (`pasos/paso_68.md`).





---

## [v0.68.1] - Auditoría Integral de Motor, Cloud Sync, UI/Gamepad y Tests
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (mantenimiento correctivo transversal sobre `v0.68.0`, rama `fix-0.68.1-auditoria`)

### 1. Qué se ha hecho
- Auditoría exhaustiva de todo el código fuente (`src/engine/`, `src/persistence/`, `src/store/`, `src/hooks/`, `src/views/`, `src/components/`, `vite.config.ts` y `tests/`) corrigiendo **8 bugs críticos y 11 medios** sin alterar `saveVersion: 2`:
  - **Motor de simulación:** drenaje de `pendingAutoRelease` respetando la cascada heredada (`Zona → Hábitat → Global`), cría cruzada en `areBreedersCompatible` / `evaluateBreedingZoneStatus`, eliminación del doble conteo de Shinies pre-evolucionados en `waiting_evolution`, habilitación de Legendarios en `getBreedingTargetsForPokemon` (pueden criar con Ditto sin problema) con protección universal contra autosuelta del **último macho, última hembra o último ejemplar sin género** (igual para todas las especies), actualización v2 de `chooseEvolutionBranch`, conservación del remanente `dt` al poner huevos, preservación de objetos equipados en `replaceBreederInBreedingZone`, no-op al reasignar el mismo slot en `assignPokemonToBreedingZone`, proyección ★ a etapa final en `calculateVisitorCaptureReward` y hora simulada por sub-paso en `simulateTick` (Cosmoem).
  - **Cloud Sync y Persistencia:** `FirebaseCloudSaveRepository.pull()` lanza error en versiones futuras (`> v2`) o JSON corrupto evitando sobrescrituras destructivas en Firestore; serialización compacta (`compact: true`) en `localStorage` y Firestore (~40–60 % menos tamaño); `persistNow({ passive: true })` en `tickLive` y `handleVisibilityResume`, limpieza de `visitorReports` al cargar desde la nube y guarda `syncInFlightRef` antes de resetear `reconciledRef`.
  - **UI, Modales/Gamepad, iOS y Tests:** bloqueo centralizado de `LB`/`RB` (`[`/`]`) y cierre `B`/`Esc` para los 13+ modales hijos con `[data-focus-scope="modal"]`, pausa de RAF en segundo plano en `BreedingZoneScene`, `"Pareja ✓"` por grupo evolutivo real en `CaptureScene`, salto automático a `Cuenta y datos` ante conflictos cloud en `SettingsModal`, HTML/ARIA válido en `PcHubView`, `safe-area-inset` en modales iOS, `theme_color` `#202731`, `pkfary-breeding-hgss-v2`, `playwright.config.ts` multiplataforma, actualización de `tests/e2e/pkfary.spec.ts` a `v0.68` y 7 nuevos tests unitarios de regresión (`tests/engine/auditRegressions.test.ts`).

### 2. Resultado Operativo
- Auditoría `v0.68.1` fusionada en `main` (`eslint` 0/0, `vitest` 21 suites / 155 tests, `tsc -b && vite build` PWA 77 entradas en verde). Siguiente hito planificado: **Paso 68.0** (`pasos/paso_68.md`).



---

## [v0.69.0] - Paso 68.0: Cierre 18/18 Zonas de Cría Dedicadas SoulSilver
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Completado el **`18/18` (100 %)** de las **Zonas de Cría dedicadas SoulSilver** (`public/breeding/<type>.webp`, `480×160` WebP) generando 1 a 1, recortando con Pillow (`py`) e inspeccionando visualmente los 6 últimos tipos pendientes:
  - `hielo.webp` (`29,9 KB`), `fantasma.webp` (`23,9 KB`), `siniestro.webp` (`22,3 KB`), `acero.webp` (`25,4 KB`), `hada.webp` (`30,6 KB`) y `dragon.webp` (`25,8 KB`).
- Registrados los 6 nuevos biomas en `DEDICATED_BREEDING_ZONES` dentro de `src/components/breedingZoneBackdrop.ts` (`18/18` activos sin overlays procedurales ni textos) y blindada la cobertura completa `18/18` en `tests/data/habitatAssets.test.ts`.

### 2. Resultado Operativo
- El Paso 68 queda cerrado y fusionado en `main` en `v0.69.0` (`eslint` 0/0, `vitest` 21 suites / 155 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 69.0** (`pasos/paso_69.md`).


---

## [v0.69.1] - Acceso Toggle de Zonas de Cría en Cabecera (4 Pestañas) y Estado «Sin criar»
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado (ajuste UX transversal sobre `v0.69.0`, rama `fix-0.69.1-header-breeding`)

### 1. Qué se ha hecho
- Reubicado el acceso global a **Todas las Zonas de Cría** en la esquina superior derecha de `SafariHeader` (mismo tamaño que los botones de utilidad, icono `EggNestIcon` a la izquierda del reporte de visitantes `🎫`, con badge ámbar de avisos y comportamiento **toggle** que regresa a la última pestaña visitada), devolviendo `NavBar` a **4 pestañas** (`Hábitats`, `Explorar`, `PC`, `Tienda`) tanto en móvil (`grid-cols-4`) como en escritorio.
- Añadido el nuevo estado **`Sin criar`** (`bucket: 'inactive'`) en la vista global de Zonas de Cría (`AllBreedingZonesPanel`, `getOrderedGlobalBreedingZones`) con filtro rápido propio y orden `⚠️ Atención → Activas → Sin criar → Vacías`, separando las zonas sin pareja válida (un solo progenitor, sin reproductores o progenitores aún sin evolucionar) y mostrando chips claros en `BreedingZoneCard` (`🌱 Creciendo`, `Falta ♀`/`Falta ♂`/`Falta Ditto`, `Sin reproductores`).

### 2. Cómo se hizo (Detalle Técnico)
- **Cabecera y navegación (`src/components/SafariHeader.tsx`, `src/components/NavBar.tsx`, `src/input/types.ts`, `src/App.tsx`, `tests/e2e/pkfary.spec.ts`):** `MAIN_TAB_ORDER` reducido a 4 pestañas, gestión de `lastNonBreedingTab` para toggle + `B`/`Esc` + `LB`/`RB` sin índices rotos y ajuste de padding móvil en el HUD para `375 px`.
- **Motor y vista de Zonas de Cría (`src/engine/breedingZoneEngine.ts`, `src/components/AllBreedingZonesPanel.tsx`, `src/components/BreedingZoneCard.tsx`, `tests/engine/breedingEngine.test.ts`):** Ampliado `GlobalBreedingZoneBucket` con `'inactive'` cuando `!status.needsAttention && !status.hasValidPair`, añadido filtro y bloque `Sin criar`, chips por motivo en tarjeta y test unitario específico (`156/156` tests Vitest).

### 3. Resultado Operativo
- Ajuste `v0.69.1` integrado en `main` (`eslint` 0/0, `vitest` 21 suites / 156 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). Siguiente hito planificado: **Paso 69.0** (`pasos/paso_69.md`).


---

## [v0.70.0] - Paso 69.0: Hábitats Progresivos Nv. 1 (Bicho y Planta + Regla Oficial 18 × 10)
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Fijada oficialmente en `PLAN_DE_ACCION.md` la **regla `18 × 10` idéntica a `fuego`** para todos los hábitats (`Nv. 1` `384×192` → `Nv. 10` `768×384`, con nombre propio por nivel y máscara conexa `24×12`), retirando la excepción de `planta_t1.webp` como `Nv. 1`.
- Generados 1 a 1 estilo Pokémon SoulSilver, recortados a `768×384` WebP e integrados los 2 primeros mapas `Nv. 1` nuevos (cerrando **`3/18`** junto a `fuego_lv1`):
  - `public/habitats/bicho_lv1.webp` (`107,8 KB`) — ***Rincón de los Insectos*** (`384×192`, `minLevel: 1, maxLevel: 1`, `48` casillas caminables conexas).
  - `public/habitats/planta_lv1.webp` (`108,9 KB`) — ***Claro Esmeralda*** (`384×192`, `minLevel: 1, maxLevel: 1`, `42` casillas caminables conexas).
- Recolocado `planta_t1.webp` a **`Nv. 4`** (`minLevel: 4, maxLevel: 4`, `512×256`, ***Senda Esmeralda***, `73` casillas), replicando 1:1 la estructura de `fuego_t1.webp`.
- Pospuestos `agua_lv1`..`veneno_lv1` al Paso 70.0 al agotarse temporalmente la cuota de `gemini-nano-banana-3` (`HTTP 429 RESOURCE_EXHAUSTED`, sin reintentos).

### 2. Cómo se hizo (Detalle Técnico)
- **Colisiones y nombres por nivel (`src/data/habitatCollisions.ts`):** añadidas `BICHO_LV1_MASK` y `PLANTA_LV1_MASK` calibradas visualmente sobre rejilla `24×12`, registradas en `ILLUSTRATED_LEVEL_VARIANTS` con `canvasWidth: 384, canvasHeight: 192`, y actualizada la entrada `planta/t1` a `Nv. 4` (`512×256`).
- **Tests (`tests/data/habitatAssets.test.ts`):** ampliadas las aserciones de resolución de variantes (`bicho` Nv. 1/2, `planta` Nv. 1/2/4/5), progresión estricta de casillas caminables (`bicho_lv1 < bicho`, `planta_lv1 < planta_t1 < planta`), conectividad BFS y `getHabitatDisplayName`.

### 3. Resultado Operativo
- El Paso 69 queda cerrado y fusionado en `main` en `v0.70.0` (`eslint` 0/0, `vitest` 21 suites / 156 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 70.0** (`pasos/paso_70.md`).


---

## [v0.71.0] - Paso 70.0: Resumen de Expedición, QoL de Captura/Cría/PC y Limpieza de Código Muerto
* **Fecha:** 2026-12-28
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Resumen de Expedición y *Repetir zona*:** Añadido historial estructurado `encounterHistory` (capturados, nuevos en SafariDex, huidos, retirados, destino y Safari Balls lanzadas) en `expeditionEngine.ts` y tarjeta resumen HGSS al cerrar la expedición en `CaptureScene.tsx` / `ExpeditionView.tsx`, con botones directos **`Repetir con pase`** (si hay pases), **`Repetir zona (X ₽)`** y **`Volver al mapa`**.
- **QoL de Captura, Zonas de Cría y PC:**
  - Badges tácticos **`Comiendo`** / **`Enfadado`** en la placa del Pokémon salvaje y subtítulos compactos (`-Huida · -Captura` / `+Captura · +Huida`) en `CaptureScene.tsx`.
  - Botón de **equipado en 1 clic (`Equipar [Objeto]`)** dentro del banner de piedra/objeto evolutivo faltante en `BreedingZoneDetail.tsx` cuando hay stock libre en Mochila (e indicación de precio en Tienda o unidades en uso en caso contrario).
  - Limpieza del filtro redundante `Evolución` en la barra rápida de `PcHubView.tsx` (manteniendo el aviso superior de evoluciones ramificadas pendientes).
- **Limpieza de código muerto (Paso 11) y Backlog:** Eliminados `GardenView.tsx`, `gardenEngine.ts`, `recipes.ts`, `eggShopEngine.ts`, `gardenEngine.test.ts` y sus métodos/inicializaciones huérfanas en `gameStore.ts` y `src/engine/index.ts`, preservando intactos los campos opcionales de `SaveState` (`saveVersion: 2`). Añadidos al Backlog de `PLAN_DE_ACCION.md`: Visitantes Especiales / Encargos Diarios + PE, Hitos de SafariDex y Audio retro HGSS.

### 2. Resultado Operativo
- El Paso 70 queda cerrado y fusionado en `main` en `v0.71.0` (`eslint` 0/0, `vitest` 20 suites / 153 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 71.0** (`pasos/paso_71.md`).



---

## [v0.72.0] - Paso 71.0: Catálogo Oficial PokéAPI (Tipos y Habilidades WikiDex ES)
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Sustituidos los **tipos** y **habilidades** heredados del ROM-hack *Pokémon ChirlGold* en `src/data/species.json` por los datos oficiales **Gen 9 en español de España (WikiDex ES)** desde **PokéAPI** para las **`1.052/1.052` especies** (incluidas las `27` formas regionales congeladas `10000..10026`), mediante un script ETL reproducible sin scraping HTML.

### 2. Cómo se hizo (Detalle Técnico)
- **Script ETL (`scripts/sync-pokeapi-types-abilities.mjs`):**
  - Descarga directa de los CSV oficiales de PokéAPI (`pokemon.csv`, `pokemon_species.csv`, `pokemon_types.csv`, `pokemon_abilities.csv`, `abilities.csv`, `ability_names.csv` y `type_names.csv`), con modo `--dry-run` y validación estricta `1.052/1.052` + verificación cruzada de los 18 tipos y del National Dex ID (`0` errores, `0` avisos de cruce y `0` habilidades sin traducción ES).
  - Mapeo explícito de las `27` formas regionales `10000..10026` (`REGIONAL_POKEAPI_IDENTIFIER_BY_ID`) y resolución de formas por defecto vía `pokemon_species.csv` → `pokemon.csv` (`is_default === '1'`).
  - Actualización exclusiva de `types` (**47 especies** corregidas a oficial Gen 9, p. ej. *Blastoise*, *Ninetales*, *Parasect*, *Venomoth*, *Ponyta/Rapidash*, *Magmar*, *Meganium*, *Typhlosion*, *Feraligatr*) y `abilities` (**665 especies** actualizadas en orden slot 1 → slot 2 → oculta sin abreviaturas NDS, recuperando además `Coránima` para `#851 Magearna`), con saneamiento temporal de `bestAbilities` hasta su retirada en el Paso 72.0.
- **Tests (`tests/speciesCatalog.test.ts`, `tests/engine/breedingEngine.test.ts`, `tests/engine/pokemonFactoryAndHabitats.test.ts`):**
  - Añadido test integral del Paso 71.0 verificando `1.052/1.052` especies (`1–2` tipos válidos sin duplicados, `1–3` habilidades oficiales no vacías sin duplicados, `bestAbilities ⊆ abilities` y muestras oficiales) y actualizados los 2 literales heredados de ChirlGold (`Caterpie` oculta `Fuga` y `#851 Magearna` con `Coránima`).

### 3. Resultado Operativo
- El Paso 71 queda cerrado y fusionado en `main` en `v0.72.0` (`eslint` 0/0, `vitest` 20 suites / 154 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 72.0** (`pasos/paso_72.md`).


---

## [v0.73.0] - Paso 72.0: Selector Estratégico de Naturaleza y Habilidad en Zona de Cría
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Retirada completa de los sesgos fijos globales `bestNatures` y `bestAbilities` en motor, economía y UI, sustituyéndolos por **selectores estratégicos opcionales por Zona de Cría** (`targetNature` y `targetAbility`, `Ninguna` por defecto = igualdad total por IVs) con prioridad estricta **Opción A** (`2 > 1 > 0` objetivos cumplidos → IVs / `6×31` / etapa / nivel) en ranking, alertas `⚠️`, retención en cola y `autoReplaceBreeders`.
- Redefinido **`⭐ Perfecto`** global como estrictamente **`6×31 IVs`** (`calculateIvTotal === 186`, incluyendo pre-evoluciones ramificadas y manteniendo `+1 PE` en capturas de visitantes), y retirados los multiplicadores `×1,15` de naturaleza/habilidad en `calculateVisitorCaptureReward()`.
- Incorporados los modificadores oficiales de las **25/25 naturalezas** (`+Atq / -AtE`, `Neutra`…) y las **286/286 descripciones oficiales ES de habilidades** extraídas de PokéAPI para poder decidir objetivos directamente dentro de la app sin consultar guías externas.

### 2. Cómo se hizo (Detalle Técnico)
- **Motor y Tipos (`src/types/index.ts`, `src/engine/pokemonFactory.ts`, `src/engine/economyEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/habitatEngine.ts`, `src/store/gameStore.ts`):**
  - Añadidos `targetNature?: NatureId | null` y `targetAbility?: string | null` en `BreedingZoneState` (`saveVersion: 2` 100 % compatible) con reseteo automático al vaciar/reasignar la zona.
  - Simplificado `remapAbilityForEvolution()` a mapeo puro (nombre exacto → mismo índice de slot → slot 0), añadidos `projectAbilityToSpecies()`, `evaluateBreedingTargetMatch()`, `comparePokemonQualityForZoneDesc()`, `isCandidateBetterBreederForZone()`, `resolveZoneTargetSpecies()`, `getZoneBreedingTargets()` y `updateBreedingZoneTargets()`.
  - `calculateGeneticScore()` queda neutro en `IVs (0..186) + Shiny (+40)`.
- **Datos Oficiales de Naturalezas y Habilidades (`src/data/natures.ts`, `scripts/sync-pokeapi-ability-descriptions.mjs`, `src/data/abilityDescriptions.json`, `src/data/abilities.ts`):**
  - Tabla tipada de las 25 naturalezas y script ETL RFC-4180 sobre `ability_names.csv` + `ability_flavor_text.csv` (`language_id = 7`, versión más reciente) cubriendo `286/286` habilidades.
- **UI y Tests (`src/components/BreedingZoneDetail.tsx`, `src/components/SpeciesDetailSheet.tsx`, `tests/`):**
  - Nueva tarjeta `🎯 Objetivos de Cría` con desplegable de naturalezas (`Firme (+Atq / -AtE)`), selector de habilidad de la especie objetivo y lista clicable compacta con las `1–3` descripciones oficiales ES; eliminados los `★` globales y añadido resaltado `🎯` en padres, cola y selector del PC.
  - Añadidos tests unitarios para Opción A, reseteo de objetivos y cobertura `25/25` naturalezas + `286/286` descripciones ES (**20 suites / 156 tests** en verde).

### 3. Resultado Operativo
- El Paso 72 queda cerrado y fusionado en `main` en `v0.73.0` (`eslint` 0/0, `vitest` 20 suites / 156 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 73.0** (`pasos/paso_73.md`).


---

## [v0.73.1] - Paso 72.1: Rediseño Minimalista Móvil (Cría/PC/SafariDex), Rancho `4` Plazas y Fix Incubadoras
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado *(fuera de plan previo al Paso 73.0)*

### 1. Qué se ha hecho
- **Rediseño minimalista iOS en Zona de Cría (`BreedingZoneDetail`, `BreedingZoneScene`):**
  - Cabecera superior en 1 sola línea (`←` | Sprite + Nombre + solo `TypeIcon` | `+` + `⚙️`), eliminando el texto `Opciones` y la barra intermedia; al pulsar `+` se despliega entre cabecera y escena el bloque compacto de 2 filas (`Slot Evolutivo | Slot Especial` y `Naturaleza | Habilidad [i]`), con descripciones de habilidades en popup modal y efectos de objetos dentro del desplegable.
  - Reubicados `💞 Buscar pareja` (en el slot vacío faltante o en el menú de Ditto) y `✨ Evoluciona aquí` (badge pequeño por Pokémon).
  - Eliminada la tarjeta de progreso/cuenta atrás de cría (manteniendo solo una tira ámbar de 1 línea si hay pausa real), y corazones pixel-art en `BreedingZoneScene` visibles exclusivamente cuando la pareja tiene afinidad consolidada (`status.affinityEstablished`).
- **Rancho de `4` plazas (`2` pareja + `4` rancho = `6` máx.) y tarjetas en paralelo `2×2`:**
  - Ajustado `MAX_BACKLOG_PER_GROUP = 4` con migración idempotente `trimBreedingZoneQueuesToCap()` en carga/importación/sync cloud devolviendo excedentes `> 4` al PC sin pérdida.
  - Renombrada *Cola / Evaluación* a **Rancho (`x/4`)** en cuadrícula `grid-cols-2` con huecos vacíos punteados `+`.
  - Pareja de Cría (`♂` izda | `♀` dcha), Rancho y Ficha del PC (`SpeciesDetailSheet`) unificados en cuadrícula `grid-cols-2` con IVs compactos (`3×2` móvil / `6×1` PC), sin `% IVs` ni `Score`, y popup de acciones `⋯`.
- **Navegación móvil de Hábitats, Zonas de Cría y SafariDex:**
  - Ocultado el selector superior de hábitats (`◀ [Tipo ▾] ▶`) en submenús móviles de `HabitatsView` (manteniendo el panel `2×9` en PC) y memorizado `lastVisitedHabitatId` en `App.tsx` para volver al último hábitat visitado al pulsar `Hábitats` en la barra inferior.
  - Paralelizadas en `grid-cols-2` y limpiadas `BreedingZoneCard`, `AllBreedingZonesPanel` y `HabitatBreedingPanel`.
  - `SafariDexView` en `grid-cols-2 lg:grid-cols-3` con orden estricto por `#número` (intercalando los `?` obtenibles en su posición real) y retirada del filtro `10000+`.
- **Fix del bloqueo prematuro de incubadoras (`breedingEngine.ts`, `breedingZoneEngine.ts`):**
  - Las parejas siguen gestando normalmente de `0 %` a `100 %` aunque las incubadoras del hábitat estén llenas, pausándose en `🥚 Incubadoras llenas` únicamente al alcanzar el `100 %` si sigue sin quedar hueco libre (evitando que 1 pareja de Charizard `30 min / 60 min` se pause en `2/2`).

### 2. Resultado Operativo
- El Paso 72.1 queda cerrado y fusionado en `main` en `v0.73.1` (`eslint` 0/0, `vitest` 20 suites / 157 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado sigue siendo el **Paso 73.0** (`pasos/paso_73.md`).



---

## [v0.74.0] - Paso 73.0: Cría Universal (excepto 19 Bebés por Tiempo) y Bloqueo Regional
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Cría Universal sin parejas mixtas:** habilitada la cría para todas las etapas evolutivas (incluyendo mezcla de etapas dentro de la misma línea, como *Charmander + Charizard* o *Pikachu + Raichu*) excepto los **19 Pokémon bebé oficiales**, rechazando parejas mixtas de ramas/formas regionales y parejas de distinto `baseStageId` (manteniendo intactas las `CROSS_SPECIES_BREEDING_PAIRS` monogénero y *Ditto*).
- **19 Pokémon Bebé congelados en Nv. 1 con evolución por tiempo:** `Pichu`, `Cleffa`, `Igglybuff`, `Togepi`, `Tyrogue`, `Smoochum`, `Elekid`, `Magby`, `Azurill`, `Wynaut`, `Budew`, `Chingling`, `Bonsly`, `Mime Jr.`, `Happiny`, `Munchlax`, `Riolu`, `Mantyke` y `Toxel` ya no ganan XP/niveles; acumulan `babyGrowthProgress?: number` (`saveVersion: 2`) escalado por `getLineGrowthTier()` (`15 / 30 / 60 / 90 min`), acelerable `×1,5` con `Campana Alivio` y pausado en PC, evolucionando automáticamente al completarse.
- **Bloqueo transversal por Mayor Región Desbloqueada:** aplicado en evoluciones (nivel, objeto y hábitat, manteniendo el sistema actual de Hábitat/Objeto sin añadir selectores nuevos), en etapa final efectiva (`isEffectiveFinalStage` para que `autoReleaseFinalStageOnly` no se atasque con *Golbat*, *Onix*, *Scyther*, etc. en Kanto), en huevos de cría (etapa más temprana desbloqueada; `Tauros + Ditto → 100 % Tauros` en Kanto y `50/50` con *Miltank* en Johto; `Hitmonlee + Ditto → 50/50 Hitmonlee/Hitmonchan` en Kanto y `100 % Tyrogue` en Johto) y en `SafariDex` (sin mostrar `?` ni guías evolutivas de regiones bloqueadas hasta su desbloqueo).
- **Nivel 100 sin evolución retroactiva por nivel:** confirmado y blindado en tests unitarios (sí evoluciona por objeto evolutivo si cumple condiciones y región).

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo, Regiones y Tipos (`src/data/speciesCatalog.ts`, `src/data/regions.ts`, `src/types/index.ts`, `src/engine/constants.ts`):** añadidos `BABY_SPECIES_IDS` (19 IDs), `isBabySpecies()`, `BABY_GROWTH_SECONDS`, `babyGrowthProgress?: number`, `getMaxUnlockedRegionOrder()`, `isSpeciesRegionUnlocked()`, `isEffectiveFinalStage()` y comprobación de ancestro/descendiente directo en `areSpeciesCrossBreedable()`.
- **Motores y UI (`src/engine/breedingEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/habitatEngine.ts`, `src/engine/evolutionEngine.ts`, `src/components/BreedingZoneDetail.tsx`, `src/views/SafariDexView.tsx`):** añadido `resolveEarliestUnlockedEggSpeciesIds()`, filtrado regional en `createEggFromParents()`, `getAvailableEvolutions()`, `getHabitatEvolutionTarget()`, `getItemEvolutionTarget()`, `getSpeciesEvolutionGuide()`, `getObtainableMissingDexEntries()` y `getFamilyMissingDexInfo()`, evolución por tiempo de bebés en `processLevelingAndEvolutionTick()` y selector de regiones desbloqueadas en `SafariDexView`.
- **Tests (`tests/engine/universalBreedingAndRegionalLock.test.ts` + actualización de suites heredadas):** 5 nuevos tests integrales cubriendo las 19 especies bebé, evolución por tiempo + `Campana Alivio` + pausa en PC, bloqueo regional en evoluciones/cría/SafariDex, `isEffectiveFinalStage` y Nv. 100 (**21 suites / 162 tests** en verde).

### 3. Resultado Operativo
- El Paso 73 queda cerrado y fusionado en `main` en `v0.74.0` (`eslint` 0/0, `vitest` 21 suites / 162 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 74.0** (`pasos/paso_74.md`).


---

## [v0.75.0] - Paso 74.0: Hábitats Progresivos Nv. 1 (11 Mapas: Agua → Fantasma) y Guía Operativa 18 × 10
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Generados 1 a 1 en estilo Pokémon HeartGold/SoulSilver (en modo solo-artefactos con cron de 15 min ante `HTTP 503` y parón limpio ante `HTTP 429` para no interferir con los Pasos 71–73 en paralelo), recortados a `768×384` WebP con Pillow e integrados con máscaras conexas `24×12` calibradas visualmente los **11 nuevos mapas `Nv. 1`** (`384×192`, `minLevel: 1, maxLevel: 1`), avanzando la ronda `Nv. 1` de `3/18` a **`14/18`**:
  - `agua_lv1.webp` (*Orilla Cristalina*, `94,5 KB`), `normal_lv1.webp` (*Claro Sereno*, `108,8 KB`), `volador_lv1.webp` (*Risco de la Brisa*, `71,0 KB`), `veneno_lv1.webp` (*Charco Carmesí*, `62,6 KB`), `tierra_lv1.webp` (*Hoyo Ocre*, `86,1 KB`), `roca_lv1.webp` (*Pedregal Fósil*, `77,1 KB`), `electrico_lv1.webp` (*Rincón Voltio*, `95,7 KB`), `lucha_lv1.webp` (*Patio del Dojo*, `87,2 KB`), `psiquico_lv1.webp` (*Atrio Astral*, `106,4 KB`), `hielo_lv1.webp` (*Claro Glacial*, `113,4 KB`) y `fantasma_lv1.webp` (*Rincón Espectral*, `67,3 KB`).
- Incorporada la guía maestra reutilizable **`docs/GUIA_LOTES_ARTE_HABITATS.md`** al repositorio y actualizada la planificación (`PLAN_DE_ACCION.md` + `pasos/paso_75.md`) para que las próximas sesiones de arte (`siniestro`–`dragon` de `Nv. 1` y rondas `Nv. 2 → Nv. 10`) generen el máximo de mapas posibles por sesión bajo este protocolo.

### 2. Resultado Operativo
- El Paso 74 queda cerrado y fusionado en `main` en `v0.75.0` (`eslint` 0/0, `vitest` 21 suites / 162 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 75.0** (`pasos/paso_75.md`).


---

## [v0.76.0] - Paso 75.0: Limpieza de Etiquetas en Cría, 2 Incubadoras Fijas en el Rancho, Curva `~1,5×` y Popup de Huevos al Vaciar
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Tarjetas limpias en Zonas de Cría (global y por hábitat):** eliminados los badges de estado normal (`💗 Afinidad X/3`, `❤️ Cría rápida`, `🥚 Criando`) en `BreedingZoneCard`, dejando únicamente avisos accionables/bloqueos (`Falta ♂/♀/Ditto`, alertas, pausas) y `🌱 Creciendo`.
- **2 Incubadoras fijas integradas en cada Zona de Cría (eliminando la sección global/por hábitat de Incubadoras):** retirada la tarjeta inferior `🥚 Incubadoras` de `HabitatsView`, el modal `HabitatIncubatorsModal` y la fila `Tope Incubadoras` de `HabitatUpgradeModal`; cada Zona de Cría dispone ahora de `2` incubadoras fijas dedicadas (`INCUBATORS_PER_BREEDING_ZONE = 2`) dibujadas en pixel-art HGSS en la esquina superior derecha interior del corral del Rancho (`BreedingZoneScene`), mostrando solo si están vacías o llenas (con huevo coloreado por tipos y LED verde, sin tiempo ni texto) y excluyendo esos 2 cuadros del área caminable de los Pokémon del Rancho.
- **Reajuste económico `~1,5×` de nuevas Zonas de Cría:** actualizada `BREEDING_ZONE_UNLOCK_COSTS` a `4.000 → 320.000 ₽` (`1.181.000 ₽` totales) para compensar parcialmente el sumidero de las incubadoras incluidas sin superar nunca la mejora equivalente de nivel del hábitat.
- **Popup de 2 opciones al vaciar con huevos en incubación:** tanto al pulsar `Vaciar zona` como al retirar manualmente el último Pokémon de una zona con huevos en incubación, el jugador elige entre `Mantener zona hasta abrir huevos` (`discardEggs: false`) o `Vaciar y descartar huevos` (`discardEggs: true`).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor y Store (`src/engine/constants.ts`, `src/engine/breedingEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/store/gameStore.ts`):** añadidos `INCUBATORS_PER_BREEDING_ZONE = 2`, `getBreedingZoneEggs()`, `ClearBreedingZoneOptions` (`discardEggs?: boolean`) y nueva curva `BREEDING_ZONE_UNLOCK_COSTS`, sustituyendo el límite de huevos por hábitat por el límite independiente por `zone.id` manteniendo `saveVersion: 2`.
- **UI y Canvas (`src/components/BreedingZoneCard.tsx`, `src/components/BreedingZoneScene.tsx`, `src/components/BreedingZoneDetail.tsx`, `src/views/HabitatsView.tsx`, `src/components/HabitatModals.tsx`):** renderizado pixel-art `drawPixelIncubator()` con paleta por tipo, `getIncubatorExclusionRect()` + `samplePenPoint()` para evitar pisar la esquina superior derecha del Rancho, Y-sorting con los walkers y modal `pendingEggsDecision` respetando avisos previos de exposición.
- **Tests (`tests/engine/breedingZonesV2.test.ts`):** actualizadas aserciones de coste (`4.000 ₽`) e independencia de incubadoras por zona, y añadido test dedicado para `clearBreedingZone` con `discardEggs: false` vs. `discardEggs: true` (**21 suites / 163 tests** en verde).

### 3. Resultado Operativo
- El Paso 75 queda cerrado y fusionado en `main` en `v0.76.0` (`eslint` 0/0, `vitest` 21 suites / 163 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 76.0** (`pasos/paso_76.md`).


---

## [v0.77.0] - Paso 76.0: Hábitats Progresivos — Cierre `Nv. 1` (`18/18`) y Arranque `Nv. 2` (`8/18`)
* **Fecha:** 2026-12-29
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Generados 1 a 1 en estilo Pokémon HeartGold/SoulSilver en modo solo-artefactos (sin bloquear Git, con temporizador de `15 min` ante `HTTP 503` y temporizador único ajustado al tiempo exacto de renovación ante `HTTP 429` sin reintentos intermedios), recortados a `768×384` WebP con Pillow e integrados con máscaras conexas `24×12` calibradas visualmente **11 nuevos mapas progresivos**:
  - **Cierre completo de `Nv. 1` (`14/18 → 18/18`, `384×192`, `minLevel: 1, maxLevel: 1`):** `siniestro_lv1.webp` (*Claro Sombrío*, `75,7 KB`), `acero_lv1.webp` (*Pozo Férreo*, `81,2 KB`), `hada_lv1.webp` (*Claro Encantado*, `117,7 KB`) y `dragon_lv1.webp` (*Atrio del Dragón*, `63,6 KB`).
  - **Arranque de `Nv. 2` (`1/18 → 8/18`, `416×208`, `minLevel: 2, maxLevel: 2`):** `bicho_lv2.webp` (*Senda de los Insectos*, `91,6 KB`), `planta_lv2.webp` (*Arboleda Esmeralda*, `89,8 KB`), `agua_lv2.webp` (*Cala Cristalina*, `73,9 KB`), `normal_lv2.webp` (*Pradera Serena*, `85,9 KB`), `volador_lv2.webp` (*Mirador de la Brisa*, `67,4 KB`), `veneno_lv2.webp` (*Ciénaga Carmesí*, `74,4 KB`) y `tierra_lv2.webp` (*Cañón Ocre*, `72,7 KB`).
- Actualizada la matriz de progreso y la política de temporizador `HTTP 429` en `docs/GUIA_LOTES_ARTE_HABITATS.md`, y blindada en `tests/data/habitatAssets.test.ts` la cobertura `18/18` de `Nv. 1` y la monotonía estricta `lv1 < lv2 < base` (y `lv1 < lv2 < t1 < base` en `planta`).

### 2. Resultado Operativo
- El Paso 76 queda cerrado y fusionado en `main` en `v0.77.0` (`eslint` 0/0, `vitest` 21 suites / 163 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 77.0** (`pasos/paso_77.md`).


---

## [v0.78.0] - Paso 77.0: Fix de Protección de Género y Autosuelta en Pre-evoluciones Ramificadas
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Corregido el bug por el que pre-evoluciones de líneas con evolución ramificada (`Pikachu`, `Pichu`, `Eevee`, `Poliwhirl`, `Gloom`, `Slowpoke`, `Exeggcute`, `Cubone`, `Koffing`, `Scyther`, etc.) mostraban erróneamente el aviso rojo **`⚠️ Último Pokémon`** y bloqueaban su autosuelta al hábitat aunque el jugador ya tuviera su pareja evolucionada (`Raichu ♂ + Raichu ♀`) protegida en la Zona de Cría.

### 2. Cómo se hizo (Detalle Técnico)
- **Catálogo (`src/data/speciesCatalog.ts`):** exportada `canSpeciesReach(fromId, targetId)` para consultar alcance evolutivo sin dependencias circulares.
- **Protección por linaje (`src/engine/habitatEngine.ts`, `src/engine/breedingZoneEngine.ts`):**
  - Añadido helper `isPokemonProtectedLineageBackup(mon, other)`: cuando `mon` pertenece a un grupo de pre-evolución ramificada (`isUnbranchedPreEvoGroup`), cualquier descendiente evolucionado protegido (`canSpeciesReach(mon.speciesId, other.speciesId)`) cuenta como respaldo de especie y género; las etapas finales (como `Raichu de Alola` o `Flareon`) mantienen exigencia estricta de `groupId` para no desproteger nunca el último ejemplar de una rama o forma regional.
  - Integrado en `getPokemonExposureWarning()` y en `enforceAutoReleaseForBreedingZone()` con seguimiento dinámico de desplazamientos en lote (`displacedUidSet`).
- **Tests (`tests/engine/breedingZonesV2.test.ts`):** añadidos 2 tests de regresión validando `Raichu ♂ + Raichu ♀ + Pikachu ♀` (sin falso aviso y con autosuelta al hábitat Eléctrico), `Pikachu ♀` único y `Raichu de Alola ♀` único junto a `Raichu` Kanto (**21 suites / 165 tests** en verde).

### 3. Resultado Operativo
- El Paso 77 queda cerrado y fusionado en `main` en `v0.78.0` (`eslint` 0/0, `vitest` 21 suites / 165 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 78.0** (`pasos/paso_78.md`).


---

## [v0.79.0] - Paso 78.0: Reorganización Navegación (`PC` en Header, `Mundo`, `Equipo`), `❤️ Favoritos` y XP `0,1×`
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Navegación reorganizada multiplataforma (iOS PWA + Gamepad + PC):**
  - Movido el acceso a **`PC` (+ `SafariDex`)** a un icono compacto en la cabecera superior derecha (`[Cría] [PC] [Visitantes] [Ajustes]`, tamaño táctil `40×40 px`), manteniendo la cabecera móvil en 1 sola línea y generalizando el retorno a la última pestaña principal (`lastMainTab`).
  - Reorganizada `NavBar` en **4 pestañas limpias**: **`Hábitats`**, **`Mundo`** (subpestañas `Explorar` + `Combatir` placeholder HGSS), **`Equipo`** (`Equipo de Combate` + `Entrenamiento` placeholder HGSS) y **`Tienda`**, acompañadas de 4 nuevos iconos pixel-art HGSS (`FavoriteHeartIcon`, `BattleTeamIcon`, `BattleSwordsIcon`, `TrainingDumbbellIcon`).
- **Vista de Equipo `2×3` con estadísticas reales calculadas y selector sin ir a ciegas:**
  - Cuadrícula `2×3` (6 plazas en 3 filas de 2) tanto en el **Equipo de Combate** como en el selector **Añadir al Equipo** (con búsqueda y filtro `❤️ Favoritos`).
  - Al pulsar cualquier Pokémon (dentro del equipo o en el selector) se abre el **modal de detalle de combate** con **Naturaleza (`±10 %`)**, **Habilidad** (descripción ES), tabla de **estadísticas reales Gen 3+** (`Base`, `IV`, `EV`, flechas de naturaleza, barra y `Total` calculado + `Total de puntos`, incluyendo el caso especial Shedinja `1 PS`), **4 ranuras de movimientos** preparadas para Pasos 79–80 y botones de añadir/quitar/reordenar/favorito.
- **Sistema de `❤️ Favoritos` y protección total de Equipo (`saveVersion: 2` retrocompatible):**
  - Añadidos `isFavorite?`, `evs?`, `moves?` en `PokemonInstance` y `battleTeamUids?` en `SaveState`.
  - Los Pokémon marcados como Favorito o en el Equipo pueden convivir con cualquier ubicación protegida (`pc`, `breeding`, `evaluation`) y quedan bloqueados frente a envío/suelta a hábitats, liberación, envío masivo del PC, autosuelta del Rancho y alojamiento desde `HabitatModals` (y si `autoReplaceBreeders` sustituye a un miembro protegido, pasa seguro al `PC`).
- **Rebalanceo de XP (`0,1×`):**
  - Ajustados `BREEDING_XP_RATE_FACTOR = 0.1` y `HABITAT_XP_RATE_FACTOR = 0.1` (manteniendo `PC = 0×` y los 19 Pokémon bebé intactos por tiempo) para reservar el ritmo `1×` a la Zona de Entrenamiento (Paso 80).

### 2. Cómo se hizo (Detalle Técnico)
- **Motor y Tipos (`src/types/index.ts`, `src/engine/teamEngine.ts`, `src/engine/constants.ts`, `src/engine/evolutionEngine.ts`, `src/engine/habitatEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/store/gameStore.ts`):** creado `teamEngine.ts` con gestión de favoritos, equipo (`1..6`), `isPokemonProtectedFromHabitat()`, `getPokemonHabitatProtectionReason()` y `calculatePokemonBattleStats()`; integradas las guardas de protección en todos los flujos de hábitat/cría y acciones en `GameStore`.
- **UI (`src/components/SafariHeader.tsx`, `src/components/NavBar.tsx`, `src/components/PixelIcons.tsx`, `src/input/types.ts`, `src/App.tsx`, `src/views/TeamView.tsx`, `src/views/PcHubView.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/components/BreedingZoneDetail.tsx`, `src/components/HabitatModals.tsx`):** nueva vista `TeamView` con modal reutilizable de detalle de combate (`z-[60]`) para miembros y candidatos, filtro rápido `❤️ Favoritos` en PC y bloqueo visual `Protegido` en todos los puntos de envío a hábitat.
- **Tests (`tests/engine/teamAndFavorites.test.ts` + actualización de `dt` en 3 suites de XP):** 5 nuevos tests integrales cubriendo favoritos, equipo (`6/6`, reordenación, convivencia con Cría), protección contra bulk send / autosuelta / autosustitución, XP `0,1×` y fórmula oficial de stats Gen 3+ (**22 suites / 170 tests** en verde).

### 3. Resultado Operativo
- El Paso 78 queda cerrado y fusionado en `main` en `v0.79.0` (`eslint` 0/0, `vitest` 22 suites / 170 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 79.0** (`pasos/paso_79.md`).


---

## [v0.79.1] - Ajuste Post-Paso 78: Arrastre Físico de Equipo, Limpieza de Stats, `Tienda` en `Mundo` y Pestaña `Mochila`
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado (parche sobre `v0.79.0`)

### 1. Qué se ha hecho
- **Limpieza visual del Equipo y arrastre físico (PC + móvil):**
  - Eliminado el total agregado de estadísticas (`Tot XXX`, `Total: XXX pts`, `Base: XXX`) tanto en tarjetas del Equipo y selector como en el modal de detalle (la columna final pasa a llamarse `Valor`).
  - Eliminados los botones `↑ ↓` de las tarjetas `2×3` del Equipo (conservándolos dentro del modal de detalle para teclado/Gamepad) y añadido intercambio directo `swapBattleTeamMembers(uidA, uidB)` mediante **arrastre físico con tarjeta flotante** (`Pointer Events` + clon `fixed` a 60 fps con `translate3d`, arrastre >8 px con ratón y pulsación breve ~200 ms en móvil para convivir con el scroll vertical).
- **Reorganización `Mundo → Tienda` y nueva pestaña principal `Mochila`:**
  - Barra principal de 4 pestañas actualizada a **`Hábitats` · `Mundo` · `Equipo` · `Mochila`** (con nuevo icono pixel-art `BackpackIcon`).
  - `Mundo` agrupa ahora las 3 subpestañas **`Explorar` · `Combatir` · `Tienda`** (`ShopView` enfocada a compra con filtros compactos `Evolutivos` / `Especiales`).
  - Extraída la nueva vista **`BagView`** (`src/views/BagView.tsx`) para consultar objetos poseídos, unidades libres/equipadas, zonas donde están en uso y enlace directo a `Mundo → Tienda`.

### 2. Resultado Operativo
- Fusionado en `main` en `v0.79.1` (`eslint` 0/0, `vitest` 22 suites / 170 tests incluyendo test de `swapBattleTeamMembers`, y `tsc -b && vite build` PWA 77 entradas en verde). Listo para iniciar el **Paso 79.0** (`pasos/paso_79.md`).


---

## [v0.79.2] - Ajuste Post-Paso 78: Zonas de Cría Directas en Hábitats y Tienda/Mochila Compactas (2 Columnas)
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado (parche sobre `v0.79.1`)

### 1. Qué se ha hecho
- **Zonas de Cría incrustadas en la vista principal del Hábitat (`HabitatsView.tsx`, `HabitatBreedingPanel.tsx`):**
  - Eliminado el botón intermedio `🧬 Zonas de Cría`, mostrando la rejilla de zonas directamente debajo de las 4 métricas del hábitat con cabecera inline limpia (`🧬 Zonas de Cría (X/Y)` + badge `⚠️` + `+ Zona` + `⚙️`, sin `←` ni subtítulo duplicado).
  - Al pulsar una zona (o asignar desde PC), `BreedingZoneDetail` sigue abriéndose a vista completa y `←` devuelve directo al hábitat principal.
- **Tienda y Mochila simplificadas en 2 columnas (`ShopView.tsx`, `BagView.tsx`):**
  - Cuadrícula compacta `grid-cols-2` en móvil/tablet (`lg:grid-cols-3` en PC), eliminando cabeceras redundantes y párrafos `description` (Evolutivos sin texto extra; Especiales conservando solo `shortEffect` en 1 línea).
  - Añadidas las 2 categorías (`💠 Evolutivos` y `✨ Especiales`) en `BagView`, eliminando el badge redundante de categoría en cada tarjeta y sustituyendo el desplegable inline por un modal compacto HGSS (`En uso (N) ›`) con salto directo `Ir →` a cada Zona de Cría.

### 2. Resultado Operativo
- Fusionado en `main` en `v0.79.2` (`eslint` 0/0, `vitest` 22 suites / 170 tests y `tsc -b && vite build` PWA 77 entradas en verde). Listo para iniciar el **Paso 79.0** (`pasos/paso_79.md`).


---

## [v0.80.0] - Paso 79.0: Datos de Combate (Tabla `18×18`, ETL PokéAPI ES, Learnsets y 9 Ligas Regionales)
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Construida la base de datos estática, determinista y offline-first de combate para los Pasos 80–82:
  - **Tabla de efectividad `18×18` Gen 6–9 (`src/data/typeChart.ts`):** matriz completa con helper `getTypeEffectiveness(moveType, defenderTypes)` cubriendo inmunidades, dobles resistencias y `4×`.
  - **ETL PokéAPI reproducible (`scripts/sync-pokeapi-battle-data.mjs`):** descarga de CSV oficiales de PokéAPI respetando el hueco NDS `#494–#543`, las 27 formas regionales `10000..10026` y priorizando `version_group` mainline frente a *Legends Arceus* / *Let's Go*.
  - **Catálogo de movimientos y learnsets (`src/data/moves.json`, `src/data/learnsets.json`, `src/data/battleCatalog.ts`):** `691` movimientos oficiales en español (`123,8 KB`) clasificados en 7 arquetipos espaciales 2D (`melee_dash`, `projectile`, `beam`, `aoe_pulse`, `buff_self`, `debuff_target`, `heal`), y learnsets estrictos por subida de nivel para `1.052/1.052` especies (`128,3 KB`, sin MTs ni herencia de pre-evoluciones), con `getLearnableMovesAtLevel()`, `pickDefaultMovesForSpecies()` y `buildCompetitiveEvsForSpecies()`.
  - **9 Ligas Regionales completas (`src/data/league.ts`):** combate fijado a **`Nv. 50`** (`BATTLE_FLAT_LEVEL = 50`), `2` entrenadores introductorios en Kanto (base del futuro tutorial), `72` Gimnasios (8 por región) con entrenadores previos en cadena sin curar ni cambiar equipo (`allowHealBetweenBattles: false`, `allowAbandon: true`) + Líder de `6` Pokémon + checkpoints de `1–2` combates aleatorios de ruta (`14` `ROUTE_TRAINER_ARCHETYPES`), y `36` Alto Mando + `9` Campeones de `6` Pokémon con secuencia cerrada que permite curar entre combates y configuración de **Revanchas**.
  - **Bundle y Tests (`vite.config.ts`, `tests/data/battleData.test.ts`):** chunk `battle-data` en `manualChunks` y 5 tests integrales de integridad (`23 suites / 175 tests` en verde).

### 2. Resultado Operativo
- El Paso 79 queda cerrado y fusionado en `main` en `v0.80.0` (`eslint` 0/0, `vitest` 23 suites / 175 tests y `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 80.0** (`pasos/paso_80.md`).


---

## [v0.80.1] - Ajuste Post-Paso 79: Ficha Única de Pokémon (`PokemonDetailModal`) en Toda la App
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado (parche sobre `v0.80.0`)

### 1. Qué se ha hecho
- Extraído el modal de detalle de combate de `TeamView.tsx` al componente único **`src/components/PokemonDetailModal.tsx`** (`z-[70]`), reutilizado ahora al pulsar cualquier tarjeta individual de Pokémon en:
  - **Equipo** (`TeamView.tsx`: tarjetas `2×3` del equipo y selector *Añadir al Equipo*).
  - **PC** (`SpeciesDetailSheet.tsx`: PC, Cría y acordeón *En hábitats*, con botón `Acciones…` en el pie).
  - **Zonas de Cría** (`BreedingZoneDetail.tsx`: tarjetas de Pareja `♂`/`♀` y Rancho `x/4`, manteniendo `⋯`, `🔄 Sustituir` y `↑ A pareja` con `stopPropagation`).
  - **Hábitats** (`HabitatModals.tsx` + `HabitatsView.tsx`: popups de *Ocupación*, *Compatibles* y *Especiales*, con `Mover a PC` y `Ver en PC`).

### 2. Resultado Operativo
- Integrado en `main` en `v0.80.1` (`eslint` 0/0, `vitest` 23 suites / 175 tests y `tsc -b && vite build` PWA 77 entradas en verde). Listo para iniciar el **Paso 80.0** (`pasos/paso_80.md`).


---

## [v0.81.0] - Paso 80.0: Zona de Entrenamiento (`6 + 2`), Exclusividad Equipo/Cría, 4 Movimientos y Piedras Libres
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Zona de Entrenamiento (`6 + 2` plazas abiertas de serie en `Equipo → Entrenamiento`):**
  - Nueva ubicación protegida `location: 'training'` (`saveVersion: 2` 100 % retrocompatible) dividida en **`6` plazas de Nivel puro** (`1× XP` offline por `dt` con barra `EXP actual / necesaria` subiendo de `1` en `1` cada segundo, evoluciones lineales por nivel y crecimiento de bebés sin tocar EVs) y **`2` plazas de EVs** (`~10,5 EVs/h`, `0× XP`, topes `252` por stat y `510` totales, popup de elección de estadística al asignar y reset de EVs por `6.000 ₽` individual / `10.000 ₽` total).
  - Avisos **`⚠️` en cascada** (`NavBar → Equipo`, subpestaña `Entrenamiento` y tarjeta del Pokémon) cuando cualquier Pokémon alcanza `Nv. 100` en Nivel o `252/510` en EVs.
- **Exclusividad total Equipo / Entrenamiento frente a Zonas de Cría:**
  - Un Pokémon en Equipo o Entrenamiento no puede estar en ninguna Zona de Cría (si entra desde Cría, sale automáticamente dejando su hueco libre; migración automática `detachBattleTeamFromBreedingZones()` al cargar saves previos), y `BreedingZoneDetail` muestra bajo el Rancho una nota informativa con los ejemplares de esa línea en Equipo o Entrenamiento.
- **Sustitución en Cría (`Guardar mejor para equipo` + `Priorizar sobre padres`):**
  - Retirada `Soltar solo etapa final` (`autoReleaseFinalStageOnly`) en toda la cascada `Global → Hábitat → Zona`, sustituida por `Guardar mejor para equipo` (`reserveBestForTeam`) + subopción `Priorizar sobre padres` (`prioritizeTeamOverBreeders`) con slot dedicado `teamCandidateUid` entre Pareja y Rancho (oculto si está desactivado) y reconciliación automática `reconcileBreedingZoneAutomation()` al mover al Rancho o abrir/cerrar la Zona de Cría.
- **Ficha única (`PokemonDetailModal`) y Mochila (`BagView`):**
  - Toggle común **`Nv. real` / `Nv. 50`** (abriendo siempre por defecto en `Nv. real`), aprendizaje automático por nivel de los 4 mejores movimientos y editor **popup modal** (`z-[80]`) desde cualquier ubicación conservando movimientos previos de pre-evolución.
  - Botón **`Aplicar ›`** en objetos evolutivos con unidades libres (`available > 0`) en `BagView` para evolucionar al instante sin consumir la piedra a Pokémon compatibles en Equipo, Entrenamiento o PC.

### 2. Resultado Operativo
- El Paso 80 queda cerrado y fusionado en `main` en `v0.81.0` (`eslint` 0/0, `vitest` 24 suites / 180 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 81.0** (`pasos/paso_81.md`).


---

## [v0.82.0] - Paso 81.0: Motor Puro de Combate 2D, Arena VFX HGSS Adaptativa, Popup Expediciones y Exclusividad Equipo/Entrenamiento
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Motor puro y determinista de combate 2D (`src/engine/battleEngine.ts` + `tests/engine/battleEngine.test.ts`):**
  - Simulador `1v1` (`6v6` con relevos automáticos) a paso fijo `FIXED_DT = 1/30 s` sobre arena lógica fija **`560×420`** (100 % invariante entre `1× / 2× / 4×`, resolución instantánea y rotación de pantalla), usando estadísticas Gen 3+ a `Nv. 50`, tabla `18×18`, STAB `1.5×`, críticos, estados alterados, `statStages`, Shedinja `1 PS` y los 7 arquetipos `MoveArchetype2D`.
  - **Cooldown individual por movimiento** equilibrando cuerpo a cuerpo (`melee_dash` más ágil) frente a distancia (`projectile`/`beam` con cooldowns mayores), **esquiva activa perpendicular** según trayectoria y `Vel` (proyectiles lejanos mucho más esquivables, esquiva ante telegráfico de `beam` y `aoe_pulse`), **animación de cambio de Pokémon (`0,9 s`)** con retorno rojo + arco de Pokéball + destello, relevos tácticos anti-bucle (`12 s` cooldown, máx. `1` por rival), fallback *Combate (Struggle)*, tope de curaciones (`3`), anti-atasco geométrico contra márgenes y contrato `initialHpByUid` / `BattleOutcome.playerResults` listo para el Paso 82.
- **Arena 2D HGSS a pantalla completa adaptativa y motor VFX (`src/components/BattleArenaScene.tsx`, `src/components/battleArenaVfx.ts`, `src/views/BattleView.tsx`):**
  - Overlay a pantalla completa (`100dvh`) con proyección automática **horizontal (`560×420`, izquierda → derecha)** en PC/apaisado y **vertical (`420×560`, abajo → arriba)** en móvil vertical, estadio HGSS temático por tipo del rival, sistema de partículas vivas con composición aditiva `'lighter'`, proyectiles multi-capa orientados por tipo, rayos ondulados/zig-zag de 3 capas, estelas *afterimage*, *starburst*, *knockback* y *screen shake*, controles `1×/2×/4×` + `Saltar` + `Retirarse`, popup modal HGSS de resultado y vista secuencial en `Mundo → Combatir`.
- **Mejoras UX en Expediciones, Equipo y Entrenamiento (`CaptureScene.tsx`, `TeamView.tsx`, `TrainingSection.tsx`, `teamEngine.ts`, `trainingEngine.ts`):**
  - Resumen al finalizar expediciones movido a un **popup modal HGSS centrado (`z-[75]`)** tras concluir la animación de la última Safari Ball.
  - Exclusividad estricta **Equipo ↔ Entrenamiento** (un Pokémon solo puede estar en una actividad a la vez) y distinción en el selector de Equipo entre `+ Añadir (x/6)` (secuencial) y ranura vacía `+ Añadir Pokémon` (único).
  - Las 2 tarjetas de **Entrenamiento de EVs** en paralelo (`grid-cols-2`), sin reloj, mostrando el EV activo y botón **`Finalizar`** al llegar al máximo con popup para entrenar otro EV con el mismo Pokémon o retirarlo al PC.

### 2. Resultado Operativo
- El Paso 81 queda cerrado y fusionado en `main` en `v0.82.0` (`eslint` 0/0, `vitest` 25 suites / 184 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 82.0** (`pasos/paso_82.md`).


---

## [v0.83.0] - Paso 82.0: Liga Regional, Recuperación por Vida Perdida, Revanchas y Pulido de Combate 2D
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Motor puro de Liga Regional y Recuperación Pasiva (`src/engine/leagueEngine.ts` + `tests/engine/leagueEngine.test.ts`):**
  - Persistencia retrocompatible (`saveVersion: 2`) en `SaveState.leagueProgress` cubriendo intro, 8 Gimnasios (combates seguidos sin curar; recuperación pausada durante el gimnasio; salir o perder reinicia desde `#1` conservando daño/`KO`), rutas de transición deterministas (`routeCheckpointAfter`, `0` bytes en save), Alto Mando + Campeón (curación al `100 %` tras cada victoria; permite salir y reordenar el equipo pero bloquea cambiar miembros y entrenar; derrota deja a todo el equipo `KO` y reinicia; abandono conserva el daño y reinicia) y **Revanchas del Alto Mando** repetibles al alcanzar el `100 %` de la Pokédex regional.
  - Recuperación pasiva integrada en `simulateTick()`: **`10 %` de PS máx. cada `6 min` (`360 s`)**, heridos combatibles con `initialHpByUid`, y **`KO` bloqueado `60 min` (`3600 s`)** hasta recuperar el `100 %`.
  - **Desbloqueo regional exclusivo por Liga (`src/data/regions.ts`):** las nuevas regiones se desbloquean únicamente venciendo al Alto Mando + Campeón de la región anterior, con migración idempotente `ensureLeagueProgressMigrated()` que conserva en `legacyUnlockedRegions` cualquier región ya desbloqueada en partidas previas.
  - Recompensas reales `₽` y `PE` en `GameStore` con guardado y sincronización reactiva.
- **Pulido Integral del Combate 2D (`src/engine/battleEngine.ts`, `src/components/battleArenaVfx.ts`, `src/components/BattleArenaScene.tsx`):**
  - Resolución fiel por efecto real (`resolveEffectiveStatusSpec` + tabla `MULTI_STAT_STATUS_MOVES`): los debuffs (*Malicioso*, *Gruñido*, *Agitacola*, *Disparo Demora*…) se lanzan como **proyectil estilizado esquivable** y aplican su bajada real al rival; los buffs (*Danza Espada*, *Danza Dragón*, *Paz Mental*, *Corpulencia*, *Reflejo*, *Pantalla de Luz*…) ejecutan un **casteo inmóvil de `0,65 s`** con aura ascendente; y los chips `Atq +1`/`Def -1` se muestran en el HUD de la arena.
  - **Carga previa larga (`1,35 s` expuesto)** en ataques de 2 turnos (*Rayo Solar*, *Ataque Aéreo*, *Cuchilla Solar*, *Geocontrol*…) y **recarga inmóvil posterior (`1,85 s` con aviso `Recargando…`)** en *Hiperrayo*, *Gigaimpacto*, *Anillo Ígneo*, *Hidrocañón*, *Planta Feroz* y equivalentes.
  - **Esquiva y movimiento sin vibraciones:** compromiso de esquiva `0,35 s` a `1,65×` velocidad, suavizado de dirección (*steering*), filtro anti-cruce para no volver a meterse en un proyectil ya esquivado, rango real `melee_dash` ajustado a `148 px`, **4 estilos visuales físicos** (`slash`, `bite`, `flurry`, `impact`) y **secuencia final de KO + retorno a la Pokéball (`1,15 s`)** antes de abrir el popup de resultado.
- **UI HGSS (`src/views/BattleView.tsx`, `src/views/TeamView.tsx`, `src/components/PokemonDetailModal.tsx`):**
  - Selector de regiones desbloqueadas, medallero `1..8`, banner `"⚔️ Contra el Alto Mando de [Región]"` con botón `Abandonar reto`, y barras de PS reales + cuenta atrás `KO` en `BattleView`, `TeamView` (equipo, drag ghost y selector `+ Añadir Pokémon`) y `PokemonDetailModal`.

### 2. Resultado Operativo
- El Paso 82 queda cerrado y fusionado en `main` en `v0.83.0` (`eslint` 0/0, `vitest` 26 suites / 193 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 83.0** (`pasos/paso_83.md`).


---

## [v0.84.0] - Paso 83.0: Hub Central de Hábitats, Mapa Limpio, Ficha de Entrenador y Visitas en `₽`
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Hub Central de Hábitats como pantalla inicial y raíz de `Hábitats` (`src/views/HabitatsView.tsx`, `src/App.tsx`):**
  - Al iniciar la app o pulsar `Hábitats` en `NavBar`, se abre directamente la cuadrícula de los `18` hábitats (`3×6` en móvil, `6×3` en PC), sin mostrar `Nv.X`.
  - Cada tarjeta desbloqueada muestra cabecera con `TypeIcon` + nombre + badge `⚠️` si hay alertas, barra fina de ocupación (`X/Y`) y una **fila fija (`h-6`) de mini-sprites de especies criando** (hasta `3` + `+N` en móvil y `5` + `+N` en PC, priorizando zonas con `⚠️` alerta y huevos incubando `🥚`).
  - Al entrar a un hábitat se muestra una vista a ancho completo con barra superior limpia (`← Hábitats` + `◀ ▶`), y en `HabitatScene.tsx` se eliminó el cartel `"Ruta sin Pokémon exhibidos"`.
- **Visitas en el saldo `₽` y Ficha de Entrenador (`src/components/SafariHeader.tsx`, `src/components/PixelIcons.tsx`, `src/components/TrainerCardModal.tsx`):**
  - La pastilla de dinero (`₽`) en cabecera pasa a ser botón táctil que abre `VisitorReportModal` (conservando el puntito verde de novedades).
  - La cabecera mantiene **4 botones amplios** en iOS (`[Entrenador] [Cría] [PC] [Ajustes]`), incorporando el nuevo icono pixel-art HGSS `TrainerIcon` que abre **`TrainerCardModal`** con resumen global del entrenador y el **Estuche de Medallas de Liga** por región.
- **Documentación paralela de arte:** Creada `docs/GUIA_LOTES_ARTE_ARENAS.md` con el protocolo solo-artefactos para las `20` arenas temáticas del Paso 86.0.

### 2. Resultado Operativo
- El Paso 83 queda cerrado y fusionado en `main` en `v0.84.0` (`eslint` 0/0, `vitest` 26 suites / 193 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 84.0** (`pasos/paso_84.md`).


---

## [v0.85.0] - Paso 84.0: Rediseño Cero-Scroll de `Mundo` (`Explorar` en 2 Cols y `Combatir` Directo)
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Selector de Región en Popup Compartido (`src/components/RegionSelectorModal.tsx`):**
  - Modal HGSS reutilizado por `Explorar` y `Combatir` (`data-focus-scope="modal"`, compatible con Gamepad ROG Ally X y `Escape`) mostrando las 9 regiones con emblema, generación y progreso (`X/Y` especies o `X/8` medallas + `♛`). Al pulsar una región bloqueada (`🔒`), muestra el aviso con el motivo del bloqueo dentro del propio popup sin cambiar la vista activa.
- **`Mundo → Explorar` (`src/views/ExpeditionView.tsx`):**
  - Eliminados el título, texto descriptivo obsoleto, carrusel horizontal y caja dorada gigante de progreso regional.
  - Sustituida la cabecera por una fila única compacta: selector de región (`Kanto · X/151 ▼`) a la izquierda y botón `🎟️ X/6` a la derecha que despliega un **menú flotante** con el tiempo restante para el próximo pase gratuito.
  - Las 8 zonas de la región pasan a cuadrícula `grid-cols-2` con tarjetas compactas de 2 líneas (`ExpeditionZoneIcon` + nombre + `✓`/`♛`; `Capt. X/Y` + coste `₽`), entrando completas sin scroll en móvil (`390×844`) y PC.
- **`Mundo → Combatir` (`src/views/BattleView.tsx`, `src/engine/leagueEngine.ts`, `src/App.tsx`):**
  - Eliminada la caja dorada de `Liga Añil` y el medallero (ya presentes en `TrainerCardModal`), sustituidos por fila única con selector de región (`Kanto · 0/8 ▼`) + `Nv. 50` y tira horizontal `1×6` de `Tu Equipo` con mini-sprites, barra fina de PS y badge `KO` clicable hacia `Equipo`.
  - Reducidas todas las tarjetas de entrenadores del reto a 2 líneas compactas (`#idx Nombre` + `Líder`/`Campeón` + estado arriba, sin recompensas ni subtítulo largo; fila de solo sprites `28px` debajo) dejando el reto y el botón `COMBATIR` visibles sin scroll.
  - Corregido el texto duplicado `"Medalla Medalla ..."` en `src/engine/leagueEngine.ts`.

### 2. Resultado Operativo
- El Paso 84 queda cerrado y fusionado en `main` en `v0.85.0` (`eslint` 0/0, `vitest` 26 suites / 193 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 85.0** (`pasos/paso_85.md`).


---

## [v0.86.0] - Paso 85.0: Expediciones Vivas (Probabilidades Reales, Eventos de Ruta y Escena/Botones HGSS)
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Probabilidades Reales y Diferenciadas (`scripts/sync-pokeapi-capture-rates.mjs`, `src/data/species.json`, `src/engine/expeditionEngine.ts`, `src/data/expeditions.ts`):**
  - Sincronizado el `captureRate` oficial (`3..255`) de PokéAPI para las `1.052/1.052` especies.
  - Sustituido el uso de `BASE_CATCH_BY_TIER[species.growthTier]` en expediciones por una curva real basada en `captureRate` (ej. Caterpie ~`74 %`, Pikachu ~`61 %`, Bulbasaur ~`27 %`, Mewtwo ~`9 %`) y huida diferenciada combinando **Velocidad base (`stats.spe`)** + rareza, desacoplado de las constantes compartidas con `economyEngine.ts` para no alterar la economía de visitantes.
  - Reajustados los pesos de aparición (`62/24/9/4`, `68/22/7/3` inicial, `52/28/13/6` endgame) y añadido `getZoneBucketProbabilities()` visible en `ExpeditionDetailModal.tsx` (`~X%` por cubeta, reactivo al Radar Legendario).
- **5 Eventos de Encuentro en Ruta (`src/engine/expeditionEngine.ts`, `src/components/CaptureScene.tsx`):**
  - `EncounterRouteEvent` efímero en RAM (~`38 %` de encuentros, `0` impacto en `saveVersion: 2`) con badge diegético, frase propia y efecto real: *Hierba brillante* (`1–2` IVs en `31` + suelo `≥ 14` + aura dorada), *Distraído* (`+1` captura / `-1` huida), *Rastro raro* (empuja fuera de `Común`), *Ejemplar fuerte* (`+2..+4` niveles + IVs `≥ 12` + `+1` huida) y *Brisa de manada* (`×2` probabilidad Shiny).
- **Escena Viva, Fix de Safari Ball Abierta y Botones Fieles NDS HGSS (`src/components/CaptureScene.tsx`, `src/index.css`):**
  - Corregido el `key` que re-disparaba `hgss-wild-enter` al romper la Safari Ball; nueva entrada suave con sombra de contacto elíptica pegada a los pies y motas del bioma.
  - Reemplazado el bloque rojo/blanco cuadrado dentro de `OpenSafariBall` y el `clipPath` trapezoidal por una Safari Ball abierta esférica pixel-art con interior cóncavo y resplandor/haz radial suave.
  - Añadidas partículas ambientales ligeras por arquetipo de bioma (`0` `shadowBlur`), anillo de estrellas Shiny, emotes pixel-art de Cebo (`♥`) y Lodo (`💢`), indicador móvil de Safari Balls y rediseño completo de la bandeja táctil inferior al estilo **Nintendo DS Pokémon HeartGold/SoulSilver** (botón protagonista **`LANZAR SAFARI BALL`** arriba con marca de agua de Pokéball + fila de 3 botones biselados **`CEBO`**, **`LODO`** y **`HUIR`**).

### 2. Resultado Operativo
- El Paso 85 queda cerrado y fusionado en `main` en `v0.86.0` (`eslint` 0/0, `vitest` 26 suites / 194 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 86.0** (`pasos/paso_86.md` — *Combate 2D Espectacular*), seguido de los 3 lotes consecutivos de arte con Image Generator (`87.0`, `88.0`, `89.0`).



---

## [v0.87.0] - Paso 86.0: Combate 2D Espectacular (Arquetipos Poke2D Arena, IA Táctica y VFX)
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Ampliación Algorítmica Determinista del Motor (`src/engine/battlePatterns.ts`, `src/engine/battleAi.ts`, `src/engine/battleEngine.ts`, `src/engine/leagueEngine.ts`):**
  - Extraídos los resolutores puros de patrones y la IA táctica a módulos propios para mantener modularidad sin romper la API pública de `battleEngine.ts` ni modificar `moves.json` ni `saveVersion: 2`.
  - Implementados los **6 nuevos patrones 2D deterministas** a paso fijo (`FIXED_DT = 1/30 s`):
    1. **Ráfagas / abanicos multi-proyectil** (`fan_barrage`: `3..5` proyectiles con daño escalado por impacto).
    2. **Zonas persistentes / hazards en el suelo** (`ground_hazard`: tope `MAX_GROUND_HAZARDS_PER_SIDE = 2`, ticks periódicos acotados y ralentización).
    3. **Proyectiles teledirigidos suaves** (`homing_orb` con `homingTurnRate` acotado).
    4. **Boomerang** (`boomerang`: ida y vuelta al lanzador golpeando en ambos pases).
    5. **Saltos / inmersiones / blink** (`blink_strike`: *Excavar*, *Buceo*, *Vuelo*, *Golpe Fantasma*, *Ataque Rápido* con breve invulnerabilidad y reaparición agresiva).
    6. **Conos / alientos continuos** (`cone_breath`: *Lanzallamas*, *Dragoaliento*, *Rayo Hielo*, *Ventisca* con 3 pulsos de daño en sector angular).
  - Añadido **golpe básico rápido entre cooldowns** (`buildBasicStrikeMove`, `power: 20`) para eliminar segundos muertos.
  - Añadida **IA táctica por rol** (`melee`, `kiter`, `tank`, `balanced`), **predicción de trayectoria (*lead aiming*)**, **dash evasivo con cooldown y *afterimage*** ante ataques de alto peligro (ignorando debuffs y golpes básicos) y **dificultad progresiva de Liga** (`computeLeagueAiDifficulty`: `0,25` intro → `0,98` Campeón Revancha) inyectada desde `startLeagueBattle()`.
- **Rediseño VFX estilo Nintendo DS sin `shadowBlur` (`src/components/battleArenaVfx.ts`, `src/components/BattleArenaScene.tsx`):**
  - ***Hitstop* puramente visual** (`2` frames en impactos fuertes, `4` en críticos; activo en `1×/2×`, omitido en `4×` y `Saltar`) preservando paridad bit a bit con `resolveBattleToCompletion`.
  - Paleta de 18 tipos con contorno oscuro DS (`dark`), estelas *ribbon* reales siguiendo la trayectoria de proyectiles (`projectileTrails`), chorros volumétricos de `14` eslabones animados para conos/alientos, hazards con arte propio por arquetipo (llamas giratorias, rocas/grietas, remolinos de agua, charcos burbujeantes), flash blanco + estrella de 8 puntas en impactos, 3 líneas de velocidad en dash evasivo y números flotantes con contorno negro completo (`strokeText`) + *pop-in* elástico.
- **Cobertura Vitest (`tests/engine/battleEngine.test.ts`):** 3 nuevos tests verificando los 6 patrones, tope de hazards, clasificación de roles, dificultad progresiva y paridad bit a bit paso a paso vs. `Saltar` (**26 suites / 197 tests en verde**).

### 2. Resultado Operativo
- El Paso 86 queda cerrado y fusionado en `main` en `v0.87.0` (`eslint` 0/0, `vitest` 26 suites / 197 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 87.0** (`pasos/paso_87.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.88.0] - Paso 87.0: Confirmación y Reemplazo Bidireccional Cría ↔ Equipo
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Motor y Store atómicos (`src/engine/teamEngine.ts`, `src/engine/breedingZoneEngine.ts`, `src/store/gameStore.ts`):**
  - Añadido `getBreederReplacementInfo()` y `addBreederToBattleTeam(state, pokemonUid, { replacementBreederUid })` para retirar un reproductor activo y sustituirlo atómicamente en su pareja (sin enviarlo al hábitat aunque `autoRelease` esté activo, y devolviendo objetos equipados al inventario si la zona queda vacía sin huevos).
  - Añadido `replaceOrDetachBattleTeamMember()` y `getBattleTeamReplacementCandidates()`, integrados en `assignPokemonToBreedingZone(..., { detachFromBattleTeam, teamReplacementUid })` para sacar a un miembro del Equipo de Combate y opcionalmente sustituirlo en su misma plaza de forma atómica, respetando el bloqueo cuando hay un reto de Liga en curso.
  - Excluidos los miembros del Equipo de Combate en `assignFamilyToBreedingZone()` para evitar fallos silenciosos al asignar una familia completa.
- **Modales HGSS y visibilidad en listas (`src/components/ConfirmBreederToTeamModal.tsx`, `src/components/ConfirmTeamToBreedingModal.tsx`, `src/components/PokemonDetailModal.tsx`, `src/components/BreedingZoneDetail.tsx`, `src/components/SpeciesDetailSheet.tsx`, `src/components/AssignPcToZoneModal.tsx`, `src/components/SendFamilyToBreedingModal.tsx`):**
  - Confirmación con selector de sustituto compatible (Rancho → Candidato → PC → Ditto) u opción *«Quitar sin reemplazar»* al añadir al Equipo un reproductor activo desde `PokemonDetailModal`, `BreedingZoneDetail` o `SpeciesDetailSheet`.
  - Badge `⚔️ Equipo` en el selector de `BreedingZoneDetail` (corrigiendo también el texto obsoleto `1× XP` → `0,1× XP`) y modal de confirmación con sustituto opcional en la misma plaza del equipo (o aviso claro de bloqueo de Liga) al enviar un miembro del Equipo a Pareja o Rancho desde `BreedingZoneDetail` o `SpeciesDetailSheet`.
- **Cobertura Vitest (`tests/engine/teamAndFavorites.test.ts`):** 3 nuevos tests verificando reemplazo atómico en ambos sentidos, exclusión de incompatibles/equipo, preservación en PC con `autoRelease` y bloqueo durante reto de Liga (**26 suites / 200 tests en verde**).

### 2. Resultado Operativo
- El Paso 87 queda cerrado y fusionado en `main` en `v0.88.0` (`eslint` 0/0, `vitest` 26 suites / 200 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 88.0** (`pasos/paso_88.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.89.0] - Paso 88.0: Tutorial Guiado de Bienvenida y Onboarding HGSS
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Motor puro del tutorial (`src/engine/tutorialEngine.ts` + `src/types/index.ts` + `src/persistence/localSaveRepository.ts`):**
  - Añadidos campos opcionales `starterSpeciesId?: 1 | 4 | 7` y `tutorial?: TutorialState` en `SaveState` (`saveVersion: 2` 100 % retrocompatible; las partidas anteriores sin `tutorial` se consideran completadas automáticamente).
  - Nueva partida arranca con `0` hábitats abiertos, solo el inicial elegido (`Nv. 5`) y **XP congeladas** (`processLevelingAndEvolutionTick` pausado mientras el tutorial está activo para evitar *exploits* offline).
  - Primera expedición en *Bosque Verde* (`src/engine/expeditionEngine.ts`, `src/store/gameStore.ts`) garantiza **2 Caterpie (`♂` + `♀`)** con `100 %` captura, `0 %` huida, botón `Huir` bloqueado y cierre automático de la expedición al capturar ambos.
  - Al desbloquear el hábitat **Bicho (`0 ₽`)** y colocar la pareja `Caterpie ♂ + ♀` en su Zona de Cría, el inicial sube de forma scriptada a **`Nv. 12`** con sus movimientos aprendidos (*Hoja Afilada* / *Dragoaliento* / *Mordisco*) para que el jugador pueda revisar/cambiar sus 4 ataques.
  - `kanto-intro-1` en `src/engine/leagueEngine.ts` usa dinámicamente el **inicial débil frente al del jugador** (`Bulbasaur → Squirtle`, `Charmander → Bulbasaur`, `Squirtle → Charmander`) garantizando una primera victoria épica a `Nv. 50`.
  - Entrega segura del **único Ditto conocido** tras la victoria o automáticamente al pulsar **`Omitir`** en cualquier momento (sin *soft-locks*).
- **Onboarding HGSS, Guía Visual y Bloqueo Limpio (`NewGameStarterModal.tsx`, `TutorialGuideBar.tsx`, `TutorialRewardModals.tsx`, `src/index.css` y vistas):**
  - Portada HGSS con login opcional con Google (`☁️ Iniciar sesión con Google` o `▶ Jugar en este dispositivo`), intro en 3 diálogos y selector HGSS de inicial (con opción `Empezar sin tutorial`).
  - Barra guía HGSS con explicaciones didácticas (XP/EVs, 9 regiones, Bicho, IVs/Naturalezas/Habilidades/Visitantes, ataques, combate automático Nv. 50 y recuperación `10 % / 6 min` y `KO 60 min`), halo dorado pulsante `.tutorial-highlight` sobre cada control/modal objetivo, bloqueo limpio de pestañas/hábitats/acciones fuera de paso, y cierre en 2 páginas (**Piedras Evolutivas permanentes** + **Ajustes en cascada `Global → Hábitat → Zona`**).
- **Cobertura Vitest (`tests/engine/tutorialEngine.test.ts`, `tests/store/gameStore.test.ts`):** 3 nuevos tests validando congelación de XP, flujo completo scriptado hasta `Nv. 12`, rival débil, entrega de Ditto y `skipTutorial` seguro (**27 suites / 203 tests en verde**).

### 2. Resultado Operativo
- El Paso 88 queda cerrado y fusionado en `main` en `v0.89.0` (`eslint` 0/0, `vitest` 27 suites / 203 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 89.0** (`pasos/paso_89.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.89.2] - Paso 88.1 *(Out of plan)*: Submenú de Ayuda en Ajustes y Aviso en Cierre del Tutorial
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Catálogo completo de mecánicas (`src/data/helpGuide.ts`):**
  - Centralizadas `10` secciones estructuradas con todas las mecánicas reales de PKFary sincronizadas con `src/engine/constants.ts`: *Hábitats y Offline*, *Cría/Parejas/Afinidad/Incubadoras*, *Genética (IVs Gen 9, Naturalezas, Habilidades, Perfectos, Shinies)*, *Automatización en Cascada*, *Visitantes/Felicidad/Economía (`₽` y `PE`)*, *XP/Evoluciones/Bebés/Formas Regionales*, *Expediciones/Pases/Eventos/Legendarios*, *Equipo/Entrenamiento (Nivel y EVs)/Movimientos/Liga 2D*, *Tienda y Mochila (objetos permanentes)* y *PC/Favoritos/SafariDex/Ficha/Nube*.
  - Añadido `filterHelpGuideSections()` con normalización insensible a tildes y mayúsculas sobre títulos, subtítulos, palabras clave y contenido.
- **Panel HGSS y Submenú en Ajustes (`src/components/HelpGuidePanel.tsx`, `src/components/SettingsModal.tsx`):**
  - Integrada la subpestaña **`📖 Ayuda`** en `SettingsModal` (`🧬 Cría` | `📖 Ayuda` | `☁️ Cuenta` + `🛠️ Dev` en local) acortando etiquetas para mantener 1 sola línea táctil en móvil (`390 px`).
  - Diseñado `HelpGuidePanel` como acordeón HGSS colapsable por defecto con botón `Abrir todo` / `Plegar todo` y buscador instantáneo que despliega automáticamente las secciones coincidentes.
- **Aviso al final del tutorial (`src/components/TutorialRewardModals.tsx`):**
  - Añadido recuadro `.hgss-plate` destacado en la página 2 de `TutorialEvolutionStonesModal` indicando que toda la guía detallada queda siempre disponible en **Ajustes (`⚙️`) → 📖 Ayuda**.
- **Cobertura Vitest (`tests/data/helpGuide.test.ts`):** 2 nuevos tests verificando integridad de las 10 secciones y búsqueda sin tildes (**28 suites / 205 tests en verde**).

### 2. Resultado Operativo
- El Paso 88.1 queda cerrado y fusionado en `main` en `v0.89.2` (`eslint` 0/0, `vitest` 28 suites / 205 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado sigue siendo el **Paso 89.0** (`pasos/paso_89.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.89.3] - Paso 88.2 *(Out of plan)*: Confirmación de Equipo en Hábitat/Cría, Exploración Compacta y Retirada de Ditto Solo
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Confirmación de miembros del Equipo en Zonas de Cría y Hábitats (`AssignPcToZoneModal.tsx`, `HabitatModals.tsx`, `ConfirmTeamToBreedingModal.tsx`, `breedingZoneEngine.ts`, `habitatEngine.ts`, `gameStore.ts`):**
  - Incluidos los miembros del Equipo de Combate (`location === 'pc'`) en `AssignPcToZoneModal` con badge `⚔️ Equipo` (priorizando siempre ejemplares libres del PC cuando existen) y confirmación atómica mediante `ConfirmTeamToBreedingModal` al confirmar la entrada.
  - Habilitado el botón `Alojar` para miembros del Equipo en `HabitatOccupancyModal` (manteniendo bloqueados Favoritos y Entrenamiento) abriendo `ConfirmTeamToBreedingModal` con aviso `extraWarning` sobre exposición a visitantes y último género/especie.
- **Pantalla de Exploraciones compacta sin scroll (`CaptureScene.tsx`, `App.tsx`):**
  - Reducida la franja superior a 1 sola línea (`Zona · 1/6 · Capt. X` + `Abandonar`), eliminando contadores duplicados de Safari Balls en cabecera y arena.
  - Compactada la placa del Pokémon salvaje a 2 líneas (con `TypeIcon`s y `Cap % · Huida %` sin barras gruesas ni fila de hábitat destino), ajustada la altura de arena/diálogo/botones táctiles y retirado el bloque redundante de registro al pie.
- **Auto-retirada de Ditto solo en Zona de Cría + aviso de huevos (`teamEngine.ts`, `habitatEngine.ts`, `breedingZoneEngine.ts`, `BreedingZoneDetail.tsx`):**
  - Creado `evictSoloDittoFromBreedingZones(state)` para devolver automáticamente a Ditto al PC cuando queda como único reproductor en `breederUids` (reseteando la zona a `groupId: null` si no quedan Pokémon ni huevos, y saneando partidas existentes al cargar).
  - Actualizado `willEmptyZoneWithEggs(uid)` en `BreedingZoneDetail` para mostrar el popup de 2 opciones (*Mantener zona hasta abrir huevos* / *Vaciar y descartar huevos*) cuando retirar al compañero de Ditto deja la zona vacía de Pokémon con huevos incubando.
- **Cobertura Vitest (`tests/engine/teamAndFavorites.test.ts`):** 3 nuevos tests (28 suites / 208 tests en verde).

### 2. Resultado Operativo
- El Paso 88.2 queda cerrado y fusionado en `main` en `v0.89.3` (`eslint` 0/0, `vitest` 28 suites / 208 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado sigue siendo el **Paso 89.0** (`pasos/paso_89.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.89.4] - Paso 88.3 *(Out of plan)*: Fix de Spoiler en Captura y Símbolos de Género SVG en Expediciones
* **Fecha:** 2026-12-30
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Eliminación de spoilers durante la animación de Safari Ball (`src/store/gameStore.ts`, `src/components/CaptureScene.tsx`):**
  - Retirado el toast global `¡X capturado!` en `performSafariAction` (`feedback: null`) para no adelantar el resultado ni desplazar verticalmente el layout en móvil, delegando el desenlace al cuadro de diálogo HGSS y al sello `¡ATRAPADO!` al terminar la animación.
  - Añadido `preThrowSnapshot` en `CaptureScene` para congelar durante `isAnimatingBall` los indicadores de posesión/SafariDex (`Nuevo`, mini Pokéball, `♂`/`♀`/`¡Pareja!`/`✓`), el contador `Capt.` y el botón `Abandonar`/`Mapa` hasta el final de la secuencia (o hasta tocar para saltar).
- **Símbolos de género pixel-art inmunes a iOS Safari (`src/components/PixelIcons.tsx`, `src/components/CaptureScene.tsx`):**
  - Creado `GenderIcon` (`'M' | 'F'`, SVG `11×11` `crispEdges` con `currentColor` y misma altura visual `y=1..9`) y aplicado en la placa del Pokémon salvaje, el indicador de pareja (`♂ ♀ ¡Pareja! / ✓`), el badge de Cebo de pareja y el resumen final de expedición.

### 2. Resultado Operativo
- El Paso 88.3 queda cerrado y fusionado en `main` en `v0.89.4` (`eslint` 0/0, `vitest` 28 suites / 208 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado sigue siendo el **Paso 89.0** (`pasos/paso_89.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*).



---

## [v0.90.0] - Paso 90.0: Fondos Temáticos de Combate (19/20 Arenas SoulSilver)
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado (`19/20` integradas; `#20 liga` pendiente de cuota con fallback procedural)

### 1. Qué se ha hecho
- **19 arenas pixel-art SoulSilver `560×420` WebP (`public/arenas/<id>.webp`, `972,8 KB` totales):**
  - Generadas 1 a 1 en modo solo-artefactos con perspectiva cenital ortogonal simétrica y centro despejado para los **`18` tipos de Gimnasio** (`roca`, `agua`, `electrico`, `planta`, `veneno`, `psiquico`, `fuego`, `tierra`, `bicho`, `volador`, `normal`, `lucha`, `hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`) y **`ruta`** (combates de ruta e intro). `#20 liga` queda temporalmente con el estadio procedural hasta renovar la cuota semanal de generación.
- **Resolución extensible, Canvas adaptativo y caché LRU/PWA (`src/data/arenaBackdrops.ts`, `src/utils/sprites.ts`, `src/utils/canvasAssetCache.ts`, `src/components/BattleArenaScene.tsx`, `src/views/BattleView.tsx`, `vite.config.ts`):**
  - Módulo `arenaBackdrops.ts` con resolución `gymId ?? challengeKind / arenaTheme` y conjunto `AVAILABLE_ARENA_BACKDROPS` que habilita `#20 liga` en 1 línea al añadir el archivo.
  - Precarga en `backdropImageCache` (LRU) con horneado en canvas auxiliar sin parpadeos: dibujo directo `560×420` en horizontal y rotación exacta `-90°` a `420×560` en vertical móvil.
  - Exclusión `**/arenas/**` del precaché Workbox + regla `CacheFirst` (`pkfary-arenas-hgss-v1`, `?v=1`).
- **Documentación y tests (`docs/GUIA_LOTES_ARTE_ARENAS.md`, `tests/data/arenaAssets.test.ts`):**
  - Guía actualizada (`19/20` integradas) y 3 nuevos tests verificando dimensiones `560×420`, unicidad SHA-256, resolución de los 18 tipos + `ruta` + fallback de `liga` y regex PWA.

### 2. Resultado Operativo
- El Paso 90 queda cerrado y fusionado en `main` en `v0.90.0` (`eslint` 0/0, `vitest` 29 suites / 211 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 89.0** (`pasos/paso_89.md` — *14 Fondos Pixel-Art SoulSilver de Expediciones*) junto al cierre de `#20 liga` al renovar la cuota.



---

## [v0.91.0] - Paso 91.0: QoL de Cría, Hábitats, Equipo, Mentas (Opción A), EXP y Limpieza
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Reset completo al vaciar Zonas de Cría (`breedingZoneEngine.ts`, `teamEngine.ts`, `habitatEngine.ts`):** al quedar vacía una Zona de Cría (`groupId: null` sin huevos), se restablecen automáticamente `useCustomSettings: false`, `targetNature: null` y `targetAbility: null` (preservándolos durante swaps de reproductores en `replaceBreederInBreedingZone`).
- **Eliminación de fondos procedurales y flash de carga (`HabitatScene.tsx`, eliminación de `habitatTilemaps.ts`):** borradas ~1.060 líneas del antiguo motor procedural de mapas y su fallback, esperando a `backdrop.status === 'ready'` antes de pintar el primer frame para erradicar el destello inicial.
- **IVs `3×2` en candidato de Equipo y popup reutilizable de naturaleza (`NatureInfoBadge.tsx`, `BreedingZoneDetail.tsx`, `PokemonDetailModal.tsx`):** añadida rejilla `3×2` de los 6 IVs en el slot `Reserva Equipo` e integrado el popup HGSS de naturaleza (`+10 % / -10 %` y nota de naturaleza original si lleva Menta).
- **Progresión de Ditto (`4` y `9` Ligas) + protección del último Ditto (`leagueEngine.ts`, `expeditionEngine.ts`, `habitatEngine.ts`, `ExpeditionDetailModal.tsx`):** recompensa idempotente (y retroactiva) del **2.º Ditto** al completar `4` Ligas Regionales (`secondDittoRewardClaimed`), inyección dinámica de **Ditto salvaje** en `9` zonas (`DITTO_ENDGAME_ZONE_IDS`, 1 por región) al completar las `9` Ligas sin alterar `RAW_ZONES` ni el conteo regional, y protección estricta sobre el último Ditto protegido (`countProtectedDittos`).
- **Filtros de origen en Equipo/Entrenamiento y EXP `0,5×` (`TeamView.tsx`, `TrainingSection.tsx`, `constants.ts`, `helpGuide.ts`):** chips `Todos | PC | Entrenamiento/Equipo | Reserva Equipo | Cría/Rancho` (+ `❤️`) en los selectores, y `TRAINING_XP_RATE_FACTOR = 0.5` (conservando `0,1×` en Hábitats/Cría).
- **Menta de Naturaleza consumible (`15.000 ₽ + 2 PE`, Opción A) y popup visual de evolución (`items.ts`, `shopEngine.ts`, `ShopView.tsx`, `BagView.tsx`, `NatureMintModal.tsx`, `ItemIcon.tsx`):** primera mecánica de objeto consumible (`ownedConsumableItems.menta_naturaleza`) que cambia `mintNature` solo para stats de combate (`getEffectiveBattleNature`) sin alterar `pokemon.nature` en cría; y modal HGSS `[Sprite pre-evo] → [Sprite evo]` al aplicar piedras/objetos evolutivos desde Mochila.
- **Retirada de Exportar/Importar JSON en Ajustes (`SettingsModal.tsx`, `tests/e2e/pkfary.spec.ts`):** eliminada la UI de JSON conservando las funciones internas de `localSaveRepository.ts` para Firestore y tests.
- **Tests (`tests/engine/paso91QolAndMints.test.ts`):** 4 nuevos tests cubriendo reset de zona, Mentas, progresión/protección de Ditto y factor de EXP (**30 suites / 215 tests en verde**).

### 2. Resultado Operativo
- El Paso 91 queda cerrado y fusionado en `main` en `v0.91.0` (`eslint` 0/0, `vitest` 30 suites / 215 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 92.0** (`pasos/paso_92.md` — *Combate 2D: Estilo Visual PokeRivalsRoyale, Auditoría de Ataques y Evasión de Hazards*).



---

## [v0.92.0] - Paso 92.0: Combate 2D (*PokeRivalsRoyale*, Auditoría de 691 Movimientos, Evasión de Hazards y Entrenamiento → Cría)
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Auditoría completa de los `691` movimientos (`src/engine/battlePatterns.ts`, `src/engine/battleAi.ts`, `src/engine/battleEngine.ts`):**
  - Centralizado `resolveEffectiveArchetype2D(move)` (expuesto en `ResolvedAttackPattern.effectiveArchetype2D`) como fuente única de verdad consumida por cooldowns, scoring, ejecución y clasificación de rol táctico.
  - Corregido *Ascuas* (`ember`) y especiales mal clasificados en `CONE_BREATH_SLUGS`/`aoe_pulse` a **proyectil** claro; corregidos ataques físicos a distancia (*Lanzarrocas*, *Tumba Rocas*, *Roca Afilada*, *Antiaéreo*, *Picotazo Veneno*, *Esquirla Helada*, *Puntada Sombría*, *Lanzamugre*, *Balón Ígneo*, etc.) a `projectile`, ráfagas (*Hoja Afilada*, *Avalancha*, *Pedrada*, *Pin Misil*, *Semilladora*, *Día de Pago*, *Follaje*, *Al Ataque*…) a `fan_barrage`, lanzados de ida y vuelta (*Huesomerang*, *Psicocorte*, *Tajo Acuático*, *Anclaje*…) a `boomerang`, rayos reales (*Rayo Hielo*, *Psicorrayo*, *Rayo Aurora*, *Aerochorro*…) a `beam`, y golpes de contacto (*Ataque Ala*, *Picotazo*, *Hoja Aguda*, *Tijera X*, *Giro Bola*…) a `melee_dash`.
- **Evasión real de hazards en el suelo (`src/engine/battleAi.ts`, `src/engine/battleEngine.ts`):**
  - Implementado `computeHazardAvoidanceSteering()` con prioridad absoluta de salida inmediata al pisar/rozar un hazard hostil (activa al 100 % incluso en gimnasios iniciales como Brock), escape bordeando paredes sin rebotar hacia el hazard (`wallBuffer` reducido al escapar), resolución simultánea de `2` hazards solapados y rodeo tangencial preventivo (`detour`), manteniendo 100 % de determinismo.
- **Elevación visual estilo *PokeRivalsRoyale* (`src/components/battleArenaVfx.ts`, `src/components/BattleArenaScene.tsx`):**
  - Ampliado el presupuesto VFX (`420` partículas, `22` *afterimages*, estelas *ribbon* de `12` puntos, `0 shadowBlur`), añadidas ondas de choque concéntricas con rayos radiales (`drawShockwaves`) y destello breve de pantalla (`drawImpactFlash`) en críticos/impactos pesados.
  - Telegrafiados progresivos en suelo (`beamTelegraph`, `pulseTelegraph`, `blink_strike`), *squash & stretch* + rebote de paso en sprites, destello radial limpio al recibir daño (sin cuadrado blanco) y barra de daño retardado (*chip bar* ámbar/dorada) sobre el sprite y en `FighterHudCard`.
- **Asignación de Pokémon en Entrenamiento a Zonas de Cría con confirmación (`breedingZoneEngine.ts`, `gameStore.ts`, `ConfirmTeamToBreedingModal.tsx`, `AssignPcToZoneModal.tsx`, `BreedingZoneDetail.tsx`, `SpeciesDetailSheet.tsx`):**
  - Habilitada la selección de Pokémon en `location === 'training'` desde todos los selectores de Zona de Cría con badge `🏋️ Entrenando` y aviso de confirmación previo (`detachFromTraining: true`) que libera limpiamente su plaza de Entrenamiento.
- **Tests (`tests/engine/battleAuditAndHazards.test.ts`):** 6 nuevos tests cubriendo auditoría de los `691` movimientos, escape/borde/doble hazard/rodeo, determinismo bit-a-bit y `detachFromTraining` (**31 suites / 221 tests en verde**).

### 2. Resultado Operativo
- El Paso 92 queda cerrado y fusionado en `main` en `v0.92.0` (`eslint` 0/0, `vitest` 31 suites / 221 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 93.0** (`pasos/paso_93.md` — *Habilidades y Climas en Combate 2D*).



---

## [v0.93.0] - Paso 93.0: Habilidades y Climas en Combate 2D
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Sistema de 4 Climas en Combate 2D (`src/engine/battleWeather.ts`):**
  - Implementados **Sol Intenso** (`Fuego ×1,35`, `Agua ×0,65`, `Rayo Solar`/`Cuchilla Solar` sin fase de carga), **Lluvia** (`Agua ×1,35`, `Fuego ×0,65`, `Trueno`/`Vendaval` con precisión `100 %`), **Tormenta de Arena** (`1/16` PS máx. cada `2,5 s` a tipos no Roca/Tierra/Acero ni *Muro Mágico*/*Velo Arena*/*Ímpetu Arena* + `+35 % SpD` a tipo Roca) y **Nieve Gen 9** (`Paisaje Nevado`, `Granizo` y `Nevada` unificados: `+35 % Def` a tipo Hielo sin daño residual y `Ventisca` con precisión `100 %`). Duración `15 s` reemplazable y `×0,5` en movimientos solares fuera de Sol.
- **Registro Validado de `45` Habilidades Activas (`src/engine/battleAbilities.ts`, `battleEngine.ts`, `battlePatterns.ts`):**
  - Añadido `ability` a `BattleTeamMember` (desde `PokemonInstance.ability` en jugador y `species.abilities[0]` determinista en Liga) y soporte en `battlePatterns.ts` para tratar los 5 movimientos climáticos como `buff_self` en vez de `debuff_target`.
  - Activación al entrar y en relevos (*Sequía*, *Llovizna*, *Chorro Arena*, *Nevada*, *Intimidación* bloqueable por *Cuerpo Puro*/*Fuerza Mental*), velocidad/curación/desgaste climático (*Clorofila*, *Nado Rápido*, *Ímpetu Arena*, *Quitanieves*, *Poder Solar*, *Cura Lluvia*, *Piel Seca*, *Gélido*), inmunidades/absorciones (*Levitación*, *Absorbe Agua*, *Absorbe Fuego*, *Absorbe Electricidad*, *Pararrayos*, *Colector*, *Herbívoro*), ofensivas/defensivas/supervivencia (*Espesura*, *Mar Llamas*, *Torrente*, *Enjambre*, *Agallas*, *Potencia*, *Energía Pura*, *Adaptable*, *Experto*, *Sebo*, *Ignífugo*, *Multiescamas*, *Escama Especial*, *Robustez*, *Cabeza Roca*, *Muro Mágico*, *Impulso*) y contacto (*Piel Tosca*, *Punta Acero*, *Cuerpo Llama*, *Electricidad Estática*, *Punto Tóxico*).
- **VFX Atmosféricos, HUD de Clima y Selector DEV (`battleArenaVfx.ts`, `BattleArenaScene.tsx`, `BattleView.tsx`):**
  - Añadido `drawWeatherOverlay()` (`0 shadowBlur`, 100 % determinista por `time`) con gotas diagonales de lluvia, haces/motas solares, ráfagas/granos de arena y copos de nieve, badge superior con cuenta atrás del clima y selector solo-dev (`import.meta.env.DEV`) en `BattleView.tsx`.
- **Tests (`tests/engine/battleWeatherAndAbilities.test.ts`):** 5 nuevos tests validando grafía exacta `45/45` contra `species.json` y `abilityDescriptions.json`, sinergias/multiplicadores, climas al entrar y expiración, *Intimidación*/*Cuerpo Puro*/inmunidades, *Robustez* (`1 PS`) y determinismo bit-a-bit (**32 suites / 226 tests en verde**).

### 2. Resultado Operativo
- El Paso 93 queda cerrado y fusionado en `main` en `v0.93.0` (`eslint` 0/0, `vitest` 32 suites / 226 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 94.0** (`pasos/paso_94.md` — *Retadores Diarios en Combate*).



---

## [v0.94.0] - Paso 95.0: Abastecimiento de Pareja 1:1 entre Zonas de Cría, Popup de Naturaleza y Tope Offline `24 h`
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado *(adelantado antes del Paso 94.0)*

### 1. Qué se ha hecho
- **Abastecimiento de pareja 1:1 entre Zonas de Cría (`src/types/index.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/incubationEngine.ts`, `src/engine/evolutionEngine.ts`, `src/store/gameStore.ts`):**
  - Añadido `supplySource?: { habitatId, zoneId } | null` en `BreedingZoneState` (`saveVersion: 2`), elegibilidad estricta 1:1 (`getEligibleSupplySourceZones`: compatibilidad por etapa final/entorno y ambos géneros posibles) y transferencia automática (`processBreedingZoneSupplyForSource`) ejecutada tras `autoReplaceBreeders` y `syncZoneTeamCandidate` e independientemente de `autoRelease`.
  - Envía género a género el primer `♂` y la primera `♀` excedentes del Rancho origen a `breederUids` de la zona destino hasta completar `2/2`, excluyendo Shinies, Favoritos y los 19 Pokémon bebé (Opción A: esperan a evolucionar en el Rancho y pasan solos al crecer), y auto-desactivándose al completar `2/2`, asignar manualmente en destino o vaciar/cambiar la zona origen.
  - UI integrada en `AssignPcToZoneModal.tsx` (pestaña `🔗 Desde otra zona`), `HabitatBreedingPanel.tsx`, `AllBreedingZonesPanel.tsx`, `BreedingZoneCard.tsx` y `BreedingZoneDetail.tsx`.
- **Popup HGSS de Naturaleza Objetivo (`src/components/NaturePickerModal.tsx`, `src/components/BreedingZoneDetail.tsx`):**
  - Sustituido el `<select>` nativo de naturaleza objetivo por un botón que abre un modal HGSS con `Ninguna` y las 25 naturalezas con badges visuales `+10% Stat` / `-10% Stat` / `Neutra (±0%)`.
- **Tope de progreso offline a `24 h` (`src/engine/constants.ts`, `src/components/OfflineSummaryModal.tsx`, `src/data/helpGuide.ts`):**
  - Ampliado `MAX_OFFLINE_DT_SECONDS` de `28_800` (`8 h`) a **`86_400` (`24 h`)** y actualizados el badge del modal offline y la Guía de Ayuda.
- **Tests (`tests/engine/breedingZoneSupply.test.ts`, `tests/engine/economyAndSimulation.test.ts`):** 5 nuevos tests cubriendo elegibilidad 1:1, transferencia sin `autoRelease`, prioridad padres/equipo, exclusión de Shinies/Favoritos/bebés con evolución automática de Pichu, auto-desactivación y tope `24 h` (**33 suites / 231 tests en verde**).

### 2. Resultado Operativo
- El Paso 95 queda cerrado y fusionado en `main` en `v0.94.0` (`eslint` 0/0, `vitest` 33 suites / 231 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 94.0** (`pasos/paso_94.md` — *Retadores Diarios en Combate*).



---

## [v0.95.0] - Paso 94.0: Retadores Diarios en Combate
* **Fecha:** 2026-12-31
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Motor puro de Retadores Diarios (`src/engine/dailyChallengeEngine.ts`, `src/types/battle.ts`, `src/types/index.ts`, `src/engine/leagueEngine.ts`):**
  - Campo retrocompatible `dailyChallenge?: DailyChallengeState` en `SaveState` (`saveVersion: 2`), desbloqueado tras ganar al menos `1` medalla y fuera del tutorial, con reset por fecha local `YYYY-MM-DD`.
  - Generador determinista de retadores difíciles escalados un peldaño por encima del progreso de Liga (`3→6` Pokémon, IVs, EVs, nivel de movimientos y `aiDifficulty`), con **`20 %`** de días **Retador Élite** (`DAILY_ELITE_CHANCE = 0.2`).
  - **1 único intento diario anti-*save-scumming*:** `startDailyChallengeBattle()` pasa inmediatamente el estado a `in_progress` y persiste en disco/nube; cualquier cierre/recarga (`F5`) se cierra como `lost` en `closeAbandonedDailyChallengeOnBoot()`. Aplica desgaste/KO de PS normal y bloquea aceptar mientras haya un `activeGauntlet` (Gimnasio, Alto Mando o Revancha) en curso.
  - **Recompensas blindadas:** `₽` + `PE` escalados más premio principal: línea evolutiva completamente nueva (etapa base/salvaje de regiones desbloqueadas, nunca Legendarios ni Ditto), género faltante para completar pareja, objeto evolutivo (priorizando no poseídos), Menta/botín extra de respaldo, y **objeto especial de cría exclusivo en retos Élite al `5 %`** (`0,20 × 0,05 = 1 %` total global exacto).
- **Store, Avisos y UI HGSS (`src/store/gameStore.ts`, `src/components/NavBar.tsx`, `src/App.tsx`, `src/views/BattleView.tsx`, `src/components/BattleArenaScene.tsx`, `src/data/helpGuide.ts`):**
  - Indicador visual de atención en `Mundo` y en la subpestaña `Combatir` mientras el reto diario está `pending`.
  - Tarjeta prioritaria en la parte superior de `BattleView` (Normal vs. `★ Retador Élite`), vista previa del equipo rival, pista de recompensa, botones **Aceptar combate** / **Rechazar** (con confirmación rápida) y recuadro de premio obtenido en el popup de victoria de `BattleArenaScene`.
  - Guía de Ayuda actualizada con la mecánica completa de Retadores Diarios.
- **Tests (`tests/engine/dailyChallengeEngine.test.ts`):** 4 nuevos tests cubriendo desbloqueo, reset `YYYY-MM-DD`, bloqueo por gauntlet, anti-save-scum, exclusión de Legendarios/Ditto/regiones bloqueadas, detección de género faltante (`Charizard ♂ → Charmander ♀`) y tasa `1 %` Élite (**34 suites / 235 tests en verde**).

### 2. Resultado Operativo
- El Paso 94 queda cerrado y fusionado en `main` en `v0.95.0` (`eslint` 0/0, `vitest` 34 suites / 235 tests y `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 96.0** (`pasos/paso_96.md` — *Audio y Música Retro HGSS (Web Audio)*).



---

## [v0.95.1] - Paso 95.1 *(Out of plan)*: Fix de Asignación de Especies Cruzadas en Zonas de Cría
* **Fecha:** 2027-01-01
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Selector de pareja y rancho dentro de Zona de Cría (`src/components/BreedingZoneDetail.tsx`):**
  - Sustituido el filtro manual por `baseStageId` en `pcAndQueueCandidates` por `canMemberBelongToZoneGroup(p, zone.groupId!)`, haciendo visibles todas las parejas cruzadas con distinto `baseStageId` (`Nidoran♂/♀`, `Tauros/Miltank`, `Volbeat/Illumise`, `Rufflet/Vullaby`, `Impidimp/Hatenna`) y filtrando de paso ramas/formas regionales incompatibles.
- **Motor y modales de asignación por familia (`src/engine/breedingZoneEngine.ts`, `src/components/AssignPcToZoneModal.tsx`, `src/components/SendFamilyToBreedingModal.tsx`):**
  - `assignFamilyToBreedingZone()` y ambos modales detectan ahora la contraparte cruzada disponible en PC/Entrenamiento para ofrecer **`Mejor pareja (♂ + ♀)`** en 1 clic, manteniendo los excedentes (`overflowAction`) acotados al grupo seleccionado.
  - `getBreedingTargetsForPokemon()` incluye zonas ocupadas compatibles vía `canMemberBelongToZoneGroup` aunque el hábitat corresponda a un tipo secundario exclusivo de la pareja (ej. `Gardevoir` entrando en la zona de `Gallade` en Hábitat *Lucha*).
  - `canZoneActAsSupplySourceForHabitat()` habilita el abastecimiento 1:1 en especies cruzadas cuando ambos lados del par están desbloqueados por región.
- **Búsqueda de pareja en expediciones (`src/engine/expeditionEngine.ts`):**
  - `findMateSearchInfoForGroup()` usa `getCrossSpeciesBreedingPair(groupId)` para apuntar a la especie contraparte (`Nidoran♀`, `Miltank`, `Illumise`, etc.) según el género faltante.
- **Tests (`tests/engine/crossSpeciesBreedingZone.test.ts`):** 4 nuevos tests unitarios cubriendo asignación directa, `best_pair`, tipos secundarios distintos, búsqueda de pareja y abastecimiento 1:1 (**35 suites / 239 tests en verde**).

### 2. Resultado Operativo
- Fix `v0.95.1` cerrado en `main` (`eslint` 0/0, `vitest` 35 suites / 239 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado continúa siendo el **Paso 96.0** (`pasos/paso_96.md` — *Audio y Música Retro HGSS (Web Audio)*).



---

## [v0.96.0] - Paso 96.0: Fixes de Combate, Selector de Naturalezas 2-Pasos, Eevee por Piedras, Tienda Regional y Reparto de Familia
* **Fecha:** 2027-01-02
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- **Combate 2D — Autodestrucción y doble KO (`src/engine/battleEngine.ts`):**
  - Definido el conjunto `SELF_SACRIFICE_MOVE_SLUGS` (`explosion`, `self-destruct`, `misty-explosion`, `memento`, `healing-wish`, `lunar-dance`, `final-gambit`) y `isSelfSacrificeMove()`.
  - Al detonar el movimiento en `aoe_pulse`, el usuario cae inmediatamente a `0 PS` (`fainted: true`) incluso si el rival esquiva o es inmune (p. ej. tipo Fantasma); mediante `deferDefenderKo` en `applyDamageHit()`, un doble KO de último vs. último se resuelve atómicamente a favor del rival (regla oficial Pokémon), mientras que si el atacante conserva reservas y el rival no, gana el atacante.
  - Penalización táctica de IA (`getSelfSacrificeAiScoreFactor`) integrada en `scoreCandidateMove()` para impedir que la IA se suicide con PS altos o siendo su último Pokémon.
- **Selector de Naturalezas en 2 pasos (`src/data/natures.ts`, `src/components/NatureTwoStepSelector.tsx`, `src/components/NaturePickerModal.tsx`, `src/components/NatureMintModal.tsx`):**
  - Creado el componente reutilizable `NatureTwoStepSelector` en 2 pantallas (`+10 % Stat / Neutra` → `-10 % Stat` con el nombre exacto de la naturaleza resultante), compartido por Zonas de Cría (con las 5 naturalezas neutras y opción `Ninguna`) y Mentas de Naturaleza (con selección directa de `Neutra` y bloqueo de la naturaleza efectiva actual).
- **Objetos Evolutivos filtrados por región (`src/engine/shopEngine.ts`, `src/views/ShopView.tsx`, `src/engine/dailyChallengeEngine.ts`):**
  - Derivación *data-driven* de `getEvolutionItemMinRegionOrder()` desde `ITEM_EVOLUTION_RULES` (`min` entre reglas de `max(region(preEvo), region(target))`), bloqueando en Tienda (`buyShopItem`, `ShopView`) y Retadores Diarios (`dailyChallengeEngine.ts`) cualquier objeto evolutivo de regiones no desbloqueadas y preservando intactos los ya poseídos en Mochila.
- **Eevee por Piedras + Fix Hábitat Hada (`src/engine/constants.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/evolutionEngine.ts`, `src/views/SafariDexView.tsx`, `src/data/helpGuide.ts`):**
  - Migradas las 8 evoluciones de Eevee (`#133`) de `HABITAT_EVOLUTION_RULES` a `ITEM_EVOLUTION_RULES` (`piedra_agua → 134`, `piedra_trueno → 135`, `piedra_fuego → 136`, `piedra_solar → 196`, `piedra_noche → 197`, `piedra_hoja → 470`, `piedra_hielo → 471`, `piedra_dia → 750` Sylveon).
  - Propagado `leagueProgress` en `isSpeciesCompatibleWithHabitatBreeding()`, `getHabitatEvolutionTarget()`, `getItemEvolutionTarget()` y `getSpeciesEvolutionGuide()`, cerrando el bug donde Eevee aparecía como compatible con Hábitat Hada en Kanto.
- **Reparto rápido de familia Cría + Hábitat (`src/engine/breedingZoneEngine.ts`, `src/store/gameStore.ts`, `src/components/SendFamilyToBreedingModal.tsx`, `src/components/AssignPcToZoneModal.tsx`, `src/components/SpeciesDetailSheet.tsx`):**
  - Añadido el atajo 1-clic **`⚡ Rápido: 2 mejores a Cría + N al Hábitat`** en ambos modales de envío de familia (protegiendo favoritos, equipo y entrenamiento, y corrigiendo el texto obsoleto `(1× XP)` a `(0,1× XP)`).
  - Añadida `sendFamilyPcToHabitats()` y el botón **`🌿 Todos al Hábitat`** con modal de confirmación (aviso de exposición a visitantes y toggles de Shiny/Perfectos) en `SpeciesDetailSheet.tsx`.
- **Tests (`tests/engine/paso96FixesAndEevee.test.ts` y suites actualizadas):** 5 nuevos tests de regresión + actualización de suites existentes (**36 suites / 244 tests en verde**).

### 2. Resultado Operativo
- El Paso 96 queda cerrado y fusionado en `main` en `v0.96.0` (`eslint` 0/0, `vitest` 36 suites / 244 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 97.0** (`pasos/paso_97.md` — *Cría 2.0: Zonas de Cría sin Tipo, XP `0×`, Piedras Consumibles y 2 Objetos Especiales*).



---

## [v0.97.0] - Paso 97.0: Cría 2.0 (XP `0×`, Piedras Consumibles, Objetos por Progenitor y `Huevo Suerte` en Entrenamiento)
* **Fecha:** 2027-01-02
* **Estado en el Plan:** Implementado *(Criadero unificado sin tipo diferido al Paso 102.0)*

### 1. Qué se ha hecho
- **Congelación de XP (`0×`) en Cría y Rancho (`src/engine/constants.ts`, `src/engine/evolutionEngine.ts`):**
  - Fijado `BREEDING_XP_RATE_FACTOR = 0` para que ni los padres ni el Rancho ganen XP ni disparen evoluciones por nivel automáticamente, conservando intacto el crecimiento por tiempo (`BABY_GROWTH_SECONDS`, acelerable `×1,5` con `Campana Alivio`) de los `19` Pokémon bebé.
- **Piedras y Objetos Evolutivos Consumibles + Retirada del Slot Evolutivo (`src/data/items.ts`, `src/engine/shopEngine.ts`, `src/engine/evolutionEngine.ts`, `src/engine/dailyChallengeEngine.ts`, `src/views/BagView.tsx`):**
  - Retirado el Slot Evolutivo de todas las Zonas de Cría (`BreedingZoneDetail`, `BreedingZoneCard`, `evolutionEngine`).
  - Convertidos los `19` objetos evolutivos a consumibles (`EVOLUTION_CONSUMABLE_ITEMS`) con precios rebalanceados (`1.000 ₽` piedras clásicas, `1.200 ₽` Solar/Día/Noche/Hielo, `1.500 ₽` Cordón Unión/Roca del Rey, `2.000 ₽` Piedra Alba/Revest./Mineral, `2.500 ₽` Manzanas/Armaduras), descontando `1` unidad al aplicarlos desde Mochila (con selección directa de forma estándar vs. regional en `Pikachu`, `Exeggcute` y `Petilil`).
  - Añadida migración idempotente `migrateBreedingItemsV2()` (`breedingItemsV2Migrated` en `SaveState`, `saveVersion: 2`) integrada en arranque, importación y sincronización cloud (`gameStore.ts`), convirtiendo cada unidad permanente poseída en **`×3` unidades consumibles**.
- **2 Slots Fijos de Objetos Especiales por Progenitor (`src/types/index.ts`, `src/engine/breedingZoneEngine.ts`, `src/engine/breedingEngine.ts`, `src/engine/shopEngine.ts`, `src/components/BreedingZoneDetail.tsx`):**
  - Cada Zona de Cría dispone de `slotSpecialItems: [slot ♂, slot ♀]` con desplegable visible en cada tarjeta de progenitor (incluso en slots vacíos).
  - **`Piedra Eterna`** hereda al **100 % la naturaleza del progenitor que ocupa ese slot** (y `50 % / 50 %` si ambos la llevan); `Lazo Destino`, `Campana Alivio` y `Amuleto Oval` bloquean duplicados en la misma zona.
  - Los objetos equipados **permanecen en su slot** al sustituir o retirar un progenitor y solo regresan automáticamente a la Mochila al desequiparlos o al vaciar completamente la Zona de Cría.
- **Reubicación de `Huevo Suerte` a Entrenamiento de Nivel (`src/components/TrainingSection.tsx`, `src/views/BagView.tsx`, `src/engine/trainingEngine.ts`, `src/engine/teamEngine.ts`, `src/data/helpGuide.ts`, `src/components/TutorialRewardModals.tsx`):**
  - `Huevo Suerte` (`×2 XP`) pasa a equiparse/desequiparse en 1 clic sobre cualquier Pokémon en **Equipo → Entrenamiento de Nivel** (`equippedTrainingItemId: 'huevo_suerte'`), devolviéndose automáticamente a la Mochila al retirarlo de entrenamiento o pasarlo a EVs/Equipo/Cría.
- **Tests (`tests/engine/paso97BreedingItemsV2.test.ts` y suites actualizadas):** 5 nuevos tests de regresión + actualización de suites heredadas (**37 suites / 249 tests en verde**).

### 2. Resultado Operativo
- El Paso 97 queda cerrado y fusionado en `main` en `v0.97.0` (`eslint` 0/0, `vitest` 37 suites / 249 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2` intacto). El siguiente hito planificado es el **Paso 98.0** (`pasos/paso_98.md` — *MTs Reutilizables (Tienda + Medallas Retroactivas) y Entrenamiento Activo por Oleadas desde el Equipo*).
