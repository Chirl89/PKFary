# Paso 54.0 — Completar Mapas Progresivos `Nv. 1–3` (16 Biomas Restantes)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución tras `"procede"`)
* **Rama prevista:** `paso-54` (desde `main` `v0.54.0`)
* **Nivel de Complejidad:** Media-Alta (generación secuencial de 16 mapas SoulSilver coherentes en micro-lotes respetando cuota del generador de imágenes, recorte exacto `768×384` WebP y calibración visual de 16 máscaras `24×12`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Image Generator**

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.54.0` (`main`, `eslint` 0/0, `vitest` 132/132, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 52.0** ya quedó implementada toda la infraestructura de mapas visuales progresivos por nivel (`HabitatVisualTier`, `ILLUSTRATED_TIER_MASKS`, `resolveHabitatVisualTier`, `getHabitatBackdropUrl(..., tier)`, `backdropImageCache` LRU por `(habitatId, tier)`, `HabitatScene.tsx`, caché Workbox `pkfary-habitats-hgss-v3` y validación automática en `tests/data/habitatAssets.test.ts`), junto con:
- **Fuego:** `fuego_t1.webp` (`Nv. 1–3`), `fuego_t2.webp` (`Nv. 4–7`) y `fuego.webp` (`Nv. 8–10`).
- **Planta:** `planta_t1.webp` (`Nv. 1–3`) y `planta.webp` (`Nv. 4–10`).

### Objetivo del Paso 54.0
Completar las variantes iniciales **`Nv. 1–3` (`public/habitats/<type>_t1.webp`)** y sus máscaras `24×12` en `ILLUSTRATED_TIER_MASKS` (`src/data/habitatCollisions.ts`) para los **16 biomas restantes**:
1. **Micro-lote A (tempranos):** `agua`, `bicho`, `normal`, `volador`, `electrico`
2. **Micro-lote B (intermedios):** `tierra`, `roca`, `veneno`, `lucha`, `psiquico`, `hielo`
3. **Micro-lote C (avanzados):** `fantasma`, `siniestro`, `acero`, `hada`, `dragon`

### Reglas y Lecciones Obligatorias
- **Generación secuencial (1 a 1) y micro-lotes de cuota:** el modelo `gemini-nano-banana-3` aplica cuota rodante (~3–4 imágenes por ventana de ~35 min, devolviendo `HTTP 429`). Nunca lanzar `image-generator` en paralelo; trabajar en micro-lotes de 3–4 biomas y usar `public/habitats/<type>.webp` exclusivamente como referencia de estilo, paleta y escala de tiles (exigiendo un claro inicial compacto ~45 % caminable, sin copiar el layout abierto completo).
- **Conversión y calibración:** recortar en `2:1` exacto y guardar como `768×384` WebP (`quality=88`, `10–180 KB`) con `py` + Pillow; superponer rejilla numerada `24×12` en `scratch/` para calibrar cada máscara garantizando `≥ 60` casillas caminables, 1 sola componente conexa BFS y estrictamente menos casillas que el mapa base.
- **No tocar:** `BreedingZoneScene.tsx` (debe seguir usando siempre el mapa completo), ni el motor `src/engine/`, ni `saveVersion: 2`.
- **Verificación:** `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).
