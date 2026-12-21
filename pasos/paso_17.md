# Paso 17.0 — Sincronización Reactiva en Nube y Blindaje Anti-Sobrescritura (CONGELADO)

* **Estado:** Implementado y fusionado en `main` (`v0.18.0`)
* **Fecha de cierre:** `2026-12-21`
* **Complejidad:** Media-Alta
* **Modelo sugerido / ejecutor:** Gemini 4 Neon / Claude Sonnet 5.5

## Objetivo
Hacer el guardado en la nube (Firebase Firestore) rápido, reactivo ante acciones del jugador y seguro frente a sobrescrituras silenciosas entre dispositivos (iOS PWA ↔ PC), sin modificar `firestore.rules` ni romper `saveVersion: 1`.

## Alcance implementado
1. **Canal de mutaciones reactivas en `GameStore` (`src/store/gameStore.ts`):**
   - `subscribeMutations` con prioridad `'debounced'` (`2,5 s` para acciones de gestión y eventos en vivo) e `'immediate'` (`400 ms` para capturas en expedición, fin de expedición, importar y reiniciar).
   - `handleVisibilityResume()` congela `resumeAnchorUpdatedAt` antes del tick offline.
   - `isFreshUntouchedSave()`, `hasPendingCloudChanges()` y `hasUserChangesSinceCloudSync()`.
2. **Comparación y serialización blindadas (`src/persistence/cloudSaveRepository.ts`, `src/persistence/localSaveRepository.ts`):**
   - Protección absoluta de partida virgen (`localIsFreshStarter` → `'remote_newer'`).
   - Detección de escrituras intermedias de otro dispositivo (`lastKnownRemoteUpdatedAt` + `localHasUserChanges`).
   - Preservación exacta de `updatedAt` en `LocalSaveRepository.save()` y `FirebaseCloudSaveRepository.push()`.
3. **Orquestador reactivo (`src/hooks/useCloudSync.ts`):**
   - Bloqueo de `push` automático hasta completar reconciliación (`reconciledRef`) al arrancar y al volver a `visible`.
   - Cola anti-colisión `pendingPushRef`, respaldo periódico cada `60 s` solo si hay cambios y reintento automático en `window.online`.
4. **Feedback visual y tests (`src/components/SafariHeader.tsx`, `src/components/SettingsModal.tsx`, `tests/`):**
   - Estado `CloudSyncStatus = 'pending'` (`☁️•` en HUD / *"Pendiente de subir"* en Ajustes).
   - 3 nuevos tests de regresión (`eslint` 0/0, `vitest` 66/66, `tsc -b && vite build` PWA en verde).
