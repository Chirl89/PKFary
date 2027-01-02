# Base de Conocimiento y Lecciones Aprendidas

Este documento registra los hallazgos técnicos, arquitecturas validadas, patrones funcionales y soluciones exitosas del proyecto.

> **Principio Fundamental de Aprendizaje:**
> Si para una tarea se intentan múltiples soluciones (por ejemplo, fallan 3 y la 4ª tiene éxito), esa solución comprobada se documenta aquí como la referencia definitiva. Ante cualquier tarea posterior similar, el agente debe consultar este registro y acudir **directamente a la solución probada**, evitando iteraciones o caminos fallidos previos.

---

## 1. Configuración de Entorno y Comandos Validados
* **Comandos de ejecución comprobados:**
  - Desarrollo local: `npm run dev` (o script correspondiente)
  - Comprobación de tipos: `npx tsc --noEmit`
  - Build de producción: `npm run build`

---

## 2. Histórico de Intentos Fallidos vs. Soluciones Exitosas
*(El agente registrará aquí automáticamente cualquier problema técnico resuelto tras descartar alternativas).*

* **Integración de Subagentes y Bucles Autónomos (Agentic Loops):**
  - *Problema:* Riesgo de que bucles de auto-corrección modifiquen el alcance, rompan la arquitectura o avancen solos de paso.
  - *Intento preliminar / fallo:* Dar autonomía abierta al modelo para iterar y dar pasos por finalizados.
  - *Causa técnica:* Ruptura del control humano y desincronización con el plan maestro.
  - *Solución Definitiva Comprobada:* Limitar el bucle estrictamente a la auto-corrección técnica pre-entrega (máximo 3 iteraciones de `tsc`/linters tras `"procede"`). El avance de paso y cambios en `main` siguen dependiendo de `"paso finalizado"` de Carlos.

* **Fuente de Datos y Sprites desde ChirlGold (Paso 0):**
  - *Problema:* Reutilizar los datos y estilo de Pokémon ChirlGold sin arrastrar binarios NDS ni romper la experiencia offline en iOS PWA.
  - *Intento preliminar / fallo:* Ninguno (evitado preventivamente mediante inspección en Paso 0).
  - *Causa técnica:* `HeartGold-Generations` es un proyecto ROM-hack NDS, pero ya mantiene un volcado web estructurado en español (`guia_web/js/data.js` con tipos, stats, habilidades y `evolves_to`) y resolución de slugs Gen 5 (`guia_web/js/app.js`).
  - *Solución Definitiva Comprobada:* Extraer un JSON tipado estático (`src/data/species.json`) desde `guia_web/js/data.js` mediante script ETL y cachear los sprites Gen 5 con el Service Worker de la PWA.

* **Enfoque de Juego Multiplataforma iOS + ROG Xbox Ally X + PC (Paso 0):**
  - *Problema:* Mezclar un RPG top-down completo con un tycoon de Safari y granja multiplica la complejidad y perjudica la ergonomía táctil en iOS.
  - *Intento preliminar / fallo:* Descartado preventivamente el mundo abierto tile-a-tile para v1.
  - *Causa técnica:* Requería tilesets para 18 biomas, motor de colisiones y D-Pad virtual incómodo en móvil.
  - *Solución Definitiva Comprobada:* Opción A — PC Hub gráfico + vista visual animada de hábitats/nidos + Mapa de Expediciones con escena clásica de captura sobre React/Tailwind + entrada unificada Táctil/Gamepad/Teclado.

---

## 3. Plantilla de Registro de Incidencias Futuras
* **Plantilla:**
  - *Problema:* [Descripción precisa del error o comportamiento no deseado].
  - *Intento preliminar / fallo:* [Qué se intentó primero y por qué falló].
  - *Causa técnica:* [Razón exacta del fallo].
  - *Solución Definitiva Comprobada:* [La vía que funcionó y debe usarse siempre en adelante].


* **Política de ejecución PowerShell con npm/npx en Windows (Paso 1):**
  - *Problema:* Ejecutar `npm` o `npx` directamente en PowerShell falla con `PSSecurityException` porque `npm.ps1` está bloqueado por `ExecutionPolicy`.
  - *Intento preliminar / fallo:* Invocar `npm -v` directamente en PowerShell.
  - *Causa técnica:* Windows PowerShell intenta ejecutar el wrapper `.ps1` en lugar del `.cmd`.
  - *Solución Definitiva Comprobada:* Usar siempre `npm.cmd` y `npx.cmd` en comandos PowerShell (`npm.cmd run dev`, `npx.cmd tsc --noEmit`, `npm.cmd run test`, `npm.cmd run build`).

* **Esquema real de `data.js` de ChirlGold, formas regionales y slugs NDS (Paso 1):**
  - *Problema:* En `HeartGold-Generations/guia_web/js/data.js`, `evolves_to` no está en la raíz del Pokémon, hay 27 formas regionales con ID tipo string (`'26_alola'`), 2 entradas basura NDS (`#494 Huevo`, `#495 Huevo Malo`) y 31 slugs rotos (404 en Showdown) por truncamiento NDS a 10 caracteres o símbolos (`Nidoran♀/♂`, `Flabébé`, `Basculin (Raya Blanca)`).
  - *Intento preliminar / fallo:* Confiar directamente en `mon.slug` de `data.js` dejó 33 sprites en 404.
  - *Causa técnica:* Límites de 10 caracteres de nombres en ROM NDS y normalización incompleta de caracteres especiales en el volcado web.
  - *Solución Definitiva Comprobada:* Leer evoluciones desde `family_tree`, congelar IDs numéricos `10000..10026` en `scripts/regional-id-map.json`, excluir `#494`/`#495` y aplicar `SLUG_OVERRIDES` + `NAME_OVERRIDES` en `scripts/extract-chirlgold.mjs`, verificando 100 % de sprites HTTP 200.

* **Tipos de módulos CSS con `tsc -b` en Vite (Paso 1):**
  - *Problema:* `npx tsc --noEmit` pasaba, pero `tsc -b` en `npm run build` falló con `TS2307: Cannot find module './index.css'`.
  - *Intento preliminar / fallo:* Compilar sin archivo `src/vite-env.d.ts`.
  - *Causa técnica:* `tsconfig.app.json` necesita la referencia de tipos de cliente de Vite para declarar imports de assets `.css`.
  - *Solución Definitiva Comprobada:* Incluir `/// <reference types="vite/client" />` en `src/vite-env.d.ts`.


* **Simulación por delta `dt` invariante y compatibilidad con `SaveState` v1 (Paso 2):**
  - *Problema:* Simular ticks pequeños (1 s) frente a saltos offline largos (horas) sin acumuladores fraccionales provoca desincronización de XP, cría y regalos de visitantes; además, añadir campos obligatorios nuevos rompería partidas existentes de `saveVersion: 1`.
  - *Intento preliminar / fallo:* Evitado preventivamente durante la revisión arquitectónica previa al `"procede"`.
  - *Causa técnica:* `PokemonInstance` y `SpeciesBreedingConfig` solo almacenaban valores discretos (`level`, `breederUids`).
  - *Solución Definitiva Comprobada:* Añadir acumuladores opcionales (`xpProgress?`, `breedingProgress?`, `visitorGiftProgress?`, `maxIncubators?`) con fallback por defecto en `src/engine/`, convergencia exponencial para satisfacción (`1 - Math.exp(-dt / 30)`) y sub-pasos acotados de 60 s con tope offline de 8 h (`MAX_OFFLINE_DT_SECONDS = 28_800`).

* **Inferencia estricta de propiedades opcionales en `tsc -b` dentro de tests (Paso 2):**
  - *Problema:* `npx.cmd tsc --noEmit` pasó sin errores, pero `tsc -b` en `npm.cmd run build` falló con `TS2322` al reasignar `SaveState` a una variable `let state = { ...createInitialSaveState(), maxIncubators: 2 }`.
  - *Intento preliminar / fallo:* Confiar en la inferencia automática de objeto literal en Vitest.
  - *Causa técnica:* TypeScript infirió `maxIncubators: number` (requerido) en el literal, volviéndolo incompatible con `SaveState.maxIncubators?: number`.
  - *Solución Definitiva Comprobada:* Anotar explícitamente `let state: SaveState = { ... }` al inicializar estados de prueba que sobreescriben campos opcionales.


* **Animación de sprites en hábitats sin drenaje de batería ni re-renders en iOS Safari (Paso 3):**
  - *Problema:* Animar hasta 12 sprites paseando dentro de `HabitatScene` usando `setInterval` o `useState` a 60 fps provoca re-renders constantes del árbol React y consumo elevado en móvil.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Mezclar el bucle de simulación (`1 Hz`) con interpolación visual por frame dentro del estado de React.
  - *Solución Definitiva Comprobada:* Mantener `simulateTick` a `1 Hz` y delegar el paseo visual en keyframes CSS GPU (`transform: translate3d`) con duración/desfase deterministas por hash de `uid` y soporte `prefers-reduced-motion`.

* **Persistencia y progreso offline fiable en iOS Safari PWA (Paso 3):**
  - *Problema:* En iOS Safari/PWA `beforeunload` no es fiable y los timers `setInterval` se suspenden en segundo plano.
  - *Intento preliminar / fallo:* Evitado preventivamente en el diseño del `useGameLoop`.
  - *Causa técnica:* Ciclo de vida agresivo de WebKit al suspender pestañas/PWAs en segundo plano.
  - *Solución Definitiva Comprobada:* Guardar inmediatamente en `visibilitychange` (`hidden`) y `pagehide`, y al volver a `visible` calcular el `dt` real contra `updatedAt` pasando por `simulateTick()` (tope 8 h) con banner resumen cuando `dt ≥ 60 s`.

* **Actualización de sprites en caliente tras evolución en `PokemonSprite` (Paso 3):**
  - *Problema:* Si `PokemonSprite` guarda `src` en un `useState` inicializado una sola vez, al evolucionar un Pokémon montado en pantalla el sprite quedaba congelado en la pre-evolución.
  - *Intento preliminar / fallo:* Detectado durante la auditoría de `PokemonSprite.tsx` antes de conectar evoluciones en vivo.
  - *Causa técnica:* `useState(() => getSpriteUrl(slug, isShiny))` no reacciona a cambios en las props `slug`/`isShiny`.
  - *Solución Definitiva Comprobada:* Derivar la URL directamente de `slug` + `isShiny` y almacenar el paso de error/fallback acoplado a una clave `${slug}:${isShiny}` para auto-resetearse sin `useEffect`.



* **Verificación de tipos con Project References (`tsc -b` vs `tsc --noEmit`) (Paso 4):**
  - *Problema:* En proyectos Vite con `tsconfig.json` basado en `references` (`files: []`), ejecutar `npx.cmd tsc --noEmit` sin `-b` puede devolver código 0 sin comprobar realmente `src/` ni `tests/`, dejando pasar errores de tipos que solo afloran en `npm.cmd run build` (`tsc -b && vite build`).
  - *Intento preliminar / fallo:* Confiar únicamente en `npx.cmd tsc --noEmit` antes de correr los tests; errores como usar `rng.nextInt` o `outcome.destination` sobre un string union solo se detectaron en Vitest / `tsc -b`.
  - *Causa técnica:* `tsconfig.json` delega la compilación real en `tsconfig.app.json` y `tsconfig.node.json` mediante Project References.
  - *Solución Definitiva Comprobada:* Ejecutar siempre `npm.cmd run build` (`tsc -b && vite build`) junto con `npm.cmd run lint` y `npm.cmd run test` como gate obligatorio de sanity check, y consultar siempre los helpers exportados en `src/engine/rng.ts` (`randomInt`, `pickRandom`, `generateUid`) en lugar de asumir métodos sobre `Rng`.

* **Prefijo `use*` en funciones de dominio/motor con `eslint-plugin-react-hooks` (Paso 5):**
  - *Problema:* Nombrar acciones puras del motor o métodos del store como `useHabitatFood`, `useGlobalFeast`, `useIncubatorTonic` o `useSafariCandyOnHabitat` disparó errores `react-hooks/rules-of-hooks` en `eslint` al invocarse dentro de clases (`GameStore`) o bucles de Vitest.
  - *Intento preliminar / fallo:* Usar el prefijo `use*` para acciones de consumo de ítems del juego.
  - *Causa técnica:* `eslint-plugin-react-hooks` interpreta cualquier identificador con prefijo `use[A-Z]` como un React Hook sujeto a las reglas de invocación en componentes funcionales.
  - *Solución Definitiva Comprobada:* Reservar estrictamente el prefijo `use*` para React Hooks en `src/hooks/` y nombrar las acciones de dominio/consumo en `src/engine/` y `src/store/` con verbos como `apply*`, `consume*` o `activate*`.

* **Decaimiento offline de buffs temporales invariante a `dt` (Paso 5):**
  - *Problema:* Si los buffs temporales de comida se decrementan una sola vez tras un salto offline largo (ej. 2 h), el multiplicador se aplicaría erróneamente a todo el periodo offline; además, reutilizar el mismo buff podría apilar multiplicadores infinitos.
  - *Intento preliminar / fallo:* Evitado preventivamente en el diseño arquitectónico del Paso 5.
  - *Causa técnica:* Mezclar duración temporal fuera del bucle de sub-pasos de `simulateTick`.
  - *Solución Definitiva Comprobada:* Ejecutar `processGardenAndBuffsTick(state, step)` dentro de cada sub-paso de `60 s` en `simulateTick` (tras calcular la economía del sub-paso) y extender `remainingSeconds` con tope de `3600 s` (60 min) al reutilizar una misma comida.

* **Persistencia síncrona local vs. sincronización asíncrona en Firebase (Paso 6):**
  - *Problema:* `SaveRepository` en `LocalSaveRepository` debe ser síncrono para que el autoguardado en `pagehide` de iOS Safari no se corte, pero Firestore y Firebase Auth son inherentemente asíncronos y además `setDoc` falla con campos `undefined` anidados.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Mezclar persistencia inmediata de navegador con I/O de red en una misma interfaz síncrona.
  - *Solución Definitiva Comprobada:* Mantener `LocalSaveRepository` síncrono como fuente local inmediata y añadir `CloudSaveRepository` asíncrono (`FirebaseCloudSaveRepository` + `InMemoryCloudSaveRepository`) que guarda el snapshot validado en `payloadJson` bajo `/saves/{uid}` con `serverTimestamp()`, validación estricta en `firestore.rules` y diálogo de resolución de conflictos por `updatedAt`.

* **Error `403 PERMISSION_DENIED` en `addFirebase` por CLI en cuentas nuevas de Google (Paso 6):**
  - *Problema:* `npx.cmd -y firebase-tools@latest projects:create` creó el proyecto GCP pero falló al añadir Firebase con HTTP `403 PERMISSION_DENIED`.
  - *Intento preliminar / fallo:* Crear el primer proyecto Firebase de la cuenta exclusivamente desde CLI.
  - *Causa técnica:* Google exige aceptar los Términos de Servicio de Firebase una primera vez desde la consola web antes de habilitar `addFirebase` por API.
  - *Solución Definitiva Comprobada:* Aceptar términos y crear el primer proyecto en Firebase Console una única vez; a partir de ahí el CLI (`apps:create WEB`, `apps:sdkconfig`, `deploy --only firestore`) funciona de forma totalmente automatizada.

* **Chunking sin avisos en Vite y `react-refresh/only-export-components` (Paso 6):**
  - *Problema:* Agrupar todo `firebase` en un único chunk superaba 500 kB (710 kB), y exportar constantes (`MAIN_TAB_ORDER`) desde `NavBar.tsx` generaba warning de ESLint Fast Refresh.
  - *Intento preliminar / fallo:* Un solo chunk `firebase-vendor` y constante exportada junto al componente `NavBar`.
  - *Causa técnica:* `@firebase/firestore` y `@firebase/auth` combinados superan el umbral por defecto de Rollup; `eslint-plugin-react-refresh` exige separar constantes no-componente en módulos de tipos/datos.
  - *Solución Definitiva Comprobada:* Separar `firebase-firestore` y `firebase-auth` en `manualChunks` (junto a `species-data` y `react-vendor`) y mover `MainTab`/`MAIN_TAB_ORDER` a `src/input/types.ts`, logrando 0 warnings en `eslint` y 0 warnings en `vite build`.


* **Despliegue de Vite + PWA en GitHub Pages bajo subruta `/PKFary/` (Paso 7):**
  - *Problema:* Al abrir el repositorio en GitHub Pages aparecía pantalla en blanco porque Pages servía el `index.html` raíz sin compilar (`src="/src/main.tsx"`) y las rutas absolutas `/icons/...` y `base: '/'` devolvían 404 bajo `/PKFary/`.
  - *Intento preliminar / fallo:* Confiar en la rama `main` sin workflow de build ni `base` configurable.
  - *Causa técnica:* Vite compila assets relativos a `base` (por defecto `/`) y GitHub Pages de proyecto publica en `https://<usuario>.github.io/<repo>/`.
  - *Solución Definitiva Comprobada:* Usar `const basePath = process.env.VITE_BASE_PATH || '/'` en `vite.config.ts` (aplicado a `base`, `manifest.start_url` y `manifest.scope`), rutas relativas / `import.meta.env.BASE_URL` en HTML/componentes, y desplegar `dist/` con `.github/workflows/deploy.yml` pasando `VITE_BASE_PATH=/PKFary/` (manteniendo `/` para dev, preview, Playwright E2E y Firebase Hosting).

* **Economía pasiva infinita, XP lineal y cría ultrarrápida en tycoons offline (Paso 7):**
  - *Problema:* Con cría de 45 s, XP lineal de 10 s/nivel e ingresos pasivos por copia sin mantenimiento ni capturas, en ~1 hora se acumulaban ~80 Caterpies Nv. 1 en Evaluación, Butterfrees Nv. 100 y ~300k ₽ con una sola especie.
  - *Intento preliminar / fallo:* Balance inicial pensado solo para pruebas rápidas de desarrollo en Pasos 2–3.
  - *Causa técnica:* Falta de sumidero de ejemplares (capturas por visitantes), falta de sumidero económico (mantenimiento/alimentación) y ausencia de curva de XP no lineal.
  - *Solución Definitiva Comprobada:* Modelar las capturas de visitantes como fuente principal de ingresos (retirando ejemplares de hábitats y pagando por rareza/genética/nivel/shiny, protegiendo solo PC y Zona de Cría), entradas pasivas modestas por variedad menos mantenimiento (`upkeepPerSec`), curva de XP progresiva (`getSecondsForNextLevel`) y tasa shiny clásica `1/8192` (`1/4096` doble padre shiny).


* **Drenaje offline por mantenimiento pasivo y clasificación de rareza por etapa base (Paso 8):**
  - *Problema:* Mantener `upkeepPerSec > 0` en un juego *idle* con simulación offline puede drenar el saldo a `0 ₽` al volver tras horas de inactividad; además, clasificar rareza usando `species.stats.total` en etapas evolucionadas (como Butterfree = 395 BST) inflaría artificialmente su rareza frente a su etapa base (Caterpie = 195 BST), y eliminar la expedición gratuita sin recarga generaría riesgo de *soft-lock*.
  - *Intento preliminar / fallo:* Mantenimiento pasivo en `v0.8.0` y expedición inicial permanentemente gratuita (`0 ₽`).
  - *Causa técnica:* Mezclar costes pasivos continuos con progreso offline, evaluar rareza de encuentro sobre la etapa final en lugar de `baseStageId`, y no acotar la frecuencia gratuita de la expedición inicial.
  - *Solución Definitiva Comprobada:* Economía 100 % por capturas con ratio fijo por especie basado en `baseStageId` + `BREEDING_CYCLE_SECONDS` (techo `≤ 10 ₽` para Butterfree incluso perfecto Shiny), mejoras/comida afectando solo a la afluencia de visitantes (`visitorRateMultiplier`), y *Sendero del Claro* de pago (`80 ₽`) respaldado por 1 pase gratuito cada 4 h acumulable hasta 6 pases en `simulateTick`.

* **Inanición (*starvation*) de incubadoras globales y desvío indeseado al hábitat destino sin `autoRelease` (Paso 9):**
  - *Problema:* Con un cupo global de 6 incubadoras recorrido por orden ascendente de Pokédex (`sort((a, b) => a - b)`), criar muchas especies en paralelo provocaba que las especies de ID bajo acaparasen todos los huecos dejando bloqueadas a las de ID alto; además, enviar al `targetHabitatId` cuando `autoRelease = false` provocaba que los visitantes capturasen crías que el jugador quería conservar para evaluación.
  - *Intento preliminar / fallo:* Cupo global compartido de 6 incubadoras y rama heredada en `addPokemonAndRoute()` que priorizaba `targetHabitatId` incluso con `autoRelease = false`.
  - *Causa técnica:* Mezclar el cupo de huevos comprados en tienda con la cría natural por especie, y no acoplar el destino automático al interruptor `autoRelease`.
  - *Solución Definitiva Comprobada:* Asignar **1 incubadora dedicada por línea evolutiva final** en paralelo con bloqueo de cría al `0 %` mientras incuba (`pauseReason = 'incubating'`), separar la **Incubadora de Tienda (`MAX_SHOP_INCUBATORS = 1`)**, limitar a 1 pareja (`MAX_BREEDERS_PER_SPECIES = 2`) con migración automática al PC para excedentes, y restringir `targetHabitatId` estrictamente al modo `autoRelease = true`.

