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


---

## [v0.2.0] - Paso 1.0: Inicialización, PWA y Catálogo ChirlGold
* **Fecha:** 2026-12-18
* **Estado en el Plan:** Implementado

### 1. Qué se ha hecho
- Scaffolding completo de **PKFary** (Vite 6 + React 19 + TypeScript estricto + Tailwind CSS v4 + ESLint + Vitest + PWA iOS con `vite-plugin-pwa`), extracción y normalización del catálogo completo de **Pokémon ChirlGold** (1.052 especies con 100 % de sprites Gen 5 verificados), definición de los 18 hábitats base con MOs, tipos globales del dominio, persistencia local `LocalSaveRepository` y pantalla inicial responsive de diagnóstico/catálogo.

### 2. Cómo se hizo (Detalle Técnico)
- **PWA y Layout Multiplataforma:** Configurado `vite-plugin-pwa` con caché *Cache-First* para sprites Gen 5 de Showdown, iconos PNG generados en `public/icons/` (`scripts/generate-icons.mjs`), `100dvh`, `env(safe-area-inset-*)`, `overscroll-behavior: none` e `image-rendering: pixelated`.
- **Extractor ETL ChirlGold (`scripts/extract-chirlgold.mjs` → `src/data/species.json`):**
  - Excluidas las 2 entradas internas de NDS (`#494 Huevo` y `#495 Huevo Malo`), resultando en **1.052 especies reales**.
  - Las 27 formas regionales reciben IDs numéricos congelados **`10000..10026`** en `scripts/regional-id-map.json` para búsquedas uniformes y protección de partidas ante futuras actualizaciones.
  - Árboles evolutivos extraídos desde `family_tree`, tratando las pre-evoluciones compartidas con formas regionales (ej. *Pikachu → Raichu / Raichu de Alola*) como evolución ramificada igual que *Eevee* (26 ramificadas en total).
  - Reparados 31 slugs truncados/especiales (`nidoranf`, `nidoranm`, `flabebe`, `basculin-whitestriped`, Paradoja y truncados NDS a 10 letras) verificando **1.052/1.052 sprites HTTP 200**.
  - Género 50/50 salvo Ditto (`#132`), cálculo automático de `bestNatures` (con `scripts/nature-overrides.json`) y `bestAbilities` (con `scripts/ability-tiers.json` sobre las 249 habilidades).
- **18 Hábitats Base (`src/data/habitats.ts`):** Eliminadas bonificaciones pasivas artificiales desde minuto 0; se dejan limpias las 8 MOs básicas y se posponen las mejoras de área comprables al Paso 4.
- **Persistencia (`src/persistence/localSaveRepository.ts`):** Interfaz `SaveRepository` + `LocalSaveRepository` (`pkfary_save_v1`) con validación de esquema, exportar/importar JSON y suite Vitest (9/9 tests en verde).

### 3. Resultado Operativo
- El Paso 1 queda cerrado y fusionado en `main` en `v0.2.0` (`tsc`, `eslint`, `vitest` y `vite build` PWA con 0 errores). El proyecto está listo para iniciar el **Paso 2 (Motor de Simulación del Safari)** en rama `paso-2` tras `/clear`.
