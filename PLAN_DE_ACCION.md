# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.2.0`
* **Rama de Trabajo:** `main`
* **Repositorio:** `https://github.com/Chirl89/PKFary`
* **Última Actualización:** `2026-12-18`

---

## 1. Tabla de Estado

| número de punto | punto | breve descripción | modelo sugerido | estado (implementado, en curso, pendiente) |
| :---: | :--- | :--- | :---: | :---: |
| 0.0 | Definición del Plan y Arquitectura | Diseño de mecánicas, `ARQUITECTURA.md` y desglose de hitos (CERO CÓDIGO) | Claude Opus 5.5 / Orchestrator | implementado |
| 1.0 | Inicialización, PWA y Catálogo ChirlGold | Base Vite+React+TS+Tailwind+PWA, extractor ChirlGold (1.052 especies, formas regionales `10000+`, evoluciones por nivel y ramificadas, `bestNatures`/`bestAbilities` ★, 100% sprites Gen 5), 18 hábitats base con MOs y `SaveRepository` local | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 2.0 | Motor de Simulación del Safari | Lógica pura (`src/engine/`) + tests Vitest: economía por variedad/calidad genética/especiales, satisfacción, regalos de huevos, 18 hábitats (inicio Bicho, doble tipo), Zona de Cría por especie (4 reproductores + evaluación), herencia 3+3 IVs con mutación, suelta automática, evoluciones por nivel + ramificadas heredables, Ditto, Legendarios e incubadoras | Claude Opus 5.5 | en curso |
| 3.0 | PC Hub por Especie y Vista de Hábitats | UI responsive iOS/ROG Ally X/PC: PC Hub agrupado por especie (estilo HOME: Cría/Evaluación/Hábitat, ★ naturaleza/habilidad, suelta automática y hábitat destino, selector de evolución ramificada), vista visual animada de hábitats y Zona de Incubadoras | Claude Sonnet 5.5 | pendiente |
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y diseño/compra de mejoras de área por hábitat (a calibrar tras probar la economía) | Claude Sonnet 5.5 | pendiente |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | pendiente |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | pendiente |

---

## 2. Bitácora de Siguientes Pasos

### Paso 2.0 (Siguiente): Motor de Simulación del Safari (`v0.2.0` → `v0.3.0`)
* **Nivel de Complejidad:** Alta (Lógica algorítmica pura, simulación por delta de tiempo `dt`, genética 3+3 IVs con mutación, economía y evoluciones ramificadas heredables).
* **Modelo Sugerido:** `Claude Opus 5.5` (diseño y ejecución del motor determinista en `src/engine/` con cobertura completa en Vitest y cero acoplamiento a React/DOM).
* **Justificación:** Concentra todas las fórmulas centrales del juego (cría, herencia genética, suelta automática, economía por variedad/calidad/Legendarios, satisfacción y eclosión offline-friendly) donde un error de diseño propagaría efectos colaterales al resto de pasos.
* **Detalle autocontenido:** Ver `pasos/paso_2.md`. En pausa hasta `/clear`, comando **`siguiente paso`** y autorización **`procede`** de Carlos.