* **Renderizado pixel-art `64×64` eficiente en SVG (Paso 10):**
  - *Problema:* Escalar un generador pixel-art SVG de `24×24` a `64×64` dibujando un `<rect>` por píxel produciría ~1.800 nodos DOM por huevo (~50.000 nodos en `IncubatorView`), degradando el rendimiento en iOS Safari.
  - *Intento preliminar / fallo:* Evitado preventivamente en el diseño del Paso 10.
  - *Causa técnica:* Sobrecarga de nodos DOM en SVG cuando se pintan píxeles individuales sin agrupar.
  - *Solución Definitiva Comprobada:* Construir la matriz `64×64` en memoria y agrupar corridas horizontales por color (*run-length encoding*) en un único `<path>` por tono (`~10` nodos `<path>` por huevo), manteniendo `shapeRendering="crispEdges"` e `imageRendering: 'pixelated'`.

* **Cuelgues al cambiar de pestaña, pérdida de sesión y desincronización en iOS PWA (Paso 10):**
  - *Problema:* En iOS PWA sobre GitHub Pages, `React.lazy()` en pestañas principales sin `ErrorBoundary` colgaba la UI al fallar/actualizarse chunks; `signInWithRedirect` cross-origin (`github.io` ↔ `firebaseapp.com`) perdía la sesión por ITP; y el tick offline en `GameStore.constructor` sobrescribía `updatedAt` con `now()` antes del primer `pull`, haciendo parecer más nueva una partida vieja y bloqueando el auto-sync.
  - *Intento preliminar / fallo:* `React.lazy` sin boundary, `getAuth()` por defecto + redirect forzado en iOS, y sincronización estrictamente manual en `useCloudSync`.
  - *Causa técnica:* Chunks dinámicos tras redeploy del Service Worker, aislamiento de almacenamiento ITP en WebKit standalone y falta de ancla temporal previa al tick offline.
  - *Solución Definitiva Comprobada:* Importación directa de las 5 vistas principales + `TabErrorBoundary`, `initializeAuth` con `[indexedDBLocalPersistence, browserLocalPersistence]` + `signInWithPopup` prioritario y `waitForAuthReady`, y auto-sync real en `useCloudSync` apoyado en `store.getSyncAnchorUpdatedAt()` y `compareLocalAndRemoteSave(..., { preferNewer: true })`.


* **Salto interno NDS `#494–#543` en ChirlGold y soft-locks de bebés cross-gen al segmentar por región (Paso 11):**
  - *Problema:* Al segmentar expediciones por generación/región y exigir el 100 % de la Pokédex de cada región antes de abrir la siguiente, asumir rangos Nacionales estándar (`494..1025`) desplazaba 50 especies de Paldea (`#1026–#1075`) por el hueco interno NDS (`#494–#543`), y filtrar solo `species.id === species.baseStageId` creaba un soft-lock matemático en Kanto (14 especies como Pikachu/Snorlax), Johto (6) y Hoenn (2) cuyas pre-evoluciones bebé pertenecen a generaciones posteriores.
  - *Intento preliminar / fallo:* Evitado preventivamente mediante auditoría directa de `src/data/species.json` y prueba automatizada de alcanzabilidad completa antes del despliegue.
  - *Causa técnica:* En `HeartGold-Generations`, los IDs tras Arceus (`#493`) saltan a `#544` (Victini) hasta `#1075` (Pecharunt), y las evoluciones bebé introducidas en Gen II/IV cambian el `baseStageId` de familias de Gen I/II/III.
  - *Solución Definitiva Comprobada:* Definir los rangos exactos ChirlGold en `src/data/regions.ts` (cubriendo `1.052/1.052` especies con sufijos `_alola`/`_galar`/`_hisui`), implementar `isWildEligibleInOwnRegion()` para habilitar salvaje la etapa más temprana cuya pre-evolución directa pertenezca a una región posterior, y blindarlo con un test de cierre transitivo en `tests/engine/expeditionEngine.test.ts` que garantiza 0 soft-locks en las 9 regiones.

* **Conflictos de Legendarios únicos en hábitat y confusión `evaluation` vs `pc` (Paso 11):**
  - *Problema:* Con Legendarios limitados a 1 captura única por especie en expediciones, permitir que los visitantes los capturasen en hábitats los hacía perderse para siempre; además, enviar ejemplares retirados o recién nacidos a `location: 'evaluation'` en lugar de `'pc'` confundía al jugador al mostrar el botón `A PC`.
  - *Intento preliminar / fallo:* Captura indiscriminada de ocupantes en `processEconomyTick()` y destino `'evaluation'` por defecto en `addPokemonAndRoute()` / `SpeciesDetailSheet`.
  - *Causa técnica:* Falta de filtro `!species.isLegendary` en el selector de capturas de visitantes y coexistencia redundante de `evaluation` frente a `pc`.
  - *Solución Definitiva Comprobada:* Excluir a los Legendarios de las capturas de visitantes en `processEconomyTick()` (exhibición pura para `PE/s` y satisfacción) y enrutar directamente a `location: 'pc'` al retirar de cría/hábitat, eclosionar huevos y capturar sin suelta automática.

* **Mapeo de habilidades entre etapa final y etapa base al criar (Paso 12):**
  - *Problema:* Como solo crían etapas finales y los huevos nacen en etapa base (`baseStageId`), comparar `childSpecies.abilities.includes(parent.ability)` por nombre exacto rompía la herencia en todas las familias donde la habilidad cambia de nombre al evolucionar (ej. *Butterfree* `Ojo Compuesto` → *Caterpie* `Polvo Escudo`).
  - *Intento preliminar / fallo:* Filtrado por nombre exacto en `inheritAbility()` antes del Paso 12, que dejaba vacío `matchingParentAbilities` y caía a 100 % aleatorio si ningún padre tenía ★.
  - *Causa técnica:* Las habilidades por especie en ChirlGold cambian de nombre entre pre-evolución y etapa final pero mantienen correspondencia por índice de slot.
  - *Solución Definitiva Comprobada:* Resolver `mapParentAbilityToChild()` buscando primero coincidencia exacta en `childSpecies.abilities` y, en su defecto, mapeando por `parentSpecies.abilities.indexOf(parent.ability)` → `childSpecies.abilities[slotIndex]`; devolver `null` para Ditto hace además que la regla `40 / 40 / 20` degrade de forma natural y simétrica a `40 %` progenitor / `60 %` aleatorio.


* **Curación de 72 zonas icónicas explícitas (`speciesIds`) sin soft-locks ni huecos de catálogo (Paso 13):**
  - *Problema:* Filtrar expediciones por 4 sub-biomas genéricos de tipos generaba pools demasiado grandes (~35–40 especies) e impersonales; pero pasar a listas manuales `speciesIds` en 9 regiones (1.052 especies) introduce el riesgo de omitir 1 especie y causar un soft-lock que bloquee la región siguiente.
  - *Intento preliminar / fallo:* Evitado preventivamente extrayendo primero la lista exacta de especies elegibles salvajes por región desde `src/data/species.json` (`isWildEligibleInOwnRegion`) antes de redactar las 72 zonas.
  - *Causa técnica:* En ChirlGold existen formas regionales con IDs `10000+` y algunas evoluciones sin enlace `evolvesTo` directo desde su pre-evolución (ej. `Crabominable`, `Lycanroc`, `Brambleghast`), que requieren aparecer explícitamente en el pool de su región.
  - *Solución Definitiva Comprobada:* Definir `speciesIds` explícitos en `src/data/expeditions.ts` derivando `types` automáticamente por frecuencia, y exigir en `tests/engine/expeditionEngine.test.ts` que las 72 zonas estén pobladas, solo contengan especies válidas de su región y alcancen el cierre transitivo de las **1.052/1.052 especies** región a región.

* **Navegación de 18 hábitats en PC vs. táctil iOS y estado `seenSpeciesIds` vs. `discoveredSpeciesIds` (Paso 14):**
  - *Problema:* Un carrusel horizontal único (`overflow-x-auto`) de 18 tarjetas (~3.200 px) es cómodo con el dedo en iOS Safari pero muy incómodo en PC con ratón de rueda vertical; por otro lado, mezclar especies vistas y capturadas en `discoveredSpeciesIds` rompería el desbloqueo regional al 100 % y la unicidad de Legendarios.
  - *Intento preliminar / fallo:* Carrusel horizontal compartido para todos los dispositivos en Pasos 3–13.
  - *Causa técnica:* Falta de layout adaptativo Maestro-Detalle en `lg:` para PC y ausencia de campo separado para avistamientos.
  - *Solución Definitiva Comprobada:* Usar un panel lateral `lg:sticky` en cuadrícula **`2×9`** (18 celdas exactas sin scroll) en `HabitatsView.tsx` para PC (`≥ 1024 px`) conservando el carrusel táctil en `< lg` y listas `xl:grid-cols-2`, y almacenar avistamientos en `seenSpeciesIds?: number[]` independiente de `discoveredSpeciesIds`.


* **Desajuste de costes heredados en hábitats y migración unidireccional de capacidad en partidas existentes (Paso 15):**
  - *Problema:* Tras pasar a la economía por capturas en Paso 8 (`2–10 ₽` en comunes), conservar precios fijos por tipo (`600 → 90.000 ₽`) y mejoras acopladas a `config.cost * 0.6` bloqueaba tipos disponibles desde Kanto (Hada, Fantasma, Dragón); además, al bajar la capacidad inicial de `12` a `6` en Nv. 1, `syncHabitatCapacitiesToCurve()` solo actualizaba al alza (`h.capacity < expectedCap`), dejando partidas existentes en `0/12` en Nv. 1.
  - *Intento preliminar / fallo:* Sincronizar capacidades solo al alza para evitar desbordes en partidas antiguas.
  - *Causa técnica:* Las partidas `saveVersion: 1` persistían `capacity: 12` en cada hábitat y la condición `<` ignoraba ajustes a la baja de la curva.
  - *Solución Definitiva Comprobada:* Calcular el coste de desbloqueo dinámicamente por número de hábitats abiertos (`HABITAT_UNLOCK_COSTS` / `getNextHabitatUnlockCost`) con curva uniforme de mejoras (`HABITAT_UPGRADE_COSTS`), y hacer `syncHabitatCapacitiesToCurve()` bidireccional (`h.capacity !== expectedCap`) devolviendo al PC (`location: 'pc', habitatId: null`) cualquier excedente sin perder ejemplares.


* **Evaluación genética de pre-evoluciones vs. etapa final y prioridad por género en Zona de Cría (Paso 16):**
  - *Problema:* Evaluar `isBestNature`/`isBestAbility` sobre `pokemon.speciesId` hacía que pre-evoluciones con orientación de stats distinta a su evolución final (ej. *Caterpie Firme* vs. *Butterfree Modesto*) recibieran bonos ficticios `+18` y desplazaran a ejemplares mejores; además, ordenar `autoRelease` y alertas sin separar géneros permitía que excedentes de un género expulsaran mejoras del otro y que `assignPokemonToBreeding` aceptara parejas `♂+♂` o `Ditto+Ditto`.
  - *Intento preliminar / fallo:* Evaluación sobre la especie instantánea del Pokémon y validación únicamente por `breederUids.length < 2`.
  - *Causa técnica:* Falta de proyección a etapa final en `calculateGeneticScore()`, ausencia de validación `areBreedersCompatible()` en `assignPokemonToBreeding()` y falta de comparación por género frente a los reproductores activos.
  - *Solución Definitiva Comprobada:* Proyectar naturaleza y habilidad a la última etapa evolutiva (`getEvaluationSpecies` + `projectAbilityToEvaluationSpecies` compartiendo `remapAbilityForEvolution`), validar compatibilidad de pareja al asignar/migrar reproductores y evaluar tanto alertas (`evaluateGroupBreedingAttention`) como prioridad de retención Top 5 estrictamente por género.

* **Sobrescritura silenciosa en sincronización cloud multi-dispositivo y pérdida de acciones en iOS PWA (Paso 17):**
  - *Problema:* Al volver de segundo plano (`visibilitychange -> visible`), `useGameLoop` ejecutaba `handleVisibilityResume()` antes que `useCloudSync`, sobrescribiendo `updatedAt = now()` y haciendo que un dispositivo viejo pisara la nube; en un dispositivo nuevo sin `localStorage`, la partida inicial recién creada tenía `updatedAt = now()` y podía machacar la nube; además, esperar 60 s para subir acciones del usuario provocaba pérdidas si en iOS PWA se cerraba la app antes del minuto.
  - *Intento preliminar / fallo:* Auto-sync exclusivamente cada 60 s + `pagehide` con un único ancla `bootLoadedUpdatedAt` solo para el arranque inicial y `pushNow()` ciego sin comprobar reconciliación.
  - *Causa técnica:* Orden de listeners entre `useGameLoop` y `useCloudSync`, ausencia de marca de partida virgen (`isFreshStarterSave`), reescritura implícita de `updatedAt` en `exportSaveJson()`, y cortes de peticiones de red en `pagehide` de WebKit.
  - *Solución Definitiva Comprobada:* Congelar `resumeAnchorUpdatedAt` en `handleVisibilityResume()` antes del tick offline, marcar `isFreshStarterSave` para que una partida virgen jamás pise la nube, prohibir cualquier `push` automático hasta completar la reconciliación (`reconciledRef`), detectar escrituras de otro dispositivo con `lastKnownRemoteUpdatedAt`, y subir reactivamente tras cada mutación del store (`2,5 s` debounced en gestión, `400 ms` en captura/fin de expedición) con cola `pendingPushRef` y respaldo cada `60 s` solo si `cloudDirty`.

* **Pérdida de reconciliación cloud al abrir o refrescar (`F5`) por envenenamiento de `updatedAt` y refs en memoria (Paso 18):**
  - *Problema:* Al abrir el juego o pulsar `F5`, el dispositivo no descargaba la partida más reciente de la nube y llegaba a considerar más nueva su copia local vieja.
  - *Intento preliminar / fallo:* Mantener `lastKnownRemoteUpdatedAtRef` y `hasLocalUserChangesSinceCloudSync` solo en memoria RAM, grabar `updatedAt = now()` en `localStorage` durante `GameStore.constructor()`, `pagehide` y antes de `pull()`, y leer Firestore con `getDoc()` en lugar de `getDocFromServer()`.
  - *Causa técnica:* Al refrescar (`F5`), `pagehide` guardaba el `updatedAt` del último tick pasivo (`now()`) en `localStorage` y reiniciaba los `useRef` a `null`, haciendo que la recarga viera `localUpdatedAt > remoteUpdatedAt` sin recordar cuál era la última versión remota sincronizada ni distinguir ticks pasivos de acciones reales del jugador.
  - *Solución Definitiva Comprobada:* Persistir `{ uid, lastSyncedRemoteUpdatedAt, hasUnsyncedUserAction, lastUserActionAt }` en `localStorage` (`pkfary_cloud_meta_v1`), usar `getDocFromServer(ref)` en `pull()` cuando hay red, bloquear el guardado pasivo (`persistNow({ passive: true })`) antes de reconciliar cuando existe sesión cloud sin acciones locales, detectar cambios remotos de cualquier magnitud (`remoteMs > lastKnownMs`), escuchar también `window.focus` (cooldown 5 s) y poblar `offlineSummary` + `activityLog` en `replaceStateFromCloud()`.


* **Autosuelta de última etapa evolutiva sin desplazar mejoras ni estancar la Reserva (Paso 19):**
  - *Problema:* Filtrar `rotatables` únicamente por `isFinalStage` podía expulsar a un ejemplar bueno ya evolucionado antes que a pre-evoluciones peores; además, sin barrido automático tras `processLevelingAndEvolutionTick()` una Reserva llena de pre-evoluciones se quedaba bloqueada al evolucionar, y las líneas con mismo `growthTier` en todas las etapas (como *Caterpie → Metapod → Butterfree*) apenas cambiaban de precio al evolucionar.
  - *Intento preliminar / fallo:* Evitado preventivamente durante el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Separar la clasificación de mejoras respecto a los padres del filtro de etapa final, y depender solo de `addPokemonAndRoute()` para ejecutar la autosuelta.
  - *Solución Definitiva Comprobada:* Clasificar primero qué ejemplares merecen quedarse (intocables + mejoras reales de reproductores por género, con salvaguarda Top 5 solo si hay `0` reproductores) en `enforceAutoReleaseForGroup()`, filtrar después los excedentes por `isFinalStage` cuando `autoReleaseFinalStageOnly = true`, invocar el barrido automáticamente al evolucionar a etapa final en `evolutionEngine.ts` (pausando solo en `waiting_evolution` al llenar `5/5`), y sumar `+getEvolutionStageIndex(species.id)` (`+0/+1/+2 ₽`) en `calculateVisitorCaptureReward()`.


* **Historial de capturas de visitantes por hábitat persistido en `HabitatState` (Paso 20):**
  - *Problema:* Mantener `recentVisitorCaptures` solo en RAM dentro de `GameStoreSnapshot` hacía que se perdiera tras `F5` o cierres de iOS PWA, mezclaba todos los hábitats y además los ticks offline en `constructor()`/`replaceStateFromCloud()` no invertían ni recortaban el orden cronológico.
  - *Intento preliminar / fallo:* Evitado preventivamente durante el análisis arquitectónico previo al `"procede"`.
  - *Causa técnica:* Duplicación de estado efímero en `GameStore` desconectado de `SaveState` y del motor puro `economyEngine.ts`.
  - *Solución Definitiva Comprobada:* Persistir `recentVisitorCaptures?` y `topVisitorCaptures?` (máx. `10` entradas compactas `HabitatCaptureRecord`, ~75 KB en el peor caso de 18 hábitats frente al tope de `800 KB` en `firestore.rules`) directamente en `HabitatState` mediante `appendHabitatCaptureHistory()` dentro de `processEconomyTick()`, asegurando determinismo, aislamiento por hábitat y sincronización cloud automática.

* **Densidad móvil en Zona de Cría, separación de hábitats y protección de último ejemplar/género (Paso 21):**
  - *Problema:* Las tarjetas completas de `PcHubView` ocupaban ~170 px en 1 columna en teléfono (~2,5 tarjetas por pantalla), las especies que solo existían en hábitats ensuciaban la Zona de Cría, `SpeciesDetailSheet` mezclaba decenas de ejemplares de hábitat junto a la Reserva, y alojar por error el último ejemplar o el último de un género exponía la especie a ser capturada por visitantes sin aviso.
  - *Intento preliminar / fallo:* Evitado preventivamente manteniendo el diseño completo en `sm+` y creando un layout minimalista dedicado en `< sm`.
  - *Causa técnica:* Reutilizar una única tarjeta densa para escritorio y móvil, y no distinguir en la UI entre ejemplares protegidos (`breeding`/`pc`/`evaluation`) y expuestos (`habitat`).
  - *Solución Definitiva Comprobada:* Renderizar cuadrícula minimalista de 2 columnas en `< sm` conservando tarjetas completas en `sm+`, ocultar especies solo-hábitat en `PcHubView`, aislar `habitatMembers` en un acordeón cerrado por defecto en `SpeciesDetailSheet`, y centralizar `getPokemonExposureWarning()` en `src/engine/habitatEngine.ts` para pedir confirmación únicamente cuando el movimiento deja `0` ejemplares protegidos o `0` del mismo género (excluyendo Legendarios inmunes).


* **Generalización de pases gratuitos de expedición sin desperdicio ni ruptura de `saveVersion: 1` (Paso 22):**
  - *Problema:* Al abrir los pases gratuitos a todas las zonas desbloqueadas, consumir el pase automáticamente al entrar en zonas baratas (`80 ₽`) impediría al jugador ahorrarlos para zonas caras (`130–1.000+ ₽`); además, renombrar `starterExpeditionPasses` en `SaveState` rompería partidas existentes y sincronización en Firestore.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Falta de parámetro explícito de método de pago en `StartExpeditionOptions` y acoplamiento de la UI a un único botón implícito.
  - *Solución Definitiva Comprobada:* Mantener intactos los nombres de campos en `SaveState` (`starterExpeditionPasses` / `starterExpeditionPassProgress`), añadir `useFreePass?: boolean` en `StartExpeditionOptions` (`undefined` = auto, `true` = pase, `false` = pagar `₽`) y mostrar el doble botón (`🎟️ Pase gratis` / `Pagar X ₽`) en `ExpeditionView` únicamente cuando la región está desbloqueada y `starterPasses > 0`.

