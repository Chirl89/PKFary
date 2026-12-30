import fs from 'node:fs';
import path from 'node:path';

const SPECIES_PATH = path.resolve('src/data/species.json');
const MOVES_OUT_PATH = path.resolve('src/data/moves.json');
const LEARNSETS_OUT_PATH = path.resolve('src/data/learnsets.json');
const POKEAPI_CSV_BASE =
  'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';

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

const AILMENT_BY_ID = {
  '1': 'paralysis',
  '2': 'sleep',
  '3': 'freeze',
  '4': 'burn',
  '5': 'poison',
  '6': 'confusion',
};

const STAT_BY_ID = {
  '2': 'atk',
  '3': 'def',
  '4': 'spa',
  '5': 'spd',
  '6': 'spe',
};

const HEAL_SLUGS = new Set([
  'rest',
  'synthesis',
  'morning-sun',
  'moonlight',
  'recover',
  'roost',
  'soft-boiled',
  'slack-off',
  'milk-drink',
  'shore-up',
  'strength-sap',
  'wish',
  'aqua-ring',
  'ingrain',
  'heal-order',
  'life-dew',
  'lunar-blessing',
  'jungle-healing',
  'floral-healing',
  'revival-blessing',
]);

const BAD_POISON_SLUGS = new Set(['toxic', 'poison-fang', 'malignant-chain']);

const AOE_REGEX =
  /pulse|wave|quake|surf|discharge|explosion|self-destruct|eruption|magnitude|bulldoze|gleam|blizzard|hurricane|twister|whirlpool|roar|voice|scream|boom|shock|nova|storm|lava-plume|muddy-water|origin-pulse|precipice-blades|astral-barrage|glacial-lance|make-it-rain|springtide|bleakwind|wildbolt|sandsear/;

const BEAM_REGEX =
  /beam|ray|cannon|pump|laser|thunder$|solar|hyper|blast|jet|stream|spout|flamethrower|overheat|draco-meteor|frenzy-plant|hydro-cannon|blast-burn|eternabeam|electro-drift|tera-starstorm/;

const RANGED_PHYSICAL_REGEX =
  /rock|stone|shot|throw|seed|dart|arrow|ball|bomb|bullet|barrage|icicle|needle|spike|pin|scale|boomerang|bonemerang|fissure|quake|slide|tomb|blast|shuriken|sling|fling|present|egg|pollen|aura-wheel|flower-trick|ivy-cudgel/;

// Version groups con movepools reducidos/especiales: solo usar como fallback si no hay mainline estándar
const FALLBACK_VERSION_GROUP_IDENTIFIERS = new Set([
  'lets-go-pikachu-lets-go-eevee',
  'legends-arceus',
  'colosseum',
  'xd',
]);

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

function classifyArchetype2D(moveRow, metaRow, flags) {
  const damageClassId = moveRow.damage_class_id;
  const slug = moveRow.identifier;
  const power = moveRow.power ? Number(moveRow.power) : null;
  const targetId = moveRow.target_id;
  const healing = metaRow ? Number(metaRow.healing || 0) : 0;
  const metaCategoryId = metaRow ? metaRow.meta_category_id : '';

  if (damageClassId === '1') {
    if (healing > 0 || metaCategoryId === '3' || HEAL_SLUGS.has(slug)) {
      return 'heal';
    }
    if (
      targetId === '7' ||
      targetId === '5' ||
      targetId === '13' ||
      targetId === '3' ||
      metaCategoryId === '2'
    ) {
      return 'buff_self';
    }
    return 'debuff_target';
  }

  if (
    targetId === '9' ||
    targetId === '11' ||
    flags.has('10') ||
    flags.has('12') ||
    AOE_REGEX.test(slug)
  ) {
    return 'aoe_pulse';
  }

  if (damageClassId === '3') {
    if ((power !== null && power >= 110) || BEAM_REGEX.test(slug)) {
      return 'beam';
    }
    return 'projectile';
  }

  // damageClassId === '2' (Physical)
  if (flags.has('1') || !RANGED_PHYSICAL_REGEX.test(slug)) {
    return 'melee_dash';
  }
  return 'projectile';
}

