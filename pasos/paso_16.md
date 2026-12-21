# Paso 16.0 — Zona de Cría, Ordenación por Atención y Evaluación en Etapa Final / por Género

* **Estado:** Implementado (`v0.17.0`, fusionado en `main` y congelado)
* **Complejidad:** Media (Motor genético/cría + UI + Tests)
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon

---

## 1. Objetivo
Reenfocar la antigua pestaña `PC Hub` en su función real dentro del bucle de juego (**Zona de Cría**) y eliminar fricciones de evaluación genética y emparejamiento:
1. **Renombrado de interfaz (`PC Hub` → `Zona de Cría`):** Pestaña `🧬 Zona de Cría` (`Cría` en móvil) y textos visibles de `Reserva` / `Retirar`, preservando `location: 'pc'` y `saveVersion: 1` intactos.
2. **Ordenación en Zona de Cría con `Requiere atención` por defecto:** Priorizar automáticamente las especies con evolución ramificada pendiente (`✨ Evo`), mejor reproductor listo por género (`⬆️ Mejor ♂`/`♀`), pareja completable (`💞 Pareja lista`) o cría pausada (`⏸ Cría 5/5`), junto con opciones de ordenación por *N.º Pokédex*, *Nombre (A–Z)*, *Mejor puntuación genética* y *Cantidad*.
3. **Evaluación proyectada a la última etapa evolutiva:** Evaluar naturaleza ★, habilidad ★ (siguiendo la cadena evolutiva real) y `calculateGeneticScore()` sobre la etapa final del grupo (ej. *Caterpie* evaluado como *Butterfree*), evitando falsos positivos como *Caterpie Firme* superando a *Butterfree Modesto*.
4. **Evaluación estricta por género y bloqueo de parejas inválidas:**
   - Impedir asignar dos ejemplares del mismo género (`♂+♂`, `♀+♀`), `Ditto+Ditto` o `Sin género + Sin género` en la misma Zona de Cría (tanto en motor como en UI), con migración defensiva de partidas previas y botón rápido **Reemplazar ♂ / ♀** en 1 clic.
   - Comparar mejoras de cría y priorizar la retención del Top 5 en `autoRelease` estrictamente contra el reproductor del mismo género (solo candidatos en reserva/PC en etapa final disparan alerta visual).

---

## 2. Decisiones Técnicas Clave
* **Fuente única de remapeo de habilidades:** `remapAbilityForEvolution()` se centralizó en `src/engine/pokemonFactory.ts` y es compartida por `evolutionEngine.ts` y `projectAbilityToEvaluationSpecies()` para garantizar que el score proyectado coincida al 100 % con la evolución real.
* **Sin falsas alarmas por pre-evoluciones ni hábitats:** Las pre-evoluciones con mejor score proyectado se protegen en el Top 5 del backlog, pero la alerta visual *"Requiere atención"* solo se activa sobre ejemplares en **etapa final** alojados en **reserva/PC** (`location === 'pc' || 'evaluation'`).
* **Badge vivo en `NavBar`:** Sustituido el antiguo contador inactivo (`location === 'evaluation'`) por `countGroupsNeedingAttention(state)`.

---

## 3. Archivos Tocados
* `src/engine/pokemonFactory.ts`
* `src/engine/evolutionEngine.ts`
* `src/engine/habitatEngine.ts`
* `src/engine/expeditionEngine.ts`
* `src/store/gameStore.ts`
* `src/App.tsx`
* `src/components/NavBar.tsx`
* `src/views/PcHubView.tsx`
* `src/components/SpeciesDetailSheet.tsx`
* `src/views/HabitatsView.tsx`
* `src/components/HabitatScene.tsx`
* `src/components/CaptureScene.tsx`
* `tests/engine/pokemonFactoryAndHabitats.test.ts`
* `tests/engine/backlogAndFinalStageGroups.test.ts`
