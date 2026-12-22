import { describe, expect, it } from 'vitest';
import { AMBIENT_MASTER_GAIN, AMBIENT_VOICE_GAINS, ambientChord } from '../src/audio/ambient-music';
import { SECTOR_THEMES, type SectorThemeId } from '../src/core/sector-theme';

describe('ambient music pad', () => {
  it('gives every sector theme its own low-register chord', () => {
    const seen = new Set<string>();
    for (const theme of SECTOR_THEMES) {
      const chord = ambientChord(theme.id);
      expect(chord).toHaveLength(AMBIENT_VOICE_GAINS.length);
      expect([...chord].sort((a, b) => a - b)).toEqual([...chord]);
      for (const freq of chord) {
        expect(freq).toBeGreaterThan(30);
        expect(freq).toBeLessThan(220);
      }
      seen.add(chord.join(','));
    }
    expect(seen.size).toBe(SECTOR_THEMES.length);
  });

  it('falls back to the space chord for unknown themes', () => {
    const space = ambientChord('space');
    expect(ambientChord('unknown' as SectorThemeId)).toBe(space);
  });

  it('keeps the pad mix quiet and weighted toward the lowest voices', () => {
    expect(AMBIENT_MASTER_GAIN).toBeGreaterThan(0);
    expect(AMBIENT_MASTER_GAIN).toBeLessThanOrEqual(0.1);
    for (let i = 1; i < AMBIENT_VOICE_GAINS.length; i += 1) {
      expect(AMBIENT_VOICE_GAINS[i]).toBeLessThan(AMBIENT_VOICE_GAINS[i - 1]!);
    }
  });
});
