# Paso 65.0 — Rediseño Minimalista de Hábitats con Popups HGSS (+ micro-lote arte)

* **Estado:** Implementado y congelado (`v0.66.0`, fusionado en `main`)
* **Rama ejecutada:** `paso-65` (eliminada tras merge a `main`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Utilizado:** Gemini Neon (Medium) + `image-generator`

---

## Resumen de lo Implementado
1. **Botón compacto `↑` de Mejora de Área en `HabitatScene.tsx`:** agrupado con `↻` en `top-2.5 right-2.5`, resaltado si hay saldo suficiente y con indicador `MAX` en `Nv. 10`, abriendo `HabitatUpgradeModal` (plazas, visibles en ruta, topes de Zonas de Cría/Incubadoras y compra directa).
2. **Limpieza vertical de `HabitatsView.tsx` + 4 ventanas métricas clicables:** eliminados todos los paneles inferiores y sustituidos por `Ocupación` (`HabitatOccupancyModal`: Alojados + ranura única de huecos libres → Disponibles compatibles con confirmación `⚠️`), `Variedad` (`HabitatVarietyModal`: 1 línea por especie en el hábitat con `×N`, sin datos de PC/Cría), `Especiales` (`HabitatSpecialsModal`: listado con aportación exacta `+PE` por Shiny/Legendario/Perfecto) y `Capturas (10)` (`HabitatCapturesModal`: acumulado en `₽` de las 10 últimas capturas en tarjeta y pestañas `10 últimas` / `Top 10 caras`).
3. **Micro-lote de Arte SoulSilver (`2/2`):** integrados `public/breeding/veneno.webp` (`27,6 KB`) y `public/breeding/tierra.webp` (`23,8 KB`) en `480×160` WebP y registrados en `DEDICATED_BREEDING_ZONES` (`8/18` Zonas de Cría dedicadas).
4. **Validación:** `eslint` `0/0`, `vitest` `148/148`, `tsc -b && vite build` PWA `77` entradas en verde, manteniendo `saveVersion: 2` intacto.
