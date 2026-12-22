# Paso 45.0 — 6 Hábitats Artísticos Faltantes (SoulSilver)

* **Rama:** `paso-45` (fusionada en `main`)
* **Versión:** `0.46.0`
* **Complejidad:** Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon + `image-generator`
* **Estado:** Implementado (Congelado)

---

## 1. Objetivo
Sustituir las 6 variantes espejadas/recoloreadas de hábitat (`hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`) por **6 mapas pixel-art SoulSilver 100 % únicos (`768×384` WebP)** con sus **6 máscaras de colisión exactas `24×12`**, completando `18/18` biomas propios y garantizando la actualización limpia en la caché PWA de iOS Safari.

---

## 2. Decisiones Técnicas Consolidadas
1. **6 Biomas SoulSilver Originales (`public/habitats/*.webp`):**
   - Generación secuencial 1-a-1 (evitando `HTTP 503` por concurrencia) con diseños 100 % originales centrados en un claro caminable amplio (~120–160 casillas) compatible con los Pasos 46 y 48, recortados verticalmente a proporción `2:1` exacta (`768×384`, `56–79 KB` WebP): `hielo.webp`, `fantasma.webp`, `siniestro.webp`, `acero.webp`, `hada.webp` y `dragon.webp`.
2. **Máscaras `24×12` Calibradas sobre Rejilla Visual (`src/data/habitatCollisions.ts`):**
   - Trazado exacto celda por celda sobre rejilla `24×12` superpuesta a cada mapa final, dejando libres árboles, acantilados, agua/hielo, vallas, lápidas, estatuas y bordes superior/inferior; eliminación del helper `mirrorMask()`.
3. **Cache-Buster PWA (`src/utils/sprites.ts`, `vite.config.ts`):**
   - Versionado `HABITAT_BACKDROP_VERSION = 2` (`?v=2` en `getHabitatBackdropUrl`) y actualización de Workbox `runtimeCaching` a `cacheName: 'pkfary-habitats-hgss-v2'` con regex `/\/habitats\/[a-z]+\.(?:webp|png)(?:\?.*)?$/i` manteniendo `globIgnores: ['**/habitats/**']`.
4. **Tests Automatizados (`tests/data/habitatAssets.test.ts`):**
   - Verificación binaria de los `18/18` WebP (cabecera RIFF/WEBP, dimensiones exactas `768×384`, SHA-256 únicos), conectividad BFS en 1 sola componente de las `18/18` máscaras `24×12` y compatibilidad de la URL versionada (`110/110` tests Vitest en verde).
