# Paso 22.0 — Pases Gratuitos de Expedición Universales y Doble Botón (Pase / Pagar)

* **Estado:** Congelado (Implementado en `v0.23.0`)
* **Complejidad:** Baja
* **Modelo sugerido:** Gemini 4 Carbon / Hydrogen
* **Fecha de cierre:** `2026-12-21`

---

## 1. Objetivo
Permitir utilizar los **pases gratuitos de expedición** (`1 cada 4 h`, máx. `6`) en **cualquier zona desbloqueada** de cualquier región (no solo en *Kanto · Bosque Verde*), dando al jugador control directo en cada tarjeta mediante **dos botones** (`🎟️ Pase gratis` y `Pagar X ₽`) para decidir al momento si gastar un pase o pagar en `₽`.

---

## 2. Decisiones Técnicas y Cambios Realizados
1. **Motor de expediciones (`src/engine/expeditionEngine.ts`, `src/engine/constants.ts`):**
   - Eliminada la restricción `zone.id === STARTER_EXPEDITION_ZONE_ID` (y retirada la constante huérfana) para que cualquier zona de una región desbloqueada acepte pases gratuitos.
   - Añadido `useFreePass?: boolean` en `StartExpeditionOptions` (por defecto `undefined` = usa pase si hay, `true` = exige pase, `false` = paga `entryCost` conservando pases).
   - Preservados intactos el bloqueo de regiones cerradas (`getRegionLockReason`), el cobro de `10 PE` del Radar Legendario y los campos de `SaveState` (`starterExpeditionPasses` / `starterExpeditionPassProgress`, 100 % retrocompatible con `saveVersion: 1`).
2. **UI y Catálogo (`src/views/ExpeditionView.tsx`, `src/data/expeditions.ts`):**
   - Badge de cabecera actualizado a `🎟️ Pases gratis: X/6` con tooltip generalizado y limpieza de la descripción de *Bosque Verde*.
   - Precio base (`entryCost`) visible siempre en la tarjeta de cada zona para facilitar la comparación.
   - Doble botón (`grid-cols-2`, `min-h-11` táctil) **`🎟️ Pase gratis`** y **`Pagar X ₽`** (añadiendo `+ 10 PE` cuando el Radar está activo) en zonas desbloqueadas con `starterPasses > 0`; con `0` pases o región bloqueada se mantiene un único botón limpio.
3. **Tests (`tests/engine/rebalanceAndEggShop.test.ts`):**
   - Ampliado el test de pases gratuitos cubriendo uso en cualquier zona desbloqueada, pago opcional en `₽` conservando pases, bloqueo de regiones cerradas y Radar Legendario (**73/73 tests Vitest** en verde).
