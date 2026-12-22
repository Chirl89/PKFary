import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const DEFAULT_CHIRLGOLD_PATH =
  process.env.CHIRLGOLD_DATA_PATH ||
  'C:\\Users\\EM2025007512\\source\\repos\\Chirl89\\HeartGold-Generations\\guia_web\\js\\data.js';

const REGIONAL_MAP_PATH = path.resolve('scripts/regional-id-map.json');
const ABILITY_TIERS_PATH = path.resolve('scripts/ability-tiers.json');
const HIDDEN_ABILITIES_PATH = path.resolve('scripts/hidden-abilities.json');
const NATURE_OVERRIDES_PATH = path.resolve('scripts/nature-overrides.json');
const OUTPUT_PATH = path.resolve('src/data/species.json');

const VALID_TYPES = new Set([
  'Normal', 'Fuego', 'Agua', 'Planta', 'Eléctrico', 'Hielo',
  'Lucha', 'Veneno', 'Tierra', 'Volador', 'Psíquico', 'Bicho',
  'Roca', 'Fantasma', 'Dragón', 'Siniestro', 'Acero', 'Hada',
]);

const EXCLUDED_IDS = new Set([494, 495]); // Entradas internas NDS: Huevo y Huevo Malo

const SLUG_OVERRIDES = {
  29: 'nidoranf',
  32: 'nidoranm',
  712: 'fletchinder',
  719: 'flabebe',
  790: 'crabominable',
  822: 'typenull',
  856: 'blacephalon',
  872: 'corvisquire',
  873: 'corviknight',
  897: 'barraskewda',
  901: 'centiskorch',
  905: 'polteageist',
  924: 'stonjourner',
  952: 'basculegion',
  958: 'meowscarada',
  981: 'squawkabilly',
  991: 'kilowattrel',
  997: 'brambleghast',
  1032: 'dudunsparce',
  1036: 'brutebonnet',
  1037: 'fluttermane',
  1042: 'ironhands',
  1043: 'ironjugulis',
  1044: 'ironmoth',
  1045: 'ironthorns',
  1056: 'ironvaliant',
  1060: 'ironleaves',
  1062: 'poltchageist',
  1066: 'fezandipiti',
  1071: 'ragingbolt',
  10020: 'basculin-whitestriped',
};

const NAME_OVERRIDES = {
  712: 'Fletchinder',
  790: 'Crabominable',
  822: 'Código Cero',
  856: 'Blacephalon',
  872: 'Corvisquire',
  873: 'Corviknight',
  897: 'Barraskewda',
  901: 'Centiskorch',
  905: 'Polteageist',
  924: 'Stonjourner',
  952: 'Basculegion',
  958: 'Meowscarada',
  981: 'Squawkabilly',
  991: 'Kilowattrel',
  997: 'Brambleghast',
  1032: 'Dudunsparce',
  1036: 'Furioseta',
  1037: 'Melenaleteo',
  1042: 'Ferropalmas',
  1043: 'Ferrocuello',
  1044: 'Ferropolilla',
  1056: 'Ferrovaliente',
  1060: 'Ferroverdor',
  1062: 'Poltchageist',
  1066: 'Fezandipiti',
  1071: 'Electrofuria',
};

const PARADOX_SLUGS = {
  flamariete: 'gougingfire',
  electrofuria: 'ragingbolt',
  ferromole: 'ironboulder',
  ferrotesta: 'ironcrown',
  colmilargo: 'greattusk',
  colagrito: 'screamtail',
  furiasaltor: 'brutebonnet',
  melenaleteo: 'fluttermane',
  reptalada: 'slitherwing',
  pelarena: 'sandyshocks',
  ferrodada: 'irontreads',
  ferrosaco: 'ironbundle',
  ferropalmas: 'ironhands',
  ferrocuello: 'ironjugulis',
  ferropolilla: 'ironmoth',
  ferropuas: 'ironthorns',
  ferrovaliente: 'ironvaliant',
  bramaluna: 'roaringmoon',
  ondulagua: 'walkingwake',
  ferroverdor: 'ironleaves',
};

