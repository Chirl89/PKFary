# Paso 69.0 — Hábitats Progresivos `Nv. 1` (Lote 1/3: Bicho, Planta, Agua, Normal, Volador, Veneno)

* **Estado:** Implementado y congelado en `main` (`v0.70.0`) — integrados `bicho_lv1`, `planta_lv1` y recolocación de `planta_t1` a `Nv. 4`; `agua_lv1`..`veneno_lv1` pospuestos al Paso 70.0 por `HTTP 429` de cuota en `gemini-nano-banana-3`
* **Rama prevista:** `paso-69` (desde `main` `v0.69.1`)
* **Nivel de Complejidad:** Media (lote visual SoulSilver + calibración de 6 máscaras conexas `24×12` + ajuste de `planta_t1` a `Nv. 4` + tests Vitest)
* **Modelo de IA Sugerido:** **Gemini 4 Neon** + subagente `image-generator`

---

## Criterio Oficial de la Escalera Visual `18 × 10` (Acordado con Carlos)

Todos los 18 hábitats seguirán **exactamente el mismo esquema de 10 niveles que `fuego`** (`768×384` WebP + máscara conexa `24×12` + resolución lógica progresiva + nombre propio por nivel):

| Nivel | Sufijo | Canvas lógico (`2:1`) | Estado global |
| :---: | :---: | :---: | :--- |
| **Nv. 1** | `_lv1` | `384×192` | `1/18` (`fuego`) → **17 pendientes** (`planta` incluido) |
| **Nv. 2** | `_lv2` | `416×208` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 3** | `_lv3` | `448×224` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 4** | `_lv4` (`_t1` en fuego/planta) | `512×256` | `2/18` (`fuego_t1`, `planta_t1` recolocado) → 16 pendientes |
| **Nv. 5** | `_lv5` | `544×272` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 6** | `_lv6` | `576×288` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 7** | *(base)* | `640×320` | **`18/18` completo** |
| **Nv. 8** | `_lv8` | `672×336` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 9** | `_lv9` | `704×352` | `1/18` (`fuego`) → 17 pendientes |
| **Nv. 10** | `_lv10` | `768×384` | `1/18` (`fuego`) → 17 pendientes |

### Reparto de la Ronda `Nv. 1` (17 pendientes → `6 + 6 + 5`)
1. **Paso 69.0 (Lote 1 — 6 mapas):** `bicho_lv1`, `planta_lv1` *(+ mover `planta_t1` a `Nv. 4`, `512×256`)*, `agua_lv1`, `normal_lv1`, `volador_lv1`, `veneno_lv1`.
2. **Paso 70.0 (Lote 2 — 6 mapas):** `tierra_lv1`, `roca_lv1`, `electrico_lv1`, `lucha_lv1`, `psiquico_lv1`, `hielo_lv1`.
3. **Paso 71.0 (Lote 3 — 5 mapas):** `fantasma_lv1`, `siniestro_lv1`, `acero_lv1`, `hada_lv1`, `dragon_lv1`.

---

## Alcance del Paso 69.0
1. Actualizar `PLAN_DE_ACCION.md` para dejar establecida la regla oficial `18 × 10` (misma escalera que `fuego` en todos los hábitats, retirando la excepción de `planta_t1` como `Nv. 1`).
2. Generar 1 a 1 con `image-generator` (sin reintentos ante `503`/`429`, 1 sola imagen por llamada, referencia `fuego_lv1.webp` + mapa base del bioma), recortar a `768×384` WebP (`10–180 KB`) e inspeccionar visualmente los 6 mapas `Nv. 1`:
   - `public/habitats/bicho_lv1.webp` — *Rincón de los Insectos*
   - `public/habitats/planta_lv1.webp` — *Claro Esmeralda* *(recolocando `planta_t1.webp` a `minLevel: 4, maxLevel: 4, canvasWidth: 512, canvasHeight: 256`, nombre *Senda Esmeralda*)*
   - `public/habitats/agua_lv1.webp` — *Charca Cristalina*
   - `public/habitats/normal_lv1.webp` — *Claro Sereno*
   - `public/habitats/volador_lv1.webp` — *Risco del Viento*
   - `public/habitats/veneno_lv1.webp` — *Charco Carmesí*
3. Trazar y registrar las 6 máscaras conexas `24×12` (`45–60` casillas caminables, estrictamente menores que `t1`/base) en `src/data/habitatCollisions.ts` (`minLevel: 1, maxLevel: 1`, `canvasWidth: 384, canvasHeight: 192`).
4. Actualizar `tests/data/habitatAssets.test.ts` validando los 6 nuevos `lv1`, `planta_t1` en `Nv. 4`, dimensiones `768×384`, unicidad SHA-256, conectividad BFS y progresión estricta de casillas caminables (`lv1 < base` y `planta_lv1 < planta_t1 < planta`).
5. Validar con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build` (`saveVersion: 2` intacto).
