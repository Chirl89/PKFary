import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function createSafariBallPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.38;
  const bandHalf = size * 0.045;
  const centerOuterR = size * 0.125;
  const centerMidR = size * 0.08;
  const centerInnerR = size * 0.04;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      let r = 15, g = 23, b = 42, a = 255; // #0f172a

      if (dist <= outerR) {
        if (dist <= centerInnerR) {
          r = 251; g = 191; b = 36; // #fbbf24
        } else if (dist <= centerMidR) {
          r = 248; g = 250; b = 252; // #f8fafc
        } else if (dist <= centerOuterR) {
          r = 15; g = 23; b = 42;
        } else if (Math.abs(dy) <= bandHalf) {
          r = 15; g = 23; b = 42;
        } else if (dy < 0) {
          r = 16; g = 185; b = 129; // #10b981 Safari emerald
        } else {
          r = 248; g = 250; b = 252;
        }
      } else if (dist <= outerR + size * 0.025) {
        r = 51; g = 65; b = 85; // #334155
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), createSafariBallPng(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), createSafariBallPng(512));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), createSafariBallPng(180));
console.log('Generated PWA PNG icons in public/icons/');
