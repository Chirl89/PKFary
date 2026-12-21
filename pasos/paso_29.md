# Paso 29.0 — Autosuelta Opción A, Felicidad Global y Termostato de Visitantes 50–60 %

* **Estado:** Congelado (Implementado y fusionado en `main`)
* **Versión resultante:** `0.30.0`
* **Complejidad:** Media
* **Modelo utilizado:** Gemini 4 Neon (recomendado: Gemini 4 Neon / Claude Sonnet 5.5)

---

## 1. Objetivos y Decisiones Acordadas
1. **Autosuelta inteligente si el hábitat destino está lleno (Opción A):**
   - Si el hábitat destino (`targetHabitatId`) está lleno, intentar primero enviar al 2.º hábitat compatible desbloqueado con hueco (especies de doble tipo, eligiendo el de menor porcentaje de ocupación).
   - Si todos los hábitats compatibles están llenos, comparar el valor en `₽` (`calculateVisitorCaptureReward`) del recién llegado frente al ocupante más barato del hábitat destino (excluyendo Shinies y Legendarios) y sustituirlo si vale más `₽`.
2. **Felicidad (`😊`) basada en techos globales absolutos:**
   - Eliminar la penalización al expandir/desbloquear hábitats (`totalExhibited / totalUnlockedCapacity`) y sustituirla por 5 bloques sobre objetivos globales del juego (`0..100`): Hábitats activos (`15`, sobre `18`), Población exhibida (`25`, `sqrt` sobre `1.000`), Variedad global (`35`, `sqrt` sobre `1.000`), Calidad genética media (`15`) y Especiales (`10`, `sqrt` sobre `50` ponderando Legendarios `×3` + Shinies `×1`).
3. **Termostato de visitantes centrado en 50–60 % por hábitat y cuenta atrás estable:**
   - Calcular la presión de ocupación solo sobre hábitats poblados (`0.5 × mediaActivos + 0.5 × maxOcupación`) con modulador centrado en `55 %` (`0.40×` vacío → `1.0×` en `55 %` → `5.0×` lleno) y suelo mínimo de `2 s` en *endgame*.
   - Priorizar el hábitat con mayor `%` de ocupación (`fillRatio`) manteniendo encuentros 100 % equiprobables entre todos los ejemplares del hábitat.
   - Estabilizar `visitorIntervalSeconds` sobre `targetSatisfaction` (evitando deriva ascendente mientras converge la felicidad) y mostrar cuenta atrás real `Próximo visitante` (`nextVisitorInSeconds`) en `SafariHeader.tsx`.

## 2. Verificación
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: **83/83 tests Vitest** en verde.
- `npm.cmd run build`: `tsc -b && vite build` PWA en verde (`17 entries`).
