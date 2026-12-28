# Paso 66.0 — Tarjetas Inferiores de Incubadoras y Zonas de Cría en Hábitats (+ micro-lote arte)

* **Estado:** Implementado y congelado (`v0.67.0`, fusionado desde `paso-66` en `main`)
* **Rama:** `paso-66` → `main` (`v0.67.0`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Utilizado:** Gemini Neon (Medium) + `image-generator`

---

## Alcance Final Ejecutado
1. **Eliminación de la barra/botón superior en `HabitatsView.tsx`:**
   - Retirada la barra superior de `🧬 Zonas de Cría` encima de `HabitatScene` y eliminadas las props huérfanas `initialBreedingTarget` / `onConsumeBreedingTarget`.
   - Al seleccionar otro hábitat, la vista vuelve automáticamente a `'safari'`.
2. **Dos tarjetas compactas HGSS inferiores (Opción A, 0 scroll en `Nv. 10`):**
   - **`🥚 Incubadoras`:** muestra `X / Y` activas y tiempo del próximo huevo en eclosionar (o coste de ampliación), abriendo `HabitatIncubatorsModal` (`src/components/HabitatModals.tsx`) con huevos ordenados por menor tiempo restante, barras de progreso, huecos libres y compra `+ Incubadora`.
   - **`🧬 Zonas de Cría`:** muestra `X / Y` ocupadas y badge `⚠️ N` (borde ámbar) si hay avisos, abriendo `HabitatBreedingPanel.tsx` simplificado (sin el bloque duplicado de incubadoras y con botón `← Volver a {Hábitat}`).
3. **Micro-lote de Arte SoulSilver (`2/2`, `10/18` Zonas de Cría dedicadas):**
   - Generados, recortados a `480×160` WebP e integrados `public/breeding/roca.webp` (`25,6 KB`) y `public/breeding/electrico.webp` (`27,1 KB`) en `DEDICATED_BREEDING_ZONES` (`src/components/breedingZoneBackdrop.ts`).

## Validación de Cierre
- `npm.cmd run lint`: 0 errores / 0 warnings.
- `npx.cmd vitest run --no-file-parallelism`: 20/20 suites, **148/148** tests en verde.
- `npm.cmd run build`: `tsc -b && vite build` PWA 77 entradas en verde (`saveVersion: 2` intacto).