* **Resolución de zona de búsqueda de pareja en familias con evolución ramificada y partidas antiguas (Paso 23):**
  - *Problema:* Al buscar la pareja de una especie desde su ficha (`SpeciesDetailSheet`), los ejemplares existentes/huevos carecen de `capturedZoneId`, los evolucionados tienen un `speciesId` ausente en `zone.speciesIds` y las pre-evoluciones ramificadas (`Pikachu`, `Eevee`) se agrupan bajo su `baseStageId` (`isUnbranched === true`), quedando fuera del bloque normal de Zona de Cría.
  - *Intento preliminar / fallo:* Colocar el panel *"Buscar pareja"* dentro de la rama `!isUnbranched` habría ocultado la opción para `Eevee`/`Pikachu` sin evolucionar; detectado al validar el `groupId` de *Pikachu* (`#172 Pichu`) en el test unitario.
  - *Causa técnica:* `getPokemonGroupId()` mapea pre-evoluciones ramificadas a su `baseStageId` y las zonas salvajes listan solo etapas capturables de la familia.
  - *Solución Definitiva Comprobada:* Persistir `capturedZoneId?` opcional en `PokemonInstance`, resolver la zona objetivo comparando `sp.baseStageId === groupSpecies.baseStageId` (priorizando `capturedZoneId` y cayendo a la zona desbloqueada más barata/concentrada) y renderizar el panel `💞 Buscar pareja` fuera de la rama `!isUnbranched`.

* **Filtro "Con Cría" (`validPairsCount` vs. `breederCount`) y barra dual cría/incubación en tarjetas globales (Paso 24):**
  - *Problema:* Filtrar `Con Cría` por `breederCount > 0` incluía especies con solo `1/2` reproductor; además, como la cría 1:1 se reinicia a `0 %` durante la incubación del huevo, mostrar barra solo en la fase de cría provocaba saltos visuales y pérdida de progreso durante la segunda mitad del ciclo.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Confundir ocupación parcial de slots (`breederCount`) con pareja reproductora activa (`validPairsCount`), y desacoplar el indicador visual del ciclo cría → incubación.
  - *Solución Definitiva Comprobada:* Filtrar `Con Cría` estrictamente por `validPairsCount > 0` y mostrar una barra dual en `PcHubView` (verde en cría activa, índigo en incubación, oculta en pausas `5/5` o `⏳ Evo`, con variante ultrafina `h-1` en móvil `< sm`).


* **Equilibrio dinámico entre producción (cría/evolución) y consumo (visitantes con Safari Balls) (Paso 25):**
  - *Problema:* Con capturas garantizadas cada `180 s` (`30–90/h`) frente a cría lenta (`25–135 min`), los hábitats permanecían crónicamente vacíos; por otro lado, un techo fijo de visitas habría saturado los hábitats en endgame con cientos de parejas criando, y una curva XP única con exponente `1.55` atascaba la Reserva (`5/5 ⏳ Esperando evo`) al acelerar la cría.
  - *Intento preliminar / fallo:* Evaluado y descartado en planificación tanto un intervalo fijo por felicidad como una curva lineal `1..1.000` para la tasa de entrada.
  - *Causa técnica:* Desacoplamiento entre la cadencia de visitantes y la población exhibida (`totalExhibited`), y curva XP única que castigaba igual los niveles de evolución (`10–55`) que el endgame (`56–100`).
  - *Solución Definitiva Comprobada:* Simular visitantes reales con `5` Safari Balls compartiendo `BASE_CATCH_BY_TIER`/`BASE_FLEE_BY_RARITY` con `expeditionEngine.ts`, intervalo autorregulado `max(10, 1200 / (factorFelicidad × (0.5 + totalExhibited × 0.03)))`, entrada `1–20 ₽` con curva `sqrt` sobre `1..1.000` especies exhibidas, y curva XP en 2 tramos (`Nv. 1–55` ágil / `Nv. 56–100` endurecida).


* **Parametrización de XP en Zona de Cría sin constantes huérfanas (Paso 26):**
  - *Problema:* `BREEDING_XP_RATE_FACTOR` estaba definida a `0` en `src/engine/constants.ts`, pero `processLevelingAndEvolutionTick()` excluía `location === 'breeding'` a mano sin importar la constante.
  - *Intento preliminar / fallo:* Ninguno (detectado en la inspección previa al `"procede"`).
  - *Causa técnica:* Excluir `breeding` por filtro literal en el `if` en lugar de aplicar `BREEDING_XP_RATE_FACTOR` sobre `dtSeconds`.
  - *Solución Definitiva Comprobada:* Importar y aplicar `BREEDING_XP_RATE_FACTOR` (`1`) directamente en `processLevelingAndEvolutionTick()` para que cualquier ajuste futuro de velocidad de XP en cría se controle desde una única constante.


* **Extracción de seguidores NDS (`Overlay 131`), escala entera 1:1 en Canvas 2D y precaché PWA de miles de assets (Paso 27):**
  - *Problema:* Al extraer los 1.052 sprites acompañantes desde `Pokemon ChirlGold.nds`, sumar un `sprite_id` base fijo (`428 + f10[id]`) desplazaba en 56 posiciones a todos los Pokémon de Gen 5–9; en la UI, escalar sprites `32×32` a `28×28` o `64×64` con `object-cover` deformaba píxeles, agrandaba demasiado los Pokémon y recortaba filas enteras (ocultando ejemplares); además, `prefers-reduced-motion: reduce` en Windows congelaba el paseo y precachear 2.104 PNGs en Workbox habría bloqueado la PWA en iOS.
  - *Intento preliminar / fallo:* Buscar por `sprite_id = 484 + f10` / `428 + f10`, usar `drawW = 28` sobre `384×192` con `max-h-72 object-cover` y bloquear el bucle con `prefers-reduced-motion`.
  - *Causa técnica:* `Overlay 131` intercala 56 `sprite_id` de NPCs/Pokéathlon a mitad de tabla, el reescalado no entero con *nearest-neighbor* descarta filas/columnas de píxeles, y `globPatterns: ['**/*.png']` de Workbox incluye todo `public/`.
  - *Solución Definitiva Comprobada:* Indexar directamente la tabla secuencial de seguidores en `Overlay 131` (`0x248A + f10[species] * 6`) obteniendo `1.052/1.052` sprites exactos; usar Canvas `640×320` en proporción `2:1` sin `object-cover` dibujando sprites a escala `1:1` exacta (`32×32` y `64×64`) con máscaras de colisión `24×12` por mapa; y añadir `globIgnores: ['**/followers/**', '**/habitats/**']` + `runtimeCaching` `CacheFirst` en `vite.config.ts`.


* **`inheritedBranchId` obsoleto atrapando formas regionales o ramas alternativas en la misma tarjeta (Paso 28):**
  - *Problema:* Al evolucionar manualmente un *Pikachu* criado por *Raichu* (`inheritedBranchId: 26`) hacia *Raichu de Alola* (`#10000`), ambos quedaban atrapados en la tarjeta de *Raichu*, con evaluación ★ incorrecta y etiqueta residual `Rama: Raichu`.
  - *Intento preliminar / fallo:* En Pasos 2–9 se comprobaba `inheritedBranchId` antes que `resolveSingleFinalStageId(speciesId)` en `getSpeciesGroupId()` y solo se limpiaba `inheritedBranchId` cuando `inheritedBranchId === newSpecies.id`.
  - *Causa técnica:* Divergir manualmente de la rama heredada dejaba un `inheritedBranchId` huérfano que sobrescribía la especie física final del Pokémon.
  - *Solución Definitiva Comprobada:* Priorizar siempre `resolveSingleFinalStageId(speciesId)` en `getSpeciesGroupId()`, limpiar `inheritedBranchId` en `applyEvolutionToInstance()` al alcanzar cualquier etapa final o rama desde la que el destino heredado ya no sea alcanzable (`!canReachEvolutionTarget`), y sanear residuos en `migrateSpeciesConfigsToFinalStage()` al cargar partidas existentes.



* **Felicidad relativa que penalizaba expandir y deriva ascendente del intervalo de visitantes (Paso 29):**
  - *Problema:* Calcular la ocupación de felicidad como `totalExhibited / totalUnlockedCapacity` hacía que comprar o mejorar hábitats bajara la felicidad; además, calcular `visitorIntervalSeconds` sobre `state.satisfaction` (en lugar de `targetSatisfaction`) provocaba que, al bajar la felicidad objetivo tras un reajuste, el texto `1 cada X` subiera segundo a segundo pareciendo un contador ascendente.
  - *Intento preliminar / fallo:* Usar `state.satisfaction` suavizada en `calculateSafariEconomySnapshot()` y no mostrar una cuenta atrás separada para la próxima visita.
  - *Causa técnica:* Mezclar el valor suavizado en transición (`state.satisfaction`) dentro de una métrica de cadencia en UI, y acoplar la felicidad a la capacidad actual en vez de a techos globales del juego.
  - *Solución Definitiva Comprobada:* Basar la felicidad en techos globales absolutos con curvas `sqrt` (coherentes con el 50–60 % de ocupación objetivo: `1.000` población, `1.000` variedad, `18` hábitats), calcular `visitorIntervalSeconds` sobre `targetSatisfaction` junto con un termostato `calculateVisitorOccupancyFactor()` sobre hábitats poblados, y exponer `nextVisitorInSeconds` como cuenta atrás real en `SafariHeader.tsx`.



* **Colisión de iconos `★`, desempates entre perfectos y especies sin habilidades listadas como `#851 Magearna` (Paso 30):**
  - *Problema:* Reutilizar `★` a la vez para Shiny, Naturaleza óptima y Habilidad óptima generaba ambigüedad visual al añadir una estrella para Pokémon Perfectos; además, en empates de `calculateGeneticScore` (`222`/`262`) el orden era arbitrario (sin priorizar etapa evolutiva ni nivel), y `#851 Magearna` tiene `abilities: []` / `bestAbilities: []` en `species.json`, provocando error en `pickRandom(rng, species.abilities)` al instanciarla y haciendo inalcanzable la condición de perfección.
  - *Intento preliminar / fallo:* El test unitario de `isPerfectPokemon` con `#851 Magearna` destapó inmediatamente la excepción de `pickRandom` sobre array vacío en `createPokemonInstance`.
  - *Causa técnica:* Falta de guarda `species.abilities.length > 0` en `createPokemonInstance()` y ausencia de comparador de desempate compartido.
  - *Solución Definitiva Comprobada:* Separar la iconografía en `★` (Naturaleza/Habilidad), `⭐`/`🌟` (1 / 2+ Perfectos), `✨`/`💫` (Shiny / pareja doble-Shiny) y `🔮` (evolución pendiente); centralizar `isPerfectPokemon()` (tratando `bestAbilities.length === 0` como satisfecho) y `comparePokemonQualityDesc()` en `src/engine/pokemonFactory.ts`; y añadir fallback seguro en `createPokemonInstance()` cuando `species.abilities.length === 0`.


* **Asimetría entre fallback de hueco libre y reemplazo en hábitat lleno para pre-evoluciones y doble tipo (Paso 31):**
  - *Problema:* Cuando un grupo configurado con `targetHabitatId` en el tipo secundario de la etapa final (ej. *Charizard* en `Volador`) producía una pre-evolución monotipo (*Charmander*, solo `Fuego`), `findAvailableHabitat()` ya la redirigía a `Fuego` si había hueco libre, pero si `Fuego` estaba lleno (`100 %`), el Paso 3 de reemplazo del más barato comprobaba únicamente `preferredId` (`Volador`), fallaba por incompatibilidad y soltaba al Pokémon aunque valiera más `₽` que los ocupantes de `Fuego` (mismo hueco en doble tipo cuando el hábitat preferido estaba lleno de ejemplares más caros).
  - *Intento preliminar / fallo:* En el Paso 29 el fallback a hábitats compatibles se aplicó solo a la búsqueda de huecos libres y no al bloque de sustitución en hábitats llenos.
  - *Causa técnica:* Acoplar el Paso 3 exclusivamente a `preferredHabitat` en lugar de iterar los hábitats compatibles desbloqueados en orden de prioridad.
  - *Solución Definitiva Comprobada:* Cuando `config.targetHabitatId !== null`, recorrer en orden `[preferredId (si compatible), ...otros getCompatibleHabitatIds(displacedSpecies)]` en el bloque de reemplazo de `enforceAutoReleaseForGroup()`, respetando la preferencia del jugador primero y protegiendo siempre Shinies y Legendarios.



* **Assets oficiales de tipos Pokémon desde WikiDex sin hotlinking ni colisión de variantes de español (Paso 32):**
  - *Problema:* Hacer *hotlink* directo a `images.wikidexcdn.net` expone la app a roturas por hashes/timestamps (`/latest/.../`), bloqueos de CDN y fallos en modo offline iOS PWA; además, la página `https://www.wikidex.net/wiki/Tipo` mezcla variantes de español de España (`Tipo_lucha_LPZA.png`, `Tipo_bicho_LPZA.png`) con variantes de Hispanoamérica (`Tipo_pelea_LPZA.png`, `Tipo_insecto_LPZA.png`) y nombres con tildes (`eléctrico`, `psíquico`, `dragón`).
  - *Intento preliminar / fallo:* Evitado preventivamente mediante inspección de la página y descarga local verificada antes de escribir componentes UI.
  - *Causa técnica:* Dependencia de CDN externo no precacheado y URLs percent-encoded con variantes regionales en WikiDex.
  - *Solución Definitiva Comprobada:* Descargar y validar los 18 badges LPZA (`150×36` px) y 18 iconos EP SVG (`39,8 KB` totales) en `public/types/` mediante `scripts/fetch-wikidex-types.mjs` con nombres ASCII limpios (`electrico`, `psiquico`, `dragon`), referenciarlos con `${import.meta.env.BASE_URL}types/...` desde `src/utils/typeAssets.ts` y dejar que Workbox los precachee automáticamente para uso 100 % offline en local y `/PKFary/`.



* **Fuga indirecta de ubicación de Legendarios en contadores `X/Y` de zonas de expedición (Paso 33):**
  - *Problema:* Al bloquear la aparición de Legendarios en expediciones hasta completar el 100 % de no-legendarios de la región, ocultar únicamente el badge `♛` y el Radar dejaba igualmente al descubierto dónde estaban los Legendarios porque el contador `Capturados: X/Y` de cada zona usaba `fullPool.all.length` (ej. `7/8` en *Central de Energía*), induciendo además a gastar pases buscando un Pokémon aún bloqueado.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Mezclar el denominador de especies visibles en la tarjeta de zona con el pool estático completo (`fullPool.all`) en lugar de filtrarlo según `legendariesUnlocked`.
  - *Solución Definitiva Comprobada:* Mantener `X/total` (ej. `X/151`) en la cabecera regional y derivar `visiblePoolSpecies` en cada tarjeta de zona excluyendo Legendarios mientras `!legendariesUnlocked`, sincronizado con `getZoneEncounterPool(zone, discoveredSpeciesIds)` y `areRegionLegendariesUnlocked()`.



* **Colapso por redondeo entero en valores base pequeños y reescalado económico con migración idempotente (Paso 34):**
  - *Problema:* Con `BASE_COMMON_FAST_CAPTURE_VALUE = 1.65 ₽` y `levelMultiplier` en `1.005×–1.50×`, un *Butterfree* con 1 ★ y ~70 % IVs daba `rawMoney = 2.78` en Nv. 17 y `3.30` en Nv. 58; `Math.round()` aplastaba toda esa franja a `3` (`+2` evo = `5 ₽`), haciendo invisible la subida de nivel e IVs en especies comunes.
  - *Intento preliminar / fallo:* Evaluado y descartado tanto subir `levelMultiplier` (inflaba demasiado a Legendarios como Mewtwo) como añadir bonos planos por nivel (alteraba la jerarquía entre comunes Nv. 100 y raros Nv. 10).
  - *Causa técnica:* Baja resolución entera de la moneda (`×1`) en el tramo bajo de precios.
  - *Solución Definitiva Comprobada:* Reescalar toda la economía en bloque `×10` (`ECONOMY_SCALE = 10`, preservando el 100 % de proporciones matemáticas) y añadir `economyScale?: number` en `SaveState` (`saveVersion: 1`) junto con `migrateEconomyScaleToCurrent()` en todos los puntos de entrada (`constructor`, `importJson`, `replaceStateFromCloud`) para migrar saldo e historiales exactamente una vez sin pérdida de poder adquisitivo.


* **Recorte vertical y scrollbar en barras `overflow-x-auto` dentro de modales `flex-col` (v0.35.1):**
  - *Problema:* En `ActivityLogModal.tsx`, la barra de filtros (`flex overflow-x-auto`) dentro de un modal `flex flex-col max-h-[85dvh]` se encogía verticalmente al llenarse la lista inferior de eventos, cortando los botones `min-h-11` y mostrando una barra de scroll vertical no deseada.
  - *Intento preliminar / fallo:* Ninguno (causa raíz identificada directamente en CSS Flexbox).
  - *Causa técnica:* En CSS, `overflow-x: auto` computa `overflow-y: auto` y reduce `min-height: auto` del ítem flex a `0`; sin `shrink-0`, Flexbox comprime verticalmente la barra para ceder espacio al listado.
  - *Solución Definitiva Comprobada:* Añadir siempre `shrink-0` en cabeceras y barras de filtros `overflow-x-auto` dentro de contenedores `flex-col` con altura acotada, y `min-h-0` en el cuerpo desplazable (`flex-1 overflow-y-auto`).


* **Desacoplo entre rareza de aparición/huida y valoración económica de formas regionales (Paso 35):**
  - *Problema:* Reutilizar `getSpeciesAppearanceRarity()` (que clasifica `isRegionalForm` como `'special'`, `×6.0`) dentro de `getSpeciesBaseCaptureValue()` generaba un arbitraje económico `×6` en evoluciones regionales nacidas de la misma etapa base común (ej. *Raichu de Alola* vs. *Raichu*), mientras que forzar un `×1.0` plano sin mirar su tier natural habría abaratado formas regionales `slow`/`rare` (como *Goodra de Hisui* o *Qwilfish de Hisui*) por debajo de sus versiones normales.
  - *Intento preliminar / fallo:* Evitado preventivamente al auditar las 27 formas regionales del catálogo antes de editar `economyEngine.ts`.
  - *Causa técnica:* Acoplar en una sola función dos conceptos distintos: rareza de encuentro/huida (`getSpeciesAppearanceRarity`) y valor económico de captura (`getSpeciesBaseCaptureValue`).
  - *Solución Definitiva Comprobada:* Mantener `species.isRegionalForm` y `getSpeciesAppearanceRarity()` intactos (tasas de captura/huida sin cambios) e introducir `getSpeciesEconomicRarity()` + `REGIONAL_FORM_VALUE_MULTIPLIER = 1.0` exclusivamente en `getSpeciesBaseCaptureValue()`.



* **Dilución de presión de ocupación y vaciado de hábitats con 1 Pokémon por rotación forzada (Paso 36):**
  - *Problema:* Con un hábitat lleno (`6/6`, `100 %`) y otro casi vacío (`1/6`, `16,7 %`), el hábitat de `6/6` seguía saturándose y provocando liberaciones de crías mientras el de `1/6` se vaciaba.
  - *Intento preliminar / fallo:* En el Paso 29 se combinó `0.5 * activeAvgFill + 0.5 * maxFillRatio` en `calculateHabitatOccupancyPressure()` y se mantuvo la exclusión forzada `withoutLast` tras cada captura en `processEconomyTick()`.
  - *Causa técnica:* Promediar `activeAvgFill` con `maxFillRatio` diluía un hábitat al `100 %` hasta `79 %` (`2.67×` en vez de `5.0×`), y `withoutLast` obligaba al visitante a abandonar el hábitat de `5/6` (`83 %`) tras la 1.ª captura para ir al de `1/6` y vaciarlo a `0/6`.
  - *Solución Definitiva Comprobada:* Basar `calculateHabitatOccupancyPressure()` al 100 % en `maxFillRatio` (el hábitat desbloqueado más lleno) y eliminar `withoutLast` para seleccionar siempre `populated[0]` (mayor `fillRatio`), drenando las zonas saturadas primero y rotando de forma natural únicamente cuando los porcentajes se equilibran.



