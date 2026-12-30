import { SPECIES_LIST } from './speciesCatalog';
import { buildCompetitiveEvsForSpecies } from './battleCatalog';
import type {
  EliteTrainerConfig,
  GymChallengeConfig,
  GymPreTrainer,
  IntroTrainerConfig,
  LeaguePokemonSpec,
  NatureId,
  PokemonType,
  RegionLeagueConfig,
  RouteCheckpointConfig,
  RouteTrainerArchetype,
} from '../types';
import type { RegionId } from './regions';

const SPECIES_BY_SLUG = new Map(SPECIES_LIST.map((sp) => [sp.slug, sp]));

function requireSpecies(slug: string) {
  const sp = SPECIES_BY_SLUG.get(slug);
  if (!sp) {
    throw new Error(`[league.ts] Especie no encontrada en species.json para slug "${slug}"`);
  }
  return sp;
}

function pickOptimalNatureForSpecies(slug: string, competitive: boolean): NatureId {
  if (!competitive) return 'Fuerte';
  const sp = requireSpecies(slug);
  if (sp.stats.atk >= sp.stats.spa) {
    return sp.stats.spe >= 85 ? 'Alegre' : 'Firme';
  }
  return sp.stats.spe >= 85 ? 'Miedosa' : 'Modesta';
}

function makeMon(
  slug: string,
  moveLevel: number,
  ivValue: number,
  evTotal: number,
  competitiveNature: boolean,
): LeaguePokemonSpec {
  const sp = requireSpecies(slug);
  return {
    speciesId: sp.id,
    moveLevel,
    ivValue,
    evs: buildCompetitiveEvsForSpecies(sp.id, evTotal),
    nature: pickOptimalNatureForSpecies(slug, competitiveNature),
  };
}

interface RawGymDef {
  id: string;
  order: number;
  name: string;
  title: string;
  cityName: string;
  specialtyType: PokemonType;
  badgeName: string;
  routeAfterName: string | null;
  preTrainers: {
    name: string;
    trainerClass: string;
    slugs: string[];
  }[];
  leaderSlugs: [string, string, string, string, string, string];
}

interface RawEliteDef {
  id: string;
  order: number;
  role: 'elite4' | 'champion';
  name: string;
  title: string;
  specialtyType: PokemonType | 'Variado';
  slugs: [string, string, string, string, string, string];
}

interface RegionDifficultyProfile {
  regionOrder: number;
  gymMoveLevels: readonly [number, number, number, number, number, number, number, number];
  gymIvBase: number;
  gymEvBase: number;
  gymEvStep: number;
  eliteMoveLevel: number;
  championMoveLevel: number;
  eliteIv: number;
  eliteEv: number;
  championIv: number;
  championEv: number;
  rematchMoveLevel: number;
  rematchIv: number;
  rematchEv: number;
  baseGymRewardMoney: number;
  baseGymRewardPe: number;
}

const REGION_DIFFICULTY: Record<RegionId, RegionDifficultyProfile> = {
  kanto: {
    regionOrder: 0,
    gymMoveLevels: [16, 22, 26, 32, 38, 42, 46, 50],
    gymIvBase: 8,
    gymEvBase: 0,
    gymEvStep: 25,
    eliteMoveLevel: 54,
    championMoveLevel: 58,
    eliteIv: 22,
    eliteEv: 220,
    championIv: 25,
    championEv: 280,
    rematchMoveLevel: 80,
    rematchIv: 31,
    rematchEv: 460,
    baseGymRewardMoney: 1200,
    baseGymRewardPe: 2,
  },
  johto: {
    regionOrder: 1,
    gymMoveLevels: [22, 28, 32, 36, 42, 46, 50, 54],
    gymIvBase: 12,
    gymEvBase: 60,
    gymEvStep: 30,
    eliteMoveLevel: 58,
    championMoveLevel: 62,
    eliteIv: 24,
    eliteEv: 280,
    championIv: 27,
    championEv: 340,
    rematchMoveLevel: 84,
    rematchIv: 31,
    rematchEv: 480,
    baseGymRewardMoney: 2200,
    baseGymRewardPe: 3,
  },
  hoenn: {
    regionOrder: 2,
    gymMoveLevels: [28, 34, 38, 42, 46, 50, 54, 58],
    gymIvBase: 15,
    gymEvBase: 110,
    gymEvStep: 30,
    eliteMoveLevel: 62,
    championMoveLevel: 68,
    eliteIv: 26,
    eliteEv: 340,
    championIv: 28,
    championEv: 400,
    rematchMoveLevel: 88,
    rematchIv: 31,
    rematchEv: 500,
    baseGymRewardMoney: 3400,
    baseGymRewardPe: 4,
  },
  sinnoh: {
    regionOrder: 3,
    gymMoveLevels: [34, 40, 44, 48, 52, 56, 60, 64],
    gymIvBase: 18,
    gymEvBase: 160,
    gymEvStep: 30,
    eliteMoveLevel: 68,
    championMoveLevel: 74,
    eliteIv: 27,
    eliteEv: 380,
    championIv: 30,
    championEv: 440,
    rematchMoveLevel: 92,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 4800,
    baseGymRewardPe: 5,
  },
  teselia: {
    regionOrder: 4,
    gymMoveLevels: [40, 46, 50, 54, 58, 62, 66, 70],
    gymIvBase: 20,
    gymEvBase: 200,
    gymEvStep: 30,
    eliteMoveLevel: 74,
    championMoveLevel: 80,
    eliteIv: 28,
    eliteEv: 420,
    championIv: 31,
    championEv: 460,
    rematchMoveLevel: 94,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 6500,
    baseGymRewardPe: 6,
  },
  kalos: {
    regionOrder: 5,
    gymMoveLevels: [46, 52, 56, 60, 64, 68, 72, 76],
    gymIvBase: 22,
    gymEvBase: 240,
    gymEvStep: 28,
    eliteMoveLevel: 80,
    championMoveLevel: 84,
    eliteIv: 29,
    eliteEv: 450,
    championIv: 31,
    championEv: 480,
    rematchMoveLevel: 96,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 8500,
    baseGymRewardPe: 7,
  },
  alola: {
    regionOrder: 6,
    gymMoveLevels: [52, 56, 60, 64, 68, 72, 76, 80],
    gymIvBase: 24,
    gymEvBase: 280,
    gymEvStep: 25,
    eliteMoveLevel: 84,
    championMoveLevel: 88,
    eliteIv: 30,
    eliteEv: 470,
    championIv: 31,
    championEv: 500,
    rematchMoveLevel: 98,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 11000,
    baseGymRewardPe: 8,
  },
  galar: {
    regionOrder: 7,
    gymMoveLevels: [58, 62, 66, 70, 74, 78, 82, 86],
    gymIvBase: 26,
    gymEvBase: 320,
    gymEvStep: 22,
    eliteMoveLevel: 88,
    championMoveLevel: 93,
    eliteIv: 31,
    eliteEv: 490,
    championIv: 31,
    championEv: 510,
    rematchMoveLevel: 100,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 14000,
    baseGymRewardPe: 9,
  },
  paldea: {
    regionOrder: 8,
    gymMoveLevels: [64, 68, 72, 76, 80, 84, 88, 92],
    gymIvBase: 28,
    gymEvBase: 360,
    gymEvStep: 20,
    eliteMoveLevel: 94,
    championMoveLevel: 100,
    eliteIv: 31,
    eliteEv: 510,
    championIv: 31,
    championEv: 510,
    rematchMoveLevel: 100,
    rematchIv: 31,
    rematchEv: 510,
    baseGymRewardMoney: 18000,
    baseGymRewardPe: 10,
  },
};

function buildRegionLeague(
  regionId: RegionId,
  regionName: string,
  leagueName: string,
  introTrainers: IntroTrainerConfig[],
  rawGyms: readonly RawGymDef[],
  rawElites: readonly RawEliteDef[],
): RegionLeagueConfig {
  const diff = REGION_DIFFICULTY[regionId];

  const gyms: GymChallengeConfig[] = rawGyms.map((g, idx) => {
    const moveLevel = diff.gymMoveLevels[idx];
    const ivValue = Math.min(31, diff.gymIvBase + idx * 2);
    const evTotal = Math.min(510, diff.gymEvBase + idx * diff.gymEvStep);
    const competitiveNature = diff.regionOrder >= 2 || idx >= 4;

    const preTrainers: GymPreTrainer[] = g.preTrainers.map((pt, ptIdx) => ({
      id: `${g.id}-pre-${ptIdx + 1}`,
      name: pt.name,
      trainerClass: pt.trainerClass,
      team: pt.slugs.map((slug) =>
        makeMon(
          slug,
          Math.max(10, moveLevel - 4),
          Math.max(6, ivValue - 4),
          Math.max(0, Math.floor(evTotal * 0.5)),
          false,
        ),
      ),
      rewardMoney: Math.round((diff.baseGymRewardMoney + idx * 450) * 0.35),
    }));

    const leaderTeam: LeaguePokemonSpec[] = g.leaderSlugs.map((slug) =>
      makeMon(slug, moveLevel, ivValue, evTotal, competitiveNature),
    );

    const routeCheckpointAfter: RouteCheckpointConfig | null = g.routeAfterName
      ? {
          id: `${regionId}-route-after-gym-${g.order}`,
          routeName: g.routeAfterName,
          battleCount: idx < 3 ? 1 : 2,
          pokemonCount: Math.min(4, 2 + Math.floor((diff.regionOrder + idx) / 3)),
          moveLevel: Math.max(12, moveLevel - 2),
          ivValue: Math.max(6, ivValue - 3),
          evTotal: Math.max(0, Math.floor(evTotal * 0.5)),
          rewardMoney: Math.round((diff.baseGymRewardMoney + idx * 400) * 0.4),
        }
      : null;

    return {
      id: g.id,
      regionId,
      order: g.order,
      name: g.name,
      title: g.title,
      cityName: g.cityName,
      specialtyType: g.specialtyType,
      badgeName: g.badgeName,
      allowHealBetweenBattles: false,
      allowTeamChange: false,
      allowAbandon: true,
      preTrainers,
      leaderTeam,
      rewardMoney: diff.baseGymRewardMoney + idx * 600,
      rewardPe: diff.baseGymRewardPe + Math.floor(idx / 2),
      routeCheckpointAfter,
    };
  });

  const buildElite = (e: RawEliteDef): EliteTrainerConfig => {
    const isChampion = e.role === 'champion';
    const moveLevel = isChampion ? diff.championMoveLevel : diff.eliteMoveLevel;
    const ivValue = isChampion ? diff.championIv : diff.eliteIv;
    const evTotal = isChampion ? diff.championEv : diff.eliteEv;
    const rewardMoney = isChampion
      ? diff.baseGymRewardMoney * 6
      : diff.baseGymRewardMoney * 3 + e.order * 500;
    const rewardPe = isChampion ? diff.baseGymRewardPe * 4 : diff.baseGymRewardPe * 2;

    return {
      id: e.id,
      regionId,
      order: e.order,
      role: e.role,
      name: e.name,
      title: e.title,
      specialtyType: e.specialtyType,
      team: e.slugs.map((slug) => makeMon(slug, moveLevel, ivValue, evTotal, true)),
      rewardMoney,
      rewardPe,
      rematchMoveLevel: diff.rematchMoveLevel,
      rematchIvValue: diff.rematchIv,
      rematchEvTotal: diff.rematchEv,
      rematchRewardMoney: Math.round(rewardMoney * 1.6),
      rematchRewardPe: rewardPe + 4,
    };
  };

  const eliteFour = rawElites.filter((e) => e.role === 'elite4').map(buildElite);
  const championRaw = rawElites.find((e) => e.role === 'champion');
  if (!championRaw) {
    throw new Error(`[league.ts] Falta Campeón en región ${regionId}`);
  }

  return {
    regionId,
    regionName,
    leagueName,
    introTrainers,
    gyms,
    eliteGauntletRules: {
      isLeagueGauntlet: true,
      allowHealBetweenBattles: true,
      allowTeamChange: false,
      allowTraining: false,
      allowAbandon: true,
    },
    eliteFour,
    champion: buildElite(championRaw),
  };
}

