import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  achievementById,
  achievementProgress,
  earnedAchievements,
  isAchievementId,
} from '../src/core/achievements';
import { BALANCE } from '../src/core/balance';
import { applyRunResult, defaultSave, type Progress } from '../src/core/progress';
import { TRIALS } from '../src/core/trials';
import type { FloorRecord, RunState } from '../src/core/types';
import { makeFloor, makeRun } from './helpers';

const floor = makeFloor(['#SaE#']);

function record(overrides: Partial<FloorRecord> = {}): FloorRecord {
  return {
    floor: 1,
    steps: 0,
    integrityLost: 0,
    motesCollected: 0,
    motesTotal: 0,
    shardsCollected: 0,
    shardsTotal: 0,
    ...overrides,
  };
}

function progress(overrides: Partial<Progress> = {}): Progress {
  return { ...defaultSave().progress, ...overrides };
}

function run(overrides: Partial<RunState> = {}): RunState {
  return makeRun(floor, overrides);
}

function dailyWin(overrides: Partial<RunState> = {}): RunState {
  return run({
    mode: 'daily',
    dayKey: '2026-12-19',
    targetFloors: BALANCE.dailyFloors,
    floorNumber: BALANCE.dailyFloors,
    phase: 'won',
    score: 3000,
    ...overrides,
  });
}

