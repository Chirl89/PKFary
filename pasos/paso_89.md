# Paso 89.0 — 14 Fondos Pixel-Art SoulSilver de Expediciones

* **Estado:** Pendiente (en preparación de arte en paralelo)
* **Rama prevista:** `paso-89` (desde `main`, solo en Fase B de integración; Fase A de generación en modo solo-artefactos sin tocar Git)
* **Nivel de Complejidad:** Media (generación pixel-art SoulSilver coherente de `14` fondos panorámicos de captura + integración limpia en `CaptureScene.tsx` con arquitectura extensible `zoneId ?? archetype` y caché PWA `CacheFirst`)
* **Modelo de IA Sugerido:** **Gemini 4 Neon / Image Generator** (generación 1-a-1 de los 14 fondos en modo solo-artefactos con gestión de cuota `503`/`429` y posterior integración rápida en Vite/PWA).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary cerró el Paso 88.0 (*Tutorial Guiado de Bienvenida y Onboarding HGSS*), el Paso 87.0 (*Confirmación y Reemplazo Bidireccional Cría ↔ Equipo*), el Paso 86.0 (*Combate 2D Espectacular*) y el Paso 85.0 (*Expediciones Vivas*), dejando `CaptureScene.tsx` con botones NDS HeartGold/SoulSilver, partículas ambientales por bioma y sprites de combate `160×80` ChirlGold.
Sin embargo, el escenario de captura en `src/components/CaptureScene.tsx` todavía usa gradientes CSS y óvalos sintéticos como plataforma de terreno.

Las `72` zonas icónicas de expedición (`src/data/expeditions.ts`) ya están clasificadas en **`14` arquetipos de terreno** (mismos arquetipos usados por `ExpeditionZoneIcon` en `src/components/ExpeditionIcons.tsx`):
1. `forest`
2. `meadow`
3. `cave`
4. `mountain`
5. `volcano`
6. `water`
7. `ice`
8. `desert`
9. `ruins`
10. `tower`
11. `power`
12. `flower`
13. `dragon`
14. `mystic`

### Objetivos del Paso 89.0
1. **Generación Pixel-Art SoulSilver (`14/14` fondos panorámicos):**
   - Generar `14` fondos pixel-art estilo **Pokémon HeartGold/SoulSilver (Nintendo DS, Gen 4)** con perspectiva clásica de encuentro salvaje (cielo/horizonte arriba, entorno rico en planos medios y **plataforma de terreno natural integrada** donde apoya el Pokémon salvaje — sin Pokémon, sin UI, sin texto, sin marcos).
   - Seguir el protocolo **Fase A (solo-artefactos) → Fase B (integración en rama `paso-89`)** aprendido en `docs/GUIA_LOTES_ARTE_HABITATS.md`:
     - Generar 1 a 1 en `<Artifact Directory Path>/expeditions/` sin tocar Git durante la Fase A.
     - Ante `HTTP 503`: programar espera única `DurationSeconds: 900` (15 min).
     - Ante `HTTP 429` con tiempo de renovación: programar un único temporizador exacto (+30–70 s) o parón limpio si no hay tiempo.
   - Exportar y optimizar a WebP (`public/expeditions/<archetype>.webp`, resolución consistente panorámica ej. `768×432` o `640×360` según relación de aspecto real de `CaptureScene.tsx`).
2. **Integración Extensible (`zoneId ?? archetype`) en `src/components/CaptureScene.tsx`:**
   - Crear un pequeño catálogo/helper (`src/data/expeditionBackdrops.ts` o similar) que resuelva el fondo por `zoneId` (extensible a zonas icónicas futuras) con fallback automático a `archetype` (`public/expeditions/<archetype>.webp`) y fallback seguro al gradiente CSS si falla la carga.
   - Eliminar los óvalos CSS artificiales bajo el Pokémon salvaje conservando únicamente la sombra de contacto elíptica pegada a los pies y las partículas ambientales por bioma del Paso 85.0.
   - Usar `image-rendering: pixelated` y precarga limpia con `import.meta.env.BASE_URL` (compatible con GitHub Pages `/PKFary/`).
3. **Caché PWA y Cobertura Vitest:**
   - Añadir `**/expeditions/**` a `globIgnores` en `vite.config.ts` y regla `runtimeCaching` `CacheFirst` (`pkfary-expeditions-hgss-v1`) para no inflar el precaché inicial de iOS Safari.
   - Añadir test Vitest (p. ej. `tests/data/expeditionBackdrops.test.ts`) verificando que los `14/14` archivos `public/expeditions/<archetype>.webp` existen, no están vacíos y cubren las `72/72` zonas de `EXPEDITION_ZONES`.

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar visualmente varios biomas (`forest`, `cave`, `water`, `volcano`, `ice`, `mystic`) en PC y móvil `390×844` verificando alineación del Pokémon salvaje sobre el terreno y legibilidad de los botones HGSS.
