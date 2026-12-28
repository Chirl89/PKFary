# Paso 60.0 — Iconos Pixel-Art HGSS en Expediciones

* **Estado:** Implementado y congelado (`v0.61.0`, integrado en `main`)
* **Rama ejecutada:** `paso-60` (fusionada y eliminada)
* **Nivel de Complejidad:** Baja-Media (catálogo SVG pixel-art `16×16`, tipado de iconos en datos y reemplazo en vistas/modales de Expediciones sin tocar motor ni `saveVersion: 2`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5**

---

## Resumen de Implementación
1. **Nuevo módulo `src/components/ExpeditionIcons.tsx`:**
   - `RegionEmblemIcon`: 9 emblemas pixel-art `16×16` (`shapeRendering="crispEdges"`) derivados directamente de `RegionId` (Kanto hoja, Johto campana, Hoenn ola/orbe, Sinnoh Monte Corona, Teselia rayo, Kalos estrella, Alola hibisco, Galar/Hisui escudo real, Paldea cristal Teracristal).
   - `ExpeditionZoneIcon`: 14 arquetipos pixel-art `16×16` (`forest`, `meadow`, `cave`, `mountain`, `volcano`, `water`, `ice`, `desert`, `ruins`, `tower`, `power`, `flower`, `dragon`, `mystic`) estilo mapa Pokégear HGSS, evitando revelar tipos de fauna (regla Paso 43).
2. **Badges pixel-art en `src/components/PixelIcons.tsx`:**
   - Añadidos `LockIcon` y `CrownIcon` para reemplazar `🔒` y `♛` en la pestaña y modal de Expediciones junto con `TicketIcon` y `SparkleIcon`.
3. **Datos y UI:**
   - Definido `ExpeditionZoneIconId` en `src/data/expeditions.ts` (evitando dependencia `data -> components`) y mapeadas las 72/72 zonas icónicas.
   - Eliminado el campo emoji `icon` de `RegionConfig` en `src/data/regions.ts`.
   - Actualizados `src/views/ExpeditionView.tsx`, `src/components/ExpeditionDetailModal.tsx` y `src/components/SpeciesDetailSheet.tsx`.

## Validación Final
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npx.cmd vitest run --no-file-parallelism`: 19/19 suites, 140/140 tests en verde.
* `npm.cmd run build` (`tsc -b && vite build`): build limpio y precaché PWA (77 entradas).
