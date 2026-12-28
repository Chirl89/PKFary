# Paso 70.0 — Resumen de Expedición, QoL de Captura/Cría/PC y Limpieza de Código Muerto

* **Estado:** Congelado / Implementado (`v0.71.0`, fusionado en `main`)
* **Nivel de Complejidad:** Media (UI HGSS, extensión de `ExpeditionSession`, QoL y poda de código muerto sin romper `saveVersion: 2`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5**

---

## Decisiones Acordadas con Carlos
1. **Resumen de Expedición:** Registro estructurado `encounterHistory` en `ExpeditionSession` (`expeditionEngine.ts`) y tarjeta resumen HGSS en `CaptureScene.tsx` al finalizar la expedición (totales de capturas, nuevos en Dex, huidos, balls usadas, lista de encuentros y botones directos *Repetir con pase* / *Repetir zona* / *Volver al mapa*).
2. **QoL Mid/Late Game:**
   - Badges tácticos (`Comiendo` / `Enfadado`) y etiquetas compactas en botones Cebo/Lodo de `CaptureScene.tsx`.
   - Botón de equipado en 1 clic en el banner de objeto evolutivo faltante en `BreedingZoneDetail.tsx` cuando haya stock libre en Mochila (e indicación de precio/uso cuando no haya unidades libres).
   - Limpieza de la barra de vista rápida en `PcHubView.tsx` retirando el filtro redundante `Evolución` (manteniendo `📖 Evo faltante`, `En PC`, `En Cría`, `Sin pareja`, `⭐ Perfectos` y `✨ Shiny`, más el aviso superior cuando hay evoluciones ramificadas pendientes).
3. **Limpieza de código muerto:** Eliminación de `GardenView.tsx`, `gardenEngine.ts`, `recipes.ts`, `eggShopEngine.ts`, `gardenEngine.test.ts` y sus métodos/inicializaciones huérfanas en `gameStore.ts` / `engine/index.ts`, manteniendo opcionales los campos legacy de `SaveState` para retrocompatibilidad `saveVersion: 2`.
4. **Backlog:** Visitantes Especiales / Encargos Diarios + PE, Hitos de SafariDex y Audio retro HGSS añadidos al backlog de `PLAN_DE_ACCION.md`.
