# Paso 96.0 — Audio y Música Retro HGSS (Web Audio)

* **Estado:** Pendiente
* **Rama prevista:** `paso-96` (desde `main`)
* **Nivel de Complejidad:** Media (síntesis Web Audio API 100 % offline sin archivos MP3 pesados, música chiptune/DS en bucle limpio y efectos táctiles/combate/captura, desbloqueo seguro de `AudioContext` en iOS Safari PWA y control rápido de volumen/silencio persistido)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (arquitectura limpia de servicio Web Audio, ergonomía iOS Safari y controles de volumen en HUD/Ajustes)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto Actual (`v0.95.0`)
PKFary (`v0.95.0`, `saveVersion: 2`) es una PWA offline-first de Zona Safari + Cría + Expediciones + Combate 2D estilo Pokémon HeartGold/SoulSilver (`eslint` 0/0, `34` suites / `235` tests Vitest, `vite build` PWA 78 entradas). Hasta ahora el juego es completamente silencioso; `ARQUITECTURA.md` establece el desbloqueo diferido de `AudioContext` en el primer gesto del usuario en iOS Safari y un control global de silencio.

### Objetivos del Paso 96.0
1. **Motor de Audio Web Audio 100 % Offline (`src/audio/soundEngine.ts` + `src/audio/retroTracks.ts`):**
   - Síntesis ligera mediante `AudioContext` (ondas `square`, `triangle`, `sawtooth` y ruido blanco filtrado estilo Nintendo DS / Game Boy) sin añadir megabytes de MP3 al precaché PWA.
   - **Desbloqueo seguro en iOS Safari:** inicializar/reanudar `AudioContext` en el primer `pointerdown`/`keydown`, pausar automáticamente al pasar a segundo plano (`visibilitychange === 'hidden'`) y reanudar al volver si no está silenciado.
   - **Preferencias locales (`localStorage`):** `muted`, `musicVolume` (`0..1`) y `sfxVolume` (`0..1`) desacoplados del `SaveState` (cada dispositivo controla su propio volumen).
2. **Catálogo de Efectos (SFX) y Temas Musicales (BGM):**
   - **SFX clave:** clic de botón/navegación HGSS, lanzamiento de Safari Ball, sacudida de Ball, captura exitosa (fanfarria), destello Shiny, eclosión de huevo, evolución completada, golpe/crítico/KO en combate 2D y fanfarria de victoria (Liga / Retador Diario).
   - **BGM en bucle suave:** temas ligeros diferenciados por contexto (Safari/Hábitats, Expedición/Captura, Combate de Liga/Diario) con transición limpia (*fade*) al cambiar de escena.
3. **Controles de Usuario y Cobertura:**
   - Botón rápido de silencio (`🔊`/`🔇`) accesible en `SafariHeader` (o `SettingsModal`) y deslizadores separados de Música y Efectos en `SettingsModal`.
   - Tests unitarios Vitest verificando gestión de preferencias, silencio, cambio de pista y ausencia de errores en entornos sin `AudioContext` (SSR/Node).

### Criterios de Aceptación y Sanity Check
* `npm.cmd run lint` (`0/0`), `npx.cmd vitest run --no-file-parallelism` (100 % verde) y `npm.cmd run build` (`tsc -b && vite build` PWA sin errores).
