# Guía Operativa de Lotes de Arte SoulSilver (20 Arenas Temáticas de Combate) — PKFary

Documento maestro reutilizable para generar las **20 arenas pixel-art de combate** (`18` tipos de Gimnasio + `ruta` + `liga`) en estilo **Pokémon HeartGold / SoulSilver**, ejecutando la generación en paralelo en modo solo-artefactos sin interferir con ramas Git activas y gestionando de forma óptima `HTTP 503` y `HTTP 429`.

---

## 1. Especificación Técnica de las Arenas (Paso 86.0)

* **Destino final en Fase B:** `public/arenas/<id>.webp` (`20` archivos).
* **Formato final:** **`560×420` WebP** (relación exacta **`4:3`**, `quality=88`, `method=6`, objetivo `15–140 KB` por archivo).
* **Sin máscara de colisión:** A diferencia de los hábitats, la arena lógica de `BattleArenaScene` (`560×420` horizontal / `420×560` vertical rotada) es un rectángulo despejado con un margen perimetral de seguridad (`~14–18 %` por lado).
* **Regla visual crítica:**
  - Perspectiva **estrictamente cenital / top-down ortogonal** estilo Pokémon HeartGold/SoulSilver (Gen 4 DS).
  - **Centro 100 % limpio y despejado (`~68–72 %` del área):** suelo de arena de combate con marcas sutiles de campo (línea central, círculo central o losetas de estadio Pokémon) y contraste medio-oscuro/equilibrado para que los sprites de combate, barras de vida y VFX brillantes se lean con máxima nitidez.
  - **Perímetro exterior temático (`~14–16 %` por borde):** arquitectura, muros, antorchas, estanques, cristales, cables, estatuas o gradas propias del tipo de Gimnasio.
  - **Diseño simétrico respecto al centro** (sin texto, sin carteles, sin marcadores de "arriba/abajo" obligatorios) para que luzca igual de bien en horizontal (`560×420`) en PC y al proyectarse en vertical (`420×560`) en móvil.

---

## 2. Catálogo Completo de las 20 Arenas (`19/20` integradas, `1/20` pendiente)

| # | Archivo (`<id>`) | Temática / Uso | Perímetro y Suelo Sugerido | Estado |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `roca` | Gimnasio Roca | Suelo de arena compacta y losas de arenisca clara con línea de estadio; perímetro de pilares de roca tallada, fósiles incrustados y cantos rodados | integrada (`560×420`) |
| 2 | `agua` | Gimnasio Agua | Plataforma central de baldosas celestes/turquesa secas con círculo de estadio; perímetro de piscina cristalina, pasarelas y chorros de agua | integrada (`560×420`) |
| 3 | `electrico` | Gimnasio Eléctrico | Suelo metálico azul-grafito con líneas amarillas de circuito y círculo central; perímetro de bobinas Tesla, cables de cobre y generadores | integrada (`560×420`) |
| 4 | `planta` | Gimnasio Planta | Suelo de césped corto cuidado y tierra batida con marcas blancas de estadio; perímetro de setos floridos, invernadero de cristal y árboles frondosos | integrada (`560×420`) |
| 5 | `veneno` | Gimnasio Veneno | Suelo de baldosa pizarra morado oscuro con marcas violeta; perímetro de estanques tóxicos burbujeantes, tuberías ninja y linternas púrpuras | integrada (`560×420`) |
| 6 | `psiquico` | Gimnasio Psíquico | Suelo liso índigo/lavanda con patrón geométrico arcano sutil y círculo central; perímetro de baldosas flotantes, cristales magenta y pilares místicos | integrada (`560×420`) |
| 7 | `fuego` | Gimnasio Fuego | Suelo de piedra basáltica oscura con marcas ocres/doradas de combate; perímetro de canales de magma brillante, braseros y rejas de hierro forjado | integrada (`560×420`) |
| 8 | `tierra` | Gimnasio Tierra | Suelo de tierra rojiza y arcilla apisonada con círculo de batalla; perímetro de muros de cañón estratificado, taladros/pilares de piedra y dunas | integrada (`560×420`) |
| 9 | `bicho` | Gimnasio Bicho | Suelo de madera clara y musgo de invernadero con líneas de arena; perímetro de troncos gigantes, telarañas en esquinas, hojas y faroles de jardín | integrada (`560×420`) |
| 10 | `volador` | Gimnasio Volador | Plataforma elevada de piedra blanca y celeste con líneas de viento; perímetro de barandillas de templo aéreo, nubes suaves y pilares alados | integrada (`560×420`) |
| 11 | `normal` | Gimnasio Normal | Suelo clásico de gimnasio Pokémon de madera pulida / moqueta crema con líneas rojas/blancas de estadio; perímetro de gradas limpias, focos y columnas | integrada (`560×420`) |
| 12 | `lucha` | Gimnasio Lucha | Tatami de dojo tradicional ocre/madera con círculo central rojo; perímetro de paredes shoji, sacos de entrenamiento, esterillas y antorchas de dojo | integrada (`560×420`) |
| 13 | `hielo` | Gimnasio Hielo | Pista de hielo azul pálido con agarre/escarcha y círculo blanco nítido; perímetro de columnas de cristal helado, nieve acumulada y arcos glaciales | integrada (`560×420`) |
| 14 | `fantasma` | Gimnasio Fantasma | Suelo de madera antigua oscura y alfombra púrpura desgastada; perímetro de candelabros con fuego fatuo azulado, rejas góticas y niebla suave | integrada (`560×420`) |
| 15 | `siniestro` | Gimnasio Siniestro | Suelo de adoquín negro/grafito con líneas carmesí sutiles; perímetro de focos nocturnos, cadenas metálicas, muros urbanos oscuros y neón tenue | integrada (`560×420`) |
| 16 | `acero` | Gimnasio Acero | Suelo de planchas de acero cepillado con remaches y líneas azules/doradas; perímetro de engranajes gigantes, vigas industriales y chispas de forja | integrada (`560×420`) |
| 17 | `hada` | Gimnasio Hada | Suelo de mármol pastel rosado/crema con círculo estrellado suave; perímetro de arcos de flores luminosas, cristales rosas y setas brillantes | integrada (`560×420`) |
| 18 | `dragon` | Gimnasio Dragón | Suelo de piedra ceremonial gris-azulada con emblema central dracónico sutil; perímetro de estatuas de dragón, pilares dorados y braseros azules | integrada (`560×420`) |
| 19 | `ruta` | Rutas y Combates Exteriores | Claro natural de hierba corta y tierra batida en el centro (sin obstáculos); perímetro de árboles SoulSilver, flores silvestres, vallas de madera y rocas | integrada (`560×420`) |
| 20 | `liga` | Alto Mando y Campeón | Suelo majestuoso de mármol oscuro y alfombra real roja/dorada con círculo de campeonato; perímetro de columnas monumentales, antorchas doradas y vitrales | pendiente *(fallback procedural activo)* |

