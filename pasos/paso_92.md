# Paso 92.0 — Combate 2D: Estilo Visual *PokeRivalsRoyale*, Auditoría de Ataques y Evasión de Hazards

* **Estado:** Implementado (`v0.92.0` — fusionado en `main`)
* **Rama ejecutada:** `paso-92` (fusionada y eliminada)
* **Nivel de Complejidad:** Alta (ingeniería de simulación determinista 2D, auditoría masiva de `691` movimientos y renderizado Canvas 2D a 60 fps en iOS Safari sin `shadowBlur`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (razonamiento algorítmico profundo en IA táctica, evasión de hazards sin oscilación y auditoría sistemática de patrones de ataque manteniendo 100 % de determinismo)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.91.0`)
PKFary (`v0.91.0`, `saveVersion: 2`) dispone de un simulador de combate 2D automático determinista (`1v1` / `6v6` con relevos) repartido en:
- `src/engine/battleEngine.ts` (motor principal en coordenadas lógicas `560×420`)
- `src/engine/battlePatterns.ts` (clasificación y ejecución de patrones 2D sobre los `691` movimientos de `src/data/moves.json`)
- `src/engine/battleAi.ts` (IA táctica por rol *melee*/*kiter*/*tanque*/*equilibrado*, *lead aiming*, dash evasivo y escalado de dificultad de Liga `0,25→0,98`)
- `src/components/battleArenaVfx.ts` y `src/components/BattleArenaScene.tsx` (renderer Canvas 2D HGSS adaptable horizontal `560×420` / vertical `-90°` `420×560`, arenas WebP `19/20`, *hitstop* visual y 0 `shadowBlur` para 60 fps en iOS).

### Objetivos del Paso 92.0
1. **Elevación visual estilo *PokeRivalsRoyale* (`battleArenaVfx.ts`, `BattleArenaScene.tsx`):**
   - Refinar gráficos, animaciones de lanzamiento/impacto, telegrafiado de habilidades, estelas *ribbon*, partículas, destellos de crítico/supereficaz y feedback de movimiento/relevo estilo *PokeRivalsRoyale*, manteniendo **estrictamente 0 `shadowBlur`** y presupuesto acotado de partículas para 60 fps estables en iOS Safari.
2. **Auditoría completa de los `691` movimientos (`battlePatterns.ts` + tests):**
   - Auditar sistemáticamente la asignación de arquetipos 2D de los `691` movimientos de `src/data/moves.json` para corregir inconsistencias notorias:
     - *Ascuas* (y equivalentes) como **proyectil** claro (no melee/cercano mal clasificado).
     - Ataques **físicos a distancia** (ej. *Hoja Afilada*, *Lanzarrocas*, *Pedrada*, *Roca Afilada*, *Huesomerang*, *Tumba Rocas*, *Pin Misil*, *Carámbano*, *Semilladora*, etc.) correctamente clasificados en `projectile` / `fan_barrage` / `boomerang` / `ground_hazard` en lugar de forzar embestida cuerpo a cuerpo por tener `category === 'physical'`.
   - Añadir tests automatizados que blinden la clasificación de movimientos representativos de cada familia.
3. **Evasión real de hazards en el suelo (`battleEngine.ts`, `battleAi.ts` + tests):**
   - Implementar detección activa de hazards hostiles en el suelo con **prioridad de salida inmediata** si el Pokémon está dentro de un hazard y **rodeo/evitación** en su desplazamiento normal (sin quedarse oscilando ni inmóvil sobre el área de daño), activa **incluso en gimnasios iniciales como Brock** (dificultad baja).
   - Mantener **100 % de determinismo** (`1×`, `2×`, `4×` y `Saltar` deben producir exactamente el mismo resultado con la misma semilla).

### Criterios de Aceptación y Sanity Check
* `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde con tests nuevos de auditoría de movimientos, evasión de hazards y determinismo) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
