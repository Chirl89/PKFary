# Paso 75.0 — Limpieza de Etiquetas en Cría, 2 Incubadoras Fijas en el Rancho, Curva `~1,5×` y Popup de Huevos al Vaciar

* **Estado:** Implementado y congelado (`v0.76.0`)
* **Rama:** `paso-75` (fusionada en `main` y eliminada)
* **Nivel de Complejidad:** Media (refactor de motor de incubadoras por zona, curva económica `~1,5×`, limpieza de UI, renderizado pixel-art HGSS con exclusión espacial en canvas 2D y popup de 2 opciones al vaciar con huevos)
* **Modelo de IA Utilizado:** **Gemini 4 Neon**

---

## Resumen de Decisiones y Cambios Ejecutados
1. **Tarjetas limpias en Cría ([`src/components/BreedingZoneCard.tsx`](../src/components/BreedingZoneCard.tsx)):** retirados los badges de estado normal (`💗 Afinidad X/3`, `❤️ Cría rápida`, `🥚 Criando`) tanto en la vista global como por hábitat, conservando avisos accionables, bloqueos y `🌱 Creciendo`.
2. **2 Incubadoras fijas integradas en cada Zona de Cría:**
   - Motor ([`src/engine/constants.ts`](../src/engine/constants.ts), [`src/engine/breedingEngine.ts`](../src/engine/breedingEngine.ts), [`src/engine/breedingZoneEngine.ts`](../src/engine/breedingZoneEngine.ts)): límite fijo `INCUBATORS_PER_BREEDING_ZONE = 2` por `zone.id` (`getBreedingZoneEggs`), manteniendo retrocompatibilidad `saveVersion: 2`.
   - Limpieza UI ([`src/views/HabitatsView.tsx`](../src/views/HabitatsView.tsx), [`src/components/HabitatModals.tsx`](../src/components/HabitatModals.tsx)): eliminada la tarjeta inferior `🥚 Incubadoras`, el modal `HabitatIncubatorsModal` y la fila `Tope Incubadoras` de `HabitatUpgradeModal`.
   - Canvas del Rancho ([`src/components/BreedingZoneScene.tsx`](../src/components/BreedingZoneScene.tsx)): 2 incubadoras pixel-art HGSS pegadas a la valla superior derecha interior del corral del Rancho (vacía vs. huevo coloreado por tipos + LED verde, sin tiempo ni texto), con rectángulo de exclusión para los Pokémon del Rancho y ordenación Y-depth.
3. **Curva económica `~1,5×` en Zonas de Cría:** `BREEDING_ZONE_UNLOCK_COSTS` ajustada a `4.000 → 320.000 ₽` (total `1.181.000 ₽` frente a `818.500 ₽` sin incubadoras y `1.578.500 ₽` con las 22 incubadoras antiguas).
4. **Popup de 2 opciones al vaciar con huevos ([`src/components/BreedingZoneDetail.tsx`](../src/components/BreedingZoneDetail.tsx), [`src/store/gameStore.ts`](../src/store/gameStore.ts)):** `clearBreedingZone(..., { discardEggs })` + popup con `Mantener zona hasta abrir huevos` / `Vaciar y descartar huevos` tanto al pulsar `Vaciar zona` como al sacar el último Pokémon de una zona con huevos incubando.

## Validación de Cierre
* `npm.cmd run lint`: 0 errores, 0 warnings.
* `npx.cmd vitest run --no-file-parallelism`: 21 suites / 163 tests en verde.
* `npm.cmd run build`: `tsc -b && vite build` PWA (77 entradas) en verde.
