# Paso 20.0 — Historial de Capturas de Visitantes por Hábitat (10 Últimas + Top 10 Más Caras)

* **Estado:** Implementado y congelado (`v0.21.0`)
* **Fecha:** 2026-12-21
* **Complejidad:** Baja–Media
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon

---

## 1. Objetivo
Dividir la sección de capturas de visitantes en `HabitatsView` en dos paneles independientes guardados **por hábitat**:
1. **🕒 10 últimas capturas** (más reciente primero).
2. **💎 Top 10 capturas más caras** (ranking histórico `#1`–`#10` por `₽`, desempatando por `PE` → nivel → genética → recencia).

## 2. Decisiones Técnicas Tomadas
- **Persistencia en `HabitatState` (`saveVersion: 1`):** Campos opcionales `recentVisitorCaptures?: HabitatCaptureRecord[]` y `topVisitorCaptures?: HabitatCaptureRecord[]` con esquema compacto (7 campos sin duplicar `habitatId` ni `speciesName`, ~75 KB máx. en los 18 hábitats frente al tope de `800 KB` en `firestore.rules`).
- **Lógica pura en motor (`src/engine/economyEngine.ts`):** `appendHabitatCaptureHistory()` ejecutado dentro de `processEconomyTick()`, garantizando consistencia en vivo, offline y tras sincronizar desde la nube.
- **Limpieza:** Eliminado el array global efímero `recentVisitorCaptures` de `GameStoreSnapshot` y `App.tsx`, manteniendo `ActivityLogModal` (`📜`) como historial global.

## 3. Verificación
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 72/72 tests Vitest en verde.
- `npm.cmd run build`: `tsc -b && vite build` PWA sin avisos.
