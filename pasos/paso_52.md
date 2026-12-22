# Paso 52.0 — *(Nice to Have)* Mapas / Áreas Visuales Progresivas por Nivel (`Nv. 1→10`) — Infraestructura y Piloto Fuego + Planta

* **Estado:** Implementado y congelado en `main` (`v0.54.0`)
* **Rama ejecutada:** `paso-52` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Alta (infraestructura de tramos visuales, generación secuencial SoulSilver con continuidad entre etapas, calibración `24×12` y caché Workbox `v3`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Image Generator**

---

## Resumen de Implementación
1. **Infraestructura progresiva (`src/data/habitatCollisions.ts`, `src/utils/sprites.ts`, `src/utils/canvasAssetCache.ts`, `src/components/HabitatScene.tsx`, `vite.config.ts`):**
   - Tramos `getHabitatVisualTier(level)` (`Nv. 1–3` → `1`, `Nv. 4–7` → `2`, `Nv. 8–10` → `3`) con fallback automático a `<habitatId>.webp` cuando no existe variante para un tramo/bioma.
   - `BreedingZoneScene` permanece desacoplado usando siempre el mapa completo (`tier = null`).
   - Caché LRU indexada por `${habitatId}:t${tier}` y regla Workbox `pkfary-habitats-hgss-v3` (`[a-z0-9_-]+`, `maxEntries: 80`, `?v=3`).
2. **Piloto artístico SoulSilver (`768×384` WebP + máscaras conexas `24×12`):**
   - `public/habitats/fuego_t1.webp` (`56,3 KB`, `106` casillas) y `public/habitats/fuego_t2.webp` (`59,8 KB`, `131` casillas) → `fuego.webp` (`142` casillas).
   - `public/habitats/planta_t1.webp` (`90,3 KB`, `72` casillas) → `planta.webp` (`141` casillas).
3. **Verificación:** `eslint` 0/0, `vitest` 132/132 y `tsc -b && vite build` PWA (77 entradas) en verde. El resto de los 16 biomas `Nv. 1–3` pasa al **Paso 54.0**.
