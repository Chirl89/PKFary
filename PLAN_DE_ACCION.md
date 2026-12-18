# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.4.0`
* **Rama de Trabajo:** `main`
* **Repositorio:** `https://github.com/Chirl89/PKFary`
* **Última Actualización:** `2026-12-18`

---

## 1. Tabla de Estado

| número de punto | punto | breve descripción | modelo sugerido | estado (implementado, en curso, pendiente) |
| :---: | :--- | :--- | :---: | :---: |
| 0.0 | Definición del Plan y Arquitectura | Diseño de mecánicas, `ARQUITECTURA.md` y desglose de hitos (CERO CÓDIGO) | Claude Opus 5.5 / Orchestrator | implementado |
| 1.0 | Inicialización, PWA y Catálogo ChirlGold | Base Vite+React+TS+Tailwind+PWA, extractor ChirlGold (1.052 especies, formas regionales `10000+`, evoluciones por nivel y ramificadas, `bestNatures`/`bestAbilities` ★, 100% sprites Gen 5), 18 hábitats base con MOs y `SaveRepository` local | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 2.0 | Motor de Simulación del Safari | Lógica pura (`src/engine/`) + tests Vitest: economía por variedad/calidad genética/especiales, satisfacción, regalos de huevos, 18 hábitats (inicio Bicho, doble tipo), Zona de Cría por especie (4 reproductores + evaluación), herencia 3+3 IVs con mutación, suelta automática, evoluciones por nivel + ramificadas heredables, Ditto, Legendarios e incubadoras | Claude Opus 5.5 | implementado |
| 3.0 | PC Hub por Especie y Vista de Hábitats | UI responsive iOS/ROG Ally X/PC: PC Hub agrupado por especie (estilo HOME: Cría/Evaluación/Hábitat, ★ naturaleza/habilidad, suelta automática y hábitat destino, selector de evolución ramificada), vista visual animada de hábitats y Zona de Incubadoras | Claude Sonnet 5.5 | implementado |
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y diseño/compra de mejoras de área por hábitat (a calibrar tras probar la economía) | Claude Sonnet 5.5 | en curso |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | pendiente |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | pendiente |

---

## 2. Bitácora de Siguientes Pasos

### Paso 4.0 (Siguiente): Expediciones, Captura y MOs (`v0.4.0` → `v0.5.0`)
* **Nivel de Complejidad:** Media-Alta (motor puro de encuentros y captura clásica por bioma + progresión por MOs + mejoras de área por hábitat + UI interactiva de mapa y combate/captura táctil).
* **Modelo Sugerido:** `Claude Sonnet 5.5` (implementación ágil del motor de expediciones/captura en `src/engine/`, catálogo de rutas en `src/data/expeditions.ts` y pantalla interactiva de captura clásica responsive para iOS Safari / ROG Ally X / PC).
* **Justificación:** Con el Safari, PC Hub e incubadoras ya jugables en `v0.4.0`, el siguiente bloque introduce la fuente principal de obtención de nuevas especies (incluyendo formas regionales, Ditto y encuentros raros/Legendarios condicionados por MOs) y la progresión de mejoras de área de los hábitats.
* **Detalle autocontenido:** Ver `pasos/paso_4.md`. En pausa hasta `/clear`, comando **`siguiente paso`** y autorización **`procede`** de Carlos.
