# Paso 49.0 — Tienda con Subpestañas, Sprites ChirlGold, Cero Spoilers y Mochila Interactiva

* **Estado:** Implementado y fusionado en `main` (`v0.50.0`)
* **Rama ejecutada:** `paso-49` (eliminada tras merge a `main`)
* **Nivel de Complejidad:** Media-Baja
* **Modelo de IA Utilizado:** Gemini 4 Neon

---

## Resumen de Implementación
1. **Extractor de sprites pixel-art `24×24` desde ChirlGold (`scripts/extract-items.py` → `public/items/*.png`):**
   - Extraídos los **24 iconos pixel-art oficiales** (`11,6 KB` totales, precacheados automáticamente por Workbox en la PWA) directamente desde `a/0/1/8` (`RGCN` + `RLCN`) de `Pokemon ChirlGold.nds`, manteniendo 100 % la coherencia artística pixel-art frente a iconos HD.
   - Creados `src/utils/itemAssets.ts` y `src/components/ItemIcon.tsx` (`image-rendering: pixelated`, con fallback al emoji) e integrados en `ShopView`, `BreedingZoneDetail` y `HabitatBreedingPanel`.
2. **Subpestañas en Tienda (`src/views/ShopView.tsx`):**
   - 3 subpestañas: **`💠 Evolutivos`** *(abierta siempre por defecto)*, **`✨ Especiales`** y **`🎒 Mochila`**.
3. **Cero spoilers en los 19 objetos evolutivos (`src/data/items.ts`):**
   - Reescritos `shortEffect` y `description` sin nombres de Pokémon, flechas ni pistas de hábitat, blindado con test unitario en `tests/engine/shopAndZoneItems.test.ts`.
4. **Mochila interactiva con salto directo a Zona de Cría:**
   - Añadida función pura `getItemEquippedLocations(state, itemId)` en `src/engine/shopEngine.ts`.
   - Desplegable en **`🎒 Mochila`** mostrando cada hábitat, `Zona #X` y especie donde está equipado el objeto, con navegación directa (`App.tsx` → `HabitatsView.tsx` → `HabitatBreedingPanel.tsx` → `BreedingZoneDetail.tsx`) para revisarlo y retirarlo con seguridad.
