# Paso 50.0 — Autosustitución de Padres, Control de Mejores en Cola y Alertas `⚠️` en Cascada

* **Estado:** Implementado y congelado (`v0.51.0` en `main`)
* **Rama ejecutada:** `paso-50` (fusionada en `main`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Utilizado:** Gemini 4 Neon

---

## Resumen de Implementación
1. **Opciones de automatización en Zona de Cría (`saveVersion: 2` retrocompatible):**
   - `autoReplaceBreeders?: boolean` (default `false`): sustituye automáticamente a un progenitor cuando una cría en etapa final de la cola lo supera en puntuación genética (o al aparecer pareja natural frente a Ditto), asumiendo el reinicio de afinidad y enviando al padre anterior al hábitat (protegiendo siempre a Ditto único y a Shinies intocables hacia el PC).
   - **Regla de mejor candidato pendiente por género:** con `autoReplaceBreeders = true` y `autoRelease = true`, la cola solo retiene el mejor candidato pre-evolucionado de cada género (`1 ♂`, `1 ♀` o `1` sin género), liberando al hábitat los inferiores del mismo género (ej. `+3` desplazado por `+4`).
   - `autoReleaseKeepUpgrades?: boolean` (default `true`): permite desactivar la retención de mejoras en cola para enviar todas las crías no-intocables al hábitat.
2. **Símbolo de atención `⚠️` en cascada (3 niveles + tarjetas):**
   - **Nivel 1 (`NavBar.tsx` + `App.tsx`):** badge `⚠️ N` en la pestaña `🌿 Hábitats` (PC y móvil), retirando además el badge legacy obsoleto de `📦 PC`.
   - **Nivel 2 (`HabitatsView.tsx`):** badge `⚠️` en cada celda del panel `2×9` (PC) y en cada fila + cabecera del desplegable móvil.
   - **Nivel 3 (`HabitatsView.tsx` + `HabitatBreedingPanel.tsx`):** badge `⚠️ N` en el botón `🧬 Zonas de Cría` y en cada tarjeta con atención pendiente (incluyendo falta de objeto evolutivo y `pendingEvolution`), con alto contraste (`bg-slate-950 border-amber-400/70 text-amber-300`).
3. **Herramienta dev local:** restaurado botón `⏩ +2 horas` (`devFastForwardSeconds(7200)`) en `SettingsModal.tsx` protegido con `import.meta.env.DEV`.
4. **Verificación:** `eslint` 0/0, `vitest` **126/126** (+3 tests nuevos en `tests/engine/breedingZonesV2.test.ts`), `tsc -b && vite build` PWA 77 entradas en verde.
