import type { CSSProperties } from 'react';
import type { ExpeditionZoneIconId } from '../data/expeditions';
import type { RegionId } from '../data/regions';

export type { ExpeditionZoneIconId };

interface BaseIconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const baseProps = (size: number, className?: string, style?: CSSProperties) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  shapeRendering: 'crispEdges' as const,
  'aria-hidden': true as const,
  className: `inline-block shrink-0 ${className ?? ''}`.trim(),
  style,
});

/** Emblema pixel-art 16×16 estilo HGSS para cada una de las 9 regiones */
export function RegionEmblemIcon({
  regionId,
  size = 20,
  className,
  style,
}: BaseIconProps & { regionId: RegionId }) {
  switch (regionId) {
    case 'kanto':
      // Hoja verde clásica de Kanto
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="8" y="1" width="5" height="1" fill="#101820" />
          <rect x="6" y="2" width="2" height="1" fill="#101820" />
          <rect x="13" y="2" width="1" height="5" fill="#101820" />
          <rect x="4" y="3" width="2" height="1" fill="#101820" />
          <rect x="3" y="4" width="1" height="4" fill="#101820" />
          <rect x="12" y="7" width="1" height="3" fill="#101820" />
          <rect x="2" y="8" width="1" height="4" fill="#101820" />
          <rect x="10" y="10" width="2" height="1" fill="#101820" />
          <rect x="6" y="11" width="4" height="1" fill="#101820" />
          <rect x="3" y="12" width="3" height="1" fill="#101820" />
          <rect x="2" y="13" width="2" height="2" fill="#101820" />
          {/* Hoja */}
          <rect x="8" y="2" width="5" height="5" fill="#46b860" />
          <rect x="6" y="3" width="7" height="5" fill="#46b860" />
          <rect x="4" y="4" width="8" height="6" fill="#32964b" />
          <rect x="3" y="8" width="7" height="3" fill="#277a3c" />
          <rect x="4" y="11" width="2" height="1" fill="#277a3c" />
          {/* Brillo + nervadura */}
          <rect x="8" y="3" width="3" height="2" fill="#8ae89c" />
          <rect x="6" y="5" width="2" height="1" fill="#8ae89c" />
          <rect x="10" y="5" width="1" height="1" fill="#d9ffd9" />
          <rect x="8" y="6" width="2" height="1" fill="#d9ffd9" />
          <rect x="6" y="8" width="2" height="1" fill="#d9ffd9" />
          <rect x="4" y="10" width="2" height="1" fill="#d9ffd9" />
          <rect x="3" y="12" width="1" height="2" fill="#8c5a2b" />
        </svg>
      );

    case 'johto':
      // Campana dorada de Torre Campana (Ciudad Iris)
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="7" y="1" width="2" height="2" fill="#101820" />
          <rect x="5" y="3" width="6" height="1" fill="#101820" />
          <rect x="4" y="4" width="1" height="4" fill="#101820" />
          <rect x="11" y="4" width="1" height="4" fill="#101820" />
          <rect x="3" y="8" width="1" height="3" fill="#101820" />
          <rect x="12" y="8" width="1" height="3" fill="#101820" />
          <rect x="2" y="11" width="12" height="2" fill="#101820" />
          <rect x="6" y="13" width="4" height="2" fill="#101820" />
          {/* Cuerpo dorado */}
          <rect x="5" y="4" width="6" height="4" fill="#f0b835" />
          <rect x="4" y="8" width="8" height="3" fill="#e09c1e" />
          <rect x="3" y="11" width="10" height="1" fill="#c27a12" />
          {/* Brillos y badajo */}
          <rect x="6" y="4" width="2" height="4" fill="#ffe587" />
          <rect x="5" y="8" width="2" height="2" fill="#ffe587" />
          <rect x="7" y="13" width="2" height="1" fill="#fff0b3" />
          {/* Cinta roja */}
          <rect x="5" y="3" width="6" height="1" fill="#d94242" />
        </svg>
      );

    case 'hoenn':
      // Ola / Orbe marino de Hoenn
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="5" y="1" width="6" height="1" fill="#101820" />
          <rect x="3" y="2" width="2" height="1" fill="#101820" />
          <rect x="11" y="2" width="2" height="1" fill="#101820" />
          <rect x="2" y="3" width="1" height="10" fill="#101820" />
          <rect x="13" y="3" width="1" height="10" fill="#101820" />
          <rect x="3" y="13" width="2" height="1" fill="#101820" />
          <rect x="11" y="13" width="2" height="1" fill="#101820" />
          <rect x="5" y="14" width="6" height="1" fill="#101820" />
          {/* Agua interior */}
          <rect x="5" y="2" width="6" height="12" fill="#1d7bd8" />
          <rect x="3" y="3" width="10" height="10" fill="#1d7bd8" />
          <rect x="3" y="9" width="10" height="4" fill="#1456a3" />
          <rect x="5" y="12" width="6" height="2" fill="#1456a3" />
          {/* Cresta de ola */}
          <rect x="5" y="4" width="5" height="2" fill="#7cd4ff" />
          <rect x="4" y="6" width="3" height="2" fill="#e6f9ff" />
          <rect x="7" y="5" width="4" height="1" fill="#e6f9ff" />
          <rect x="9" y="7" width="3" height="2" fill="#38bdf8" />
          <rect x="4" y="10" width="8" height="1" fill="#5cc6ff" />
        </svg>
      );

    case 'sinnoh':
      // Monte Corona y destello de Columna Lanza
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Destello superior */}
          <rect x="7" y="1" width="2" height="1" fill="#c7d2fe" />
          <rect x="6" y="2" width="4" height="1" fill="#818cf8" />
          <rect x="7" y="2" width="2" height="1" fill="#ffffff" />
          {/* Contorno montaña */}
          <rect x="7" y="4" width="2" height="1" fill="#101820" />
          <rect x="6" y="5" width="4" height="1" fill="#101820" />
          <rect x="5" y="6" width="6" height="2" fill="#101820" />
          <rect x="4" y="8" width="8" height="2" fill="#101820" />
          <rect x="2" y="10" width="12" height="4" fill="#101820" />
          {/* Relleno pizarra + nieve */}
          <rect x="7" y="5" width="2" height="2" fill="#eef4ff" />
          <rect x="6" y="7" width="4" height="2" fill="#c7d6f0" />
          <rect x="5" y="9" width="6" height="4" fill="#5c6fa8" />
          <rect x="3" y="11" width="10" height="2" fill="#465585" />
          <rect x="8" y="9" width="3" height="4" fill="#3b4873" />
          {/* Pilares */}
          <rect x="4" y="9" width="1" height="2" fill="#a5b4fc" />
          <rect x="11" y="9" width="1" height="2" fill="#a5b4fc" />
        </svg>
      );

    case 'teselia':
      // Rayo blanco/dorado sobre placa oscura (Teselia)
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="6" y="1" width="5" height="1" fill="#101820" />
          <rect x="5" y="2" width="1" height="3" fill="#101820" />
          <rect x="11" y="2" width="1" height="3" fill="#101820" />
          <rect x="4" y="5" width="1" height="4" fill="#101820" />
          <rect x="10" y="5" width="3" height="1" fill="#101820" />
          <rect x="12" y="6" width="1" height="3" fill="#101820" />
          <rect x="4" y="9" width="3" height="1" fill="#101820" />
          <rect x="10" y="9" width="2" height="2" fill="#101820" />
          <rect x="6" y="10" width="1" height="5" fill="#101820" />
          <rect x="8" y="11" width="2" height="2" fill="#101820" />
          <rect x="7" y="13" width="2" height="2" fill="#101820" />
          {/* Relleno rayo */}
          <rect x="6" y="2" width="5" height="3" fill="#facc15" />
          <rect x="5" y="5" width="5" height="4" fill="#facc15" />
          <rect x="7" y="6" width="5" height="3" fill="#eab308" />
          <rect x="7" y="9" width="3" height="2" fill="#eab308" />
          <rect x="7" y="11" width="1" height="2" fill="#ca8a04" />
          {/* Brillo central */}
          <rect x="7" y="3" width="2" height="4" fill="#fef9c3" />
          <rect x="8" y="7" width="2" height="2" fill="#ffffff" />
        </svg>
      );

    case 'kalos':
      // Estrella / emblema real de Kalos
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="7" y="1" width="2" height="14" fill="#101820" />
          <rect x="1" y="7" width="14" height="2" fill="#101820" />
          <rect x="5" y="4" width="6" height="8" fill="#101820" />
          <rect x="4" y="5" width="8" height="6" fill="#101820" />
          {/* Estrella rosa-magenta */}
          <rect x="7" y="2" width="2" height="12" fill="#ec4899" />
          <rect x="2" y="7" width="12" height="2" fill="#ec4899" />
          <rect x="5" y="5" width="6" height="6" fill="#f472b6" />
          <rect x="6" y="4" width="4" height="8" fill="#f472b6" />
          <rect x="4" y="6" width="8" height="4" fill="#f472b6" />
          {/* Núcleo dorado/blanco */}
          <rect x="6" y="6" width="4" height="4" fill="#fde047" />
          <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
        </svg>
      );

    case 'alola':
      // Flor de hibisco tropical de Alola
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Contorno pétalos */}
          <rect x="6" y="1" width="4" height="14" fill="#101820" />
          <rect x="1" y="6" width="14" height="4" fill="#101820" />
          <rect x="3" y="3" width="10" height="10" fill="#101820" />
          {/* Pétalos coral/naranja */}
          <rect x="6" y="2" width="4" height="12" fill="#fb923c" />
          <rect x="2" y="6" width="12" height="4" fill="#fb923c" />
          <rect x="4" y="4" width="8" height="8" fill="#f97316" />
          {/* Brillos en pétalos */}
          <rect x="7" y="3" width="2" height="2" fill="#fed7aa" />
          <rect x="3" y="7" width="2" height="2" fill="#fed7aa" />
          <rect x="11" y="7" width="2" height="2" fill="#ea580c" />
          <rect x="7" y="11" width="2" height="2" fill="#ea580c" />
          {/* Centro amarillo */}
          <rect x="6" y="6" width="4" height="4" fill="#facc15" />
          <rect x="7" y="7" width="2" height="2" fill="#fef9c3" />
        </svg>
      );

    case 'galar':
      // Escudo real de Galar y Hisui
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="3" y="1" width="10" height="1" fill="#101820" />
          <rect x="2" y="2" width="1" height="7" fill="#101820" />
          <rect x="13" y="2" width="1" height="7" fill="#101820" />
          <rect x="3" y="9" width="1" height="3" fill="#101820" />
          <rect x="12" y="9" width="1" height="3" fill="#101820" />
          <rect x="4" y="12" width="2" height="1" fill="#101820" />
          <rect x="10" y="12" width="2" height="1" fill="#101820" />
          <rect x="6" y="13" width="4" height="2" fill="#101820" />
          {/* Marco dorado */}
          <rect x="3" y="2" width="10" height="7" fill="#e5b84b" />
          <rect x="4" y="9" width="8" height="3" fill="#d49b2a" />
          <rect x="6" y="12" width="4" height="2" fill="#b87e1a" />
          {/* Interior púrpura real */}
          <rect x="4" y="3" width="8" height="6" fill="#7c3aed" />
          <rect x="5" y="9" width="6" height="2" fill="#6d28d9" />
          <rect x="7" y="11" width="2" height="1" fill="#5b21b6" />
          {/* Cruz / espada plateada */}
          <rect x="7" y="4" width="2" height="6" fill="#e2e8f0" />
          <rect x="5" y="6" width="6" height="1" fill="#cbd5e1" />
          <rect x="7" y="4" width="1" height="3" fill="#ffffff" />
        </svg>
      );

    case 'paldea':
      // Cristal Teracristal de Paldea
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="7" y="1" width="2" height="1" fill="#101820" />
          <rect x="5" y="2" width="6" height="1" fill="#101820" />
          <rect x="3" y="3" width="2" height="2" fill="#101820" />
          <rect x="11" y="3" width="2" height="2" fill="#101820" />
          <rect x="2" y="5" width="1" height="6" fill="#101820" />
          <rect x="13" y="5" width="1" height="6" fill="#101820" />
          <rect x="3" y="11" width="2" height="2" fill="#101820" />
          <rect x="11" y="11" width="2" height="2" fill="#101820" />
          <rect x="5" y="13" width="6" height="1" fill="#101820" />
          <rect x="7" y="14" width="2" height="1" fill="#101820" />
          {/* Facetas turquesa/cian */}
          <rect x="7" y="2" width="2" height="12" fill="#2dd4bf" />
          <rect x="5" y="3" width="6" height="10" fill="#14b8a6" />
          <rect x="3" y="5" width="10" height="6" fill="#0d9488" />
          {/* Brillos */}
          <rect x="5" y="4" width="3" height="4" fill="#99f6e4" />
          <rect x="4" y="6" width="2" height="2" fill="#ccfbf1" />
          <rect x="7" y="5" width="2" height="2" fill="#ffffff" />
          <rect x="9" y="8" width="3" height="3" fill="#0f766e" />
        </svg>
      );
  }
}

