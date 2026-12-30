# Paso 78.0 — Reorganización de Navegación (`PC` en Header, `Mundo`, `Equipo`), `⭐ Favoritos` y Rebalanceo de XP en Cría

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-78` (desde `main` `v0.78.0`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (reorganización de navegación responsive iOS/PC, nueva vista `Equipo` + `Mundo`, gestión de `⭐ Favoritos` y ajuste de constantes de XP en motor)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.78.0` (`main`, `eslint` 0/0, `vitest` 21 suites / 165 tests, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Este paso inaugura el arco de **Equipo + Entrenamiento + Combate Arena 2D (estilo Poke2D Arena) + Liga Regional (Pasos 78.0 → 82.0)** preparando la estructura de navegación, el gestor de equipo y favoritos, y el rebalanceo de XP en Cría.

### Objetivos del Paso 78.0
1. **Reorganización de Navegación Multiplataforma (iOS Safari PWA + Gamepad + PC):**
   - **Header superior derecho (`SafariHeader.tsx`):** añadir un icono pequeño de **`PC`** entre `Zonas de Cría` y `Reporte de Visitantes` (`[Cría] [PC] [Visitantes] [Ajustes]`), manteniendo la vista de `PC` + `SafariDex` accesible a 1 toque y garantizando que en móvil `375 px` la barra superior siga en **1 sola línea** sin desbordar el HUD (`₽ | PE | ♥`).
   - **Barra inferior / principal (`NavBar.tsx`, `src/input/types.ts`, `App.tsx`):** 4 pestañas limpias:
     1. **`Hábitats`**
     2. **`Mundo`** — con 2 subpestañas internas: **`Explorar`** (actual `ExpeditionView`) y **`Combatir`** (placeholder HGSS preparado para Gimnasios/Alto Mando de los Pasos 81–82).
     3. **`Equipo`** — nueva vista principal con subpestañas/bloques para:
        - **Equipo de Combate** (hasta 6 Pokémon seleccionados desde Pokémon protegidos, con ordenación/relevo de posiciones `1..6` y visualización de vida/estado).
        - **Zona de Entrenamiento** (espacio/placeholder preparado para el Paso 80).
     4. **`Tienda`**
2. **Sistema de `⭐ Favoritos` y protección de Equipo (`saveVersion: 2` retrocompatible):**
   - Añadir `isFavorite?: boolean` en `PokemonInstance` y `battleTeamUids?: string[]` en `SaveState` (campos opcionales, 100 % compatibles con `saveVersion: 2` y sincronización Firebase).
   - Toggle `⭐ Favorito` accesible en ficha del PC, tarjetas de Zona de Cría y vista `Equipo`.
   - Filtro rápido **`⭐ Favoritos`** en PC y selector de Equipo.
   - Bloquear la suelta/envío a hábitat y la autosuelta/envío masivo para cualquier Pokémon marcado como `⭐ Favorito` o integrante del `battleTeamUids` (con aviso claro si se intenta mover manualmente).
3. **Rebalanceo de XP en Zona de Cría (`src/engine/constants.ts`, `src/engine/evolutionEngine.ts`):**
   - Reducir drásticamente la ganancia de XP en Zona de Cría / Rancho (`BREEDING_XP_RATE_FACTOR`, p. ej. `0.1` — confirmar cifra exacta con Carlos antes de `"procede"`), reservando la velocidad actual `1×` para la Zona de Entrenamiento (Paso 80).
   - Los 19 Pokémon bebé siguen intactos evolucionando por tiempo (`babyGrowthProgress`), sin verse afectados por el recorte de XP.
4. **Tests y Verificación:**
   - Actualizar tests afectados por el nuevo `BREEDING_XP_RATE_FACTOR` y añadir tests Vitest para `⭐ Favoritos`, `battleTeamUids` (máx. 6, bloqueo de suelta a hábitat / autosuelta / envío masivo) y navegación.
   - Validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

### Decisiones de Diseño Cerradas con Carlos (pre-`procede`)
1. **Rebalanceo de XP (`0,1×` en todo fuera de Entrenamiento):**
   - `BREEDING_XP_RATE_FACTOR = 0.1` (padres y Rancho) y `HABITAT_XP_RATE_FACTOR = 0.1` (hábitats), manteniendo `PC_XP_RATE_FACTOR = 0` y los 19 Pokémon bebé intactos (`babyGrowthProgress`). La velocidad `1×` queda reservada para la Zona de Entrenamiento del Paso 80.
   - `autoReleaseFinalStageOnly` se conserva sin cambios de momento (en el Paso 80 se diseñará su integración con la Zona de Entrenamiento).
2. **Icono de Favoritos (`❤️` / `FavoriteHeartIcon`):**
   - Usar un icono pixel-art de corazón para **Favoritos** en lugar de `⭐`, evitando cualquier colisión visual con `⭐ Perfecto` (`6×31 IVs`).
3. **Header móvil (`SafariHeader.tsx`):**
   - Confirmado mediante captura en iOS que hay holgura suficiente: los 4 botones de la derecha (`[Cría] [PC] [Visitantes] [Ajustes]`) mantienen su tamaño táctil completo `min-h-10 min-w-10` (`40×40 px`) sin recortes.
4. **Equipo de Combate (`battleTeamUids`):**
   - Cualquier Pokémon en ubicación protegida (`pc`, `breeding`, `evaluation` y futuro `training`) puede asignarse al Equipo (máx. 6) **sin sacarlo de su Zona de Cría/PC**. Los Pokémon en Equipo o marcados como Favorito quedan bloqueados contra envío/suelta a `habitat` (manual, `autoRelease` y envío masivo); si `autoReplaceBreeders` los desplaza, se mueven a `pc`.

### Reglas de Gobierno
- Respetar el protocolo `"procede"`: plan cerrado y listo en espera de autorización explícita de Carlos para crear rama `paso-78` e implementar.
