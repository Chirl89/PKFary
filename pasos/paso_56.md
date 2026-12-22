# Paso 56.0 — Completar Escalera Visual `Nv. 1–10` de Fuego (`Nv. 6, 8, 9, 10`) y Resto de Biomas + Zonas de Cría SoulSilver

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución por micro-lotes tras `"procede"`)
* **Rama prevista:** `paso-56` (desde `main` `v0.56.0`)
* **Nivel de Complejidad:** Media-Alta (generación secuencial controlada por micro-lotes respetando cuotas y capacidad de `image-generator`, conversión `768×384` / `480×160` WebP y calibración visual de máscaras `24×12` y límites de corral)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Gemini 4 Neon + Image Generator**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.56.0` (`main`, `eslint` 0/0, `vitest` 136/136, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 54.0** quedó construida toda la infraestructura para:
1. **Mapas progresivos `Nv. 1..10` con resolución lógica de canvas adaptable (`2:1`):**
   - `ILLUSTRATED_LEVEL_VARIANTS`, `resolveHabitatVisualVariant()` y `getHabitatCanvasDimensions()` en `src/data/habitatCollisions.ts`.
   - `HabitatScene.tsx` renderiza cada nivel a su resolución lógica (`384×192` en `Nv. 1` → `768×384` en `Nv. 10`) manteniendo los sprites `32×32` a escala `1:1` exacta.
2. **Zonas de Cría SoulSilver dedicadas (`public/breeding/<type>.webp`, `480×160`):**
   - `DEDICATED_BREEDING_ZONES`, `hasDedicatedBreedingBackdrop()`, `getBreedingPenBounds()` y `getBreedingNestCenterX()` en `src/components/breedingZoneBackdrop.ts`.
   - `BreedingZoneScene.tsx` renderiza el arte limpio sin overlays procedurales cuando existe entrada en `DEDICATED_BREEDING_ZONES`, y `vite.config.ts` ya cachea `/breeding/*.webp` (`pkfary-breeding-hgss-v1`).
   - **Plantilla validada en Fuego (`public/breeding/fuego.webp`):** corral central (~76 % de ancho) dividido en 1/4 izquierdo (nido temático) + 3/4 derecho (patio despejado con props arriba) flanqueado por **márgenes laterales temáticos (~12 % a cada lado)** con el elemento icónico del tipo (en Fuego: 4 pozas de lava + grietas + 2 braseros).

---

### Objetivo del Paso 56.0

#### Bloque A — Terminar la Escalera `Nv. 1 → Nv. 10` de Fuego (Prioritario)
Completar los **4 niveles pendientes de Fuego** para cerrar el primer hábitat 10/10 de referencia:

| Nv. | Canvas lógico | Casillas objetivo | Estado actual | Trabajo pendiente |
| :-: | :-: | :-: | :--- | :--- |
| `1` | `384×192` | `52` | ✅ `fuego_lv1.webp` | Listo |
| `2` | `416×208` | `89` | ✅ `fuego_lv2.webp` | Listo (*Claro de brasas*) |
| `3` | `448×224` | `100` | ✅ `fuego_lv3.webp` | Listo (*Terraza volcánica*) |
| `4` | `512×256` | `106` | ✅ `fuego_t1.webp` | Listo (*Explanada volcánica*) |
| `5` | `544×272` | `125` | ✅ `fuego_lv5.webp` | Listo (*Paso de adoquín*) |
| **`6`** | **`576×288`** | **`~132–136`** | ⚠️ `fuego_t2.webp` (provisional) | **Generar `fuego_lv6.webp` (*Plaza volcánica*):** plaza circular/octagonal de adoquín en el centro + 2 pozas de lava en flancos izquierdo/derecho (reemplazando `fuego_t2.webp`) |
| `7` | `640×320` | `142` | ✅ `fuego.webp` (base) | Listo (*Ruta Volcánica Clásica*) |
| **`8`** | **`672×336`** | **`~154–160`** | ⬜ Pendiente | **Generar `fuego_lv8.webp` (*Cruce de magma*):** calzada en cruz con plaza central + lava en las 4 esquinas |
| **`9`** | **`704×352`** | **`~166–172`** | ⬜ Pendiente | **Generar `fuego_lv9.webp` (*Puentes del cráter*):** canales de lava laterales con puentes de piedra + braseros en los accesos |
| **`10`** | **`768×384`** | **`~180–190`** | ⬜ Pendiente | **Generar `fuego_lv10.webp` (*Santuario del Volcán*):** mapa panorámico a escala nativa `1:1` con gran arena central, ríos de magma perimetrales, puente y monolitos volcánicos |

#### Bloque B — Resto de los 17 Tipos (Progresivo por Micro-Lotes)
Aplicar exactamente el mismo estándar validado en Fuego a los **17 biomas restantes** (empezando por los iniciales `planta`, `agua`, `bicho`, `normal`, `volador`, `electrico` y continuando por intermedios y avanzados):
1. **Zona de Cría SoulSilver dedicada (`public/breeding/<type>.webp`, `480×160`):**
   - Corral central + **márgenes laterales icónicos del tipo** (agua/nenúfares en `agua`, árboles/flores en `planta`, cristales/nieve en `hielo`, etc.) para que los 18 tipos sean inconfundibles.
   - Registrar límites exactos (`fenceX`, `nestCenterX`, `breederBounds`, `queueBounds`) en `DEDICATED_BREEDING_ZONES` (`src/components/breedingZoneBackdrop.ts`).
2. **Escalera progresiva `Nv. 1 → Nv. 10` (`public/habitats/<type>_lv<N>.webp`, `768×384`):**
   - Misma curva de canvas lógico (`384×192` en `Nv. 1` → `768×384` en `Nv. 10`), con `Nv. 1` muy compacto (~50–60 casillas conexas) para 6 Pokémon y progresión estricta de área caminable.

---

### Reglas y Lecciones Obligatorias
- **Generación estrictamente secuencial (1 a 1) en micro-lotes de 2–4 imágenes:** `gemini-nano-banana-3` tiene cuota rodante (`HTTP 429`) y picos puntuales de capacidad (`HTTP 503`). Nunca lanzar `image-generator` en paralelo ni hacer bucles de reintento ante `503`.
- **Referencia única de estilo:** pasar **solo 1 imagen de estilo** (`public/habitats/<type>.webp`) indicando explícitamente que invente una silueta nueva de acantilados/bordes; pasar 2 mapas distintos hace que el generador copie la silueta exacta de uno de ellos.
- **Margen de colisión en niveles con zoom (`384×192` / `416×208`):** a menor resolución de canvas, un sprite `32×32` ocupa hasta `±1` celda completa de ancho (`cellW = 16 px` en `384×192`); calibrar siempre la máscara `24×12` con rejilla visual dejando margen interior limpio respecto a acantilados, rocas y bordes.
- **Tests y verificación:** actualizar `tests/data/habitatAssets.test.ts` (que valida automáticamente dimensiones WebP, SHA-256 único, BFS conexo, progresión estricta de área caminable y límites de corral) y validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
- **No tocar:** `src/engine/` ni `saveVersion: 2`.
