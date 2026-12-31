# Paso 89.0 — Cola Maestra de Arte SoulSilver (`#20 liga` + `14` Expediciones + `17` Hábitats `Nv. 3`)

* **Estado:** Pendiente (cola unificada de arte en modo solo-artefactos + integración flexible por bloque)
* **Rama prevista (solo Fase B):** `paso-89` (desde `main`; **NO crear rama ni editar archivos del workspace durante la Fase A**)
* **Nivel de Complejidad:** Media (generación encadenada 1 a 1 con gestión de cuota `503`/`429` + integración limpia en `arenaBackdrops.ts`, `CaptureScene.tsx`, `habitatCollisions.ts` y caché PWA `CacheFirst`)
* **Modelo de IA Sugerido:** **Gemini 4 Neon / Image Generator** (generación solo-artefactos desatendida) y **Claude Sonnet 5.5 / Gemini 4 Neon** para la Fase B de integración.

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.90.0`)
PKFary cerró en `v0.90.0` (Paso 90.0) la integración de **`19/20` arenas temáticas SoulSilver** (`public/arenas/<id>.webp`, `560×420` WebP) para los `18` Gimnasios y `ruta`, dejando `#20 liga` temporalmente con el estadio procedural en `src/data/arenaBackdrops.ts` por agotamiento de cuota semanal.
Además, quedan pendientes los **`14` fondos panorámicos de expediciones** (`CaptureScene.tsx`, actualmente con gradientes/óvalos CSS) y la **Ronda `Nv. 3` (`17` mapas `448×224`)** de hábitats progresivos (`Nv. 1` y `Nv. 2` ya están `18/18` en `main`, y `fuego` está `10/10`).

---

### Fase A — Generación Continua Solo-Artefactos (sin tocar Git ni el workspace)

1. **Reglas inmutables de Fase A:**
   - **NO** ejecutar `git checkout`, **NO** crear ramas y **NO** editar ningún archivo del workspace. Guardar las imágenes únicamente en la carpeta de artefactos de la conversación.
   - Invocar `image-generator` **1 a 1 en orden estricto** (nunca en paralelo) incluyendo siempre:
     `Make ONLY ONE generation call (do NOT retry or make a second edit call).`
   - Inspeccionar visualmente cada imagen recién generada (`read_file` con `MediaResolution: "low"`) **en paralelo** con el lanzamiento de la siguiente.
   - **Ante `HTTP 503` (sin capacidad temporal):** cortar al instante sin reintentar y programar un **único temporizador de `5` minutos (`300 s`)** para reanudar automáticamente.
   - **Ante `HTTP 429` (`RESOURCE_EXHAUSTED`):** leer el tiempo exacto de renovación devuelto por el servidor y programar un **único temporizador** (`DurationSeconds` exacto + **`45 s`** de margen) sin reintentos intermedios (salvo que Carlos escriba `"para"`).
   - **Reporte obligatorio en 3 tablas:** en cada cierre de bloque, pausa por `HTTP 429` o al terminar, mostrar las **3 tablas** de estado (`Bloque 1`, `Bloque 2`, `Bloque 3`) con enlace clicable `file:///` a cada imagen aprobada y el estado de las pendientes.

