# Paso 62.0 — Rediseño de Visitantes (Arquetipos Estrictos y Afluencia Pausada) [CONGELADO]

* **Estado:** Implementado y fusionado en `main` (`v0.63.0`)
* **Rama utilizada:** `paso-62` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Alta
* **Modelo de IA:** Gemini 4 Neon (Medium)

---

## Decisiones Consensuadas y Resultado Final
1. **Arquetipos de Entrenador Estrictos (`src/data/visitorArchetypes.ts`):**
   - **12 arquetipos clásicos HGSS**: `2` generalistas (*Turista*, *Entrenador Guay*, peso fijo `1` cada uno) y `10` especialistas estrictos cubriendo los `18/18` tipos (*Cazabichos*, *Pescador*, *Montañero*, *Ornitólogo*, *Piromaníaco*, *Científico*, *Médium*, *Karateka*, *Domadragón*, *Chica Kimono*, peso base `5`).
   - **Sin bonos económicos ni multiplicadores:** solo limitación estricta de hábitats afines. Si los hábitats afines de un especialista se vacían, el visitante se marcha sin tocar otros hábitats aunque le sobren Safari Balls.
   - **Ponderación por atractivo (`calculateVisitorArchetypeWeights`):** cada Pokémon exhibido en los hábitats afines suma puntos por rareza (`1.0` común → `3.0` Legendario), etapa evolutiva (`+0.2`/etapa) y Shiny (`+1.0`), modulando el peso del especialista como `5 × (0.7 + sqrt(appeal) × 0.3)` (`5/7` exacto con 1 común en un único hábitat).
   - **Visitantes Especiales:** diferidos por decisión de Carlos para abordarlos más adelante junto con la futura mecánica de tarjeta diaria.
2. **Afluencia Pausada por Ocupación Global (`src/engine/economyEngine.ts`, `src/engine/constants.ts`):**
   - Sustituido `maxFillRatio` (`×5`) por ocupación global (`totalExhibited / totalUnlockedCapacity`) con modulador suave `0.65×` vacío → `1.0×` en `55 %` → `1.75×` al `100 %`.
   - Curva pausada: `VISITOR_ARRIVAL_BASE_SECONDS = 1800` (`30 min` base, ~2 visitas/h al inicio), `populationFactor = 0.95 + sqrt(totalExhibited) × 0.04` (~18–19 min con 69 Pokémon/40 % felicidad; ~3m 50s en endgame al 100 %) y `MIN_VISITOR_ARRIVAL_SECONDS = 180` (`3 min` suelo absoluto).
3. **UI y Reporte (`VisitorReportModal.tsx`, `SafariHeader.tsx`):**
   - Arquetipo y `TypeIcon` de hábitats afines (o `Todos`) en cada visita con placas `.hgss-plate` e iconos pixel-art, retrocompatible con reportes previos en `localStorage` y `saveVersion: 2`.
   - Texto del modal de felicidad/visitantes actualizado.
4. **Micro-lote de Arte SoulSilver:**
   - `public/breeding/planta.webp` y `public/breeding/agua.webp` pospuestos al Paso 63.0 tras `HTTP 503 UNAVAILABLE` en `gemini-nano-banana-3`.
5. **Verificación final:** `eslint` 0/0, `vitest` `141/141` (19/19 suites) y `tsc -b && vite build` PWA `77` entradas en verde.
