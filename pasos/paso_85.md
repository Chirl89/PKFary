# Paso 85.0 — Expediciones Vivas: Probabilidades Reales, Eventos de Ruta y Escena/Botones HGSS

* **Estado:** Implementado y congelado en `v0.86.0` (fusionado en `main`)
* **Rama prevista:** `paso-85` (desde `main` `v0.85.1`)
* **Nivel de Complejidad:** Media-Alta (script ETL `captureRate` PokéAPI para 1.052 especies, rebalanceo de fórmulas de captura/huida/aparición en `src/engine/expeditionEngine.ts` sin afectar a los visitantes del Safari, sistema de 5 eventos de encuentro en ruta, corrección visual del cuadrado/re-entrada y rediseño fiel de la pantalla táctil de botones HGSS en `src/components/CaptureScene.tsx` + `src/index.css`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (UI/CSS/animaciones HGSS, componentes táctiles y coordinación con el motor puro `expeditionEngine.ts`).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.85.1` (`main`, `eslint` 0/0, `vitest` 26 suites / 193 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* El sistema actual de expediciones y captura vive en:
  - Catálogo de 72 zonas (14 arquetipos `ExpeditionZoneIconId`): `src/data/expeditions.ts`.
  - Motor puro de expediciones: `src/engine/expeditionEngine.ts` (+ `tests/engine/expeditionEngine.test.ts`).
  - Constantes compartidas: `src/engine/constants.ts` (ojo: `economyEngine.ts` usa `BASE_CATCH_BY_TIER` y `BASE_FLEE_BY_RARITY` para visitantes del Safari; NO romper el equilibrio de visitantes).
  - Modal de detalle de zona: `src/components/ExpeditionDetailModal.tsx`.
  - Escena de captura: `src/components/CaptureScene.tsx`, `src/components/BattlePokemonSprite.tsx` y animaciones `.hgss-*` en `src/index.css`.
* Problemas diagnosticados que este paso debe resolver por completo:
  1. `calculateCaptureChance()` usa `BASE_CATCH_BY_TIER[species.growthTier]` (etapa base, no línea ni ratio real), haciendo que casi todos los Pokémon de una zona muestren el mismo `56 %` o `44 %` clonado; la huida solo tiene 4 números fijos sin distinguir velocidad/personalidad; y los pesos de aparición (`48/28/15/9`) hacen poco perceptible la rareza real.
  2. Los 6 encuentros de cada expedición se sienten idénticos y repetitivos.
  3. En `CaptureScene.tsx`, el sprite `BattlePokemonSprite` (`160×160`) entra como un bloque rectangular deslizante (`hgss-wild-enter`) sobre un óvalo CSS plano sin sombra de contacto, y el `key` del contenedor re-dispara `hgss-wild-enter` al volver de `breakout` a `rest`.
  4. Los 4 botones inferiores (`grid-cols-2`) se ven genéricos y planos y no replican la jerarquía ni la estética real de la pantalla táctil Safari de Pokémon HeartGold/SoulSilver (NDS).
  5. *(Nota: los 14 fondos pixel-art SoulSilver de expediciones van en el **Paso 87.0**, tras el Paso 86.0 de Combate 2D, para agrupar los 3 lotes de Image Generator seguidos).*

### Objetivos del Paso 85.0
1. **Probabilidades Reales y Diferenciadas por Especie (`scripts/`, `src/data/species.json`, `src/engine/expeditionEngine.ts`):**
   - Añadir el campo `captureRate` (`3..255`, oficial de PokéAPI) a las `1.052` especies en `src/data/species.json` mediante script ETL reproducible (y tiparlo en `Species` en `src/types/index.ts`).
   - Implementar en `expeditionEngine.ts` una curva de captura propia de expediciones basada en `species.captureRate` (ej. Caterpie `255` → ~`78 %`, Pikachu `190` → ~`56 %`, iniciales `45` → ~`26 %`, pseudo/raros `45` → ~`20–24 %`, Legendarios `3` → ~`7–10 %`), **sin alterar `BASE_CATCH_BY_TIER` / `BASE_FLEE_BY_RARITY` que usa `economyEngine.ts` para los visitantes**.
   - Diferenciar `calculateFleeChance()` combinando **Velocidad base (`species.stats.spe`)** + rareza (especies rápidas/huidizas como Abra, Ralts o Eevee escapan notablemente más que Geodude, Metapod o Slowpoke).
   - Afinar los pesos de aparición en `src/data/expeditions.ts` (`Común / Poco común / Raro / Especial / Legendario`) para que los encuentros raros se perciban de verdad, y mostrar la probabilidad aproximada de aparición por cubeta en `ExpeditionDetailModal.tsx`.
2. **Eventos de Encuentro en Ruta (`src/engine/expeditionEngine.ts` + `CaptureScene.tsx`):**
   - Añadir un campo opcional `routeEvent?: EncounterRouteEvent` en `WildEncounter` (efímero en RAM, `0` impacto en `saveVersion: 2`) sorteado con `rng` inyectable (~60 % encuentro normal, ~40 % evento de ruta) con badge diegético, mensaje narrativo propio y efecto mecánico real:
     - `shining_grass` (**Hierba brillante**): `1–2` IVs garantizados en `31` y suelo de IVs alto + destello dorado al entrar.
     - `distracted` (**Distraído**): arranca con `catchStage: +1` y `fleeStage: -1`.
     - `rare_track` (**Rastro raro**): empuja el sorteo hacia una cubeta de mayor rareza disponible en la zona.
     - `agitated` (**Agitado / Fuerte**): nivel `+2..+4` sobre el rango y mejores IVs medios, a cambio de `fleeStage: +1`.
     - `swarm_glint` (**Brisa de manada**, poco frecuente): bono `×2` de probabilidad Shiny en ese encuentro.
3. **Corrección del Cuadrado Falso y Escena Viva (`CaptureScene.tsx`, `BattlePokemonSprite.tsx`, `src/index.css`):**
   - Corregir el `key` del Pokémon para que **nunca** re-dispare la animación de entrada tras romper la Safari Ball (`breakout` → `rest`).
   - Eliminar el aspecto de recorte cuadrado al entrar: sustituir la entrada deslizante artificial por aparición HGSS limpia con sombra elíptica de contacto bajo los pies del Pokémon, efecto breve de hierba/polvo/destello acorde al bioma y verificación de transparencia limpia en los sprites.
   - Añadir partículas ambientales ligeras por arquetipo de bioma (hojas, brasas, nieve, burbujas, esporas, chispas, arena, polvo estelar) con **0 uso de `shadowBlur`** para mantener 60 fps en iOS.
   - Añadir anillo de estrellas Shiny al aparecer un Pokémon variocolor y reacciones expresivas claras al lanzar Cebo (corazones/notas) y Lodo (salpicadura + icono de enfado).
   - Mostrar presencia coherente de las Safari Balls y arco de lanzamiento también en móvil (`< sm`).
4. **Rediseño Fiel de los Botones Táctiles estilo Pokémon HeartGold / SoulSilver (`CaptureScene.tsx`, `src/index.css`):**
   - Reemplazar la cuadrícula `2×2` genérica por la jerarquía fiel de pantalla inferior táctil NDS HGSS:
     - Bandeja táctil oscura con textura de rejilla sutil estilo Nintendo DS.
     - **Botón protagonista grande superior a ancho completo:** **`LANZAR SAFARI BALL`** con marco biselado grueso HGSS (borde negro `#12161c`, filete superior brillante, sombra inferior dura, marca de agua de Pokéball estilizada de fondo), mostrando `%` de captura y Balls restantes.
     - **Fila inferior de 3 botones táctiles HGSS (`CEBO`, `LODO`, `HUIR`)** con esquinas biseladas, paletas fieles HGSS (ámbar/dorado, terracota y azul acero), iconos pixel-art nítidos y hundimiento táctil real (`active:translate-y-[2px]`), con áreas táctiles `≥ 44×44px` en iOS y navegación completa con Gamepad ROG Ally X.
5. **Cobertura Vitest (`tests/engine/expeditionEngine.test.ts`):**
   - Validar diferenciación real de captura por `captureRate` (Caterpie > Pikachu > Bulbasaur > Legendario), diferenciación de huida por velocidad, determinismo de los 5 eventos de ruta y que los tests de `economyEngine.test.ts` (visitantes) sigan pasando sin alteraciones.

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar visualmente en PC y móvil `390×844` una expedición completa (entrada del Pokémon, ruptura de Ball sin re-entrada, eventos de ruta, partículas y botones HGSS).
