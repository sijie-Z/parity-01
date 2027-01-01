import { describe, expect, it } from 'vitest';
import { planFloorClear, planGameOver } from '../e2e/helpers';
import { MODULES, rollModuleChoices } from '../src/core/modules';
import {
  formatReplayFrame,
  nextReplaySpeed,
  REPLAY_SPEEDS,
  replayRun,
  replayStepMs,
  type ReplayFrame,
} from '../src/core/replay';
import { advanceFloor, applyAction, createRun, getValidDirections } from '../src/core/rules';
import type { ModuleId, RunState } from '../src/core/types';
import { makeFloor, makeRun, play } from './helpers';

const ALL_MODULES: readonly ModuleId[] = [
  'stabilizer',
  'pulse',
  'greedy',
  'hunter',
  'buffer',
  'overclock',
  'salvage',
  'resonator',
];

/** Clears the current floor with the enemy-aware A* planner used by the browser tests. */
function clearCurrentFloor(start: RunState): RunState {
  const plan = planFloorClear(start);
  if (!plan) return start;
  let current = start;
  for (const action of plan) current = applyAction(current, action).state;
  return current;
}

const playedDaily = new Map<string, RunState>();

/** Plays a deterministic daily run to its end (picking the first offered module each floor). */
function playDaily(dayKey: string): RunState {
  const cached = playedDaily.get(dayKey);
  if (cached) return cached;
  let state = createRun({ mode: 'daily', dayKey });
  while (state.phase === 'playing') {
    state = clearCurrentFloor(state);
    if (state.phase !== 'floorClear') break;
    const offer = rollModuleChoices(state.seed, state.floorNumber);
    state = advanceFloor(state, offer[0]).state;
  }
  playedDaily.set(dayKey, state);
  return state;
}

/** Clears floor 1 of a daily run, then walks into damage until the run ends early on floor 2. */
function loseOnFloorTwo(dayKey: string): RunState {
  let state = createRun({ mode: 'daily', dayKey });
  state = clearCurrentFloor(state);
  if (state.phase !== 'floorClear') throw new Error('floor 1 did not clear');
  const offer = rollModuleChoices(state.seed, state.floorNumber);
  state = advanceFloor(state, offer[0]).state;
  const death = planGameOver(state);
  if (!death) throw new Error('no game-over sequence on floor 2');
  for (const action of death) state = applyAction(state, action).state;
  return state;
}

describe('action log', () => {
  it('records accepted actions in order and skips blocked attempts', () => {
    const floor = makeFloor(['#SaE#']);
    const run = makeRun(floor);

    const blockedMove = applyAction(run, 'left');
    expect(blockedMove.state).toBe(run);
    expect(blockedMove.state.actions).toEqual([]);

    const moved = applyAction(run, 'right').state;
    expect(moved.actions).toEqual(['right']);
    const waited = applyAction(moved, 'wait').state;
    expect(waited.actions).toEqual(['right', 'wait']);
    expect(run.actions).toEqual([]);

    const noFlips = applyAction(makeRun(makeFloor(['#SaE#'], { flips: 0 })), 'wait');
    expect(noFlips.events[0]).toEqual({ type: 'blocked', reason: 'flips' });
    expect(noFlips.state.actions).toEqual([]);
  });

  it('records the action that clears a floor or ends the run', () => {
    const cleared = play(makeRun(makeFloor(['#SaE#'])), ['right', 'right']).state;
    expect(cleared.phase).toBe('floorClear');
    expect(cleared.actions).toEqual(['right', 'right']);

    const lethal = applyAction(makeRun(makeFloor(['#SyaE#'], { integrity: 1 })), 'right');
    expect(lethal.state.phase).toBe('gameOver');
    expect(lethal.state.actions).toEqual(['right']);
  });

  it('records the effective module pick after each cleared floor', () => {
    const cleared = play(makeRun(makeFloor(['#SaE#'])), ['right', 'right']).state;
    const offered = rollModuleChoices(cleared.seed, 1);
    const pick = offered[0]!;
    const snapshot = structuredClone(cleared);

    const advanced = advanceFloor(cleared, pick).state;
    expect(advanced.modulePicks).toEqual([pick]);
    expect(cleared).toEqual(snapshot);

    const notOffered = ALL_MODULES.find((id) => !offered.includes(id))!;
    expect(advanceFloor(cleared, notOffered).state.modulePicks).toEqual([null]);
    expect(advanceFloor(cleared).state.modulePicks).toEqual([null]);

    const finalFloor = makeRun(makeFloor(['#SaE#'], { index: 6 }), {
      mode: 'daily',
      dayKey: '2026-12-19',
      targetFloors: 6,
      floorNumber: 6,
      phase: 'floorClear',
    });
    const won = advanceFloor(finalFloor, 'pulse').state;
    expect(won.phase).toBe('won');
    expect(won.modulePicks).toEqual([]);
  });
});

