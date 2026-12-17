# Paso 1: Inicialización, PWA y Catálogo ChirlGold (`pasos/paso_1.md`)

* **Estado:** Pendiente de ejecución (Esperando `siguiente paso` y `procede` de Carlos)
* **Versión Objetivo:** `v0.1.0` → `v0.2.0` (al cerrar el Paso 1)
* **Rama de Trabajo:** `paso-1` (crear desde `main` al recibir `procede`: `git checkout -b paso-1`)
* **Nivel de Complejidad:** Media (Scaffolding técnico + ETL de catálogo + Persistencia desacoplada)
* **Modelo Sugerido para Ejecución:** `Claude Sonnet 5.5` (scaffolding Vite/React/TS/Tailwind/PWA y capa de persistencia) con apoyo opcional de `Gemini 4 Neon` para procesar y validar el catálogo completo de ChirlGold.
* **Justificación de Modelo:** Combina configuración precisa de frontend moderno/PWA para iOS con un script ETL determinista sobre un archivo grande de datos en español (`data.js`).

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 1:** Montar los cimientos ejecutables de **PKFary** (juego web HTML5/PWA de gestión de Zona Safari Pokémon para iOS Safari, Asus ROG Xbox Ally X y PC), extraer y normalizar el catálogo completo de especies desde **Pokémon ChirlGold** y crear la capa de persistencia local (`SaveRepository`) con exportar/importar JSON, verificando todo con compilación estricta y una pantalla inicial de diagnóstico/catálogo operativo.

### 1.1 Alcance Técnico Exacto
1. **Scaffolding del proyecto (respetando `ARQUITECTURA.md`):**
   - Inicializar proyecto **Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS + ESLint + Vitest**.
   - Configurar **PWA (`vite-plugin-pwa`)** orientada a **iOS Safari**:
     - Meta tags `apple-mobile-web-app-capable`, `viewport-fit=cover`, tema visual y layout con `100dvh` + `env(safe-area-inset-*)`.
     - Service Worker con caché *Cache-First* para sprites externos de Showdown (`https://play.pokemonshowdown.com/sprites/gen5/*.png`) para juego offline fluido.
     - `image-rendering: pixelated` por defecto para sprites.
   - Crear la estructura de carpetas exacta definida en `ARQUITECTURA.md` (`src/engine/`, `src/data/`, `src/persistence/`, `src/input/`, `src/store/`, `src/views/`, `src/components/`, `src/hooks/`, `src/types/`, `src/utils/`, `scripts/`, `tests/`).

2. **Extractor de Catálogo ChirlGold (`scripts/extract-chirlgold.mjs` → `src/data/species.json`):**
   - Leer `C:\Users\EM2025007512\source\repos\Chirl89\HeartGold-Generations\guia_web\js\data.js` (ChirlGold v0.13.41) y la lógica de slugs de `guia_web/js/app.js` (`getSpriteUrl` / `PARADOX_SLUGS`).
   - Normalizar UTF-8 limpiamente (vigilar posibles tildes/caracteres especiales en `data.js`).
   - Generar `src/data/species.json` tipado con al menos:
     - `id`, `name` (español), `slug` (para sprite Gen 5), `types` (1 o 2 tipos de los 18 oficiales en español), `stats` (`hp, atk, def, spa, spd, spe, total`).
     - `evolvesTo`: lista de evoluciones directas (`id`, `trigger/level/text`).
     - `baseStageId`: ID de la etapa base de su línea evolutiva (necesario para que al criar salga el huevo de la etapa base, ej. Beedrill → Weedle).
     - `isFinalStage`: booleano (`true` si `evolvesTo.length === 0`, incluyendo especies de etapa única que no evolucionan).
     - `isLegendary`: booleano (para reglas de solo exhibición + cría extrema + puntos especiales).
     - `isDitto`: booleano (`id === 132`, criador universal sin género que no puede criar otros Dittos).
     - `hasGender`: booleano (`true` para TODAS las especies incluidas Legendarios y sin género originales, `false` únicamente para Ditto).
     - `growthTier`: clasificación de ritmo de crecimiento/cría (ej. Bicho temprano rápido vs. normal vs. lento vs. Legendario extremo).

3. **Definición estática de los 18 Hábitats (`src/data/habitats.ts`):**
   - Declarar los **18 hábitats** (uno por cada tipo Pokémon), empezando por **Bicho** desbloqueado gratis (`cost: 0`), y los otros 17 comprables con su coste progresivo, MO o bonificador pasivo asociado, paleta visual e icono.

4. **Tipos globales (`src/types/`) y Capa de Persistencia (`src/persistence/`):**
   - Definir interfaces clave (`Species`, `PokemonType`, `PokemonInstance`, `HabitatId`, `HabitatState`, `Egg`, `SaveState`, `SaveRepository`).
   - Implementar `LocalSaveRepository` (sobre `localStorage` con clave versionada `pkfary_save_v1`, validación de esquema y funciones puras `exportSaveJson()` / `importSaveJson()`).
   - Escribir tests unitarios con **Vitest** verificando integridad de `species.json` (género universal salvo Ditto, `isFinalStage`, `baseStageId`, tipos válidos dentro de los 18) y ciclo completo de `LocalSaveRepository` (guardar, cargar, exportar, importar, manejo de JSON corrupto).

5. **Pantalla inicial verificable (`App.tsx`):**
   - Vista inicial limpia y responsive (móvil iOS / ROG Ally X / PC) que muestre la versión (`0.1.0`), estado de la PWA/guardado local, un explorador rápido del catálogo ChirlGold cargado (mostrando sprites Gen 5 con `image-rendering: pixelated`, tipos, badge de etapa final / Legendario / Ditto) y botón de prueba de Exportar/Importar guardado.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** implementar aún el motor de ticks, economía, cría ni expediciones (corresponde a los Pasos 2, 3 y 4).
* **NO** modificar ningún archivo dentro del repositorio externo `HeartGold-Generations` (solo lectura).
* **NO** omitir `npx tsc --noEmit`, `npm run build` ni `npm test` antes de entregar.

---

## 3. Criterios de Aceptación y Sanity Check
- [ ] Rama `paso-1` creada desde `main`.
- [ ] `npx tsc --noEmit` pasa con 0 errores.
- [ ] `npm run test` (Vitest) pasa en verde validando `species.json` y `LocalSaveRepository`.
- [ ] `npm run build` genera el bundle de producción + manifest/Service Worker PWA sin errores.
- [ ] La app abre en `http://localhost:5173`, renderiza sprites Gen 5 pixel-art y guarda/exporta/importa estado local correctamente.