/**
 * Arquetipos de entrenadores de ruta para los combates aleatorios de transición entre gimnasios.
 */
export const ROUTE_TRAINER_ARCHETYPES: readonly RouteTrainerArchetype[] = [
  { id: 'cazabichos', trainerClass: 'Cazabichos', preferredTypes: ['Bicho', 'Planta'] },
  { id: 'joven', trainerClass: 'Joven', preferredTypes: ['Normal', 'Volador'] },
  { id: 'chica', trainerClass: 'Chica', preferredTypes: ['Hada', 'Normal', 'Planta'] },
  { id: 'montanero', trainerClass: 'Montañero', preferredTypes: ['Roca', 'Tierra', 'Lucha'] },
  { id: 'pescador', trainerClass: 'Pescador', preferredTypes: ['Agua'] },
  { id: 'ornitologo', trainerClass: 'Ornitólogo', preferredTypes: ['Volador'] },
  { id: 'cientifico', trainerClass: 'Científico', preferredTypes: ['Eléctrico', 'Acero', 'Veneno'] },
  { id: 'karateka', trainerClass: 'Karateka', preferredTypes: ['Lucha'] },
  { id: 'medium', trainerClass: 'Médium', preferredTypes: ['Psíquico', 'Fantasma'] },
  { id: 'motorista', trainerClass: 'Motorista', preferredTypes: ['Veneno', 'Fuego', 'Siniestro'] },
  { id: 'nadador', trainerClass: 'Nadador', preferredTypes: ['Agua', 'Hielo'] },
  { id: 'domadragon', trainerClass: 'Domadragón', preferredTypes: ['Dragón', 'Volador'] },
  { id: 'veterano', trainerClass: 'Veterano', preferredTypes: ['Acero', 'Fuego', 'Agua', 'Planta'] },
  { id: 'guay', trainerClass: 'Entrenador Guay', preferredTypes: ['Eléctrico', 'Hielo', 'Siniestro', 'Hada'] },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// 1. KANTO
// ─────────────────────────────────────────────────────────────────────────────
const KANTO_LEAGUE = buildRegionLeague(
  'kanto',
  'Kanto',
  'Liga Añil (Kanto)',
  [
    {
      id: 'kanto-intro-1',
      regionId: 'kanto',
      order: 1,
      name: 'Chano',
      trainerClass: 'Joven',
      isTutorialCandidate: true,
      team: [makeMon('rattata', 8, 4, 0, false)],
      rewardMoney: 300,
    },
    {
      id: 'kanto-intro-2',
      regionId: 'kanto',
      order: 2,
      name: 'Samuel',
      trainerClass: 'Cazabichos',
      isTutorialCandidate: true,
      team: [makeMon('caterpie', 10, 6, 0, false), makeMon('weedle', 10, 6, 0, false)],
      rewardMoney: 450,
    },
  ],
  [
    {
      id: 'kanto-gym-1',
      order: 1,
      name: 'Brock',
      title: 'Líder de Ciudad Plateada',
      cityName: 'Ciudad Plateada',
      specialtyType: 'Roca',
      badgeName: 'Medalla Roca',
      routeAfterName: 'Ruta 3 · Monte Moon',
      preTrainers: [{ name: 'Leo', trainerClass: 'Campista', slugs: ['geodude', 'sandshrew'] }],
      leaderSlugs: ['geodude', 'rhyhorn', 'omanyte', 'kabuto', 'graveler', 'onix'],
    },
    {
      id: 'kanto-gym-2',
      order: 2,
      name: 'Misty',
      title: 'Líder de Ciudad Celeste',
      cityName: 'Ciudad Celeste',
      specialtyType: 'Agua',
      badgeName: 'Medalla Cascada',
      routeAfterName: 'Ruta 5 · Ciudad Carmín',
      preTrainers: [{ name: 'Diana', trainerClass: 'Nadadora', slugs: ['goldeen', 'horsea'] }],
      leaderSlugs: ['staryu', 'psyduck', 'poliwhirl', 'seadra', 'golduck', 'starmie'],
    },
    {
      id: 'kanto-gym-3',
      order: 3,
      name: 'Lt. Surge',
      title: 'Líder de Ciudad Carmín',
      cityName: 'Ciudad Carmín',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Trueno',
      routeAfterName: 'Túnel Roca · Ciudad Azulona',
      preTrainers: [{ name: 'Rico', trainerClass: 'Marinero', slugs: ['voltorb', 'pikachu'] }],
      leaderSlugs: ['voltorb', 'magnemite', 'pikachu', 'magneton', 'electabuzz', 'raichu'],
    },
    {
      id: 'kanto-gym-4',
      order: 4,
      name: 'Erika',
      title: 'Líder de Ciudad Azulona',
      cityName: 'Ciudad Azulona',
      specialtyType: 'Planta',
      badgeName: 'Medalla Arcoíris',
      routeAfterName: 'Camino de Bicis · Ciudad Fucsia',
      preTrainers: [{ name: 'Clara', trainerClass: 'Bella', slugs: ['oddish', 'bellsprout'] }],
      leaderSlugs: ['gloom', 'weepinbell', 'tangela', 'victreebel', 'exeggutor', 'vileplume'],
    },
    {
      id: 'kanto-gym-5',
      order: 5,
      name: 'Koga',
      title: 'Líder de Ciudad Fucsia',
      cityName: 'Ciudad Fucsia',
      specialtyType: 'Veneno',
      badgeName: 'Medalla Alma',
      routeAfterName: 'Ruta 15 · Ciudad Azafrán',
      preTrainers: [{ name: 'Kenji', trainerClass: 'Ninja', slugs: ['koffing', 'grimer', 'venonat'] }],
      leaderSlugs: ['arbok', 'muk', 'venomoth', 'tentacruel', 'nidoking', 'weezing'],
    },
    {
      id: 'kanto-gym-6',
      order: 6,
      name: 'Sabrina',
      title: 'Líder de Ciudad Azafrán',
      cityName: 'Ciudad Azafrán',
      specialtyType: 'Psíquico',
      badgeName: 'Medalla Pantano',
      routeAfterName: 'Ruta 19 · Isla Canela',
      preTrainers: [{ name: 'Nora', trainerClass: 'Médium', slugs: ['abra', 'drowzee', 'kadabra'] }],
      leaderSlugs: ['mrmime', 'hypno', 'slowbro', 'jynx', 'exeggutor', 'alakazam'],
    },
    {
      id: 'kanto-gym-7',
      order: 7,
      name: 'Blaine',
      title: 'Líder de Isla Canela',
      cityName: 'Isla Canela',
      specialtyType: 'Fuego',
      badgeName: 'Medalla Volcán',
      routeAfterName: 'Ruta 21 · Ciudad Verde',
      preTrainers: [{ name: 'Félix', trainerClass: 'Ladrón', slugs: ['growlithe', 'ponyta', 'vulpix'] }],
      leaderSlugs: ['rapidash', 'ninetales', 'flareon', 'magmar', 'charizard', 'arcanine'],
    },
    {
      id: 'kanto-gym-8',
      order: 8,
      name: 'Giovanni',
      title: 'Líder de Ciudad Verde',
      cityName: 'Ciudad Verde',
      specialtyType: 'Tierra',
      badgeName: 'Medalla Tierra',
      routeAfterName: null,
      preTrainers: [{ name: 'Bruno', trainerClass: 'Entrenador Guay', slugs: ['rhyhorn', 'sandslash', 'dugtrio'] }],
      leaderSlugs: ['dugtrio', 'sandslash', 'marowak', 'nidoqueen', 'nidoking', 'rhydon'],
    },
  ],
  [
    {
      id: 'kanto-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Lorelei',
      title: 'Alto Mando de Kanto',
      specialtyType: 'Hielo',
      slugs: ['dewgong', 'cloyster', 'slowbro', 'jynx', 'vaporeon', 'lapras'],
    },
    {
      id: 'kanto-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Bruno',
      title: 'Alto Mando de Kanto',
      specialtyType: 'Lucha',
      slugs: ['onix', 'hitmonchan', 'hitmonlee', 'poliwrath', 'primeape', 'machamp'],
    },
    {
      id: 'kanto-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Agatha',
      title: 'Alto Mando de Kanto',
      specialtyType: 'Fantasma',
      slugs: ['haunter', 'golbat', 'arbok', 'muk', 'weezing', 'gengar'],
    },
    {
      id: 'kanto-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Lance',
      title: 'Alto Mando de Kanto',
      specialtyType: 'Dragón',
      slugs: ['gyarados', 'dragonair', 'aerodactyl', 'charizard', 'seadra', 'dragonite'],
    },
    {
      id: 'kanto-champion',
      order: 5,
      role: 'champion',
      name: 'Azul',
      title: 'Campeón de Kanto',
      specialtyType: 'Variado',
      slugs: ['pidgeot', 'alakazam', 'rhydon', 'exeggutor', 'gyarados', 'charizard'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 2. JOHTO
// ─────────────────────────────────────────────────────────────────────────────
const JOHTO_LEAGUE = buildRegionLeague(
  'johto',
  'Johto',
  'Liga de Johto',
  [],
  [
    {
      id: 'johto-gym-1',
      order: 1,
      name: 'Pegaso',
      title: 'Líder de Ciudad Malva',
      cityName: 'Ciudad Malva',
      specialtyType: 'Volador',
      badgeName: 'Medalla Céfiro',
      routeAfterName: 'Ruta 32 · Pueblo Azalea',
      preTrainers: [{ name: 'Tito', trainerClass: 'Ornitólogo', slugs: ['hoothoot', 'spearow'] }],
      leaderSlugs: ['hoothoot', 'ledyba', 'natu', 'noctowl', 'skarmory', 'pidgeotto'],
    },
    {
      id: 'johto-gym-2',
      order: 2,
      name: 'Antón',
      title: 'Líder de Pueblo Azalea',
      cityName: 'Pueblo Azalea',
      specialtyType: 'Bicho',
      badgeName: 'Medalla Colmena',
      routeAfterName: 'Encinar · Ciudad Trigal',
      preTrainers: [{ name: 'Álex', trainerClass: 'Cazabichos', slugs: ['spinarak', 'pineco'] }],
      leaderSlugs: ['ledian', 'ariados', 'yanma', 'forretress', 'heracross', 'scizor'],
    },
    {
      id: 'johto-gym-3',
      order: 3,
      name: 'Blanca',
      title: 'Líder de Ciudad Trigal',
      cityName: 'Ciudad Trigal',
      specialtyType: 'Normal',
      badgeName: 'Medalla Planicie',
      routeAfterName: 'Ruta 35 · Ciudad Iris',
      preTrainers: [
        { name: 'Lola', trainerClass: 'Chica', slugs: ['sentret', 'snubbull'] },
        { name: 'Sofía', trainerClass: 'Bella', slugs: ['jigglypuff', 'aipom'] },
      ],
      leaderSlugs: ['furret', 'granbull', 'girafarig', 'ursaring', 'blissey', 'miltank'],
    },
    {
      id: 'johto-gym-4',
      order: 4,
      name: 'Morti',
      title: 'Líder de Ciudad Iris',
      cityName: 'Ciudad Iris',
      specialtyType: 'Fantasma',
      badgeName: 'Medalla Niebla',
      routeAfterName: 'Ruta 38 · Ciudad Orquídea',
      preTrainers: [
        { name: 'Sonia', trainerClass: 'Médium', slugs: ['gastly', 'misdreavus'] },
        { name: 'Elisa', trainerClass: 'Médium', slugs: ['haunter', 'noctowl'] },
      ],
      leaderSlugs: ['misdreavus', 'haunter', 'umbreon', 'murkrow', 'crobat', 'gengar'],
    },
    {
      id: 'johto-gym-5',
      order: 5,
      name: 'Aníbal',
      title: 'Líder de Ciudad Orquídea',
      cityName: 'Ciudad Orquídea',
      specialtyType: 'Lucha',
      badgeName: 'Medalla Tormenta',
      routeAfterName: 'Ruta 40 · Ciudad Olivo',
      preTrainers: [
        { name: 'Ryu', trainerClass: 'Karateka', slugs: ['mankey', 'machoke'] },
        { name: 'Ken', trainerClass: 'Karateka', slugs: ['hitmontop', 'primeape'] },
      ],
      leaderSlugs: ['hitmontop', 'heracross', 'primeape', 'machamp', 'ursaring', 'poliwrath'],
    },
    {
      id: 'johto-gym-6',
      order: 6,
      name: 'Yasmina',
      title: 'Líder de Ciudad Olivo',
      cityName: 'Ciudad Olivo',
      specialtyType: 'Acero',
      badgeName: 'Medalla Mineral',
      routeAfterName: 'Ruta 42 · Pueblo Caoba',
      preTrainers: [
        { name: 'Iker', trainerClass: 'Caballero', slugs: ['magnemite', 'forretress'] },
        { name: 'Raúl', trainerClass: 'Montañero', slugs: ['onix', 'skarmory'] },
      ],
      leaderSlugs: ['magneton', 'forretress', 'skarmory', 'scizor', 'ampharos', 'steelix'],
    },
    {
      id: 'johto-gym-7',
      order: 7,
      name: 'Fredo',
      title: 'Líder de Pueblo Caoba',
      cityName: 'Pueblo Caoba',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Glaciar',
      routeAfterName: 'Ruta Helada · Ciudad Endrino',
      preTrainers: [
        { name: 'Gael', trainerClass: 'Esquiador', slugs: ['swinub', 'seel'] },
        { name: 'Inés', trainerClass: 'Esquiadora', slugs: ['sneasel', 'delibird'] },
      ],
      leaderSlugs: ['delibird', 'sneasel', 'dewgong', 'cloyster', 'lapras', 'piloswine'],
    },
    {
      id: 'johto-gym-8',
      order: 8,
      name: 'Débora',
      title: 'Líder de Ciudad Endrino',
      cityName: 'Ciudad Endrino',
      specialtyType: 'Dragón',
      badgeName: 'Medalla Dragón',
      routeAfterName: null,
      preTrainers: [
        { name: 'Dante', trainerClass: 'Domadragón', slugs: ['horsea', 'dragonair'] },
        { name: 'Valeria', trainerClass: 'Domadragón', slugs: ['seadra', 'gyarados'] },
      ],
      leaderSlugs: ['dragonair', 'gyarados', 'feraligatr', 'tyranitar', 'dragonite', 'kingdra'],
    },
  ],
  [
    {
      id: 'johto-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Mento',
      title: 'Alto Mando de Johto',
      specialtyType: 'Psíquico',
      slugs: ['xatu', 'espeon', 'slowking', 'girafarig', 'exeggutor', 'jynx'],
    },
    {
      id: 'johto-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Koga',
      title: 'Alto Mando de Johto',
      specialtyType: 'Veneno',
      slugs: ['ariados', 'forretress', 'muk', 'venomoth', 'qwilfish', 'crobat'],
    },
    {
      id: 'johto-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Bruno',
      title: 'Alto Mando de Johto',
      specialtyType: 'Lucha',
      slugs: ['hitmontop', 'hitmonlee', 'hitmonchan', 'steelix', 'heracross', 'machamp'],
    },
    {
      id: 'johto-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Karen',
      title: 'Alto Mando de Johto',
      specialtyType: 'Siniestro',
      slugs: ['umbreon', 'murkrow', 'sneasel', 'tyranitar', 'gengar', 'houndoom'],
    },
    {
      id: 'johto-champion',
      order: 5,
      role: 'champion',
      name: 'Lance',
      title: 'Campeón de Johto',
      specialtyType: 'Dragón',
      slugs: ['gyarados', 'kingdra', 'aerodactyl', 'charizard', 'tyranitar', 'dragonite'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 3. HOENN
// ─────────────────────────────────────────────────────────────────────────────
const HOENN_LEAGUE = buildRegionLeague(
  'hoenn',
  'Hoenn',
  'Liga de Hoenn',
  [],
  [
    {
      id: 'hoenn-gym-1',
      order: 1,
      name: 'Petra',
      title: 'Líder de Ciudad Férrica',
      cityName: 'Ciudad Férrica',
      specialtyType: 'Roca',
      badgeName: 'Medalla Piedra',
      routeAfterName: 'Ruta 105 · Pueblo Azuliza',
      preTrainers: [{ name: 'Hugo', trainerClass: 'Escolar', slugs: ['aron', 'nosepass'] }],
      leaderSlugs: ['aron', 'lileep', 'anorith', 'lunatone', 'solrock', 'nosepass'],
    },
    {
      id: 'hoenn-gym-2',
      order: 2,
      name: 'Marcial',
      title: 'Líder de Pueblo Azuliza',
      cityName: 'Pueblo Azuliza',
      specialtyType: 'Lucha',
      badgeName: 'Medalla Puño',
      routeAfterName: 'Ruta 110 · Ciudad Malvalona',
      preTrainers: [{ name: 'Taro', trainerClass: 'Karateka', slugs: ['makuhita', 'meditite'] }],
      leaderSlugs: ['makuhita', 'meditite', 'combusken', 'breloom', 'medicham', 'hariyama'],
    },
    {
      id: 'hoenn-gym-3',
      order: 3,
      name: 'Erico',
      title: 'Líder de Ciudad Malvalona',
      cityName: 'Ciudad Malvalona',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Dinamo',
      routeAfterName: 'Ruta 111 · Pueblo Lavacalda',
      preTrainers: [
        { name: 'Beni', trainerClass: 'Guitarrista', slugs: ['electrike', 'plusle'] },
        { name: 'Vero', trainerClass: 'Entrenadora Guay', slugs: ['minun', 'voltorb'] },
      ],
      leaderSlugs: ['electrike', 'plusle', 'minun', 'magneton', 'lanturn', 'manectric'],
    },
    {
      id: 'hoenn-gym-4',
      order: 4,
      name: 'Candela',
      title: 'Líder de Pueblo Lavacalda',
      cityName: 'Pueblo Lavacalda',
      specialtyType: 'Fuego',
      badgeName: 'Medalla Calor',
      routeAfterName: 'Desierto · Ciudad Petalia',
      preTrainers: [
        { name: 'Mateo', trainerClass: 'Fogonero', slugs: ['numel', 'slugma'] },
        { name: 'Nadia', trainerClass: 'Fogonera', slugs: ['combusken', 'torkoal'] },
      ],
      leaderSlugs: ['numel', 'magcargo', 'camerupt', 'blaziken', 'ninetales', 'torkoal'],
    },
    {
      id: 'hoenn-gym-5',
      order: 5,
      name: 'Norman',
      title: 'Líder de Ciudad Petalia',
      cityName: 'Ciudad Petalia',
      specialtyType: 'Normal',
      badgeName: 'Medalla Equilibrio',
      routeAfterName: 'Ruta 119 · Ciudad Arborada',
      preTrainers: [
        { name: 'Luis', trainerClass: 'Entrenador Guay', slugs: ['linoone', 'vigoroth'] },
        { name: 'Sara', trainerClass: 'Entrenadora Guay', slugs: ['zangoose', 'spinda'] },
      ],
      leaderSlugs: ['linoone', 'vigoroth', 'zangoose', 'exploud', 'swellow', 'slaking'],
    },
    {
      id: 'hoenn-gym-6',
      order: 6,
      name: 'Alana',
      title: 'Líder de Ciudad Arborada',
      cityName: 'Ciudad Arborada',
      specialtyType: 'Volador',
      badgeName: 'Medalla Pluma',
      routeAfterName: 'Ruta 121 · Ciudad Algaria',
      preTrainers: [
        { name: 'Pau', trainerClass: 'Ornitólogo', slugs: ['swablu', 'pelipper'] },
        { name: 'Gema', trainerClass: 'Ornitóloga', slugs: ['tropius', 'swellow'] },
      ],
      leaderSlugs: ['pelipper', 'swellow', 'tropius', 'skarmory', 'salamence', 'altaria'],
    },
    {
      id: 'hoenn-gym-7',
      order: 7,
      name: 'Vito y Leti',
      title: 'Líderes de Ciudad Algaria',
      cityName: 'Ciudad Algaria',
      specialtyType: 'Psíquico',
      badgeName: 'Medalla Mente',
      routeAfterName: 'Ruta 126 · Arrecípolis',
      preTrainers: [
        { name: 'Lía', trainerClass: 'Médium', slugs: ['spoink', 'baltoy'] },
        { name: 'Noé', trainerClass: 'Médium', slugs: ['kirlia', 'chimecho'] },
      ],
      leaderSlugs: ['claydol', 'grumpig', 'gardevoir', 'metang', 'lunatone', 'solrock'],
    },
    {
      id: 'hoenn-gym-8',
      order: 8,
      name: 'Plubio',
      title: 'Líder de Arrecípolis',
      cityName: 'Arrecípolis',
      specialtyType: 'Agua',
      badgeName: 'Medalla Lluvia',
      routeAfterName: null,
      preTrainers: [
        { name: 'Marga', trainerClass: 'Bella', slugs: ['luvdisc', 'sealeo'] },
        { name: 'Olga', trainerClass: 'Nadadora', slugs: ['whiscash', 'gorebyss'] },
      ],
      leaderSlugs: ['ludicolo', 'whiscash', 'walrein', 'swampert', 'huntail', 'milotic'],
    },
  ],
  [
    {
      id: 'hoenn-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Sixto',
      title: 'Alto Mando de Hoenn',
      specialtyType: 'Siniestro',
      slugs: ['mightyena', 'shiftry', 'cacturne', 'crawdaunt', 'sharpedo', 'absol'],
    },
    {
      id: 'hoenn-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Fátima',
      title: 'Alto Mando de Hoenn',
      specialtyType: 'Fantasma',
      slugs: ['sableye', 'banette', 'shedinja', 'dusclops', 'claydol', 'gardevoir'],
    },
    {
      id: 'hoenn-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Nívea',
      title: 'Alto Mando de Hoenn',
      specialtyType: 'Hielo',
      slugs: ['glalie', 'sealeo', 'milotic', 'castform', 'regice', 'walrein'],
    },
    {
      id: 'hoenn-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Dracón',
      title: 'Alto Mando de Hoenn',
      specialtyType: 'Dragón',
      slugs: ['shelgon', 'altaria', 'flygon', 'kingdra', 'gyarados', 'salamence'],
    },
    {
      id: 'hoenn-champion',
      order: 5,
      role: 'champion',
      name: 'Máximo',
      title: 'Campeón de Hoenn',
      specialtyType: 'Acero',
      slugs: ['skarmory', 'claydol', 'aggron', 'cradily', 'armaldo', 'metagross'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 4. SINNOH
// ─────────────────────────────────────────────────────────────────────────────
const SINNOH_LEAGUE = buildRegionLeague(
  'sinnoh',
  'Sinnoh',
  'Liga de Sinnoh',
  [],
  [
    {
      id: 'sinnoh-gym-1',
      order: 1,
      name: 'Roco',
      title: 'Líder de Ciudad Pirita',
      cityName: 'Ciudad Pirita',
      specialtyType: 'Roca',
      badgeName: 'Medalla Lignito',
      routeAfterName: 'Bosque Vetusto · Ciudad Vetusta',
      preTrainers: [
        { name: 'Brais', trainerClass: 'Joven', slugs: ['cranidos', 'shieldon'] },
        { name: 'Ciro', trainerClass: 'Montañero', slugs: ['geodude', 'onix'] },
      ],
      leaderSlugs: ['cranidos', 'shieldon', 'bonsly', 'probopass', 'bastiodon', 'rampardos'],
    },
    {
      id: 'sinnoh-gym-2',
      order: 2,
      name: 'Gardenia',
      title: 'Líder de Ciudad Vetusta',
      cityName: 'Ciudad Vetusta',
      specialtyType: 'Planta',
      badgeName: 'Medalla Bosque',
      routeAfterName: 'Ruta 207 · Ciudad Rocavelo',
      preTrainers: [
        { name: 'Iris', trainerClass: 'Aromista', slugs: ['cherubi', 'budew'] },
        { name: 'Lidia', trainerClass: 'Bella', slugs: ['grotle', 'cherrim'] },
      ],
      leaderSlugs: ['cherrim', 'carnivine', 'leafeon', 'tangrowth', 'torterra', 'roserade'],
    },
    {
      id: 'sinnoh-gym-3',
      order: 3,
      name: 'Brega',
      title: 'Líder de Ciudad Rocavelo',
      cityName: 'Ciudad Rocavelo',
      specialtyType: 'Lucha',
      badgeName: 'Medalla Adoquín',
      routeAfterName: 'Ruta 214 · Ciudad Pradera',
      preTrainers: [
        { name: 'Tomi', trainerClass: 'Karateka', slugs: ['croagunk', 'riolu'] },
        { name: 'Javi', trainerClass: 'Karateka', slugs: ['monferno', 'medicham'] },
      ],
      leaderSlugs: ['toxicroak', 'gallade', 'infernape', 'medicham', 'machamp', 'lucario'],
    },
    {
      id: 'sinnoh-gym-4',
      order: 4,
      name: 'Mananti',
      title: 'Líder de Ciudad Pradera',
      cityName: 'Ciudad Pradera',
      specialtyType: 'Agua',
      badgeName: 'Medalla Ciénaga',
      routeAfterName: 'Ruta 212 · Ciudad Corazón',
      preTrainers: [
        { name: 'Paco', trainerClass: 'Pescador', slugs: ['buizel', 'shellos'] },
        { name: 'Tere', trainerClass: 'Marinera', slugs: ['lumineon', 'bibarel'] },
      ],
      leaderSlugs: ['bibarel', 'gastrodon', 'lumineon', 'empoleon', 'gyarados', 'floatzel'],
    },
    {
      id: 'sinnoh-gym-5',
      order: 5,
      name: 'Fantina',
      title: 'Líder de Ciudad Corazón',
      cityName: 'Ciudad Corazón',
      specialtyType: 'Fantasma',
      badgeName: 'Medalla Reliquia',
      routeAfterName: 'Ruta 218 · Ciudad Canal',
      preTrainers: [
        { name: 'Nuria', trainerClass: 'Médium', slugs: ['drifloon', 'duskull'] },
        { name: 'Aitor', trainerClass: 'Entrenador Guay', slugs: ['rotom', 'haunter'] },
      ],
      leaderSlugs: ['drifblim', 'rotom', 'spiritomb', 'dusknoir', 'froslass', 'mismagius'],
    },
    {
      id: 'sinnoh-gym-6',
      order: 6,
      name: 'Acerón',
      title: 'Líder de Ciudad Canal',
      cityName: 'Ciudad Canal',
      specialtyType: 'Acero',
      badgeName: 'Medalla Mina',
      routeAfterName: 'Ruta 216 · Ciudad Puntaneva',
      preTrainers: [
        { name: 'Gorka', trainerClass: 'Obrero', slugs: ['bronzor', 'shieldon'] },
        { name: 'Óscar', trainerClass: 'Montañero', slugs: ['steelix', 'probopass'] },
      ],
      leaderSlugs: ['bronzong', 'probopass', 'magnezone', 'empoleon', 'steelix', 'bastiodon'],
    },
    {
      id: 'sinnoh-gym-7',
      order: 7,
      name: 'Inverna',
      title: 'Líder de Ciudad Puntaneva',
      cityName: 'Ciudad Puntaneva',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Carámbano',
      routeAfterName: 'Ruta 222 · Ciudad Marina',
      preTrainers: [
        { name: 'Eva', trainerClass: 'Entrenadora Guay', slugs: ['snover', 'sneasel'] },
        { name: 'Nico', trainerClass: 'Esquiador', slugs: ['glaceon', 'piloswine'] },
      ],
      leaderSlugs: ['abomasnow', 'glaceon', 'froslass', 'mamoswine', 'walrein', 'weavile'],
    },
    {
      id: 'sinnoh-gym-8',
      order: 8,
      name: 'Lectro',
      title: 'Líder de Ciudad Marina',
      cityName: 'Ciudad Marina',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Faro',
      routeAfterName: null,
      preTrainers: [
        { name: 'Saúl', trainerClass: 'Científico', slugs: ['luxio', 'pachirisu', 'rotom'] },
        { name: 'Berta', trainerClass: 'Entrenadora Guay', slugs: ['raichu', 'magnezone', 'electabuzz'] },
      ],
      leaderSlugs: ['pachirisu', 'rotom', 'magnezone', 'jolteon', 'electivire', 'luxray'],
    },
  ],
  [
    {
      id: 'sinnoh-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Alecrán',
      title: 'Alto Mando de Sinnoh',
      specialtyType: 'Bicho',
      slugs: ['kricketune', 'mothim', 'vespiquen', 'yanmega', 'heracross', 'drapion'],
    },
    {
      id: 'sinnoh-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Gaia',
      title: 'Alto Mando de Sinnoh',
      specialtyType: 'Tierra',
      slugs: ['whiscash', 'gliscor', 'gastrodon', 'rhyperior', 'mamoswine', 'hippowdon'],
    },
    {
      id: 'sinnoh-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Fausto',
      title: 'Alto Mando de Sinnoh',
      specialtyType: 'Fuego',
      slugs: ['rapidash', 'flareon', 'houndoom', 'lopunny', 'magmortar', 'infernape'],
    },
    {
      id: 'sinnoh-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Delos',
      title: 'Alto Mando de Sinnoh',
      specialtyType: 'Psíquico',
      slugs: ['mrmime', 'espeon', 'bronzong', 'alakazam', 'gardevoir', 'gallade'],
    },
    {
      id: 'sinnoh-champion',
      order: 5,
      role: 'champion',
      name: 'Cintia',
      title: 'Campeona de Sinnoh',
      specialtyType: 'Variado',
      slugs: ['spiritomb', 'roserade', 'togekiss', 'lucario', 'milotic', 'garchomp'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 5. TESELIA
// ─────────────────────────────────────────────────────────────────────────────
const TESELIA_LEAGUE = buildRegionLeague(
  'teselia',
  'Teselia',
  'Liga de Teselia',
  [],
  [
    {
      id: 'teselia-gym-1',
      order: 1,
      name: 'Cheren',
      title: 'Líder de Ciudad Engobe',
      cityName: 'Ciudad Engobe',
      specialtyType: 'Normal',
      badgeName: 'Medalla Base',
      routeAfterName: 'Ruta 2 · Ciudad Hormigón',
      preTrainers: [
        { name: 'Rafa', trainerClass: 'Escolar', slugs: ['patrat', 'lillipup'] },
        { name: 'Ana', trainerClass: 'Escolar', slugs: ['pidove', 'minccino'] },
      ],
      leaderSlugs: ['watchog', 'herdier', 'cinccino', 'bouffalant', 'braviary', 'stoutland'],
    },
    {
      id: 'teselia-gym-2',
      order: 2,
      name: 'Hiedra',
      title: 'Líder de Ciudad Hormigón',
      cityName: 'Ciudad Hormigón',
      specialtyType: 'Veneno',
      badgeName: 'Medalla Ponzoña',
      routeAfterName: 'Ruta 4 · Ciudad Porcelana',
      preTrainers: [
        { name: 'Luka', trainerClass: 'Músico', slugs: ['venipede', 'trubbish'] },
        { name: 'Mina', trainerClass: 'Músico', slugs: ['foongus', 'whirlipede'] },
      ],
      leaderSlugs: ['whirlipede', 'garbodor', 'amoonguss', 'seismitoad', 'drapion', 'scolipede'],
    },
    {
      id: 'teselia-gym-3',
      order: 3,
      name: 'Camus',
      title: 'Líder de Ciudad Porcelana',
      cityName: 'Ciudad Porcelana',
      specialtyType: 'Bicho',
      badgeName: 'Medalla Élitro',
      routeAfterName: 'Desierto Resort · Ciudad Mayólica',
      preTrainers: [
        { name: 'Arle', trainerClass: 'Arlequín', slugs: ['sewaddle', 'dwebble'] },
        { name: 'Pol', trainerClass: 'Arlequín', slugs: ['joltik', 'karrablast'] },
      ],
      leaderSlugs: ['crustle', 'galvantula', 'escavalier', 'accelgor', 'durant', 'leavanny'],
    },
    {
      id: 'teselia-gym-4',
      order: 4,
      name: 'Camila',
      title: 'Líder de Ciudad Mayólica',
      cityName: 'Ciudad Mayólica',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Voltio',
      routeAfterName: 'Ruta 5 · Ciudad Fayenza',
      preTrainers: [
        { name: 'Celia', trainerClass: 'Modelo', slugs: ['blitzle', 'emolga'] },
        { name: 'Sira', trainerClass: 'Modelo', slugs: ['tynamo', 'joltik'] },
      ],
      leaderSlugs: ['emolga', 'galvantula', 'stunfisk', 'eelektross', 'ampharos', 'zebstrika'],
    },
    {
      id: 'teselia-gym-5',
      order: 5,
      name: 'Yakón',
      title: 'Líder de Ciudad Fayenza',
      cityName: 'Ciudad Fayenza',
      specialtyType: 'Tierra',
      badgeName: 'Medalla Temblor',
      routeAfterName: 'Cueva Electrorroca · Ciudad Loza',
      preTrainers: [
        { name: 'Beto', trainerClass: 'Obrero', slugs: ['drilbur', 'sandile', 'palpitoad'] },
        { name: 'Dario', trainerClass: 'Montañero', slugs: ['golett', 'krokorok', 'stunfisk'] },
      ],
      leaderSlugs: ['seismitoad', 'krookodile', 'golurk', 'stunfisk', 'gigalith', 'excadrill'],
    },
    {
      id: 'teselia-gym-6',
      order: 6,
      name: 'Gerania',
      title: 'Líder de Ciudad Loza',
      cityName: 'Ciudad Loza',
      specialtyType: 'Volador',
      badgeName: 'Medalla Jet',
      routeAfterName: 'Monte Tuerca · Ciudad Caolín',
      preTrainers: [
        { name: 'Iago', trainerClass: 'Piloto', slugs: ['tranquill', 'woobat', 'ducklett'] },
        { name: 'Nerea', trainerClass: 'Piloto', slugs: ['sigilyph', 'emolga', 'archen'] },
      ],
      leaderSlugs: ['unfezant', 'swoobat', 'sigilyph', 'archeops', 'braviary', 'swanna'],
    },
    {
      id: 'teselia-gym-7',
      order: 7,
      name: 'Junco',
      title: 'Líder de Ciudad Teja',
      cityName: 'Ciudad Teja',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Candelizo',
      routeAfterName: 'Ruta 9 · Ciudad Caolín',
      preTrainers: [
        { name: 'Roi', trainerClass: 'Karateka', slugs: ['vanillish', 'cubchoo', 'cryogonal'] },
        { name: 'Alba', trainerClass: 'Entrenadora Guay', slugs: ['beartic', 'vanilluxe', 'jellicent'] },
      ],
      leaderSlugs: ['vanilluxe', 'cryogonal', 'beartic', 'samurott', 'lapras', 'weavile'],
    },
    {
      id: 'teselia-gym-8',
      order: 8,
      name: 'Lirio',
      title: 'Líder de Ciudad Caolín',
      cityName: 'Ciudad Caolín',
      specialtyType: 'Dragón',
      badgeName: 'Medalla Leyenda',
      routeAfterName: null,
      preTrainers: [
        { name: 'Kiko', trainerClass: 'Veterano', slugs: ['fraxure', 'druddigon', 'zweilous'] },
        { name: 'Mar', trainerClass: 'Entrenadora Guay', slugs: ['druddigon', 'archeops', 'hydreigon'] },
      ],
      leaderSlugs: ['druddigon', 'fraxure', 'zweilous', 'archeops', 'hydreigon', 'haxorus'],
    },
  ],
  [
    {
      id: 'teselia-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Anís',
      title: 'Alto Mando de Teselia',
      specialtyType: 'Fantasma',
      slugs: ['cofagrigus', 'jellicent', 'golurk', 'drifblim', 'froslass', 'chandelure'],
    },
    {
      id: 'teselia-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Aza',
      title: 'Alto Mando de Teselia',
      specialtyType: 'Siniestro',
      slugs: ['liepard', 'scrafty', 'krookodile', 'mandibuzz', 'zoroark', 'bisharp'],
    },
    {
      id: 'teselia-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Catleya',
      title: 'Alto Mando de Teselia',
      specialtyType: 'Psíquico',
      slugs: ['musharna', 'sigilyph', 'reuniclus', 'beheeyem', 'swoobat', 'gothitelle'],
    },
    {
      id: 'teselia-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Lotto',
      title: 'Alto Mando de Teselia',
      specialtyType: 'Lucha',
      slugs: ['throh', 'sawk', 'scrafty', 'mienshao', 'emboar', 'conkeldurr'],
    },
    {
      id: 'teselia-champion',
      order: 5,
      role: 'champion',
      name: 'Mirto',
      title: 'Campeón de Teselia',
      specialtyType: 'Variado',
      slugs: ['accelgor', 'bouffalant', 'druddigon', 'vanilluxe', 'escavalier', 'volcarona'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 6. KALOS
// ─────────────────────────────────────────────────────────────────────────────
const KALOS_LEAGUE = buildRegionLeague(
  'kalos',
  'Kalos',
  'Liga de Kalos',
  [],
  [
    {
      id: 'kalos-gym-1',
      order: 1,
      name: 'Violeta',
      title: 'Líder de Ciudad Novarte',
      cityName: 'Ciudad Novarte',
      specialtyType: 'Bicho',
      badgeName: 'Medalla Insecto',
      routeAfterName: 'Ruta 7 · Ciudad Relieve',
      preTrainers: [
        { name: 'Max', trainerClass: 'Cazabichos', slugs: ['scatterbug', 'spewpa'] },
        { name: 'Noa', trainerClass: 'Chica', slugs: ['combee', 'vivillon'] },
      ],
      leaderSlugs: ['spewpa', 'vespiquen', 'scolipede', 'galvantula', 'heracross', 'vivillon'],
    },
    {
      id: 'kalos-gym-2',
      order: 2,
      name: 'Lino',
      title: 'Líder de Ciudad Relieve',
      cityName: 'Ciudad Relieve',
      specialtyType: 'Roca',
      badgeName: 'Medalla Muro',
      routeAfterName: 'Cueva Brillante · Ciudad Yantra',
      preTrainers: [
        { name: 'Teo', trainerClass: 'Montañero', slugs: ['binacle', 'carbink'] },
        { name: 'Ona', trainerClass: 'Escaladora', slugs: ['amaura', 'tyrunt'] },
      ],
      leaderSlugs: ['carbink', 'barbaracle', 'aurorus', 'gigalith', 'aerodactyl', 'tyrantrum'],
    },
    {
      id: 'kalos-gym-3',
      order: 3,
      name: 'Corelia',
      title: 'Líder de Ciudad Yantra',
      cityName: 'Ciudad Yantra',
      specialtyType: 'Lucha',
      badgeName: 'Medalla Lid',
      routeAfterName: 'Ruta 12 · Ciudad Témpera',
      preTrainers: [
        { name: 'Leo', trainerClass: 'Patinador', slugs: ['pancham', 'hawlucha'] },
        { name: 'Zoe', trainerClass: 'Patinadora', slugs: ['mienfoo', 'machoke'] },
      ],
      leaderSlugs: ['pangoro', 'mienshao', 'chesnaught', 'machamp', 'lucario', 'hawlucha'],
    },
    {
      id: 'kalos-gym-4',
      order: 4,
      name: 'Amaro',
      title: 'Líder de Ciudad Témpera',
      cityName: 'Ciudad Témpera',
      specialtyType: 'Planta',
      badgeName: 'Medalla Hoja',
      routeAfterName: 'Ruta 13 · Ciudad Luminalia',
      preTrainers: [
        { name: 'Gil', trainerClass: 'Jardinero', slugs: ['skiddo', 'phantump', 'pumpkaboo'] },
        { name: 'Sol', trainerClass: 'Aromista', slugs: ['quilladin', 'weepinbell', 'gogoat'] },
      ],
      leaderSlugs: ['trevenant', 'gourgeist', 'chesnaught', 'jumpluff', 'venusaur', 'gogoat'],
    },
    {
      id: 'kalos-gym-5',
      order: 5,
      name: 'Lem',
      title: 'Líder de Ciudad Luminalia',
      cityName: 'Ciudad Luminalia',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Voltaje',
      routeAfterName: 'Ruta 14 · Ciudad Romantis',
      preTrainers: [
        { name: 'Dan', trainerClass: 'Científico', slugs: ['dedenne', 'helioptile', 'emolga'] },
        { name: 'Lía', trainerClass: 'Escolar', slugs: ['magneton', 'ampharos', 'heliolisk'] },
      ],
      leaderSlugs: ['dedenne', 'emolga', 'magneton', 'manectric', 'magnezone', 'heliolisk'],
    },
    {
      id: 'kalos-gym-6',
      order: 6,
      name: 'Valeria',
      title: 'Líder de Ciudad Romantis',
      cityName: 'Ciudad Romantis',
      specialtyType: 'Hada',
      badgeName: 'Medalla Hada',
      routeAfterName: 'Ruta 15 · Ciudad Fluxus',
      preTrainers: [
        { name: 'Ada', trainerClass: 'Chica Furisode', slugs: ['spritzee', 'swirlix', 'floette'] },
        { name: 'Eva', trainerClass: 'Chica Furisode', slugs: ['dedenne', 'klefki', 'carbink'] },
      ],
      leaderSlugs: ['aromatisse', 'slurpuff', 'klefki', 'florges', 'mawile', 'sylveon'],
    },
    {
      id: 'kalos-gym-7',
      order: 7,
      name: 'Ástrid',
      title: 'Líder de Ciudad Fluxus',
      cityName: 'Ciudad Fluxus',
      specialtyType: 'Psíquico',
      badgeName: 'Medalla Psique',
      routeAfterName: 'Ruta 18 · Ciudad Fractal',
      preTrainers: [
        { name: 'Pía', trainerClass: 'Médium', slugs: ['espurr', 'inkay', 'sigilyph'] },
        { name: 'Sam', trainerClass: 'Médium', slugs: ['malamar', 'delphox', 'meowstic'] },
      ],
      leaderSlugs: ['malamar', 'delphox', 'sigilyph', 'slowking', 'gardevoir', 'meowstic'],
    },
    {
      id: 'kalos-gym-8',
      order: 8,
      name: 'Édel',
      title: 'Líder de Ciudad Fractal',
      cityName: 'Ciudad Fractal',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Iceberg',
      routeAfterName: null,
      preTrainers: [
        { name: 'Yago', trainerClass: 'Entrenador Guay', slugs: ['bergmite', 'amaura', 'cryogonal'] },
        { name: 'Nai', trainerClass: 'Entrenadora Guay', slugs: ['abomasnow', 'beartic', 'avalugg'] },
      ],
      leaderSlugs: ['abomasnow', 'cryogonal', 'aurorus', 'weavile', 'lapras', 'avalugg'],
    },
  ],
  [
    {
      id: 'kalos-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Malva',
      title: 'Alto Mando de Kalos',
      specialtyType: 'Fuego',
      slugs: ['pyroar', 'torkoal', 'chandelure', 'delphox', 'houndoom', 'talonflame'],
    },
    {
      id: 'kalos-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Narciso',
      title: 'Alto Mando de Kalos',
      specialtyType: 'Agua',
      slugs: ['clawitzer', 'gyarados', 'starmie', 'greninja', 'dragalge', 'barbaracle'],
    },
    {
      id: 'kalos-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Tileo',
      title: 'Alto Mando de Kalos',
      specialtyType: 'Acero',
      slugs: ['klefki', 'probopass', 'scizor', 'aggron', 'bisharp', 'aegislash'],
    },
    {
      id: 'kalos-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Drácena',
      title: 'Alto Mando de Kalos',
      specialtyType: 'Dragón',
      slugs: ['dragalge', 'druddigon', 'altaria', 'tyrantrum', 'goodra', 'noivern'],
    },
    {
      id: 'kalos-champion',
      order: 5,
      role: 'champion',
      name: 'Dianta',
      title: 'Campeona de Kalos',
      specialtyType: 'Variado',
      slugs: ['hawlucha', 'tyrantrum', 'aurorus', 'gourgeist', 'goodra', 'gardevoir'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 7. ALOLA (8 Capitanes / Kahunas + Alto Mando + Campeón)
// ─────────────────────────────────────────────────────────────────────────────
const ALOLA_LEAGUE = buildRegionLeague(
  'alola',
  'Alola',
  'Liga de Alola',
  [],
  [
    {
      id: 'alola-gym-1',
      order: 1,
      name: 'Liam',
      title: 'Capitán de Melemele',
      cityName: 'Ciudad Hauoli',
      specialtyType: 'Normal',
      badgeName: 'Normastal Z',
      routeAfterName: 'Colina Saltagua · Akala',
      preTrainers: [
        { name: 'Koa', trainerClass: 'Joven', slugs: ['yungoos', 'pikipek', 'komala'] },
        { name: 'Lani', trainerClass: 'Chica', slugs: ['gumshoos', 'bewear', 'oranguru'] },
      ],
      leaderSlugs: ['toucannon', 'komala', 'oranguru', 'bewear', 'drampa', 'gumshoos'],
    },
    {
      id: 'alola-gym-2',
      order: 2,
      name: 'Nereida',
      title: 'Capitana de Akala',
      cityName: 'Colina Saltagua',
      specialtyType: 'Agua',
      badgeName: 'Hidrostal Z',
      routeAfterName: 'Área Volcánica Wela',
      preTrainers: [
        { name: 'Kai', trainerClass: 'Pescador', slugs: ['wishiwashi', 'dewpider', 'mareanie'] },
        { name: 'Moa', trainerClass: 'Nadadora', slugs: ['bruxish', 'pyukumuku', 'golisopod'] },
      ],
      leaderSlugs: ['wishiwashi', 'toxapex', 'bruxish', 'golisopod', 'primarina', 'araquanid'],
    },
    {
      id: 'alola-gym-3',
      order: 3,
      name: 'Kiawe',
      title: 'Capitán de Akala',
      cityName: 'Área Volcánica Wela',
      specialtyType: 'Fuego',
      badgeName: 'Pirostal Z',
      routeAfterName: 'Jungla Umbría · Akala',
      preTrainers: [
        { name: 'Tane', trainerClass: 'Montañero', slugs: ['salandit', 'turtonator', 'fletchinder'] },
        { name: 'Hina', trainerClass: 'Bailarina', slugs: ['incineroar', 'talonflame', 'arcanine'] },
      ],
      leaderSlugs: ['salazzle', 'turtonator', 'incineroar', 'talonflame', 'arcanine', 'marowak-alola'],
    },
    {
      id: 'alola-gym-4',
      order: 4,
      name: 'Lulú',
      title: 'Capitana de Akala',
      cityName: 'Jungla Umbría',
      specialtyType: 'Planta',
      badgeName: 'Fitostal Z',
      routeAfterName: 'Pico Hokulani · Ula-Ula',
      preTrainers: [
        { name: 'Meli', trainerClass: 'Cocinera', slugs: ['fomantis', 'morelull', 'bounsweet'] },
        { name: 'Rina', trainerClass: 'Jardinera', slugs: ['shiinotic', 'comfey', 'decidueye'] },
      ],
      leaderSlugs: ['shiinotic', 'tsareena', 'dhelmise', 'decidueye', 'exeggutor-alola', 'lurantis'],
    },
    {
      id: 'alola-gym-5',
      order: 5,
      name: 'Chris',
      title: 'Capitán de Ula-Ula',
      cityName: 'Observatorio Hokulani',
      specialtyType: 'Eléctrico',
      badgeName: 'Electrostal Z',
      routeAfterName: 'Supermercado Ultraganga',
      preTrainers: [
        { name: 'Niko', trainerClass: 'Científico', slugs: ['charjabug', 'togedemaru', 'geodude-alola'] },
        { name: 'Sami', trainerClass: 'Entrenador Guay', slugs: ['golem-alola', 'raichu-alola', 'vikavolt'] },
      ],
      leaderSlugs: ['togedemaru', 'golem-alola', 'raichu-alola', 'magnezone', 'electivire', 'vikavolt'],
    },
    {
      id: 'alola-gym-6',
      order: 6,
      name: 'Zarala',
      title: 'Capitana de Ula-Ula',
      cityName: 'Aldea Tapu',
      specialtyType: 'Fantasma',
      badgeName: 'Espectrostal Z',
      routeAfterName: 'Aldea Marina · Poni',
      preTrainers: [
        { name: 'Uma', trainerClass: 'Médium', slugs: ['sandygast', 'mimikyu', 'dhelmise'] },
        { name: 'Pau', trainerClass: 'Médium', slugs: ['marowak-alola', 'decidueye', 'palossand'] },
      ],
      leaderSlugs: ['palossand', 'dhelmise', 'decidueye', 'marowak-alola', 'froslass', 'mimikyu'],
    },
    {
      id: 'alola-gym-7',
      order: 7,
      name: 'Rika',
      title: 'Capitana de Poni',
      cityName: 'Aldea Marina',
      specialtyType: 'Hada',
      badgeName: 'Feeristal Z',
      routeAfterName: 'Cañón de Poni',
      preTrainers: [
        { name: 'Yuna', trainerClass: 'Artista', slugs: ['cutiefly', 'comfey', 'shiinotic'] },
        { name: 'Kira', trainerClass: 'Bella', slugs: ['ninetales-alola', 'primarina', 'mimikyu'] },
        { name: 'Luka', trainerClass: 'Entrenador Guay', slugs: ['sylveon', 'klefki', 'ribombee'] },
      ],
      leaderSlugs: ['comfey', 'shiinotic', 'ninetales-alola', 'primarina', 'mimikyu', 'ribombee'],
    },
    {
      id: 'alola-gym-8',
      order: 8,
      name: 'Hela',
      title: 'Kahuna de Poni',
      cityName: 'Cañón de Poni',
      specialtyType: 'Tierra',
      badgeName: 'Geostal Z',
      routeAfterName: null,
      preTrainers: [
        { name: 'Toro', trainerClass: 'Veterano', slugs: ['mudbray', 'palossand', 'gastrodon'] },
        { name: 'Nala', trainerClass: 'Veterana', slugs: ['flygon', 'krookodile', 'golurk'] },
        { name: 'Iker', trainerClass: 'Entrenador Guay', slugs: ['garchomp', 'rhyperior', 'mudsdale'] },
      ],
      leaderSlugs: ['palossand', 'gastrodon', 'flygon', 'krookodile', 'garchomp', 'mudsdale'],
    },
  ],
  [
    {
      id: 'alola-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Kaudan',
      title: 'Alto Mando de Alola',
      specialtyType: 'Lucha',
      slugs: ['hariyama', 'primeape', 'bewear', 'passimian', 'kommoo', 'crabominable'],
    },
    {
      id: 'alola-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Mayla',
      title: 'Alto Mando de Alola',
      specialtyType: 'Roca',
      slugs: ['probopass', 'golem-alola', 'minior', 'gigalith', 'archeops', 'lycanroc'],
    },
    {
      id: 'alola-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Denio',
      title: 'Alto Mando de Alola',
      specialtyType: 'Acero',
      slugs: ['sandslash-alola', 'togedemaru', 'skarmory', 'magnezone', 'metagross', 'bisharp'],
    },
    {
      id: 'alola-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Kahili',
      title: 'Alto Mando de Alola',
      specialtyType: 'Volador',
      slugs: ['oricorio', 'minior', 'mandibuzz', 'braviary', 'skarmory', 'toucannon'],
    },
    {
      id: 'alola-champion',
      order: 5,
      role: 'champion',
      name: 'Kukui',
      title: 'Campeón de Alola',
      specialtyType: 'Variado',
      slugs: ['lycanroc', 'ninetales-alola', 'braviary', 'magnezone', 'snorlax', 'incineroar'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 8. GALAR Y HISUI
// ─────────────────────────────────────────────────────────────────────────────
const GALAR_LEAGUE = buildRegionLeague(
  'galar',
  'Galar y Hisui',
  'Copa de Campeones de Galar',
  [],
  [
    {
      id: 'galar-gym-1',
      order: 1,
      name: 'Percy',
      title: 'Líder de Pueblo Hoyuelo',
      cityName: 'Pueblo Hoyuelo',
      specialtyType: 'Planta',
      badgeName: 'Medalla Planta',
      routeAfterName: 'Ruta 5 · Pueblo Amura',
      preTrainers: [
        { name: 'Ben', trainerClass: 'Granjero', slugs: ['gossifleur', 'applin', 'rillaboom'] },
        { name: 'Mina', trainerClass: 'Jardinera', slugs: ['flapple', 'appletun', 'eldegoss'] },
      ],
      leaderSlugs: ['flapple', 'appletun', 'rillaboom', 'lilligant-hisui', 'decidueye-hisui', 'eldegoss'],
    },
    {
      id: 'galar-gym-2',
      order: 2,
      name: 'Cathy',
      title: 'Líder de Pueblo Amura',
      cityName: 'Pueblo Amura',
      specialtyType: 'Agua',
      badgeName: 'Medalla Agua',
      routeAfterName: 'Mina de Galar · Ciudad Motor',
      preTrainers: [
        { name: 'Roi', trainerClass: 'Nadador', slugs: ['arrokuda', 'cramorant', 'chewtle'] },
        { name: 'Lía', trainerClass: 'Nadadora', slugs: ['barraskewda', 'inteleon', 'drednaw'] },
      ],
      leaderSlugs: ['cramorant', 'barraskewda', 'inteleon', 'samurott-hisui', 'basculegion', 'drednaw'],
    },
    {
      id: 'galar-gym-3',
      order: 3,
      name: 'Naboru',
      title: 'Líder de Ciudad Motor',
      cityName: 'Ciudad Motor',
      specialtyType: 'Fuego',
      badgeName: 'Medalla Fuego',
      routeAfterName: 'Área Silvestre · Pueblo Ladera',
      preTrainers: [
        { name: 'Gael', trainerClass: 'Entrenador Guay', slugs: ['sizzlipede', 'carkol', 'cinderace'] },
        { name: 'Vera', trainerClass: 'Entrenadora Guay', slugs: ['coalossal', 'typhlosion-hisui', 'centiskorch'] },
      ],
      leaderSlugs: ['coalossal', 'cinderace', 'arcanine-hisui', 'typhlosion-hisui', 'ninetales', 'centiskorch'],
    },
    {
      id: 'galar-gym-4',
      order: 4,
      name: 'Judith',
      title: 'Líder de Pueblo Ladera',
      cityName: 'Pueblo Ladera',
      specialtyType: 'Lucha',
      badgeName: 'Medalla Lucha',
      routeAfterName: 'Bosque Lumirinto · Pueblo Plié',
      preTrainers: [
        { name: 'Ken', trainerClass: 'Karateka', slugs: ['clobbopus', 'falinks', 'sirfetchd'] },
        { name: 'Taro', trainerClass: 'Karateka', slugs: ['grapploct', 'sneasler', 'machamp'] },
      ],
      leaderSlugs: ['falinks', 'grapploct', 'sirfetchd', 'sneasler', 'lilligant-hisui', 'machamp'],
    },
    {
      id: 'galar-gym-5',
      order: 5,
      name: 'Sally',
      title: 'Líder de Pueblo Plié',
      cityName: 'Pueblo Plié',
      specialtyType: 'Hada',
      badgeName: 'Medalla Hada',
      routeAfterName: 'Ruta 6 · Pueblo Auriga',
      preTrainers: [
        { name: 'Inés', trainerClass: 'Dama', slugs: ['milcery', 'hattrem', 'weezing-galar'] },
        { name: 'Ada', trainerClass: 'Dama', slugs: ['grimmsnarl', 'hatterene', 'alcremie'] },
      ],
      leaderSlugs: ['weezing-galar', 'hatterene', 'grimmsnarl', 'togekiss', 'sylveon', 'alcremie'],
    },
    {
      id: 'galar-gym-6',
      order: 6,
      name: 'Mel',
      title: 'Líder de Pueblo Auriga',
      cityName: 'Pueblo Auriga',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Hielo',
      routeAfterName: 'Ruta 9 · Pueblo Crampón',
      preTrainers: [
        { name: 'Nico', trainerClass: 'Esquiador', slugs: ['snom', 'eiscue', 'mrrime'] },
        { name: 'Ona', trainerClass: 'Esquiadora', slugs: ['frosmoth', 'arctozolt', 'lapras'] },
      ],
      leaderSlugs: ['frosmoth', 'eiscue', 'mrrime', 'arctozolt', 'avalugg', 'lapras'],
    },
    {
      id: 'galar-gym-7',
      order: 7,
      name: 'Nerio',
      title: 'Líder de Pueblo Crampón',
      cityName: 'Pueblo Crampón',
      specialtyType: 'Siniestro',
      badgeName: 'Medalla Siniestro',
      routeAfterName: 'Ruta 10 · Ciudad Artejo',
      preTrainers: [
        { name: 'Sid', trainerClass: 'Músico', slugs: ['nickit', 'impidimp', 'morpeko'] },
        { name: 'Rox', trainerClass: 'Músico', slugs: ['thievul', 'overqwil', 'grimmsnarl'] },
        { name: 'Jot', trainerClass: 'Veterano', slugs: ['malamar', 'scrafty', 'obstagoon'] },
      ],
      leaderSlugs: ['thievul', 'morpeko', 'grimmsnarl', 'overqwil', 'samurott-hisui', 'obstagoon'],
    },
    {
      id: 'galar-gym-8',
      order: 8,
      name: 'Roy',
      title: 'Líder de Ciudad Artejo',
      cityName: 'Ciudad Artejo',
      specialtyType: 'Dragón',
      badgeName: 'Medalla Dragón',
      routeAfterName: null,
      preTrainers: [
        { name: 'Dante', trainerClass: 'Domadragón', slugs: ['drakloak', 'turtonator', 'sandaconda'] },
        { name: 'Mar', trainerClass: 'Domadragón', slugs: ['dracovish', 'goodra-hisui', 'dragapult'] },
        { name: 'Aitor', trainerClass: 'Veterano', slugs: ['flygon', 'kommoo', 'duraludon'] },
      ],
      leaderSlugs: ['sandaconda', 'dracovish', 'goodra-hisui', 'flygon', 'dragapult', 'duraludon'],
    },
  ],
  [
    {
      id: 'galar-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Alistair',
      title: 'Finalista Copa de Galar',
      specialtyType: 'Fantasma',
      slugs: ['polteageist', 'cursola', 'runerigus', 'zoroark-hisui', 'basculegion', 'dragapult'],
    },
    {
      id: 'galar-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Berto',
      title: 'Finalista Copa de Galar',
      specialtyType: 'Psíquico',
      slugs: ['orbeetle', 'indeedee', 'braviary-hisui', 'wyrdeer', 'gardevoir', 'hatterene'],
    },
    {
      id: 'galar-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Roxy',
      title: 'Finalista Copa de Galar',
      specialtyType: 'Siniestro',
      slugs: ['morpeko', 'liepard', 'toxicroak', 'scrafty', 'overqwil', 'grimmsnarl'],
    },
    {
      id: 'galar-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Mostaz',
      title: 'Maestro del Dojo',
      specialtyType: 'Lucha',
      slugs: ['mienshao', 'kommoo', 'kleavor', 'ursaluna', 'corviknight', 'sneasler'],
    },
    {
      id: 'galar-champion',
      order: 5,
      role: 'champion',
      name: 'Lionel',
      title: 'Campeón de Galar',
      specialtyType: 'Variado',
      slugs: ['aegislash', 'dragapult', 'haxorus', 'rillaboom', 'inteleon', 'charizard'],
    },
  ],
);

// ─────────────────────────────────────────────────────────────────────────────
// 9. PALDEA
// ─────────────────────────────────────────────────────────────────────────────
const PALDEA_LEAGUE = buildRegionLeague(
  'paldea',
  'Paldea',
  'Liga de Paldea',
  [],
  [
    {
      id: 'paldea-gym-1',
      order: 1,
      name: 'Araceli',
      title: 'Líder de Pueblo Pirotín',
      cityName: 'Pueblo Pirotín',
      specialtyType: 'Bicho',
      badgeName: 'Medalla Bicho',
      routeAfterName: 'Área 1 Este · Pueblo Altamía',
      preTrainers: [
        { name: 'Pau', trainerClass: 'Pastelero', slugs: ['tarountula', 'nymble', 'spidops'] },
        { name: 'Eva', trainerClass: 'Pastelera', slugs: ['lokix', 'rabsca', 'scizor'] },
      ],
      leaderSlugs: ['spidops', 'lokix', 'rabsca', 'slitherwing', 'volcarona', 'kleavor'],
    },
    {
      id: 'paldea-gym-2',
      order: 2,
      name: 'Brais',
      title: 'Líder de Pueblo Altamía',
      cityName: 'Pueblo Altamía',
      specialtyType: 'Planta',
      badgeName: 'Medalla Planta',
      routeAfterName: 'Área 3 Este · Ciudad Leudal',
      preTrainers: [
        { name: 'Teo', trainerClass: 'Artista', slugs: ['smoliv', 'capsakid', 'bramblin'] },
        { name: 'Lía', trainerClass: 'Artista', slugs: ['dolliv', 'scovillain', 'arboliva'] },
      ],
      leaderSlugs: ['scovillain', 'brambleghast', 'toedscruel', 'meowscarada', 'hydrapple', 'arboliva'],
    },
    {
      id: 'paldea-gym-3',
      order: 3,
      name: 'e-Nigma',
      title: 'Líder de Ciudad Leudal',
      cityName: 'Ciudad Leudal',
      specialtyType: 'Eléctrico',
      badgeName: 'Medalla Eléctrico',
      routeAfterName: 'Desierto Rostiz · Ciudad Cántara',
      preTrainers: [
        { name: 'Iker', trainerClass: 'Streamer', slugs: ['wattrel', 'tadbulb', 'pawmo'] },
        { name: 'Nai', trainerClass: 'Streamer', slugs: ['kilowattrel', 'pawmot', 'bellibolt'] },
      ],
      leaderSlugs: ['kilowattrel', 'pawmot', 'sandyshocks', 'ironhands', 'magnezone', 'bellibolt'],
    },
    {
      id: 'paldea-gym-4',
      order: 4,
      name: 'Fuco',
      title: 'Líder de Ciudad Cántara',
      cityName: 'Ciudad Cántara',
      specialtyType: 'Agua',
      badgeName: 'Medalla Agua',
      routeAfterName: 'Área 3 Oeste · Pueblo Mestura',
      preTrainers: [
        { name: 'Beto', trainerClass: 'Cocinero', slugs: ['veluza', 'wugtrio', 'tatsugiri'] },
        { name: 'Sofía', trainerClass: 'Cocinera', slugs: ['dondozo', 'quaquaval', 'palafin'] },
      ],
      leaderSlugs: ['veluza', 'wugtrio', 'tatsugiri', 'dondozo', 'quaquaval', 'palafin'],
    },
    {
      id: 'paldea-gym-5',
      order: 5,
      name: 'Laureano',
      title: 'Líder de Pueblo Mestura',
      cityName: 'Pueblo Mestura',
      specialtyType: 'Normal',
      badgeName: 'Medalla Normal',
      routeAfterName: 'Sierra Napada · Pueblo Hozkailu',
      preTrainers: [
        { name: 'Luis', trainerClass: 'Oficinista', slugs: ['oinkologne', 'maushold', 'squawkabilly'] },
        { name: 'Marta', trainerClass: 'Oficinista', slugs: ['farigiraf', 'cyclizar', 'dudunsparce'] },
      ],
      leaderSlugs: ['oinkologne', 'maushold', 'farigiraf', 'cyclizar', 'grafaiai', 'dudunsparce'],
    },
    {
      id: 'paldea-gym-6',
      order: 6,
      name: 'Lima',
      title: 'Líder de Pueblo Hozkailu',
      cityName: 'Pueblo Hozkailu',
      specialtyType: 'Fantasma',
      badgeName: 'Medalla Fantasma',
      routeAfterName: 'Gruta Alforneira · Pueblo Alforno',
      preTrainers: [
        { name: 'Rafa', trainerClass: 'Músico', slugs: ['greavard', 'brambleghast', 'skeledirge'] },
        { name: 'Zoe', trainerClass: 'Músico', slugs: ['ceruledge', 'annihilape', 'houndstone'] },
      ],
      leaderSlugs: ['brambleghast', 'skeledirge', 'ceruledge', 'annihilape', 'gholdengo', 'houndstone'],
    },
    {
      id: 'paldea-gym-7',
      order: 7,
      name: 'Tuli',
      title: 'Líder de Pueblo Alforno',
      cityName: 'Pueblo Alforno',
      specialtyType: 'Psíquico',
      badgeName: 'Medalla Psíquico',
      routeAfterName: 'Sierra Napada Norte',
      preTrainers: [
        { name: 'Gema', trainerClass: 'Modelo', slugs: ['flittle', 'farigiraf', 'rabsca'] },
        { name: 'Alba', trainerClass: 'Modelo', slugs: ['armarouge', 'veluza', 'espathra'] },
        { name: 'Nora', trainerClass: 'Veterana', slugs: ['screamtail', 'ironcrown', 'gardevoir'] },
      ],
      leaderSlugs: ['farigiraf', 'rabsca', 'armarouge', 'veluza', 'gardevoir', 'espathra'],
    },
    {
      id: 'paldea-gym-8',
      order: 8,
      name: 'Grusha',
      title: 'Líder de Sierra Napada',
      cityName: 'Sierra Napada',
      specialtyType: 'Hielo',
      badgeName: 'Medalla Hielo',
      routeAfterName: null,
      preTrainers: [
        { name: 'Yago', trainerClass: 'Esquiador', slugs: ['cetoddle', 'frosmoth', 'beartic'] },
        { name: 'Kira', trainerClass: 'Esquiadora', slugs: ['ironbundle', 'baxcalibur', 'cetitan'] },
        { name: 'Dario', trainerClass: 'Veterano', slugs: ['weavile', 'abomasnow', 'glaceon'] },
      ],
      leaderSlugs: ['frosmoth', 'beartic', 'weavile', 'ironbundle', 'baxcalibur', 'cetitan'],
    },
  ],
  [
    {
      id: 'paldea-e4-1',
      order: 1,
      role: 'elite4',
      name: 'Cayena',
      title: 'Alto Mando de Paldea',
      specialtyType: 'Tierra',
      slugs: ['clodsire', 'toedscruel', 'greattusk', 'irontreads', 'garchomp', 'tinglu'],
    },
    {
      id: 'paldea-e4-2',
      order: 2,
      role: 'elite4',
      name: 'Pola',
      title: 'Alto Mando de Paldea',
      specialtyType: 'Acero',
      slugs: ['corviknight', 'revavroom', 'orthworm', 'gholdengo', 'kingambit', 'tinkaton'],
    },
    {
      id: 'paldea-e4-3',
      order: 3,
      role: 'elite4',
      name: 'Laureano',
      title: 'Alto Mando de Paldea',
      specialtyType: 'Volador',
      slugs: ['kilowattrel', 'flamigo', 'bombirdier', 'corviknight', 'roaringmoon', 'staraptor'],
    },
    {
      id: 'paldea-e4-4',
      order: 4,
      role: 'elite4',
      name: 'Hesperio',
      title: 'Alto Mando de Paldea',
      specialtyType: 'Dragón',
      slugs: ['cyclizar', 'tatsugiri', 'hydrapple', 'archaludon', 'dragapult', 'baxcalibur'],
    },
    {
      id: 'paldea-champion',
      order: 5,
      role: 'champion',
      name: 'Ságita',
      title: 'Supercampeona de Paldea',
      specialtyType: 'Variado',
      slugs: ['espathra', 'gogoat', 'avalugg', 'kingambit', 'gholdengo', 'glimmora'],
    },
  ],
);

export const REGION_LEAGUES: readonly RegionLeagueConfig[] = [
  KANTO_LEAGUE,
  JOHTO_LEAGUE,
  HOENN_LEAGUE,
  SINNOH_LEAGUE,
  TESELIA_LEAGUE,
  KALOS_LEAGUE,
  ALOLA_LEAGUE,
  GALAR_LEAGUE,
  PALDEA_LEAGUE,
] as const;

export const REGION_LEAGUE_MAP: Readonly<Record<RegionId, RegionLeagueConfig>> = Object.fromEntries(
  REGION_LEAGUES.map((league) => [league.regionId, league]),
) as Record<RegionId, RegionLeagueConfig>;

export function getRegionLeague(regionId: RegionId): RegionLeagueConfig {
  return REGION_LEAGUE_MAP[regionId];
}
