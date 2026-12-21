# Paso 26.0 — Ganancia de XP (`1×`) en Zona de Cría

* **Estado:** Implementado y congelado (`v0.27.0`)
* **Complejidad:** Baja
* **Modelo utilizado:** Gemini 4 Neon

---

## 1. Objetivo
1. Habilitar la subida orgánica de nivel (`1×`) para todos los Pokémon asignados a la **Zona de Cría** (`location === 'breeding'`), tanto en tiempo real como durante la simulación offline (`simulateTick`).
2. Recompensar al jugador con el multiplicador por nivel (hasta `+50 %` en Nv. 100) al jubilar reproductores antiguos hacia los hábitats cuando consigue crías genéticamente mejores.

---

## 2. Decisiones Técnicas Consolidadas
- **Constante de motor (`src/engine/constants.ts`):** `BREEDING_XP_RATE_FACTOR` actualizado de `0` a `1` para mantener la velocidad de XP parametrizada en una sola constante.
- **Motor de evolución/XP (`src/engine/evolutionEngine.ts`):** `processLevelingAndEvolutionTick()` incorpora `current.location === 'breeding'` multiplicando `dtSeconds` por `BREEDING_XP_RATE_FACTOR`. Al exigirse etapa final (o Ditto) para entrar en Zona de Cría, subir de nivel ahí nunca dispara evoluciones inesperadas ni rompe el grupo evolutivo.
- **Compatibilidad:** 100 % retrocompatible con `saveVersion: 1` y sincronización en nube (`xpProgress` ya existía en `PokemonInstance`).
- **Testing (`tests/engine/incubationAndEvolution.test.ts`):** actualizado el test de XP en PC/Evaluación/Cría para verificar que un reproductor en `breeding` sube de nivel exactamente al mismo ritmo (`1×`) que un ejemplar equivalente en `habitat`.

---

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 76/76 tests en verde.
- `npm.cmd run build`: `tsc -b && vite build` + PWA en verde.
