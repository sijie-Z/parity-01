import { describe, expect, it } from 'vitest';
import { earnedAchievements } from '../src/core/achievements';
import { BALANCE, targetFloorsFor } from '../src/core/balance';
import { applyRunResult, defaultSave, normalizeSave } from '../src/core/progress';
import { formatReplayFrame, replayRun } from '../src/core/replay';
import { isResumable, normalizeRunState } from '../src/core/resume';
import { advanceFloor, applyAction, createRun } from '../src/core/rules';
import { sectorThemeById } from '../src/core/sector-theme';
import { solveFloor } from '../src/core/solver';
import {
  buildTrialFloor,
  isTrialId,
  runTheme,
  TRIALS,
  trialById,
  trialFlipsUsed,
  type TrialDef,
} from '../src/core/trials';
import type { RunState } from '../src/core/types';
import { buildShareText } from '../src/ui/share';
import { planFloorClear } from '../e2e/helpers';
import { makeFloor, makeRun } from './helpers';

function clearedTrial(trial: TrialDef): RunState {
  let state = createRun({ mode: 'trial', trialId: trial.id });
  const plan = planFloorClear(state);
  expect(plan, `trial ${trial.id} should be clearable`).not.toBeNull();
  for (const action of plan!) state = applyAction(state, action).state;
  expect(state.phase).toBe('floorClear');
  return state;
}

function wonTrial(trial: TrialDef): RunState {
  const cleared = clearedTrial(trial);
  const won = advanceFloor(cleared).state;
  expect(won.phase).toBe('won');
  return won;
}

