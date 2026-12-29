import { describe, expect, it } from 'vitest';
import { hintForState } from '../src/core/hint';
import { applyAction, createRun } from '../src/core/rules';
import { solveFloor } from '../src/core/solver';
import { resolveFloor } from '../src/core/tutorial';
import type { Action, RunState } from '../src/core/types';
import { makeFloor, makeRun, play } from './helpers';

describe('hintForState', () => {
  it('returns the first action of a static solve from the current state', () => {
    const daily = createRun({ mode: 'daily', dayKey: '2026-12-26' });
    const solved = solveFloor(daily.floor, daily.floor.player.integrity - 1);
    expect(solved.solved).toBe(true);
    const hint = hintForState(daily);
    expect(hint).toEqual({ action: solved.path[0], solvable: true });
    expect(hint.action).toBe('up');

    const next = applyAction(daily, hint.action!).state;
    const nextSolved = solveFloor(next.floor, next.floor.player.integrity - 1);
    expect(hintForState(next)).toEqual({ action: nextSolved.path[0], solvable: true });

    for (const seed of [1, 42]) {
      for (const floorNumber of [3, 5, 8]) {
        const floor = resolveFloor(seed, floorNumber);
        const floorSolved = solveFloor(floor, floor.player.integrity - 1);
        expect(floorSolved.solved, `seed ${seed} floor ${floorNumber}`).toBe(true);
        const state: RunState = {
          ...createRun({ mode: 'free', seed }),
          floor,
          floorNumber,
          shardsAvailable: floor.shardsTotal,
          motesAvailable: floor.motesTotal,
        };
        expect(hintForState(state).action, `seed ${seed} floor ${floorNumber}`).toBe(
          floorSolved.path[0] ?? null,
        );
      }
    }
  });

  it('suggests waiting when a gate needs an in-place flip first', () => {
    const floor = makeFloor(['######', '#S0.E#', '######']);
    expect(hintForState(makeRun(floor))).toEqual({ action: 'wait', solvable: true });
  });

  it('uses remaining flips and integrity so it never suggests a lethal static route', () => {
    const floor = makeFloor(['#####', '#SyE#', '#####']);
    expect(hintForState(makeRun(floor))).toEqual({ action: 'wait', solvable: true });

    const noFlips = makeFloor(['#####', '#SyE#', '#####'], { flips: 0 });
    expect(hintForState(makeRun(noFlips))).toEqual({ action: 'right', solvable: true });

    const fragile = makeFloor(['#####', '#SyE#', '#####'], { flips: 0, integrity: 1 });
    expect(hintForState(makeRun(fragile))).toEqual({ action: null, solvable: false });
  });

  it('returns no hint when enemies block every route or the run is not playing', () => {
    const blocked = makeRun(makeFloor(['#####', '#SgE#', '#####']));
    expect(hintForState(blocked)).toEqual({ action: null, solvable: false });

    const cleared: RunState = { ...makeRun(makeFloor(['#####', '#SaE#', '#####'])), phase: 'floorClear' };
    expect(hintForState(cleared)).toEqual({ action: null, solvable: false });
  });

  it('never suggests a step that ends the run in the enemy phase', () => {
    const map = ['#######', '#S....#', '#.###.#', '#t..a.#', '#.###.#', '#....E#', '#######'];
    const start = makeRun(makeFloor(map, { integrity: 1, flips: 0 }));
    const staticPath = solveFloor(start.floor, 0).path;
    // The static route is free of static damage, but its seventh step lands on the sentinel's row
    // with matching parity and ends the run.
    expect(staticPath[6]).toBe('left');
    expect(play(start, staticPath).state.phase).toBe('gameOver');

    const preDeath = play(start, staticPath.slice(0, 6)).state;
    expect(preDeath.phase).toBe('playing');
    // The static solver's next step is lethal now, and no alternative survives the lookahead,
    // so the hint refuses instead of walking into the sentinel's shot.
    expect(hintForState(preDeath)).toEqual({ action: null, solvable: false });
    expect(applyAction(preDeath, 'left').state.phase).toBe('gameOver');
    expect(applyAction(preDeath, 'up').state.phase).toBe('playing');

    // Following the hint one step at a time reaches that dead end without ever dying.
    let current = start;
    const followed: Action[] = [];
    for (let step = 0; step < 6; step += 1) {
      const hint = hintForState(current);
      expect(hint.solvable).toBe(true);
      expect(hint.action).not.toBeNull();
      followed.push(hint.action!);
      const result = applyAction(current, hint.action!);
      expect(result.state.phase).toBe('playing');
      current = result.state;
    }
    expect(followed).toEqual(['right', 'right', 'right', 'right', 'down', 'down']);
    expect(current.floor.player.pos).toEqual({ x: 5, y: 3 });
    expect(current.floor.player.integrity).toBe(1);
    expect(hintForState(current)).toEqual({ action: null, solvable: false });
  });

  it('suggests breaking a blocking enemy when that reopens the route', () => {
    const floor = makeFloor(['#####', '#ShE#', '#####']);
    expect(solveFloor(floor, 3).solved).toBe(false);
    expect(hintForState(makeRun(floor))).toEqual({ action: 'right', solvable: true });
    const afterBreak = applyAction(makeRun(floor), 'right').state;
    expect(afterBreak.kills).toBe(1);
    expect(hintForState(afterBreak)).toEqual({ action: 'right', solvable: true });
  });

  it('keeps suggesting the final step into an unlocked exit', () => {
    const atShard = makeRun(makeFloor(['#####', '#SaE#', '#####']));
    expect(hintForState(atShard)).toEqual({ action: 'right', solvable: true });
    const opened = applyAction(atShard, 'right').state;
    expect(opened.floor.exitOpen).toBe(true);
    expect(hintForState(opened)).toEqual({ action: 'right', solvable: true });
    expect(applyAction(opened, 'right').state.phase).toBe('floorClear');
  });

  it('counts Overclock Coil flips earned by charging capacitors', () => {
    const floor = makeFloor(['#########', '#S..d1aE#', '#########'], { flips: 0 });
    const plain = makeRun(floor);
    expect(solveFloor(floor, 3).solved).toBe(false);
    expect(hintForState(plain)).toEqual({ action: null, solvable: false });

    const overclocked = makeRun(floor, { modules: ['overclock'] });
    expect(hintForState(overclocked)).toEqual({ action: 'right', solvable: true });

    let current = overclocked;
    const actions: Action[] = [];
    for (let step = 0; step < 12 && current.phase === 'playing'; step += 1) {
      const hint = hintForState(current);
      expect(hint.solvable).toBe(true);
      expect(hint.action).not.toBeNull();
      actions.push(hint.action!);
      const next = applyAction(current, hint.action!);
      expect(next.state.phase).not.toBe('gameOver');
      current = next.state;
    }
    expect(current.phase).toBe('floorClear');
    expect(actions).toEqual(['right', 'right', 'right', 'wait', 'right', 'right', 'right']);
  });

  it('counts remaining Buffer Core absorbs as survivable static damage', () => {
    const floor = makeFloor(['#########', '#S.x.aE.#', '#########'], { integrity: 1, flips: 0 });
    expect(hintForState(makeRun(floor))).toEqual({ action: null, solvable: false });

    const buffered = makeRun(floor, { modules: ['buffer'] });
    expect(hintForState(buffered)).toEqual({ action: 'right', solvable: true });

    let current = buffered;
    for (let step = 0; step < 10 && current.phase === 'playing'; step += 1) {
      const hint = hintForState(current);
      expect(hint.solvable).toBe(true);
      expect(hint.action).not.toBeNull();
      const next = applyAction(current, hint.action!);
      expect(next.state.phase).not.toBe('gameOver');
      current = next.state;
    }
    expect(current.phase).toBe('floorClear');
    expect(current.floor.player.integrity).toBe(1);
    expect(current.bufferUsed).toBe(1);

    // Stacked buffers only count their remaining absorbs: one left helps, both spent do not.
    expect(hintForState(makeRun(floor, { modules: ['buffer', 'buffer'], bufferUsed: 1 }))).toEqual({
      action: 'right',
      solvable: true,
    });
    expect(hintForState(makeRun(floor, { modules: ['buffer', 'buffer'], bufferUsed: 2 }))).toEqual({
      action: null,
      solvable: false,
    });
  });
});
