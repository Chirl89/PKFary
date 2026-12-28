# Paso 64.0 — Settings Globales/Hábitat y Flujo PC ↔ Cría ↔ SafariDex (+ micro-lote arte)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución en rama `paso-64` tras `"procede"`)
* **Rama prevista:** `paso-64` (desde `main` `v0.64.0`)
* **Nivel de Complejidad:** Media-Alta (herencia de configuración global → hábitat → zona sin romper `saveVersion: 2`, acciones masivas seguras en PC con salvaguardas estrictas y mejoras UX en `SafariDexView` / `PcHubView`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (con `image-generator` para el micro-lote final)

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.64.0` (`main`, `eslint` 0/0, `vitest` 142/142, `tsc -b && vite build` PWA 77 entradas en verde, `saveVersion: 2`).
En el **Paso 63.0** se unificaron los 5 niveles por BST de etapa final (`fast`/`normal`/`slow`/`special`/`legendary`), se recalibraron los tiempos de cría/incubación (`15/30/60/90 min` + `6 h` Legendarios conservando `40 % = ½ incubación`), se sustituyó la curva de precios por `BASE_CAPTURE_VALUE_BY_TIER` (`18/32/70/140/500 ₽`) con paridad total `×1.0` en formas regionales y se completaron las Zonas de Cría dedicadas `public/breeding/planta.webp` y `public/breeding/agua.webp` (`4/18` completadas: `fuego`, `bicho`, `planta`, `agua`).

El **Paso 64.0** mejora la ergonomía de gestión diaria en **Settings de Cría**, **SafariDex** y **PC**, manteniendo 100 % la compatibilidad con `saveVersion: 2` y el estilo Nintendo DS HGSS.

### Objetivos Funcionales a Debatir con Carlos antes del `"procede"`
1. **Settings globales de cría con herencia y override por hábitat (y por zona):**
   - Permitir configurar unos valores por defecto globales (en `SettingsModal` o cabecera de Zonas de Cría: `autoRelease`, `autoReleaseFinalStageOnly`, `autoReplaceBreeders`, `autoReleaseKeepUpgrades`, `autoReleaseShinies`, etc.) que hereden los hábitats y las nuevas Zonas de Cría, con capacidad de **override** a nivel de hábitat o zona individual sin perder configuraciones existentes.
   - Definir claramente la semántica de cascada (`Global → Hábitat → Zona`) y el botón *"Restablecer a global / hábitat"* para evitar estados confusos.
2. **Guía de faltantes en `SafariDexView`:**
   - Mostrar siluetas `?` y pistas limpias (sin spoilers innecesarios) para las especies aún no descubiertas de la región seleccionada (ej. dónde buscar su línea en Expediciones o si requiere evolución por nivel/hábitat/objeto desde una pre-evolución ya capturada).
3. **Flujo PC ↔ Cría ↔ Hábitats en `PcHubView`:**
   - **Filtro *"Evolución faltante en Dex"*:** destacar rápidamente familias/ejemplares en PC que pueden evolucionar hacia una especie todavía no registrada en `discoveredSpeciesIds`.
   - **Acción *"Enviar familia a Zona de Cría"*:** desde PC, elegir hábitat compatible y zona libre — o **liberar una zona ocupada** (enviando su familia anterior al PC y devolviendo sus objetos a la mochila) en un flujo confirmado de 1–2 toques.
   - **Acción masiva *"Mandar todos a hábitat compatible"*:** enviar excedentes del PC a hábitats desbloqueados compatibles con hueco libre **protegiendo estrictamente**:
     1. Pokémon en Zonas de Cría (nunca se tocan).
     2. El mejor ejemplar (y el último de cada género `♂`/`♀` y de cada especie) en el PC.
     3. `Ditto` y `Shinies` (y opcionalmente Legendarios).
     - Mostrar siempre un resumen/confirmación previa con el número exacto de ejemplares que se moverán y cuántos quedan protegidos.

---

### Micro-lote de Arte SoulSilver (Solo tras `lint`, `vitest` y `build` en verde)
Continuar la Cola Continua de Arte SoulSilver de `PLAN_DE_ACCION.md` (estrictamente 1 a 1, sin reintentos ante `503`/`429`, incluyendo *"Generate ONE single image (do NOT run a second refinement generation)"* y sin bloquear el paso):
1. **`public/breeding/normal.webp`** (Zona de Cría dedicada Normal, `480×160` WebP, usando `public/breeding/bicho.webp` como plantilla de composición).
2. Si responde bien y hay capacidad, **`public/breeding/volador.webp`** (Zona de Cría dedicada Volador, `480×160` WebP).
   *(Registrar los límites exactos de `breederBounds` y `queueBounds` en `DEDICATED_BREEDING_ZONES` de `src/components/breedingZoneBackdrop.ts` y validar en `tests/data/habitatAssets.test.ts`.)*

---

### Reglas y Validación
- No cambiar `saveVersion: 2` (usar campos opcionales retrocompatibles en `SaveState` / `HabitatState`).
- No escribir ni modificar código antes de presentar el diseño detallado y los casos extremos a Carlos y recibir `"procede"`.
- Validar al cierre con `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