* **Cola de espera de hábitat (`pendingAutoRelease`), falsas pausas en `waiting_evolution` y protección de Ditto/Shiny al sustituir reproductores (Paso 37):**
  - *Problema:* Al retener excedentes de autosuelta en Reserva (`pendingAutoRelease: true`, máx. `5`) cuando el hábitat está lleno o sin desbloquear, tres efectos colaterales podían romper la experiencia: (1) contar `pendingAutoRelease` en `totalCount` para la pausa `waiting_evolution` de `autoReleaseFinalStageOnly` bloquearía la cría aunque los ejemplares en espera son descartables; (2) aplicar `enforceAutoReleaseForGroup` en `replaceBreederInGroup` sin filtrar a `Ditto` o sin forzar el desplazamiento al sustituir manualmente por un padre peor (ej. un Shiny) dejaría comportamientos inconsistentes; y (3) vaciar colas por orden de Pokédex permitiría que una sola especie acaparase todo un hábitat recién desbloqueado.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Mezclar ejemplares descartables en espera con pre-evoluciones protegidas en `getGroupBacklogStats()`, no distinguir a `Ditto` del grupo anfitrión en `replaceBreederInGroup()`, y recorrer grupos en orden estático al drenar plazas libres.
  - *Solución Definitiva Comprobada:* Exponer `pendingAutoReleaseCount` en `getGroupBacklogStats()` evaluando `waiting_evolution` solo sobre `untouchableCount + waitingEvolutionCount + eggCount >= MAX_BACKLOG_PER_GROUP`; usar `forceDisplaceUids` en `replaceBreederInGroup()` excluyendo explícitamente `Ditto` y respetando `isUntouchableInBacklog` (Shinies); y drenar hábitats mediante `drainPendingAutoReleaseToHabitats()` seleccionando en cada plaza libre a la especie con la cola `pendingAutoRelease` más larga (desempate por valor en `₽` y calidad).



* **Distribución real de IVs `2+2+2` con deriva `±5` y elección de base entre progenitores (Paso 38):**
  - *Problema:* Aplicar una distribución uniforme `U(-5..+5)` directamente sobre 2 stats independientes hace que incluso con padres `6×31` cada stat solo mantenga el `31` en `6/11` casos (`54,5 %`), desplomando la probabilidad conjunta de `6×31` a `(6/11)² = 29,75 %` (minoría en lugar de mayoría); además, usar la media `(A + B) / 2` como base cuando los padres difieren provoca regresión a la media e impide alcanzar `31` si el otro padre es bajo.
  - *Intento preliminar / fallo:* Evitado preventivamente mediante cálculo probabilístico exacto previo al `"procede"`.
  - *Causa técnica:* Independencia multiplicativa de dos variables uniformes (`p²`) y compresión hacia el promedio al combinar valores extremos.
  - *Solución Definitiva Comprobada:* Usar base `50/50` entre progenitor A o B en los 2 stats variables y aplicar deriva con probabilidad `IV_VARIATION_CHANCE = 0.5` (`50 %` exacto / `25 %` `+1..+5` / `25 %` `-1..-5`), logrando `0,75² = 56,25 %` de `6×31` con padres perfectos y progresión 100 % simétrica en padres imperfectos.



* **Desacoplo entre tope de Safari Balls y tope de encuentros en visitantes + eliminación de literales UI (Paso 39):**
  - *Problema:* El bucle de visitantes en `processEconomyTick()` solo controlaba `while (ballsRemaining > 0)` sin límite de encuentros, por lo que subir `VISITOR_SAFARI_BALLS` de `5` a `10` habría permitido hasta `10` capturas por visita; además, `HabitatsView.tsx` mostraba el literal `"5 Balls"` escrito a mano en lugar de importar la constante del motor.
  - *Intento preliminar / fallo:* Evitado preventivamente durante la auditoría previa al `"procede"`.
  - *Causa técnica:* Asumir que el número máximo de encuentros coincide con el número de Safari Balls y duplicar constantes de dominio como texto estático en la UI.
  - *Solución Definitiva Comprobada:* Separar explícitamente `VISITOR_SAFARI_BALLS` (`10`) y `VISITOR_MAX_ENCOUNTERS` (`6`) con guarda `if (!activeEncounter && visitEncounters.length >= VISITOR_MAX_ENCOUNTERS) break;` en `economyEngine.ts`, centralizar `EXPEDITION_SAFARI_BALLS`/`EXPEDITION_ENCOUNTERS_PER_RUN` en `constants.ts` y consumir siempre las constantes directamente desde los componentes UI.



* **Protección del inicial y Ditto en Nueva Partida, acceso Cloud en dispositivo limpio y progresión desbloqueo < mejora (Paso 40):**
  - *Problema:* Al introducir una pantalla de Nueva Partida con elección de inicial de Kanto (`Bulbasaur`/`Charmander`/`Squirtle`) + `Ditto` y desbloqueo exclusivo del hábitat de su tipo, existían cuatro trampas: (1) colocar el inicial en el hábitat al minuto 0 permitiría que los visitantes lo capturasen antes de poder criarlo; (2) `HabitatsView.tsx` arrancaba hardcodeado en `'bicho'`, mostrando un hábitat bloqueado al elegir Planta/Fuego/Agua; (3) abrir la app en un dispositivo sin `localStorage` forzando elegir un inicial sin opción de iniciar sesión en Google dificultaba recuperar partidas de la nube; y (4) mantener mejoras Nv. 1→2 (`2.500 ₽`) más baratas que el 3.er hábitat (`3.200 ₽`) invertía la progresión natural de abrir primero las 18 áreas.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Mezclar el estado de exhibición en hábitat con ejemplares semilla protegidos, asumir `'bicho'` como único hábitat inicial y desacoplar el orden de magnitud entre `HABITAT_UNLOCK_COSTS` y `HABITAT_UPGRADE_COSTS`.
  - *Solución Definitiva Comprobada:* Entregar inicial + Ditto a Nv. 5 protegidos en `location: 'pc'` con `rollReasonableStarterIvs()` (stats `4..30`, suma `88..112`, media `~100`), inicializar `selectedHabitatId` al primer hábitat desbloqueado con `key` de reset en `App.tsx`, incluir acceso directo a Google Sign-In en `NewGameStarterModal` cuando `needsStarterSelection` es `true`, y fijar la invariante testeada `HABITAT_UNLOCK_COSTS[last] (15.500 ₽) < HABITAT_UPGRADE_COSTS[0] (18.000 ₽)`.




* **Desacoplo entre clave interna de grupo (`groupId`) y especie visualizada (`displaySpecies`) + reordenación táctil sin Drag & Drop HTML5 (Paso 41):**
  - *Problema:* Indexar grupos de Zona de Cría por etapa final (`#6 Charizard`) hacía que el jugador viese el sprite y nombre de la evolución final teniendo solo la etapa base (`#4 Charmander`), además de impedir encontrar el grupo al buscar `"charmander"`; por otro lado, usar Drag & Drop HTML5 o `<select>` nativo para reordenar hábitats falla en iOS Safari táctil / Gamepad y pierde iconos y badges visuales.
  - *Intento preliminar / fallo:* Evitado preventivamente durante la planificación arquitectónica previa al `"procede"`.
  - *Causa técnica:* Acoplar directamente `groupSpecies` a la capa visual de tarjetas/cabecera y depender de controles nativos limitados o eventos de arrastre no portables.
  - *Solución Definitiva Comprobada:* Mantener `groupId` intacto para `speciesConfigs`/cría, derivar la identidad visual mediante `getDisplaySpeciesForGroup(state, groupId)` sobre ejemplares de Cría+Reserva (`location !== 'habitat'`) junto a `getSearchableSpeciesForGroup(groupId)` para el buscador; y usar un desplegable custom en móvil con modo `↕️ Ordenar` basado en botones explícitos `↑`/`↓` (`≥ 44×44px`) y `◀`/`▶` en PC persistidos en `SaveState.habitatOrder?`.


* **Sesgo de `growthTier`/rareza por etapa base y acaparamiento de cubeta en expediciones (Paso 42):**
  - *Problema:* Evaluar `growthTier` y rareza de encuentro sobre `baseSpecies` (`stats.total <= 330`) clasificaba 273 especies base como `fast`/`common` (incluyendo iniciales y pseudolegendarios como Bulbasaur y Dratini); además, asignar un peso fijo por cubeta (`rare: 12`) sin multiplicar por el número de especies hacía que un único raro en la zona (ej. Bulbasaur en *Bosque Verde*) recibiera el 12 % completo casi igual que cada especie común (`54 / 4 = 13.5 %`).
  - *Intento preliminar / fallo:* En la 1.ª iteración del test de *Bosque Verde*, mover solo a Bulbasaur a `rare` seguía dando 73 Bulbasaur frente a 109 Weedle (`1,5×` en vez de `> 2×`).
  - *Causa técnica:* Mezclar el BST de etapa base con la rareza de la línea evolutiva y ponderar cubetas completas en vez de peso individual por especie.
  - *Solución Definitiva Comprobada:* Precomputar `getLineGrowthTier()` y `getLineMaxFinalBst()` sobre las etapas finales alcanzables en `src/data/speciesCatalog.ts`, y ponderar cada cubeta en `pickEncounterRarityAndSpecies()` por `rarityWeight × list.length` (dando a `Weedle` `54` y a `Bulbasaur` `12`, es decir `4,5×` siempre), junto con limpieza de `Tranquill → Zoroark` / restauración de `Zorua → Zoroark` y exclusión de `Overqwil` al desactivar formas regionales.



* **Modales `fixed` dentro de contenedores `space-y-4`, recarga HMR con props nuevos y reconciliación Cloud al simular offline (Paso 43):**
  - *Problema:* Montar un modal `fixed inset-0` (`ExpeditionDetailModal`) dentro de `<section className="space-y-4">` en una vista hija le inyectaba margen superior (`mt-4`), acoplaba su cierre fuera del foco global `Gamepad API` de `App.tsx` y podía quedar desincronizado en Vite HMR cuando `App.tsx` añadía nuevos props; además, simular progreso offline atrasando únicamente `localStorage.updatedAt` mientras Firebase Cloud Sync está activo provoca que `replaceStateFromCloud()` descargue la partida real más reciente y cierre el modal offline medio segundo después.
  - *Intento preliminar / fallo:* Renderizar `ExpeditionDetailModal` dentro de `ExpeditionView.tsx` y probar el modal offline solo editando `localStorage` con sesión cloud activa.
  - *Causa técnica:* Las utilidades `space-y-*` aplican `margin-top` a todos los hijos directos (incluidos overlays `fixed`), los errores de props en `onClick` no los captura `ErrorBoundary`, y `useCloudSync` reconcilia legítimamente contra el timestamp real del servidor Firestore.
  - *Solución Definitiva Comprobada:* Montar todos los modales globales (`OfflineSummaryModal`, `ExpeditionDetailModal`, `SpeciesDetailSheet`, `SettingsModal`, `VisitorReportModal`) en la raíz de `App.tsx` fuera de `<main>` coordinados con `handleCancel`/`handleTabPrev`/`handleTabNext`, y elevar `OFFLINE_SUMMARY_MIN_SECONDS = 3600` en `GameStore` verificándolo con tests unitarios deterministas en Vitest.



* **Zonas de Cría/Incubadoras por hábitat, punto dulce de Afinidad (`40 % = ½ incubación`), canvas bajo demanda en iOS y `saveVersion: 2` (Paso 44):**
  - *Problema:* Montar múltiples `<canvas>` `640×320` simultáneos en un listado de hasta 12 Zonas de Cría por hábitat penalizaría la memoria GPU en iOS Safari; además, dejar `1× XP` en PC permitía evoluciones accidentales sin entorno en líneas ramificadas por hábitat (`Eevee` y futuras formas regionales), y mezclar mejoras de reproductores entre distintas zonas de cría de la misma especie generaba falsas alertas.
  - *Intento preliminar / fallo:* Evitado preventivamente durante la planificación crítica previa al `"procede"` y refinado tras la primera revisión en vivo (añadiendo rejilla de 6 IVs y separando el alcance de alertas: último género global en todas las zonas + PC vs. mejor reproductor estrictamente local a esa Zona de Cría).
  - *Causa técnica:* Acoplar demasiados contextos 2D simultáneos en WebKit y no distinguir entre almacenamiento en frío (`PC`) y entorno activo de crecimiento (`Hábitat` / `Zona de Cría`).
  - *Solución Definitiva Comprobada:* Mostrar un listado ligero de tarjetas de Zonas de Cría y montar un único `<canvas>` compacto (`480×160`, valla `1/4` pareja vs `3/4` cola) solo al entrar en el detalle de una zona; fijar `PC_XP_RATE_FACTOR = 0` con crecimiento `1×` protegido dentro de la Zona de Cría/cola; calibrar `BREEDING_CYCLE_SECONDS = 1,25 × INCUBATION_SECONDS` para que tras la Afinidad (`60 %`) la cría (`40 %`) tarde exactamente `½` de la incubación manteniendo 2 incubadoras al `100 %`; y elevar a `CURRENT_SAVE_VERSION = 2` aprovechando que `firestore.rules` ya admite `saveVersion` en `1..100`.


* **Generación de mapas pixel-art SoulSilver únicos, calibración `24×12` e invalidación `CacheFirst` en iOS PWA (Paso 45):**
  - *Problema:* Lanzar 6 generaciones simultáneas en `image-generator` disparó `HTTP 503 UNAVAILABLE` por saturación de capacidad; pasar un mapa existente como referencia sin exigir trazado nuevo hizo que `hielo` copiara el layout exacto de `planta.webp`; y reemplazar ficheros `.webp` con el mismo nombre bajo una regla Workbox `CacheFirst` (`/\/habitats\/[a-z]+\.(?:webp|png)$/i`) dejaba los mapas antiguos cacheados en iOS Safari PWA.
  - *Intento preliminar / fallo:* Lanzar los 6 subagentes `image-generator` en paralelo y usar `planta.webp` como referencia sin restricción estricta de layout original.
  - *Causa técnica:* Límite de concurrencia del modelo `gemini-nano-banana-3`, sesgo image-to-image al referenciar un único mapa, y coincidencia de URL exacta en `CacheFirst` sin parámetro de versión ni soporte de query string en la regex de Workbox.
  - *Solución Definitiva Comprobada:* Generar los mapas secuencialmente (1 a 1) indicando explícitamente usar las referencias solo para estilo/escala con trazado 100 % original; recortar en `2:1` exacto (`768×384` WebP, `56–79 KB`) y superponer una rejilla numerada `24×12` en `scratch/` para calibrar cada máscara (validada con BFS en `tests/data/habitatAssets.test.ts`); y versionar `getHabitatBackdropUrl()` con `?v=2` actualizando `cacheName` (`pkfary-habitats-hgss-v2`) y la regex de Workbox (`(?:\?.*)?$`).


* **Progresión visual procedural vs. arte pixel-art SoulSilver, limpieza del visor PC y auto-liberación de Zonas de Cría vacías (Paso 46):**
  - *Problema:* (1) Dibujar vallas/sombreados procedurales o aplicar zoom sobre los mapas pixel-art SoulSilver (`768×384`) se percibía artificial y restaba calidad estética al arte del Paso 45; (2) tras mover la cría a cada hábitat en el Paso 44, `SpeciesDetailSheet` y `PcHubView` conservaban controles legacy de cría global (`speciesConfigs`, `assignToBreeding`) y ocultaban los ejemplares en Zonas de Cría impidiendo rescatarlos desde el PC; y (3) al retirar el último Pokémon de una Zona de Cría (`0/2` pareja, `0/5` cola), `detachPokemonFromContainers` / `detachPokemonFromAllZonesAndHabitats` dejaban `groupId` pillado en la última especie.
  - *Intento preliminar / fallo:* Recinto procedural con valla + velo y posterior zoom progresivo de cámara `1.65× → 1.0×` en `HabitatScene.tsx`.
  - *Causa técnica:* Superponer geometría procedural o reescalado sobre mapas pixel-art ilustrados rompe la coherencia artística; además, las vistas de PC no se habían desacoblado de `speciesConfigs` y los helpers de desacople no comprobaban si la Zona de Cría quedaba vacía.
  - *Solución Definitiva Comprobada:* Mantener los mapas `1:1` limpios escalando la densidad de visibles (`6 → 40`) con `pickSpacedSpawnTiles` y caché `LruCache` (posponiendo mapas dedicados por nivel al Paso 50 *Nice to Have*); convertir `SpeciesDetailSheet` y `PcHubView` en visores puros con selectores `🧬 Enviar a Cría` (`getBreedingTargetsForPokemon`), `🌿 Soltar en hábitat` y rescate `A PC` desde `En Zonas de Cría`; y resetear `groupId: null` al vaciarse una Zona de Cría sin huevos activos.


* **Inventario por unidades permanentes derivado en vivo y herramientas de debug aisladas con `import.meta.env.DEV` (Paso 47):**
  - *Problema:* Al gestionar objetos permanentes comprables por unidades (`1 unidad = 1 Zona de Cría` a la vez), persistir dos contadores separados (`owned` y `available`) introduce riesgo de desincronización si una zona se vacía o cambia de objeto; además, añadir botones de inyección de dinero/PE sin guarda de entorno contaminaría la build de producción en GitHub Pages / iOS PWA.
  - *Intento preliminar / fallo:* Evitado preventivamente en el diseño del Paso 47.
  - *Causa técnica:* Duplicar estado derivado (`available`) fuera de la fuente real (`HabitatState.breedingZones[].equippedItemId`) y mezclar controles de prueba locales con el bundle de producción.
  - *Solución Definitiva Comprobada:* Persistir únicamente las unidades compradas en `SaveState.ownedZoneItems?` y derivar siempre `getEquippedItemCount()` y `getAvailableItemCount()` recorriendo los 18 hábitats, reseteando `equippedItemId: null` al vaciar una Zona de Cría (devolviendo la unidad al instante), y aislar cualquier botón de inyección de recursos tras `import.meta.env.DEV` para que Vite lo elimine por *tree-shaking* en producción.


* **2 slots por Zona de Cría, colisiones de nivel en ramas por objeto y cuenta atrás visual de `Campana Alivio` (Paso 48):**
  - *Problema:* (1) Con un único slot por Zona de Cría, exigir piedras evolutivas en líneas lineales (`Growlithe → Arcanine` con `Piedra Fuego`) impedía usar a la vez `Lazo Destino`/`Piedra Eterna`/`Huevo Suerte` y bloqueaba `autoReleaseFinalStageOnly`; (2) al reactivar ramas con niveles distintos (`Slowpoke → Slowking` Nv. 36 vs. `Slowbro` Nv. 37; `Poliwhirl → Poliwrath` Nv. 30 vs. `Politoed` Nv. 36), una comprobación ingenua disparaba la rama incorrecta o bloqueaba en `pendingEvolution`, y `zone.groupId === record.fromSpeciesId` no actualizaba el grupo en cadenas de 3 etapas (`Pichu → Pikachu → Raichu de Alola`); y (3) `evaluateBreedingZoneStatus()` no dividía `secondsRemaining` entre `SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER`, haciendo parecer congelado o sin efecto visual a `Campana Alivio`.
  - *Intento preliminar / fallo:* En Paso 47 se usó un único campo `equippedItemId` sin dividir `secondsRemaining` en `evaluateBreedingZoneStatus()`.
  - *Causa técnica:* Compartir un solo slot entre dos responsabilidades ortogonales (evolución vs. potenciación de cría), no separar evoluciones por objeto/hábitat de la rama por defecto al evaluar `evolvesTo`, y calcular `secondsRemaining` sobre unidades de progreso interno en lugar de segundos reales.
  - *Solución Definitiva Comprobada:* Separar `equippedEvolutionItemId` y `equippedSpecialItemId` (con fallback de lectura a `equippedItemId` legacy) + aviso `getZoneMissingEvolutionItemWarning()` en autosuelta de última etapa; resolver evoluciones con `defaultCandidates` filtrando objetivos con regla de objeto/hábitat/género y actualizando `zone.groupId` con `isUnbranchedPreEvoGroup` + `resolveSingleFinalStageId`; y dividir `secondsRemaining` entre `speedMultiplier` (`1,5` con `Campana Alivio`) en `evaluateBreedingZoneStatus()`.


* **Extracción de iconos pixel-art `24×24` de objetos desde `Pokemon ChirlGold.nds` (`a/0/1/8`) frente a iconos HD de WikiDex (Paso 49):**
  - *Problema:* Usar iconos modernos HD de WikiDex para objetos de Gen 8–9 (*Mineral Negro*, *Cordón Unión*, *Manzanas*, *Armaduras*) habría roto la estética pixel-art SoulSilver/Gen 5 de PKFary; además, al decodificar `a/0/1/8` en la ROM de ChirlGold, los NCGR con mapeo 1D marcan `tiles_y = tiles_x = 0xFFFF`, `sItemArchiveIDs` en `arm9` (`0x10019C`) está 1-indexada (`item_id - 1`) y solo cubre `id ≤ 536`, mientras que los objetos añadidos por HG-Engine (`id ≥ 537`) no están en `arm9`.
  - *Intento preliminar / fallo:* Evaluado inicialmente descargar renders modernos de WikiDex y probar el offset `797 + (id - 537) * 2` en `a/0/1/8` (desplazado 5 pares).
  - *Causa técnica:* `a/0/1/8` añade 5 pares previos antes de `id = 537` (`Venusaurita`), situando el primer par nuevo en `807`, y los NCGR 1D de 560 B siempre representan `4×4` tiles (`32×32`) con el icono útil en `(0, 0, 24, 24)`.
  - *Solución Definitiva Comprobada:* Extraer los `24/24` sprites `24×24` PNG directamente con `scripts/extract-items.py` usando `arm9[0x10019C + (id - 1) * 8]` para `id < 537` y `icon = 807 + (id - 537) * 2` (`pal = icon + 1`) para `id ≥ 537`, validándolos visualmente en hoja de contacto y con test automático PNG `24×24` en `tests/engine/shopAndZoneItems.test.ts` (`11,6 KB` totales precacheados en PWA).


