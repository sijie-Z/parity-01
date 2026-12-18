import { describe, expect, it } from 'vitest';
import { defaultSave } from '../src/core/progress';
import { loadSave, persistSave } from '../src/save/storage';

const STORAGE_KEY = 'parity01.save.v1';

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('save storage', () => {
  it('returns defaults when nothing is stored', () => {
    const storage = new MemoryStorage();
    expect(loadSave(storage)).toEqual(defaultSave());
    expect(loadSave(undefined)).toEqual(defaultSave());
  });

  it('round-trips a save through storage', () => {
    const storage = new MemoryStorage();
    const save = defaultSave();
    save.settings.sound = false;
    save.progress.bestFree = 1234;
    save.progress.dailyStreak = 5;
    save.progress.lastDailyDay = '2026-12-19';
    save.progress.dailyBest['2026-12-19'] = 2000;

    expect(persistSave(save, storage)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toContain('"dailyStreak":5');
    expect(loadSave(storage)).toEqual(save);
  });

  it('falls back to defaults for corrupt JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not valid json');
    expect(loadSave(storage)).toEqual(defaultSave());
  });

  it('normalizes partial or invalid payloads', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ settings: { sound: 'yes' }, progress: { bestFree: 800, dailyStreak: -2 } }),
    );
    const loaded = loadSave(storage);
    expect(loaded.settings.sound).toBe(true);
    expect(loaded.progress.bestFree).toBe(800);
    expect(loaded.progress.dailyStreak).toBe(0);
  });

  it('never throws when storage is unavailable or failing', () => {
    const failing: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => {
        throw new Error('denied');
      },
      key: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadSave(failing)).toEqual(defaultSave());
    expect(persistSave(defaultSave(), failing)).toBe(false);
    expect(persistSave(defaultSave(), undefined)).toBe(false);
  });
});
