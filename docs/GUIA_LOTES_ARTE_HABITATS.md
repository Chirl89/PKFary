# Guía Operativa de Lotes de Arte SoulSilver (`18 × 10` Hábitats Progresivos) — PKFary

Documento maestro reutilizable para continuar la generación por lotes de todos los niveles de hábitat (`Nv. 1 → Nv. 10`) en estilo **Pokémon HeartGold / SoulSilver**, maximizando el número de mapas producidos en cada sesión sin bloquear el desarrollo paralelo de otros pasos en Git y gestionando de forma óptima los límites del generador de imágenes (`HTTP 503` y `HTTP 429`).

---

## 1. Regla Oficial `18 × 10` (Referencia: `fuego`)

Todos los 18 hábitats siguen la misma escalera visual de **10 niveles** que `fuego`, exportando siempre el archivo final a **`768×384` WebP** (`10–180 KB`) y ajustando el tamaño lógico del canvas en `src/data/habitatCollisions.ts`:

| Nivel | Sufijo archivo | Canvas lógico | % Área caminable aprox. | Casillas `24×12` objetivo | Carácter visual del mapa |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **Nv. 1** | `<tipo>_lv1.webp` | `384×192` | `~20–30 %` | `40–60` | Rincón minúsculo inicial, bordes muy gruesos (`~65–70 %`), 1 entrada estrecha inferior |
| **Nv. 2** | `<tipo>_lv2.webp` | `416×208` | `~30–35 %` | `65–90` | Claro pequeño recién despejado, bordes aún densos, 1–2 detalles temáticos |
| **Nv. 3** | `<tipo>_lv3.webp` | `448×224` | `~35–42 %` | `90–110` | Terraza/pradera intermedia, sendero corto y pequeña plaza o estanque |
| **Nv. 4** | `<tipo>_lv4.webp` *(o `_t1` en fuego/planta)* | `512×256` | `~42–48 %` | `105–125` | Explanada abierta con 2 zonas diferenciadas (hierba alta / terreno / agua) |
| **Nv. 5** | `<tipo>_lv5.webp` | `544×272` | `~48–54 %` | `120–140` | Paso amplio con caminos pavimentados, puentes cortos o estructuras rústicas |
| **Nv. 6** | `<tipo>_lv6.webp` | `576×288` | `~54–60 %` | `130–150` | Plaza/ruta consolidada con puntos de interés simétricos y cercados finos |
| **Nv. 7** | `<tipo>.webp` *(base ya hecha `18/18`)* | `640×320` | `~55–68 %` | `135–175` | Mapa base clásico SoulSilver (`18/18` ya integrados en `main`) |
| **Nv. 8** | `<tipo>_lv8.webp` | `672×336` | `~65–72 %` | `155–185` | Cruce/meseta extensa con bordes estrechos y elementos monumentales |
| **Nv. 9** | `<tipo>_lv9.webp` | `704×352` | `~72–78 %` | `175–200` | Complejo/puentes panorámicos con gran espacio abierto y arquitectura icónica |
| **Nv. 10** | `<tipo>_lv10.webp` | `768×384` | `~78–86 %` | `195–225` | Santuario definitivo del bioma: máximo espacio caminable, detalles épicos en perímetro |

> **Invariante obligatoria en tests (`tests/data/habitatAssets.test.ts`):**
> El número de casillas caminables debe crecer de forma **estrictamente monótona** (`lv1 < lv2 < lv3 < lv4 < lv5 < lv6 < base(lv7) < lv8 < lv9 < lv10`) y formar **una única componente conexa (BFS)** con al menos `40` casillas en `Nv. 1`.

---

## 2. Estado de la Matriz `18 × 10` (al cierre de `v0.77.0`)

* **Completado al 100 %:** `fuego` (`10/10`), **ronda `Nv. 1` (`18/18`)**, mapas base `Nv. 7` (`18/18`) y Zonas de Cría `480×160` (`18/18`).
* **Ronda `Nv. 2` (`8/18` integrados en `main`):**
  * **Hechos (`8`):** `fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`.
  * **Pendientes (`10`):** `roca`, `electrico`, `lucha`, `psiquico`, `hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`.
