import fs from 'node:fs';
import path from 'node:path';

const SPECIES_PATH = path.resolve('src/data/species.json');
const OUTPUT_PATH = path.resolve('scripts/hidden-abilities.json');
const POKEAPI_CSV_BASE =
  'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

// Normaliza nombres de habilidades en español (PokeAPI vs abreviaturas NDS de ChirlGold)
const ABILITY_ALIASES = {
  'electricidad estatica': 'elec. estatica',
  'elec. estatica': 'elec. estatica',
  'absorbe electricidad': 'absorbe elec',
  'absorbe elec': 'absorbe elec',
  'armadura batalla': 'armad. batalla',
  'armad. batalla': 'armad. batalla',
  'propio ritmo': 'ritmo propio',
  'ritmo propio': 'ritmo propio',
  insonorizar: 'insonorizacion',
  insonorizacion: 'insonorizacion',
  'ojo compuesto': 'ojo compuesto',
  ojocompuesto: 'ojo compuesto',
  'cuerpo llama': 'cuerpo llama',
  cuerpollama: 'cuerpo llama',
  'punto toxico': 'punto toxico',
  'velo arena': 'velo arena',
  'manto niveo': 'manto niveo',
  glotoneria: 'gula',
  gula: 'gula',
};

function normalizeAbilityKey(name) {
  const clean = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return ABILITY_ALIASES[clean] || clean;
}

function normalizePokemonKey(slug) {
  return String(slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function fetchCsv(filename) {
  const url = `${POKEAPI_CSV_BASE}/${filename}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Error fetching ${url}: HTTP ${response.status}`);
  }
  const text = await response.text();
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row = {};
    for (let i = 0; i < headers.length; i += 1) {
      row[headers[i]] = cols[i] ?? '';
    }
    return row;
  });
}

async function main() {
  const speciesList = JSON.parse(fs.readFileSync(SPECIES_PATH, 'utf8'));

  const [pokemonRows, pokemonAbilityRows, abilityNameRows] = await Promise.all([
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_abilities.csv'),
    fetchCsv('ability_names.csv'),
  ]);

  // language_id === '7' is Spanish (es) in PokeAPI
  const abilityEsById = new Map();
  for (const row of abilityNameRows) {
    if (row.local_language_id === '7') {
      abilityEsById.set(row.ability_id, row.name);
    }
  }

  const hiddenAbilityIdByPokemonId = new Map();
  for (const row of pokemonAbilityRows) {
    if (row.is_hidden === '1') {
      hiddenAbilityIdByPokemonId.set(row.pokemon_id, row.ability_id);
    }
  }

  const byExactSlug = new Map();
  const byNormalizedSlug = new Map();
  const bySpeciesIdDefault = new Map();

  for (const mon of pokemonRows) {
    const hiddenAbId = hiddenAbilityIdByPokemonId.get(mon.id);
    if (!hiddenAbId) continue;
    const abEs = abilityEsById.get(hiddenAbId);
    if (!abEs) continue;

    const slug = mon.identifier.toLowerCase();
    const isDefault = mon.is_default === '1';

    byExactSlug.set(slug, abEs);
    const normKey = normalizePokemonKey(slug);
    if (!byNormalizedSlug.has(normKey) || isDefault) {
      byNormalizedSlug.set(normKey, abEs);
    }
    if (isDefault) {
      bySpeciesIdDefault.set(Number(mon.species_id), abEs);
    }
  }

  const hiddenById = {};
  let matchedInChirlGold = 0;
  let foundInPokeApi = 0;

  for (const sp of speciesList) {
    const slugLower = String(sp.slug || '').toLowerCase();
    const normSlug = normalizePokemonKey(slugLower);

    let officialHidden =
      byExactSlug.get(slugLower) ||
      byExactSlug.get(slugLower.replace('whitestriped', 'white-striped')) ||
      byNormalizedSlug.get(normSlug) ||
      null;

    // Fallback for Gen 1-4 non-regional IDs (ChirlGold IDs 1..493 match National Dex 1..493)
    if (!officialHidden && !sp.isRegionalForm && sp.id <= 493) {
      officialHidden = bySpeciesIdDefault.get(sp.id) || null;
    }

    if (!officialHidden) continue;
    foundInPokeApi += 1;

    const targetKey = normalizeAbilityKey(officialHidden);
    const matchedChirlAbility = sp.abilities.find(
      (ab) => normalizeAbilityKey(ab) === targetKey,
    );

    if (matchedChirlAbility) {
      hiddenById[String(sp.id)] = matchedChirlAbility;
      matchedInChirlGold += 1;
    }
  }

  const payload = {
    _comment:
      'Mapa congelado de Habilidades Ocultas oficiales (PokeAPI ES) presentes en el catálogo de ChirlGold. Usado como desempate determinista en extract-chirlgold.mjs.',
    hiddenAbilities: hiddenById,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Saved ${OUTPUT_PATH}: ${foundInPokeApi} species with official HA in PokeAPI, ${matchedInChirlGold} matched in ChirlGold abilities.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
