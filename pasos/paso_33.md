# Paso 33.0 — Desbloqueo de Legendarios tras Completar No-Legendarios por Región

* **Estado:** Implementado y fusionado en `main` (`v0.34.0`)
* **Rama:** `paso-33` (fusionada y eliminada)
* **Complejidad:** Baja-Media
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo
Impedir que los Pokémon Legendarios/Singulares aparezcan en expediciones o delaten en qué zona se encuentran hasta que el jugador haya capturado el 100 % de las especies no-legendarias de esa región (`146/146` en Kanto y su equivalente en las 9 regiones).

## 2. Decisiones Técnicas
* **Progreso regional de no-legendarios (`src/data/regions.ts`):** Ampliado `RegionDexProgress` con `nonLegendaryDiscovered`, `nonLegendaryTotal` y `legendariesUnlocked`, y añadido `areRegionLegendariesUnlocked(regionId, discoveredSpeciesIds)` aplicable automáticamente a las 9 regiones.
* **Bloqueo en el motor (`src/engine/expeditionEngine.ts`):** `getZoneEncounterPool(zone, discoveredSpeciesIds)` devuelve `legendaries: []` y excluye Legendarios de `all` mientras `!areRegionLegendariesUnlocked(...)`; `canStartExpedition` bloquea además `useLegendaryRadar: true` con mensaje explícito.
* **UI sin spoilers de ubicación (`src/views/ExpeditionView.tsx`):** La cabecera regional mantiene `X/total` (ej. `X/151` en Kanto, sin banners ni porcentajes extra), mientras cada tarjeta de zona oculta el badge `♛`, oculta `✨ Radar Legendario` y calcula `Vistos`, `Capturados` y `✓ 100%` solo sobre especies no-legendarias hasta completar el 100 % de no-legendarios de la región.

## 3. Verificación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 14/14 suites, 88/88 tests en verde.
* `npm.cmd run build`: `tsc -b && vite build` sin avisos, PWA precache con 53 entradas.