async function main() {
  const speciesList = JSON.parse(fs.readFileSync(SPECIES_PATH, 'utf8'));

  console.log('Descargando CSV oficiales de combate desde PokéAPI...');
  const [
    pokemonRows,
    pokemonSpeciesRows,
    versionGroupRows,
    moveRows,
    moveNameRows,
    moveMetaRows,
    moveStatRows,
    moveFlagRows,
    pokemonMoveRows,
  ] = await Promise.all([
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_species.csv'),
    fetchCsv('version_groups.csv'),
    fetchCsv('moves.csv'),
    fetchCsv('move_names.csv'),
    fetchCsv('move_meta.csv'),
    fetchCsv('move_meta_stat_changes.csv'),
    fetchCsv('move_flag_map.csv'),
    fetchCsv('pokemon_moves.csv'),
  ]);

  // 1) Ranking de version_groups (mainline más reciente primero; fallback al final)
  const vgById = new Map();
  for (const vg of versionGroupRows) {
    vgById.set(vg.id, {
      id: vg.id,
      identifier: vg.identifier,
      order: Number(vg.order || 0),
      isFallback: FALLBACK_VERSION_GROUP_IDENTIFIERS.has(vg.identifier),
    });
  }

  // 2) Índices de especies y pokemon_id (misma resolución exacta del Paso 71)
  const speciesByNormIdent = new Map();
  for (const row of pokemonSpeciesRows) {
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

  const pokemonIdBySpeciesId = new Map();
  const neededPokemonIds = new Set();
  for (const sp of speciesList) {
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
        const natId = sp.id <= 493 ? sp.id : sp.id - 50;
        pokeRow = defaultPokemonBySpeciesId.get(natId) || null;
      }
    }

    if (!pokeRow) {
      throw new Error(`No se pudo resolver pokemon_id para #${sp.id} ${sp.name} (${sp.slug})`);
    }
    pokemonIdBySpeciesId.set(sp.id, pokeRow.id);
    neededPokemonIds.add(pokeRow.id);
  }

  // 3) Agrupar pokemon_moves por pokemon_id -> version_group_id (solo subida de nivel: method_id === '1')
  const movesByPokemonAndVg = new Map();
  for (const row of pokemonMoveRows) {
    if (row.pokemon_move_method_id !== '1') continue;
    if (!neededPokemonIds.has(row.pokemon_id)) continue;
    let byVg = movesByPokemonAndVg.get(row.pokemon_id);
    if (!byVg) {
      byVg = new Map();
      movesByPokemonAndVg.set(row.pokemon_id, byVg);
    }
    let list = byVg.get(row.version_group_id);
    if (!list) {
      list = [];
      byVg.set(row.version_group_id, list);
    }
    list.push({
      moveId: Number(row.move_id),
      level: Math.max(1, Number(row.level || 0)),
    });
  }

  // 4) Índices de movimientos, nombres ES, meta, stat changes y flags
  const moveRowById = new Map();
  for (const row of moveRows) {
    moveRowById.set(Number(row.id), row);
  }

  const moveNameEsById = new Map();
  const moveNameEnById = new Map();
  for (const row of moveNameRows) {
    const id = Number(row.move_id);
    if (row.local_language_id === '7' && row.name.trim()) {
      moveNameEsById.set(id, row.name.trim());
    } else if (row.local_language_id === '9' && row.name.trim()) {
      moveNameEnById.set(id, row.name.trim());
    }
  }

  const moveMetaById = new Map();
  for (const row of moveMetaRows) {
    moveMetaById.set(Number(row.move_id), row);
  }

  const moveStatChangeById = new Map();
  for (const row of moveStatRows) {
    const stat = STAT_BY_ID[row.stat_id];
    if (!stat) continue;
    const id = Number(row.move_id);
    if (!moveStatChangeById.has(id)) {
      moveStatChangeById.set(id, { stat, change: Number(row.change) });
    }
  }

  const moveFlagsById = new Map();
  for (const row of moveFlagRows) {
    const id = Number(row.move_id);
    let set = moveFlagsById.get(id);
    if (!set) {
      set = new Set();
      moveFlagsById.set(id, set);
    }
    set.add(row.move_flag_id);
  }

  // 5) Construir learnsets.json (estricto por nivel, versión más reciente disponible, sin herencia)
  const learnsets = {};
  const usedMoveIds = new Set();

  for (const sp of speciesList) {
    const pokeId = pokemonIdBySpeciesId.get(sp.id);
    const byVg = movesByPokemonAndVg.get(pokeId);
    if (!byVg || byVg.size === 0) {
      throw new Error(`La especie #${sp.id} ${sp.name} (pokemon_id=${pokeId}) no tiene movimientos por nivel`);
    }

    // Elegir mejor version_group: primero mainline (isFallback=false) con mayor order; luego fallback
    const candidates = Array.from(byVg.keys())
      .map((vgId) => vgById.get(vgId) || { id: vgId, identifier: vgId, order: 0, isFallback: true })
      .sort((a, b) => {
        if (a.isFallback !== b.isFallback) return a.isFallback ? 1 : -1;
        return b.order - a.order;
      });

    const bestVg = candidates[0];
    const rawMoves = byVg.get(bestVg.id) || [];

    // Deduplicar por moveId conservando el nivel más bajo y filtrando tipos no válidos (>18)
    const minLevelByMoveId = new Map();
    for (const entry of rawMoves) {
      const mRow = moveRowById.get(entry.moveId);
      if (!mRow || !TYPE_ES_BY_ID[mRow.type_id]) continue;
      const prev = minLevelByMoveId.get(entry.moveId);
      if (prev === undefined || entry.level < prev) {
        minLevelByMoveId.set(entry.moveId, entry.level);
      }
    }

    const tuples = Array.from(minLevelByMoveId.entries())
      .sort((a, b) => (a[1] !== b[1] ? a[1] - b[1] : a[0] - b[0]))
      .map(([moveId, level]) => {
        usedMoveIds.add(moveId);
        return [moveId, level];
      });

    if (tuples.length === 0) {
      throw new Error(`La especie #${sp.id} ${sp.name} quedó con learnset vacío tras filtrar`);
    }

    learnsets[String(sp.id)] = tuples;
  }

  // 6) Construir moves.json compacto solo con los movimientos usados en learnsets
  const movesOut = [];
  const missingEs = [];

  for (const moveId of Array.from(usedMoveIds).sort((a, b) => a - b)) {
    const row = moveRowById.get(moveId);
    if (!row) continue;

    const nameEs = moveNameEsById.get(moveId);
    if (!nameEs) {
      missingEs.push({ moveId, slug: row.identifier, en: moveNameEnById.get(moveId) || '' });
    }

    const type = TYPE_ES_BY_ID[row.type_id];
    const category =
      row.damage_class_id === '2'
        ? 'physical'
        : row.damage_class_id === '3'
          ? 'special'
          : 'status';

    const meta = moveMetaById.get(moveId);
    const flags = moveFlagsById.get(moveId) || new Set();
    const archetype2D = classifyArchetype2D(row, meta, flags);

    const def = {
      id: moveId,
      slug: row.identifier,
      name: nameEs || moveNameEnById.get(moveId) || row.identifier,
      type,
      category,
      power: row.power ? Number(row.power) : null,
      accuracy: row.accuracy ? Number(row.accuracy) : null,
      pp: row.pp ? Number(row.pp) : 15,
      priority: Number(row.priority || 0),
      archetype2D,
    };

    if (meta) {
      const ailmentId = meta.meta_ailment_id;
      const flinchChance = Number(meta.flinch_chance || 0);
      const ailmentChance = Number(meta.ailment_chance || 0);

      if (BAD_POISON_SLUGS.has(row.identifier)) {
        def.ailment = 'bad_poison';
        def.ailmentChance = ailmentChance > 0 ? ailmentChance : 100;
      } else if (AILMENT_BY_ID[ailmentId]) {
        def.ailment = AILMENT_BY_ID[ailmentId];
        def.ailmentChance = ailmentChance > 0 ? ailmentChance : category === 'status' ? 100 : 10;
      } else if (flinchChance > 0) {
        def.ailment = 'flinch';
        def.ailmentChance = flinchChance;
      }

      const healing = Number(meta.healing || 0);
      if (healing > 0) {
        def.healPercent = healing;
      } else if (archetype2D === 'heal') {
        def.healPercent = row.identifier === 'rest' ? 100 : 50;
      }

      const drain = Number(meta.drain || 0);
      if (drain !== 0) {
        def.drainPercent = drain;
      }

      const minHits = meta.min_hits ? Number(meta.min_hits) : 0;
      const maxHits = meta.max_hits ? Number(meta.max_hits) : 0;
      if (minHits >= 2 && maxHits >= minHits) {
        def.hits = [minHits, maxHits];
      }

      const statChangeRaw = moveStatChangeById.get(moveId);
      if (statChangeRaw) {
        const statChance = Number(meta.stat_chance || 0);
        const isSelf =
          row.target_id === '7' ||
          row.target_id === '5' ||
          row.target_id === '13' ||
          (category !== 'status' && statChangeRaw.change > 0 && meta.meta_category_id === '7') ||
          (category !== 'status' && statChangeRaw.change < 0 && meta.meta_category_id === '7');
        def.statChange = {
          stat: statChangeRaw.stat,
          change: statChangeRaw.change,
          target: isSelf ? 'self' : 'opponent',
          chance: statChance > 0 ? statChance : category === 'status' ? 100 : 10,
        };
      }
    }

    movesOut.push(def);
  }

  if (missingEs.length > 0) {
    console.warn(`Aviso: ${missingEs.length} movimientos sin nombre ES en move_names.csv:`, missingEs);
  }

  fs.writeFileSync(MOVES_OUT_PATH, JSON.stringify(movesOut));
  fs.writeFileSync(LEARNSETS_OUT_PATH, JSON.stringify(learnsets));

  const movesSizeKb = (fs.statSync(MOVES_OUT_PATH).size / 1024).toFixed(1);
  const learnsetsSizeKb = (fs.statSync(LEARNSETS_OUT_PATH).size / 1024).toFixed(1);

  const archetypeCounts = {};
  for (const m of movesOut) {
    archetypeCounts[m.archetype2D] = (archetypeCounts[m.archetype2D] || 0) + 1;
  }

  console.log(`OK: ${movesOut.length} movimientos guardados en src/data/moves.json (${movesSizeKb} KB)`);
  console.log(
    `OK: ${Object.keys(learnsets).length}/${speciesList.length} especies en src/data/learnsets.json (${learnsetsSizeKb} KB)`,
  );
  console.log('Distribución de arquetipos 2D:', archetypeCounts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
