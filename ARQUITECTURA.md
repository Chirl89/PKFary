# Arquitectura Global y Directrices Técnicas — PKFary (`ARQUITECTURA.md`)

Documento estático de referencia que define los cimientos técnicos, convenciones de diseño y estructura del repositorio **PKFary** (`https://github.com/Chirl89/PKFary`). **No cambia entre pasos** salvo refactorizaciones estructurales expresamente aprobadas por Carlos.

---

## 1. Visión del Producto y Plataformas Objetivo
**PKFary** es un juego web de gestión de **Zona Safari Pokémon** (estilo *tycoon* + expediciones de captura clásica + cría en hábitats/incubadoras + huerto/crafteo), basado en el catálogo, datos en español y estética pixel-art Gen 5 de **Pokémon ChirlGold**.

* **Plataforma prioritaria:** HTML5 / **PWA en iOS (Safari / pantalla de inicio)**, operable cómodamente con una o dos manos.
* **Plataformas secundarias de primera clase:**
  - **Asus ROG Xbox Ally X** (navegación completa mediante `Gamepad API`: D-Pad/Stick, A/B/X/Y, LB/RB).
  - **PC** (ratón + teclado) y **móvil Android** (táctil).

---

## 2. Stack Tecnológico y Entorno de Ejecución
* **Frontend / UI:** Vite + React 19 + TypeScript (modo estricto) + Tailwind CSS.
* **Renderizado visual:**
  - UI de gestión (**PC Hub**, hábitats, incubadoras, huerto, tienda, Pokédex/SafariDex): React + Tailwind CSS (responsive táctil/gamepad).
  - Escenas vivas (vista animada de Pokémon paseando en su hábitat y nidos, escena de captura): Canvas 2D ligero o capa DOM/Sprite acelerada por GPU con `image-rendering: pixelated`.
* **PWA y Soporte Offline (iOS):** `vite-plugin-pwa` (Web App Manifest, iconos iOS, Service Worker con caché *Cache-First* para sprites Gen 5 y assets estáticos).
* **Datos y Assets Base:** Extraídos mediante script offline desde `HeartGold-Generations/guia_web/js/data.js` (ChirlGold v0.13.41) hacia JSON estático tipado en `src/data/`. Sprites Gen 5 servidos con caché PWA y fallback local.
* **Estado y Motor:** Motor de simulación puro en TypeScript (`src/engine/`), desacoplado de React, conectado mediante store ligero (Zustand o React Context + `useSyncExternalStore`).
* **Persistencia:** Patrón `SaveRepository` desacoplado:
  - Fase inicial: `LocalSaveRepository` (`IndexedDB` / `localStorage`) + Exportar/Importar JSON versionado (`saveVersion`).
  - Fase futura: `CloudSaveRepository` (Supabase/Firebase) intercambiable sin tocar la lógica del juego.
* **Control de Calidad:**
  - Tipado estricto (`strict: true`, prohibido `any` implícito).
  - Verificación de tipos previa a entrega: `npx tsc --noEmit`.
  - Tests unitarios del motor de simulación: `Vitest`.
  - Pruebas E2E / visuales (fase final): `Playwright`.
  - Linter y formateo consistente (`ESLint`).

---

## 3. Diseño Multiplataforma (iOS Safari + ROG Ally X + PC)
1. **Viewport y Safe Areas (iOS):**
   - Uso obligatorio de `100dvh` y variables `env(safe-area-inset-top/bottom/left/right)`.
   - Prevención de *overscroll/bounce*, selección de texto accidental y *double-tap zoom* en controles de juego (`touch-action: manipulation`, `user-select: none`).
   - Áreas táctiles mínimas de `44x44px` en todos los controles interactivos.
2. **Entrada Unificada (`src/input/`):**
   - Abstracción de acciones lógicas (`NAV_UP/DOWN/LEFT/RIGHT`, `CONFIRM`, `CANCEL`, `TAB_PREV`, `TAB_NEXT`, `QUICK_ACTION`).
   - Detección automática del último dispositivo usado (`touch` | `gamepad` | `keyboard`) para adaptar los *prompts* visuales en pantalla sin fricción.
   - Soporte nativo para `Gamepad API` con *deadzone* configurable y navegación por foco en menús y PC Hub.
