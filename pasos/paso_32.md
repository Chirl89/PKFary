# Paso 32.0 — Imágenes Oficiales de Tipos Pokémon desde WikiDex

* **Estado:** Implementado y fusionado en `main` (`v0.33.0`)
* **Rama:** `paso-32` (fusionada y eliminada)
* **Complejidad:** Baja
* **Modelo sugerido:** Claude Sonnet 5.5 / Gemini 4 Carbon

---

## 1. Objetivo
Sustituir todas las representaciones actuales de tipos Pokémon (pastillas CSS en `TypeBadge` y emojis de `habitat.icon`) por las imágenes oficiales publicadas en `https://www.wikidex.net/wiki/Tipo`, garantizando soporte offline en iOS PWA y compatibilidad con GitHub Pages (`/PKFary/`).

## 2. Decisiones Técnicas
* **Enfoque híbrido (Opción A):**
  1. **18 cartuchos rectangulares LPZA (`Tipo_*_LPZA.png`, `150×36` px)** en `public/types/*.png` para `TypeBadge`.
  2. **18 iconos circulares vectoriales EP (`Tipo_*_icono_EP.svg`)** en `public/types/icons/*.svg` para el nuevo componente `TypeIcon`, sustituyendo todos los emojis de hábitat.
* **Alojamiento local + precaché PWA (`39,8 KB` totales):** Sin *hotlinking* a `images.wikidexcdn.net`; todos los assets se descargan y validan con `scripts/fetch-wikidex-types.mjs` usando variantes de español de España (`lucha`, `bicho`) y nombres ASCII sin tildes (`electrico`, `psiquico`, `dragon`), resueltos con `import.meta.env.BASE_URL`.

## 3. Verificación
* `npm.cmd run lint`: 0 errores / 0 warnings.
* `npm.cmd run test`: 14/14 suites, 87/87 tests en verde.
* `npm.cmd run build`: `tsc -b && vite build` sin avisos, PWA precache con 53 entradas.
