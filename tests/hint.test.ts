import { describe, expect, it } from 'vitest';
import { hintForState } from '../src/core/hint';
import { applyAction, createRun } from '../src/core/rules';
import { solveFloor } from '../src/core/solver';
import { resolveFloor } from '../src/core/tutorial';
import type { RunState } from '../src/core/types';
import { makeFloor, makeRun } from './helpers';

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
});
