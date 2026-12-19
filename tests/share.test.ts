import { describe, expect, it } from 'vitest';
import { buildShareText, clearedFloors } from '../src/ui/share';
import { makeFloor, makeRun } from './helpers';

const floor = makeFloor(['#SaE#'], { index: 3 });

describe('share helpers', () => {
  it('counts cleared floors for each phase', () => {
    expect(clearedFloors(makeRun(floor, { phase: 'playing', floorNumber: 3 }))).toBe(2);
    expect(clearedFloors(makeRun(floor, { phase: 'floorClear', floorNumber: 3 }))).toBe(3);
    expect(clearedFloors(makeRun(floor, { phase: 'gameOver', floorNumber: 3 }))).toBe(2);
    expect(clearedFloors(makeRun(floor, { phase: 'gameOver', floorNumber: 1 }))).toBe(0);
    expect(clearedFloors(makeRun(floor, { phase: 'won', floorNumber: 6 }))).toBe(6);
  });

  it('builds a daily summary with mode, score, progress, and seed', () => {
    const state = makeRun(floor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 6,
      phase: 'won',
      score: 3895,
      steps: 133,
      kills: 6,
      shardsCollected: 14,
      shardsAvailable: 14,
      motesCollected: 15,
      motesAvailable: 33,
      seed: 0xabc,
    });
    const text = buildShareText(state);
    expect(text).toContain('PARITY//01 · 每日回路 2026-12-19');
    expect(text).toContain('回路稳定 · 得分 3895');
    expect(text).toContain('扇区 6/6');
    expect(text).toContain('校验位 14/14');
    expect(text).toContain('数据核 15/33');
    expect(text).toContain('击破 6');
    expect(text).toContain('步数 133');
    expect(text).toContain('完整度 4/4');
    expect(text).toContain('种子');
  });

  it('lists equipped modules only when the run picked some', () => {
    const withModules = makeRun(floor, { modules: ['greedy', 'buffer'] });
    expect(buildShareText(withModules)).toContain('模块：数据贪婪 · 缓冲核心');
    expect(buildShareText(makeRun(floor))).not.toContain('模块：');
  });

  it('builds a free-run summary with a live seed code and lost-run state', () => {
    const state = makeRun(floor, {
      mode: 'free',
      seed: 1,
      floorNumber: 4,
      phase: 'gameOver',
      score: 250,
      steps: 40,
      shardsCollected: 3,
      shardsAvailable: 7,
      motesCollected: 2,
      motesAvailable: 9,
    });
    state.floor.player.integrity = 0;
    const text = buildShareText(state);
    expect(text).toContain('PARITY//01 · 自由回路');
    expect(text).toContain('信号中断 · 得分 250');
    expect(text).toContain('扇区 3');
    expect(text).toContain('完整度 0/4');
    expect(text).toContain('种子 0000001');
  });
});
