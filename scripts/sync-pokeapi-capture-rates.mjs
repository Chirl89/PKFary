import fs from 'node:fs';
import path from 'node:path';

const SPECIES_PATH = path.resolve('src/data/species.json');
const POKEAPI_CSV_BASE =
  'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

const REGIONAL_POKEAPI_IDENTIFIER_BY_ID = {
  10000: 'raichu-alola',
  10001: 'sandshrew-alola',
  10002: 'sandslash-alola',
  10003: 'vulpix-alola',
  10004: 'ninetales-alola',
  10005: 'growlithe-hisui',
  10006: 'arcanine-hisui',
  10007: 'geodude-alola',
  10008: 'graveler-alola',
  10009: 'golem-alola',
  10010: 'slowpoke-galar',
  10011: 'voltorb-hisui',
  10012: 'electrode-hisui',
  10013: 'exeggutor-alola',
  10014: 'marowak-alola',
  10015: 'weezing-galar',
  10016: 'typhlosion-hisui',
  10017: 'qwilfish-hisui',
  10018: 'samurott-hisui',
  10019: 'lilligant-hisui',
  10020: 'basculin-white-striped',
  10021: 'zorua-hisui',
  10022: 'zoroark-hisui',
  10023: 'braviary-hisui',
  10024: 'sliggoo-hisui',
  10025: 'goodra-hisui',
  10026: 'decidueye-hisui',
};

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

async function fetchCsv(filename) {
  const url = `${POKEAPI_CSV_BASE}/${filename}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Error fetching ${url}: HTTP ${response.status}`);
  }
  const text = await response.text();
  const lines = text.trim().split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row = {};
    for (let i = 0; i < headers.length; i += 1) {
      row[headers[i]] = cols[i] ?? '';
    }
    return row;
  });
}

async function main() {
  const speciesList = JSON.parse(fs.readFileSync(SPECIES_PATH, 'utf8'));
  console.log('Descargando pokemon.csv y pokemon_species.csv de PokéAPI...');
  const [pokemonRows, pokemonSpeciesRows] = await Promise.all([
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_species.csv'),
  ]);

  const speciesById = new Map();
  const speciesByNormIdent = new Map();
  for (const row of pokemonSpeciesRows) {
    speciesById.set(Number(row.id), row);
    speciesByNormIdent.set(normalizeKey(row.identifier), row);
  }

  const pokemonByExactIdent = new Map();
  const pokemonByNormIdent = new Map();
  const defaultPokemonBySpeciesId = new Map();
  for (const row of pokemonRows) {
    pokemonByExactIdent.set(row.identifier.toLowerCase(), row);
    const norm = normalizeKey(row.identifier);
    if (!pokemonByNormIdent.has(norm) || row.is_default === '1') {
      pokemonByNormIdent.set(norm, row);
    }
    if (row.is_default === '1') {
      defaultPokemonBySpeciesId.set(Number(row.species_id), row);
    }
  }

  const unresolved = [];
  const updated = speciesList.map((sp) => {
    let pokeRow = null;
    if (sp.isRegionalForm) {
      const targetIdent = REGIONAL_POKEAPI_IDENTIFIER_BY_ID[sp.id];
      if (targetIdent) {
        pokeRow = pokemonByExactIdent.get(targetIdent) || null;
      }
    } else {
      const slugNorm = normalizeKey(sp.slug);
      const spRowBySlug = speciesByNormIdent.get(slugNorm);
      if (spRowBySlug) {
        pokeRow = defaultPokemonBySpeciesId.get(Number(spRowBySlug.id)) || null;
      }
      if (!pokeRow) {
        pokeRow =
          pokemonByExactIdent.get(String(sp.slug || '').toLowerCase()) ||
          pokemonByNormIdent.get(slugNorm) ||
          null;
      }
      if (!pokeRow) {
        const expectedNational = sp.id >= 544 ? sp.id - 50 : sp.id;
        pokeRow = defaultPokemonBySpeciesId.get(expectedNational) || null;
      }
    }

    const spRow = pokeRow ? speciesById.get(Number(pokeRow.species_id)) : null;
    const rawRate = spRow ? Number(spRow.capture_rate) : NaN;
    if (!Number.isFinite(rawRate) || rawRate <= 0) {
      unresolved.push(`${sp.id}:${sp.name} (${sp.slug})`);
      return { ...sp, captureRate: sp.isLegendary ? 3 : 45 };
    }

    return {
      ...sp,
      captureRate: Math.max(3, Math.min(255, Math.round(rawRate))),
    };
  });

  if (unresolved.length > 0) {
    console.warn(`No resueltos (${unresolved.length}):`, unresolved.slice(0, 20));
    process.exitCode = 1;
    return;
  }

  fs.writeFileSync(SPECIES_PATH, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');

  const samples = [10, 16, 25, 1, 63, 113, 132, 147, 150, 151, 10001]
    .map((id) => updated.find((s) => s.id === id))
    .filter(Boolean)
    .map((s) => `${s.name}(#${s.id})=${s.captureRate}`);
  console.log(`Actualizadas ${updated.length}/${updated.length} especies con captureRate oficial.`);
  console.log('Muestras:', samples.join(', '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
