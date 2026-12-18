# Paso 6: Pulido Multiplataforma, Gamepad y Nube (`pasos/paso_6.md`)

* **Estado:** Pendiente de ejecución (Esperando `siguiente paso` y `procede` de Carlos)
* **Versión Objetivo:** `v0.6.0` → `v0.7.0` (al cerrar el Paso 6)
* **Rama de Trabajo:** `paso-6` (crear desde `main` al recibir `procede`: `git checkout -b paso-6`)
* **Nivel de Complejidad:** Alta (capa de entrada unificada `Gamepad API` + teclado + táctil para ROG Xbox Ally X, optimización PWA/iOS Safari y `code-splitting` de chunks, suite E2E Playwright y diseño/implementación de `CloudSaveRepository`)
* **Modelo Sugerido para Ejecución:** `Claude Sonnet 5.5` (implementación) + `GPT-OSS 120B` (auditoría técnica independiente opcional)
* **Justificación de Modelo:** Abarca integración de APIs del navegador (`Gamepad API`, PWA/Service Worker), pruebas E2E automatizadas con Playwright y diseño limpio del adaptador `CloudSaveRepository` desacoplado sin alterar el motor puro `src/engine/`.

---

## 1. Prompt Autocontenido de Contexto y Objetivo

> **Misión del Paso 6:** Completar el pulido multiplataforma de **PKFary** implementando la **capa de entrada unificada (`src/input/`) con soporte completo de `Gamepad API` para Asus ROG Xbox Ally X** (D-Pad/Stick, A/B/X/Y, LB/RB + detección automática de modo `touch | gamepad | keyboard` y prompts visuales), optimizar el rendimiento/bundle PWA para **iOS Safari**, añadir una **suite de pruebas E2E con Playwright** que valide el flujo completo del juego, y definir/activar la capa de **sincronización en nube (`CloudSaveRepository`)** con estrategia de resolución de conflictos offline-first (consultando antes a Carlos el proveedor elegido: Supabase o Firebase).

### 1.1 Estado Actual del Repositorio (`v0.6.0`)
- Ya existen y están verificados en `main` (**39/39 tests Vitest**, `eslint` y `tsc -b && vite build` PWA con 0 errores):
  - `src/engine/`: motor puro determinista completo (`pokemonFactory`, `habitatEngine`, `breedingEngine`, `incubationEngine`, `evolutionEngine`, `economyEngine`, `gardenEngine`, `expeditionEngine`, `simulationEngine`).
  - `src/data/`: catálogo ChirlGold (`species.json` 1.052 especies con 100 % sprites Gen 5), `habitats.ts` (18 hábitats + 8 MOs), `expeditions.ts` (8 rutas) y `recipes.ts` (5 cultivos + 7 recetas).
  - `src/persistence/localSaveRepository.ts`: contrato `SaveRepository` + `LocalSaveRepository` (`saveVersion: 1`, `pkfary_save_v1`, exportar/importar JSON). Nota: `APP_VERSION` en `localSaveRepository.ts` debe sincronizarse con `VERSION` o leerse desde una constante única.
  - `src/views/`: `HabitatsView`, `ExpeditionView` (`CaptureScene`), `PcHubView` (`SpeciesDetailSheet`), `IncubatorView`, `GardenView`, `SafariDexView` + `NavBar` (6 pestañas en escritorio, 5 pestañas amplias en móvil + botón `📖` SafariDex en `SafariHeader`).
  - **Aviso conocido de Vite build:** `dist/assets/index-*.js` pesa ~866 kB por incluir `species.json` en el chunk principal; conviene aplicar `manualChunks` o carga diferida controlada para mejorar el arranque en iOS Safari.
- **Nota de entorno Windows PowerShell:** Usar siempre `npm.cmd` y `npx.cmd`. Ejecutar siempre `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`). Evitar prefijo `use*` en funciones que no sean React Hooks (`react-hooks/rules-of-hooks`).

