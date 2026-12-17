# Registro Cronológico de Avances — PKFary (`AVANCES.md`)

Documento vivo de seguimiento paso a paso del proyecto. Se actualiza **exclusivamente al recibir la orden `"paso finalizado"`**. Explica qué se implementó, cómo se hizo a nivel técnico y las decisiones tomadas para que cualquier sesión nueva o modelo pueda retomar el contexto leyendo este fichero.

---

## [v0.1.0] - Paso 0.0: Definición del Plan y Arquitectura
* **Fecha:** 2026-12-17
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Inicialización completa del proyecto **PKFary** con la metodología `suite-maestra`, enlace con el repositorio GitHub `https://github.com/Chirl89/PKFary` en rama `main`, y definición integral de la arquitectura y mecánicas de juego con **cero código fuente**.

### 2. Cómo se hizo (Detalle Técnico)
- **Archivos creados/configurados:** `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `ARQUITECTURA.md`, `PLAN_DE_ACCION.md`, `AVANCES.md`, `LECCIONES_APRENDIDAS.md`, `VERSION` (`0.1.0`), `pasos/paso_0.md` (congelado) y `pasos/paso_1.md` (prompt autocontenido listo para ejecución).
- **Stack acordado:** Vite + React 19 + TypeScript estricto + Tailwind CSS + PWA (`vite-plugin-pwa`) optimizada para iOS Safari, con capa de entrada unificada (Táctil + `Gamepad API` para Asus ROG Xbox Ally X + Teclado/Ratón), motor de simulación puro en `src/engine/` testeable con Vitest y persistencia desacoplada `SaveRepository`.
- **Mecánicas consolidadas:** Opción A (Gestión de Zona Safari + Expediciones por bioma + Escena clásica de captura + Vista animada de Hábitats), catálogo y sprites Gen 5 desde Pokémon ChirlGold (`HeartGold-Generations/guia_web/js/data.js`), 18 hábitats (inicio Bicho, soporte doble tipo, MOs y bonificadores), género universal salvo Ditto (criador universal), cría natural en nidos de etapas finales → Incubadoras, reserva protegida variable por especie, regalos de huevos por satisfacción, Legendarios solo exhibición con cría extrema y Huerto/Crafteo en Paso 5.

### 3. Resultado Operativo
- El Paso 0 queda cerrado en `v0.1.0`. El proyecto está listo para ejecutar el **Paso 1** en rama aislada `paso-1` tras `/clear` y el comando `siguiente paso` / `procede`.