* **Desacoplo entre fase de Afinidad (`60 %`) y pausa de puesta de huevo (`40 %`) en Zonas de Cría (`v0.50.1`):**
  - *Problema:* Pausar todo `processBreedingTick()` y forzar `phase = 'paused'` en `evaluateBreedingZoneStatus()` cuando las incubadoras del hábitat (o la cola) estaban llenas congelaba también la relación/afinidad de parejas nuevas.
  - *Intento preliminar / fallo:* Ninguno (diseñado directamente con separación de fases y consolidación inmediata de `affinityEstablished`).
  - *Causa técnica:* Comprobar `isPaused` antes de distinguir si la pareja seguía en la fase de afinidad (`0 → affinityDuration`) o ya en la fase de puesta de huevo (`40 %`).
  - *Solución Definitiva Comprobada:* Permitir que `breedingProgress` avance hasta `affinityDuration` incluso con pausa de puesta (consolidando `affinityEstablished = true` al instante en parejas naturales y deteniendo a Ditto en `affinityDuration` sin consolidar), y en `evaluateBreedingZoneStatus()` mantener `phase = 'affinity'` con `pauseReason` informado hasta completar la afinidad.


* **Contraste de emoji `⚠️` sobre fondo ámbar, tope 1-por-género en autosustitución y limpieza de badge legacy en `📦 PC` (Paso 50):**
  - *Problema:* (1) Renderizar el emoji amarillo `⚠️` sobre una píldora `bg-amber-400` producía amarillo sobre amarillo con mala legibilidad; (2) con `autoReplaceBreeders` activo, retener hasta 5 pre-evoluciones mejores acumulaba candidatos redundantes del mismo género (`+3` y `+4`) en la cola; y (3) tras migrar la cría a `Hábitats` en el Paso 44/46, `App.tsx` seguía pasando `countGroupsNeedingAttention` (legacy de `speciesConfigs`) como badge numérico a la pestaña `📦 PC`.
  - *Intento preliminar / fallo:* Píldora `bg-amber-400 text-slate-950` alrededor de `⚠️` en la primera iteración visual del Paso 50.
  - *Causa técnica:* Solapamiento cromático entre el relleno amarillo del glifo emoji `⚠️` y `bg-amber-400`, falta de deduplicación por género en `upgrades` de `enforceAutoReleaseForBreedingZone`, y acoplamiento residual de `NavBar` al contador de atención de cría legacy.
  - *Solución Definitiva Comprobada:* Usar siempre fondo oscuro con borde y texto ámbar (`border-amber-400/70 bg-slate-950 text-amber-300`) en cualquier badge que contenga `⚠️`; limitar `upgrades` en cola al único mejor candidato por género (`M`/`F`/`none`) cuando `autoReplaceBreeders` está activo; y centralizar las alertas de cría exclusivamente en `getTotalBreedingAttentionCount()` / `getHabitatBreedingAttentionCount()` sobre `🌿 Hábitats`, eliminando el badge legacy de `📦 PC`.


* **Exclusión coherente de Ditto único en UI de hábitats y expediciones (`v0.51.1`):**
  - *Problema:* Aunque `assignPokemonToHabitat()` y `releasePokemon()` rechazaban a Ditto (`#132`) y `getZoneEncounterPool(zone, discoveredIds)` lo filtraba al descubrirlo, Ditto seguía apareciendo en *Disponibles compatibles* del Hábitat Normal, en `getLockedHabitatCompatibleStats()`, en los botones de su ficha de PC y en los modales de fauna de expediciones (que leen `fullPool = getZoneEncounterPool(zone)`).
  - *Intento preliminar / fallo:* Confiar únicamente en validaciones de rechazo en mutaciones y filtrado dinámico por `discoveredSpeciesIds` en Paso 42.
  - *Causa técnica:* Separación entre la vista estática (`fullPool` / `compatibleAvailable`) y los guardas de acción del motor, más la reutilización de `isSpeciesCompatibleWithHabitat()` por parte de `isSpeciesCompatibleWithHabitatBreeding()`.
  - *Solución Definitiva Comprobada:* Retirar `132` directamente de `EXPEDITION_ZONES` y marcar `isWildEligibleInOwnRegion(ditto) = false` (sembrando `DITTO_SPECIES_ID` en el test de cierre de 1.052 especies al entregarse al inicio de partida), y excluir `sp.isDitto` específicamente en `compatibleAvailable`, `getLockedHabitatCompatibleStats()` y botones de exhibición/liberación de `SpeciesDetailSheet` sin alterar `isSpeciesCompatibleWithHabitat()`.


* **Preservación de objetos equipados al mover entre Pareja y Cola dentro de la misma Zona de Cría (`v0.51.2`):**
  - *Problema:* Al mover al único Pokémon de una Zona de Cría desde la Pareja hacia la Cola de la misma zona, `assignPokemonToBreedingZone()` invocaba primero `detachPokemonFromAllZonesAndHabitats()`, que interpretaba la zona como vacía y limpiaba `equippedEvolutionItemId` y `equippedSpecialItemId` antes de reinsertar el Pokémon en `queueUids`.
  - *Intento preliminar / fallo:* Evitado preventivamente durante el análisis técnico previo al `"procede"`.
  - *Causa técnica:* `detachPokemonFromAllZonesAndHabitats()` no distingue si el Pokémon abandona la zona definitivamente o solo cambia de rol (`breeder ↔ queue`) en la misma zona.
  - *Solución Definitiva Comprobada:* Detectar `isSameZone` antes del *detach* en `assignPokemonToBreedingZone()` para restaurar los slots de objetos cuando el destino es la misma zona, manteniendo la devolución automática a la Mochila (`null`) cuando el último Pokémon sale hacia otra Zona de Cría, Hábitat o PC.



* **Habilidades ocultas en ChirlGold (2 slots NDS) y garantía de 1 única habilidad `★` determinista (`v0.51.3`):**
  - *Problema:* `guia_web/js/data.js` de ChirlGold solo expone 2 slots de habilidades por especie sin bandera `hidden_ability`, y `computeBestAbilities()` devolvía hasta 2 habilidades en caso de empate en `ability-tiers.json`, dejando `244` especies con 2/2 habilidades `★`; además, `beta.pokeapi.co/graphql/v1beta` devolvió HTTP `521` al intentar consultar ocultas oficiales.
  - *Intento preliminar / fallo:* Consulta GraphQL a `beta.pokeapi.co/graphql/v1beta` (HTTP `521`) y evitar desempates aleatorios (`Math.random()`) que romperían la reproducibilidad del ETL.
  - *Causa técnica:* Limitación de 2 slots en ROM NDS (donde la oculta puede estar en slot 2, en slot 1 —como *Heracross* o *Breloom*— o ausente) e inestabilidad del endpoint GraphQL beta.
  - *Solución Definitiva Comprobada:* Descargar los 3 CSV oficiales de PokeAPI desde GitHub (`pokemon.csv`, `pokemon_abilities.csv`, `ability_names.csv`) mediante `scripts/fetch-hidden-abilities.mjs` para congelar `scripts/hidden-abilities.json`, y resolver `computeBestAbilities()` con prioridad estricta `tier > oculta oficial > slot 2` devolviendo siempre `1` única `★` (blindado por test en `pokemonFactoryAndHabitats.test.ts`).



* **Recorte `1:1` de mapas SoulSilver por máscara `24×12`, canvas auxiliar HTML y caché LRU compartida (Paso 51):**
  - *Problema:* Reescalar mapas SoulSilver `768×384` (`2:1`) dentro del canvas `480×160` (`3:1`) de `BreedingZoneScene.tsx` deformaba los píxeles, recortar a ciegas el centro exponía obstáculos (agua/árboles/muros) en mitad del corral, dibujar props dentro de la zona de paseo hacía caminar a los Pokémon encima del comedero y mantener un `Map` de sprites propio sin límite LRU en `BreedingZoneScene.tsx` suponía riesgo de memoria en iOS Safari.
  - *Intento preliminar / fallo:* Evitado preventivamente durante el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Desalineación entre la proporción `2:1` del mapa completo y `3:1` de la Zona de Cría, falta de reutilización de `LruCache` entre `HabitatScene` y `BreedingZoneScene`, y superposición espacial de props y walkers.
  - *Solución Definitiva Comprobada:* Aprovechar la equivalencia exacta `32 px/tile` (`15×5` tiles = `480×160 px` a escala `1:1`) eligiendo la ventana más despejada sobre `getIllustratedCollisionMask(habitatId)`, pre-renderizar el fondo estático + nido + separador + props (en la franja superior segura `y < minY`) en un `<canvas>` HTML auxiliar (`document.createElement('canvas')` con `width = height = 0` en cleanup para WebKit iOS), y compartir `backdropImageCache`/`spriteImageCache` desde `src/utils/canvasAssetCache.ts`.



* **Estética Pokémon HeartGold/SoulSilver sin apariencia genérica Tailwind ni recuadros anidados (Paso 53):**
  - *Problema:* El uso por defecto de `slate-950`, `rounded-2xl`, `backdrop-blur`, emojis de sistema y múltiples cajas anidadas (7 cajitas en cabecera, cajas alrededor de subpestañas y textos de 1 línea) daba a la app un aspecto genérico "tipo dashboard IA" desconectado del pixel-art SoulSilver.
  - *Intento preliminar / fallo:* En la primera iteración de `paso-53`, usar tramas de fondo y dobles bordes azulados en demasiados contenedores secundarios mantenía un exceso de recuadros visuales.
  - *Causa técnica:* Aplicar el mismo peso de marco a contenedores secundarios y widgets pequeños en lugar de reservar el marco protagonista para ventanas/modales y usar separadores planos en el resto.
  - *Solución Definitiva Comprobada:* Reproducir el marco exacto de diálogo de HeartGold mediante capas `inset` en `box-shadow` (`#12161c` → `#d4a64a` dorado → `#464e58` grafito → `#171b22`) en `.hgss-window` solo para ventanas principales y modales; crear placas planas `.hgss-plate` (estilo HUD de combate HGSS) para tarjetas; unificar `₽ | PE | ♥` en `.hgss-hud-strip`; usar subpestañas planas `.hgss-tab-strip` sin caja envolvente; ajustar la paleta y radios globales desde `@theme` en `src/index.css`; y sustituir emojis de navegación/HUD por `14` iconos SVG pixel-art `16×16` (`shape-rendering="crispEdges"`) en `src/components/PixelIcons.tsx`.



* **Mapas progresivos por nivel sin romper `BreedingZoneScene` y cuotas del generador de imágenes (Paso 52):**
  - *Problema:* (1) Los mapas iniciales `Nv. 1–3` tienen áreas caminables más compactas (`72–106` casillas) que no garantizan el umbral de recorte `≥ 50/75` de `BreedingZoneScene.tsx`; (2) la regex Workbox original (`/\/habitats\/[a-z]+\.(?:webp|png)/i`) ignoraba sufijos `_t1`/`_t2`; y (3) el modelo `gemini-nano-banana-3` aplica límites de cuota rodantes (~3–4 generaciones por ventana de ~35 min, devolviendo `HTTP 429 RESOURCE_EXHAUSTED`).
  - *Intento preliminar / fallo:* Intentar generar un lote de 6 mapas `Nv. 1–3` en la misma ventana tras haber generado 2 mapas de Fuego disparó `HTTP 429` en el 4.º mapa (`agua_t1`).
  - *Causa técnica:* Acoplamiento implícito de URLs/regex a nombres solo alfabéticos y cuota por ventana corta en el servicio de generación de imágenes.
  - *Solución Definitiva Comprobada:* Mantener `resolveHabitatVisualTier(habitatId, level)` devolviendo `null` cuando no se pasa `level` (así `BreedingZoneScene` siempre usa el mapa completo), actualizar Workbox a `[a-z0-9_-]+` (`pkfary-habitats-hgss-v3`, `maxEntries: 80`), permitir `>= 60` casillas caminables en `Tier 1` (suficiente para `6–20` Pokémon en `Nv. 1–3`), y planificar la generación del resto de biomas en micro-lotes secuenciales de `3–4` imágenes por ventana de cuota (`Paso 54.0`).




* **Evoluciones fantasma en PC, evolución 1:1 al subir de nivel y `getLineGrowthTier` en XP (Paso 55):**
  - *Problema:* (1) Aunque `PC_XP_RATE_FACTOR = 0` impedía ganar XP en el PC, el bloque evolutivo de `processLevelingAndEvolutionTick()` no excluía `location === 'pc'`, haciendo evolucionar al instante a salvajes capturados por encima de su nivel de evolución (ej. Weedle `Nv. 7–10` → Kakuna/Beedrill en la caja); (2) comprobar evoluciones en cada tick encadenaba múltiples etapas sin subir de nivel; y (3) leer `species.growthTier` en vez de `getLineGrowthTier(species.id)` hacía que iniciales y pseudo-legendarios subiesen a ritmo `fast` (`0,8×`) en etapa 1.
  - *Intento preliminar / fallo:* En el Paso 42 se aplicó `getLineGrowthTier` a cría/incubación y expediciones, pero quedó pendiente en `evolutionEngine.ts`.
  - *Causa técnica:* Separar el guard de XP (`xpRateFactor > 0`) del bloque evolutivo sin comprobar `location !== 'pc'`, evaluar evoluciones tras el bucle de XP en lugar de por cada `level += 1`, y consultar `species.growthTier` instantáneo.
  - *Solución Definitiva Comprobada:* Ejecutar `trySingleLevelUpEvolution()` dentro del bucle `while` una única vez por cada `level += 1` (invariante a saltos offline `dt`, 1 evolución por nivel ganado, con soporte `forcedLevelUpUids` para subidas externas), mantener `trySingleItemEvolution()` fuera del bucle para que las piedras/objetos sean inmediatos al cumplir nivel mínimo (incluido `Nv. 100`), bloquear toda evolución en `location === 'pc'` y usar siempre `getLineGrowthTier(species.id)` en `getSecondsForNextLevel()`.

* **Escala de canvas progresiva (`384×192 → 768×384`), Zonas de Cría dedicadas con márgenes temáticos y prompts de `image-generator` (Paso 54):**
  - *Problema:* (1) En `Nv. 1` con canvas fijo `640×320`, 6 Pokémon parecían diminutos y el primer mapa (`106` casillas) parecía de `Nv. 3–4`; al bajar el canvas a `384×192`, un sprite `32×32` ocupa `±1` casilla entera de ancho (`16 px/celda`), haciendo que celdas de borde pisaran acantilados; (2) recortar la Zona de Cría pegada a la valla ocultaba la lava y la confundía con Tierra/Roca, mientras que los props procedurales desentonaban sobre arte SoulSilver; y (3) pasar 2 mapas de referencia distintos a `image-generator` anclaba el resultado a la silueta exacta de uno de ellos.
  - *Intento preliminar / fallo:* Recorte pegado a la valla en `breeding/fuego.webp` v1, máscara `FUEGO_LV1_MASK` con borde en fila 9 (`66` casillas) y prompt de `fuego_lv2` referenciando a la vez `fuego_lv1.webp` y `fuego_t1.webp`.
  - *Causa técnica:* Proporción `spriteW / cellW` creciente en resoluciones bajas, eliminación del contexto ambiental del bioma al recortar sin márgenes laterales, y sesgo *image-to-image* al dar múltiples referencias estructurales.
  - *Solución Definitiva Comprobada:* Configurar `canvasWidth`/`canvasHeight` (`2:1`) por variante en `ILLUSTRATED_LEVEL_VARIANTS` (`384×192` en `Nv. 1` → `768×384` en `Nv. 10`) ciñendo las máscaras de niveles con zoom al claro interior sin bordes; usar arte dedicado `public/breeding/<type>.webp` (`480×160`, sin overlays procedurales) con **márgenes laterales temáticos (~12 % a cada lado)**; y pasar a `image-generator` **una única referencia de paleta/estilo** exigiendo silueta nueva.


* **Extracción de sprites de combate (`a/0/0/4` `pokegra`) desde `Pokemon ChirlGold.nds` y `prefers-reduced-motion` en Windows (Paso 56):**
  - *Problema:* (1) Al decodificar `a/0/0/4` en `Pokemon ChirlGold.nds`, las paletas NCLR de algunas especies tienen 15 colores (`70 B` en vez de `72 B`), las especies 100 % hembra (`#29 Nidoran♀`, `#113 Chansey`, `#380 Latias`, etc.) dejan vacío `base + 3` (`male`) y guardan el sprite en `base + 2` (`female`), y `#10020` (*Basculin Raya Blanca*) no está en el slot `1348` (que en `a/0/0/4` corresponde a *Frillish ♂*) sino en el `1198`; (2) en Windows con `prefers-reduced-motion: reduce` activo a nivel de sistema, bloquear animaciones CSS/JS con esa media query congelaba por completo tanto el ciclo de 2 frames del Pokémon como toda la animación de la Safari Ball en `CaptureScene`.
  - *Intento preliminar / fallo:* Asumir siempre `72 B` en `decode_nclr`, usar el índice `1348` de `forms_list.txt` para Basculin Raya Blanca, y apagar las animaciones de `CaptureScene` bajo `prefers-reduced-motion: reduce`.
  - *Causa técnica:* En `hg-engine` las formas adicionales desplazan algunos índices entre `pkm_names_dump.txt` y `a/0/0/4`, y Windows activa `prefers-reduced-motion: reduce` cuando se reducen efectos de escritorio.
  - *Solución Definitiva Comprobada:* Usar desencriptado LCG Gen 4 hacia delante (`seed = w[0]`, `0x41C64E6D` + `0x6073`), padding seguro en `decode_nclr` si `off + 2 > len(data)`, fallback `front_male -> front_female`, validación visual en hoja de contacto de las 27 formas regionales (`"550_hisui": 1198`), y mantener activas las animaciones de combate/captura ofreciendo en su lugar **toque en escena para saltar al instante** (persistiendo siempre el resultado en el motor antes de animar).


* **Generación 1-a-1 sin refinamientos internos ante picos `HTTP 503` y uso de `py` en Windows (Paso 57):**
  - *Problema:* El subagente `image-generator` intentó por iniciativa propia una 2.ª pasada de refinamiento tras generar `fuego_lv6`, consumiendo capacidad innecesaria justo cuando `gemini-nano-banana-3` sufría picos intermitentes de `HTTP 503 UNAVAILABLE`; además, invocar `python` directamente en Windows PowerShell dispara el alias de Microsoft Store.
  - *Intento preliminar / fallo:* Lanzar `python` en lugar de `py` y no restringir explícitamente a una única generación por llamada al `image-generator`.
  - *Causa técnica:* Alias de Windows Apps sobre `python.exe` y reintentos/refinamientos implícitos del subagente sobre un backend con capacidad justa.
  - *Solución Definitiva Comprobada:* Usar siempre `py` (Python Launcher) en Windows para scripts de procesamiento Pillow, e incluir explícitamente en el prompt del `image-generator` *"Generate ONE single image (do NOT run a second refinement generation)"*, integrando y cerrando en `main` cada micro-lote completado si aparece `HTTP 503`.


* **Desplazamiento del header `sticky top-0` bajo Dynamic Island y wrap de botones en iOS Safari PWA (Paso 58):**
  - *Problema:* En iOS Safari PWA, al hacer scroll vertical la cabecera `sticky top-0` subía ~59 px metiéndose detrás de la hora/Dynamic Island; además, con cifras de saldo de 7+ dígitos (`1.173.236 ₽`) el `flex-wrap` empujaba el botón `⚙️` a una tercera línea.
  - *Intento preliminar / fallo:* Aplicar `padding-top: env(safe-area-inset-top)` en `body` combinándolo con `<header className="sticky top-0">` y `flex-wrap` compartido entre móvil y escritorio.
  - *Causa técnica:* En `scrollY = 0` el header nace desplazado por el `padding-top` del `body`, pero al bajar `sticky top-0` lo pega a `y = 0` del viewport (debajo del notch/status bar).
  - *Solución Definitiva Comprobada:* Mover `padding-top: env(safe-area-inset-top)` de `body` directamente a `.hgss-header-bar`, usar `flex-nowrap` + formateadores compactos (`formatMoneyCompact`, `formatSpecialPointsCompact`) en `< sm`, e integrar el indicador `☁️` sobre el botón `⚙️` en móvil para garantizar siempre 1 sola línea fija.



