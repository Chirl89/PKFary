# Paso 25.0 — Visitantes Realistas (5 Safari Balls), Cría/Evolución Ágiles y Legendarios Capturables

* **Estado:** Implementado y congelado (`v0.26.0`)
* **Complejidad:** Media–Alta
* **Modelo utilizado:** Gemini 4 Neon

---

## 1. Objetivo
1. Corregir el vaciado crónico de hábitats equilibrando la velocidad de cría/incubación, la velocidad de evolución y la cadencia de visitantes.
2. Sustituir las capturas garantizadas por una simulación realista de visitantes con **5 Safari Balls**, probabilidades de captura/huida idénticas a las del jugador, rotación por los hábitats más poblados y **tasa de entrada escalada (`1–20 ₽`)** según variedad global exhibida.
3. Hacer transparente la **Felicidad (`😊`)** con un desglose interactivo en el HUD y usarla junto a la población exhibida para regular el intervalo entre visitas.
4. Permitir que los **Legendarios** sean capturables en hábitat (con aviso de seguridad de último ejemplar/género) y vuelvan a aparecer en expediciones cuando ya no queden Legendarios nuevos en esa zona.

---

## 2. Decisiones Técnicas Consolidadas
- **Cría e incubación (`src/engine/constants.ts`):** `fast` `8+5=13 min`, `normal` `14+10=24 min`, `slow` `25+20=45 min`, `special` `40+30=70 min`, `legendary` `4h+3h=7h`.
- **Evolución (`src/engine/evolutionEngine.ts`):** curva XP en 2 tramos (`20 × tierMult × (1 + lv^1.35 × 0.06 + (lv > 55 ? (lv - 55)^1.8 × 0.08 : 0))`) para evitar atascos `5/5 ⏳ Esperando evo` en líneas `normal`/`slow` manteniendo Nv. 100 como objetivo de largo plazo.
- **Visitantes (`src/engine/economyEngine.ts`):**
  - Intervalo dinámico: `max(10, 1200 / (factorFelicidad × factorPoblación))`.
  - Tasa de entrada: `1 + floor(19 × sqrt(min(unique - 1, 999) / 999))` (`0 ₽` si no hay Pokémon exhibidos).
  - `5` Safari Balls compartiendo `BASE_CATCH_BY_TIER` y `BASE_FLEE_BY_RARITY` con `expeditionEngine.ts`; empieza en el hábitat más poblado y cambia al siguiente tras cada captura.
- **Felicidad (`SafariHeader.tsx` + `economyEngine.ts`):** `25` base + `20` ocupación + `25` variedad + `15` genética + `15` especiales, con modal interactivo al pulsar `😊`.
- **Legendarios (`economyEngine.ts`, `expeditionEngine.ts`, `habitatEngine.ts`):** capturables en hábitat (`14 %` por ball + `20 PE`), aviso de exposición activo y re-aparición en expediciones al completar los Legendarios del área.

---

## 3. Verificación Final
- `npm.cmd run lint`: 0 errores, 0 warnings.
- `npm.cmd run test`: 76/76 tests en verde.
- `npm.cmd run build`: `tsc -b && vite build` + PWA en verde.
