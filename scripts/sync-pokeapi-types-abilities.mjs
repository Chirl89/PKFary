import fs from 'node:fs';
import path from 'node:path';

const SPECIES_PATH = path.resolve('src/data/species.json');
const POKEAPI_CSV_BASE =
  'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

const DRY_RUN = process.argv.includes('--dry-run');

// Mapeo oficial PokéAPI type_id -> PokemonType en español (WikiDex ES / PKFary)
const TYPE_ES_BY_ID = {
  '1': 'Normal',
  '2': 'Lucha',
  '3': 'Volador',
  '4': 'Veneno',
  '5': 'Tierra',
  '6': 'Roca',
  '7': 'Bicho',
  '8': 'Fantasma',
  '9': 'Acero',
  '10': 'Fuego',
  '11': 'Agua',
  '12': 'Planta',
  '13': 'Eléctrico',
  '14': 'Psíquico',
  '15': 'Hielo',
  '16': 'Dragón',
  '17': 'Siniestro',
  '18': 'Hada',
};

// Mapeo explícito de las 27 formas regionales congeladas (10000..10026) -> identifier en pokemon.csv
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

// Fallback auditado WikiDex ES únicamente si alguna habilidad de Gen 9 DLC faltase en ability_names.csv (language_id=7)
const WIKIDEX_ABILITY_ES_FALLBACK = {};

