import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BADGES_DIR = path.join(ROOT_DIR, 'public', 'types');
const ICONS_DIR = path.join(ROOT_DIR, 'public', 'types', 'icons');
const WIKIDEX_URL = 'https://www.wikidex.net/wiki/Tipo';

const TYPE_ENTRIES = [
  { id: 'normal', wikidex: 'normal' },
  { id: 'fuego', wikidex: 'fuego' },
  { id: 'agua', wikidex: 'agua' },
  { id: 'electrico', wikidex: 'el%C3%A9ctrico' },
  { id: 'planta', wikidex: 'planta' },
  { id: 'hielo', wikidex: 'hielo' },
  { id: 'lucha', wikidex: 'lucha' },
  { id: 'veneno', wikidex: 'veneno' },
  { id: 'tierra', wikidex: 'tierra' },
  { id: 'volador', wikidex: 'volador' },
  { id: 'psiquico', wikidex: 'ps%C3%ADquico' },
  { id: 'bicho', wikidex: 'bicho' },
  { id: 'roca', wikidex: 'roca' },
  { id: 'fantasma', wikidex: 'fantasma' },
  { id: 'dragon', wikidex: 'drag%C3%B3n' },
  { id: 'siniestro', wikidex: 'siniestro' },
  { id: 'acero', wikidex: 'acero' },
  { id: 'hada', wikidex: 'hada' },
];

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PKFaryAssetFetcher/1.0',
};

function findAssetUrl(html, filename) {
  const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(
    `https?://images\\.wikidexcdn\\.net/mwuploads/wikidex/(?!thumb/)[^"'\\s<>]+/${escaped}`,
    'i',
  );
  const match = html.match(regex);
  return match ? match[0] : null;
}

function readPngDimensions(buffer) {
  if (buffer.length < 24) return null;
  if (buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
    return null;
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  return { width, height };
}

async function downloadBuffer(url) {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al descargar ${url}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function main() {
  console.log(`Consultando ${WIKIDEX_URL}...`);
  const pageRes = await fetch(WIKIDEX_URL, { headers: HEADERS });
  if (!pageRes.ok) {
    throw new Error(`No se pudo cargar ${WIKIDEX_URL}: HTTP ${pageRes.status}`);
  }
  const html = await pageRes.text();

  await fs.mkdir(BADGES_DIR, { recursive: true });
  await fs.mkdir(ICONS_DIR, { recursive: true });

  let totalBytes = 0;

  for (const entry of TYPE_ENTRIES) {
    const badgeFilename = `Tipo_${entry.wikidex}_LPZA.png`;
    const iconFilename = `Tipo_${entry.wikidex}_icono_EP.svg`;

    const badgeUrl = findAssetUrl(html, badgeFilename);
    const iconUrl = findAssetUrl(html, iconFilename);

    if (!badgeUrl) {
      throw new Error(`No se encontró URL para ${badgeFilename}`);
    }
    if (!iconUrl) {
      throw new Error(`No se encontró URL para ${iconFilename}`);
    }

    const [badgeBuf, iconBuf] = await Promise.all([
      downloadBuffer(badgeUrl),
      downloadBuffer(iconUrl),
    ]);

    const dims = readPngDimensions(badgeBuf);
    if (!dims) {
      throw new Error(`PNG inválido para ${entry.id} (${badgeUrl})`);
    }
    const svgText = iconBuf.toString('utf8');
    if (!svgText.includes('<svg')) {
      throw new Error(`SVG inválido para ${entry.id} (${iconUrl})`);
    }

    await fs.writeFile(path.join(BADGES_DIR, `${entry.id}.png`), badgeBuf);
    await fs.writeFile(path.join(ICONS_DIR, `${entry.id}.svg`), iconBuf);

    totalBytes += badgeBuf.length + iconBuf.length;
    console.log(
      `✓ ${entry.id.padEnd(10)} | badge ${dims.width}x${dims.height} (${(badgeBuf.length / 1024).toFixed(1)} KB) | icon SVG (${(iconBuf.length / 1024).toFixed(1)} KB)`,
    );
  }

  console.log(
    `\nListo: 18 badges LPZA + 18 iconos EP SVG descargados (${(totalBytes / 1024).toFixed(1)} KB en total).`,
  );
}

main().catch((error) => {
  console.error('Error descargando assets de tipos:', error);
  process.exit(1);
});
