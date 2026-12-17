# Base de Conocimiento y Lecciones Aprendidas

Este documento registra los hallazgos técnicos, arquitecturas validadas, patrones funcionales y soluciones exitosas del proyecto.

> **Principio Fundamental de Aprendizaje:**
> Si para una tarea se intentan múltiples soluciones (por ejemplo, fallan 3 y la 4ª tiene éxito), esa solución comprobada se documenta aquí como la referencia definitiva. Ante cualquier tarea posterior similar, el agente debe consultar este registro y acudir **directamente a la solución probada**, evitando iteraciones o caminos fallidos previos.

---

## 1. Configuración de Entorno y Comandos Validados
* **Comandos de ejecución comprobados:**
  - Desarrollo local: `npm run dev` (o script correspondiente)
  - Comprobación de tipos: `npx tsc --noEmit`
  - Build de producción: `npm run build`

---

## 2. Histórico de Intentos Fallidos vs. Soluciones Exitosas
*(El agente registrará aquí automáticamente cualquier problema técnico resuelto tras descartar alternativas).*

* **Integración de Subagentes y Bucles Autónomos (Agentic Loops):**
  - *Problema:* Riesgo de que bucles de auto-corrección modifiquen el alcance, rompan la arquitectura o avancen solos de paso.
  - *Intento preliminar / fallo:* Dar autonomía abierta al modelo para iterar y dar pasos por finalizados.
  - *Causa técnica:* Ruptura del control humano y desincronización con el plan maestro.
  - *Solución Definitiva Comprobada:* Limitar el bucle estrictamente a la auto-corrección técnica pre-entrega (máximo 3 iteraciones de `tsc`/linters tras `"procede"`). El avance de paso y cambios en `main` siguen dependiendo de `"paso finalizado"` de Carlos.

* **Fuente de Datos y Sprites desde ChirlGold (Paso 0):**
  - *Problema:* Reutilizar los datos y estilo de Pokémon ChirlGold sin arrastrar binarios NDS ni romper la experiencia offline en iOS PWA.
  - *Intento preliminar / fallo:* Ninguno (evitado preventivamente mediante inspección en Paso 0).
  - *Causa técnica:* `HeartGold-Generations` es un proyecto ROM-hack NDS, pero ya mantiene un volcado web estructurado en español (`guia_web/js/data.js` con tipos, stats, habilidades y `evolves_to`) y resolución de slugs Gen 5 (`guia_web/js/app.js`).
  - *Solución Definitiva Comprobada:* Extraer un JSON tipado estático (`src/data/species.json`) desde `guia_web/js/data.js` mediante script ETL y cachear los sprites Gen 5 con el Service Worker de la PWA.

* **Enfoque de Juego Multiplataforma iOS + ROG Xbox Ally X + PC (Paso 0):**
  - *Problema:* Mezclar un RPG top-down completo con un tycoon de Safari y granja multiplica la complejidad y perjudica la ergonomía táctil en iOS.
  - *Intento preliminar / fallo:* Descartado preventivamente el mundo abierto tile-a-tile para v1.
  - *Causa técnica:* Requería tilesets para 18 biomas, motor de colisiones y D-Pad virtual incómodo en móvil.
  - *Solución Definitiva Comprobada:* Opción A — PC Hub gráfico + vista visual animada de hábitats/nidos + Mapa de Expediciones con escena clásica de captura sobre React/Tailwind + entrada unificada Táctil/Gamepad/Teclado.

---

## 3. Plantilla de Registro de Incidencias Futuras
* **Plantilla:**
  - *Problema:* [Descripción precisa del error o comportamiento no deseado].
  - *Intento preliminar / fallo:* [Qué se intentó primero y por qué falló].
  - *Causa técnica:* [Razón exacta del fallo].
  - *Solución Definitiva Comprobada:* [La vía que funcionó y debe usarse siempre en adelante].