const LEGENDARY_AND_MYTHICAL_NAMES = new Set([
  // Gen 1
  'articuno', 'zapdos', 'moltres', 'mewtwo', 'mew',
  // Gen 2
  'raikou', 'entei', 'suicune', 'lugia', 'ho-oh', 'celebi',
  // Gen 3
  'regirock', 'regice', 'registeel', 'latias', 'latios', 'kyogre', 'groudon', 'rayquaza', 'jirachi', 'deoxys',
  // Gen 4
  'uxie', 'mesprit', 'azelf', 'dialga', 'palkia', 'heatran', 'regigigas', 'giratina', 'cresselia', 'phione', 'manaphy', 'darkrai', 'shaymin', 'arceus',
  // Gen 5
  'victini', 'cobalion', 'terrakion', 'virizion', 'tornadus', 'thundurus', 'reshiram', 'zekrom', 'landorus', 'kyurem', 'keldeo', 'meloetta', 'genesect',
  // Gen 6
  'xerneas', 'yveltal', 'zygarde', 'diancie', 'hoopa', 'volcanion',
  // Gen 7
  'código cero', 'silvally', 'tapu koko', 'tapu lele', 'tapu bulu', 'tapu fini', 'cosmog', 'cosmoem', 'solgaleo', 'lunala', 'necrozma', 'magearna', 'marshadow', 'zeraora', 'meltan', 'melmetal',
  // Gen 8
  'zacian', 'zamazenta', 'eternatus', 'kubfu', 'urshifu', 'zarude', 'regieleki', 'regidrago', 'glastrier', 'spectrier', 'calyrex', 'enamorus',
  // Gen 9
  'wo-chien', 'chien-pao', 'ting-lu', 'chi-yu', 'koraidon', 'miraidon', 'okidogi', 'munkidori', 'fezandipiti', 'ogerpon', 'terapagos', 'pecharunt',
]);

function normalizeNameKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSlug(name, slug) {
  if (slug && typeof slug === 'string' && slug.trim().length > 0) {
    return slug.trim().toLowerCase();
  }
  const clean = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return PARADOX_SLUGS[clean] || clean;
}

function parseOrganicLevel(node) {
  const method = (node.method || '').trim();
  const methodType = (node.method_type || '').trim().toLowerCase();

  // Extract explicit numeric level if present (e.g., "Nivel 16", "Nivel 20 (Espacio libre...)")
  const lvlMatch = method.match(/nivel\s+(\d+)/i);
  if (lvlMatch) {
    const parsed = Number.parseInt(lvlMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 100) {
      return parsed;
    }
  }

  if (methodType === 'friendship') return 28;
  if (methodType === 'beauty') return 30;
  if (methodType === 'move') return 32;
  if (methodType === 'item') {
    const lower = method.toLowerCase();
    if (lower.includes('piedra')) return 30;
    return 36;
  }
  if (methodType === 'special') return 36;
  return 32;
}

function computeBestNatures(id, stats, overrides) {
  const key = String(id);
  if (overrides[key] && Array.isArray(overrides[key]) && overrides[key].length > 0) {
    return overrides[key];
  }

  const { hp, atk, def, spa, spd, spe } = stats;
  const maxOffense = Math.max(atk, spa);
  const maxDefense = Math.max(def, spd);

  // Pure defensive / wall profile
  if (maxOffense < 75 && (hp >= 90 || maxDefense >= 95)) {
    if (def >= spd) {
      return atk >= spa ? ['Agitada', 'Cauta'] : ['Osada', 'Serena'];
    }
    return atk >= spa ? ['Cauta', 'Agitada'] : ['Serena', 'Osada'];
  }

  // Physical attacker
  if (atk >= spa + 10) {
    if (spe >= 80) return ['Alegre', 'Firme'];
    if (spe <= 50) return ['Firme', 'Audaz'];
    return ['Firme', 'Alegre'];
  }

  // Special attacker
  if (spa >= atk + 10) {
    if (spe >= 80) return ['Miedosa', 'Modesta'];
    if (spe <= 50) return ['Modesta', 'Mansa'];
    return ['Modesta', 'Miedosa'];
  }

  // Mixed / balanced stats
  if (spe >= 85) {
    return atk >= spa ? ['Alegre', 'Ingenua'] : ['Miedosa', 'Activa'];
  }
  return atk >= spa ? ['Firme', 'Alegre'] : ['Modesta', 'Miedosa'];
}

