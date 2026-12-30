# Paso 85.0 — Combate 2D Espectacular (Arquetipos Poke2D Arena, IA Táctica y VFX)

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-85` (desde `main` `v0.85.0`)
* **Nivel de Complejidad:** Alta (ampliación algorítmica del motor físico determinista `src/engine/battleEngine.ts` + VFX Canvas multi-capa en `src/components/battleArenaVfx.ts` y `src/components/BattleArenaScene.tsx`, sin romper `1×/2×/4×`, `Saltar`, rotación horizontal/vertical ni `saveVersion: 2`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (lógica algorítmica compleja, determinismo a paso fijo `FIXED_DT = 1/30 s`, IA táctica y equilibrio de combate sin regresiones).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.85.0` (`main`, `eslint` 0/0, `vitest` 26 suites / 193 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* El combate 2D actual vive en:
  - Motor puro y determinista (`560×420`, `FIXED_DT = 1/30 s`, RNG inyectable): `src/engine/battleEngine.ts` (+ `tests/engine/battleEngine.test.ts`).
  - Motor VFX efímero (partículas acotadas sin `shadowBlur`, composición aditiva `'lighter'`): `src/components/battleArenaVfx.ts`.
  - Escena adaptativa horizontal/vertical HGSS: `src/components/BattleArenaScene.tsx`.
  - Datos de movimientos (`691` movimientos ES con `archetype2D`): `src/data/moves.json`.
* El Paso 81.0 construyó la base determinista y el Paso 82.0 pulió debuffs como proyectil, buffs con casteo inmóvil, carga/recarga, esquiva anti-oscilación y 4 estilos físicos.
* Ahora el objetivo es elevar el combate 2D a un nivel **espectacular estilo Poke2D Arena**, manteniendo **100 % de determinismo** (mismo resultado exacto a `1×`, `2×`, `4×` y `Saltar`, y en orientación horizontal PC y vertical móvil).

### Objetivos del Paso 85.0
1. **Nuevos patrones de ataque 2D deterministas (`src/engine/battleEngine.ts`):**
   - **Ráfagas y abanicos multi-proyectil** (ej. *Doble Rayo*, *Bala Semilla*, *Pedrada*, *Pin Misil*, *Estrella Fugaz*, *Viento Hielo*…).
   - **Zonas persistentes / hazards en el suelo** con duración acotada y daño periódico o efecto (ej. *Giro Fuego*, *Torbellino*, *Bucle Arena*, *Trampa Rocas*, *Púas*…).
   - **Proyectiles teledirigidos suaves y boomerang** (ej. *Esfera Aural*, *Rapidez*, *Hoja Mágica*, *Huesomerang*…).
   - **Saltos / inmersiones / blink** con breve invulnerabilidad y reaparición agresiva (ej. *Excavar*, *Buceo*, *Vuelo*, *Golpe Fantasma*, *Teletransporte* / *Ataque Rápido* blink).
   - **Conos / alientos continuos** (ej. *Lanzallamas*, *Dragoaliento*, *Rayo Hielo* / *Ventisca* en cono).
   - **Golpe básico rápido entre cooldowns** (pequeño ataque neutro/de contacto de bajo daño si todos los movimientos principales están en cooldown) para que nunca haya segundos muertos donde los Pokémon solo den vueltas sin hacer nada.
2. **IA Táctica por Rol y Dificultad Progresiva (`src/engine/battleEngine.ts`):**
   - Clasificación dinámica de rol por especie/movepool (*melee*, *kiter*, *tanque*, *equilibrado*) que dicta distancia preferida y cadencia de presión.
   - **Predicción de trayectoria (*lead aiming*)** en proyectiles rápidos según la velocidad del objetivo.
   - **Dash evasivo con cooldown y *afterimage*** ante ataques de alto peligro (rayos cargados, abanicos, embestidas).
   - **Dificultad progresiva** acoplada al nivel del entrenador/liga (intro → gimnasios 1–8 → Alto Mando → Campeón/Revancha) sin hacer injusto ni tramposo el RNG.
3. **VFX y Game Feel HGSS (`src/components/battleArenaVfx.ts` y `src/components/BattleArenaScene.tsx`):**
   - ***Hitstop* breve** (`2–4` frames visuales en impactos fuertes/críticos/súper eficaces, puramente visual o determinista sin romper la paridad `1×/2×/4×` ni `Saltar`).
   - **Números flotantes de daño** coloreados por eficacia (dorado/naranja súper eficaz + `¡CRÍTICO!`, gris poco eficaz, blanco neutro, verde curación).
   - **Ondas de choque**, anillos de impacto, trazos de abanico, áreas persistentes animadas en el suelo y *afterimage* en dash evasivo, manteniendo **0 uso de `shadowBlur`** y tope de partículas para 60 fps fluidos en iOS Safari.
4. **Cobertura Vitest (`tests/engine/battleEngine.test.ts`):**
   - Ampliar tests verificando determinismo estricto con todos los nuevos patrones (ráfagas, hazards, teledirigidos, blink/inmersión, conos, golpe básico y dash evasivo) y paridad total entre simulación paso a paso y resolución instantánea (`Saltar`).

### Verificación Obligatoria al Implementar (tras `"procede"`)
- `npm.cmd run lint` (0 errores / 0 warnings).
- `npx.cmd vitest run --no-file-parallelism` (todos los tests en verde).
- `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
- Comprobar visualmente en PC (horizontal) y móvil `390×844` (vertical) a `1×`, `2×`, `4×` y `Saltar`.
