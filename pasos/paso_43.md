# Paso 43.0 — Popups de Progreso Offline (`≥ 1 h`) y Expediciones con Modal

* **Estado:** Implementado y congelado en `main` (`v0.44.0`, `eslint` 0/0, `vitest` 101/101, `tsc -b && vite build` PWA en verde)
* **Rama prevista:** `paso-43` (desde `main` `v0.43.0`)
* **Nivel de Complejidad:** Media
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (desarrollo UI responsive/modales multiplataforma iOS Safari + ROG Ally X + PC y conexión limpia con `GameStore`).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.43.0` (`main`). En el Paso 42.0 se corrigió el catálogo (`growthTier` y rarezas de expedición por etapa final con ponderación por especie), se desactivaron temporalmente las 27 formas regionales y ramas secundarias, se añadieron parejas cruzadas monogénero (`Tyrogue` 40/40/10/10, `Cosmoem` 8am–8pm/8pm–8am), se blindó Ditto único y se limpiaron `SafariDexView` y los pendientes de `HabitatsView`.

### Objetivo del Paso 43.0
Implementar dos mejoras clave de UX móvil/PC enfocadas en reducir ruido visual en pantalla:

1. **Modal/Popup de Progreso Offline (solo si ausencia `≥ 1 hora`):**
   - Eliminar el banner superior intrusivo de `offlineSummary` en `src/App.tsx` (que actualmente salta con solo `dt ≥ 60 s`, resultando molesto al salir un momento a leer WhatsApp y volver en iOS PWA).
   - Sustituirlo por un **componente modal dedicado** (`src/components/OfflineSummaryModal.tsx`, con `data-focus-scope="modal"` para `Gamepad API` y `min-h-11` táctil) que **solo se muestre cuando `elapsedSeconds >= 3600` (1 hora)**.
   - Ampliar el resumen `OfflineSummary` en `src/store/gameStore.ts` para presentar un desglose claro y visual:
     - Tiempo ausente (indicando si alcanzó el tope de 8 h).
     - Visitantes recibidos, Pokémon capturados por visitantes y dinero total ganado (`₽` totales = entradas + capturas, y `PE` si hubo).
     - Huevos puestos, crías eclosionadas y evoluciones ocurridas durante la ausencia.
     - Destacados especiales si hubo Shinies o Perfectos.
2. **Expediciones con Modal/Popup de Detalle y Lista de Pokémon:**
   - Rediseñar `src/views/ExpeditionView.tsx` para que las tarjetas de cada zona de expedición sean compactas y limpias (nombre, icono, tipos predominantes, progreso `X/Y` y badge `✓ 100 %`, sin desplegar toda la lista de Pokémon ni múltiples botones en línea).
   - Al pulsar una expedición desbloqueada, abrir un **modal dedicado** (`src/components/ExpeditionDetailModal.tsx`, `data-focus-scope="modal"`, scroll interno `min-h-0` y cabecera `shrink-0`) que muestre:
     - Descripción de la zona, `10 Safari Balls / 6 encuentros` y progreso `Capturados X/Y`.
     - **Lista de Pokémon posibles** agrupada o etiquetada por su **rareza real** (`Común`, `Poco común`, `Raro`, `Especial/Legendario`, ya calibrada en el Paso 42), mostrando sprite, nombre y estado (`Capturado` / `Visto` / silueta o `?` si no descubierto, respetando el bloqueo de Legendarios hasta completar no-legendarios de la región).
     - Controles opcionales de **Radar Legendario (`10 PE`)** si aplica y **Cebo de Pareja (`5 PE`)** si viene desde búsqueda de pareja.
     - Botones de inicio claros: **`🎟️ Usar pase gratis (X/6)`** (si hay pases) y **`Pagar X ₽`**, cerrando el modal automáticamente al lanzar la expedición.

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` (`100dvh`, `min-h-11`, `shrink-0` en cabeceras de modal y `min-h-0` en cuerpo desplazable, soporte `Gamepad API` con `data-focus-scope="modal"`).
- No romper `saveVersion: 1` ni las pruebas existentes.
- Añadir/actualizar tests Vitest en `tests/store/gameStore.test.ts` verificando que `offlineSummary` **no** se genera con `< 3600 s` y **sí** se genera completo con `≥ 3600 s`.
- Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

---

## Notas de Cierre (`v0.44.0`)
- `OfflineSummaryModal` montado en raíz de `App.tsx` con umbral `OFFLINE_SUMMARY_MIN_SECONDS = 3600` (desglose entradas/capturas, visitantes, huevos, eclosiones, evoluciones y destacados de Shinies/Perfectos).
- `ExpeditionView` rediseñado a tarjetas ultra-compactas de 2 líneas para iOS (sin barra de progreso, sin tipos ni niveles para mantener la sorpresa); `ExpeditionDetailModal` montado en raíz de `App.tsx` con soporte completo de `Gamepad API`, pool por rareza real con cero spoilers (`? Desconocido`), etiqueta `✓ Capturado (único)` para Ditto y modo solo lectura en regiones bloqueadas (`🔒`).
- `💞 Buscar pareja` se mantiene directo en 1 clic desde `SpeciesDetailSheet` sin duplicar controles en `ExpeditionDetailModal`.
