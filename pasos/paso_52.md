# Paso 52.0 — *(Nice to Have)* Mapas / Áreas Visuales Progresivas por Nivel (`Nv. 1→10`)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución tras `"procede"`)
* **Rama prevista:** `paso-52` (desde `main` `v0.52.0`)
* **Nivel de Complejidad:** Alta (diseño artístico dedicado de variantes visuales SoulSilver por tramos de nivel de hábitat, calibración de máscaras de colisión `24×12`, control de peso de assets WebP para GitHub Pages / PWA iOS Safari y mantenimiento de escala entera `1:1`).
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Image Generator** (coordinación de variantes visuales pixel-art, calibración de máscaras `24×12`, invalidación de caché Workbox `CacheFirst` e integración limpia en `HabitatScene.tsx`).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.52.0` (`main`, `eslint` 0/0, `vitest` 131/131, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 45** se completaron los `18/18` mapas pixel-art SoulSilver únicos (`public/habitats/<type>.webp`, `768×384`, máscaras `24×12` en `src/data/habitatCollisions.ts`).
En el **Paso 46** se descartaron vallas/velos procedurales y zoom simple sobre los mapas existentes por resultar artificiales, dejando el escalado denso de Pokémon visibles (`6 → 40`) con caché LRU compartida (`src/utils/canvasAssetCache.ts`) y reservando este paso *Nice to Have* para un diseño artístico real por tramos de nivel.

### Objetivo del Paso 52.0
1. **Definir con Carlos el alcance antes de generar assets (análisis crítico obligatorio):**
   - Evaluar tramos de nivel (p. ej. 2 o 3 etapas visuales: `Nv. 1–3` claro inicial, `Nv. 4–7` reserva ampliada, `Nv. 8–10` santuario completo) frente al presupuesto de peso en disco/PWA (`18 × 2 = 36` o `18 × 3 = 54` WebPs de ~60–80 KB ≈ `2,5–4 MB`, servidos bajo `runtimeCaching` `CacheFirst` sin precaché masivo).
   - Evaluar si empezar por un piloto de 3 biomas representativos antes de escalar a los 18 tipos.
2. **Integración técnica limpia:**
   - Soportar variantes por tramo de nivel en `getHabitatBackdropUrl(habitatId, tier)` y `getIllustratedCollisionMask(habitatId, tier)` manteniendo compatibilidad total con los mapas actuales (`Nv. 8–10` o fallback por defecto).
   - Generar assets secuencialmente (1 a 1, lección del Paso 45) respetando relación `2:1` exacta (`768×384` WebP) y calibrando cada máscara `24×12` con validación BFS en `tests/data/habitatAssets.test.ts`.
   - Versionar la URL / caché Workbox (`pkfary-habitats-hgss-v3`) y preservar la caché LRU (`MAX_CACHED_BACKDROPS = 6`) para iOS Safari.
3. **Verificación:**
   - Validar con `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` y las lecciones de los Pasos 27, 45, 46 y 51 (prohibido reescalar sprites `1:1` o añadir vallas/velos procedurales sobre mapas ilustrados; no precachear `**/habitats/**` en Workbox).
- No modificar lógica del motor de economía/cría ni el esquema `saveVersion: 2`.