describe('trial definitions and floors', () => {
  it('exposes eight distinct handcrafted trials with lookup helpers', () => {
    expect(TRIALS).toHaveLength(8);
    expect(TRIALS.map((trial) => trial.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(TRIALS.map((trial) => trial.id)).size).toBe(8);
    expect(new Set(TRIALS.map((trial) => trial.name)).size).toBe(8);
    expect(new Set(TRIALS.map((trial) => trial.nameEn)).size).toBe(8);
    expect(new Set(TRIALS.map((trial) => trial.seed)).size).toBe(8);
    for (const trial of TRIALS) {
      expect(trial.name.length).toBeGreaterThan(0);
      expect(trial.brief.length).toBeGreaterThan(0);
      expect(trial.nameEn.length).toBeGreaterThan(0);
      expect(trial.briefEn.length).toBeGreaterThan(0);
      expect(isTrialId(trial.id)).toBe(true);
      expect(trialById(trial.id)).toBe(trial);
    }
    expect(isTrialId('unknown')).toBe(false);
    expect(isTrialId(null)).toBe(false);
    expect(isTrialId(1)).toBe(false);
    expect(targetFloorsFor('trial')).toBe(1);
    expect(targetFloorsFor('daily')).toBe(BALANCE.dailyFloors);
    expect(targetFloorsFor('free')).toBeNull();
  });

  it('builds deterministic floors from each trial map', () => {
    for (const trial of TRIALS) {
      const floor = buildTrialFloor(trial);
      expect(floor).toEqual(buildTrialFloor(trial));
      expect(floor.width).toBe(floor.height);
      expect([7, 9]).toContain(floor.width);
      expect(floor.tiles).toHaveLength(floor.width * floor.height);
      for (let i = 0; i < floor.width; i += 1) {
        expect(floor.tiles[i]!.type).toBe('wall');
        expect(floor.tiles[(floor.height - 1) * floor.width + i]!.type).toBe('wall');
        expect(floor.tiles[i * floor.width]!.type).toBe('wall');
        expect(floor.tiles[i * floor.width + floor.width - 1]!.type).toBe('wall');
      }
      expect(floor.tiles[floor.player.pos.y * floor.width + floor.player.pos.x]!.type).toBe('floor');
      expect(floor.tiles[floor.exit.y * floor.width + floor.exit.x]!.type).toBe('exit');
      expect(floor.player.parity).toBe(0);
      expect(floor.player.integrity).toBe(BALANCE.startIntegrity);
      expect(floor.player.maxIntegrity).toBe(BALANCE.maxIntegrity);
      expect(floor.player.flips).toBe(BALANCE.startFlips);
      expect(floor.exitOpen).toBe(false);
      expect(floor.shardsTotal).toBeGreaterThanOrEqual(1);
      expect(floor.shardsTotal).toBe(floor.items.filter((item) => item.kind === 'shard').length);
      expect(floor.motesTotal).toBe(floor.items.filter((item) => item.kind === 'mote').length);
      expect(floor.capacitorsTotal).toBe(floor.tiles.filter((tile) => tile.type === 'capacitor').length);
    }
  });

  it('features sentinels and a splitting core in the sixth trial', () => {
    const echo = trialById('echo');
    expect(echo.index).toBe(6);
    expect(echo.nameEn).toBe('Echo Watch');
    expect(echo.theme).toBe('copper');
    const floor = buildTrialFloor(echo);
    expect([floor.width, floor.height]).toEqual([9, 9]);
    expect(floor.enemies.map((enemy) => `${enemy.kind}:${enemy.parity}`)).toEqual([
      'sentinel:0',
      'sentinel:1',
      'splitter:1',
      'sentinel:1',
    ]);
    expect(floor.tiles.filter((tile) => tile.type === 'gate')).toHaveLength(3);
    expect(floor.shardsTotal).toBe(2);

    let state = createRun({ mode: 'trial', trialId: 'echo' });
    const plan = planFloorClear(state);
    expect(plan).not.toBeNull();
    const spawnedCounts: number[] = [];
    for (const action of plan!) {
      const next = applyAction(state, action);
      for (const event of next.events) {
        if (event.type === 'enemiesSpawned') spawnedCounts.push(event.spawned.length);
      }
      state = next.state;
    }
    expect(spawnedCounts).toEqual([1]);
    expect(state.phase).toBe('floorClear');
    expect(state.kills).toBe(2);
    expect(state.floor.integrityLost).toBe(0);
    expect(trialFlipsUsed(state)).toBe(0);
  });

  it('features phase mirrors and alternating gates in the seventh trial', () => {
    const mirror = trialById('mirror');
    expect(mirror.index).toBe(7);
    expect(mirror.nameEn).toBe('Mirror Gallery');
    expect(mirror.theme).toBe('violet');
    const floor = buildTrialFloor(mirror);
    expect([floor.width, floor.height]).toEqual([9, 9]);
    expect(floor.tiles.filter((tile) => tile.type === 'inverter')).toHaveLength(4);
    expect(floor.tiles.filter((tile) => tile.type === 'gate')).toHaveLength(4);
    expect(floor.enemies).toHaveLength(0);
    expect(floor.shardsTotal).toBe(2);
    expect(floor.motesTotal).toBe(1);
    expect(floor.capacitorsTotal).toBe(1);

    const stripped = { ...mirror, map: mirror.map.map((row) => row.replace(/i/g, '.')) };
    expect(solveFloor(buildTrialFloor(stripped), BALANCE.generator.maxSolveHpLoss).solved).toBe(false);

    const run = createRun({ mode: 'trial', trialId: 'mirror' });
    const solved = solveFloor(run.floor, 0);
    expect(solved.solved).toBe(true);
    expect(solved.minHpLoss).toBe(0);

    const plan = planFloorClear(run);
    expect(plan).not.toBeNull();
    expect(plan).toHaveLength(16);
    let state = run;
    let inverted = 0;
    for (const action of plan!) {
      const next = applyAction(state, action);
      inverted += next.events.filter((event) => event.type === 'inverted').length;
      state = next.state;
    }
    expect(state.phase).toBe('floorClear');
    expect(inverted).toBe(4);
    expect(state.floor.integrityLost).toBe(0);
    expect(trialFlipsUsed(state)).toBe(0);
    expect(state.shardsCollected).toBe(2);
    expect(state.score).toBe(200);
  });

  it('features three mirrored lanes with alternating gates in the eighth trial', () => {
    const prism = trialById('prism');
    expect(prism.index).toBe(8);
    expect(prism.nameEn).toBe('Prism Gallery');
    expect(prism.theme).toBe('violet');
    const floor = buildTrialFloor(prism);
    expect([floor.width, floor.height]).toEqual([9, 9]);
    expect(floor.tiles.filter((tile) => tile.type === 'inverter')).toHaveLength(6);
    expect(floor.tiles.filter((tile) => tile.type === 'gate')).toHaveLength(7);
    expect(floor.tiles.filter((tile) => tile.type === 'static')).toHaveLength(1);
    expect(floor.enemies).toHaveLength(0);
    expect(floor.shardsTotal).toBe(2);
    expect(floor.motesTotal).toBe(1);
    expect(floor.capacitorsTotal).toBe(2);

    const stripped = { ...prism, map: prism.map.map((row) => row.replace(/i/g, '.')) };
    expect(solveFloor(buildTrialFloor(stripped), BALANCE.generator.maxSolveHpLoss).solved).toBe(false);

    const run = createRun({ mode: 'trial', trialId: 'prism' });
    const solved = solveFloor(run.floor, 0);
    expect(solved.solved).toBe(true);
    expect(solved.minHpLoss).toBe(0);

    const plan = planFloorClear(run);
    expect(plan).not.toBeNull();
    expect(plan).toHaveLength(25);
    let state = run;
    let inverted = 0;
    for (const action of plan!) {
      const next = applyAction(state, action);
      inverted += next.events.filter((event) => event.type === 'inverted').length;
      state = next.state;
    }
    expect(state.phase).toBe('floorClear');
    expect(inverted).toBe(4);
    expect(state.floor.integrityLost).toBe(0);
    expect(trialFlipsUsed(state)).toBe(1);
    expect(state.shardsCollected).toBe(2);
    expect(state.motesCollected).toBe(1);
    expect(state.capacitorsCharged).toBe(1);
    expect(state.score).toBe(245);
  });

  it('parses every supported map glyph and rejects malformed maps', () => {
    const trial: TrialDef = {
      ...TRIALS[0]!,
      map: ['############', '#SghstpqmiE#', '#01xycd45..#', '#LMKNkn.a..#', '############'],
    };
    const floor = buildTrialFloor(trial);
    const tileAt = (x: number, y: number) => floor.tiles[y * floor.width + x]!;
    expect(floor.width).toBe(12);
    expect(floor.height).toBe(5);
    expect(floor.player.pos).toEqual({ x: 1, y: 1 });
    expect(floor.exit).toEqual({ x: 10, y: 1 });
    expect(floor.enemies.map((enemy) => `${enemy.kind}:${enemy.parity}`)).toEqual([
      'glitch:0',
      'glitch:1',
      'sentinel:0',
      'sentinel:1',
      'splitter:0',
      'splitter:1',
    ]);
    expect(floor.items.map((item) => item.kind)).toEqual(['mote', 'shard']);
    expect(floor.shardsTotal).toBe(1);
    expect(floor.motesTotal).toBe(1);
    expect(floor.capacitorsTotal).toBe(2);
    expect(tileAt(1, 2)).toEqual({ type: 'gate', parity: 0 });
    expect(tileAt(2, 2)).toEqual({ type: 'gate', parity: 1 });
    expect(tileAt(3, 2)).toEqual({ type: 'static', parity: 0 });
    expect(tileAt(4, 2)).toEqual({ type: 'static', parity: 1 });
    expect(tileAt(5, 2)).toEqual({ type: 'capacitor', parity: 0, spent: false });
    expect(tileAt(6, 2)).toEqual({ type: 'capacitor', parity: 1, spent: false });
    expect(tileAt(7, 2)).toEqual({ type: 'portal', role: 'entry', pairId: 2, parity: 0 });
    expect(tileAt(8, 2)).toEqual({ type: 'portal', role: 'exit', pairId: 2 });
    expect(tileAt(9, 1)).toEqual({ type: 'inverter' });
    expect(tileAt(1, 3)).toEqual({ type: 'plate', linkId: 1, pressed: false });
    expect(tileAt(2, 3)).toEqual({ type: 'plate', linkId: 2, pressed: false });
    expect(tileAt(3, 3)).toEqual({ type: 'shutter', linkId: 1, open: false });
    expect(tileAt(4, 3)).toEqual({ type: 'shutter', linkId: 2, open: false });
    expect(tileAt(5, 3)).toEqual({ type: 'shutter', linkId: 1, open: true });
    expect(tileAt(6, 3)).toEqual({ type: 'shutter', linkId: 2, open: true });

    const base = TRIALS[0]!;
    expect(() => buildTrialFloor({ ...base, map: ['###', '#S#', '###'] })).toThrow('map is too small');
    expect(() =>
      buildTrialFloor({
        ...base,
        map: ['#######', '#S...E#', '#..a..#', '#....#', '#######'],
      }),
    ).toThrow('ragged rows');
    expect(() =>
      buildTrialFloor({
        ...base,
        map: ['#######', '#S?..E#', '#..a..#', '#.....#', '#######'],
      }),
    ).toThrow('unknown tile');
    expect(() =>
      buildTrialFloor({
        ...base,
        map: ['#######', '#.....#', '#..aE.#', '#.....#', '#######'],
      }),
    ).toThrow('missing a start');
    expect(() =>
      buildTrialFloor({
        ...base,
        map: ['#######', '#S....#', '#..a..#', '#.....#', '#######'],
      }),
    ).toThrow('missing an exit');
    expect(() =>
      buildTrialFloor({
        ...base,
        map: ['#######', '#S...E#', '#.....#', '#.....#', '#######'],
      }),
    ).toThrow('needs at least one shard');
  });

  it('creates trial runs without seeds, days or multi-floor targets', () => {
    for (const trial of TRIALS) {
      const run = createRun({ mode: 'trial', trialId: trial.id });
      expect(run.mode).toBe('trial');
      expect(run.trialId).toBe(trial.id);
      expect(run.seed).toBe(trial.seed);
      expect(run.dayKey).toBeNull();
      expect(run.floorNumber).toBe(1);
      expect(run.targetFloors).toBe(1);
      expect(run.phase).toBe('playing');
      expect(run.floor).toEqual(buildTrialFloor(trial));
    }
    const fallback = createRun({ mode: 'trial' });
    expect(fallback.trialId).toBe(TRIALS[0]!.id);
    expect(createRun({ mode: 'free', seed: 3 }).trialId).toBeNull();
    expect(createRun({ mode: 'daily', dayKey: '2026-12-19' }).trialId).toBeNull();
  });

  it('uses the trial theme and counts in-place flips', () => {
    for (const trial of TRIALS) {
      const run = createRun({ mode: 'trial', trialId: trial.id });
      expect(runTheme(run)).toEqual(sectorThemeById(trial.theme));
      expect(trialFlipsUsed(run)).toBe(0);
    }
    const gates = createRun({ mode: 'trial', trialId: 'gates' });
    const waited = applyAction(gates, 'wait').state;
    expect(trialFlipsUsed(waited)).toBe(1);
    expect(runTheme(createRun({ mode: 'free', seed: 1, dayKey: null }))).toEqual(sectorThemeById('space'));
  });
});

describe('trial gameplay', () => {
  it('keeps every trial statically solvable and clearable under real rules', () => {
    for (const trial of TRIALS) {
      const run = createRun({ mode: 'trial', trialId: trial.id });
      expect(solveFloor(run.floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
      const cleared = clearedTrial(trial);
      expect(cleared.floorNumber).toBe(1);
      expect(cleared.floorLog).toHaveLength(1);
      expect(cleared.floorLog[0]!.floor).toBe(1);
      expect(cleared.actions.filter((action) => action === 'wait')).toHaveLength(trialFlipsUsed(cleared));
      const won = advanceFloor(cleared).state;
      expect(won.phase).toBe('won');
      expect(won.score).toBeGreaterThan(0);
    }
  });

  it('replays trial runs with trial captions', () => {
    const won = wonTrial(TRIALS[0]!);
    const frames = replayRun(won);
    expect(frames[0]!.state.mode).toBe('trial');
    expect(frames[0]!.state.trialId).toBe('gates');
    expect(formatReplayFrame(frames[0]!)).toBe('起点 · 试炼');
    expect(frames.at(-1)!.state.phase).toBe('won');
    expect(formatReplayFrame(frames.at(-1)!)).toBe('试炼通过 · 结算');
    const clearedFrame = frames.find((frame) => frame.state.phase === 'floorClear')!;
    expect(formatReplayFrame(clearedFrame)).toContain('试炼完成');
  });

  it('formats trial captions for game over and builds share text', () => {
    const floor = makeFloor(['#######', '#SyE###', '#######'], { integrity: 1 });
    const state = makeRun(floor, { mode: 'trial', trialId: 'gates', targetFloors: 1 });
    const over = applyAction(state, 'right').state;
    expect(over.phase).toBe('gameOver');
    expect(
      formatReplayFrame({ kind: 'action', action: 'right', module: null, state: over, events: [] }),
    ).toBe('向右移动 · 试炼中断');

    const won = wonTrial(TRIALS[0]!);
    const text = buildShareText(won);
    expect(text).toContain('PARITY//01 · 试炼 01 · 双闸初试');
    expect(text).toContain('试炼通过 · 步数');
    expect(text).toContain('原地翻转');
    const lostText = buildShareText(over);
    expect(lostText).toContain('试炼中断');
  });
});

describe('trial progress, resume and achievements', () => {
  it('records best steps and flips only for cleared trials and keeps the minima', () => {
    const base = defaultSave();
    const cleared = clearedTrial(TRIALS[0]!);
    const lost = applyRunResult(base, cleared);
    expect(lost.progress.trials.gates).toBeUndefined();
    expect(lost.progress.totalRuns).toBe(1);

    const won = advanceFloor(cleared).state;
    const first = applyRunResult(base, won);
    expect(first.progress.trials.gates).toEqual({
      bestSteps: won.steps,
      bestFlips: trialFlipsUsed(won),
    });
    expect(first.progress.totalWins).toBe(0);

    const slower = structuredClone(won);
    slower.steps += 4;
    slower.floor.player.flips = Math.max(0, slower.floor.player.flips - 1);
    const second = applyRunResult(first, slower);
    expect(second.progress.trials.gates).toEqual({
      bestSteps: won.steps,
      bestFlips: trialFlipsUsed(won),
    });

    const faster = structuredClone(won);
    faster.steps = Math.max(1, faster.steps - 2);
    faster.floor.player.flips = Math.min(BALANCE.startFlips, faster.floor.player.flips + 1);
    const third = applyRunResult(second, faster);
    expect(third.progress.trials.gates).toEqual({
      bestSteps: faster.steps,
      bestFlips: trialFlipsUsed(faster),
    });
  });

  it('normalizes trial records and keeps legacy saves compatible', () => {
    const legacy = normalizeSave({ progress: { bestFree: 10 } });
    expect(legacy.progress.trials).toEqual({});

    const normalized = normalizeSave({
      progress: {
        trials: {
          gates: { bestSteps: 9, bestFlips: 1 },
          hazards: { bestSteps: -1, bestFlips: 0 },
          portal: { bestSteps: 1.5, bestFlips: 0 },
          shutter: 'fast',
          unknown: { bestSteps: 1, bestFlips: 1 },
        },
      },
    });
    expect(normalized.progress.trials).toEqual({ gates: { bestSteps: 9, bestFlips: 1 } });
    expect(normalizeSave({ progress: { trials: 'nope' } }).progress.trials).toEqual({});
  });

  it('resumes trial snapshots while rejecting mismatched trial metadata', () => {
    const gates = createRun({ mode: 'trial', trialId: 'gates' });
    const moved = applyAction(gates, 'down').state;
    const restored = normalizeRunState(JSON.parse(JSON.stringify(moved)) as unknown);
    expect(restored).toEqual(moved);
    expect(isResumable(restored!, '2030-01-01')).toBe(true);

    const raw = JSON.parse(JSON.stringify(gates)) as Record<string, unknown>;
    expect(normalizeRunState({ ...raw, trialId: 'bogus' })).toBeNull();
    expect(normalizeRunState({ ...raw, trialId: null })).toBeNull();
    expect(normalizeRunState({ ...raw, dayKey: '2026-12-19' })).toBeNull();
    expect(normalizeRunState({ ...raw, targetFloors: 6 })).toBeNull();

    const free = JSON.parse(
      JSON.stringify(makeRun(makeFloor(['######', '#S.aE#', '#....#', '#....#', '######']))),
    ) as Record<string, unknown>;
    expect(normalizeRunState({ ...free, trialId: 'gates' })).toBeNull();
    const { trialId: _trialId, ...legacyFree } = free;
    const legacy = normalizeRunState(legacyFree);
    expect(legacy).not.toBeNull();
    expect(legacy!.trialId).toBeNull();
  });

  it('does not award daily-win achievements for trial runs', () => {
    const won = wonTrial(TRIALS[0]!);
    const earned = earnedAchievements(defaultSave().progress, won);
    expect(earned).toContain('flawless-floor');
    expect(earned).not.toContain('first-stable');
    expect(earned).not.toContain('grade-s');
  });

  it('unlocks trial-master after clearing all eight trials under real rules', () => {
    let save = defaultSave();
    TRIALS.forEach((trial, index) => {
      save = applyRunResult(save, wonTrial(trial));
      if (index < TRIALS.length - 1) {
        expect(save.progress.achievements).not.toContain('trial-master');
      }
    });
    expect(Object.keys(save.progress.trials).sort()).toEqual(TRIALS.map((trial) => trial.id).sort());
    expect(save.progress.achievements).toContain('trial-master');
  });
});