describe('achievements', () => {
  it('defines unique, well-formed achievement metadata', () => {
    expect(ACHIEVEMENTS).toHaveLength(10);
    expect(new Set(ACHIEVEMENTS.map((item) => item.id)).size).toBe(10);
    expect(new Set(ACHIEVEMENTS.map((item) => item.name)).size).toBe(10);
    expect(new Set(ACHIEVEMENTS.map((item) => item.nameEn)).size).toBe(10);
    expect(new Set(ACHIEVEMENTS.map((item) => item.glyph)).size).toBe(10);
    for (const item of ACHIEVEMENTS) {
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.description.length).toBeGreaterThan(0);
      expect(item.nameEn.length).toBeGreaterThan(0);
      expect(item.descriptionEn.length).toBeGreaterThan(0);
      expect(isAchievementId(item.id)).toBe(true);
      expect(achievementById(item.id)).toBe(item);
    }
    expect(isAchievementId('bogus')).toBe(false);
    expect(isAchievementId(42)).toBe(false);
    expect(isAchievementId(null)).toBe(false);
  });

  it('awards daily victory and S-grade achievements only for qualifying daily wins', () => {
    const gradeS = dailyWin({
      steps: 120,
      motesCollected: 3,
      motesAvailable: 5,
      shardsAvailable: 14,
      floorLog: [],
    });
    expect(earnedAchievements(progress(), gradeS)).toEqual(['first-stable', 'grade-s']);

    const gradeA = dailyWin({
      steps: 999,
      motesCollected: 0,
      motesAvailable: 5,
      shardsAvailable: 14,
      floorLog: [],
    });
    expect(earnedAchievements(progress(), gradeA)).toEqual(['first-stable']);

    const freeLoss = run({ mode: 'free', phase: 'gameOver', floorLog: [] });
    expect(earnedAchievements(progress(), freeLoss)).toEqual([]);
  });

  it('awards flawless-floor and iron-run from clean floor records', () => {
    const clean = run({
      floorLog: [record({ steps: 2, integrityLost: 0 })],
      actions: ['wait', 'up'],
    });
    const earned = earnedAchievements(progress(), clean);
    expect(earned).toContain('flawless-floor');
    expect(earned).not.toContain('zero-flip-floor');

    const damaged = run({
      floorLog: [record({ steps: 2, integrityLost: 1 })],
      actions: ['up', 'down'],
    });
    expect(earnedAchievements(progress(), damaged)).not.toContain('flawless-floor');

    const cleanDaily = dailyWin({
      floorLog: Array.from({ length: BALANCE.dailyFloors }, (_, index) =>
        record({ floor: index + 1, steps: 2, integrityLost: 0 }),
      ),
      actions: Array.from({ length: BALANCE.dailyFloors * 2 }, () => 'wait' as const),
    });
    const iron = earnedAchievements(progress(), cleanDaily);
    expect(iron).toContain('iron-run');
    expect(iron).toContain('flawless-floor');
    expect(iron).not.toContain('zero-flip-floor');

    const scratched = dailyWin({
      floorLog: [
        record({ floor: 1, integrityLost: 1 }),
        ...Array.from({ length: BALANCE.dailyFloors - 1 }, (_, index) => record({ floor: index + 2 })),
      ],
      actions: Array.from({ length: BALANCE.dailyFloors * 2 }, () => 'wait' as const),
    });
    expect(earnedAchievements(progress(), scratched)).not.toContain('iron-run');
  });

  it('detects zero-flip clears from segmented action logs', () => {
    const secondClean = run({
      floorLog: [record({ floor: 1, steps: 3 }), record({ floor: 2, steps: 2 })],
      actions: ['wait', 'up', 'up', 'up', 'up'],
    });
    expect(earnedAchievements(progress(), secondClean)).toContain('zero-flip-floor');

    const bothUsedFlip = run({
      floorLog: [record({ floor: 1, steps: 2 }), record({ floor: 2, steps: 2 })],
      actions: ['up', 'wait', 'wait', 'right'],
    });
    expect(earnedAchievements(progress(), bothUsedFlip)).not.toContain('zero-flip-floor');

    const missingLog = run({
      floorLog: [record({ floor: 1, steps: 2 })],
      actions: [],
    });
    expect(earnedAchievements(progress(), missingLog)).not.toContain('zero-flip-floor');
  });

  it('unlocks cumulative achievements from progress counters', () => {
    const blank = run();
    expect(earnedAchievements(progress({ totalKills: 19 }), blank)).not.toContain('hunter-20');
    expect(earnedAchievements(progress({ totalKills: 20 }), blank)).toContain('hunter-20');
    expect(earnedAchievements(progress({ dailyStreak: 6 }), blank)).not.toContain('streak-7');
    expect(earnedAchievements(progress({ dailyStreak: 7 }), blank)).toContain('streak-7');
    expect(earnedAchievements(progress({ bestFreeFloor: 6 }), blank)).not.toContain('deep-free');
    expect(earnedAchievements(progress({ bestFreeFloor: 7 }), blank)).toContain('deep-free');
  });

  it('merges cumulative counters and appends newly unlocked achievements once', () => {
    const deepRun = run({
      mode: 'free',
      phase: 'gameOver',
      score: 900,
      floorNumber: 7,
      kills: 22,
      floorLog: [record({ floor: 1, steps: 1, integrityLost: 0 })],
      actions: ['up'],
    });
    const first = applyRunResult(defaultSave(), deepRun);
    expect(first.progress.totalKills).toBe(22);
    expect(first.progress.bestFreeFloor).toBe(7);
    expect(first.progress.bestFree).toBe(900);
    expect(first.progress.achievements).toEqual([
      'flawless-floor',
      'zero-flip-floor',
      'hunter-20',
      'deep-free',
    ]);
    expect(deepRun.actions).toEqual(['up']);
    expect(defaultSave().progress.achievements).toEqual([]);

    const again = applyRunResult(first, deepRun);
    expect(again.progress.totalKills).toBe(44);
    expect(again.progress.achievements).toEqual(first.progress.achievements);

    const win = applyRunResult(again, dailyWin());
    expect(win.progress.achievements).toContain('first-stable');
  });

  it('unlocks trial-master when every trial is cleared and capacitor-6 for charging enough capacitors', () => {
    const trialRecord = { bestSteps: 10, bestFlips: 0 };
    const partial: Progress = progress({
      trials: Object.fromEntries(TRIALS.slice(1).map((trial) => [trial.id, trialRecord])),
    });
    expect(earnedAchievements(partial, run())).not.toContain('trial-master');

    const complete: Progress = progress({
      trials: Object.fromEntries(TRIALS.map((trial) => [trial.id, trialRecord])),
    });
    expect(earnedAchievements(complete, run())).toContain('trial-master');

    const lastTrial = TRIALS[TRIALS.length - 1]!;
    const finalTrial = run({
      mode: 'trial',
      trialId: lastTrial.id,
      targetFloors: 1,
      floorNumber: 1,
      phase: 'won',
      steps: 12,
    });
    const saveWithFive = {
      ...defaultSave(),
      progress: {
        ...defaultSave().progress,
        trials: Object.fromEntries(TRIALS.slice(0, -1).map((trial) => [trial.id, trialRecord])),
      },
    };
    const merged = applyRunResult(saveWithFive, finalTrial).progress;
    expect(merged.trials[lastTrial.id]).toEqual({ bestSteps: 12, bestFlips: 0 });
    expect(merged.achievements).toContain('trial-master');

    expect(
      earnedAchievements(progress(), run({ capacitorsCharged: BALANCE.achievements.capacitorCharges - 1 })),
    ).not.toContain('capacitor-6');
    expect(
      earnedAchievements(progress(), run({ capacitorsCharged: BALANCE.achievements.capacitorCharges })),
    ).toContain('capacitor-6');
  });

  it('unlocks streak-7 through consecutive daily wins', () => {
    let save = defaultSave();
    for (let day = 1; day <= 7; day += 1) {
      const dayKey = `2026-12-${String(day).padStart(2, '0')}`;
      save = applyRunResult(save, dailyWin({ dayKey, floorLog: [], actions: [] }));
    }
    expect(save.progress.dailyStreak).toBe(7);
    expect(save.progress.achievements).toContain('streak-7');
  });

  it('reports numeric progress for threshold achievements and null for binary ones', () => {
    const base = progress();
    expect(achievementProgress('hunter-20', base)).toEqual({
      current: 0,
      target: BALANCE.achievements.hunterKills,
    });
    expect(achievementProgress('streak-7', base)).toEqual({
      current: 0,
      target: BALANCE.achievements.streakDays,
    });
    expect(achievementProgress('deep-free', base)).toEqual({
      current: 0,
      target: BALANCE.achievements.deepFreeFloor,
    });
    expect(achievementProgress('trial-master', base)).toEqual({ current: 0, target: TRIALS.length });

    const partial = progress({
      totalKills: 12,
      dailyStreak: 3,
      bestFreeFloor: 5,
      trials: Object.fromEntries(
        TRIALS.slice(0, 3).map((trial) => [trial.id, { bestSteps: 10, bestFlips: 0 }]),
      ),
    });
    expect(achievementProgress('hunter-20', partial)).toEqual({ current: 12, target: 20 });
    expect(achievementProgress('streak-7', partial)).toEqual({ current: 3, target: 7 });
    expect(achievementProgress('deep-free', partial)).toEqual({ current: 5, target: 7 });
    expect(achievementProgress('trial-master', partial)).toEqual({ current: 3, target: TRIALS.length });

    // Values beyond the threshold are clamped until the achievement is actually unlocked.
    const over = progress({ totalKills: 99, dailyStreak: 30, bestFreeFloor: 40 });
    expect(achievementProgress('hunter-20', over)).toEqual({ current: 20, target: 20 });
    expect(achievementProgress('streak-7', over)).toEqual({ current: 7, target: 7 });
    expect(achievementProgress('deep-free', over)).toEqual({ current: 7, target: 7 });

    // Unlocked achievements always show a full meter, even if the underlying counter dropped.
    const unlocked = progress({
      totalKills: 0,
      dailyStreak: 0,
      bestFreeFloor: 0,
      trials: {},
      achievements: ['hunter-20', 'streak-7', 'deep-free', 'trial-master'],
    });
    expect(achievementProgress('hunter-20', unlocked)).toEqual({ current: 20, target: 20 });
    expect(achievementProgress('streak-7', unlocked)).toEqual({ current: 7, target: 7 });
    expect(achievementProgress('deep-free', unlocked)).toEqual({ current: 7, target: 7 });
    expect(achievementProgress('trial-master', unlocked)).toEqual({
      current: TRIALS.length,
      target: TRIALS.length,
    });

    // Single-run feats have no numeric tracker.
    for (const id of [
      'first-stable',
      'flawless-floor',
      'zero-flip-floor',
      'grade-s',
      'iron-run',
      'capacitor-6',
    ] as const) {
      expect(achievementProgress(id, partial)).toBeNull();
    }
  });
});
