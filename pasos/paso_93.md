# Paso 93.0 — Habilidades y Climas en Combate 2D

* **Estado:** Implementado (`v0.93.0`, fusionado en `main`)
* **Rama prevista:** `paso-93` (desde `main`)
* **Nivel de Complejidad:** Alta (ingeniería de simulación determinista 2D con efectos de clima, daño periódico, multiplicadores elementales/velocidad y activación fiel de habilidades clave sin romper el determinismo)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (diseño modular y determinista del sistema de climas y habilidades en `battleEngine.ts` preservando invariancia bit-a-bit entre `1×`, `2×`, `4×` y `Saltar`)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.92.0`)
PKFary (`v0.92.0`, `saveVersion: 2`) cuenta con un simulador de combate 2D automático determinista (`1v1` / `6v6` con relevos) modularizado en:
- `src/engine/battleEngine.ts` (motor principal `560×420`, cooldowns, proyectiles, hazards, buffs/debuffs y estados)
- `src/engine/battlePatterns.ts` (`resolveEffectiveArchetype2D` y patrones 2D auditados sobre los `691` movimientos de `src/data/moves.json`)
- `src/engine/battleAi.ts` (roles tácticos, *lead aiming*, evasión/rodeo de hazards `computeHazardAvoidanceSteering` y dificultad de Liga `0,25→0,98`)
- `src/components/battleArenaVfx.ts` y `src/components/BattleArenaScene.tsx` (renderer Canvas 2D estilo *PokeRivalsRoyale* sin `shadowBlur`, ondas de choque, flash de impacto, telegrafiados progresivos, *squash & stretch* y *chip bar*).
- Las `1.052` especies ya tienen habilidades oficiales Gen 9 en español de España (`src/data/species.json`, `286` habilidades) y `BattleTeamMember` conserva `ability`.

### Objetivos del Paso 93.0
1. **Sistema de Climas en Combate 2D (`src/engine/battleWeather.ts` o módulo dedicado + `battleEngine.ts`):**
   - Implementar los 4 climas clásicos con duración controlada (p. ej. `12–15 s` en tiempo real de arena, reemplazables al invocar otro clima):
     - **Sol (`sun`):** potencia movimientos de tipo Fuego (`×1,35`), reduce Agua (`×0,65`), acelera/habilita sinergias solares.
     - **Lluvia (`rain`):** potencia movimientos de tipo Agua (`×1,35`), reduce Fuego (`×0,65`).
     - **Tormenta de Arena (`sandstorm`):** daño residual periódico a tipos no Roca/Tierra/Acero y bono defensivo especial (`SpD`) a tipo Roca.
     - **Nieve / Granizo (`snow`):** bono defensivo físico (`Def`) a tipo Hielo (Gen 9) o daño residual leve según decisión con Carlos en planificación.
   - Activación mediante movimientos climáticos (*Día Soleado*, *Danza Lluvia*, *Tormenta Arena*, *Paisaje Nevado*/*Granizo*) y **habilidades climáticas** al entrar al combate (*Sequía*, *Llovizna*, *Chorro Arena*, *Nevada*).
   - Feedback visual atmosférico en `BattleArenaScene.tsx` / `battleArenaVfx.ts` (gotas de lluvia, partículas de arena, copos de nieve, tinte cálido solar + badge de clima en el HUD) manteniendo `0 shadowBlur` y 100 % determinismo.
2. **Sistema de Habilidades Clave en Combate 2D (`src/engine/battleAbilities.ts` + `battleEngine.ts`):**
   - Crear un registro limpio y extensible de habilidades con impacto real en combate 2D (por nombre oficial ES de `species.json`), cubriendo al menos:
     - **Climáticas (al entrar):** *Sequía*, *Llovizna*, *Chorro Arena*, *Nevada*.
     - **Velocidad / potencia bajo clima:** *Clorofila*, *Nado Rápido*, *Ímpetu Arena*, *Quitanieves*, *Poder Solar*.
     - **Inmunidades / absorciones elementales:** *Levitación*, *Absorbe Agua*, *Absorbe Fuego*, *Absorbe Elec*, *Pararrayos*, *Colector*, *Herbívoro*, *Piel Seca*.
     - **Entrada / stats / contacto / ofensivas clave:** *Intimidación*, *Espesura*, *Mar Llamas*, *Torrente*, *Enjambre*, *Agallas*, *Potencia*/*Energía Pura*, *Adaptable*, *Experto*, *Robustez* (resiste un golpe letal desde PS llenos a `1 PS`), *Cabeza Roca*, *Piel Tosca*/*Punta Acero*, *Cuerpo Llama*/*Elec. Estática*/*Punto Tóxico*.
   - Emitir texto flotante y entrada de log limpia cuando una habilidad relevante se active (ej. `¡Intimidación!`, `¡Levitación!`, `¡Robustez!`, `¡Llovizna!`).
3. **Determinismo y Cobertura Vitest:**
   - Garantizar **100 % de determinismo** entre `1×`, `2×`, `4×` y `Saltar`.
   - Añadir suite de tests Vitest cubriendo climas, activación al entrar/relevo, inmunidades, *Robustez*, multiplicadores climáticos y determinismo bit-a-bit.

### Criterios de Aceptación y Sanity Check
* `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde con la nueva suite de habilidades y climas) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).

---

### Decisiones Técnicas Acordadas con Carlos (Pre-Implementación)
- **Nieve Gen 9 unificada:** `Paisaje Nevado`, `Granizo` y `Nevada` invocan el mismo clima `snow` (`+35 % Def` a tipo Hielo, sin daño residual), diferenciando Hielo de `sandstorm` (`1/16` PS cada `2,5 s` + `+35 % SpD` a Roca).
- **Sinergias climáticas incluidas:** `Rayo Solar` y `Cuchilla Solar` sin carga en Sol (y `×0,5` daño bajo Lluvia/Arena/Nieve); `Trueno` y `Vendaval` con precisión `100 %` en Lluvia; `Ventisca` con precisión `100 %` en Nieve.
- **Pruebas rápidas de clima en `DEV`:** añadir un selector rápido **solo-dev (`import.meta.env.DEV`)** para forzar un clima inicial (`Sol` / `Lluvia` / `Arena` / `Nieve`) en el siguiente combate sin alterar los datos reales de la Liga en producción.