* **Extracción DRY de componentes de Zona de Cría y estado de navegación en Vista Global (Paso 59):**
  - *Problema:* Al añadir una Vista Global de Zonas de Cría dentro de `HabitatsView`, duplicar el renderizado de tarjetas ocupadas y del modal de asignación desde PC entre `HabitatBreedingPanel` y `AllBreedingZonesPanel` crearía divergencias visuales (badges, `ItemIcon`, avisos `⚠️`, `TypeIcon`); además, dejar abiertas decenas de zonas vacías al final en endgame penalizaría el scroll en iOS.
  - *Intento preliminar / fallo:* Evitado preventivamente en la revisión técnica previa al `"procede"`.
  - *Causa técnica:* Acoplamiento de la tarjeta de zona y del modal `assignablePcGroups` dentro de `HabitatBreedingPanel.tsx`.
  - *Solución Definitiva Comprobada:* Extraer `BreedingZoneCard.tsx` (con `showHabitatBadge` usando siempre el `<TypeIcon />` oficial actual en su píldora `accentColor`, nunca emojis genéricos) y `AssignPcToZoneModal.tsx` como piezas compartidas; modelar `habitatSubView` en `HabitatsView` con `'safari' | 'breeding' | 'global_breeding'` para que cualquier selección de hábitat (`2×9`, `3×6`, `◀`/`▶`) salga limpiamente de la Vista Global; y colapsar el bloque `Vacías` en el filtro `Todas` cuando supera `6` zonas manteniendo siempre el filtro `Vacías` desplegado.



* **Iconografía pixel-art vectorial por arquetipo en Expediciones y dirección de dependencias `components -> data` (Paso 60):**
  - *Problema:* Las 9 regiones y 72 zonas de expedición usaban 40 emojis genéricos del sistema operativo que rompían la estética HGSS; además, usar `TypeIcon` habría roto la regla sin spoilers de tipos del Paso 43 y generar 72 imágenes WebP habría inflado la caché PWA para iconos de `36×36 px`.
  - *Intento preliminar / fallo:* Evitado preventivamente en el diseño previo al `"procede"` (y corregida al vuelo la exportación de `ExpeditionZoneIconId` para no importar desde `src/components/` dentro de `src/data/`).
  - *Causa técnica:* Mezclar iconografía dependiente de la fuente emoji del SO con un sistema visual pixel-art `crispEdges`.
  - *Solución Definitiva Comprobada:* Definir `ExpeditionZoneIconId` (14 arquetipos de terreno/escenario) en `src/data/expeditions.ts`, derivar los 9 emblemas regionales directamente de `RegionId` en `src/components/ExpeditionIcons.tsx` con SVG `16×16` (`shapeRendering="crispEdges"`), y complementar con `LockIcon` y `CrownIcon` en `PixelIcons.tsx` (0 KB en precaché PWA y 100 % nítido en Retina/iOS).



* **Validación de pertenencia de huevos huérfanos en cría cruzada/ramas y protección PC de Shinies (Paso 61):**
  - *Problema:* Al comprobar si un huevo de cría pertenece todavía a su Zona de Cría al eclosionar, comparar literalmente `targetZone.groupId === getPokemonGroupId(newborn)` expulsaría como huérfanos a crías legítimas de parejas cruzadas (ej. *Nidoking* `#34` en zona cuando nace *Nidoran♀* `#29`) y a pre-evoluciones ramificadas sin rama heredada (*Eevee* `#133` en zona de *Vaporeon* `#134`); además, enviar al hábitat un huevo huérfano Shiny o Legendario lo expondría a captura automática antes de que el jugador lo vea.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"`.
  - *Causa técnica:* Las Zonas de Cría ya encapsulan la regla completa de pertenencia familiar (incluyendo `areSpeciesCrossBreedable` y `baseStageId` compartido) en `canMemberBelongToZoneGroup()` dentro de `src/engine/breedingZoneEngine.ts`.
  - *Solución Definitiva Comprobada:* Exportar y reutilizar `canMemberBelongToZoneGroup(newborn, targetZone.groupId)` en `processIncubationTick()`; si no pertenece (zona vaciada o cambiada a otra familia), enrutar **Shinies y Legendarios directos al PC** protegidos y el resto directamente al primer hábitat desbloqueado compatible con hueco libre (priorizando `egg.habitatId`).



* **Acelerador `×5` por `maxFillRatio`, cadencia endgame y ponderación de arquetipos de visitante (Paso 62):**
  - *Problema:* (1) Calcular la presión de ocupación por `maxFillRatio` con acelerador `×5` y `populationFactor` lineal hacía que llenar un único hábitat pequeño (`6/6`) disparase la afluencia global de todo el Safari a minutos/segundos, vaciando hábitats e inflando el dinero; (2) incluso con ocupación global, usar `900 s` base y `0.35 × sqrt(pop)` dejaba `3m 48s` con solo `69` Pokémon (`~55` capturas/h) y `1m 30s` en endgame; y (3) pesos fijos entre arquetipos daban demasiada presencia a generalistas en early game e ignoraban la cantidad/rareza de Pokémon de cada bioma.
  - *Intento preliminar / fallo:* Primera iteración de `paso-62` con `VISITOR_ARRIVAL_BASE_SECONDS = 900`, `0.35 × sqrt(pop)` y pesos planos `3/2/2`.
  - *Causa técnica:* Subestimar el impacto acumulado de `10` Safari Balls / `6` encuentros por visita frente al ritmo de cría y al valor económico de Legendarios/Shinies en endgame.
  - *Solución Definitiva Comprobada:* Ocupación global (`totalExhibited / totalUnlockedCapacity`) con modulador suave `0.65× → 1.0× (55 %) → 1.75×`, base `1.800 s` (`30 min`), `populationFactor = 0.95 + sqrt(totalExhibited) × 0.04` y suelo mínimo absoluto de `180 s` (`3 min`); especialistas estrictos (sin bonos económicos, se marchan si se vacían sus hábitats afines) con peso `5 × (0.7 + sqrt(appeal) × 0.3)` frente a generalistas con peso fijo `1` (`5/7` exacto con 1 común en un único hábitat).



* **Clasificación desincronizada entre Expediciones/Cría y Economía + doble multiplicación cuadrática en precios `₽` (Paso 63):**
  - *Problema:* (1) `economyEngine.ts` seguía leyendo `species.growthTier` y el BST de etapa base en vez de `getLineGrowthTier()`, rebajando iniciales y pseudo-legendarios a `uncommon` mientras `special` solo contenía a Ditto (`1` especie); (2) multiplicar `APPEARANCE_RARITY_MULTIPLIER × breedingRatio^0.85` cobraba dos veces por la rareza y disparaba un Legendario a `~22.700 ₽` (`231×` un común); y (3) al simular economía *early → endgame* conviene recordar que en PKFary **Kanto (`151/151`) exige abrir los 17–18 hábitats antes de saltar a Johto**.
  - *Intento preliminar / fallo:* En el primer borrador de auditoría se modeló un *early-mid* de 4–10 hábitats en Johto/Hoenn sin considerar que Kanto ya requiere los 18 hábitats; corregido inmediatamente antes del `"procede"`.
  - *Solución Definitiva Comprobada:* Unificar los 5 niveles en `LINE_GROWTH_TIER_MAP` por BST de etapa final (`<435` `fast`, `435–519` `normal`, `520–579` `slow`, `≥580`/Ditto `special`, `legendary`), dar paridad exacta `×1.0` y misma rareza a formas regionales, sustituir la fórmula cuadrática por `BASE_CAPTURE_VALUE_BY_TIER` (`18/32/70/140/500 ₽`) y escalar incubación/cría `×3` (`15/30/60/90 min` + `6 h` Legendarios conservando `40 % = ½ incubación`), manteniendo `saveVersion: 2` y `economyScale: 10`.



* **Herencia de Settings de Cría en bloque (`Global → Hábitat → Zona`) sin romper partidas `saveVersion: 2` y UX de envíos masivos (Paso 64):**
  - *Problema:* (1) Leer directamente `zone.autoRelease` / `zone.autoReplaceBreeders` en 4 archivos del motor (`breedingZoneEngine`, `breedingEngine`, `incubationEngine`, `evolutionEngine`) impedía heredar cambios globales/de hábitat en tiempo real; además, activar herencia ciega en partidas existentes habría sobrescrito zonas que el jugador ya personalizó; (2) abrir popups secuenciales uno por uno para cada Shiny/Perfecto sobrante en un envío masivo sería agotador en endgame; y (3) mezclar ajustes globales de cría, sincronización Firebase y herramientas Dev en una sola columna hacía confuso `SettingsModal`.
  - *Intento preliminar / fallo:* En la primera versión del Paso 64 se apilaron las 3 secciones en `SettingsModal` sin pestañas, lo que Carlos detectó al instante.
  - *Solución Definitiva Comprobada:* Centralizar la resolución en `resolveEffectiveZoneSettings(state, habitatId, zone)` en los 4 motores usando overrides en bloque (`useCustomSettings?: boolean`, infiriendo `true` en zonas legacy que difieran del default), organizar `SettingsModal` en 3 pestañas limpias (`Cría` / `Cuenta y datos` / `Dev` solo en `import.meta.env.DEV`), y listar todos los Shinies/Perfectos sobrantes dentro del mismo modal de confirmación con selector individual (`Guardar en PC` por defecto vs. `Enviar a hábitat`).




* **Rediseño minimalista de `HabitatsView` con popups HGSS y control de densidad en huecos libres (Paso 65):**
  - *Problema:* (1) Colocar el nuevo botón `↑` de mejora en `top-2.5 right-2.5` de `HabitatScene.tsx` colisionaría con el botón `↻` de rotación de especies cuando `totalPages > 1`; (2) renderizar un slot vacío por cada hueco libre en el popup de Ocupación generaría hasta `90–100` huecos repetidos en hábitats `Nv. 6–10`; y (3) medir ganancias de 24h simuladas habría obligado a añadir reloj de juego y ring buffers al `SaveState` cuando el dato realmente útil en tarjeta es el acumulado directo de las 10 últimas capturas ya persistidas.
  - *Intento preliminar / fallo:* Evitado preventivamente durante el debate técnico previo al `"procede"`.
  - *Causa técnica:* Competencia por la esquina superior derecha del canvas, escalado lineal de plazas hasta `100` y sobre-ingeniería innecesaria en `SaveState`.
  - *Solución Definitiva Comprobada:* Agrupar `↻` y `↑` dentro de un único contenedor `flex` en `top-2.5 right-2.5` de `HabitatScene.tsx`; extraer los 5 popups (`Mejora`, `Ocupación`, `Variedad`, `Especiales` con `+PE` y `Capturas`) en `src/components/HabitatModals.tsx` usando una única ranura destacada **`+ Alojar en hueco libre (N plazas)`** que conmuta in-place a compatibles; y mostrar en la 4.ª tarjeta el acumulado directo en `₽` de `recentVisitorCaptures` (`saveVersion: 2` intacto).




* **Separación de Incubadoras (Popup HGSS) y Zonas de Cría en tarjetas inferiores compactas sin reintroducir scroll (Paso 66):**
  - *Problema:* Sustituir el botón superior de `Zonas de Cría` en `HabitatsView` incrustando directamente los paneles desplegados de Incubadoras (hasta `24` huecos en `Nv. 10`) y Zonas de Cría (hasta `12` zonas) debajo de las 4 métricas habría revertido la limpieza sin scroll del Paso 65, especialmente en móvil iOS.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis crítico previo al `"procede"` (Opción A vs. Opción B).
  - *Causa técnica:* Mezclar el acceso rápido a dos sub-sistemas distintos (`Incubadoras` y `Zonas de Cría`) en una sola barra superior o desplegar ambos bloques completos en la pantalla principal del hábitat.
  - *Solución Definitiva Comprobada:* Eliminar por completo la barra superior de `HabitatsView` y añadir una fila de **2 tarjetas compactas HGSS** (`grid-cols-2`) debajo de las 4 métricas: `🥚 Incubadoras` abre `HabitatIncubatorsModal` (con huevos ordenados por tiempo restante y `+ Incubadora`) y `🧬 Zonas de Cría` (con badge `⚠️`) abre `HabitatBreedingPanel` simplificado sin incubadoras duplicadas ni props muertas.





* **Desacoplo de hábitats activos respecto a la Felicidad del Safari (Paso 67):**
  - *Problema:* Otorgar hasta `+15` puntos de felicidad solo por desbloquear hábitats permitía inflar la felicidad con hábitats completamente vacíos (`> 0/100` sin ningún Pokémon exhibido) y duplicaba la recompensa que los hábitats ya dan al habilitar arquetipos especialistas de visitantes.
  - *Intento preliminar / fallo:* En Paso 29 se introdujeron `15` pts por hábitat desbloqueado para compensar el antiguo cálculo relativo por ocupación.
  - *Causa técnica:* Mezclar infraestructura desbloqueada con satisfacción real de visitantes por los Pokémon exhibidos.
  - *Solución Definitiva Comprobada:* Eliminar `SATISFACTION_HABITATS_CAP` y `habitats` de `SatisfactionBreakdown`, repartiendo los `100` puntos exclusivamente entre Pokémon exhibidos (`30` Población + `40` Variedad + `20` Calidad genética + `10` Especiales), logrando `0/100` exactos con el Safari vacío e invariancia al desbloquear hábitats vacíos.





* **Auditoría integral `v0.68.1`: herencia en cascada, `pull()` destructivo en Cloud Sync y modales hijos con Gamepad:**
  - *Problema:* (1) `drainPendingAutoReleaseToHabitats` leía `z.autoRelease` en crudo ignorando overrides de Global/Hábitat; (2) `areBreedersCompatible` exigía `speciesA.id === speciesB.id` rompiendo el estado visual de parejas cruzadas; (3) `FirebaseCloudSaveRepository.pull()` devolvía `null` también en versiones futuras (`> v2`) o JSON corrupto, haciendo que `useCloudSync` sobrescribiera la nube; (4) `App.tsx` solo bloqueaba `LB`/`RB` y cerraba con `B`/`Esc` los 6 modales raíz, rompiendo 13+ modales hijos; y (5) `exportSaveJson` con `null, 2` inflaba un 40–60 % el tamaño guardado en `localStorage` y Firestore.
  - *Causa técnica:* Refactorizaciones incrementales de Pasos 44–67 dejaron puntos secundarios leyendo campos locales v1/v2 sin pasar por la cascada ni por el árbol DOM de `[data-focus-scope="modal"]`.
  - *Solución Definitiva Comprobada:* Resolver siempre la cascada completa (`Zona → Hábitat → Global`), usar `areSpeciesCrossBreedable` en `areBreedersCompatible`, lanzar excepción explícita en `pull()` para versiones futuras o payloads corruptos (reservando `null` solo para nube vacía o `< v2`), usar `compact: true` en persistencia automática, detectar cualquier modal hijo mediante `[data-focus-scope="modal"]` en `App.tsx`, y blindar todos los casos con `tests/engine/auditRegressions.test.ts` (155/155 tests).



* **Recorte 3:1 exacto (`480×160`) entre renders 16:9 con márgenes continuos vs. bandas negras letterbox (Paso 68):**
  - *Problema:* Al generar fondos `3:1` de Zona de Cría sobre lienzos `16:9` (`1344×756`), algunos biomas (`hielo`, `fantasma`, `siniestro`, `hada`) rellenan los bordes superior e inferior con escenario continuo mientras que otros (`acero`, `dragon`) encuadran el mapa `3:1` con barras negras *letterbox* arriba y abajo; aplicar un mismo recorte fijo dejaría franjas negras o desalinearía la valla respecto a `bicho.webp`.
  - *Solución Definitiva Comprobada:* Inspeccionar cada render antes de recortar con `py` (Pillow): para lienzos continuos recortar la banda central `target_h = round(w / 3)` con desplazamiento `+2 %` (`top = 169`), y para lienzos *letterbox* detectar automáticamente las filas no negras (`y0 + 2 .. y1 - 2`, `band_h ≈ 445`) antes de escalar a `480×160` WebP, blindando finalmente `dedicatedIds.length === HABITATS.length` (`18/18`) en `tests/data/habitatAssets.test.ts`.


* **Calibración milimétrica de máscaras `24×12` en mapas `Nv. 1` y estandarización `18 × 10` (Paso 69):**
  - *Problema:* Trazar a ojo una máscara de colisión `24×12` sobre mapas `Nv. 1` muy compactos (`40–60` casillas caminables rodeadas de árboles, vallas y acantilados) introduce riesgo de solapar sprites contra bordes o de dejar casillas aisladas; además, mantener `planta_t1.webp` (`640×320`) cubriendo `Nv. 1–3` rompía la coherencia visual frente a la escalera real de 10 niveles de `fuego`.
  - *Solución Definitiva Comprobada:* Al recortar cada render `16:9` (`1344×756`) a `768×384` WebP con Pillow (`crop_top ≈ 54 %` del sobrante vertical para preservar la entrada inferior), generar automáticamente en `scratch/` una copia con rejilla `24×12` etiquetada `(c,r)` para inspeccionar visualmente cada casilla antes de escribir la máscara en `habitatCollisions.ts`, y aplicar la misma escalera `18 × 10` de `fuego` en todos los hábitats (recolocando `planta_t1` a `Nv. 4` en `512×256` al incorporar `planta_lv1`).


* **Poda segura de módulos legacy preservando compatibilidad de `SaveState` y resumen estructurado de expedición (Paso 70):**
  - *Problema:* Tras eliminar Huerto y Tienda de Huevos en el Paso 11, sus módulos (`GardenView.tsx`, `gardenEngine.ts`, `recipes.ts`, `eggShopEngine.ts`) y métodos en `GameStore` seguían compilándose e incluso regenerando `eggShop` en cada arranque/importación/sync cloud sin usarse en ninguna pantalla.
  - *Solución Definitiva Comprobada:* Eliminar por completo vistas, motores, datos y métodos muertos en `GameStore` / `src/engine/index.ts` conservando únicamente los campos opcionales legacy en `SaveState` (`src/types/index.ts`) para garantizar retrocompatibilidad 100 % con partidas guardadas (`saveVersion: 2`) y Firestore; y modelar `encounterHistory` directamente en `ExpeditionSession` en lugar de parsear strings de `session.log` para alimentar el Resumen de Expedición con totales exactos y botón *Repetir zona*.



* **Sincronización reproducible de tipos y habilidades oficiales Gen 9 ES vía CSV de PokéAPI (Paso 71):**
  - *Problema:* Consultar 1.052 especies una a una contra la API REST de PokéAPI es lento y propenso a *rate limits*, y mapear solo por `slug` de Showdown falla en las ~35 especies cuya entrada por defecto en `pokemon.csv` lleva sufijo de forma (`deoxys-normal`, `dudunsparce-two-segment`, etc.) o en los IDs desplazados `+50` tras el hueco NDS `#494–#543` de ChirlGold.
  - *Solución Definitiva Comprobada:* Descargar los 7 CSV oficiales desde `PokeAPI/pokeapi/master/data/v2/csv` (`scripts/sync-pokeapi-types-abilities.mjs`), resolver las 1.025 especies no regionales cruzando `pokemon_species.csv` → `pokemon.csv` (`is_default === '1'`) con verificación cruzada del National Dex ID (`id <= 493 ? id : id - 50`), mapear explícitamente las 27 formas regionales `10000..10026`, y exigir 0 especies sin resolver y 0 habilidades sin traducción `local_language_id === '7'` (ES).


* **Retirada de `bestNatures`/`bestAbilities` globales y prioridad lexicográfica en objetivos de Zona de Cría (Paso 72):**
  - *Problema:* Mantener `bestNatures`/`bestAbilities` fijos globales en `pokemonFactory.ts` y `economyEngine.ts` imponía una única build rígida por especie, bloqueaba `isPerfectPokemon()` en pre-evoluciones ramificadas sin rama (`Eevee`/`Pikachu`) e interfería en `remapAbilityForEvolution()` forzando `bestAbilities[0]`; además, usar un bonus aditivo (`+20/+25`) para objetivos de Zona de Cría habría permitido que `autoReplaceBreeders` expulsara a un progenitor con la naturaleza/habilidad buscada al aparecer otro con más IVs sin ese objetivo.
  - *Solución Definitiva Comprobada:* Redefinir `isPerfectPokemon()` estrictamente como `6×31 IVs`, dejar `calculateGeneticScore()` (`IVs + Shiny`) y `calculateVisitorCaptureReward()` neutros respecto a naturaleza/habilidad, aplicar **Opción A** (prioridad lexicográfica `matchCount` → `comparePokemonQualityDesc`) en `evaluateBreedingZoneStatus` / `autoReplaceBreeders` / `enforceAutoReleaseForBreedingZone`, y acompañar el selector con los modificadores oficiales de las `25/25` naturalezas (`src/data/natures.ts`) y las `286/286` descripciones oficiales ES de PokéAPI (`src/data/abilityDescriptions.json`) en una lista clicable compacta bajo el `<select>` para evitar truncados en iOS Safari.