---

## 3. Protocolo Autónomo de Generación (Máximo por Sesión + Cero Conflictos Git)

### Fase A — Generación Solo-Artefactos (sin tocar Git ni el workspace)
1. **Regla de oro:** Durante la Fase A **NO se crea rama, NO se edita ningún archivo del workspace y NO se ejecuta `git checkout`**. Las imágenes se guardan exclusivamente en la carpeta de artefactos de la conversación.
2. **Generación estricta 1 a 1 encadenada (orden `#1 → #20`):**
   * Invocar `image-generator` **de uno en uno** (nunca en paralelo).
   * Incluir siempre: `Make ONLY ONE generation call (do NOT retry or make a second edit call).`
   * Inspeccionar visualmente cada imagen recién generada (`read_file` con `MediaResolution: "low"`) en paralelo con la generación de la siguiente arena.
   * Verificar que el centro esté 100 % despejado, sin Pokémon, sin personas, sin texto y sin perspectiva 3D/isométrica.
3. **Política ante errores del servidor:**
   * **Si devuelve `HTTP 503` (sin capacidad temporal):** cortar esa ronda al instante sin reintentar y programar un temporizador único de **`15` minutos (`900 s`)** para reanudar automáticamente.
   * **Si devuelve `HTTP 429` (`RESOURCE_EXHAUSTED`):** leer el tiempo exacto de renovación devuelto por el servidor, cancelar cualquier temporizador previo y programar un **único temporizador** (`DurationSeconds` exacto + margen de `30–70 s`) para reanudar automáticamente **sin ningún reintento intermedio** (salvo que Carlos escriba `"para"`).

### Fase B — Integración en `paso-86` (cuando `main` esté libre y Carlos diga `"procede"`)
1. Crear rama `git checkout -b paso-86`.
2. Recortar y comprimir cada render a **`560×420` WebP** (`quality=88`, `method=6`) con Pillow en `public/arenas/<id>.webp` (recorte centrado `4:3`).
3. Integrar la carga y caché PWA `CacheFirst` en `BattleArenaScene.tsx` y `vite.config.ts` resolviendo el fondo por `gymId ?? gymType` (`ruta` para rutas/intro, `liga` para Alto Mando/Campeón/Revanchas).
4. Ejecutar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.

---

## 4. Plantilla de Prompt SoulSilver (`4:3` Estadio de Combate)

```text
Generate a single 4:3 top-down 2D pixel-art RPG battle arena map in the exact style of Nintendo DS Pokémon HeartGold / SoulSilver (Gen 4 overworld/gym tileset, crisp 16x16 tile grid, clean pixel art).

Subject: A symmetrical Pokémon <ARENA_SUBJECT> battle stadium ("<ID>") designed as a clean overhead combat arena.
Layout:
- Center battle floor (~70% of the frame, completely flat, open and unobstructed): <FLOOR_DETAILS> with subtle painted Pokémon stadium battle lines and a faint center circle.
- Outer perimeter frame (~15% along all four edges): <PERIMETER_DETAILS> symmetrically framing the arena.

Strict rules:
- Pure overhead orthogonal 2D RPG perspective (strictly top-down Pokémon DS gym/overworld view, NO isometric tilt, NO 3D perspective, NO angled camera).
- ZERO characters, ZERO Pokémon, ZERO trainers, ZERO text, ZERO letters, ZERO UI, ZERO black bars (fill the entire 4:3 canvas edge-to-edge with pixel-art tiles).
- Balanced medium-contrast floor so bright battle projectiles and Pokémon sprites remain highly readable on top.

Name the output `arena_<ID>` and return the saved file path. Make ONLY ONE generation call (do NOT retry or make a second edit call).
```

---

## 5. Prompt de Arranque Rápido para el Chat Paralelo

> *"Inicia la cola de arte de las 20 arenas temáticas de combate siguiendo `docs/GUIA_LOTES_ARTE_ARENAS.md`. Genera el máximo de arenas posibles en esta sesión en modo solo-artefactos (NO toques Git, NO crees ramas ni edites archivos del workspace), 1 a 1 en orden (#1 `roca` → #20 `liga`) con una sola llamada por arena, inspeccionando cada resultado en resolución baja en paralelo con el siguiente. Ante `HTTP 503` corta sin reintentar y programa un temporizador único de 15 min (`900 s`); ante `HTTP 429` programa un único temporizador con el tiempo exacto de renovación + 45 s de margen."*
