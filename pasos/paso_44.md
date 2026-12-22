# Paso 44.0 — Zona de Cría e Incubadoras por Hábitat, Afinidad, Eevee por Entorno y Rediseño UX (`saveVersion: 2`)

* **Estado:** Implementado y congelado (`v0.45.0`, fusionado en `main`)
* **Rama prevista:** `paso-44` (desde `main` `v0.44.0`)
* **Nivel de Complejidad:** Muy Alta (refactorización estructural del motor de cría/incubación, persistencia `saveVersion: 2` y rediseño integral de `PcHubView` / `SpeciesDetailSheet`)
* **Modelo de IA Sugerido:** **Claude Opus 5.5** (diseño arquitectónico, modelo de datos `saveVersion: 2`, invariantes de plazas por hábitat, Afinidad y evolución de Eevee por entorno) + **Claude Sonnet 5.5** (implementación UI responsive multiplataforma iOS Safari + ROG Ally X + PC).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.44.0` (`main`, `101/101` tests Vitest en verde). En el Paso 43.0 se sustituyó el banner offline por `OfflineSummaryModal` (`dt ≥ 3600 s`) y se simplificó `ExpeditionView` a tarjetas ultra-compactas de 2 líneas (sin tipos ni niveles sorpresa) con `ExpeditionDetailModal` montado en la raíz de `App.tsx`.

### Objetivo del Paso 44.0
Realizar una evolución estructural mayor de la mecánica de cría e incubación (con salto explícito a **`saveVersion: 2`** y arranque limpio de partida, ya que cambia el modelo de slots de cría e incubadoras):

1. **Plazas de Cría e Incubadoras Separadas y Ampliables por Hábitat (`Nv. 1 → 10`):**
   - Sustituir la cría/incubación ilimitada 1:1 global por **plazas de cría** e **incubadoras dedicadas por hábitat**, escalables con el nivel del hábitat (ej. en Nv. 1: `1→2` plazas de cría y `2→4` incubadoras, creciendo progresivamente hasta Nv. 10; acordar tabla exacta en planificación con Carlos antes de `"procede"`).
   - Asignación explícita de cada pareja a un hábitat compatible donde tenga plaza libre (en doble tipo, el jugador elige en cuál criar).
2. **Fase de Afinidad en 3 Etapas (`60 %` Afinidad / `40 %` Cría):**
   - Toda pareja nueva atraviesa primero una fase de **Afinidad** en 3 etapas visuales (`60 %` del ciclo inicial) antes de empezar a producir huevos en el `40 %` restante.
   - **Parejas naturales establecidas** (misma línea / pareja cruzada sin Ditto) conservan su afinidad y se saltan la fase de afinidad en ciclos posteriores mientras no se cambie un progenitor.
   - **Ditto** nunca omite la fase de afinidad (siempre recorre el ciclo completo).
3. **Espera de Evolución en Doble Tipo, XP Exclusiva en Hábitats y Evolución por Entorno (Eevee):**
   - Gestionar limpiamente la espera de evolución en especies de doble tipo (cuando la etapa base tiene un solo tipo pero la final añade un segundo tipo).
   - **XP exclusivamente dentro de hábitats:** solo suben de nivel los Pokémon alojados en un hábitat (exhibidos, en su Zona de Cría o en su cola de espera); el PC/almacén general pasa a ser almacenamiento en frío (`0× XP`), evitando evoluciones accidentales sin entorno.
   - **Motor genérico de evolución por hábitat (`Eevee` primero, reutilizable en Paso 47.0):** diseñar la resolución de evoluciones por entorno mediante una tabla genérica basada en datos —empezando por **Eevee (`#133`)** en los 8 hábitats elementales (`Agua → Vaporeon`, `Eléctrico → Jolteon`, `Fuego → Flareon`, `Psíquico → Espeon`, `Siniestro → Umbreon`, `Planta → Leafeon`, `Hielo → Glaceon`, `Hada → Sylveon`; en `Normal` no evoluciona)— con indicador visual sin spoilers en la Zona de Cría (`Evoluciona aquí → ?` si no está descubierta en SafariDex, o el nombre/sprite si ya se descubrió, desapareciendo al llegar a etapa final).
4. **Rediseño UX de Zona de Cría (`PcHubView` / `SpeciesDetailSheet`):**
   - **Slots fijos `♂` izquierda / `♀` derecha** con silueta/sombra cuando falta un género y botón **`💞 Buscar pareja`** arriba.
   - **Autosuelta en desplegable/popup** compacto para liberar espacio visual en móvil iOS.
   - **Marca de Ditto único** + aviso visible cuando el jugador ya dispone de una **pareja natural** en Reserva para reemplazar a Ditto.
5. **Persistencia `saveVersion: 2` y Arranque Limpio:**
   - Elevar `CURRENT_SAVE_VERSION = 2` en `src/persistence/localSaveRepository.ts` (y revisar `firestore.rules` / `cloudSaveRepository.ts` si valida `saveVersion`).
   - Definir con Carlos el comportamiento exacto ante partidas `saveVersion: 1` (arranque limpio con pantalla de inicial vs. reset guiado en local y nube).

### Restricciones y Calidad
- **Planificación crítica obligatoria antes de `"procede"`:** detallar con Carlos la tabla exacta de plazas de cría/incubadoras por nivel `Nv. 1→10`, el tratamiento de `saveVersion: 1` en nube (`firestore.rules` y `useCloudSync`), y la UX exacta de asignación de hábitat de cría.
- Respetar `ARQUITECTURA.md` (motor puro en `src/engine/`, `100dvh`, `min-h-11`, `data-focus-scope="modal"`, `Gamepad API`).
- Cobertura Vitest completa en `src/engine/` y `tests/store/gameStore.test.ts`.
- Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).