### 1.2 Alcance Técnico Exacto
1. **Entrada Unificada y `Gamepad API` (`src/input/` + `src/hooks/useInputMode.ts` + `src/hooks/useGamepadNav.ts`):**
   - Implementar acciones lógicas (`NAV_UP/DOWN/LEFT/RIGHT`, `CONFIRM`, `CANCEL`, `TAB_PREV`, `TAB_NEXT`, `QUICK_ACTION`) con *deadzone* configurable y *repeat-delay* cómodo.
   - Detección automática del último dispositivo usado (`touch` | `gamepad` | `keyboard`) para mostrar *prompts* contextuales (ej. `LB / RB` en `NavBar`, `A` confirmar, `B` cerrar modales/volver).
   - Navegación por foco visible (`focus-visible`) en pestañas, tarjetas de hábitat, expediciones, captura, PC Hub y Huerto.
2. **Optimización iOS Safari / PWA y Rendimiento:**
   - Separar `species.json` y vistas pesadas en chunks limpios en `vite.config.ts` (`manualChunks` / `React.lazy` si procede sin romper offline).
   - Sincronizar `APP_VERSION` con `VERSION` y revisar `manifest`/caché SW para garantizar carga offline estable.
3. **Suite E2E Playwright (`tests/e2e/`):**
   - Configurar Playwright y añadir pruebas automatizadas del flujo principal: carga inicial en *Claro de los Insectos*, navegación por pestañas, plantar/cosechar en Huerto, iniciar expedición y capturar/avanzar, abrir PC Hub / SafariDex y exportar/importar partida.
4. **Diseño y Activación de Sincronización en Nube (`src/persistence/cloudSaveRepository.ts`):**
   - **Antes del `"procede"`**, confirmar con Carlos si desea activar proveedor real ahora (Supabase o Firebase) o dejar implementado el `CloudSaveRepository` + capa de sincronización híbrida (*offline-first* con `LocalSaveRepository` + resolución por `updatedAt` / conflicto asistido) lista para credenciales `.env`.

---

## 2. Límites y Restricciones (Qué NO hacer en este paso)
* **NO** acoplar SDKs de nube ni APIs del DOM dentro de `src/engine/` (el motor sigue siendo 100 % puro).
* **NO** romper `saveVersion: 1` ni la compatibilidad con partidas guardadas de `v0.4.0`–`v0.6.0`.
* **NO** omitir `npm.cmd run lint`, `npm.cmd run test`, Playwright E2E y `npm.cmd run build` (`tsc -b && vite build`).

---

## 3. Criterios de Aceptación y Sanity Check
- [x] Rama `paso-6` creada desde `main`.
- [x] `Gamepad API` (D-Pad/Stick, A/B/X, LB/RB), navegación espacial 2D con *focus trap* en modales y detección automática `touch | gamepad | keyboard` operativos (0 % coste CPU cuando no hay mando conectado).
- [x] Bundle optimizado (`manualChunks`: `species-data`, `firebase-auth`, `firebase-firestore`, `react-vendor` + `React.lazy` en vistas secundarias) y `APP_VERSION` sincronizada automáticamente con `VERSION`.
- [x] Arquitectura Firebase *offline-first* (`FirebaseCloudSaveRepository` con Google Sign-In popup + fallback redirect para iOS PWA standalone, detección de conflictos por `updatedAt` y `firestore.rules` desplegadas en `pkfary-safari-chirl89-e495a`).
- [x] Suite E2E Playwright pasando sobre los flujos críticos.
- [x] `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` pasan con 0 errores.

---

## 4. Notas de Implementación (Paso 6)
* **Proveedor Cloud elegido por Carlos:** Opción B — **Firebase (Firestore + Google Sign-In OAuth)**, configurando proyecto paso a paso.
* **Arquitectura Offline-First:** Se preserva `LocalSaveRepository` (síncrono, fiable en `pagehide` de iOS Safari) y se añade `CloudSaveRepository` asíncrono (`FirebaseCloudSaveRepository` + `InMemoryCloudSaveRepository` para tests) coordinado por `useCloudSync` con documento único `/saves/{uid}` (`payloadJson` + metadatos y `serverTimestamp()`).
* **Reglas de Seguridad (`firestore.rules`):** Generadas con el especialista `firestore-rules-author`: *default deny*, acceso exclusivo al propietario (`request.auth.uid == uid`), `list: false`, validación estricta de los 6 campos en `create` y `update`, `ownerUid` inmutable y límite de 800 KB por snapshot.