* **Rondas siguientes (hacer el máximo de mapas posibles en cada sesión, siguiendo siempre el orden de nivel):**
  1. Cerrar **`Nv. 2`** (`10` restantes: `roca`, `electrico`, `lucha`, `psiquico`, `hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`).
  2. **Ronda `Nv. 3`** (`17` pendientes — todos salvo `fuego`).
  3. **Ronda `Nv. 4`** (`16` pendientes — todos salvo `fuego` y `planta`).
  4. **Ronda `Nv. 5`** (`17` pendientes).
  5. **Ronda `Nv. 6`** (`17` pendientes).
  6. **Ronda `Nv. 8`** (`17` pendientes).
  7. **Ronda `Nv. 9`** (`17` pendientes).
  8. **Ronda `Nv. 10`** (`17` pendientes).

---

## 3. Protocolo Autónomo de Generación (Máximo por Sesión + Cero Conflictos Git)

Este flujo permite producir **el máximo número de mapas posibles en cada sesión** en una conversación dedicada mientras se programan otros pasos de PKFary en chats paralelos sin colisiones de ramas ni de OneDrive.

### Fase A — Generación Solo-Artefactos (sin tocar Git ni el repo)
1. **Regla de oro:** Durante la fase de generación **NO se crea rama, NO se edita ningún archivo del workspace y NO se ejecuta `git checkout`**. Las imágenes se guardan únicamente en la carpeta de artefactos de la conversación.
2. **Inspección previa:** Leer los mapas base (`public/habitats/<tipo>.webp`, resolución `low`) y el nivel inmediatamente anterior del lote antes de empezar para calcar paleta, árboles, suelos, vallas y asegurar la progresión visual.
3. **Generación estricta 1 a 1 encadenada (máximo por sesión):**
   * Invocar `image-generator` **de uno en uno** (nunca en paralelo).
   * Incluir siempre: `Make ONLY ONE generation call (do NOT retry or make a second edit call).`
   * Inspeccionar visualmente cada imagen recién generada (`read_file` con `MediaResolution: "low"`) en paralelo con la generación del siguiente mapa de la cola.
   * Si se cierra un nivel (ej. los 4 últimos de `Nv. 1`) y aún queda cuota en la sesión, **continuar inmediatamente con los primeros mapas del siguiente nivel (`Nv. 2`)** para aprovechar la sesión al máximo.
4. **Política ante errores del servidor:**
   * **Si devuelve `HTTP 503` (sin capacidad temporal):** cortar esa ronda al instante sin reintentar y programar un temporizador único de **15 minutos** (`900 s`) para reintentar automáticamente.
   * **Si devuelve `HTTP 429` (`RESOURCE_EXHAUSTED`):** leer el tiempo exacto de renovación devuelto por el servidor (p. ej. `19m57s` o `3h2m52s`), cancelar cualquier temporizador previo y programar un **único temporizador** (`DurationSeconds` + pequeño margen de `30–70 s`) para reanudar automáticamente al renovarse la cuota **sin ningún reintento intermedio** (salvo que Carlos indique `"para"` para integrar lo ya generado).

### Fase B — Integración Controlada en Rama Propia (cuando el repo esté libre en `main`)
Solo tras el `"procede"` o `"finaliza el paso"` de Carlos (con `main` libre):
1. Crear rama aislada (`git checkout -b paso-XX`).
2. **Recorte y compresión con `py` (Pillow):**
   * Convertir cada render `16:9` a **`768×384` WebP** (`quality=88`, `method=6`) recortando el sobrante vertical con **`crop_top ≈ 54 %`** para preservar la entrada inferior.
   * Guardar en `public/habitats/<tipo>_lv<N>.webp` verificando `10 KB < tamaño < 180 KB` y dimensiones exactas `768×384`.
3. **Calibración visual `24×12`:**
   * Generar en `scratch/grids/` una copia de cada WebP con rejilla `24×12` etiquetada `(c,r)`.
   * Inspeccionar cada rejilla (`read_file` `medium`) y trazar la máscara exacta (`'1'` caminable, `'0'` sólido) evitando solapes con acantilados, agua, vallas o troncos.
4. **Registro y tests:**
   * Añadir las máscaras y entradas en `ILLUSTRATED_LEVEL_VARIANTS` dentro de `src/data/habitatCollisions.ts` con `minLevel: N, maxLevel: N`, `canvasWidth/canvasHeight` de la tabla de la Sección 1 y nombre propio en español.
   * Actualizar `tests/data/habitatAssets.test.ts` (resolución de variantes, progresión estricta `lv(N-1) < lv(N) < base` y `getHabitatDisplayName`).
   * Si algún archivo WebP ya existente se reemplaza, incrementar `HABITAT_BACKDROP_VERSION` en `src/utils/sprites.ts` para invalidar caché PWA en iOS.
