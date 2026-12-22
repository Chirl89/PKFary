# Paso 51.0 — Rediseño Visual de la Zona de Cría (Nido Temático por Bioma y Sin Textos)

* **Estado:** Implementado y congelado (`v0.52.0`, fusionado en `main`, rama `paso-51` eliminada)
* **Rama ejecutada:** `paso-51` (desde `main` `v0.51.3`)
* **Nivel de Complejidad:** Media (rediseño gráfico diegético del canvas `480×160` en `src/components/BreedingZoneScene.tsx`, reutilizando recortes despejados de los 18 mapas SoulSilver `public/habitats/<type>.webp`, nido pixel-art temático por bioma en el cuarto izquierdo de pareja, separador temático, props de crianza en la zona de cola `3/4` y pre-renderizado del fondo estático en canvas auxiliar para mantener fluidez óptima en iOS Safari PWA).
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (especialista en renderizado Canvas 2D, pixel-art procedural ligero, UI responsive React/Tailwind y optimización visual en iOS Safari).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.51.0` (`main`, `eslint` 0/0, `vitest` 126/126, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 44** se introdujo `src/components/BreedingZoneScene.tsx`, un canvas compacto `480×160` (`1/4` pareja | valla | `3/4` cola de evaluación) que se monta únicamente al entrar al detalle de una Zona de Cría (`BreedingZoneDetail.tsx`).
Actualmente `BreedingZoneScene.tsx` dibuja un fondo plano monocromo con líneas simples y textos pixelados (`PAREJA` / `COLA / EVALUACIÓN (1× XP)`), lo que desentona respecto a los 18 mapas pixel-art SoulSilver (`public/habitats/<type>.webp`, `768×384`) completados en el Paso 45.

### Objetivo del Paso 51.0
1. **Eliminar todos los textos dentro del canvas** (`PAREJA`, `COLA / EVALUACIÓN (1× XP)`): el recinto debe comunicar visualmente y de forma diegética qué zona corresponde a la pareja (`1/4` izquierda) y qué zona corresponde a la cola de crecimiento (`3/4` derecha).
2. **Base de terreno SoulSilver por bioma (`public/habitats/<type>.webp`):**
   - Reutilizar la textura/recorte del claro despejado del mapa SoulSilver del hábitat (`getHabitatBackdropUrl(habitat.id)`) con `imageSmoothingEnabled = false` y caché LRU compartida (`backdropImageCache`) para evitar cargas redundantes en iOS Safari.
   - Pre-renderizar la escena estática completa (terreno + nido + separador + props) en un **canvas auxiliar offscreen** (`480×160`) una sola vez por bioma/carga, de modo que cada frame del bucle `requestAnimationFrame` solo copie el fondo pre-renderizado (`drawImage`) y dibuje encima los sprites acompañantes animados + partículas suaves.
3. **Elementos diegéticos temáticos por bioma (pixel-art nítido):**
   - **Área de pareja (`1/4` izquierda):** nido/lecho temático coherente con el tipo de hábitat (p. ej. lecho de hojas/musgo en Planta/Bicho, cojín de piedra volcánica en Fuego, charca/nenúfar en Agua, cristal/nieve en Hielo, altar rúnico en Psíquico/Fantasma, etc.) + partículas sutiles de corazones/chispas cuando `isBreedingActive === true`.
   - **Separador entre pareja y cola:** valla/borde temático por bioma (madera, roca, cristal, valla metálica, seto...) sustituyendo la barra genérica.
   - **Área de cola (`3/4` derecha):** props pixel-art discretos de crianza (comedero/cuenco de bayas, bebedero o tocón) sin tapar los sprites que pasean.
4. **Rendimiento y tests:**
   - Mantener escala entera/pixel-art limpia (`image-rendering: pixelated`), cero re-renders de React por frame y respeto estricto de la memoria en iOS Safari.
   - Validar con `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` y las lecciones del Paso 27/45/46 (sin `object-cover` que recorte sprites, `imageSmoothingEnabled = false`, caché LRU acotada para WebKit iOS).
- No modificar lógica del motor de cría ni el esquema `saveVersion: 2`.
