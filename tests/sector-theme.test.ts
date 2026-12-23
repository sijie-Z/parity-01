import { describe, expect, it } from 'vitest';
import {
  SECTOR_THEME_FLOORS,
  SECTOR_THEMES,
  sectorThemeById,
  sectorThemeFor,
  sectorThemeIndex,
  type SectorThemeId,
} from '../src/core/sector-theme';

describe('sector themes', () => {
  it('switches accent palette and grid texture every three floors', () => {
    expect(SECTOR_THEME_FLOORS).toBe(3);
    expect([1, 2, 3].map((floor) => sectorThemeFor(floor).id)).toEqual(['space', 'space', 'space']);
    expect([4, 5, 6].map((floor) => sectorThemeFor(floor).id)).toEqual(['violet', 'violet', 'violet']);
    expect([7, 8, 9].map((floor) => sectorThemeFor(floor).id)).toEqual(['emerald', 'emerald', 'emerald']);
    expect([10, 11, 12].map((floor) => sectorThemeFor(floor).id)).toEqual(['copper', 'copper', 'copper']);
    expect([13, 16, 19, 22].map((floor) => sectorThemeFor(floor).id)).toEqual([
      'space',
      'violet',
      'emerald',
      'copper',
    ]);
    expect(sectorThemeFor(1).code).toBe('SPACE');
    expect(sectorThemeFor(5).name).toBe('紫晶');
    expect(sectorThemeFor(8).code).toBe('EMERALD');
    expect(sectorThemeFor(11).name).toBe('熔金');
  });

  it('clamps invalid floor numbers to the first theme', () => {
    expect(sectorThemeIndex(0)).toBe(0);
    expect(sectorThemeIndex(-7)).toBe(0);
    expect(sectorThemeIndex(Number.NaN)).toBe(0);
    expect(sectorThemeIndex(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sectorThemeIndex(4.9)).toBe(1);
    expect(sectorThemeFor(-3).id).toBe('space');
  });

  it('keeps every theme palette distinct and internally consistent', () => {
    expect(SECTOR_THEMES).toHaveLength(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.id)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.name)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.nameEn)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.code)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.accent)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.texture)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.wallFill)).size).toBe(4);
    expect(new Set(SECTOR_THEMES.map((theme) => theme.backdrop)).size).toBe(4);

    for (const theme of SECTOR_THEMES) {
      const hex = theme.accent.replace('#', '');
      const rgb = [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
      expect(theme.accentRgb).toBe(rgb.join(', '));
    }
  });

  it('looks up themes by id with a safe fallback', () => {
    for (const theme of SECTOR_THEMES) expect(sectorThemeById(theme.id)).toBe(theme);
    expect(sectorThemeById('missing' as SectorThemeId)).toBe(SECTOR_THEMES[0]);
  });
});
