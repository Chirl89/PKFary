# Paso 74.0 — Hábitats Progresivos `Nv. 1` (11 Mapas: Agua → Fantasma) y Guía Operativa `18 × 10`

* **Estado:** Implementado y fusionado en `main` (`v0.75.0`)
* **Rama ejecutada:** `paso-74` (fusionada en `main` tras validación completa)
* **Nivel de Complejidad:** Media (generación autónoma 1-a-1 sin tocar Git, recorte `768×384` WebP con Pillow, calibración visual `24×12` de 11 máscaras conexas, documentación de flujo reutilizable y tests)
* **Modelo de IA Ejecutor:** **Gemini 4 Neon + `image-generator`**

---

## Resumen de Implementación

1. **11 nuevos mapas `Nv. 1` SoulSilver (`768×384` WebP, canvas lógico `384×192`, `minLevel: 1, maxLevel: 1`)** llevando la ronda `Nv. 1` de `3/18` a **`14/18`**:
   - `public/habitats/agua_lv1.webp` (*Orilla Cristalina*, `94,5 KB`, `41` casillas)
   - `public/habitats/normal_lv1.webp` (*Claro Sereno*, `108,8 KB`, `48` casillas)
   - `public/habitats/volador_lv1.webp` (*Risco de la Brisa*, `71,0 KB`, `60` casillas)
   - `public/habitats/veneno_lv1.webp` (*Charco Carmesí*, `62,6 KB`, `45` casillas)
   - `public/habitats/tierra_lv1.webp` (*Hoyo Ocre*, `86,1 KB`, `48` casillas)
   - `public/habitats/roca_lv1.webp` (*Pedregal Fósil*, `77,1 KB`, `50` casillas)
   - `public/habitats/electrico_lv1.webp` (*Rincón Voltio*, `95,7 KB`, `47` casillas)
   - `public/habitats/lucha_lv1.webp` (*Patio del Dojo*, `87,2 KB`, `44` casillas)
   - `public/habitats/psiquico_lv1.webp` (*Atrio Astral*, `106,4 KB`, `42` casillas)
   - `public/habitats/hielo_lv1.webp` (*Claro Glacial*, `113,4 KB`, `42` casillas)
   - `public/habitats/fantasma_lv1.webp` (*Rincón Espectral*, `67,3 KB`, `48` casillas)
2. **Guía operativa incorporada al repositorio:** `docs/GUIA_LOTES_ARTE_HABITATS.md` documentando la regla `18 × 10`, el modo solo-artefactos sin conflictos Git, el cron de `15 min` ante `HTTP 503`, el parón limpio ante `HTTP 429` y la plantilla de prompts para `Nv. 2 → Nv. 10`.
3. **Tests y verificación:** ampliado `tests/data/habitatAssets.test.ts` validando las 14 variantes `Nv. 1`, conectividad BFS, `lv1 < base` y `getHabitatDisplayName`. Verificado en verde: `eslint` 0/0, `vitest` 21 suites / 162 tests y `tsc -b && vite build` PWA 77 entradas.