function computeBestAbilities(id, abilities, tiers, hiddenAbilities) {
  if (!abilities || abilities.length === 0) return [];
  if (abilities.length === 1) return [abilities[0]];

  let maxScore = -Infinity;
  const scored = abilities.map((ab) => {
    const score = typeof tiers[ab] === 'number' ? tiers[ab] : 2;
    if (score > maxScore) maxScore = score;
    return { ab, score };
  });

  // Garantiza estrictamente 1 única habilidad ★ por especie:
  // 1) Mayor tier en ability-tiers.json
  // 2) En empate, prioriza la Habilidad Oculta oficial (scripts/hidden-abilities.json)
  // 3) Si ninguna es oculta, desempate determinista por último slot (slot 2)
  const best = scored.filter((s) => s.score === maxScore).map((s) => s.ab);
  if (best.length === 1) return [best[0]];

  const officialHidden = hiddenAbilities[String(id)];
  if (officialHidden && best.includes(officialHidden)) {
    return [officialHidden];
  }

  return [best[best.length - 1]];
}

function computeGrowthTier({ isLegendary, isDitto, types, stats, isFinalStage, hasEvolutions }) {
  if (isLegendary) return 'legendary';
  if (isDitto) return 'special';
  if (types.includes('Bicho') && stats.total <= 450) return 'fast';
  if (stats.total >= 580) return 'slow';
  if (stats.total <= 330 && hasEvolutions) return 'fast';
  if (isFinalStage && stats.total >= 520) return 'slow';
  return 'normal';
}

