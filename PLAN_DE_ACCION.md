# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.1.0`
* **Rama de Trabajo:** `main`
* **Repositorio:** `https://github.com/Chirl89/PKFary`
* **Última Actualización:** `2026-12-17`

---

## 1. Tabla de Estado

| número de punto | punto | breve descripción | modelo sugerido | estado (implementado, en curso, pendiente) |
| :---: | :--- | :--- | :---: | :---: |
| 0.0 | Definición del Plan y Arquitectura | Diseño de mecánicas, `ARQUITECTURA.md` y desglose de hitos (CERO CÓDIGO) | Claude Opus 5.5 / Orchestrator | implementado |
| 1.0 | Inicialización, PWA y Catálogo ChirlGold | Base Vite+React+TS+Tailwind+PWA, extractor de datos ChirlGold (género universal, etapas finales, sprites Gen 5) y `SaveRepository` local | Gemini 4 Neon / Claude Sonnet 5.5 | en curso |
| 2.0 | Motor de Simulación del Safari | Lógica pura (`src/engine/`) + tests Vitest: economía por variedad/especiales, satisfacción, regalos de huevos, 18 hábitats (inicio Bicho, doble tipo), reserva protegida, subida de nivel, evolución, nidos con Ditto/Legendarios e incubadoras | Claude Opus 5.5 | pendiente |
| 3.0 | PC Hub Gráfico y Vista de Hábitats | UI responsive iOS/ROG Ally X/PC: PC Hub (cajas, soltar/recoger, sliders de reserva protegida), vista visual animada de hábitats y nidos, y Zona de Incubadoras | Claude Sonnet 5.5 | pendiente |
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y bonificadores de hábitat | Claude Sonnet 5.5 | pendiente |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | pendiente |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | pendiente |

---

## 2. Bitácora de Siguientes Pasos

### Paso 1.0 (Siguiente): Inicialización, PWA y Catálogo ChirlGold (`v0.1.0` → `v0.2.0`)
* **Nivel de Complejidad:** Media (Setup técnico + ETL de datos + Persistencia desacoplada).
* **Modelo Sugerido:** `Claude Sonnet 5.5` (scaffolding Vite/React/TS/Tailwind/PWA y arquitectura de tipos) con apoyo opcional de `Gemini 4 Neon` para auditar/extraer el catálogo completo de `HeartGold-Generations/guia_web/js/data.js`.
* **Justificación:** Requiere crear la estructura base limpia en rama `paso-1`, procesar un fichero de datos grande de ChirlGold sin errores de encoding y establecer la interfaz `SaveRepository` + soporte PWA iOS desde el inicio.
* **Detalle autocontenido:** Ver `pasos/paso_1.md`. En pausa hasta comando **`siguiente paso`** y autorización **`procede`** de Carlos.
