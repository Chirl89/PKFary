# Paso 27.0 — Estética de Rutas Pokémon SoulSilver y Sprites Acompañantes en Hábitats

* **Rama:** `paso-27` (fusionada en `main`)
* **Versión:** `0.28.0`
* **Complejidad:** Media-Alta
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Estado:** Implementado (Congelado)

---

## 1. Objetivo
Sustituir el fondo SVG estático y los sprites Gen 5 oscilantes de `HabitatScene` por una **escena viva en Canvas 2D pixel-art estilo rutas Pokémon HeartGold / SoulSilver**, utilizando los **1.052 sprites acompañantes reales** (normales y shiny, 4 direcciones × 2 frames) extraídos desde `Pokemon ChirlGold.nds` y 18 mapas de ruta con colisiones individuales.

---

## 2. Decisiones Técnicas Consolidadas
1. **Extracción 100 % exacta desde `Pokemon ChirlGold.nds` (`scripts/extract-followers.py`):**
   - Indexación directa sobre la tabla secuencial de seguidores de `Overlay 131` (`0x248A..0x4356`) mediante `a/0/2/8[10]`, evitando el salto de 56 NPCs entre Gen 4 y Gen 5.
   - `1.052/1.052` pares normal + shiny en `public/followers/` (`4,03 MB` totales, 0 faltantes, 0 vacíos) + `src/data/followerMeta.json` (31 especies grandes `64×64`).
2. **18 Mapas de Ruta SoulSilver (`public/habitats/*.webp`) + Máscaras `24×12` (`src/data/habitatCollisions.ts`):**
   - 12 mapas ilustrados nativos (`bicho` → `psiquico`) y 6 variantes HGSS espejadas y adaptadas por paleta (`hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`), cada uno con su matriz de colisión `24×12` aplicada tanto al *spawn* inicial como a la IA de paseo.
3. **Escala 1:1 sin deformación y cartel de madera (`src/components/HabitatScene.tsx`):**
   - Canvas `640×320` en proporción `2:1` sin `object-cover` ni recorte vertical; sprites `32×32` y `64×64` renderizados a escala entera `1:1` exacta (`10 %` de altura del mapa) con sombra ovalada, *Y-sorting*, destello Shiny, corona Legendaria, cartel de madera SoulSilver y selección Top 10 especies únicas más caras con relleno hasta 10 (`src/utils/habitatShowcase.ts`).
4. **Caché PWA segura (`vite.config.ts`):**
   - `globIgnores: ['**/followers/**', '**/habitats/**']` y reglas `CacheFirst` en `runtimeCaching` para mantener el precaché en 17 entradas (`1.755 KiB`) en iOS Safari.
