# Paso 10.0 — XP en PC/Eval, Huevos 64×64, Prados Ilustrados, Capacidad 100 y Estabilidad iOS/Nube

* **Estado:** Implementado y congelado (`v0.11.0`)
* **Rama:** `paso-10` (fusionada en `main` y eliminada)
* **Complejidad:** Alta
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon

## Alcance ejecutado
1. **XP a `1×` en `pc` y `evaluation`; `0×` en `breeding`:** permite evolucionar ejemplares protegidos sin exponerlos a capturas en hábitats, manteniendo congelado el nivel de los reproductores.
2. **Huevos pixel-art `64×64` (SVG RLE):** sombreado esférico de 4 tonos, dithering, 9 patrones detallados y ~10 nodos `<path>` por huevo.
3. **18 prados ilustrados + 1 sprite por especie sin texto:** `HabitatBackdrop.tsx` + `HabitatScene.tsx` con tope visual de 16 especies rotables y apertura directa de `SpeciesDetailSheet` al tocar un sprite.
4. **Capacidad escalable de hábitats (`12 → 100` en 10 niveles):** `HABITAT_CAPACITY_BY_LEVEL` + migración automática al alza (`syncHabitatCapacitiesToCurve`).
5. **Rediseño de Zona de Cría:** tarjetas compactas con Naturaleza ★, Habilidad ★, IVs %/Score y rejilla de 6 IVs coloreados.
6. **Estabilidad iOS PWA + Login persistente + Auto-sync Nube:** vistas sin cuelgues lazy + `TabErrorBoundary`, `initializeAuth` persistente con popup-first en iOS, auto-sync iOS ↔ PC con ancla de timestamp real e indicador `☁️` en `SafariHeader`.

## Verificación
* `npm.cmd run lint`: 0 errores, 0 warnings.
* `npm.cmd run test`: 58/58 tests en verde (13 suites).
* `npm.cmd run build`: `tsc -b && vite build` PWA OK.
