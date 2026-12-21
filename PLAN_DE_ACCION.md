# Plan de Acción del Proyecto — PKFary

* **Versión Activa:** `0.17.0`
* **Rama de Trabajo:** `main`
* **Repositorio:** `https://github.com/Chirl89/PKFary`
* **Última Actualización:** `2026-12-21`

---

## 1. Tabla de Estado

| número de punto | punto | breve descripción | modelo sugerido | estado (implementado, en curso, pendiente) |
| :---: | :--- | :--- | :---: | :---: |
| 0.0 | Definición del Plan y Arquitectura | Diseño de mecánicas, `ARQUITECTURA.md` y desglose de hitos (CERO CÓDIGO) | Claude Opus 5.5 / Orchestrator | implementado |
| 1.0 | Inicialización, PWA y Catálogo ChirlGold | Base Vite+React+TS+Tailwind+PWA, extractor ChirlGold (1.052 especies, formas regionales `10000+`, evoluciones por nivel y ramificadas, `bestNatures`/`bestAbilities` ★, 100% sprites Gen 5), 18 hábitats base con MOs y `SaveRepository` local | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 2.0 | Motor de Simulación del Safari | Lógica pura (`src/engine/`) + tests Vitest: economía por variedad/calidad genética/especiales, satisfacción, regalos de huevos, 18 hábitats (inicio Bicho, doble tipo), Zona de Cría por especie (4 reproductores + evaluación), herencia 3+3 IVs con mutación, suelta automática, evoluciones por nivel + ramificadas heredables, Ditto, Legendarios e incubadoras | Claude Opus 5.5 | implementado |
| 3.0 | PC Hub por Especie y Vista de Hábitats | UI responsive iOS/ROG Ally X/PC: PC Hub agrupado por especie (estilo HOME: Cría/Evaluación/Hábitat, ★ naturaleza/habilidad, suelta automática y hábitat destino, selector de evolución ramificada), vista visual animada de hábitats y Zona de Incubadoras | Claude Sonnet 5.5 | implementado |
| 4.0 | Expediciones, Captura y MOs | Mapa de Expediciones por bioma, escena clásica de captura, compra de los 18 hábitats, desbloqueo de MOs (*Corte*, *Surf*, etc.) y diseño/compra de mejoras de área por hábitat (a calibrar tras probar la economía) | Claude Sonnet 5.5 | implementado |
| 5.0 | Huerto y Crafteo | Huerto de materiales y bonguris, recetas de comida Pokémon, Pokéballs especiales y pociones integradas en hábitats y expediciones | Claude Sonnet 5.5 | implementado |
| 6.0 | Pulido Multiplataforma, Gamepad y Nube | Integración completa `Gamepad API` (ROG Xbox Ally X), optimización Safari iOS/PWA offline, pruebas E2E Playwright y diseño/activación de sincronización en nube | Claude Sonnet 5.5 / GPT-OSS 120B | implementado |
| 7.0 | Despliegue GitHub Pages, Economía por Capturas y Tienda de Huevos | Workflow GitHub Pages (`/PKFary/`), capturas de visitantes en hábitat con mantenimiento, curva progresiva de XP, tiempos realistas de cría/incubación, tasa shiny `1/8192` (`1/4096` doble padre shiny) y Tienda de Huevos estilo PokéFarm Q | Claude Sonnet 5.5 / Gemini 4 Neon | implementado |
| 8.0 | Economía Hardcore 100 % por Capturas y Pases de Expedición | Eliminación de costes pasivos (`upkeepPerSec = 0`), ratio fijo por captura según rareza (aparición + tiempo de cría), nivel, IVs, ★ y shiny (Butterfree ≤ `10 ₽`), precios *hardcore* con `150 ₽` iniciales y *Sendero del Claro* de pago (`80 ₽`) con 1 pase gratis cada 4 h (máx. 6) | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 9.0 | Grupos por Etapa Final, Cría/Incubación 1:1 y Log de Actividad | Agrupación por etapa final con backlog Top 5 rotativo e intocables (Shinies), 1 pareja y 1 incubadora dedicada por línea evolutiva con pausa de cría al 0 % durante la incubación, 1 incubadora dedicada para Tienda, hábitat destino estrictamente ligado a `autoRelease` y modal de Registro de Actividad (`📜`, máx. 100 entradas) | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 10.0 | XP en PC/Eval, Huevos 64×64, Prados Ilustrados, Capacidad 100 y Estabilidad iOS/Nube | XP a `1×` en PC y Evaluación con congelación (`0×`) en Cría, huevos pixel-art `64×64` (SVG RLE), 18 fondos de prado + 1 sprite por especie sin texto (tope 16 rotables), capacidad escalable de hábitats (`12→100` en 10 niveles), tarjetas de Cría con 6 IVs y badges visuales, corrección de cuelgues de pestañas y login persistente en iOS PWA, y auto-sync real iOS ↔ PC con indicador `☁️` | Claude Sonnet 5.5 / Gemini 4 Neon | implementado |
| 11.0 | Expediciones por Región/Bioma, Legendarios Únicos y Simplificación del Bucle | 9 regiones × 4 sub-biomas (36 rutas) desbloqueadas al completar el 100 % de la Pokédex de la región anterior (regla anti-soft-lock de bebés), Legendarios únicos (1 captura por especie) inmunes en hábitat con Radar Legendario (`10 PE`), eliminación de MOs, Huerto y Tienda de Huevos (5 pestañas limpias + filtro regional en SafariDex) y envío directo al PC al retirar/eclosionar/capturar | Claude Sonnet 5.5 | implementado |
| 12.0 | Herencia de Cría 40/40/20 (Naturaleza y Habilidad) | Reemplazo del sesgo oculto ★ por herencia pura 40 % padre A / 40 % padre B / 20 % aleatoria en naturaleza y habilidad, mapeo de habilidades por índice de slot entre etapa final y base, y regla Ditto 40/60 en habilidad | Gemini 4 Neon / Carbon | implementado |
| 13.0 | 72 Zonas Icónicas WikiDex por Región | Sustitución de los 4 sub-biomas genéricos por 8 zonas icónicas con nombre oficial WikiDex por región (72 rutas totales) con listas curadas `speciesIds`, solapes naturales, ubicación temática de iniciales/fósiles/singulares y verificación automática de 1.052/1.052 especies sin soft-locks | Gemini 4 Neon | implementado |
| 14.0 | 4 Pestañas, Avistamientos (`seenSpeciesIds`) y Panel Lateral `2×9` de Hábitats en PC | Eliminación de la pestaña redundante `Nidos` (`IncubatorView.tsx`), registro de especies avistadas (`seenSpeciesIds`) en expediciones/SafariDex/CaptureScene sin afectar desbloqueos ni Legendarios, y rediseño Maestro-Detalle en PC (`2×9` fijo con filtro `Ver todos`/`Solo activos`) para navegar los 18 hábitats sin scroll horizontal | Gemini 4 Neon / Claude Sonnet 5.5 | implementado |
| 15.0 | Desbloqueo de Hábitats por Cantidad, Capacidad `6→100` y Mejoras Uniformes | Sustitución del precio heredado por tipo (`600→90.000 ₽`) por desbloqueo libre escalado por cantidad de hábitats activos (`200→12.000 ₽`, `63.900 ₽` totales), capacidad inicial compacta de `6` plazas escalable hasta `100` en Nv. 10, curva uniforme de mejoras (`250→8.000 ₽`) y migración bidireccional segura en partidas existentes con envío de excedentes al PC | Gemini 4 Neon | implementado |
| 16.0 | Zona de Cría, Ordenación por Atención y Evaluación en Etapa Final / por Género | Renombrado de `PC Hub` a `Zona de Cría` (`🧬`) manteniendo `saveVersion: 1`, ordenación con `Requiere atención` por defecto (evo pendiente, mejor reproductor por género, pareja lista, cría pausada), evaluación genética proyectada a la última etapa evolutiva (naturaleza y habilidad ★), bloqueo estricto de parejas del mismo género/`Ditto+Ditto` con reemplazo en 1 clic y prioridad por género en `autoRelease` | Claude Sonnet 5.5 / Gemini 4 Neon | implementado |

---

## 2. Bitácora de Siguientes Pasos

### Estado Actual (`v0.17.0`)
* **Estado:** Los 17 hitos (`Paso 0.0` → `Paso 16.0`) han sido implementados, verificados y fusionados en `main` con `eslint` (0 errores/warnings), `vitest` (63/63) y `tsc -b && vite build` PWA en verde.
* **Siguientes pasos opcionales (camino a v1.0.0):** Verificación prolongada en vivo en GitHub Pages (`/PKFary/`) y futuras ampliaciones de contenido.