describe('replayRun', { timeout: 30_000 }, () => {
  it('reproduces a full daily win frame by frame without touching the source', () => {
    const finalState = playDaily('2026-12-22');
    expect(finalState.phase).toBe('won');
    expect(finalState.modulePicks).toHaveLength(5);
    const snapshot = structuredClone(finalState);

    const frames = replayRun(finalState);
    expect(finalState).toEqual(snapshot);

    const fresh = createRun({ mode: 'daily', dayKey: '2026-12-22' });
    expect(frames[0]).toMatchObject({ kind: 'start', action: null, module: null, events: [] });
    expect(frames[0]!.state).toEqual(fresh);
    expect(frames[0]!.state).not.toBe(fresh);

    const actionFrames = frames.filter((frame) => frame.kind === 'action');
    expect(actionFrames.map((frame) => frame.action)).toEqual(finalState.actions);
    expect(actionFrames.at(-1)!.state.phase).toBe('floorClear');

    const advanceFrames = frames.filter((frame) => frame.kind === 'advance');
    expect(advanceFrames.map((frame) => frame.module)).toEqual([...finalState.modulePicks, null]);
    expect(advanceFrames.at(-1)!.events.map((event) => event.type)).toContain('win');

    const last = frames.at(-1)!;
    expect(last.kind).toBe('advance');
    expect(last.state).toEqual(finalState);
    expect(last.state.phase).toBe('won');
    expect(replayRun(finalState)).toEqual(frames);
  });

  it('reproduces a lost run up to its game-over action', () => {
    const lost = loseOnFloorTwo('2026-12-22');
    expect(lost.phase).toBe('gameOver');

    const frames = replayRun(lost);
    const last = frames.at(-1)!;
    expect(last.kind).toBe('action');
    expect(last.state.phase).toBe('gameOver');
    expect(last.events.some((event) => event.type === 'gameOver')).toBe(true);
    expect(last.state).toEqual(lost);
    expect(frames.some((frame) => frame.kind === 'advance')).toBe(true);
  });

  it('replays a free-mode run that is still in progress', () => {
    const initial = createRun({ mode: 'free', seed: 42 });
    let state = initial;
    state = applyAction(state, getValidDirections(state)[0]!).state;
    state = applyAction(state, 'wait').state;
    expect(state.phase).toBe('playing');
    expect(state.actions).toHaveLength(2);

    const frames = replayRun(state);
    expect(frames).toHaveLength(3);
    expect(frames[0]!.state).toEqual(initial);
    expect(frames[0]!.state).not.toBe(initial);
    expect(frames.at(-1)!.state).toEqual(state);
  });

  it('skips recorded actions that are blocked and ignores trailing actions after the run ends', () => {
    const finalState = playDaily('2026-12-22');
    const frames = replayRun(finalState);

    // The daily start cell sits on the bottom row, so "down" is always a wall and must be skipped.
    const tampered = replayRun({ ...finalState, actions: ['down', ...finalState.actions] });
    expect(tampered.map((frame) => frame.action)).toEqual(frames.map((frame) => frame.action));
    expect(tampered.at(-1)!.state.phase).toBe('won');

    const trailing = replayRun({ ...finalState, actions: [...finalState.actions, 'up', 'right', 'wait'] });
    expect(trailing).toHaveLength(frames.length);
    expect(trailing.at(-1)!.state.phase).toBe('won');
  });
});

