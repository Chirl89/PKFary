# Paso 55.0 — Congelación Total del PC, Evolución al Subir de Nivel y Rebalanceo de Curva XP

* **Estado:** Implementado y congelado (`v0.55.0`)
* **Rama:** `paso-55` (fusionada en `main`)
* **Nivel de Complejidad:** Baja-Media (motor puro `evolutionEngine.ts` + `gardenEngine.ts` + cobertura Vitest)
* **Modelo de IA Utilizado:** **Gemini Neon (Medium)**

---

## Resumen de Decisiones y Cambios
1. **PC 100 % congelado:** `processLevelingAndEvolutionTick()` ya aplicaba `PC_XP_RATE_FACTOR = 0`, pero no excluía `location === 'pc'` del bloque de evoluciones, provocando que capturas de nivel igual o superior al de evolución (ej. Weedle `Nv. 7–10` en Kanto) evolucionasen en el primer tick dentro de la caja. Ahora `location === 'pc'` no gana XP ni ejecuta comprobaciones evolutivas.
2. **Evoluciones por nivel/hábitat/hora/género 1:1 al subir de nivel:** el check evolutivo se ejecuta **dentro del bucle de subida de nivel** (`trySingleLevelUpEvolution`) disparando como máximo **1 evolución por nivel ganado** (ej. Weedle `Nv. 70` → al subir a `71` evoluciona a Kakuna → al subir a `72` a Beedrill; en `Nv. 100` no vuelve a subir de nivel y no evoluciona). Se conserva la invariancia frente a saltos offline `dt` y la compatibilidad con subidas externas (`forcedLevelUpUids` en `gardenEngine.ts`).
3. **Piedras y objetos evolutivos inmediatos (Opción A):** `trySingleItemEvolution` se evalúa en cada tick fuera del bucle de subida de nivel (para `location !== 'pc'`), manteniendo el requisito de nivel mínimo del objeto (`Nv. 30`/`36`) y permitiendo evolucionar al instante incluso en `Nv. 100` en cuanto se equipa la piedra en la Zona de Cría.
4. **Tier real de línea (`getLineGrowthTier`) y curva XP recalibrada:** sustituido `species.growthTier` por `getLineGrowthTier(species.id)` en `processLevelingAndEvolutionTick()` para que iniciales y pseudo-legendarios suban a su ritmo real (`slow`) desde `Nv. 1`; recalibrada `getSecondsForNextLevel()` (`base 40 s` en `Nv. 1–55` y `(nivel - 55)^1.9 * 0.14` en `Nv. 56–100`: `fast 1→100` en `38 h`, `slow 1→100` en `64,1 h`, `legendary 1→100` en `104,5 h`).
5. **Verificación:** `eslint` 0/0, `vitest` **135/135** y `tsc -b && vite build` PWA 77 entradas en verde.