2. **Orden estricto de los 3 bloques (`32` imágenes totales):**

   * **Bloque 1 — Cierre de Arenas (`1` pendiente):**
     - `#20 liga` (`arena_liga`): seguir la plantilla `4:3` cenital ortogonal HGSS de `docs/GUIA_LOTES_ARTE_ARENAS.md` (suelo de mármol oscuro y alfombra real roja/dorada con círculo de campeonato, centro `~70 %` despejado; perímetro simétrico de columnas monumentales, antorchas doradas y vitrales).

   * **Bloque 2 — 14 Fondos Panorámicos de Expediciones (`forest` → `mystic`):**
     - Perspectiva clásica de encuentro/captura **Pokémon HeartGold/SoulSilver (Gen 4 DS, `16:9` panorámico)**: cielo/horizonte y entorno rico en planos medios arriba, y **plataforma de terreno natural abierta y despejada** en el plano inferior donde apoya el Pokémon salvaje (sin Pokémon, sin entrenadores, sin UI, sin texto, sin óvalos artificiales, sin barras negras).
     - Orden exacto (`exp_<archetype>`):
       1. `forest` (Bosque frondoso SoulSilver con claro de hierba y luz filtrada)
       2. `meadow` (Pradera soleada de ruta con colinas verdes y cielo azul)
       3. `cave` (Caverna subterránea con estalactitas, rocas y cristales tenues)
       4. `mountain` (Alta montaña y risco rocoso con nubes al fondo)
       5. `volcano` (Cráter volcánico basáltico con ríos de magma y brasas)
       6. `water` (Costa/lago cristalino con playa de arena limpia y agua brillante)
       7. `ice` (Glaciar helado, nieve compacta y pinos nevados)
       8. `desert` (Desierto de dunas doradas, cañón rojizo y sol cálido)
       9. `ruins` (Ruinas antiguas de piedra tallada, pilares rotos y musgo)
       10. `tower` (Torre ancestral / santuario crepuscular de madera y faroles)
       11. `power` (Central eléctrica / patio industrial con bobinas y cables)
       12. `flower` (Jardín y prado colorido de flores silvestres)
       13. `dragon` (Santuario / guarida dracónica de piedra ceremonial y bruma azul)
       14. `mystic` (Claro místico / dimensión astral cristalina con aura lavanda)

   * **Bloque 3 — Hábitats Progresivos Ronda `Nv. 3` (`17` mapas `16:9` cenitales):**
     - Seguir `docs/GUIA_LOTES_ARTE_HABITATS.md` (escala `Nv. 3`: `COMPACT-TO-MEDIUM`, bordes `~50 %`, caminable `~50 %`, objetivo `90–110` casillas `24×12`, estrictamente mayor que `Nv. 2` y menor que `base`).
     - Antes de generar cada grupo, leer brevemente el mapa base (`public/habitats/<tipo>.webp`) y `Nv. 2` (`public/habitats/<tipo>_lv2.webp`) en resolución `low` para mantener paleta y coherencia.
     - Orden exacto (`<tipo>_lv3`, saltando `fuego` que ya está `10/10`):
       `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`, `electrico`, `lucha`, `psiquico`, `hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`.

---

### Fase B — Integración Controlada en `paso-89` (solo tras `"procede"` de Carlos)

Puede ejecutarse completa o por entregas parciales limpias en cuanto haya bloques completos (ej. `#20 liga` + `14` expediciones primero, y `Nv. 3` después):

1. **Si `#20 liga` está lista:**
   - Convertir con Pillow a `560×420` WebP (`quality=88`, `method=6`) en `public/arenas/liga.webp`.
   - Añadir `'liga'` a `AVAILABLE_ARENA_BACKDROPS` en `src/data/arenaBackdrops.ts`, actualizar `docs/GUIA_LOTES_ARTE_ARENAS.md` (`20/20`) y `tests/data/arenaAssets.test.ts`.
2. **Si los `14` fondos de expediciones están listos:**
   - Exportar con Pillow a WebP panorámico uniforme (p. ej. `768×432`, `quality=88`, `method=6`) en `public/expeditions/<archetype>.webp`.
   - Crear `src/data/expeditionBackdrops.ts` con resolución extensible `zoneId ?? archetype` + fallback seguro al gradiente CSS.
   - Integrar en `src/components/CaptureScene.tsx` eliminando los óvalos CSS artificiales bajo el Pokémon salvaje (conservando la sombra de contacto y partículas ambientales del Paso 85.0).
   - Añadir `**/expeditions/**` a `globIgnores` y regla `CacheFirst` (`pkfary-expeditions-hgss-v1`) en `vite.config.ts`, más `tests/data/expeditionBackdrops.test.ts` validando los `14/14` archivos y cobertura de las `72/72` zonas.
3. **Si hay mapas de Ronda `Nv. 3` listos:**
   - Seguir la Fase B de `docs/GUIA_LOTES_ARTE_HABITATS.md`: recorte `768×384` WebP (`crop_top ≈ 54 %`), rejillas `24×12`, máscaras conexas estrictamente crecientes (`lv2 < lv3 < siguiente`) en `src/data/habitatCollisions.ts` (`448×224`, `minLevel: 3, maxLevel: 3`), actualización de `tests/data/habitatAssets.test.ts` y `docs/GUIA_LOTES_ARTE_HABITATS.md`.
4. **Sanity check obligatorio antes de entregar:**
   - `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
