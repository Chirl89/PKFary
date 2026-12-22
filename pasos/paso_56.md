# Paso 56.0 — Sprites de Combate ChirlGold y Escena de Captura Safari HeartGold

* **Estado:** Implementado y congelado (`v0.57.0` en `main`)
* **Rama:** `paso-56` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media (decodificación binaria NDS `a/0/0/4` + `a/0/1/8`, rediseño completo estilo doble pantalla Nintendo DS HeartGold y máquina de estados de animación de Safari Ball desacoplada del guardado del motor)
* **Modelo de IA Utilizado:** **Gemini 4 Neon / Claude Sonnet 5.5**

---

## Resumen de lo Implementado

1. **Extracción de `1.052/1.052` sprites frontales de combate y Safari Ball (`scripts/extract-battle-sprites.py`):**
   - Extraídos `public/battle/<id>.png` y `public/battle/shiny/<id>.png` (`160×80` PNG = 2 frames de `80×80`, `5,34 MB` totales, sin diferencia de género) desde `a/0/0/4` (`pokegra`) de `Pokemon ChirlGold.nds`, con desencriptado LCG Gen 4, fallback automático a `base + 2` en especies 100 % hembra y validación visual de las `27/27` formas regionales (`#10020 Basculin Raya Blanca` en slot `1198`).
   - Extraído `public/battle/safari_ball.png` (`24×24` PNG) desde `a/0/1/8` (`ítem #5`).
2. **Componente `BattlePokemonSprite` y caché PWA (`src/components/BattlePokemonSprite.tsx`, `src/utils/sprites.ts`, `vite.config.ts`):**
   - Renderizado a escala entera exacta `2×` (`160×160` px) con `image-rendering: pixelated`, ciclo continuo de 2 frames estilo combate HGSS y fallback automático a `PokemonSprite`.
   - Excluido `**/battle/**` del precaché inicial Workbox y añadida regla `CacheFirst` (`pkfary-battle-hgss-v1`, `maxEntries: 2500`).
3. **Escena de Captura Safari estilo Pokémon HeartGold (`src/components/CaptureScene.tsx`, `src/components/PixelIcons.tsx`, `src/index.css`):**
   - Arena de combate superior con horizonte pixel-art por bioma, placa de combate `.hgss-battle-plate` (barras integradas de *Captura %* y *Huida %*), plataformas ovaladas, cuadro de diálogo oficial `.hgss-window` y panel táctil inferior Nintendo DS `.hgss-touch-tray` con 4 botones `.hgss-touch-btn` e iconos pixel-art propios (`BaitIcon`, `MudIcon`, `RunBootIcon`).
   - Secuencia completa de Safari Ball (persistiendo el resultado en el motor al instante): arco parabólico → apertura en 2 mitades (`OpenSafariBall`) + haz rojo/blanco y absorción del Pokémon → 3 botes amortiguados → 1–3 sacudidas pausadas (`1... 2... 3...`) → *clic* + 3 estrellitas doradas o apertura + salida del Pokémon, con toque para saltar al instante y animaciones de Cebo/Lodo.
4. **Tests (`tests/data/battleSprites.test.ts`):**
   - Verificación automática de `1.052/1.052` PNGs normal/shiny `160×80`, `safari_ball.png` `24×24` y helpers de URL (`139/139` tests en Vitest, `eslint` 0/0, `tsc -b && vite build` PWA 77 entradas).
