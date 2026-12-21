# Paso 11.0 — Expediciones por Región/Bioma, Legendarios Únicos y Simplificación del Bucle (CERRADO)

* **Estado:** Implementado y fusionado en `main` (`v0.12.0`).
* **Complejidad:** Media-Alta.
* **Modelo utilizado:** Gemini 4 Neon / Claude Sonnet 5.5.

## Decisiones clave cerradas con Carlos
1. **9 Regiones × 4 Sub-biomas (36 rutas):**
   - Kanto (`#1–151`), Johto (`#152–251`), Hoenn (`#252–386`), Sinnoh (`#387–493`), Teselia (`#544–699`), Kalos (`#700–771`), Alola (`#772–859` + `_alola`), Galar/Hisui (`#860–955` + `_galar`/`_hisui`) y Paldea (`#956–1075`).
   - 4 sub-biomas por región cubriendo los 18 tipos (*Pradera y Bosque*, *Costa y Glaciar*, *Montaña y Caverna*, *Santuario Místico*).
   - Desbloqueo encadenado al completar el **100 % de la Pokédex de la región anterior** (Legendarios incluidos), con regla anti-soft-lock de bebés (`isWildEligibleInOwnRegion`).
2. **Legendarios orgánicos, únicos (`1` por especie) e inmunes en hábitat + Radar `10 PE`:**
   - Eliminado el *Santuario de las Leyendas*.
   - Al capturar un Legendario no vuelve a aparecer; si huye o falla la captura sigue pudiendo salir.
   - Exhibición pura en hábitats (inmunes a capturas de visitantes) y toggle **Radar Legendario (`10 PE` · `×5` aparición)** cuando quedan Legendarios pendientes en el sub-bioma.
3. **Simplificación del bucle:**
   - Eliminadas las MOs, el Huerto y la Tienda de Huevos de la UI y del tick principal, manteniendo 100 % de compatibilidad con `saveVersion: 1`.
   - Barra de 5 pestañas limpias (`Hábitats`, `Explorar`, `PC`, `Huevos`, `SafariDex`) + filtro regional y *"Faltan"* en SafariDex.
4. **Envío directo al PC:**
   - Retirar de cría/hábitat, eclosionar huevos y capturar en expedición (con `autoRelease = false`) envían directamente a `location: 'pc'`.

## Verificación final
* `eslint .`: 0 errores, 0 warnings.
* `vitest run`: 13/13 suites, 57/57 tests en verde (incluida verificación de 1.052/1.052 especies sin soft-locks).
* `tsc -b && vite build`: build + PWA Service Worker en verde.
