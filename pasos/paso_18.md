# Paso 18.0 — Reconciliación Cloud Persistente al Abrir, Refrescar y Volver al Foco

* **Estado:** Cerrado (`v0.19.0`, fusionado en `main`)
* **Fecha:** 2026-12-21
* **Complejidad:** Media
* **Modelo sugerido:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo
Garantizar que al abrir PKFary, refrescar la pestaña (`F5`) o devolver el foco a la ventana en PC, el cliente consulte siempre la versión real del servidor en Firestore y descargue automáticamente la partida más reciente cuando otro dispositivo haya subido cambios, sin envenenar el `updatedAt` local con ticks pasivos y sin perder ni un segundo de progreso offline.

## 2. Decisiones Técnicas Aplicadas
1. **Metadatos cloud persistentes (`pkfary_cloud_meta_v1`):** almacenan `uid`, `lastSyncedRemoteUpdatedAt`, `hasUnsyncedUserAction` y `lastUserActionAt` en `localStorage` para sobrevivir a cierres y refrescos (`F5`) sin alterar `saveVersion: 1`.
2. **Lectura directa del servidor (`getDocFromServer`):** `FirebaseCloudSaveRepository.pull()` consulta directamente al servidor cuando `navigator.onLine !== false`, con fallback seguro a `getDoc()` ante desconexión.
3. **Detección exacta de escrituras de otro dispositivo:** en `compareLocalAndRemoteSave()`, cualquier `remote.updatedAt` posterior a `lastKnownRemoteUpdatedAt` (incluso `< 5 s`) gana automáticamente (`remote_newer`) si `!localHasUserChanges`, o abre conflicto si hubo acciones locales divergentes.
4. **Protección del `updatedAt` antes de reconciliar:** `GameStore.constructor()` no sobrescribe `localStorage` tras el tick offline inicial, `persistNow({ passive: true })` evita grabar ticks pasivos mientras haya sesión cloud pendiente de reconciliación sin acciones del usuario, y `useCloudSync` solo llama a `persistNow()` cuando decide subir a la nube.
5. **Progreso offline visible al descargar desde la nube y re-sync por foco:** `replaceStateFromCloud()` simula el `dt` desde `remoteState.updatedAt` y puebla `offlineSummary` + `activityLog`; `useCloudSync` añade listener `window.focus` (con *cooldown* de `5 s`).

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 68/68 tests Vitest en verde.
- `npm.cmd run build`: `tsc -b && vite build` PWA en verde.