* **Bloqueo prematuro de cría al llenarse incubadoras y densidad móvil en 2 columnas (`3×2` IVs + popup `⋯`) (Paso 72.1):**
  - *Problema:* Comprobar `habitatEggsCount >= incubatorCap` **antes** de avanzar `breedingProgress` congelaba en `0 %` a parejas cuyo tiempo de cría rápida es `0,5 ×` la incubación (ej. Charizard `30 min` cría / `60 min` incubación con `2` incubadoras), provocando falsas saturaciones `🥚 Incubadoras llenas` durante 30 min en cada ciclo; en UI móvil iOS (`375–390 px`), apilar tarjetas de 1 columna con `grid-cols-6` IVs y 4 botones de acción saturaba la pantalla.
  - *Solución Definitiva Comprobada:* Separar `isQueuePaused` de `areIncubatorsFull` en `breedingEngine.ts` y `breedingZoneEngine.ts` para permitir gestar normalmente hasta `100 %` (`requiredSeconds`) y pausar en `incubators_full` únicamente al alcanzar el `100 %` sin hueco libre; y estandarizar las fichas móviles (Pareja, Rancho `x/4`, PC y SafariDex) en `grid-cols-2` con IVs `3×2` en móvil (`sm:grid-cols-6` en PC), sin `% IVs`/`Score` y acciones agrupadas en popup `⋯`, respaldado por `trimBreedingZoneQueuesToCap()` para migrar sin pérdidas cualquier Rancho heredado con `> 4` ejemplares al PC.



* **Bloqueo regional transversal, etapa final efectiva (`isEffectiveFinalStage`) y cría universal sin parejas mixtas (Paso 73):**
  - *Problema:* (1) Al bloquear evoluciones hacia regiones aún bloqueadas (52 evoluciones cross-gen como *Golbat → Crobat*, *Onix → Steelix* o *Scyther → Scizor*), `species.isFinalStage` sigue siendo `false`, por lo que `autoReleaseFinalStageOnly` atascaría indefinidamente el Rancho en `⏳ Esperando evo` durante Kanto; (2) añadir casos especiales *ad hoc* para `Tauros + Ditto` o `Hitmonlee + Ditto` generaría inconsistencias al abrir Johto; y (3) permitir cría universal sin restringir ramas permitiría mezclar *Vaporeon + Flareon* o *Raichu + Raichu de Alola*.
  - *Solución Definitiva Comprobada:* Introducir `isEffectiveFinalStage(speciesId, discoveredSpeciesIds)` (verdadero cuando no existe ninguna evolución en regiones desbloqueadas), filtrar los candidatos de huevo mediante una única regla general `resolveEarliestUnlockedEggSpeciesIds(startId, maxRegionOrder)` (que resuelve naturalmente *Pichu → Pikachu*, *Tauros + Ditto → 100 % Tauros* en Kanto / `50/50` en Johto, e *Hitmonlee + Ditto → 50/50* en Kanto / *Tyrogue* en Johto), y validar compatibilidad en `areSpeciesCrossBreedable()` por relación ancestro/descendiente directo dentro del mismo `baseStageId` (habilitando *Charmander + Charizard* y bloqueando automáticamente parejas mixtas de ramas o formas regionales).



* **Generación autónoma de lotes de arte en paralelo sin conflictos Git y gestión diferenciada de `HTTP 503` vs `HTTP 429` (Paso 74):**
  - *Problema:* Intentar mantener una rama Git abierta para arte en el mismo directorio de trabajo (sobre OneDrive) mientras se desarrollan otros pasos de código en conversaciones paralelas provoca conflictos de checkout y bloqueos de ficheros; además, reintentar cada 15 min cuando el generador devuelve `HTTP 429 RESOURCE_EXHAUSTED` (bloqueo de cuota de ~1h 40m) quema ciclos vacíos sin sentido.
  - *Solución Definitiva Comprobada:* Separar estrictamente la **Fase A (solo-artefactos)** de la **Fase B (integración en rama `paso-XX`)** siguiendo `docs/GUIA_LOTES_ARTE_HABITATS.md`: durante la Fase A no se toca Git ni ningún archivo del workspace, se genera 1 a 1 con una sola llamada por mapa, se usa cron `*/15 * * * *` únicamente ante `HTTP 503` (capacidad puntual) y se cancela el cron haciendo **parón limpio** ante `HTTP 429`; cuando el repo está libre en `main`, se recortan en bloque a `768×384` WebP, se calibran con rejillas `24×12` en `scratch/grids/` y se fusionan sin un solo conflicto.


* **Incubadoras integradas por Zona de Cría y vaciado seguro con huevos en incubación (Paso 75):**
  - *Problema:* Mantener un pool separado de incubadoras comprables por hábitat duplicaba pantallas y permitía que 2 parejas del mismo hábitat se robaran huecos; además, al integrar 2 incubadoras fijas dentro de cada Zona de Cría, vaciar una zona con huevos en incubación sin descartarlos habría hecho aparecer huevos de la especie anterior dentro de las incubadoras de la siguiente especie.
  - *Intento preliminar / fallo:* Evitado preventivamente en el análisis previo y durante la prueba visual (ajustando también `incBaseY` `-12 px` para pegar las incubadoras a la valla superior sin hueco muerto).
  - *Causa técnica:* Acoplar el cupo de huevos al hábitat en lugar de `zone.id` y no parametrizar `clearBreedingZone()` respecto a los huevos activos de la zona.
  - *Solución Definitiva Comprobada:* Fijar `INCUBATORS_PER_BREEDING_ZONE = 2` evaluado por `egg.breedingZoneId === zone.id` (coincidiendo con `40 % = 0,5 × incubación` para 100 % de aprovechamiento continuo), dibujar las 2 incubadoras pixel-art dentro de `BreedingZoneScene` con `getIncubatorExclusionRect()` y Y-sorting, compensar el coste con `~1,5×` en `BREEDING_ZONE_UNLOCK_COSTS`, y añadir `ClearBreedingZoneOptions.discardEggs` con popup de 2 opciones (`Mantener zona hasta abrir huevos` / `Vaciar y descartar huevos`) al vaciar o retirar el último Pokémon de una zona con huevos.



* **Temporizador único de renovación exacta ante `HTTP 429` y control de techo intermedio (`planta_t1`) en lotes `Nv. 2` (Paso 76):**
  - *Problema:* (1) Al recibir `HTTP 429 RESOURCE_EXHAUSTED` con tiempo de renovación explícito (`19m57s` o `3h2m52s`), parar en seco interrumpía el bucle desatendido mientras que un cron de 15 min quemaba intentos vacíos; y (2) en biomas que ya tienen un escalón intermedio (`planta_t1` en `Nv. 4` con `73` casillas caminables), trazar una máscara `Nv. 2` demasiado holgada habría roto la invariante estricta `lv1 < lv2 < t1 < base`.
  - *Solución Definitiva Comprobada:* Ante `HTTP 429`, programar un **único temporizador `schedule` (`DurationSeconds`)** con la duración exacta devuelta por la API más un margen de `30–70 s` (cero reintentos intermedios) y usar `DurationSeconds: 900` solo ante `HTTP 503`; y antes de escribir cada máscara `Nv. 2`, comprobar el conteo exacto tanto de `lv1` como del siguiente nivel existente (`t1`/`base`) para garantizar `lv1 < lv2 < siguiente` a la primera (`planta`: `42 < 56 < 73 < 135`).


* **Falso aviso `⚠️ Último Pokémon` y bloqueo de autosuelta en pre-evoluciones ramificadas (Paso 77):**
  - *Problema:* Con una pareja `Raichu ♂ + Raichu ♀` en Zona de Cría y `Pikachu ♀` en el Rancho, `Pikachu ♀` mostraba el aviso rojo `⚠️ Último Pokémon` y `enforceAutoReleaseForBreedingZone()` se negaba a soltarlo al hábitat.
  - *Intento preliminar / fallo:* Agrupar el conteo de ejemplares protegidos estrictamente por `getPokemonGroupId(mon)` tanto en `getPokemonExposureWarning()` como en `enforceAutoReleaseForBreedingZone()`.
  - *Causa técnica:* Las pre-evoluciones con evolución ramificada (`Pikachu`, `Eevee`, `Poliwhirl`, etc.) tienen `getPokemonGroupId(mon) === baseStageId` (`172` Pichu), distinto del `groupId` de su etapa final (`26` Raichu), por lo que el conteo por `groupId` veía `172:F = 1` aunque `Raichu ♀` ya respaldase la línea.
  - *Solución Definitiva Comprobada:* Centralizar `isPokemonProtectedLineageBackup(mon, other)` apoyado en `isUnbranchedPreEvoGroup()` + `canSpeciesReach()` (exportado desde `src/data/speciesCatalog.ts`): las pre-evoluciones ramificadas aceptan como respaldo a sus descendientes evolucionados protegidos, mientras las etapas finales (ej. `Raichu de Alola`) mantienen coincidencia estricta de `groupId`.


* **Protección unificada de Favoritos y Equipo de Combate + UX de selección sin ir a ciegas (Paso 78):**
  - *Problema:* (1) Al introducir `isFavorite` y `battleTeamUids`, dispersar comprobaciones parciales en UI dejaría huecos en envío masivo del PC, autosuelta del Rancho, autosustitución de padres o el modal `HabitatModals` (*Alojar*); (2) usar `⭐` para Favoritos colisionaba visualmente con `⭐ Perfecto` (`6×31 IVs`); y (3) un selector de Equipo en 1 columna que añade al primer toque obliga al jugador a elegir Pokémon a ciegas sin ver naturaleza, IVs ni estadísticas calculadas.
  - *Solución Definitiva Comprobada:* Centralizar `isPokemonProtectedFromHabitat()` y `getPokemonHabitatProtectionReason()` en `src/engine/teamEngine.ts` aplicándolos tanto en el motor (`assignPokemonToHabitat`, `releasePokemon`, `previewBulkSendPcToHabitats`, `enforceAutoReleaseForGroup`, `enforceAutoReleaseForBreedingZone`, `replaceBreederInBreedingZone`) como en todos los modales de UI (`SpeciesDetailSheet`, `BreedingZoneDetail`, `HabitatModals`); usar un icono pixel-art de corazón (`FavoriteHeartIcon`) exclusivo para Favoritos; y reutilizar la misma cuadrícula `2×3` y el mismo modal de detalle de combate (`z-[60]` con `calculatePokemonBattleStats` Gen 3+) tanto al pulsar un miembro del Equipo como al inspeccionar un candidato en *Añadir al Equipo*.


* **Arrastre físico de tarjetas (`drag-to-swap`) compatible con PC e iOS Safari PWA (`v0.79.1`):**
  - *Problema:* El Drag & Drop HTML5 nativo (`draggable`) no funciona en pantallas táctiles de iOS Safari, y bloquear el gesto táctil inmediatamente con `touch-action: none` en toda la tarjeta impide hacer scroll vertical en móviles pequeños.
  - *Solución Definitiva Comprobada:* Implementar arrastre unificado con `Pointer Events` (umbral `8 px` inmediato para `pointerType === 'mouse'` y pulsación breve de `200 ms` cancelable si el dedo desliza `≥10 px` para `touch`), moviendo un clon flotante `position: fixed; pointer-events: none` mediante `ref.current.style.transform = translate3d(...)` a 60 fps sin re-renders por píxel, mientras `document.elementFromPoint(x, y)` detecta la tarjeta destino `[data-team-uid]` bajo el puntero y bloquea `touchmove` (`passive: false`) únicamente cuando el arrastre ya está activo.


* **ETL de movimientos/learnsets PokéAPI y resolución por slug en Ligas Regionales (Paso 79):**
  - *Problema:* (1) Al elegir el `version_group_id` más reciente por `order` en `pokemon_moves.csv`, las especies ausentes en Escarlata/Púrpura pero presentes en *Leyendas Arceus* o *Let's Go* heredaban movepools recortados; (2) escribir `speciesId` numéricos a mano en un catálogo de `9` Ligas (`117` entrenadores × `6` Pokémon) es propenso a errores silenciosos por el salto NDS `#494–#543` (`+50` en Gen 5–9); y (3) al fijar todos los combates a `Nv. 50` (estilo VGC), hacía falta escalar la dificultad entre Kanto y Paldea sin perder el reto táctico.
  - *Solución Definitiva Comprobada:* (1) Clasificar los `version_group` mainline por encima de `legends-arceus`/`lets-go-*` en `scripts/sync-pokeapi-battle-data.mjs` y filtrar solo `pokemon_move_method_id = 1` (subida de nivel), obteniendo `691` movimientos ES (`123,8 KB`) y `1.052/1.052` especies (`128,3 KB`); (2) construir `src/data/league.ts` resolviendo especies mediante `requireSpecies(slug)` contra `SPECIES_LIST` para blindar el mapeo en tiempo de carga/test; y (3) escalar la dificultad a `Nv. 50` combinando etapa evolutiva, `moveLevel`, IVs (`8→31`), EVs (`0→510`), naturaleza, entrenadores previos sin curar dentro de cada gimnasio (`preTrainers`) y combates aleatorios de ruta entre gimnasios.


* **Exclusividad Equipo/Entrenamiento ↔ Cría, reconciliación de Rancho y popup de movimientos/EVs (Paso 80):**
  - *Problema:* (1) Permitir que un Pokémon conviviera entre Equipo de Combate y Zona de Cría generaba conflictos de estado para combates/recuperación; (2) mover manualmente un Pokémon al Rancho (`assignPokemonToBreedingZone(..., 'queue')`) no ejecutaba el pipeline de autosuelta/autosustitución/candidato para equipo, dejando ejemplares atascados en el Rancho; y (3) asignar EVs con una estadística por defecto o desplegar el editor de movimientos inline dentro de la ficha dificultaba la usabilidad móvil.
  - *Solución Definitiva Comprobada:* (1) Centralizar `detachPokemonFromBreedingZonesInState()` en `teamEngine.ts` (evitando dependencias circulares con `breedingZoneEngine.ts`) y ejecutar `detachBattleTeamFromBreedingZones()` al cargar/importar/sincronizar partidas; (2) unificar la automatización en `reconcileBreedingZoneAutomation()` invocada tanto al mover al Rancho como al montar/desmontar `BreedingZoneDetail` (no-op sin writes si no hubo cambios); y (3) separar la selección de EV objetivo y la edición de los 4 movimientos en popups modales dedicados, acompañados de `getTrainingAttentionCount()` para avisos `⚠️` en cascada al alcanzar `Nv. 100` o `252/510` EVs.


* **Combate 2D determinista multi-orientación, aislamiento frente al tick `1 Hz` y VFX Canvas sin `shadowBlur` (Paso 81):**
  - *Problema:* (1) Al abrir `BattleArenaScene` desde `BattleView` pasando un objeto `battleOptions` derivado con `useMemo(..., [state])`, el tick de `1 Hz` del Safari recreaba la referencia de `battleOptions` cada segundo y disparaba el `useEffect` de inicialización, reiniciando el combate al primer ataque y reabriéndolo tras pulsar *Saltar* o *Retirarse*; (2) cambiar las dimensiones físicas de la arena entre móvil vertical y PC horizontal habría roto el determinismo; y (3) un empuje simple contra los márgenes se cancelaba con el retroceso de atacantes a distancia, dejando sprites atascados contra un borde.
  - *Solución Definitiva Comprobada:* (1) Congelar un snapshot inmutable `activeBattle: { id, seed, options }` en `useState` al pulsar *Combatir* con `key={activeBattle.id}` y estabilizar `onComplete` en una `ref`; (2) simular siempre en coordenadas lógicas únicas (`560` eje enfrentamiento × `420` eje lateral) y proyectar `90°` en el renderer (`horizontal: (along, across)` vs `vertical: (across, 560 - along)`) para rotar entre móvil y PC sin alterar un solo píxel de física; (3) anular la componente de retroceso hacia un borde cercano redirigiendo lateralmente hacia el centro de la arena; y (4) separar los efectos visuales efímeros en `battleArenaVfx.ts` usando partículas acotadas (`≤ 180`) y `globalCompositeOperation = 'lighter'` sin `shadowBlur` para mantener 60 fps fluidos en iOS Safari.


* **Oscilación de esquiva, debuffs etiquetados como `buff_self` y sincronización visual de PS reales en combate 2D (Paso 82):**
  - *Problema:* (1) Al puntuar la dirección de esquiva por cercanía al centro (`-distCenter`) o aplicar anti-atasco contra paredes con `across < centerAcross`, los Pokémon oscilaban `±3 px` por frame en el eje central quedándose bloqueados, y tras terminar la esquiva volvían a cruzarse en la trayectoria de un proyectil que aún no había pasado; (2) en `moves.json` los debuffs al rival (*Malicioso*, *Gruñido*, *Agitacola*, *Disparo Demora*) venían marcados como `archetype2D: 'buff_self'`, provocando que subieran stats al propio lanzador; y (3) al retirar un Pokémon `KO` del equipo, el selector `+ Añadir Pokémon` y `PokemonDetailModal` mostraban la barra verde al 100 % aunque `battleCurrentHp`/`battleIsKo` seguían intactos en `SaveState`.
  - *Solución Definitiva Comprobada:* (1) Compromiso de esquiva fijo de `0,35 s` (`evadeTimer`) guiado por `perp`/`strafeDir` (nunca `distCenter`), suavizado de velocidad (*steering*) y filtro anti-cruce que anula la componente perpendicular hacia proyectiles rivales mientras `alongProj > -16`; (2) resolver el rol real de cualquier movimiento de estado en `resolveEffectiveStatusSpec()` mirando `statChange.target`/`change`, `ailment` y `MULTI_STAT_STATUS_MOVES` (descartando movimientos sin efecto real en 2D); y (3) mostrar `getPokemonBattleCurrentHp()` / `isPokemonBattleKo()` de forma unificada en `BattleView`, `TeamView` (equipo, drag ghost y selector) y `PokemonDetailModal`.


* **Hub Central de Hábitats `3×6` sin desbordar iOS y cabecera móvil de 4 botones con saldo táctil (Paso 83):**
  - *Problema:* Mostrar 10 mini-sprites de especies criando dentro de celdas `3×6` (`~110 px` en iPhone) deformaría la altura vertical rompiendo el diseño cero-scroll; además, añadir un 5.º botón en `SafariHeader` comprimiría el header por debajo del área táctil cómoda en `375–390 px`, y consultar huevos en incubación asumiendo `status.incubatingEggs` falló en `tsc -b` porque `BreedingZoneStatus` no expone esa propiedad.
  - *Solución Definitiva Comprobada:* Fijar la fila de cría del Hub a altura constante `h-6` con tope adaptativo (`3` mini-sprites + `+N` en móvil, `5` + `+N` en PC) priorizando alertas `⚠️` y huevos contados directamente desde `state.eggs` por `egg.breedingZoneId`; convertir la pastilla de saldo `₽` en botón táctil hacia `VisitorReportModal` (con puntito verde de novedades) para mantener 4 botones amplios (`[Entrenador] [Cría] [PC] [Ajustes]`); y retirar el overlay `"Ruta sin Pokémon exhibidos"` para lucir los mapas SoulSilver vacíos.


* **Cero-scroll en `Mundo` mediante popups de baja frecuencia, tarjetas 2 líneas y prefijo seguro de medallas (Paso 84):**
  - *Problema:* (1) Mostrar selectores permanentes de las 9 regiones y cajas informativas grandes (progreso regional en `Explorar`, tarjeta de `Liga Añil` + medallero en `Combatir`) consumía más de media pantalla en iPhone (`390×844`) empujando las zonas y el botón `COMBATIR` fuera de vista; (2) en `src/data/league.ts`, `badgeName` ya incluye la palabra `'Medalla '` (`'Medalla Roca'`), por lo que interpolar `` `Medalla ${gym.badgeName}` `` en `leagueEngine.ts` producía `"Medalla Medalla Roca"`.
  - *Solución Definitiva Comprobada:* Extraer los selectores de baja frecuencia a un modal compartido `RegionSelectorModal` (`data-focus-scope="modal"`, mostrando el motivo de bloqueo in-situ al tocar una región `🔒`) y mover el contador de recarga de pases a un popover al tocar `🎟️ X/6`; compactar las 8 rutas a `grid-cols-2` de 2 líneas, `Tu Equipo` a una tira horizontal `1×6` y los entrenadores de Liga a tarjetas de 2 líneas con solo sprites (`28px`) sin recompensas; y comprobar `badgeName.startsWith('Medalla')` antes de anteponer el prefijo.


