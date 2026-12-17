# Paso 0: Definición del Plan y Arquitectura — PKFary

* **Estado:** Cerrado / Implementado (Congelado el `2026-12-17`)
* **Versión del Paso:** `v0.0.1`
* **Nivel de Complejidad:** Alta (Estratégica / Conceptual)
* **Modelo Sugerido para Ejecución:** `Claude Opus 5.5` (diseño arquitectónico y mitigación de deuda técnica) u `Orchestrator` (coordinación estratégica)
* **Justificación de Modelo:** La fase de diseño estratégico requiere alinear mecánicas de simulación, economía de juego y restricciones multiplataforma (iOS Safari + ROG Xbox Ally X + PC) con cero deuda técnica antes de abrir el Paso 1.

---

## 1. Regla Inmutable del Paso 0 (Prohibición Total de Código)
> **MANDATO ESTRICTO:** Durante todo el desarrollo del Paso 0, el agente tiene **terminantemente prohibido crear, modificar o tocar cualquier archivo de código fuente de la aplicación** (`.ts`, `.tsx`, `.js`, `.py`, componentes, estilos, rutas, endpoints, etc.).
>
> **Única actividad permitida:**
> 1. Analizar requerimientos y debatir alternativas con Carlos.
> 2. Redactar y acordar los cimientos en `ARQUITECTURA.md`.
> 3. Desglosar los pasos en la tabla viva de `PLAN_DE_ACCION.md` con niveles de complejidad y modelos sugeridos.
> 4. Registrar notas de diseño en este archivo `pasos/paso_0.md`.
>
> **Solo cuando Carlos emita la orden explícita `"paso finalizado"`, se cerrará este paso y se autorizará abordar la creación de código para el Paso 1.**

---

## 2. Decisiones de Diseño Acordadas

### 2.1 Enfoque de Gameplay (Opción A)
* **Gestión + Expediciones:** Juego enfocado en el *core loop* de gestión de Zona Safari (**PC Hub gráfico**, vista visual animada de **Hábitats** con nidos clicables, **Zona de Incubadoras** y **Huerto/Crafteo**) combinado con un **Mapa de Expediciones** por biomas y una **escena clásica de captura** estilo Pokémon DS/Gen 5.
* **Por qué no mundo abierto 2D top-down:** Mantiene el foco en el objetivo tycoon/cría, funciona de forma excelente con una mano en iPhone/iOS, con mando en Asus ROG Xbox Ally X y con ratón/teclado en PC, y reduce drásticamente el coste de producción de tilesets para 18 biomas.

### 2.2 Base de Datos y Estética (Pokémon ChirlGold)
* **Origen:** `C:\Users\EM2025007512\source\repos\Chirl89\HeartGold-Generations\guia_web\js\data.js` (ChirlGold v0.13.41) y resolución de sprites pixel-art Gen 5 de `guia_web/js/app.js`.
* **Alcance reutilizado:** Especies en español, tipos, stats base, árboles evolutivos (`evolves_to`), habilidades y sprites Gen 5 (cacheados offline vía Service Worker PWA). No se arrastran binarios NDS.

### 2.3 Reglas de Hábitats (18 Tipos + Doble Tipo)
* Existen **18 hábitats**, uno por cada tipo Pokémon, todos desbloqueables con dinero.
* **Inicio:** El jugador comienza únicamente con el **Hábitat Bicho** (especies que suben de nivel y crían rápido para arrancar la economía).
* **Doble tipo:** Un Pokémon de dos tipos (ej. *Volcarona* Bicho/Fuego) puede vivir indistintamente en cualquiera de sus dos hábitats si está desbloqueado.
* **Almacenamiento en PC:** Si el jugador obtiene un Pokémon (o eclosiona un huevo) cuyo tipo no tiene hábitat construido, permanece seguro en el **PC Hub** hasta desbloquear un hábitat compatible.
* **Progresión por Hábitat (MOs y Bonificadores):**
  - Hábitats clave desbloquean **MOs de Expedición** para acceder a nuevas zonas de captura (ej. *Planta → Corte*, *Agua → Surf*, *Roca → Golpe Roca*, *Lucha → Fuerza*, *Volador → Vuelo*, *Eléctrico → Destello*, *Hielo → Cascada*).
  - El resto de hábitats desbloquean rutas exclusivas y **bonificadores pasivos** del Safari (ej. *Normal → +aforo de visitantes*, *Acero → +slots de incubadora*, *Hada → +probabilidad de huevos de regalo*, *Veneno → +rendimiento del huerto*).

