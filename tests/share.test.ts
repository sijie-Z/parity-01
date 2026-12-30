import { describe, expect, it } from 'vitest';
import { buildSeedLink, buildShareText, clearedFloors, sharedSeedFromSearch } from '../src/ui/share';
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

  it('builds a daily summary with mode, score, progress, rating, and seed', () => {
    const state = makeRun(floor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 6,
      phase: 'won',
      score: 3895,
      steps: 133,
      kills: 6,
      shardsCollected: 15,
      shardsAvailable: 15,
      motesCollected: 15,
      motesAvailable: 29,
      seed: 0xabc,
      floorLog: [
        {
          floor: 1,
          steps: 20,
          integrityLost: 0,
          motesCollected: 2,
          motesTotal: 2,
          shardsCollected: 2,
          shardsTotal: 2,
        },
        {
          floor: 2,
          steps: 21,
          integrityLost: 1,
          motesCollected: 1,
          motesTotal: 1,
          shardsCollected: 2,
          shardsTotal: 2,
        },
        {
          floor: 3,
          steps: 22,
          integrityLost: 1,
          motesCollected: 0,
          motesTotal: 5,
          shardsCollected: 2,
          shardsTotal: 2,
        },
        {
          floor: 4,
          steps: 23,
          integrityLost: 0,
          motesCollected: 1,
          motesTotal: 6,
          shardsCollected: 3,
          shardsTotal: 3,
        },
        {
          floor: 5,
          steps: 24,
          integrityLost: 0,
          motesCollected: 4,
          motesTotal: 7,
          shardsCollected: 3,
          shardsTotal: 3,
        },
        {
          floor: 6,
          steps: 23,
          integrityLost: 0,
          motesCollected: 7,
          motesTotal: 8,
          shardsCollected: 3,
          shardsTotal: 3,
        },
      ],
    });
    expect(state.floorLog.reduce((sum, entry) => sum + entry.shardsTotal, 0)).toBe(15);
    expect(state.floorLog.reduce((sum, entry) => sum + entry.motesTotal, 0)).toBe(29);
    const text = buildShareText(state);
    expect(text).toContain('PARITY//01 · 每日回路 2026-12-19');
    expect(text).toContain('回路稳定 · 得分 3895 · 评级 A');
    expect(text).toContain('扇区 6/6');
    expect(text).toContain('校验位 15/15');
    expect(text).toContain('数据核 15/29');
    expect(text).toContain('击破 6');
    expect(text).toContain('步数 133');
    expect(text).toContain('完整度 4/4');
    expect(text).toContain('每层评价 S · A · B · A · S · S');
    expect(text).toContain('种子');
  });

  it('lists equipped modules only when the run picked some', () => {
    const withModules = makeRun(floor, { modules: ['greedy', 'buffer'] });
    expect(buildShareText(withModules)).toContain('模块：数据贪婪 · 缓冲核心');
    expect(buildShareText(makeRun(floor))).not.toContain('模块：');
  });

  it('parses shared seed query parameters and builds seed links', () => {
    expect(sharedSeedFromSearch('')).toBeNull();
    expect(sharedSeedFromSearch('?foo=bar')).toBeNull();
    expect(sharedSeedFromSearch('?seed=')).toBeNull();
    expect(sharedSeedFromSearch('?seed=not-valid!')).toBeNull();
    expect(sharedSeedFromSearch('?seed=3f')).toBe('000003F');
    expect(sharedSeedFromSearch('?seed=000003f')).toBe('000003F');
    expect(sharedSeedFromSearch('?seed=0&x=1')).toBe('0000000');

    expect(buildSeedLink('https://example.com/parity-01/', '000003F')).toBe(
      'https://example.com/parity-01/?seed=000003F',
    );
    expect(buildSeedLink('https://example.com/parity-01/?seed=OLD&foo=1#frag', '000003F')).toBe(
      'https://example.com/parity-01/?seed=000003F&foo=1',
    );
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
    expect(text).not.toContain('评级');
    expect(text).not.toContain('每层评价');
  });

  it('omits rating lines for a daily run that was not completed', () => {
    const state = makeRun(floor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 3,
      phase: 'gameOver',
      score: 120,
      steps: 40,
    });
    const text = buildShareText(state);
    expect(text).toContain('信号中断 · 得分 120');
    expect(text).not.toContain('评级');
  });

  it('builds English summaries for trial, free and daily runs', () => {
    const localFloor = makeFloor(['#SaE#'], { index: 3 });
    const trial = makeRun(localFloor, {
      mode: 'trial',
      trialId: 'gates',
      floorNumber: 1,
      targetFloors: 1,
      phase: 'won',
      steps: 9,
      shardsCollected: 1,
      shardsAvailable: 1,
      motesCollected: 1,
      motesAvailable: 1,
    });
    const trialText = buildShareText(trial, 'en');
    expect(trialText).toContain('PARITY//01 · Trial 01 · Twin Gates');
    expect(trialText).toContain('Trial cleared · 9 steps · 0 flips');
    expect(trialText).toContain('Shards 1/1 · Motes 1/1 · Integrity 4/4');
    expect(buildShareText({ ...trial, phase: 'gameOver' }, 'en')).toContain('Trial aborted');

    const oneFlipTrial = makeRun(makeFloor(['#SaE#'], { index: 3, flips: 2 }), {
      mode: 'trial',
      trialId: 'gates',
      floorNumber: 1,
      targetFloors: 1,
      phase: 'won',
      steps: 9,
    });
    expect(buildShareText(oneFlipTrial, 'en')).toContain('Trial cleared · 9 steps · 1 flip');
    expect(buildShareText(oneFlipTrial, 'en')).not.toContain('1 flips');
    expect(buildShareText(oneFlipTrial)).toContain('步数 9 · 原地翻转 1');

    const free = makeRun(localFloor, {
      mode: 'free',
      modules: ['greedy', 'buffer'],
      floorNumber: 4,
      phase: 'gameOver',
      score: 250,
      steps: 40,
    });
    const freeText = buildShareText(free, 'en');
    expect(freeText).toContain('PARITY//01 · Free Run');
    expect(freeText).toContain('Signal lost · Score 250');
    expect(freeText).toContain('Sectors 3');
    expect(freeText).toContain('Kills 0 · Steps 40');
    expect(freeText).toContain('Modules: Data Greed · Buffer Core');
    expect(freeText).not.toContain('Grade');

    const daily = makeRun(localFloor, {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 3,
      phase: 'gameOver',
      score: 120,
      steps: 40,
    });
    expect(buildShareText(daily, 'en')).toContain('PARITY//01 · Daily Run 2026-12-19');
  });
});
