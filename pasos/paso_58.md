# Paso 58.0 — Completar Escalera Visual de Fuego (`Nv. 9, 10`) y Resto de Biomas + Zonas de Cría SoulSilver

* **Estado:** Pendiente (hereda `fuego_lv9` y `fuego_lv10` desde Paso 57 tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`; listo para revisión con `siguiente paso` y ejecución por micro-lotes tras `"procede"`)
* **Rama prevista:** `paso-58` (desde `main` `v0.58.0`)
* **Nivel de Complejidad:** Media-Alta (generación secuencial 1 a 1 respetando capacidad/cuota de `image-generator`, conversión `768×384` / `480×160` WebP y calibración visual de máscaras `24×12` y límites de corral)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Gemini 4 Neon + Image Generator**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.58.0` (`main`, `eslint` 0/0, `vitest` 139/139, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
Tras los Pasos **54.0** y **57.0**, el hábitat de **Fuego** tiene **`8/10` niveles completos** con progresión estricta verificada en `tests/data/habitatAssets.test.ts`:
- `Nv. 1` → `fuego_lv1.webp` (`384×192`, `52` casillas)
- `Nv. 2` → `fuego_lv2.webp` (`416×208`, `89` casillas)
- `Nv. 3` → `fuego_lv3.webp` (`448×224`, `100` casillas)
- `Nv. 4` → `fuego_t1.webp` (`512×256`, `106` casillas)
- `Nv. 5` → `fuego_lv5.webp` (`544×272`, `125` casillas)
- `Nv. 6` → `fuego_lv6.webp` (`576×288`, `132` casillas — *Plaza volcánica*, sustituyendo `fuego_t2.webp`)
- `Nv. 7` → `fuego.webp` (`640×320`, `142` casillas — base)
- `Nv. 8` → `fuego_lv8.webp` (`672×336`, `156` casillas — *Cruce de magma*)
- `Nv. 9` y `Nv. 10` → pendientes (actualmente hacen fallback limpio al mapa base `640×320`).

Además, la infraestructura de **Zonas de Cría SoulSilver dedicadas (`public/breeding/<type>.webp`, `480×160`)** está operativa y validada en Fuego (`public/breeding/fuego.webp`, `DEDICATED_BREEDING_ZONES` en `src/components/breedingZoneBackdrop.ts`, caché Workbox `pkfary-breeding-hgss-v1`).

---

### Objetivo del Paso 58.0

#### Bloque A — Cerrar Fuego `10/10` (Prioritario — solo 2 imágenes)
Generar, convertir a `768×384` WebP y calibrar con máscara conexa `24×12` los **2 últimos escalones de Fuego**:

| Nv. | Canvas lógico | Casillas objetivo | Trabajo pendiente |
| :-: | :-: | :-: | :--- |
| **`9`** | **`704×352`** | **`~166–174`** (`> 156`) | **Generar `fuego_lv9.webp` (*Puentes del cráter*):** gran terraza volcánica central con canales de lava estrechos en los flancos izquierdo/derecho cruzados por puentes de piedra y braseros en los accesos |
| **`10`** | **`768×384`** | **`~180–196`** (`> lv9`) | **Generar `fuego_lv10.webp` (*Santuario del Volcán*):** mapa panorámico a escala nativa `1:1` con gran arena central despejada, ríos de magma perimetrales estrechos, puente y monolitos volcánicos |

#### Bloque B — Arranque de Zonas de Cría SoulSilver (`480×160`) y Resto de Biomas (Si hay capacidad disponible)
- Si tras cerrar `fuego_lv9` y `fuego_lv10` queda margen de capacidad, generar el primer micro-lote de 1–2 **Zonas de Cría SoulSilver dedicadas (`public/breeding/<type>.webp`, `480×160`)** empezando por `planta` y `agua` (siguiendo la plantilla validada de Fuego: corral central ~76 % en 1/4 nido + 3/4 patio + márgenes laterales temáticos ~12 % a cada lado).
- Confirmar con Carlos antes de pasar al resto de los 17 tipos si sus escaleras de hábitat usarán 3–4 mapas clave (`Nv. 1`, `Nv. 4`, `Nv. 7`, `Nv. 10`) para cuidar el tope `maxEntries: 200` de Workbox en iOS PWA.

---

### Reglas y Lecciones Obligatorias
- **Generación estrictamente secuencial (1 a 1) y 1 sola llamada por imagen:** indicar explícitamente al `image-generator` *"Generate ONE single image, do NOT run a second refinement generation"* para evitar duplicar llamadas ante picos `HTTP 503 UNAVAILABLE` o cuota rodante `HTTP 429`. Nunca hacer bucles de reintento ante `503`.
- **Referencia única de estilo:** pasar solo `public/habitats/fuego.webp` pidiendo una silueta y trazado 100 % nuevos.
- **Conversión en Windows:** usar `py` (Python Launcher, no `python`) con Pillow para recortar `2:1` exacto (`768×384` WebP) y generar rejilla `24×12` en `scratch/` para calibración visual.
- **Tests y verificación:** actualizar `src/data/habitatCollisions.ts` y `tests/data/habitatAssets.test.ts` (incluyendo progresión estricta `lv1 < lv2 < lv3 < t1 < lv5 < lv6 < base < lv8 < lv9 < lv10`) y validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
- **No tocar:** `src/engine/` ni `saveVersion: 2`.