### 2.4 Reglas de Género, Cría, Nidos e Incubadoras
* **Género universal:** Todas las especies tienen género (`♂` / `♀`), incluidos Legendarios y especies originalmente sin género, con la única excepción de **Ditto**.
* **Ditto (Criador Universal):**
  - Puede alojarse en **cualquier hábitat** (ignora restricción de tipo).
  - Cría con cualquier especie en etapa evolutiva final presente en su mismo hábitat (generando huevos de la etapa base de esa especie).
  - **No se pueden criar Dittos** (Ditto + Ditto no produce huevos); solo se consiguen buscándolos en expediciones.
* **Condición de etapa evolutiva:** Solo pueden criar ejemplares en su **etapa evolutiva final** (incluyendo especies de etapa única que no evolucionan, como *Pinsir* o *Heracross*).
* **Mix de cría natural + Incubadoras:**
  - Los Pokémon en su hábitat suben de nivel, evolucionan al cumplir su requisito y, si hay pareja compatible (♂+♀ de etapa final o especie + Ditto), dejan **huevos en la Zona de Nido** del hábitat (hasta el límite de capacidad del hábitat/nido).
  - El jugador recoge los huevos del nido y los lleva a la **Zona de Incubadoras** (slots ampliables) para eclosionarlos y decidir si los suelta al hábitat o los guarda en el PC.

### 2.5 Economía, Reserva Protegida, Satisfacción y Legendarios
* **Ingresos y Puntuación:** Los visitantes pagan más cuanto mayor es la **variedad de especies** exhibidas en los hábitats, con un **extra por Pokémon especiales / Legendarios / Shinies**.
* **Reserva Protegida Variable (por especie y hábitat):**
  - El jugador configura desde el PC Hub cuántos ejemplares de cada especie están **protegidos** frente a capturas de visitantes (ej. 3 vs. 15 *Beedrill*).
  - Solo los ejemplares por encima de esa reserva son capturables por los visitantes.
  - *Tensión estratégica:* reserva baja → más capturas e ingresos rápidos, pero menos adultos criando; reserva alta → menos capturas inmediatas, pero mayor ritmo de huevos y población estable.
* **Satisfacción y Regalos de Huevos:**
  - Los visitantes acumulan un nivel de **Satisfacción** según variedad, especies especiales, disponibilidad de capturas y cuidado/alimentación de los hábitats.
  - Con satisfacción alta, los visitantes pueden dejar un **Huevo de Regalo** (incluso de especies de tipos aún no desbloqueados, incentivando su conservación en el PC y la compra de nuevos hábitats).
* **Legendarios:**
  - **Solo exhibición** (no capturables por visitantes, aportan un gran impulso de Satisfacción y Puntos Especiales).
  - Cría posible pero con **tasa de puesta muy baja y tiempo de incubación extremo** para ser un logro de *endgame* sin romper la economía.

### 2.6 Huerto y Crafteo (Paso 5)
* Huerto integrado en la Zona Safari para cultivar ingredientes y **Bonguris** (estilo Plata/Oro).
* Permite fabricar:
  - **Comida Pokémon** (acelera subida de nivel, felicidad/cría y satisfacción del hábitat).
  - **Pokéballs especiales** (mejores ratios de captura por tipo/condición en expediciones).
  - **Pociones / ítems de apoyo** para expediciones y cuidados.

### 2.7 Persistencia y Multiplataforma
* **Guardado:** Interfaz `SaveRepository` desacoplada. En fases 1–5 se usa almacenamiento local (`IndexedDB` / `localStorage`) + **Exportar/Importar JSON** para pruebas entre dispositivos. La sincronización en la nube se integrará en fase posterior sobre la misma interfaz.
* **Controles y UX:** Prioridad absoluta a **HTML5 PWA en iOS Safari**, con soporte de primera clase para **Asus ROG Xbox Ally X** (`Gamepad API`) y **PC** (teclado/ratón).

---

## 3. Criterios de Cierre del Paso 0
- [x] Repositorio Git enlazado a `https://github.com/Chirl89/PKFary` en rama `main`.
- [x] `ARQUITECTURA.md` redactado y alineado al stack y plataformas objetivo.
- [x] `PLAN_DE_ACCION.md` actualizado con los 6 pasos, modelos sugeridos y dependencias.
- [x] Reglas de diseño y *edge cases* documentados en `pasos/paso_0.md`.
- [x] Validación final de Carlos y orden **`paso finalizado`**.
