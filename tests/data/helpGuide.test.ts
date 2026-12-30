import { describe, expect, it } from 'vitest';
import { filterHelpGuideSections, HELP_GUIDE_SECTIONS } from '../../src/data/helpGuide';

describe('helpGuide', () => {
  it('incluye todas las secciones principales con ids únicos y contenido no vacío', () => {
    expect(HELP_GUIDE_SECTIONS.length).toBe(10);
    const ids = new Set(HELP_GUIDE_SECTIONS.map((s) => s.id));
    expect(ids.size).toBe(HELP_GUIDE_SECTIONS.length);

    for (const section of HELP_GUIDE_SECTIONS) {
      expect(section.title.trim().length).toBeGreaterThan(0);
      expect(section.subtitle.trim().length).toBeGreaterThan(0);
      expect(section.bullets.length).toBeGreaterThanOrEqual(4);
      for (const bullet of section.bullets) {
        expect(bullet.label.trim().length).toBeGreaterThan(0);
        expect(bullet.text.trim().length).toBeGreaterThan(10);
      }
    }
  });

  it('filtra correctamente ignorando tildes y mayúsculas', () => {
    expect(filterHelpGuideSections('')).toHaveLength(HELP_GUIDE_SECTIONS.length);

    const affinityMatches = filterHelpGuideSections('afinidad ditto');
    expect(affinityMatches.some((s) => s.id === 'breeding')).toBe(true);

    const visitorsMatches = filterHelpGuideSections('economia arquetipos');
    expect(visitorsMatches.some((s) => s.id === 'visitors')).toBe(true);

    const battleMatches = filterHelpGuideSections('recuperacion ko');
    expect(battleMatches.some((s) => s.id === 'team_battle')).toBe(true);

    expect(filterHelpGuideSections('palabra_inexistente_xyz')).toHaveLength(0);
  });
});
