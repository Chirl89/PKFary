# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.6.0`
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
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y diseño/compra de mejoras de área por hábitat (a calibrar tras probar la economía) | Claude Sonnet 5.5 | implementado |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | implementado |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | en curso |

---

## 2. Bitácora de Siguientes Pasos

### Paso 6.0 (Siguiente): Pulido Multiplataforma, Gamepad y Nube (`v0.6.0` → `v0.7.0`)
* **Nivel de Complejidad:** Alta (capa de entrada unificada `src/input/` con `Gamepad API` para ROG Xbox Ally X + teclado + táctil, optimización PWA/offline y `code-splitting` en Vite, suite E2E Playwright y arquitectura/implementación del `CloudSaveRepository` intercambiable).
* **Modelo Sugerido:** `Claude Sonnet 5.5` (implementación de `src/input/`, navegación por foco, E2E Playwright y adaptador cloud) + `GPT-OSS 120B` (auditoría independiente final de seguridad, persistencia y rendimiento).
* **Justificación:** Con el bucle completo de juego ya cerrado en `v0.6.0` (18 hábitats, cría 3+3, incubadoras, expediciones + MOs, huerto + crafteo), el último hito del plan convierte PKFary en un producto pulido multiplataforma (iOS Safari PWA + Asus ROG Xbox Ally X + PC) verificado E2E y listo para sincronización en nube sin acoplar la lógica del motor.
* **Detalle autocontenido:** Ver `pasos/paso_6.md`. En pausa hasta `/clear`, comando **`siguiente paso`** y autorización **`procede`** de Carlos.
