import { describe, expect, it } from 'vitest';
import { applyRunResult, defaultSave, normalizeSave } from '../src/core/progress';
import { makeFloor, makeRun } from './helpers';

const floor = makeFloor(['#SaE#'], { index: 6 });

function dailyRun(overrides: Parameters<typeof makeRun>[1] = {}) {
  return makeRun(floor, {
    mode: 'daily',
    dayKey: '2026-12-19',
    targetFloors: 6,
    floorNumber: 6,
    phase: 'won',
    score: 1200,
    ...overrides,
  });
}

describe('progress model', () => {
  it('starts from a clean default save', () => {
    expect(defaultSave()).toEqual({
      version: 1,
      settings: {
        sound: true,
        ambient: false,
        reducedMotion: false,
        highContrast: false,
        language: 'auto',
      },
      progress: {
        bestFree: 0,
        bestFreeFloor: 0,
        dailyStreak: 0,
        lastDailyDay: null,
        dailyBest: {},
        totalRuns: 0,
        totalWins: 0,
        totalKills: 0,
        trials: {},
        achievements: [],
      },
    });
  });

  it('tracks the best free-run score without mutating the input', () => {
    const save = defaultSave();
    const first = applyRunResult(save, makeRun(floor, { mode: 'free', score: 500, phase: 'gameOver' }));
    expect(save.progress.bestFree).toBe(0);
    expect(first.progress.bestFree).toBe(500);
    expect(first.progress.totalRuns).toBe(1);

    const lower = applyRunResult(first, makeRun(floor, { mode: 'free', score: 300, phase: 'gameOver' }));
    expect(lower.progress.bestFree).toBe(500);
    expect(lower.progress.totalRuns).toBe(2);

    const higher = applyRunResult(lower, makeRun(floor, { mode: 'free', score: 900, phase: 'gameOver' }));
    expect(higher.progress.bestFree).toBe(900);
  });

  it('records daily wins, streaks, and best scores', () => {
    const day1 = applyRunResult(defaultSave(), dailyRun());
    expect(day1.progress.dailyStreak).toBe(1);
    expect(day1.progress.lastDailyDay).toBe('2026-12-19');
    expect(day1.progress.dailyBest['2026-12-19']).toBe(1200);
    expect(day1.progress.totalWins).toBe(1);

    const replayLower = applyRunResult(day1, dailyRun({ score: 800 }));
    expect(replayLower.progress.dailyStreak).toBe(1);
    expect(replayLower.progress.dailyBest['2026-12-19']).toBe(1200);
    expect(replayLower.progress.totalWins).toBe(2);

    const replayHigher = applyRunResult(day1, dailyRun({ score: 1500 }));
    expect(replayHigher.progress.dailyBest['2026-12-19']).toBe(1500);

    const day2 = applyRunResult(day1, dailyRun({ dayKey: '2026-12-20', score: 1000 }));
    expect(day2.progress.dailyStreak).toBe(2);
    expect(day2.progress.lastDailyDay).toBe('2026-12-20');

    const day3 = applyRunResult(day2, dailyRun({ dayKey: '2026-12-21', score: 1100 }));
    expect(day3.progress.dailyStreak).toBe(3);

    const afterGap = applyRunResult(day3, dailyRun({ dayKey: '2026-12-24', score: 900 }));
    expect(afterGap.progress.dailyStreak).toBe(1);
    expect(afterGap.progress.lastDailyDay).toBe('2026-12-24');
  });

  it('ignores failed daily runs and failed replays', () => {
    const base = defaultSave();
    const failed = applyRunResult(base, dailyRun({ phase: 'gameOver', score: 400 }));
    expect(failed.progress.dailyStreak).toBe(0);
    expect(failed.progress.lastDailyDay).toBeNull();
    expect(failed.progress.dailyBest).toEqual({});
    expect(failed.progress.totalRuns).toBe(1);

    const done = applyRunResult(base, dailyRun());
    const failedReplay = applyRunResult(done, dailyRun({ phase: 'gameOver', score: 2000 }));
    expect(failedReplay.progress.dailyStreak).toBe(1);
    expect(failedReplay.progress.dailyBest['2026-12-19']).toBe(1200);
    expect(failedReplay.progress.totalRuns).toBe(2);
  });

  it('keeps only the thirty most recent daily scores', () => {
    let save = defaultSave();
    for (let i = 0; i < 35; i += 1) {
      const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      save = applyRunResult(save, dailyRun({ dayKey: day }));
    }
    const keys = Object.keys(save.progress.dailyBest).sort();
    expect(keys).toHaveLength(30);
    expect(keys[0]).toBe('2026-01-06');
    expect(keys.at(-1)).toBe('2026-02-04');
  });

  it('normalizes corrupt or partial save data', () => {
    expect(normalizeSave(null)).toEqual(defaultSave());
    expect(normalizeSave('nope')).toEqual(defaultSave());

    const normalized = normalizeSave({
      version: 99,
      settings: { sound: false },
      progress: {
        bestFree: 750,
        dailyStreak: 3.7,
        lastDailyDay: '2026-12-19',
        dailyBest: { '2026-12-19': 1000, 'bad-key': 500, '2026-12-18': -3 },
        totalRuns: 'many',
        totalWins: 4,
      },
    });
    expect(normalized).toEqual({
      version: 1,
      settings: {
        sound: false,
        ambient: false,
        reducedMotion: false,
        highContrast: false,
        language: 'auto',
      },
      progress: {
        bestFree: 750,
        bestFreeFloor: 0,
        dailyStreak: 3,
        lastDailyDay: '2026-12-19',
        dailyBest: { '2026-12-19': 1000 },
        totalRuns: 0,
        totalWins: 4,
        totalKills: 0,
        trials: {},
        achievements: [],
      },
    });

    const badDay = normalizeSave({ progress: { lastDailyDay: 'yesterday' } });
    expect(badDay.progress.lastDailyDay).toBeNull();
  });

  it('defaults new settings for legacy saves and rejects invalid values', () => {
    const legacy = normalizeSave({ version: 1, settings: { sound: false } });
    expect(legacy.settings).toEqual({
      sound: false,
      ambient: false,
      reducedMotion: false,
      highContrast: false,
      language: 'auto',
    });

    const enabled = normalizeSave({
      settings: { sound: true, ambient: true, reducedMotion: true, highContrast: true, language: 'en' },
    });
    expect(enabled.settings).toEqual({
      sound: true,
      ambient: true,
      reducedMotion: true,
      highContrast: true,
      language: 'en',
    });

    const invalid = normalizeSave({
      settings: { sound: 'no', ambient: 'loud', reducedMotion: 'yes', highContrast: 1, language: 'fr' },
    });
    expect(invalid.settings).toEqual({
      sound: true,
      ambient: false,
      reducedMotion: false,
      highContrast: false,
      language: 'auto',
    });
  });

  it('normalizes achievement progress fields and keeps legacy saves compatible', () => {
    const legacy = normalizeSave({ version: 1, progress: { bestFree: 400 } });
    expect(legacy.progress.totalKills).toBe(0);
    expect(legacy.progress.bestFreeFloor).toBe(0);
    expect(legacy.progress.achievements).toEqual([]);

    const normalized = normalizeSave({
      progress: {
        totalKills: 12.9,
        bestFreeFloor: -3,
        achievements: ['first-stable', 'bogus', 'first-stable', 42, 'hunter-20', null],
      },
    });
    expect(normalized.progress.totalKills).toBe(12);
    expect(normalized.progress.bestFreeFloor).toBe(0);
    expect(normalized.progress.achievements).toEqual(['first-stable', 'hunter-20']);

    const notArray = normalizeSave({ progress: { achievements: 'first-stable' } });
    expect(notArray.progress.achievements).toEqual([]);

    const floors = normalizeSave({ progress: { bestFreeFloor: 9.8 } });
    expect(floors.progress.bestFreeFloor).toBe(9);
  });
});