* **Probabilidades clonadas en expediciones y artefacto cuadrado en `OpenSafariBall` (Paso 85.0):**
  - *Problema:* Casi todos los Pokémon de una zona mostraban el mismo porcentaje de captura (`56 %` o `44 %`) y huida (`14 %`/`18 %`), al romper la Safari Ball el Pokémon volvía a deslizarse desde la derecha, y al abrirse la Safari Ball aparecía un bloque rojo/blanco cuadrado poco natural.
  - *Intento preliminar / fallo:* Reutilizar `BASE_CATCH_BY_TIER[species.growthTier]` compartido con visitantes, usar `phase ?? 'rest'` dentro del `key` del contenedor del sprite y dibujar el núcleo de `OpenSafariBall` con 3 `<rect>` superpuestos y `clipPath: polygon(...)`.
  - *Causa técnica:* Las etapas base comparten `growthTier` (`fast`/`normal`), cambiar el `key` al volver de `breakout` a `rest` remonta el DOM y re-dispara la animación CSS de entrada, y los `<rect>`/`polygon` de alto contraste rompen la silueta circular de la Pokéball.
  - *Solución Definitiva Comprobada:* Sincronizar `captureRate` oficial (`3..255`) desde `pokemon_species.csv` de PokéAPI (`scripts/sync-pokeapi-capture-rates.mjs`) y calcular captura (`captureRate`) y huida (`Vel` + rareza) de forma desacoplada de los visitantes; estabilizar el `key` del sprite en reposo solo por `encounter.uid`; y renderizar `OpenSafariBall` con silueta esférica pixel-art, interior cóncavo y resplandor/haz `radial-gradient` sin aristas rectas.



* **Patrones 2D avanzados, *hitstop* determinista y estética VFX estilo DS sin `shadowBlur` (Paso 86.0):**
  - *Problema:* (1) Añadir 6 patrones nuevos, IA por rol y *lead aiming* directamente dentro de `battleEngine.ts` (>2.550 líneas) degradaba la mantenibilidad; (2) aplicar *hitstop* dentro de `stepBattle()` desfasaría el reloj lógico frente a `4×` y `Saltar`; (3) activar el dash evasivo ante cualquier proyectil hacía que la IA malgastara su cooldown esquivando debuffs (`Malicioso`) o golpes básicos, y clasificar `homing_orb` tras `move.archetype2D` encasillaba *Esfera Aural* como `melee`; y (4) dibujar conos y hazards con `arc`/`setLineDash` translúcidos se veía plano frente a los sprites pixel-art.
  - *Solución Definitiva Comprobada:* (1) Modularizar en `battlePatterns.ts` y `battleAi.ts` manteniendo `battleEngine.ts` como fachada; (2) implementar el *hitstop* exclusivamente en el bucle `requestAnimationFrame` de `BattleArenaScene.tsx` (`2–4` frames a `1×/2×`, omitido en `4×`/`Saltar`); (3) priorizar patrones ranged (`fan_barrage`/`homing_orb`/`boomerang`/`ground_hazard`) en `classifyFighterRole()` y excluir `isDebuff`/`isBasicStrike` de `tryTriggerEvadeDash()`; y (4) dotar a `battleArenaVfx.ts` de contornos oscuros DS (`dark`), estelas *ribbon* por trayectoria real (`projectileTrails`), chorros volumétricos de 14 eslabones animados, hazards por arquetipo y textos flotantes con `strokeText` + *pop-in* manteniendo `0` `shadowBlur` para 60 fps en iOS.



* **Exclusividad silenciosa Cría ↔ Equipo y `autoRelease` al sustituir reproductores (Paso 87.0):**
  - *Problema:* (1) Al añadir al Equipo de Combate un reproductor activo, `addPokemonToBattleTeam()` lo desconectaba silenciosamente de la pareja sin avisar ni ofrecer sustituto; (2) en sentido inverso, los miembros del Equipo tienen `location: 'pc'`, por lo que aparecían en los selectores de Zona de Cría como `PC` normal y fallaban en silencio al pulsar *Elegir*; y (3) reutilizar `replaceBreederInBreedingZone()` cuando `autoRelease: true` habría intentado enviar al reproductor saliente al hábitat en vez de pasarlo al Equipo.
  - *Solución Definitiva Comprobada:* Mantener la orquestación cruzada en `breedingZoneEngine.ts` (evitando importaciones circulares con `teamEngine.ts`) mediante `addBreederToBattleTeam()` con `keepReplacedInPc: true` en `replaceBreederInBreedingZone()`, y `assignPokemonToBreedingZone(..., { detachFromBattleTeam, teamReplacementUid })` apoyado en `replaceOrDetachBattleTeamMember()`; reflejar siempre el badge `⚔️ Equipo` en los selectores y centralizar las confirmaciones en `ConfirmBreederToTeamModal` y `ConfirmTeamToBreedingModal`.



* **Tutorial guiado scriptado sin *spotlights* frágiles ni *exploits* offline (Paso 88.0):**
  - *Problema:* (1) Un tutorial con *spotlights* por coordenadas (`getBoundingClientRect`) se desalinea con scroll y `safe-area` en iOS Safari; (2) acelerar XP en el tutorial permitiría *exploits* cerrando la app horas; (3) entregar 2 Caterpie con género aleatorio bloquearía al 50 % de jugadores en la cría sin Ditto; (4) dejar que el jugador abra otros hábitats en el paso 1 o tenga que recorrer 4 encuentros sobrantes tras capturar los 2 Caterpie rompía el ritmo; y (5) omitir el tutorial antes de la recompensa de Ditto dejaría la partida sin el único Ditto del juego.
  - *Solución Definitiva Comprobada:* Dirigir el tutorial desde estado puro `SaveState.tutorial` (`reconcileTutorialState`) con halo CSS `.tutorial-highlight` sobre los controles reales + bloqueo limpio de pestañas/hábitats/acciones fuera de paso; congelar la XP durante el tutorial y subir el inicial de forma scriptada a `Nv. 12` (donde los 3 iniciales aprenden un 2.º ataque ofensivo) al completar la cría de Bicho; garantizar Caterpie `♂ + ♀` (`100 %` captura / `0 %` huida) cerrando la expedición automáticamente al atrapar ambos; y blindar `skipTutorial()` para entregar automáticamente a Ditto y liberar toda la interfaz sin *soft-locks*.



* **Guía de Ayuda completa dentro de `SettingsModal` sin saturar móvil ni desincronizarse (Paso 88.1):**
  - *Problema:* Mostrar 10 secciones extensas de mecánicas desplegadas a la vez dentro de `SettingsModal` crea un muro de texto incómodo en iPhone (`390×844`), y añadir una 3.ª/4.ª pestaña con etiquetas largas (`Cuenta y datos`) provocaba saltos de línea en la tira de pestañas.
  - *Solución Definitiva Comprobada:* Acortar la etiqueta a `☁️ Cuenta` junto a `🧬 Cría` y `📖 Ayuda`, desacoplar el contenido tipado en `src/data/helpGuide.ts` sincronizado directamente con `src/engine/constants.ts`, y renderizar `HelpGuidePanel.tsx` como acordeón HGSS plegado por defecto con botón `Abrir todo`/`Plegar todo` y buscador instantáneo insensible a tildes que auto-despliega coincidencias.



* **Ditto solo en Zona de Cría y aviso de pérdida de huevos al retirar a su compañero (Paso 88.2):**
  - *Problema:* Al retirar al compañero de Ditto (PC, hábitat, Equipo o cambio de zona), la Zona de Cría quedaba con `breederUids: [ditto]` y `groupId` de la línea anterior mostrando un sprite fantasma de etapa final; además, `willEmptyZoneWithEggs` comprobaba `breeders + queue === 1`, omitiendo el aviso de pérdida de huevos cuando había `[compañero, Ditto]` (`2`).
  - *Solución Definitiva Comprobada:* Centralizar `evictSoloDittoFromBreedingZones(state)` en `src/engine/teamEngine.ts` (evitando ciclos de importación) e invocarlo al finalizar toda retirada real y al cargar partidas (`migrateSpeciesConfigsToFinalStage`), nunca en el paso intermedio de un swap (`replaceBreederInBreedingZone`); y evaluar `willEmptyZoneWithEggs(removingUid)` en `BreedingZoneDetail.tsx` descontando también a Ditto si quedaría solo.



* **Spoilers de estado en animaciones síncronas y desalineación de `♂`/`♀` Unicode en iOS Safari (Paso 88.3):**
  - *Problema:* (1) Al resolver `performSafariAction('throw_ball')` síncronamente en el motor, el toast global `¡X capturado!` y los indicadores reactivos de `CaptureScene` (`Nuevo`, Pokéball roja, `♂`/`♀`/`✓`, `Capt.`) revelaban la captura mientras la Safari Ball aún iba por `1... 2...`; (2) en iOS Safari, el carácter Unicode `♂` (`U+2642`) cae en una fuente de respaldo con línea base hundida y menor tamaño óptico que `♀` (`U+2640`), desalineando la placa de expedición y el indicador `♂ ♀ ¡Pareja!`.
  - *Solución Definitiva Comprobada:* Suprimir el toast global duplicado en `performSafariAction`, congelar una instantánea previa al lanzamiento (`preThrowSnapshot`) en `CaptureScene` mientras `isAnimatingBall === true`, y sustituir los caracteres Unicode `♂`/`♀` por un icono SVG pixel-art simétrico `GenderIcon` (`viewBox="0 0 11 11"`, `shapeRendering="crispEdges"`, `fill="currentColor"`) en `PixelIcons.tsx`.



* **Arenas simétricas `560×420` rotables a `420×560` y caché LRU sin parpadeos en `BattleArenaScene` (Paso 90.0):**
  - *Problema:* Reutilizar un mismo fondo pixel-art de combate en escritorio horizontal (`560×420`) y móvil vertical (`420×560`) sin deformarlo ni generar el doble de assets requiere simetría estricta; además, esperar de forma asíncrona a la descarga del WebP antes de arrancar `requestAnimationFrame` provocaría fotogramas en negro.
  - *Solución Definitiva Comprobada:* Diseñar las arenas cenitales simétricas respecto al centro (sin texto ni orientación forzada), hornearlas en un canvas auxiliar (`backdropRef`) dibujando `560×420` directo en horizontal y rotando `-90°` (`translate(0, 560) + rotate(-π/2)`) en vertical, mantener el estadio procedural como respaldo instantáneo mientras `getOrLoadArenaBackdrop()` pasa a `ready` (y como fallback limpio para `#20 liga` aún pendiente), y excluir `**/arenas/**` del precaché Workbox sirviéndolo con `CacheFirst` (`pkfary-arenas-hgss-v1`).



* **Consumibles en Tienda v2 (`ShopCatalogItem`), reset de Zona de Cría en swaps e inyección dinámica de Ditto endgame (Paso 91.0):**
  - *Problema:* (1) Mezclar un objeto consumible (`menta_naturaleza`) directamente en `BREEDING_SHOP_ITEMS` rompía el tipado `BreedingZoneItemId` en Zonas de Cría y los tests que verifican los 24 sprites PNG de objetos equipables; (2) resetear `useCustomSettings`/`targetNature`/`targetAbility` en `detachPokemonFromAllZonesAndHabitats()` podía borrarlos durante un swap temporal en `replaceBreederInBreedingZone()` si la zona quedaba momentáneamente vacía; (3) añadir Ditto fijo en `RAW_ZONES.speciesIds` de 9 regiones habría roto los tests de especies nativas por región y alterado el conteo regional; y (4) mantener `habitatTilemaps.ts` como fallback provocaba un flash visual del mapa procedural antiguo mientras cargaba el WebP SoulSilver.
  - *Solución Definitiva Comprobada:* (1) Modelar `ShopCatalogItem = BreedingShopItem | ConsumableShopItem` (unión discriminada por `consumable?: false` vs `consumable: true`) con inventario separado `ownedConsumableItems` y SVG pixel-art propio en `ItemIcon`; (2) preservar `useCustomSettings`/`targetNature`/`targetAbility` durante el paso intermedio de `replaceBreederInBreedingZone()` mientras todos los puntos reales de vaciado los limpian a `false`/`null`; (3) inyectar Ditto dinámicamente en `getZoneEncounterPool()` solo cuando `includeWildDitto` (`completedLeagues >= 9`) y `DITTO_ENDGAME_ZONE_IDS` coinciden; y (4) eliminar `habitatTilemaps.ts` y esperar a `backdrop.status === 'ready'` en `HabitatScene.tsx`.



* **Auditoría de `archetype2D` en runtime, evasión de hazards con borde y `TrainingMode` (`'ev'`) (Paso 92.0):**
  - *Problema:* (1) `battleEngine.ts` y `battleAi.ts` leían `move.archetype2D` de `moves.json` directamente cuando `pattern === 'standard'`, por lo que ataques físicos a distancia seguían ejecutándose como `melee_dash` y `'ember'` estaba clasificado en `CONE_BREATH_SLUGS`; (2) el empuje aditivo `pushScale = 0.6 + aiDifficulty * 0.6` de hazards quedaba anulado por el vector de aproximación `1.0` en gimnasios iniciales como Brock y chocaba contra `wallBuffer = 42` cerca de bordes; y (3) al permitir retirar Pokémon de Entrenamiento hacia Zonas de Cría, el tipo literal de `PokemonInstance.trainingMode` es `'ev' | 'level'` (no `'evs'`).
  - *Solución Definitiva Comprobada:* (1) Centralizar `resolveEffectiveArchetype2D(move)` dentro de `battlePatterns.ts` como fuente única de verdad para motor, IA y cooldowns; (2) extraer `computeHazardAvoidanceSteering()` en `battleAi.ts` con salida inmediata prioritaria (independiente de `aiDifficulty`), bonus de escape a lo largo del borde libre junto a paredes (`wallBuffer = 14` durante el escape), evaluación simultánea contra todos los hazards activos y rodeo tangencial preventivo; y (3) unificar en `ConfirmTeamToBreedingModal` tanto el retiro desde Equipo de Combate como desde `location === 'training'` (`detachFromTraining: true`).



* **Movimientos climáticos como `debuff_target` y grafías exactas de habilidades en `species.json` (Paso 93.0):**
  - *Problema:* (1) En `src/data/moves.json`, los 5 movimientos climáticos (`sunny-day`, `rain-dance`, `sandstorm`, `hail`, `snowscape`) venían etiquetados con `archetype2D: 'debuff_target'`, por lo que sin interceptarlos la IA los habría disparado como proyectiles hacia el rival; (2) grafías abreviadas habituales en español (`Absorbe Elec`, `Elec. Estática`) no coinciden con las cadenas oficiales WikiDex ES en `species.json` (`Absorbe Electricidad`, `Electricidad Estática`), lo que habría dejado habilidades muertas en silencio.
  - *Solución Definitiva Comprobada:* Interceptar `getWeatherFromMoveSlug(move.slug)` en `resolveEffectiveArchetype2D()` (`battlePatterns.ts`) devolviendo `'buff_self'` y en `resolveEffectiveStatusSpec()` (`role: 'weather'`, bloqueando spam si ese clima ya está activo); y centralizar `REGISTERED_BATTLE_ABILITIES` en `src/engine/battleAbilities.ts` blindado con un test Vitest que verifica que el 100 % de los nombres existen en `species.json` y `abilityDescriptions.json`.




* **Líneas ramificadas con `groupId` bebé y barrido post-evolución con enlace de abastecimiento 1:1 (Paso 95.0):**
  - *Problema:* (1) Al comprobar `isBabySpecies(sourceZone.groupId)` para filtrar zonas origen elegibles en `canZoneActAsSupplySourceForHabitat()`, las zonas de adultos de líneas ramificadas cuya etapa base es bebé (como *Pikachu* → `groupId = 172` *Pichu*) quedaban bloqueadas erróneamente; y (2) al evolucionar un bebé en el Rancho (`processLevelingAndEvolutionTick`), `zonesToSweep` solo se poblaba cuando `autoRelease || autoReplaceBreeders` estaban activos, dejando sin disparar la transferencia 1:1 cuando ambos toggles estaban apagados.
  - *Solución Definitiva Comprobada:* Validar `!isBabySpecies(sp.id)` sobre cada candidato individual del Rancho en `processBreedingZoneSupplyForSource()` (en lugar de bloquear el `groupId` de la zona origen) e incluir `findSupplyTargetForSource(nextState, habitatId, zoneId) !== null` como condición para añadir la zona a `zonesToSweep` en `evolutionEngine.ts`.

* **Retadores Diarios anti-*save-scumming* y probabilidad total exacta en recompensas condicionadas (Paso 94.0):**
  - *Problema:* (1) Marcar el intento diario como consumido solo al terminar el combate permitiría recargar (`F5`) justo antes de perder para reintentar infinitamente; (2) aplicar un `1 %` de probabilidad de objeto especial sobre una subpoblación Élite del `20 %` habría reducido la tasa real a `0,2 %` (~1 vez cada 500 días).
  - *Solución Definitiva Comprobada:* (1) Transicionar y persistir inmediatamente `dailyChallenge.status = 'in_progress'` al pulsar *Aceptar combate* y cerrar cualquier `'in_progress'` como `'lost'` al arrancar/importar/sincronizar nube (`closeAbandonedDailyChallengeOnBoot`); (2) calibrar `DAILY_ELITE_CHANCE = 0.20` × `DAILY_ELITE_SPECIAL_ITEM_CHANCE = 0.05` = `0.01` (`1 %` total global exacto, exclusivo de retos Élite).


* **Especies de cría cruzada con distinto `baseStageId` o distinto tipo secundario en Zonas de Cría (Paso 95.1):**
  - *Problema:* Aunque el motor de cría ya definía `areSpeciesCrossBreedable` y `canMemberBelongToZoneGroup`, la UI de `BreedingZoneDetail` filtraba candidatos por `baseStageId` (ocultando `Nidoran♂/♀`, `Tauros/Miltank`, `Volbeat/Illumise`, `Rufflet/Vullaby`, `Impidimp/Hatenna`), `assignFamilyToBreedingZone` y sus modales solo buscaban pareja en `getPokemonGroupId(p) === groupId`, `getBreedingTargetsForPokemon` descartaba hábitats de tipo secundario distinto (ej. `Gardevoir` hacia zona ocupada de `Gallade` en *Lucha*) y `findMateSearchInfoForGroup` apuntaba al propio `baseStageId` monogénero en lugar de a la especie contraparte.
  - *Solución Definitiva Comprobada:* Usar `canMemberBelongToZoneGroup(p, zone.groupId)` como fuente única de verdad en `BreedingZoneDetail` y en zonas ocupadas de `getBreedingTargetsForPokemon`, buscar la contraparte cruzada al montar `best_pair` (insertando primero el miembro compatible con el hábitat y acotando `remaining` al `groupId` elegido), resolver `targetBaseId` vía `getCrossSpeciesBreedingPair` en `findMateSearchInfoForGroup`, y habilitar abastecimiento 1:1 en parejas cruzadas solo cuando ambos lados están desbloqueados por región.


* **Offset NDS de IDs en ChirlGold (`#750` Sylveon), desempate atómico de doble KO y `leagueProgress` en tests regionales (Paso 96.0):**
  - *Problema:* (1) En `src/data/species.json`, los IDs a partir de Gen 5 llevan un desplazamiento respecto a la Pokédex Nacional por el hueco interno NDS (`#494–#543`), de modo que Sylveon es `#750` y no `#700`; (2) en `createInitialSaveState()`, `leagueProgress` nace definido como `{ byRegion: {}, activeGauntlet: null }`, por lo que `isRegionUnlocked()` evalúa progreso de Liga (solo Kanto) en lugar del fallback `discoveredSpeciesIds` en tests antiguos que rellenaban toda la Dex; y (3) al aplicar daño de `Explosión` con `applyDamageHit()`, declarar la victoria inmediatamente si caía el último rival impedía resolver el doble KO a favor del rival cuando el atacante también moría en el mismo tick.
  - *Solución Definitiva Comprobada:* (1) Verificar siempre el `id` real en `src/data/species.json` al añadir reglas evolutivas (Sylveon = `750`); (2) en helpers de tests que necesitan todas las regiones abiertas sin poblar Liga (`createRichState`), fijar `leagueProgress: undefined` para activar el fallback de `discoveredSpeciesIds`; y (3) pasar `deferDefenderKo: true` a `applyDamageHit()` durante movimientos `SELF_SACRIFICE_MOVE_SLUGS` para evaluar ambos KOs y el desempate oficial en bloque al final del pulso.



* **Objetos especiales de cría por slot fijo (`slotSpecialItems`) vs. por `uid`, y visibilidad del selector vacío (Paso 97.0):**
  - *Problema:* (1) Vincular objetos equipados por `uid` (`breederSpecialItems[uid]`) provocaba que al retirar un progenitor para poner otro a mano el objeto volviera a la Mochila obligando a re-equiparlo; (2) ocultar el desplegable de objetos de cría cuando `unlockedSpecialItems.length === 0` hacía invisible el nuevo sistema para jugadores que aún no habían comprado objetos especiales de cría.
  - *Solución Definitiva Comprobada:* (1) Modelar `slotSpecialItems: [slotIzq ♂, slotDer ♀]` apoyado en el helper puro compartido `resolveZoneBreederSlots()` (misma lógica para `BreedingZoneDetail`, `breedingEngine` y `shopEngine`), reteniendo el objeto en su slot ante sustituciones o retiradas individuales y devolviéndolo a la Mochila únicamente al vaciar por completo la Zona de Cría; y (2) renderizar siempre el desplegable en ambos slots (ocupados y vacíos) mostrando `Sin objetos` cuando el inventario especial está vacío.
