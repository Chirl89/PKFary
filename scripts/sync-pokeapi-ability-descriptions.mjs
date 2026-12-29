import fs from 'node:fs';
import path from 'node:path';

const SPECIES_PATH = path.resolve('src/data/species.json');
const OUTPUT_PATH = path.resolve('src/data/abilityDescriptions.json');
const POKEAPI_CSV_BASE =
  'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

/** Parser RFC-4180 completo que soporta campos entrecomillados con saltos de línea y comas. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...dataRows] = rows;
  return dataRows.map((cols) => {
    const obj = {};
    for (let j = 0; j < header.length; j += 1) {
      obj[header[j]] = cols[j] ?? '';
    }
    return obj;
  });
}

async function fetchCsv(filename) {
  const res = await fetch(`${POKEAPI_CSV_BASE}/${filename}`);
  if (!res.ok) {
    throw new Error(`Error descargando ${filename}: HTTP ${res.status}`);
  }
  return parseCsv(await res.text());
}

function cleanFlavorText(raw) {
  return raw.replace(/\s+/g, ' ').trim();
}

async function main() {
  const species = JSON.parse(fs.readFileSync(SPECIES_PATH, 'utf8'));
  const neededAbilities = new Set();
  for (const sp of species) {
    for (const ab of sp.abilities) {
      neededAbilities.add(ab);
    }
  }

  const [abilityNames, abilityFlavor] = await Promise.all([
    fetchCsv('ability_names.csv'),
    fetchCsv('ability_flavor_text.csv'),
  ]);

  // local_language_id === '7' -> Español (ES España)
  const abilityIdByEsName = new Map();
  for (const row of abilityNames) {
    if (row.local_language_id === '7') {
      abilityIdByEsName.set(row.name.trim(), row.ability_id);
    }
  }

  // Elegimos la descripción más reciente (mayor version_group_id) en Español (language_id === '7')
  const bestFlavorByAbilityId = new Map();
  for (const row of abilityFlavor) {
    if (row.language_id !== '7') continue;
    const vgId = Number(row.version_group_id);
    const cleaned = cleanFlavorText(row.flavor_text);
    if (!cleaned) continue;
    const prev = bestFlavorByAbilityId.get(row.ability_id);
    if (!prev || vgId >= prev.vgId) {
      bestFlavorByAbilityId.set(row.ability_id, { vgId, text: cleaned });
    }
  }

  const output = {};
  const missing = [];
  const sortedNames = Array.from(neededAbilities).sort((a, b) => a.localeCompare(b, 'es'));

  for (const name of sortedNames) {
    const id = abilityIdByEsName.get(name);
    const flavor = id ? bestFlavorByAbilityId.get(id)?.text : undefined;
    if (!flavor) {
      missing.push(name);
    } else {
      output[name] = flavor;
    }
  }

  if (missing.length > 0) {
    console.error(`Faltan descripciones ES para ${missing.length} habilidades:`, missing);
    process.exit(1);
  }

  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(
    `OK: ${Object.keys(output).length}/${neededAbilities.size} descripciones oficiales ES guardadas en ${path.relative(process.cwd(), OUTPUT_PATH)}.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
