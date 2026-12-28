# Paso 67.0 — Ajuste de Felicidad sin Hábitats Activos (Opción A) y Arte Lucha/Psíquico

* **Estado:** Implementado y fusionado en `main` (`v0.68.0`)
* **Rama ejecutada:** `paso-67` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Baja
* **Modelo de IA Sugerido:** **Gemini 4 Carbon / Hydrogen** + `image-generator`

---

## Alcance Acordado con Carlos
1. **Felicidad del Safari sin puntos por hábitats activos (Opción A):**
   - Retirar `habitats` (`15` pts) y `SATISFACTION_HABITATS_CAP` del cálculo de felicidad en `src/engine/constants.ts` y `src/engine/economyEngine.ts` (los hábitats activos ya aportan variedad de entrenadores especialistas).
   - Redistribuir los `15` puntos en los 4 pilares reales (`100` pts totales):
     - **Población exhibida (`0..1000`):** `30` pts *(antes 25)*
     - **Variedad global (`0..1000` esp.):** `40` pts *(antes 35)*
     - **Calidad genética media (IVs y ★):** `20` pts *(antes 15)*
     - **Especiales (`✨` y `♛`):** `10` pts *(sin cambios)*
   - Actualizar el modal de desglose de Felicidad en `src/components/SafariHeader.tsx` y los tests en `tests/engine/rebalanceAndEggShop.test.ts` (verificando `0/100` en Safari vacío e invariancia al desbloquear un hábitat vacío).
2. **Micro-lote de Arte SoulSilver (`2/2`):**
   - Generación, recorte `480×160` WebP y registro en `DEDICATED_BREEDING_ZONES` (`src/components/breedingZoneBackdrop.ts`) de:
     - `public/breeding/lucha.webp` (`27,4 KB`)
     - `public/breeding/psiquico.webp` (`26,9 KB`)
   - Completadas **`12/18`** Zonas de Cría dedicadas (`fuego`, `bicho`, `planta`, `agua`, `normal`, `volador`, `veneno`, `tierra`, `roca`, `electrico`, `lucha`, `psiquico`).
