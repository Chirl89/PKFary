# Paso 58.0 — Rediseño Móvil iOS, Fix Sticky Safe-Area y Navegación Rápida de Hábitats (+ micro-lote arte)

* **Estado:** Implementado y congelado (`v0.59.0`, `main`; `fuego_lv9.webp` completado cerrando Fuego `9/10`, `fuego_lv10` pospuesto a Paso 59.0 por `HTTP 503`)
* **Rama prevista:** `paso-58` (desde `main` `v0.58.0`)
* **Nivel de Complejidad:** Media (refactor responsive iOS Safari PWA + navegación rápida de 18 hábitats + micro-lote de 2 mapas SoulSilver con máscaras `24×12`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.58.0` (`main`, `eslint` 0/0, `vitest` 139/139, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En iOS Safari PWA (plataforma prioritaria donde Carlos juega mayoritariamente), se han detectado 3 problemas reales de usabilidad en pantalla:
1. **Bug de cabecera `sticky` bajo Dynamic Island/notch:** `body` aplica `padding-top: env(safe-area-inset-top)` en `src/index.css` mientras `<header className="hgss-header-bar sticky top-0 z-30">` en `src/components/SafariHeader.tsx` sube hasta `y = 0` al hacer scroll, metiéndose detrás de la barra de estado de iOS.
2. **Desbordamiento y exceso de altura del header en móvil:** Con cifras grandes de dinero (ej. `1.173.236 ₽`), el `flex-wrap` de `SafariHeader.tsx` empuja el botón `⚙️` a una tercera línea (~160 px de cabecera fija).
3. **Navegación lenta y títulos repetidos en `HabitatsView.tsx`:** En `< lg`, el nombre del hábitat (ej. *Caldera Volcánica Nv.8*) aparece repetido 3 veces (desplegable, tarjeta intermedia y cartel del mapa), y cambiar entre los 18 hábitats obliga a abrir un desplegable largo con scroll vertical.

Además, a partir de este paso se mantiene una **cola continua de arte SoulSilver** (máx. 1–2 assets por paso tras validar la funcionalidad en verde, sin bloquear el paso si `image-generator` devuelve `503`/`429`).

---

### Objetivo del Paso 58.0

#### Bloque A — Fix `sticky` Safe-Area y Header Móvil de 1 Sola Línea
- **`src/index.css`:** Mover `padding-top: env(safe-area-inset-top)` de `body` a `.hgss-header-bar` para que el fondo oscuro de la cabecera cubra siempre la zona superior de iOS y el contenido no se desplace nunca al hacer scroll.
- **`src/utils/formatters.ts`:** Añadir formateador compacto para móvil (`formatMoneyCompact`, ej. `1,17M ₽` a partir de `100.000 ₽`, manteniendo `formatMoney` completo en escritorio y modales).
- **`src/components/SafariHeader.tsx`:**
  - En móvil (`< sm`): cabecera compacta de **1 sola línea fija (`flex-nowrap`)**, sin título/versión repetido ni `Entrada X ₽` (que ya vive en el modal de `♥ Felicidad y Visitantes`), mostrando `[₽ compacto | PE | ♥]` + `[🎫]` + `[⚙️ con indicador ☁️ integrado]` con áreas táctiles cómodas (`≥ 40–44px`) y 0 saltos de línea incluso en 375 px de ancho.
  - En escritorio (`sm+`): conservar la barra completa con logo, versión, saldo completo, entrada y botones separados.

#### Bloque B — Navegación Rápida de Hábitats en iOS y Simplificación de `HabitatsView.tsx`
- En móvil/tablet (`< lg`), eliminar el bloque redundante de título `Hábitats (18)` + desplegable largo + tarjeta intermedia con nombre repetido:
  - Sustituir por una **barra táctil compacta de 1 fila**: botón `◀` (hábitat desbloqueado anterior) + selector central `[TypeIcon] Fuego Nv.8 · 7/80 ▾` (abre modal/sheet con **cuadrícula visual `3×6`** de los 18 hábitats mostrando `TypeIcon`, `Nv.`, ocupación/estado lleno, badge `⚠️` de cría, precio si bloqueado y controles `Ordenar` / `Solo activos`) + botón `▶` (siguiente hábitat desbloqueado).
  - Integrar el acceso a **`🧬 Cría (2/2) · 🥚 2/4`** (con `⚠️` si requiere atención) en una franja compacta inmediatamente encima del mapa sin repetir el nombre del hábitat (que ya está en el cartel del mapa).
- Mantener intacto el panel lateral `2×9` en PC (`lg+`).

#### Bloque C — Micro-lote de Arte SoulSilver (Solo tras `lint`/`test`/`build` en verde)
- Intentar generar de forma estrictamente secuencial (1 sola llamada por imagen, sin reintentos ante `503`/`429`) los 2 últimos escalones de **Fuego**:
  1. `public/habitats/fuego_lv9.webp` (*Puentes del cráter*, `704×352`, `~166–174` casillas `> 156`).
  2. `public/habitats/fuego_lv10.webp` (*Santuario del Volcán*, `768×384`, `~180–196` casillas `> lv9`).
- Calibrar máscaras conexas `24×12` en `src/data/habitatCollisions.ts` y actualizar `tests/data/habitatAssets.test.ts`.
- Si `image-generator` falla con `503`/`429`, dejarlo anotado para el micro-lote del Paso 59.0 sin bloquear este paso.

---

### Reglas y Validación
- No tocar `src/engine/` ni `saveVersion: 2`.
- Mantener `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build` en verde.
- Entregar Guía de Pruebas verificando iOS viewport (`375×812` / `390×844` con `1.173.236 ₽`) y escritorio (`lg+`).
