# Paso 83.0 — Hábitats Progresivos — Ronda `Nv. 3` (`448×224`, 17 Mapas) *(o Backlog de Gameplay)*

* **Estado:** Pendiente (listo para `siguiente paso` / planificación detallada antes de `"procede"`)
* **Rama prevista:** `paso-83` (desde `main` `v0.83.0`)
* **Nivel de Complejidad:** Media (lote de arte SoulSilver en modo solo-artefactos siguiendo `docs/GUIA_LOTES_ARTE_HABITATS.md`, recorte `768×384` WebP, calibración visual de máscaras conexas `24×12` y registro en `habitatCollisions.ts`)
* **Modelo de IA Sugerido:** **Gemini 4 Neon / Image Generator** (para la ronda de arte `Nv. 3`), o **Claude Sonnet 5.5** si Carlos decide priorizar alguno de los hitos del Backlog de Gameplay (*Visitantes Especiales / Encargos Diarios*, *Hitos/Medallas SafariDex* o *Audio retro HGSS*).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.83.0` (`main`, `eslint` 0/0, `vitest` 26 suites / 193 tests, `tsc -b && vite build` PWA 78 entradas en verde, `saveVersion: 2`).
* El arco de **Entrenamiento + Combate Arena 2D + Liga Regional** (Pasos `78.0` → `82.0`) está 100 % completado e integrado en `main`.
* En la cola de arte progresivo `18 × 10` (`docs/GUIA_LOTES_ARTE_HABITATS.md`):
  - `18/18` Zonas de Cría dedicadas completadas (`v0.69.0`).
  - `18/18` Hábitats `Nv. 1` completados (`v0.77.0`).
  - `18/18` Hábitats `Nv. 2` completados (`v0.80.2`).
  - Siguiente ronda de arte pendiente: **`Nv. 3` (`448×224`, `17` mapas: `bicho` → `dragon`, salvo `fuego` que ya tiene `10/10`)**.

### Objetivos del Paso 83.0
1. Confirmar con Carlos al iniciar si desea ejecutar la **Ronda `Nv. 3` de Hábitats Progresivos** (`17` mapas siguiendo estrictamente `docs/GUIA_LOTES_ARTE_HABITATS.md` en Fase A solo-artefactos + Fase B integración en `paso-83`) o si prefiere atacar primero un hito del **Backlog de Gameplay** (`PLAN_DE_ACCION.md` §2).
2. Si se ejecuta la Ronda `Nv. 3`:
   - Leer `docs/GUIA_LOTES_ARTE_HABITATS.md` y comprobar `src/data/habitatCollisions.ts` para verificar cotas `lv2 < lv3 < siguiente` en cada bioma.
   - Generar 1 a 1 en modo solo-artefactos (`DurationSeconds: 900` ante `HTTP 503`, temporizador único con duración exacta + margen ante `HTTP 429`).
   - Recortar a `768×384` WebP, validar máscaras conexas `24×12` con rejillas en `scratch/`, actualizar `habitatCollisions.ts` y verificar `npm.cmd run lint`, `npx.cmd vitest run --no-file-parallelism` y `npm.cmd run build`.
