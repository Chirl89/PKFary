import type { HabitatId } from '../types';

interface BiomeTheme {
  skyTop: string;
  skyBottom: string;
  farHill: string;
  midHill: string;
  groundTop: string;
  groundBottom: string;
  detailPrimary: string;
  detailSecondary: string;
  sunOrMoon?: { cx: number; cy: number; r: number; fill: string; glow: string };
  motif:
    | 'meadow'
    | 'forest'
    | 'sky'
    | 'swamp'
    | 'lake'
    | 'canyon'
    | 'quarry'
    | 'electric'
    | 'volcano'
    | 'dojo'
    | 'astral'
    | 'glacier'
    | 'ghost'
    | 'darkwood'
    | 'forge'
    | 'fairy'
    | 'dragon';
}

const BIOME_THEMES: Readonly<Record<HabitatId, BiomeTheme>> = {
  bicho: {
    skyTop: '#1c4d3a',
    skyBottom: '#6cc47a',
    farHill: '#2d6a4f',
    midHill: '#40916c',
    groundTop: '#52b788',
    groundBottom: '#2d6a4f',
    detailPrimary: '#d9f99d',
    detailSecondary: '#fde047',
    sunOrMoon: { cx: 520, cy: 52, r: 22, fill: '#fef9c3', glow: 'rgba(254,249,195,0.28)' },
    motif: 'meadow',
  },
  normal: {
    skyTop: '#2a5f8f',
    skyBottom: '#93c5fd',
    farHill: '#5c8a58',
    midHill: '#74a85e',
    groundTop: '#8cc06b',
    groundBottom: '#4e7a3d',
    detailPrimary: '#fef3c7',
    detailSecondary: '#fde68a',
    sunOrMoon: { cx: 530, cy: 48, r: 24, fill: '#fef08a', glow: 'rgba(254,240,138,0.3)' },
    motif: 'meadow',
  },
  planta: {
    skyTop: '#0f3d2e',
    skyBottom: '#34d399',
    farHill: '#14532d',
    midHill: '#166534',
    groundTop: '#22c55e',
    groundBottom: '#14532d',
    detailPrimary: '#bbf7d0',
    detailSecondary: '#f472b6',
    sunOrMoon: { cx: 120, cy: 52, r: 20, fill: '#ecfccb', glow: 'rgba(236,252,203,0.25)' },
    motif: 'forest',
  },
  volador: {
    skyTop: '#0c4a6e',
    skyBottom: '#7dd3fc',
    farHill: '#38bdf8',
    midHill: '#64748b',
    groundTop: '#78909c',
    groundBottom: '#334155',
    detailPrimary: '#f8fafc',
    detailSecondary: '#bae6fd',
    sunOrMoon: { cx: 510, cy: 48, r: 24, fill: '#ffffff', glow: 'rgba(255,255,255,0.35)' },
    motif: 'sky',
  },
  veneno: {
    skyTop: '#240b36',
    skyBottom: '#6b21a8',
    farHill: '#3b0764',
    midHill: '#4c1d95',
    groundTop: '#581c87',
    groundBottom: '#1e1b4b',
    detailPrimary: '#c084fc',
    detailSecondary: '#a3e635',
    sunOrMoon: { cx: 525, cy: 54, r: 20, fill: '#e9d5ff', glow: 'rgba(192,132,252,0.3)' },
    motif: 'swamp',
  },
  agua: {
    skyTop: '#0c4a6e',
    skyBottom: '#38bdf8',
    farHill: '#0369a1',
    midHill: '#0284c7',
    groundTop: '#0ea5e9',
    groundBottom: '#075985',
    detailPrimary: '#e0f2fe',
    detailSecondary: '#7dd3fc',
    sunOrMoon: { cx: 530, cy: 48, r: 22, fill: '#fef9c3', glow: 'rgba(224,242,254,0.3)' },
    motif: 'lake',
  },
  tierra: {
    skyTop: '#7c2d12',
    skyBottom: '#fb923c',
    farHill: '#9a3412',
    midHill: '#b45309',
    groundTop: '#d97706',
    groundBottom: '#78350f',
    detailPrimary: '#fde68a',
    detailSecondary: '#92400e',
    sunOrMoon: { cx: 515, cy: 52, r: 24, fill: '#fef08a', glow: 'rgba(251,146,60,0.35)' },
    motif: 'canyon',
  },
  roca: {
    skyTop: '#3f3028',
    skyBottom: '#a8896c',
    farHill: '#574336',
    midHill: '#785a46',
    groundTop: '#8c6d56',
    groundBottom: '#44352b',
    detailPrimary: '#d6d3d1',
    detailSecondary: '#b45309',
    motif: 'quarry',
  },
  electrico: {
    skyTop: '#0f172a',
    skyBottom: '#1e3a5f',
    farHill: '#1e293b',
    midHill: '#334155',
    groundTop: '#475569',
    groundBottom: '#1e293b',
    detailPrimary: '#fde047',
    detailSecondary: '#38bdf8',
    motif: 'electric',
  },
  fuego: {
    skyTop: '#2b0909',
    skyBottom: '#b91c1c',
    farHill: '#450a0a',
    midHill: '#7f1d1d',
    groundTop: '#571919',
    groundBottom: '#290d0d',
    detailPrimary: '#fb923c',
    detailSecondary: '#fde047',
    motif: 'volcano',
  },
  lucha: {
    skyTop: '#431407',
    skyBottom: '#ea580c',
    farHill: '#7c2d12',
    midHill: '#9a3412',
    groundTop: '#a16207',
    groundBottom: '#5c3409',
    detailPrimary: '#fed7aa',
    detailSecondary: '#dc2626',
    sunOrMoon: { cx: 320, cy: 66, r: 30, fill: '#fde68a', glow: 'rgba(251,146,60,0.3)' },
    motif: 'dojo',
  },
  psiquico: {
    skyTop: '#1e1038',
    skyBottom: '#9d174d',
    farHill: '#4c1d95',
    midHill: '#701a75',
    groundTop: '#86198f',
    groundBottom: '#3b0764',
    detailPrimary: '#fbcfe8',
    detailSecondary: '#c084fc',
    sunOrMoon: { cx: 520, cy: 52, r: 22, fill: '#fce7f3', glow: 'rgba(244,114,182,0.35)' },
    motif: 'astral',
  },
  hielo: {
    skyTop: '#082f49',
    skyBottom: '#67e8f9',
    farHill: '#0e7490',
    midHill: '#22d3ee',
    groundTop: '#cffafe',
    groundBottom: '#67e8f9',
    detailPrimary: '#ffffff',
    detailSecondary: '#0284c7',
    motif: 'glacier',
  },
  fantasma: {
    skyTop: '#09091a',
    skyBottom: '#312e81',
    farHill: '#1e1b4b',
    midHill: '#312e81',
    groundTop: '#2e2a5c',
    groundBottom: '#13112b',
    detailPrimary: '#a5b4fc',
    detailSecondary: '#c084fc',
    sunOrMoon: { cx: 515, cy: 50, r: 22, fill: '#e0e7ff', glow: 'rgba(165,180,252,0.32)' },
    motif: 'ghost',
  },
  siniestro: {
    skyTop: '#020617',
    skyBottom: '#1e293b',
    farHill: '#0f172a',
    midHill: '#1e293b',
    groundTop: '#243044',
    groundBottom: '#0b1120',
    detailPrimary: '#94a3b8',
    detailSecondary: '#f43f5e',
    sunOrMoon: { cx: 115, cy: 48, r: 20, fill: '#f8fafc', glow: 'rgba(148,163,184,0.24)' },
    motif: 'darkwood',
  },
  acero: {
    skyTop: '#0f172a',
    skyBottom: '#475569',
    farHill: '#1e293b',
    midHill: '#334155',
    groundTop: '#64748b',
    groundBottom: '#334155',
    detailPrimary: '#cbd5e1',
    detailSecondary: '#f59e0b',
    motif: 'forge',
  },
  hada: {
    skyTop: '#4a1d6a',
    skyBottom: '#f9a8d4',
    farHill: '#7e22ce',
    midHill: '#a855f7',
    groundTop: '#86efac',
    groundBottom: '#22c55e',
    detailPrimary: '#fce7f3',
    detailSecondary: '#fef08a',
    sunOrMoon: { cx: 515, cy: 52, r: 22, fill: '#fffbeb', glow: 'rgba(252,231,243,0.4)' },
    motif: 'fairy',
  },
  dragon: {
    skyTop: '#170a33',
    skyBottom: '#4c1d95',
    farHill: '#2e1065',
    midHill: '#3b0764',
    groundTop: '#4338ca',
    groundBottom: '#1e1b4b',
    detailPrimary: '#22d3ee',
    detailSecondary: '#fbbf24',
    motif: 'dragon',
  },
};

