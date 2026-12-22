# Paso 47.0 — Tienda de Objetos Permanentes, Slot por Zona de Cría y SafariDex en PC

* **Estado:** Implementado y congelado en `main` (`v0.48.0`, rama `paso-47` fusionada y eliminada)
* **Decisiones finales consolidadas:**
  - Intercambio en `PLAN_DE_ACCION.md` de los antiguos Pasos 48 y 49: el nuevo **Paso 48.0** reactiva Formas Regionales y Ramas Evolutivas, y el nuevo **Paso 49.0** aborda el Rediseño Visual de la Zona de Cría.
  - Inventario por unidades permanentes (`SaveState.ownedZoneItems?`, 1 unidad = 1 Zona de Cría a la vez a precio fijo; al retirar o vaciar la zona, la unidad vuelve automáticamente al inventario).
  - Objetos Evolutivos (`₽`) + Objetos Especiales de Cría (`₽ + PE`, activos de inmediato: `Piedra Eterna`, `Huevo Suerte`, `Campana Alivio`, `Amuleto Oval`, `Lazo Destino`).
  - Herramienta de inyección de recursos (`+100.000 ₽` / `+100 PE`) en `SettingsModal.tsx` exclusivamente bajo `import.meta.env.DEV` (eliminada automáticamente en producción).
* **Rama prevista:** `paso-47` (desde `main` `v0.47.0`)
* **Nivel de Complejidad:** Media-Alta (reestructuración de navegación principal a 4 pestañas con `SafariDex` como sub-pestaña de `PC`, guía evolutiva sin spoilers, nueva pestaña `🏪 Tienda` de objetos evolutivos **no consumibles**, equipamiento individual por **Zona de Cría** en `BreedingZoneState` y motor genérico de evoluciones por objeto en `evolutionEngine.ts`).
* **Modelo de IA Sugerido:** **Claude Sonnet 5.5** (equilibrio óptimo entre arquitectura React/UI limpia en `NavBar`, `PcHubView`, nueva `ShopView`, `BreedingZoneDetail` y lógica determinista en `evolutionEngine.ts` + Vitest).

---

## Prompt Autocontenido para el Siguiente Agente

### Contexto
PKFary está en `v0.47.0` (`main`, `eslint` 0/0, `vitest` 114/114, `tsc -b && vite build` PWA 53 entradas en verde, `saveVersion: 2`).
En el Paso 44 se introdujeron las **Zonas de Cría por hábitat** (`BreedingZoneState` en `HabitatState.breedingZones`) y el motor genérico de evoluciones por entorno (`HABITAT_EVOLUTION_RULES`, estrenado con `Eevee`). En el Paso 46 se limpió el PC para que sea visor puro con envío a Zonas de Cría/Hábitats y se escalaron los visibles en hábitat a `6 → 40` con caché LRU.

Actualmente:
- La navegación principal tiene 4 pestañas: `Hábitats`, `Explorar`, `PC`, `SafariDex`.
- No existe aún una tienda de objetos evolutivos ni forma de equipar objetos a una Zona de Cría (imprescindible para preparar las evoluciones ramificadas por objeto del Paso 49, como `Slowpoke → Slowbro` sin objeto vs. `Slowpoke + Roca del Rey → Slowking` en otra Zona de Cría del mismo hábitat).
- `SafariDexView.tsx` no indica cómo evoluciona cada especie (nivel, hábitat/entorno, objeto equipado, etc.).

### Objetivo del Paso 47.0
1. **Reubicación de `SafariDex` como sub-pestaña de `PC` y 4.ª pestaña `🏪 Tienda`:**
   - Integrar un conmutador limpio dentro de la pestaña `PC` (`📦 Almacén PC` / `📖 SafariDex`) manteniendo las 4 pestañas principales en `NavBar.tsx` / `src/input/types.ts`: `Hábitats`, `Explorar`, `PC`, `Tienda`.
   - En `SafariDexView.tsx`, añadir una **guía evolutiva** clara para cada especie (ej. evolución por nivel, por hábitat/entorno o por objeto en Zona de Cría; respetando cero spoilers para especies no descubiertas donde corresponda).
2. **Catálogo de Objetos Permanentes (No Consumibles) y `🏪 Tienda` (`src/data/items.ts`, `src/views/ShopView.tsx`):**
   - Definir catálogo tipado de **objetos evolutivos no consumibles** (desbloqueo permanente una sola vez con `₽` y/o `PE`, p. ej. `Roca del Rey`, `Revestimiento Metálico`, `Piedra Solar`, `Piedra Lunar`, `Piedra Alba`, `Piedra Noche`, `Piedra Día`, `Manzana Ácida`, `Manzana Dulce`, `Escama Dragón`, `Colmillo Agudo`, etc. — acordar lista exacta con Carlos antes de `"procede"`).
   - Persistir `unlockedItems?: string[]` en `SaveState` (compatible con `saveVersion: 2` sin romper partidas existentes).
   - Crear `ShopView.tsx` responsive (iOS Safari + ROG Ally X + PC) para comprar y consultar los objetos permanentes desbloqueados y en qué especies sirven.
3. **Slot de Objeto por Zona de Cría (`BreedingZoneState.equippedItemId?`) y Motor de Evolución (`src/engine/evolutionEngine.ts`):**
   - Añadir campo opcional `equippedItemId?: string | null` en `BreedingZoneState` (afecta a todos los Pokémon de esa Zona de Cría — pareja y cola — permitiendo tener dos zonas de la misma especie en el mismo hábitat con distinto resultado evolutivo).
   - Añadir selector de objeto equipado dentro de `BreedingZoneDetail.tsx` (mostrando solo los objetos desbloqueados en Tienda + opción `Ninguno`).
   - Implementar motor genérico `ITEM_EVOLUTION_RULES` en `src/engine/constants.ts` / `src/engine/evolutionEngine.ts` que conviva limpiamente con `HABITAT_EVOLUTION_RULES` (prioridad explícita: objeto equipado en la Zona de Cría > entorno del hábitat > evolución lineal por nivel) e indicador sin spoilers (`Evoluciona aquí → ?` / nombre si ya descubierta).
4. **Tests y Verificación:**
   - Tests unitarios en Vitest cubriendo compra permanente en tienda (idempotencia, saldo insuficiente), equipamiento/desequipamiento en una Zona de Cría concreta sin afectar a otra zona del mismo hábitat, y evolución por objeto vs. evolución estándar/por entorno.
   - Sanity check obligatorio: `npm.cmd run lint`, `npm.cmd run test` y `npm.cmd run build` (`tsc -b && vite build`).

### Restricciones y Calidad
- Respetar `ARQUITECTURA.md` (motor puro desacoplado de React en `src/engine/`, compatibilidad 100 % con `saveVersion: 2`, cero código muerto, áreas táctiles `≥ 44×44px` en iOS y soporte `Gamepad API`).
- Mantener la navegación principal en exactamente **4 pestañas** (`Hábitats`, `Explorar`, `PC`, `Tienda`).