function main() {
  if (!fs.existsSync(DEFAULT_CHIRLGOLD_PATH)) {
    throw new Error(`No se encontró el fichero fuente de ChirlGold en: ${DEFAULT_CHIRLGOLD_PATH}`);
  }

  const regionalMap = JSON.parse(fs.readFileSync(REGIONAL_MAP_PATH, 'utf8'));
  const abilityTiers = JSON.parse(fs.readFileSync(ABILITY_TIERS_PATH, 'utf8')).tiers;
  const hiddenAbilities = fs.existsSync(HIDDEN_ABILITIES_PATH)
    ? JSON.parse(fs.readFileSync(HIDDEN_ABILITIES_PATH, 'utf8')).hiddenAbilities || {}
    : {};
  const natureOverrides = JSON.parse(fs.readFileSync(NATURE_OVERRIDES_PATH, 'utf8')).overrides;

  const rawCode = fs.readFileSync(DEFAULT_CHIRLGOLD_PATH, 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(rawCode, ctx);

  const chirlData = ctx.window.CHIRLGOLD_DATA;
  if (!chirlData || !Array.isArray(chirlData.pokemon)) {
    throw new Error('CHIRLGOLD_DATA.pokemon no encontrado en data.js');
  }

  // Ensure every non-numeric rawId has a frozen numeric ID >= 10000
  let nextRegionalId = Math.max(9999, ...Object.values(regionalMap)) + 1;
  let regionalMapDirty = false;

  const resolveNumericId = (rawId) => {
    if (typeof rawId === 'number' && Number.isInteger(rawId)) {
      return rawId;
    }
    const key = String(rawId);
    if (typeof regionalMap[key] !== 'number') {
      regionalMap[key] = nextRegionalId++;
      regionalMapDirty = true;
    }
    return regionalMap[key];
  };

  // First pass: map all raw IDs to numeric IDs so we can verify every target exists
  const validNumericIds = new Set();
  for (const mon of chirlData.pokemon) {
    const numId = resolveNumericId(mon.id);
    if (!EXCLUDED_IDS.has(numId)) {
      validNumericIds.add(numId);
    }
  }

  if (regionalMapDirty) {
    fs.writeFileSync(REGIONAL_MAP_PATH, JSON.stringify(regionalMap, null, 2) + '\n', 'utf8');
    console.log('Updated scripts/regional-id-map.json with newly discovered regional IDs.');
  }

  // Helper to locate a node inside a family_tree and also know the tree's root ID
  function findInTree(nodes, targetNumericId, rootNumericId) {
    for (const node of nodes || []) {
      const nodeId = resolveNumericId(node.id);
      const currentRoot = rootNumericId ?? nodeId;
      if (nodeId === targetNumericId) {
        return { node, rootId: currentRoot };
      }
      const found = findInTree(node.evolves_to, targetNumericId, currentRoot);
      if (found) return found;
    }
    return null;
  }

  const speciesList = [];
  const seenIds = new Set();

  for (const mon of chirlData.pokemon) {
    const id = resolveNumericId(mon.id);
    if (EXCLUDED_IDS.has(id)) {
      continue;
    }
    if (seenIds.has(id)) {
      throw new Error(`ID numérico duplicado detectado: ${id} (${mon.name})`);
    }
    seenIds.add(id);

    const rawId = String(mon.id);
    const isRegionalForm = typeof mon.id !== 'number';
    const name = NAME_OVERRIDES[id] || String(mon.name || '').trim();
    const slug = SLUG_OVERRIDES[id] || normalizeSlug(name, mon.slug);

    const types = (mon.types || []).filter((t) => VALID_TYPES.has(t));
    if (types.length === 0 || types.length > 2) {
      throw new Error(`Tipos inválidos para #${id} ${name}: ${JSON.stringify(mon.types)}`);
    }

    const stats = {
      hp: Number(mon.stats?.hp ?? 50),
      atk: Number(mon.stats?.atk ?? 50),
      def: Number(mon.stats?.def ?? 50),
      spa: Number(mon.stats?.spa ?? 50),
      spd: Number(mon.stats?.spd ?? 50),
      spe: Number(mon.stats?.spe ?? 50),
      total: Number(mon.stats?.total ?? 300),
    };

    const abilities = [...new Set((mon.abilities || []).map((a) => String(a).trim()).filter((a) => a && a !== '-'))];

    // Resolve evolutionary tree
    let baseStageId = id;
    const evolvesTo = [];

    if (Array.isArray(mon.family_tree) && mon.family_tree.length > 0) {
      const match = findInTree(mon.family_tree, id, null);
      if (match) {
        baseStageId = validNumericIds.has(match.rootId) ? match.rootId : id;
        const directChildren = match.node.evolves_to || [];
        const seenChildIds = new Set();
        for (const child of directChildren) {
          const childId = resolveNumericId(child.id);
          if (!validNumericIds.has(childId) || seenChildIds.has(childId) || childId === id) {
            continue;
          }
          seenChildIds.add(childId);
          evolvesTo.push({
            id: childId,
            level: parseOrganicLevel(child),
            originalCondition: String(child.method || 'Nivel').trim(),
          });
        }
      }
    }

    const isBranchedEvolution = evolvesTo.length > 1;
    const isFinalStage = evolvesTo.length === 0;
    const isDitto = id === 132;
    const isLegendary = LEGENDARY_AND_MYTHICAL_NAMES.has(normalizeNameKey(name));
    const hasGender = !isDitto; // Alternativa A: 50/50 para todos salvo Ditto
    const bestNatures = computeBestNatures(id, stats, natureOverrides);
    const bestAbilities = computeBestAbilities(id, abilities, abilityTiers, hiddenAbilities);
    const growthTier = computeGrowthTier({
      isLegendary,
      isDitto,
      types,
      stats,
      isFinalStage,
      hasEvolutions: evolvesTo.length > 0,
    });

    speciesList.push({
      id,
      rawId,
      isRegionalForm,
      name,
      slug,
      types,
      stats,
      abilities,
      evolvesTo,
      isBranchedEvolution,
      baseStageId,
      isFinalStage,
      isLegendary,
      isDitto,
      hasGender,
      bestNatures,
      bestAbilities,
      growthTier,
    });
  }

  speciesList.sort((a, b) => a.id - b.id);

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(speciesList, null, 2) + '\n', 'utf8');

  const regionalCount = speciesList.filter((s) => s.isRegionalForm).length;
  const branchedCount = speciesList.filter((s) => s.isBranchedEvolution).length;
  const finalCount = speciesList.filter((s) => s.isFinalStage).length;
  const legendaryCount = speciesList.filter((s) => s.isLegendary).length;

  console.log(`Extracted ${speciesList.length} species to src/data/species.json`);
  console.log(`  - Regional forms (ID >= 10000): ${regionalCount}`);
  console.log(`  - Branched evolutions: ${branchedCount}`);
  console.log(`  - Final stages: ${finalCount}`);
  console.log(`  - Legendaries/Mythicals: ${legendaryCount}`);
}

main();
