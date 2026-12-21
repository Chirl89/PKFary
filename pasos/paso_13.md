# Paso 13.0 — 72 Zonas Icónicas WikiDex por Región (CERRADO)

* **Estado:** Implementado y fusionado en `main` (`v0.14.0`).
* **Complejidad:** Media-Alta (curación completa del dataset de las 9 regiones).
* **Modelo utilizado:** Gemini 4 Neon.

## Decisiones clave cerradas con Carlos
1. **8 zonas icónicas por región (72 rutas totales en las 9 regiones):**
   - Sustitución de los 4 sub-biomas genéricos por ubicaciones icónicas con nomenclatura oficial WikiDex en español (ej. en Kanto: *Bosque Verde*, *Mt. Moon y Túnel Roca*, *Central de Energía*, *Torre Pokémon y Mansión*, *Islas Espuma y Costa*, *Zona Safari de Kanto*, *Calle Victoria* y *Cueva Celeste*).
   - Permite pools mucho más acotados (6–15 especies por zona) manteniendo **solapes naturales** propios de Pokémon (ej. Pikachu en *Bosque Verde* y *Central de Energía*).
2. **Ubicación temática con sentido de *lore* para no salvajes:**
   - Iniciales, fósiles, Pokémon regalo (Eevee, Porygon, Lapras, etc.), formas regionales, Ultraentes, Paradoja y Legendarios/Singulares (ej. Mew en *Torre Pokémon y Mansión*, Mewtwo en *Cueva Celeste*, Zapdos en *Central de Energía*, Articuno en *Islas Espuma*, Moltres en *Calle Victoria*) ubicados en sus zonas más representativas.
3. **Motor basado en `speciesIds` explícitos y pases iniciales:**
   - `ExpeditionZone` define `speciesIds: readonly number[]` y deriva `types` automáticamente por frecuencia.
   - `STARTER_EXPEDITION_ZONE_ID` pasa a `'kanto-bosque-verde'` manteniendo compatibilidad total con partidas `saveVersion: 1`.
4. **UI de Expediciones (`ExpeditionView.tsx`):**
   - Tarjetas con descripción breve de la zona, tope de 4 badges de tipos predominantes (`+N`), contador `Vistos X/Y` y badge `✓ 100%` al completar todas las especies de la zona.

## Verificación final
* `eslint .`: 0 errores, 0 warnings.
* `vitest run`: 13/13 suites, 59/59 tests en verde (verificación exhaustiva de las 72 zonas, 0 vacías, 0 IDs fuera de región y 1.052/1.052 especies alcanzables sin soft-locks).
* `tsc -b && vite build`: build + PWA Service Worker en verde.