describe('formatReplayFrame', { timeout: 30_000 }, () => {
  it('labels start, moves, floor advances, and results', () => {
    const base = makeRun(makeFloor(['#SaE#']));
    const start: ReplayFrame = { kind: 'start', action: null, module: null, state: base, events: [] };
    expect(formatReplayFrame(start)).toBe('起点 · 扇区 01');

    const actionLabels = {
      up: '向上移动',
      down: '向下移动',
      left: '向左移动',
      right: '向右移动',
      wait: '原地翻转',
    };
    for (const [action, label] of Object.entries(actionLabels)) {
      const frame: ReplayFrame = {
        kind: 'action',
        action: action as keyof typeof actionLabels,
        module: null,
        state: base,
        events: [],
      };
      expect(formatReplayFrame(frame)).toBe(`${label} · 扇区 01`);
    }

    expect(
      formatReplayFrame({
        kind: 'action',
        action: 'right',
        module: null,
        state: { ...base, phase: 'floorClear' },
        events: [],
      }),
    ).toBe('向右移动 · 扇区 01 清除');
    expect(
      formatReplayFrame({
        kind: 'action',
        action: 'right',
        module: null,
        state: { ...base, phase: 'gameOver' },
        events: [],
      }),
    ).toBe('向右移动 · 信号中断');

    const nextFloor = { ...base, floorNumber: 2 };
    expect(
      formatReplayFrame({ kind: 'advance', action: null, module: null, state: nextFloor, events: [] }),
    ).toBe('进入扇区 02');
    expect(
      formatReplayFrame({ kind: 'advance', action: null, module: 'pulse', state: nextFloor, events: [] }),
    ).toBe('进入扇区 02 · 装配脉冲电容');
    expect(
      formatReplayFrame({
        kind: 'advance',
        action: null,
        module: null,
        state: { ...base, phase: 'won' },
        events: [],
      }),
    ).toBe('回路稳定 · 结算');

    expect(formatReplayFrame(start, 'en')).toBe('Start · Sector 01');
    expect(
      formatReplayFrame({ kind: 'action', action: 'up', module: null, state: base, events: [] }, 'en'),
    ).toBe('Move up · Sector 01');
    expect(
      formatReplayFrame(
        {
          kind: 'action',
          action: 'right',
          module: null,
          state: { ...base, phase: 'floorClear' },
          events: [],
        },
        'en',
      ),
    ).toBe('Move right · Sector 01 cleared');
    expect(
      formatReplayFrame(
        { kind: 'action', action: 'wait', module: null, state: { ...base, phase: 'gameOver' }, events: [] },
        'en',
      ),
    ).toBe('Flip in place · Signal lost');
    expect(
      formatReplayFrame(
        { kind: 'advance', action: null, module: 'pulse', state: nextFloor, events: [] },
        'en',
      ),
    ).toBe('Enter sector 02 · Pulse Capacitor equipped');
    expect(
      formatReplayFrame(
        { kind: 'advance', action: null, module: null, state: { ...base, phase: 'won' }, events: [] },
        'en',
      ),
    ).toBe('Run stable · Results');

    const trialBase: RunState = { ...base, mode: 'trial', trialId: 'gates' };
    expect(
      formatReplayFrame({ kind: 'start', action: null, module: null, state: trialBase, events: [] }, 'en'),
    ).toBe('Start · Trial');
    expect(
      formatReplayFrame(
        {
          kind: 'action',
          action: 'wait',
          module: null,
          state: { ...trialBase, phase: 'floorClear' },
          events: [],
        },
        'en',
      ),
    ).toBe('Flip in place · Trial cleared');
    expect(
      formatReplayFrame(
        {
          kind: 'action',
          action: 'wait',
          module: null,
          state: { ...trialBase, phase: 'gameOver' },
          events: [],
        },
        'en',
      ),
    ).toBe('Flip in place · Trial aborted');
    expect(
      formatReplayFrame(
        { kind: 'advance', action: null, module: null, state: { ...trialBase, phase: 'won' }, events: [] },
        'en',
      ),
    ).toBe('Trial cleared · Results');
  });

  it('labels real frames from a replay', () => {
    const won = playDaily('2026-12-22');
    const frames = replayRun(won);
    expect(formatReplayFrame(frames[0]!)).toBe('起点 · 扇区 01');
    const advances = frames.filter((frame) => frame.kind === 'advance');
    expect(formatReplayFrame(advances[0]!)).toBe(`进入扇区 02 · 装配${MODULES[won.modulePicks[0]!].name}`);
    expect(formatReplayFrame(advances.at(-1)!)).toBe('回路稳定 · 结算');
    const cleared = frames.find((frame) => frame.kind === 'action' && frame.state.phase === 'floorClear')!;
    expect(formatReplayFrame(cleared)).toMatch(/ · 扇区 \d\d 清除$/);

    const lost = loseOnFloorTwo('2026-12-22');
    const lostFrames = replayRun(lost);
    expect(formatReplayFrame(lostFrames.at(-1)!)).toMatch(/ · 信号中断$/);
  });

  it('computes playback delays and cycles through replay speeds', () => {
    expect(REPLAY_SPEEDS).toEqual([1, 2, 4]);
    expect(replayStepMs(1)).toBe(420);
    expect(replayStepMs(2)).toBe(210);
    expect(replayStepMs(4)).toBe(105);
    expect(nextReplaySpeed(1)).toBe(2);
    expect(nextReplaySpeed(2)).toBe(4);
    expect(nextReplaySpeed(4)).toBe(1);
  });
});
