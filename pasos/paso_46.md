# Paso 46.0 — Progresión Visual de Hábitats `Nv. 1→10` y Escalado Denso de Visibles (iOS)

* **Estado:** Pendiente (listo para revisión con `siguiente paso` y ejecución tras `"procede"`)
* **Rama prevista:** `paso-46` (desde `main` `v0.46.0`)
* **Nivel de Complejidad:** Media-Alta (evolución visual progresiva en Canvas 2D por nivel del hábitat `Nv. 1→10`, escalado denso de Pokémon visibles `6 → 36–40` sin degradar FPS en iOS Safari PWA y caché LRU en `spriteImageCache`)
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** / **Claude Opus 5.5** (diseño limpio de la capa visual progresiva en `HabitatScene.tsx`, límites de memoria GPU/imágenes en WebKit iOS y balance visual de densidad sin solapamientos ni saturación).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.46.0` (`main`, `eslint` 0/0, `vitest` 110/110, `tsc -b && vite build` PWA 53 entradas en verde).
En el Paso 45.0 se completaron los **`18/18` mapas pixel-art SoulSilver únicos (`768×384` WebP)** en `public/habitats/` con sus **18 máscaras de colisión `24×12`** calibradas en `src/data/habitatCollisions.ts` (todas con un claro central amplio y conexo), además del *cache-buster* PWA (`?v=2` / `pkfary-habitats-hgss-v2`).

Actualmente:
- `src/components/HabitatScene.tsx` muestra el mapa completo idéntico en `Nv. 1` y `Nv. 10`, y limita los Pokémon visibles a un máximo fijo (`MAX_VISIBLE_HABITAT_POKEMON = 10` en `src/utils/habitatShowcase.ts`), sin reflejar visualmente la inversión del jugador al mejorar el hábitat (`6 → 100` plazas).
- `spriteImageCache` en `src/components/HabitatScene.tsx` es un `Map` sin límite de entradas (crece indefinidamente si el jugador visita muchos hábitats con decenas de especies distintas en iOS Safari PWA).

### Objetivo del Paso 46.0
1. **Progresión Visual de Hábitats `Nv. 1→10` en `HabitatScene.tsx`:**
   - En **Nv. 1**, el hábitat luce como un recinto más pequeño y austero (acotando visualmente el área habilitada —p. ej. cercado/valla de expansión diegética pixel-art y restricción coherente del área caminable activa en `HabitatScene`—).
   - Al subir de nivel (**Nv. 1 → Nv. 10**), el recinto se expande progresivamente hasta abrir el mapa completo en Nv. 10 y añade **decoraciones temáticas pixel-art por nivel/bioma** (flores, faroles, rocas ornamentales, carteles/banderines Safari, partículas ambientales suaves) pre-renderizadas en canvas estático para mantener `60 fps` estables en iOS.
2. **Escalado Denso de Pokémon Visibles (`6 → 36–40`) en `src/utils/habitatShowcase.ts` y `HabitatScene.tsx`:**
   - Sustituir el tope fijo de `10` por una función pura `getMaxVisibleHabitatPokemon(level)` escalada con el nivel del hábitat (`Nv. 1: 6` → `Nv. 10: 36–40`, nunca superando la capacidad real del hábitat), manteniendo la prioridad de especies únicas más valiosas + relleno inteligente.
   - Evitar apilamientos/colisiones visuales excesivas al mostrar hasta `36–40` sprites en `640×320` (distribución inicial espaciada en las casillas caminables activas).
3. **Caché LRU en `spriteImageCache` para estabilidad en iOS Safari PWA:**
   - Acotar `spriteImageCache` (y `backdropImageCache` si aplica) con una política LRU ligera (p. ej. tope ~120–160 hojas de sprites) que libere referencias antiguas sin provocar parpadeos en el hábitat activo.
4. **Tests y Verificación:**
   - Tests unitarios en `tests/utils/habitatShowcase.test.ts` (y/o nuevo test de progresión visual/LRU) verificando la curva `Nv. 1→10`, el respeto de colisiones dentro del recinto activo y el desalojo LRU.
   - Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` (escala entera `1:1`, `image-rendering: pixelated`, proporción `2:1` sin `object-cover`, cero cambios destructivos en `saveVersion: 2`).
- Mantener la lógica pura (`getMaxVisibleHabitatPokemon`, cálculo de recinto activo, LRU) desacoplada de React y testeada con Vitest.