interface HabitatBackdropProps {
  habitatId: HabitatId;
}

/**
 * Fondo ilustrado SVG ligero y offline-first para los 18 biomas del Safari.
 * Ofrece profundidad por capas (cielo, horizonte, pradera/terreno y detalles)
 * manteniendo alto contraste para que destaquen los sprites Gen 5.
 */
export function HabitatBackdrop({ habitatId }: HabitatBackdropProps) {
  const t = BIOME_THEMES[habitatId] ?? BIOME_THEMES.bicho;
  const skyGradId = `sky-${habitatId}`;
  const groundGradId = `ground-${habitatId}`;

  return (
    <svg
      viewBox="0 0 640 288"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.skyTop} />
          <stop offset="100%" stopColor={t.skyBottom} />
        </linearGradient>
        <linearGradient id={groundGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.groundTop} />
          <stop offset="100%" stopColor={t.groundBottom} />
        </linearGradient>
      </defs>

      {/* 1. Cielo */}
      <rect width="640" height="170" fill={`url(#${skyGradId})`} />

      {/* Sol / Luna / Halo */}
      {t.sunOrMoon && (
        <g>
          <circle
            cx={t.sunOrMoon.cx}
            cy={t.sunOrMoon.cy}
            r={t.sunOrMoon.r * 2.1}
            fill={t.sunOrMoon.glow}
          />
          <circle
            cx={t.sunOrMoon.cx}
            cy={t.sunOrMoon.cy}
            r={t.sunOrMoon.r}
            fill={t.sunOrMoon.fill}
          />
        </g>
      )}

      {/* Nubes suaves para biomas diurnos */}
      {(t.motif === 'meadow' || t.motif === 'sky' || t.motif === 'lake' || t.motif === 'fairy') && (
        <g fill="#ffffff" fillOpacity={t.motif === 'sky' ? 0.55 : 0.28}>
          <ellipse cx="120" cy="46" rx="46" ry="14" />
          <ellipse cx="148" cy="40" rx="32" ry="13" />
          <ellipse cx="340" cy="36" rx="54" ry="13" />
          <ellipse cx="372" cy="32" rx="34" ry="11" />
        </g>
      )}

      {/* Estrellas para biomas nocturnos / místicos */}
      {(t.motif === 'ghost' || t.motif === 'darkwood' || t.motif === 'astral' || t.motif === 'dragon') && (
        <g fill="#ffffff" fillOpacity="0.55">
          <circle cx="70" cy="32" r="1.5" />
          <circle cx="165" cy="24" r="1.8" />
          <circle cx="240" cy="48" r="1.3" />
          <circle cx="330" cy="22" r="2" />
          <circle cx="420" cy="38" r="1.5" />
          <circle cx="575" cy="28" r="1.8" />
          <circle cx="290" cy="62" r="1.2" />
        </g>
      )}

      {/* 2. Horizonte lejano según motivo */}
      {t.motif === 'volcano' ? (
        <g>
          <polygon points="0,150 95,88 180,150" fill={t.farHill} />
          <polygon points="210,150 320,56 430,150" fill={t.farHill} />
          <polygon points="295,77 320,56 345,77 332,84 308,84" fill="#fb923c" />
          <polygon points="440,150 545,90 640,150" fill={t.farHill} />
        </g>
      ) : t.motif === 'canyon' || t.motif === 'quarry' || t.motif === 'glacier' || t.motif === 'dragon' ? (
        <g>
          <polygon points="0,155 75,78 155,155" fill={t.farHill} />
          <polygon points="120,155 235,66 340,155" fill={t.farHill} />
          <polygon points="310,155 445,74 560,155" fill={t.farHill} />
          <polygon points="500,155 595,84 640,155" fill={t.farHill} />
        </g>
      ) : (
        <path
          d="M0 142 Q95 96 205 126 T435 118 T640 132 L640 175 L0 175 Z"
          fill={t.farHill}
        />
      )}

      {/* 3. Colina media / siluetas de árboles o estructuras */}
      <path
        d="M0 156 Q140 124 295 148 T640 140 L640 190 L0 190 Z"
        fill={t.midHill}
      />

      {/* Árboles en pradera / bosque / bosque umbrío / hada */}
      {(t.motif === 'meadow' || t.motif === 'forest' || t.motif === 'darkwood' || t.motif === 'fairy') && (
        <g fill={t.farHill} opacity="0.9">
          {[42, 92, 148, 492, 548, 598].map((x) => (
            <g key={x}>
              <rect x={x - 3} y="128" width="6" height="24" fill="#3f2e21" opacity="0.7" />
              <circle cx={x} cy="116" r={t.motif === 'forest' ? 22 : 17} />
              <circle cx={x - 10} cy="124" r="12" />
              <circle cx={x + 10} cy="124" r="12" />
            </g>
          ))}
        </g>
      )}

      {/* Ruinas / Torre para Fantasma y Dojo */}
      {t.motif === 'ghost' && (
        <g fill="#13112b" opacity="0.85">
          <rect x="78" y="84" width="34" height="68" />
          <polygon points="72,84 95,58 118,84" />
          <rect x="90" y="102" width="10" height="14" rx="5" fill="#fde047" opacity="0.7" />
          <rect x="520" y="104" width="22" height="46" />
          <rect x="552" y="114" width="18" height="36" />
        </g>
      )}

      {/* Torres eléctricas / Forja */}
      {t.motif === 'electric' && (
        <g stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" opacity="0.75">
          <path d="M90 145 L102 82 L114 145 M94 118 L110 118" fill="none" stroke="#94a3b8" />
          <path d="M530 145 L542 82 L554 145 M534 118 L550 118" fill="none" stroke="#94a3b8" />
          <polyline points="102,82 145,74 162,88 210,76" fill="none" />
          <polyline points="542,82 496,72 478,86 438,76" fill="none" />
        </g>
      )}

      {/* 4. Suelo principal / Prado */}
      <path
        d="M0 162 Q160 146 320 156 T640 150 L640 288 L0 288 Z"
        fill={`url(#${groundGradId})`}
      />

      {/* Sendero sutil o espejo de agua / lava en el suelo */}
      {t.motif === 'lake' ? (
        <g opacity="0.55">
          <ellipse cx="320" cy="222" rx="230" ry="38" fill="#7dd3fc" opacity="0.35" />
          <line x1="180" y1="215" x2="250" y2="215" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" />
          <line x1="360" y1="232" x2="445" y2="232" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" />
        </g>
      ) : t.motif === 'volcano' ? (
        <path
          d="M0 245 Q170 218 330 238 T640 225 L640 246 Q470 258 320 254 T0 264 Z"
          fill="#f97316"
          opacity="0.55"
        />
      ) : t.motif === 'swamp' ? (
        <g opacity="0.45">
          <ellipse cx="210" cy="230" rx="95" ry="18" fill="#84cc16" />
          <ellipse cx="470" cy="215" rx="80" ry="15" fill="#a855f7" />
        </g>
      ) : (
        <path
          d="M-10 265 Q180 220 330 232 T650 214 L650 248 Q460 262 320 258 T-10 288 Z"
          fill="#ffffff"
          opacity="0.09"
        />
      )}

      {/* 5. Detalles de primer plano (briznas de hierba, flores, cristales, rocas) */}
      {(t.motif === 'meadow' || t.motif === 'forest' || t.motif === 'fairy') && (
        <g>
          {/* Matas de hierba */}
          {[55, 130, 235, 395, 515, 590].map((x, i) => {
            const y = 196 + (i % 3) * 28;
            return (
              <path
                key={x}
                d={`M${x} ${y} l-4 -9 M${x} ${y} l0 -11 M${x} ${y} l5 -8`}
                stroke={t.farHill}
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.65"
              />
            );
          })}
          {/* Florecillas */}
          {[82, 185, 290, 445, 558].map((x, i) => {
            const y = 205 + ((i * 19) % 58);
            return (
              <circle
                key={x}
                cx={x}
                cy={y}
                r="3.2"
                fill={i % 2 === 0 ? t.detailPrimary : t.detailSecondary}
                opacity="0.85"
              />
            );
          })}
        </g>
      )}

      {(t.motif === 'glacier' || t.motif === 'astral' || t.motif === 'dragon') && (
        <g fill={t.detailPrimary} opacity="0.45">
          <polygon points="48,255 60,218 72,255" />
          <polygon points="62,255 72,232 82,255" />
          <polygon points="562,248 576,208 590,248" />
        </g>
      )}

      {(t.motif === 'canyon' || t.motif === 'quarry' || t.motif === 'dojo' || t.motif === 'forge') && (
        <g fill={t.farHill} opacity="0.6">
          <ellipse cx="68" cy="248" rx="22" ry="10" />
          <ellipse cx="565" cy="238" rx="28" ry="12" />
          <ellipse cx="485" cy="264" rx="16" ry="7" />
        </g>
      )}

      {/* Viñeta sutil inferior para dar profundidad y legibilidad */}
      <rect
        width="640"
        height="288"
        fill="none"
        stroke="rgba(15,23,42,0.45)"
        strokeWidth="8"
      />
    </svg>
  );
}
