# Paso 9.0: Grupos por Etapa Final, Cría/Incubación 1:1 y Log de Actividad (CONGELADO)

* **Estado:** Implementado y fusionado en `main` (`v0.10.0`)
* **Fecha de cierre:** `2026-12-18`
* **Complejidad:** Media
* **Modelo sugerido / ejecutado:** Gemini 4 Neon / Claude Sonnet 5.5

---

## 1. Objetivo del Paso
1. Agrupar el PC Hub y la cría por **etapa evolutiva final** (separando ramas como *Flareon* y *Vaporeon* y gestionando pre-evoluciones ramificadas sin rama como *Eevee*), con backlog protegido de **máx. 5 ejemplares** (Evaluación + PC + Huevos) y suelta automática **Top 5 rotativo** con protección opcional de Shinies (`autoReleaseShinies`).
2. Pasar a un modelo de **cría e incubación 1:1 escalable a 1.000+ especies**:
   - **1 pareja por especie** (`MAX_BREEDERS_PER_SPECIES = 2`), con migración segura al PC para saves previos con 3–4 reproductores.
   - **1 incubadora dedicada por línea evolutiva final** avanzando en paralelo sin bloqueo ni *starvation* por ID de Pokédex.
   - **Pausa de cría al 0 % mientras incuba el huevo propio** (`pauseReason = 'incubating'`), evaluando el backlog de 5 al eclosionar.
   - **1 incubadora dedicada para Tienda de Huevos** (`MAX_SHOP_INCUBATORS = 1`), separada de los nidos de cría.
   - **Hábitat destino automático** estrictamente ligado a `autoRelease = true` (cuando `autoRelease = false`, todo entra siempre a Evaluación).
3. Implementar un **Registro de Actividad global (`📜`)** limpio en móvil (modal con filtros y persistencia local `pkfary_activity_log_v1` de hasta 100 entradas) con mensajes concisos tipo `🎯 Caterpie capturado: +4 ₽`.

## 2. Verificación Técnica
* `npm.cmd run lint`: 0 errores, 0 warnings.
* `npm.cmd run test`: 57/57 tests en verde (13 suites Vitest).
* `npm.cmd run build`: `tsc -b && vite build` PWA en verde (22 entradas precacheadas).