5. **Sanity check obligatorio:** `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
6. Con `"paso finalizado"`, merge `--no-ff` a `main`, eliminar rama local, actualizar `docs/GUIA_LOTES_ARTE_HABITATS.md` (Sección 2), `PLAN_DE_ACCION.md`, `AVANCES.md`, `LECCIONES_APRENDIDAS.md` y `VERSION`.

---

## 4. Plantilla Reutilizable de Prompt SoulSilver (por Nivel)

```text
Generate a single 16:9 widescreen top-down 2D pixel-art RPG map in the exact style of Nintendo DS Pokémon HeartGold / SoulSilver (Gen 4 overworld tileset, crisp 16x16 tile grid, clean pixel art, <PALETTE_MOOD>).

Subject: A <SCALE_ADJECTIVE> level-<N> <BIOME_SUBJECT> habitat ("<SPANISH_NAME>" / <TYPE> type) designed to feel <SIZE_FEEL>.
Layout:
- Impassable perimeter borders taking up ~<BORDER_PCT>% of the frame: <BIOME_BORDERS> tightly enclosing the <BORDER_SIDES>.
- In the center of the map, a <WALKABLE_SIZE> walkable area (~<WALKABLE_PCT>% of total canvas): <BIOME_CENTER_DETAILS>.
- <ENTRANCE_DESCRIPTION> leading in from the bottom-center edge into the central area.

Strict rules:
- Pure overhead orthogonal 2D RPG map (strictly top-down Pokémon DS perspective, NO isometric tilt, NO 3D perspective).
- ZERO characters, ZERO Pokémon, ZERO humans, ZERO text, ZERO UI, ZERO wooden signposts, ZERO borders or black bars (fill the entire 16:9 canvas edge-to-edge with tiles).
- Crisp pixel-art tileset matching Pokémon SoulSilver's <BIOME_REFERENCE_PALETTE>.

Name the output `<tipo>_lv<N>` and return the saved file path. Make ONLY ONE generation call (do NOT retry or make a second edit call).
```

### Parámetros de Escala por Nivel

* **Nv. 1:** `VERY SMALL, COMPACT` | borders `~65 %` | walkable `~35 %` | *tiny and starter-sized*.
* **Nv. 2:** `SMALL, COZY` | borders `~58 %` | walkable `~42 %` | *slightly larger than a starter pocket, newly expanded clearing*.
* **Nv. 3:** `COMPACT-TO-MEDIUM` | borders `~50 %` | walkable `~50 %` | *established terrace with a short path and small landmark*.
* **Nv. 4:** `MEDIUM` | borders `~44 %` | walkable `~56 %` | *open esplanade with two distinct natural zones*.
* **Nv. 5:** `MEDIUM-LARGE` | borders `~38 %` | walkable `~62 %` | *broad route with paved stone/wooden walkways or small bridges*.
* **Nv. 6:** `SPACIOUS` | borders `~32 %` | walkable `~68 %` | *well-developed plaza/meadow with refined fences and symmetrical landmarks*.
* **Nv. 8:** `LARGE, EXPANSIVE` | borders `~24 %` | walkable `~76 %` | *wide crossroads/plateau with narrow ornate borders*.
* **Nv. 9:** `GRAND, PANORAMIC` | borders `~18 %` | walkable `~82 %` | *monumental bridges/terraces overlooking dramatic biome scenery*.
* **Nv. 10:** `VAST, LEGENDARY SANCTUARY` | borders `~14 %` | walkable `~86 %` | *ultimate sanctuary of the biome with maximum open space and iconic perimeter architecture*.

---

## 5. Prompt de Arranque Rápido para Nuevas Sesiones de Arte

> *"Continúa la cola de arte de hábitats progresivos siguiendo `docs/GUIA_LOTES_ARTE_HABITATS.md`. Genera el máximo de mapas posibles en esta sesión en modo solo-artefactos (sin tocar Git ni el workspace), 1 a 1 con una sola llamada por mapa, cron cada 15 min ante `HTTP 503` y parón limpio ante `HTTP 429`. Empieza por los pendientes de la Sección 2."*
