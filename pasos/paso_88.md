# Paso 88.0 — Tutorial Guiado de Bienvenida y Onboarding HGSS

* **Estado:** Implementado y congelado en `main` (`v0.89.0`)
* **Rama:** `paso-88` (desde `main`)
* **Nivel de Complejidad:** Media-Alta (flujo de bienvenida con login opcional Google, intro HGSS, selección de inicial sin hábitat ni Ditto inicial, secuencia guiada scriptada con XP congeladas y salto a Nv. 12, primera expedición con 2 Caterpie `♂+♀` asegurados, combate intro con inicial débil al del jugador, entrega especial de Ditto, explicación de Piedras Evolutivas, resaltado visual `.tutorial-highlight`, bloqueo guiado de acciones y botón `Omitir tutorial` seguro)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5 / Gemini 4 Neon**

---

## Decisiones de Diseño Acordadas con Carlos
1. **Pantalla de Bienvenida (login opcional con Google):** Solo en partidas nuevas (`needsStarterSelection`). Permite `☁️ Iniciar sesión con Google` (si tiene partida en la nube la carga y salta el tutorial) o `▶ Jugar en este dispositivo`.
2. **Intro breve HGSS + Selección de Inicial HGSS:** Reestilizar `NewGameStarterModal.tsx` a estilo HGSS. Al iniciar partida nueva con tutorial, se entrega únicamente el inicial elegido (`Nv. 5`, sin Ditto todavía y con `0` hábitats desbloqueados).
3. **XP congeladas durante el tutorial + salto scriptado a `Nv. 12`:** Mientras el tutorial está activo (`tutorial && !tutorial.completed`), la ganancia pasiva de XP queda congelada (`0×`) para evitar *exploits* offline. Al completar el paso de cría de los 2 Caterpie, el inicial sube de forma scriptada a **`Nv. 12`** (aprendiendo *Hoja Afilada* / *Dragoaliento* / *Mordisco* para poder elegir/cambiar sus 4 ataques).
4. **Secuencia guiada paso a paso con resaltado visual `.tutorial-highlight` y bloqueo limpio (con `Omitir tutorial` siempre disponible):**
   - `train_starter`: Ir a `Equipo → Entrenamiento` y colocar al inicial en entrenamiento de Nivel (explicando XP y qué son/para qué sirven los EVs).
   - `expedition_caterpies`: Ir a `Mundo → Explorar` (explicando bloqueo por regiones), entrar a *Bosque Verde* con pase gratis y capturar **2 Caterpie asegurados (`♂ + ♀`, 100 % captura, 0 % huida, botón Huir bloqueado hasta capturar ambos)**.
   - `unlock_bug_habitat`: Ir a `Hábitats` y desbloquear **Bicho (`0 ₽`)** (único hábitat clicable en este paso).
   - `breed_caterpies`: Entrar al hábitat **Bicho** → abrir **Zona de Cría** y colocar la pareja `Caterpie ♂ + ♀` (explicando IVs, naturalezas, habilidades y visitantes en el prado). Al completarse, el inicial sube a `Nv. 12`.
   - `prepare_starter_team`: Ir a `Equipo`, retirar al inicial de Entrenamiento, abrir su ficha para revisar/elegir sus **4 ataques** y añadirlo al **Equipo de Combate**.
   - `first_battle`: Ir a `Mundo → Combatir` (explicando combate automático a `Nv. 50`) y ganar al primer entrenador (`kanto-intro-1`, que usa el **inicial débil al del jugador**).
   - `ditto_reward`: Popup especial entregando a **Ditto** (explicando que es el único Ditto conocido, no se puede capturar y puede criar con cualquier especie).
   - `evolution_stones`: Breve explicación de la **Tienda → Evolutivos** (piedras permanentes que no se consumen, equipables en Cría o aplicables desde la Mochila) → fin del tutorial y desbloqueo total de XP.
5. **Seguridad y Retrocompatibilidad (`saveVersion: 2`):**
   - Partidas existentes sin `state.tutorial` se consideran automáticamente completadas (`completed: true`).
   - Pulsar **`Omitir tutorial`** en cualquier momento entrega automáticamente a Ditto (si aún no se ha entregado), desbloquea las XP y libera toda la interfaz sin *soft-locks*.
