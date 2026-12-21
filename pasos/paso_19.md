# Paso 19.0 — Autosuelta por Mejoras, Última Etapa Evolutiva y Bono por Evolución

* **Estado:** Cerrado (`v0.20.0`, fusionado en `main`)
* **Fecha:** 2026-12-21
* **Complejidad:** Media
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo
Permitir elegir en la autosuelta entre dinero rápido (soltar/enviar pre-evoluciones al instante) o esperar a que evolucionen a su última etapa evolutiva, limpiando además la Reserva para conservar únicamente mejoras reales de los reproductores y garantizando un incentivo económico en todas las líneas evolutivas.

## 2. Decisiones Técnicas Aplicadas
1. **Autosuelta inteligente solo para mejoras de padres (`enforceAutoReleaseForGroup`):** con `autoRelease = true` y al menos 1 reproductor activo, solo permanecen en Reserva los Shinies intocables y ejemplares que mejoren al reproductor de su género (o completen pareja si falta género), con tope 5; con `0` reproductores se mantiene salvaguarda Top 5.
2. **Opción `autoReleaseFinalStageOnly` (`saveVersion: 1` retrocompatible):** los excedentes que aún no estén en su última etapa evolutiva se retienen en Reserva ganando XP (`1×`) hasta evolucionar; al llenar 5 huecos la cría entra en pausa pasiva `⏳ Esperando evo` (`pauseReason: 'waiting_evolution'`) sin alerta crítica.
3. **Barrido automático al evolucionar (`evolutionEngine.ts`):** `processLevelingAndEvolutionTick()` y `chooseEvolutionBranch()` ejecutan `enforceAutoReleaseForGroup()` en cuanto un ejemplar en Reserva alcanza su etapa final, enviándolo al hábitat destino (compatible incluso con su 2.º tipo) o soltándolo al instante.
4. **Bono económico por evolución (`getEvolutionStageIndex`):** `calculateVisitorCaptureReward()` suma `+0 / +1 / +2 ₽` según la profundidad evolutiva (ej. *Caterpie* `x`, *Metapod* `x+1`, *Butterfree* `x+2`).

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 71/71 tests Vitest en verde.
- `npm.cmd run build`: `tsc -b && vite build` PWA en verde.
