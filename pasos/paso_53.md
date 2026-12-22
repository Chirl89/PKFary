# Paso 53.0 — Rediseño Visual Global estilo Pokémon HeartGold/SoulSilver (HGSS)

* **Estado:** Implementado y congelado en `main` (`v0.53.0`)
* **Rama ejecutada:** `paso-53` (paralela desde `main`, fusionada y eliminada)
* **Nivel de Complejidad:** Media (sistema de diseño CSS Tailwind v4, librería SVG pixel-art `16×16`, simplificación de recuadros y aplicación coherente en shell, vistas y modales sin romper contrastes ni pruebas)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5**

---

## Resumen de Implementación
1. **Sistema visual HGSS (`src/index.css`, `index.html`):**
   - Redefinición global en `@theme` de paleta carbón/acero-azul NDS, verde Safari Johto, dorado HeartGold (`#d4a64a`) y radios nítidos (`4–6 px`).
   - Marco oficial de diálogo HeartGold (`.hgss-window`: contorno carbón + filete dorado `#d4a64a` + bisel grafito `#464e58`), placas planas estilo combate (`.hgss-plate`), tira HUD unificada (`.hgss-hud-strip`), subpestañas planas (`.hgss-tab-strip`) y botones táctiles NDS (`.hgss-btn*`).
2. **Iconografía pixel-art propia (`src/components/PixelIcons.tsx`):**
   - `14` iconos SVG `16×16` (`shape-rendering="crispEdges"`, `0 KB` de red) reemplazando emojis de sistema en cabecera, navegación y vistas principales.
3. **Limpieza de recuadros y aplicación global:**
   - Cabecera unificada en `SafariHeader.tsx`, navegación táctil PC/móvil en `NavBar.tsx`, subpestañas planas en `App.tsx` y `ShopView.tsx`, modales enmarcados en `SettingsModal.tsx`, `VisitorReportModal.tsx` y `ExpeditionDetailModal.tsx`, y simplificación de contenedores en `HabitatsView.tsx`, `ExpeditionView.tsx`, `PcHubView.tsx` y `ShopView.tsx`.
4. **Verificación:** `eslint` 0/0, `vitest` 131/131 y `tsc -b && vite build` PWA (77 entradas) en verde.
