import { describe, expect, it } from 'vitest';
import { deriveSeed, hashString, parseSeedCode, Rng, seedToCode } from '../src/core/rng';

describe('rng', () => {
  it('produces a deterministic sequence for the same seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).toEqual(seqB);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('returns integers inside the inclusive range', () => {
    const rng = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i += 1) {
      const value = rng.int(2, 4);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(2);
      expect(value).toBeLessThanOrEqual(4);
      seen.add(value);
    }
    expect(seen.size).toBe(3);
  });

  it('shuffles without mutating the source array', () => {
    const rng = new Rng(99);
    const source = [1, 2, 3, 4, 5];
    const shuffled = rng.shuffle(source);
    expect(source).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled.slice().sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('hashes and derives seeds deterministically', () => {
    expect(hashString('parity')).toBe(hashString('parity'));
    expect(hashString('parity')).not.toBe(hashString('parity1'));
    expect(deriveSeed(10, 'floor:1')).toBe(deriveSeed(10, 'floor:1'));
    expect(deriveSeed(10, 'floor:1')).not.toBe(deriveSeed(10, 'floor:2'));
  });

  it('round-trips seed codes', () => {
    for (const seed of [0, 1, 255, 123456789, 0xffffffff]) {
      expect(parseSeedCode(seedToCode(seed))).toBe(seed);
    }
    expect(parseSeedCode('')).toBeNull();
    expect(parseSeedCode('has space')).toBeNull();
    expect(parseSeedCode('TOOLONGCODE')).toBeNull();
    expect(parseSeedCode('!@#')).toBeNull();
  });
});
