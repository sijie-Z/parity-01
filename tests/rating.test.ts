import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { dailyRating, floorRating, floorRatings, formatGradeDetail, parStepsFor } from '../src/core/rating';
import type { FloorRecord, RunState } from '../src/core/types';
import { makeFloor, makeRun } from './helpers';

function dailyRun(overrides: Partial<RunState> = {}): RunState {
  const floor = makeFloor(['#SaE#'], { index: 6 });
  return makeRun(floor, {
    mode: 'daily',
    dayKey: '2026-12-19',
    targetFloors: 6,
    floorNumber: 6,
    phase: 'won',
    shardsAvailable: 14,
    shardsCollected: 14,
    motesAvailable: 33,
    motesCollected: 20,
    steps: 130,
    ...overrides,
  });
}

function record(overrides: Partial<FloorRecord> = {}): FloorRecord {
  return {
    floor: 1,
    steps: 20,
    integrityLost: 0,
    motesCollected: 2,
    motesTotal: 4,
    shardsCollected: 1,
    shardsTotal: 1,
    ...overrides,
  };
}

describe('daily rating', () => {
  it('computes the par step budget from floors and shards', () => {
    expect(BALANCE.rating.baseStepsPerFloor).toBe(20);
    expect(BALANCE.rating.stepsPerShard).toBe(3);
    expect(parStepsFor(6, 14)).toBe(162);
    expect(parStepsFor(1, 1)).toBe(23);
  });

  it('returns null unless the daily run is won', () => {
    expect(dailyRating(makeRun(makeFloor(['#SaE#']), { mode: 'daily', phase: 'playing' }))).toBeNull();
    expect(dailyRating(dailyRun({ phase: 'gameOver' }))).toBeNull();
    expect(dailyRating(dailyRun({ phase: 'floorClear' }))).toBeNull();
    expect(dailyRating(dailyRun({ mode: 'free', dayKey: null, targetFloors: null }))).toBeNull();
  });

  it('awards S for full integrity, 60% motes, and finishing within par', () => {
    const rating = dailyRating(dailyRun());
    expect(rating).not.toBeNull();
    expect(rating).toMatchObject({
      grade: 'S',
      points: 4,
      integrityPoints: 2,
      collectionPoints: 1,
      pacePoints: 1,
      parSteps: 162,
    });
  });

  it('drops to A when exactly one category is missed', () => {
    expect(dailyRating(dailyRun({ motesCollected: 19 }))?.grade).toBe('A');
    expect(dailyRating(dailyRun({ steps: 163 }))?.grade).toBe('A');

    const hurt = dailyRun();
    hurt.floor.player.integrity = 3;
    const rating = dailyRating(hurt);
    expect(rating).toMatchObject({
      grade: 'A',
      points: 3,
      integrityPoints: 1,
      collectionPoints: 1,
      pacePoints: 1,
    });
  });

  it('gives B for two of four points and C for one or zero', () => {
    const fullButSlow = dailyRun({ motesCollected: 0, steps: 300 });
    expect(dailyRating(fullButSlow)).toMatchObject({
      grade: 'B',
      points: 2,
      integrityPoints: 2,
      collectionPoints: 0,
      pacePoints: 0,
    });

    const halfButFast = dailyRun({ motesCollected: 0, steps: 130 });
    halfButFast.floor.player.integrity = 3;
    expect(dailyRating(halfButFast)).toMatchObject({
      grade: 'B',
      points: 2,
      integrityPoints: 1,
      collectionPoints: 0,
      pacePoints: 1,
    });

    const weak = dailyRun({ motesCollected: 0, steps: 300 });
    weak.floor.player.integrity = 3;
    expect(dailyRating(weak)).toMatchObject({ grade: 'C', points: 1, integrityPoints: 1 });

    const zero = dailyRun({ motesCollected: 0, steps: 300 });
    zero.floor.player.integrity = 1;
    const none = dailyRating(zero);
    expect(none).toMatchObject({ grade: 'C', points: 0 });
  });

  it('handles expanded max integrity from stabilizer modules', () => {
    const state = dailyRun({ motesCollected: 0 });
    state.floor.player.maxIntegrity = 6;
    state.floor.player.integrity = 6;
    expect(dailyRating(state)?.integrityPoints).toBe(2);
    state.floor.player.integrity = 3;
    expect(dailyRating(state)?.integrityPoints).toBe(1);
    state.floor.player.integrity = 2;
    expect(dailyRating(state)?.integrityPoints).toBe(0);
  });

  it('formats the breakdown line', () => {
    const rating = dailyRating(dailyRun({ motesCollected: 19, steps: 200 }));
    expect(rating).not.toBeNull();
    expect(formatGradeDetail(rating!)).toBe('完整度 +2/2 · 数据核 +0/1 · 步数 +0/1（≤162 步）');
    expect(formatGradeDetail(rating!, 'en')).toBe('Integrity +2/2 · Motes +0/1 · Pace +0/1 (≤162 steps)');
  });
});

describe('per-floor rating', () => {
  it('rates S for no damage and at least half the motes', () => {
    expect(floorRating(record())).toEqual({ grade: 'S', points: 3 });
  });

  it('rates A for one missing point, B for two points, C for none', () => {
    expect(floorRating(record({ motesCollected: 1 }))).toEqual({ grade: 'A', points: 2 });
    expect(floorRating(record({ integrityLost: 1 }))).toEqual({ grade: 'A', points: 2 });
    expect(floorRating(record({ integrityLost: 1, motesCollected: 1 }))).toEqual({ grade: 'B', points: 1 });
    expect(floorRating(record({ integrityLost: 2, motesCollected: 0 }))).toEqual({ grade: 'C', points: 0 });
  });

  it('handles floors with no motes and maps the full log', () => {
    expect(floorRating(record({ motesCollected: 0, motesTotal: 0 }))).toEqual({ grade: 'A', points: 2 });
    const state = dailyRun({
      floorLog: [
        record({ floor: 1 }),
        record({ floor: 2, integrityLost: 1 }),
        record({ floor: 3, integrityLost: 2, motesCollected: 0 }),
      ],
    });
    expect(floorRatings(state).map((item) => item.grade)).toEqual(['S', 'A', 'C']);
    expect(floorRatings(dailyRun()).map((item) => item.grade)).toEqual([]);
  });
});