/** Icono pixel-art 16×16 estilo mapa Pokégear HGSS para los 14 arquetipos de zona */
export function ExpeditionZoneIcon({
  icon,
  size = 20,
  className,
  style,
}: BaseIconProps & { icon: ExpeditionZoneIconId }) {
  switch (icon) {
    case 'forest':
      // Árbol frondoso HGSS
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Contorno copa */}
          <rect x="5" y="1" width="6" height="1" fill="#101820" />
          <rect x="3" y="2" width="2" height="1" fill="#101820" />
          <rect x="11" y="2" width="2" height="1" fill="#101820" />
          <rect x="2" y="3" width="1" height="6" fill="#101820" />
          <rect x="13" y="3" width="1" height="6" fill="#101820" />
          <rect x="3" y="9" width="3" height="1" fill="#101820" />
          <rect x="10" y="9" width="3" height="1" fill="#101820" />
          {/* Copa verde */}
          <rect x="5" y="2" width="6" height="7" fill="#3da352" />
          <rect x="3" y="3" width="10" height="6" fill="#3da352" />
          <rect x="4" y="3" width="5" height="3" fill="#72d67c" />
          <rect x="6" y="2" width="3" height="1" fill="#72d67c" />
          <rect x="3" y="7" width="10" height="2" fill="#27733a" />
          {/* Tronco */}
          <rect x="6" y="9" width="4" height="6" fill="#101820" />
          <rect x="7" y="9" width="2" height="5" fill="#9c6639" />
          <rect x="7" y="9" width="1" height="5" fill="#bd8452" />
        </svg>
      );

    case 'meadow':
      // Hierba alta clásica Pokémon + florecilla
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Suelo */}
          <rect x="2" y="13" width="12" height="2" fill="#101820" />
          <rect x="3" y="13" width="10" height="1" fill="#3f8f4b" />
          {/* Tallos de hierba alta */}
          <rect x="2" y="6" width="2" height="7" fill="#101820" />
          <rect x="5" y="4" width="2" height="9" fill="#101820" />
          <rect x="9" y="5" width="2" height="8" fill="#101820" />
          <rect x="12" y="7" width="2" height="6" fill="#101820" />
          <rect x="3" y="7" width="1" height="6" fill="#52c76b" />
          <rect x="6" y="5" width="1" height="8" fill="#7be88c" />
          <rect x="7" y="8" width="2" height="5" fill="#3da352" />
          <rect x="10" y="6" width="1" height="7" fill="#52c76b" />
          <rect x="12" y="8" width="1" height="5" fill="#3da352" />
          {/* Florecilla amarilla */}
          <rect x="10" y="2" width="3" height="3" fill="#facc15" />
          <rect x="11" y="3" width="1" height="1" fill="#ffffff" />
        </svg>
      );

    case 'cave':
      // Entrada de cueva rocosa estilo HGSS
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="4" y="2" width="8" height="1" fill="#101820" />
          <rect x="2" y="3" width="2" height="2" fill="#101820" />
          <rect x="12" y="3" width="2" height="2" fill="#101820" />
          <rect x="1" y="5" width="1" height="9" fill="#101820" />
          <rect x="14" y="5" width="1" height="9" fill="#101820" />
          <rect x="2" y="13" width="12" height="1" fill="#101820" />
          {/* Roca exterior */}
          <rect x="4" y="3" width="8" height="10" fill="#8f8578" />
          <rect x="2" y="5" width="12" height="8" fill="#756c61" />
          <rect x="4" y="3" width="5" height="2" fill="#b5aba0" />
          <rect x="3" y="5" width="2" height="3" fill="#a3988c" />
          {/* Boca oscura de la cueva */}
          <rect x="5" y="7" width="6" height="6" fill="#181c26" />
          <rect x="6" y="6" width="4" height="1" fill="#181c26" />
          <rect x="6" y="8" width="4" height="5" fill="#0d1017" />
          {/* Brillo mineral */}
          <rect x="9" y="9" width="1" height="1" fill="#7dd3fc" />
        </svg>
      );

    case 'mountain':
      // Cumbre montañosa nevada
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="7" y="2" width="2" height="1" fill="#101820" />
          <rect x="6" y="3" width="4" height="2" fill="#101820" />
          <rect x="5" y="5" width="6" height="2" fill="#101820" />
          <rect x="3" y="7" width="10" height="2" fill="#101820" />
          <rect x="1" y="9" width="14" height="5" fill="#101820" />
          {/* Nieve */}
          <rect x="7" y="3" width="2" height="2" fill="#f1f5f9" />
          <rect x="6" y="5" width="4" height="2" fill="#cbd5e1" />
          {/* Ladera rocosa */}
          <rect x="4" y="7" width="8" height="6" fill="#7c8799" />
          <rect x="2" y="10" width="12" height="3" fill="#5e6878" />
          <rect x="8" y="7" width="4" height="6" fill="#4c5563" />
          {/* Pico secundario */}
          <rect x="3" y="9" width="2" height="2" fill="#94a3b8" />
        </svg>
      );

    case 'volcano':
      // Volcán con lava incandescente
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Humo / chispas */}
          <rect x="7" y="1" width="2" height="1" fill="#fde047" />
          <rect x="5" y="2" width="1" height="1" fill="#fb923c" />
          <rect x="10" y="2" width="1" height="1" fill="#fb923c" />
          {/* Contorno cono */}
          <rect x="4" y="4" width="8" height="2" fill="#101820" />
          <rect x="3" y="6" width="10" height="3" fill="#101820" />
          <rect x="1" y="9" width="14" height="5" fill="#101820" />
          {/* Roca volcánica */}
          <rect x="4" y="6" width="8" height="7" fill="#574a47" />
          <rect x="2" y="10" width="12" height="3" fill="#3d3331" />
          {/* Cráter y río de lava */}
          <rect x="5" y="4" width="6" height="2" fill="#f97316" />
          <rect x="6" y="4" width="4" height="1" fill="#fde047" />
          <rect x="7" y="6" width="2" height="4" fill="#ef4444" />
          <rect x="8" y="8" width="2" height="3" fill="#f97316" />
          <rect x="7" y="6" width="1" height="2" fill="#fde047" />
        </svg>
      );

    case 'water':
      // Olas de mar y costa HGSS
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="1" y="3" width="14" height="10" fill="#101820" />
          <rect x="2" y="4" width="12" height="8" fill="#1d85d8" />
          <rect x="2" y="8" width="12" height="4" fill="#1565b0" />
          {/* Espuma superior */}
          <rect x="3" y="5" width="3" height="1" fill="#e0f7ff" />
          <rect x="5" y="4" width="2" height="1" fill="#7dd3fc" />
          <rect x="9" y="5" width="4" height="1" fill="#e0f7ff" />
          <rect x="11" y="4" width="2" height="1" fill="#7dd3fc" />
          {/* Espuma inferior */}
          <rect x="2" y="9" width="4" height="1" fill="#7dd3fc" />
          <rect x="7" y="10" width="4" height="1" fill="#e0f7ff" />
          <rect x="12" y="9" width="2" height="1" fill="#7dd3fc" />
        </svg>
      );

    case 'ice':
      // Cristal / témpano de hielo
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="7" y="1" width="2" height="14" fill="#101820" />
          <rect x="5" y="3" width="6" height="10" fill="#101820" />
          <rect x="3" y="5" width="10" height="6" fill="#101820" />
          {/* Hielo */}
          <rect x="7" y="2" width="2" height="12" fill="#7dd3fc" />
          <rect x="5" y="4" width="6" height="8" fill="#38bdf8" />
          <rect x="4" y="6" width="8" height="4" fill="#38bdf8" />
          {/* Facetas brillantes */}
          <rect x="6" y="4" width="2" height="4" fill="#e0f2fe" />
          <rect x="7" y="3" width="1" height="2" fill="#ffffff" />
          <rect x="8" y="8" width="3" height="3" fill="#0284c7" />
        </svg>
      );

    case 'desert':
      // Dunas doradas + cactus
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Dunas */}
          <rect x="1" y="9" width="14" height="5" fill="#101820" />
          <rect x="2" y="10" width="12" height="3" fill="#e6a83c" />
          <rect x="2" y="9" width="6" height="2" fill="#f7cf6a" />
          <rect x="8" y="11" width="6" height="2" fill="#c7831e" />
          {/* Cactus */}
          <rect x="10" y="3" width="3" height="7" fill="#101820" />
          <rect x="8" y="5" width="2" height="3" fill="#101820" />
          <rect x="13" y="4" width="2" height="3" fill="#101820" />
          <rect x="11" y="4" width="1" height="6" fill="#46b860" />
          <rect x="9" y="6" width="2" height="1" fill="#46b860" />
          <rect x="12" y="5" width="2" height="1" fill="#2e8c45" />
          {/* Sol */}
          <rect x="3" y="2" width="3" height="3" fill="#fde047" />
          <rect x="4" y="3" width="1" height="1" fill="#ffffff" />
        </svg>
      );

    case 'ruins':
      // Ruinas Alfa / Templo antiguo con columnas
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Techo / dintel */}
          <rect x="2" y="2" width="12" height="3" fill="#101820" />
          <rect x="3" y="3" width="10" height="1" fill="#d6cbb8" />
          {/* Columnas */}
          <rect x="3" y="5" width="3" height="7" fill="#101820" />
          <rect x="10" y="5" width="3" height="7" fill="#101820" />
          <rect x="4" y="5" width="1" height="7" fill="#c7b9a1" />
          <rect x="11" y="5" width="1" height="7" fill="#c7b9a1" />
          {/* Inscripción central */}
          <rect x="7" y="7" width="2" height="2" fill="#818cf8" />
          {/* Base */}
          <rect x="1" y="12" width="14" height="2" fill="#101820" />
          <rect x="2" y="12" width="12" height="1" fill="#b3a38a" />
        </svg>
      );

    case 'tower':
      // Torre Pokémon / Mansión espectral
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Aguja / tejado */}
          <rect x="7" y="1" width="2" height="2" fill="#101820" />
          <rect x="5" y="3" width="6" height="2" fill="#101820" />
          <rect x="3" y="5" width="10" height="2" fill="#101820" />
          <rect x="4" y="7" width="8" height="7" fill="#101820" />
          {/* Fachada oscura */}
          <rect x="6" y="3" width="4" height="1" fill="#6b5b8c" />
          <rect x="4" y="5" width="8" height="1" fill="#534470" />
          <rect x="5" y="7" width="6" height="6" fill="#463861" />
          {/* Ventana espectral brillante */}
          <rect x="7" y="8" width="2" height="3" fill="#c084fc" />
          <rect x="7" y="8" width="1" height="2" fill="#f3e8ff" />
          {/* Fuego fatuo lateral */}
          <rect x="2" y="9" width="1" height="2" fill="#a855f7" />
          <rect x="13" y="8" width="1" height="2" fill="#a855f7" />
        </svg>
      );

    case 'power':
      // Central eléctrica / campo electromagnético
      return (
        <svg {...baseProps(size, className, style)}>
          <rect x="6" y="1" width="5" height="2" fill="#101820" />
          <rect x="5" y="3" width="5" height="3" fill="#101820" />
          <rect x="4" y="6" width="9" height="3" fill="#101820" />
          <rect x="7" y="9" width="5" height="3" fill="#101820" />
          <rect x="6" y="12" width="4" height="3" fill="#101820" />
          {/* Rayo */}
          <rect x="7" y="2" width="3" height="3" fill="#facc15" />
          <rect x="6" y="4" width="3" height="3" fill="#fef08a" />
          <rect x="5" y="7" width="7" height="1" fill="#facc15" />
          <rect x="8" y="8" width="3" height="3" fill="#eab308" />
          <rect x="7" y="11" width="2" height="3" fill="#facc15" />
          {/* Chispas */}
          <rect x="2" y="4" width="2" height="1" fill="#38bdf8" />
          <rect x="12" y="11" width="2" height="1" fill="#38bdf8" />
        </svg>
      );

    case 'flower':
      // Jardín / Bosque Lumirinto / Flora tropical
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Tallo */}
          <rect x="7" y="9" width="2" height="5" fill="#101820" />
          <rect x="5" y="11" width="2" height="2" fill="#3da352" />
          <rect x="9" y="11" width="2" height="2" fill="#3da352" />
          <rect x="7" y="10" width="2" height="4" fill="#52c76b" />
          {/* Flor */}
          <rect x="5" y="2" width="6" height="8" fill="#101820" />
          <rect x="3" y="4" width="10" height="4" fill="#101820" />
          <rect x="6" y="3" width="4" height="6" fill="#f472b6" />
          <rect x="4" y="5" width="8" height="2" fill="#ec4899" />
          <rect x="6" y="3" width="2" height="2" fill="#fbcfe8" />
          <rect x="7" y="5" width="2" height="2" fill="#fde047" />
        </svg>
      );

    case 'dragon':
      // Emblema / Santuario Dragón
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Contorno diamante/escamas */}
          <rect x="6" y="1" width="4" height="1" fill="#101820" />
          <rect x="4" y="2" width="8" height="2" fill="#101820" />
          <rect x="2" y="4" width="12" height="6" fill="#101820" />
          <rect x="4" y="10" width="8" height="3" fill="#101820" />
          <rect x="6" y="13" width="4" height="2" fill="#101820" />
          {/* Escama esmeralda */}
          <rect x="6" y="2" width="4" height="12" fill="#10b981" />
          <rect x="4" y="4" width="8" height="8" fill="#059669" />
          <rect x="3" y="5" width="10" height="4" fill="#047857" />
          {/* Ojo / gema dorada dragón */}
          <rect x="6" y="5" width="4" height="4" fill="#f59e0b" />
          <rect x="7" y="6" width="2" height="2" fill="#fef08a" />
          <rect x="7" y="6" width="1" height="2" fill="#101820" />
          {/* Brillos */}
          <rect x="5" y="3" width="2" height="2" fill="#6ee7b7" />
        </svg>
      );

    case 'mystic':
      // Portal dimensional / Área Cero / Cueva Celeste
      return (
        <svg {...baseProps(size, className, style)}>
          {/* Anillo exterior */}
          <rect x="5" y="1" width="6" height="1" fill="#101820" />
          <rect x="3" y="2" width="10" height="1" fill="#101820" />
          <rect x="2" y="3" width="12" height="10" fill="#101820" />
          <rect x="3" y="13" width="10" height="1" fill="#101820" />
          <rect x="5" y="14" width="6" height="1" fill="#101820" />
          {/* Vórtice violeta-cian */}
          <rect x="5" y="2" width="6" height="12" fill="#7c3aed" />
          <rect x="3" y="4" width="10" height="8" fill="#6d28d9" />
          <rect x="4" y="5" width="8" height="6" fill="#a855f7" />
          <rect x="5" y="6" width="6" height="4" fill="#38bdf8" />
          {/* Núcleo estelar */}
          <rect x="7" y="4" width="2" height="8" fill="#e0f2fe" />
          <rect x="5" y="7" width="6" height="2" fill="#e0f2fe" />
          <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
        </svg>
      );
  }
}