// Aliases ChirlGold (abreviados NDS) -> nombre oficial ES para conservar bestAbilities temporalmente hasta Paso 72
const ABILITY_ALIASES = {
  'elec. estatica': 'electricidad estatica',
  'absorbe elec': 'absorbe electricidad',
  'absorbe elec.': 'absorbe electricidad',
  'armad. batalla': 'armadura batalla',
  'ritmo propio': 'propio ritmo',
  insonorizacion: 'insonorizar',
  ojocompuesto: 'ojo compuesto',
  cuerpollama: 'cuerpo llama',
  gula: 'glotoneria',
};

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeAbilityKey(name) {
  const clean = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return ABILITY_ALIASES[clean] || clean;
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

  console.log('Descargando CSV oficiales de PokéAPI...');
  const [
    pokemonRows,
    pokemonSpeciesRows,
    pokemonTypeRows,
    pokemonAbilityRows,
    abilitiesRows,
    abilityNameRows,
    typeNameRows,
  ] = await Promise.all([
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_species.csv'),
    fetchCsv('pokemon_types.csv'),
    fetchCsv('pokemon_abilities.csv'),
    fetchCsv('abilities.csv'),
    fetchCsv('ability_names.csv'),
    fetchCsv('type_names.csv'),
  ]);

  // Verificación cruzada de los 18 tipos oficiales ES en PokéAPI
  for (const row of typeNameRows) {
    if (row.local_language_id === '7' && TYPE_ES_BY_ID[row.type_id]) {
      if (TYPE_ES_BY_ID[row.type_id] !== row.name) {
        throw new Error(
          `Discrepancia en type_id=${row.type_id}: esperado '${TYPE_ES_BY_ID[row.type_id]}', PokéAPI '${row.name}'`,
        );
      }
    }
  }

  // Índices de habilidades (ES = local_language_id '7', EN = '9')
  const abilityIdentifierById = new Map();
  for (const row of abilitiesRows) {
    abilityIdentifierById.set(row.id, row.identifier);
  }

  const abilityEsById = new Map();
  for (const row of abilityNameRows) {
    if (row.local_language_id === '7' && row.name.trim()) {
      abilityEsById.set(row.ability_id, row.name.trim());
    }
  }

  // Tipos por pokemon_id ordenados por slot
  const typesByPokemonId = new Map();
  for (const row of pokemonTypeRows) {
    const list = typesByPokemonId.get(row.pokemon_id) || [];
    list.push({ slot: Number(row.slot), typeId: row.type_id });
    typesByPokemonId.set(row.pokemon_id, list);
  }
  for (const list of typesByPokemonId.values()) {
    list.sort((a, b) => a.slot - b.slot);
  }

  // Habilidades por pokemon_id ordenadas por slot (1, 2, 3 oculta)
  const abilitiesByPokemonId = new Map();
  for (const row of pokemonAbilityRows) {
    const list = abilitiesByPokemonId.get(row.pokemon_id) || [];
    list.push({
      slot: Number(row.slot),
      abilityId: row.ability_id,
      isHidden: row.is_hidden === '1',
    });
    abilitiesByPokemonId.set(row.pokemon_id, list);
  }
  for (const list of abilitiesByPokemonId.values()) {
    list.sort((a, b) => a.slot - b.slot);
  }

  // Índices de especies y pokemon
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
  const missingSpanishAbilities = new Map();
  const typeChanges = [];
  const abilityChanges = [];
  let crossCheckWarnings = 0;

  const updatedList = speciesList.map((sp) => {
    let pokeRow = null;

    if (sp.isRegionalForm) {
      const targetIdent = REGIONAL_POKEAPI_IDENTIFIER_BY_ID[sp.id];
      if (targetIdent) {
        pokeRow = pokemonByExactIdent.get(targetIdent) || null;
      }
    } else {
      const slugNorm = normalizeKey(sp.slug);
      // 1) Coincidencia directa por pokemon_species.identifier -> pokemon default
      const spRowBySlug = speciesByNormIdent.get(slugNorm);
      if (spRowBySlug) {
        pokeRow = defaultPokemonBySpeciesId.get(Number(spRowBySlug.id)) || null;
      }
      // 2) Coincidencia exacta o normalizada en pokemon.csv
      if (!pokeRow) {
        pokeRow =
          pokemonByExactIdent.get(String(sp.slug || '').toLowerCase()) ||
          pokemonByNormIdent.get(slugNorm) ||
          null;
      }
      // 3) Fallback por National Dex ID (1..493 o id-50 para >= 544)
      if (!pokeRow) {
        const natId = sp.id <= 493 ? sp.id : sp.id - 50;
        pokeRow = defaultPokemonBySpeciesId.get(natId) || null;
      }

      // Verificación cruzada del National Dex ID esperado
      if (pokeRow) {
        const expectedNatId = sp.id <= 493 ? sp.id : sp.id - 50;
        if (Number(pokeRow.species_id) !== expectedNatId) {
          crossCheckWarnings += 1;
          console.warn(
            `[WARN] ID #${sp.id} (${sp.name}, slug=${sp.slug}) resolvió a PokéAPI species_id=${pokeRow.species_id} (${pokeRow.identifier}) en lugar de ${expectedNatId}`,
          );
        }
      }
    }

    if (!pokeRow) {
      unresolved.push({ id: sp.id, name: sp.name, slug: sp.slug, isRegionalForm: sp.isRegionalForm });
      return sp;
    }

    const rawTypes = typesByPokemonId.get(pokeRow.id) || [];
    const newTypes = rawTypes
      .map((t) => TYPE_ES_BY_ID[t.typeId])
      .filter(Boolean);

    if (newTypes.length < 1 || newTypes.length > 2) {
      throw new Error(`Tipos inválidos para #${sp.id} ${sp.name} (${pokeRow.identifier}): ${JSON.stringify(newTypes)}`);
    }

    const rawAbilities = abilitiesByPokemonId.get(pokeRow.id) || [];
    const newAbilities = [];
    let hiddenAbilityEs = null;

    for (const ab of rawAbilities) {
      const ident = abilityIdentifierById.get(ab.abilityId) || ab.abilityId;
      const nameEs = abilityEsById.get(ab.abilityId) || WIKIDEX_ABILITY_ES_FALLBACK[ident] || null;
      if (!nameEs) {
        missingSpanishAbilities.set(ab.abilityId, ident);
        continue;
      }
      if (!newAbilities.includes(nameEs)) {
        newAbilities.push(nameEs);
      }
      if (ab.isHidden) {
        hiddenAbilityEs = nameEs;
      }
    }

    if (newAbilities.length < 1 || newAbilities.length > 3) {
      if (missingSpanishAbilities.size === 0) {
        throw new Error(
          `Habilidades inválidas para #${sp.id} ${sp.name} (${pokeRow.identifier}): ${JSON.stringify(newAbilities)}`,
        );
      }
    }

    // Saneamiento temporal de bestAbilities hasta su retirada en Paso 72.0
    const oldBestKeys = new Set((sp.bestAbilities || []).map(normalizeAbilityKey));
    let newBestAbilities = newAbilities.filter((ab) => oldBestKeys.has(normalizeAbilityKey(ab)));
    if (newBestAbilities.length === 0 && newAbilities.length > 0) {
      newBestAbilities = [hiddenAbilityEs || newAbilities[0]];
    }

    const prevTypesStr = sp.types.join('/');
    const nextTypesStr = newTypes.join('/');
    if (prevTypesStr !== nextTypesStr) {
      typeChanges.push({
        id: sp.id,
        name: sp.name,
        before: prevTypesStr,
        after: nextTypesStr,
      });
    }

    const prevAbStr = sp.abilities.join(', ');
    const nextAbStr = newAbilities.join(', ');
    if (prevAbStr !== nextAbStr) {
      abilityChanges.push({
        id: sp.id,
        name: sp.name,
        before: prevAbStr,
        after: nextAbStr,
      });
    }

    return {
      ...sp,
      types: newTypes,
      abilities: newAbilities,
      bestAbilities: newBestAbilities,
    };
  });

  if (unresolved.length > 0) {
    console.error(`ERROR: ${unresolved.length} especies sin resolver en PokéAPI:`);
    console.error(JSON.stringify(unresolved, null, 2));
    process.exit(1);
  }

  if (missingSpanishAbilities.size > 0) {
    console.error(`ERROR: ${missingSpanishAbilities.size} habilidades sin nombre en español (local_language_id=7):`);
    for (const [id, ident] of missingSpanishAbilities.entries()) {
      console.error(`  - ability_id=${id}: ${ident}`);
    }
    process.exit(1);
  }

  console.log(`\nResolución PokéAPI: ${updatedList.length}/${speciesList.length} especies (0 errores, ${crossCheckWarnings} avisos de cruce).`);
  console.log(`Especies con cambio de tipos: ${typeChanges.length}`);
  console.log(`Especies con cambio de habilidades: ${abilityChanges.length}`);

  if (typeChanges.length > 0) {
    console.log('\nMuestra de cambios de tipos (primeros 20):');
    for (const c of typeChanges.slice(0, 20)) {
      console.log(`  #${c.id} ${c.name}: ${c.before} -> ${c.after}`);
    }
  }

  if (abilityChanges.length > 0) {
    console.log('\nMuestra de cambios de habilidades (primeros 15):');
    for (const c of abilityChanges.slice(0, 15)) {
      console.log(`  #${c.id} ${c.name}: [${c.before}] -> [${c.after}]`);
    }
  }

  if (DRY_RUN) {
    console.log('\n[--dry-run] No se modificó src/data/species.json.');
    return;
  }

  fs.writeFileSync(SPECIES_PATH, JSON.stringify(updatedList, null, 2) + '\n', 'utf8');
  console.log(`\nGuardado ${SPECIES_PATH} correctamente.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
