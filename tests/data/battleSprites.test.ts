import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPECIES_LIST } from '../../src/data/speciesCatalog';
import { getBattleSpriteUrl, getSafariBallSpriteUrl } from '../../src/utils/sprites';

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Cabecera PNG inválida');
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

describe('Sprites de combate ChirlGold y Safari Ball (public/battle/)', () => {
  const battleDir = path.resolve(process.cwd(), 'public', 'battle');
  const battleShinyDir = path.join(battleDir, 'shiny');

  it('dispone de los 1.052/1.052 sprites de combate normal y shiny en 160×80 PNG', () => {
    expect(SPECIES_LIST.length).toBe(1052);

    for (const species of SPECIES_LIST) {
      const normalPath = path.join(battleDir, `${species.id}.png`);
      const shinyPath = path.join(battleShinyDir, `${species.id}.png`);

      expect(fs.existsSync(normalPath), `Falta sprite normal #${species.id}`).toBe(true);
      expect(fs.existsSync(shinyPath), `Falta sprite shiny #${species.id}`).toBe(true);

      const normalDims = readPngDimensions(fs.readFileSync(normalPath));
      const shinyDims = readPngDimensions(fs.readFileSync(shinyPath));

      expect(normalDims, `Dimensiones inválidas normal #${species.id}`).toEqual({
        width: 160,
        height: 80,
      });
      expect(shinyDims, `Dimensiones inválidas shiny #${species.id}`).toEqual({
        width: 160,
        height: 80,
      });
    }
  });

  it('dispone del sprite pixel-art 24×24 de la Safari Ball', () => {
    const ballPath = path.join(battleDir, 'safari_ball.png');
    expect(fs.existsSync(ballPath)).toBe(true);
    const dims = readPngDimensions(fs.readFileSync(ballPath));
    expect(dims).toEqual({ width: 24, height: 24 });
  });

  it('resuelve correctamente las URLs de battle sprites y Safari Ball', () => {
    expect(getBattleSpriteUrl(25, false)).toMatch(/\/battle\/25\.png$/);
    expect(getBattleSpriteUrl(25, true)).toMatch(/\/battle\/shiny\/25\.png$/);
    expect(getBattleSpriteUrl(10000, false)).toMatch(/\/battle\/10000\.png$/);
    expect(getSafariBallSpriteUrl()).toMatch(/\/battle\/safari_ball\.png$/);
  });
});
