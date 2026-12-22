# Paso 45.0 — 6 Hábitats Artísticos Faltantes (SoulSilver)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución tras `"procede"`)
* **Rama prevista:** `paso-45` (desde `main` `v0.45.0`)
* **Nivel de Complejidad:** Media (producción de 6 mapas pixel-art `768×384` WebP estilo SoulSilver + sus máscaras de colisión exactas `24×12` en `src/data/habitatCollisions.ts`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (o apoyo de `image-generator` para bocetos base + refinado pixel-art/WebP y calibración de colisiones en `src/data/habitatCollisions.ts`).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.45.0` (`main`, `eslint` 0/0, `vitest` 107/107, `tsc -b && vite build` PWA 53 entradas en verde). En el Paso 44.0 se implementó el esquema `saveVersion: 2` con Zonas de Cría e Incubadoras separadas por hábitat (`Nv. 1→10`), fase de Afinidad `60/40` (`½` incubación), XP exclusiva en hábitats/zonas de cría (`0×` en PC), motor genérico de evolución por hábitat (`Eevee` con vista previa sin spoilers), canvas compacto `480×160` (`1/4` pareja vs `3/4` cola) y rejilla de 6 IVs + avisos globales de último género / locales de mejor reproductor.

Actualmente, 12 de los 18 hábitats tienen mapas pixel-art SoulSilver únicos (`768×384` WebP en `public/habitats/`), mientras que **6 hábitats** (`hielo`, `fantasma`, `siniestro`, `acero`, `hada`, `dragon`) usan variantes espejadas/recoloreadas de otros biomas.

### Objetivo del Paso 45.0
1. **Crear 6 mapas pixel-art SoulSilver únicos (`768×384` WebP)** en `public/habitats/` para:
   - `hielo.webp` (Glaciar / tundra nevada HGSS con lagos helados y pinos nevados)
   - `fantasma.webp` (Bosque/Torre espectral con lápidas, niebla y claros)
   - `siniestro.webp` (Claro nocturno / cañón sombrío con rocas oscuras y luna)
   - `acero.webp` (Mina / meseta metálica con vetas minerales y vías)
   - `hada.webp` (Claro encantado con flores rosadas, setas luminosas y arroyo)
   - `dragon.webp` (Santuario / Guarida Dragón estilo Ciudad Endrino HGSS)
2. **Calibrar sus 6 máscaras de colisión exactas `24×12`** en `src/data/habitatCollisions.ts` para que ningún Pokémon acompañante camine sobre árboles, agua profunda, muros o bordes.
3. **Verificar visualmente y con tests** que los `18/18` hábitats cargan su fondo único sin errores, mantienen proporción `2:1` en `HabitatScene.tsx` y siguen excluidos del precaché masivo de Workbox (`globIgnores: ['**/habitats/**']`, servidos con `CacheFirst`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` (`image-rendering: pixelated`, `100dvh`, caché PWA `CacheFirst`).
- Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).