3. **Audio en iOS:**
   - Desbloqueo diferido del `AudioContext` en el primer gesto del usuario y control global de silencio.

---

## 4. Convenciones de Estructura de Directorios
*(Todo nuevo archivo o componente debe integrarse en la jerarquía estándar sin inventar carpetas paralelas).*

```text
07.PKFary/
├── public/
│   ├── icons/               # Iconos PWA y Apple Touch Icon
│   └── manifest.webmanifest # Generado/gestionado por vite-plugin-pwa
├── scripts/                 # Scripts auxiliares (ej. extractor de datos desde ChirlGold)
├── src/
│   ├── engine/              # Motor de simulación puro (sin React/DOM): economía, hábitats, cría, incubación, expediciones, huerto
│   ├── data/                # Catálogos estáticos: species.json, habitats.ts (18 tipos), expeditions.ts, recipes.ts
│   ├── persistence/         # SaveRepository, LocalSaveRepository, migraciones de save y export/import JSON
│   ├── input/               # Capa unificada Táctil + Gamepad API (ROG Ally X) + Teclado
│   ├── store/               # Estado reactivo puente entre engine/ y la UI
│   ├── views/               # Pantallas principales (SafariOverview, HabitatView, PcHubView, IncubatorView, ExpeditionView, GardenView)
│   ├── components/          # Componentes UI reutilizables y atómicos (PokemonSprite, TypeBadge, ReserveSlider, ActionPrompt...)
│   ├── hooks/               # Hooks reutilizables (useGameLoop, useInputMode, useGamepadNav)
│   ├── types/               # Interfaces y tipos globales (Species, PokemonInstance, HabitatState, Egg, SaveState...)
│   └── utils/               # Funciones puras auxiliares (RNG, formateadores, cálculo de sprites)
├── tests/                   # Tests unitarios (Vitest) y E2E (Playwright)
├── pasos/                   # Memoria granular por hito (paso_0.md, paso_1.md...)
├── ARQUITECTURA.md          # Este documento (Cimientos y convenciones)
├── PLAN_DE_ACCION.md        # Índice general y tabla viva de 5 columnas
├── AVANCES.md               # Bitácora ejecutiva paso a paso
├── LECCIONES_APRENDIDAS.md  # Base de conocimiento técnico
└── VERSION                  # Versión semántica 0.x.y
```

---

## 5. Convenciones de Nombrado y Estilo
* **Componentes y Vistas:** `PascalCase` (`PcHubView.tsx`, `HabitatCard.tsx`, `PokemonSprite.tsx`).
* **Motor, Servicios, Hooks y Utilidades:** `camelCase` (`breedingEngine.ts`, `useGamepadNav.ts`, `formatMoney.ts`).
* **Tipos e Interfaces:** `PascalCase` (`PokemonInstance`, `HabitatConfig`, `SaveRepository`).
* **Constantes de dominio:** `UPPER_SNAKE_CASE` (`HABITAT_TYPES`, `LEGENDARY_INCUBATION_TICKS`).
* **Estilos:** Utilidades Tailwind CSS prioritarias; sprites pixel-art siempre con `image-rendering: pixelated`.

---

## 6. Principios de Diseño Obligatorios
1. **Motor desacoplado de la UI:** Toda fórmula de economía, satisfacción, cría, reserva protegida, incubación y captura vive en `src/engine/` como funciones puras/deterministas testeables sin navegador.
2. **Simulación *offline-friendly*:** El progreso temporal (ticks de hábitat, huevos, incubadoras, huerto) debe calcularse por delta de tiempo (`dt`) con soporte controlado de progreso al volver a abrir la app.
3. **Componibilidad y modularidad:** Componentes pequeños con responsabilidad única.
4. **Cero código muerto:** No dejar imports sin usar ni variables huérfanas tras refactorizar.
5. **Respeto a los cimientos:** Ningún paso individual puede alterar las convenciones de este documento sin el consentimiento y orden explícita de Carlos.
