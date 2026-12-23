import { describe, expect, it } from 'vitest';
import { defaultSave } from '../src/core/progress';
import { createRun } from '../src/core/rules';
import { clearRun, loadRun, loadSave, persistRun, persistSave, RUN_STORAGE_KEY } from '../src/save/storage';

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
    save.settings.ambient = true;
    save.settings.reducedMotion = true;
    save.settings.highContrast = true;
    save.settings.language = 'en';
    save.progress.bestFree = 1234;
    save.progress.bestFreeFloor = 8;
    save.progress.dailyStreak = 5;
    save.progress.lastDailyDay = '2026-12-19';
    save.progress.dailyBest['2026-12-19'] = 2000;
    save.progress.totalKills = 17;
    save.progress.trials.gates = { bestSteps: 9, bestFlips: 1 };
    save.progress.achievements = ['first-stable', 'hunter-20'];

    expect(persistSave(save, storage)).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toContain('"dailyStreak":5');
    expect(storage.getItem(STORAGE_KEY)).toContain('"achievements":["first-stable","hunter-20"]');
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
    expect(loaded.settings).toEqual({
      sound: true,
      ambient: false,
      reducedMotion: false,
      highContrast: false,
      language: 'auto',
    });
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

describe('run storage', () => {
  it('stores, restores, and clears an active run under its own key', () => {
    const storage = new MemoryStorage();
    const run = createRun({ mode: 'free', seed: 7 });

    expect(loadRun(storage)).toBeNull();
    expect(persistRun(run, storage)).toBe(true);
    expect(storage.getItem(RUN_STORAGE_KEY)).toContain('"version":1');
    expect(loadRun(storage)).toEqual(run);

    clearRun(storage);
    expect(storage.getItem(RUN_STORAGE_KEY)).toBeNull();
    expect(loadRun(storage)).toBeNull();
  });

  it('returns null for corrupt or structurally invalid run payloads', () => {
    const storage = new MemoryStorage();
    storage.setItem(RUN_STORAGE_KEY, '{broken');
    expect(loadRun(storage)).toBeNull();

    storage.setItem(RUN_STORAGE_KEY, JSON.stringify({ version: 1, mode: 'free', phase: 'won' }));
    expect(loadRun(storage)).toBeNull();
  });

  it('handles unavailable or failing storage without throwing', () => {
    const failing: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => {
        throw new Error('denied');
      },
      key: () => null,
      removeItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    const run = createRun({ mode: 'free', seed: 7 });
    expect(loadRun(failing)).toBeNull();
    expect(persistRun(run, failing)).toBe(false);
    expect(persistRun(run, undefined)).toBe(false);
    expect(() => clearRun(failing)).not.toThrow();
    expect(() => clearRun(undefined)).not.toThrow();
  });
});
