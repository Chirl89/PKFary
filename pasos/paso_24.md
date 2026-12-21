# Paso 24.0 — Filtro "Con Cría" Estricto (2/2) y Barra de Progreso Global en Zona de Cría

* **Estado:** Implementado y congelado (`v0.25.0`)
* **Complejidad:** Baja
* **Modelo utilizado:** Gemini 4 Neon

---

## 1. Objetivo
1. Corregir el filtro rápido **`Con Cría`** en la pestaña global de **Zona de Cría** (`PcHubView`) para excluir especies con solo `1/2` reproductores y mostrar únicamente parejas válidas (`2/2`).
2. Mostrar una **barra de progreso en vivo** directamente en las tarjetas globales de **Zona de Cría** (`PcHubView`) cuando hay dos Pokémon criando (y durante su fase de incubación).

---

## 2. Decisiones Técnicas Consolidadas
- **Filtro `Con Cría (N)`:** evaluado por `g.validPairsCount > 0` (pareja válida `♂ + ♀` o `especie + Ditto`) en lugar de `g.breederCount > 0`, incluyendo contador dinámico en el chip.
- **Barra de progreso dual (`PcHubView`):**
  - Fase de cría activa (`validPairsCount > 0 && pauseReason === null`): barra verde (`bg-emerald-400`) con progreso calculado sobre `BREEDING_CYCLE_SECONDS[baseSpecies.growthTier]`.
  - Fase de incubación (`pauseReason === 'incubating'`): barra índigo (`bg-indigo-400`) con el progreso del huevo activo para evitar saltos de altura ni barras vacías al `0 %`.
  - Oculta cuando la cría está pausada por backlog (`5/5`) o esperando evolución (`⏳ Evo`).
- **Diseño responsive:** en PC/Tablet (`sm+`) incluye porcentaje y cuenta atrás (`🧬 Criando · XX% · MM:SS` / `🥚 Incubando · XX% · MM:SS`) sobre barra `h-1.5`; en móvil (`< sm`) se muestra como barra ultrafina `h-1` sin texto extra para preservar la cuadrícula compacta de 2 columnas.

---

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 75/75 tests en verde.
- `npm.cmd run build`: `tsc -b && vite build` + PWA en verde.
