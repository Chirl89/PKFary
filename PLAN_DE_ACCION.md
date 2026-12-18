# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.1.0`
* **Rama de Trabajo:** `main`
* **Repositorio:** `https://github.com/Chirl89/PKFary`
* **Última Actualización:** `2026-12-18`

---

## 1. Tabla de Estado

| número de punto | punto | breve descripción | modelo sugerido | estado (implementado, en curso, pendiente) |
| :---: | :--- | :--- | :---: | :---: |
| 0.0 | Definición del Plan y Arquitectura | Diseño de mecánicas, `ARQUITECTURA.md` y desglose de hitos (CERO CÓDIGO) | Claude Opus 5.5 / Orchestrator | implementado |
| 1.0 | Inicialización, PWA y Catálogo ChirlGold | Base Vite+React+TS+Tailwind+PWA, extractor ChirlGold (género 50/50 salvo Ditto, evoluciones por nivel y marcas de ramificadas, `bestNatures`/`bestAbilities` ★, sprites Gen 5) y `SaveRepository` local | Gemini 4 Neon / Claude Sonnet 5.5 | en curso |
| 2.0 | Motor de Simulación del Safari | Lógica pura (`src/engine/`) + tests Vitest: economía por variedad/calidad genética/especiales, satisfacción, regalos de huevos, 18 hábitats (inicio Bicho, doble tipo), Zona de Cría por especie (4 reproductores + evaluación), herencia 3+3 IVs con mutación, suelta automática, evoluciones por nivel + ramificadas heredables, Ditto, Legendarios e incubadoras | Claude Opus 5.5 | pendiente |
| 3.0 | PC Hub por Especie y Vista de Hábitats | UI responsive iOS/ROG Ally X/PC: PC Hub agrupado por especie (estilo HOME: Cría/Evaluación/Hábitat, ★ naturaleza/habilidad, suelta automática y hábitat destino, selector de evolución ramificada), vista visual animada de hábitats y Zona de Incubadoras | Claude Sonnet 5.5 | pendiente |
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y bonificadores de hábitat | Claude Sonnet 5.5 | pendiente |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | pendiente |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | pendiente |

---

## 2. Bitácora de Siguientes Pasos

### Paso 1.0 (Siguiente): Inicialización, PWA y Catálogo ChirlGold (`v0.1.0` → `v0.2.0`)
* **Nivel de Complejidad:** Media (Setup técnico + ETL de datos + Persistencia desacoplada).
* **Modelo Sugerido:** `Claude Sonnet 5.5` (scaffolding Vite/React/TS/Tailwind/PWA y arquitectura de tipos) con apoyo opcional de `Gemini 4 Neon` para auditar/extraer el catálogo completo de `HeartGold-Generations/guia_web/js/data.js`.
* **Justificación:** Requiere crear la estructura base limpia en rama `paso-1`, procesar un fichero de datos grande de ChirlGold sin errores de encoding y establecer la interfaz `SaveRepository` + soporte PWA iOS desde el inicio.
* **Detalle autocontenido:** Ver `pasos/paso_1.md` (actualizado el `2026-12-18` con genética 3+3 + mutación, ★ automáticas, género 50/50 salvo Ditto, PC Hub por especie sin reserva protegida y evoluciones orgánicas por nivel + ramificadas heredables). En pausa hasta comando **`siguiente paso`** y autorización **`procede`** de Carlos.
