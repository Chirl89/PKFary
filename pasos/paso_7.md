# Paso 7.0 — Despliegue GitHub Pages, Economía por Capturas, Rebalanceo y Tienda de Huevos PokéFarm Q

* **Rama:** `paso-7`
* **Complejidad:** Alta
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Neon
* **Estado:** Implementado y congelado (`v0.8.0`)

---

## 1. Decisiones Técnicas Acordadas con Carlos
1. **GitHub Pages:** Soporte de `VITE_BASE_PATH` (`/PKFary/`) en `vite.config.ts` (Vite + manifest PWA `start_url`/`scope`), rutas relativas en `index.html` y `SafariHeader.tsx` (`import.meta.env.BASE_URL`), más workflow `.github/workflows/deploy.yml` para compilar y desplegar `dist/` automáticamente al hacer push a `main`.
2. **Economía por Capturas de Visitantes + Mantenimiento:**
   - Todo Pokémon alojado en un hábitat Safari es capturable por visitantes (sin bloqueos artificiales).
   - **PC y Zona de Cría** permanecen 100 % protegidos.
   - Al capturar un Pokémon, el visitante paga según rareza (`growthTier`), etapa evolutiva, puntuación genética (IVs + ★), nivel, shiny (`×6` + PE) y nivel/buffs del hábitat, retirando al ejemplar y liberando su hueco.
   - Ingresos pasivos modestos por entradas (basados en variedad de especies, no en copias repetidas) compensados por coste de alimentación/mantenimiento (`HABITAT_UPKEEP_PER_SEC` + `POKEMON_UPKEEP_PER_SEC`).
3. **Curva de XP, Cría, Incubación y Shiny:**
   - Curva progresiva de XP (`getSecondsForNextLevel`): Nv. 1→10 en ~10–15 min (`fast`), Nv. 50 en horas, Nv. 100 a largo plazo.
   - Cría: `fast: 15 min`, `normal: 25 min`, `slow: 45 min`, `special: 75 min`, `legendary: 6 h`.
   - Incubación: `fast: 10 min`, `normal: 20 min`, `slow: 40 min`, `special: 60 min`, `legendary: 4 h`.
   - Tasa Shiny clásica: `1/8192` base, bajando a `1/4096` únicamente cuando **ambos progenitores son shiny**.
4. **Tienda de Huevos estilo PokéFarm Q:**
   - Eliminados los regalos automáticos gratuitos (`visitor_gift`).
   - Vitrina de 6 huevos comprables (rotación cada 20 min o refresco manual por `250 ₽`).
   - Especies no descubiertas en SafariDex se muestran como **"Huevo Misterioso"** con cascarón/manchas coloreadas según sus tipos (`EggGraphic.tsx`), sin nombre ni sprite.
   - Especies ya descubiertas muestran **"Huevo de [Nombre]"**; ningún huevo revela si es shiny antes de eclosionar.
