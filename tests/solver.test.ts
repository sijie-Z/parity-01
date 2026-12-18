import { describe, expect, it } from 'vitest';
import { solveFloor } from '../src/core/solver';
import { makeFloor } from './helpers';

describe('solver', () => {
  it('finds a route that collects every shard and reaches the exit', () => {
    const floor = makeFloor([
      '#######',
      '#S..a.#',
      '#.###.#',
      '#...E.#',
      '#######',
    ]);
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.minHpLoss).toBe(0);
    expect(result.path.length).toBeGreaterThan(0);
  });

  it('treats enemy cells as blocking when requested', () => {
    const floor = makeFloor(['#Sa.gE#']);
    expect(solveFloor(floor, 0, true).solved).toBe(false);
    expect(solveFloor(floor, 0, false).solved).toBe(true);
  });

  it('tracks static damage budget', () => {
    const floor = makeFloor(['#SyE#'], { flips: 0 });
    const hurt = solveFloor(floor, 0);
    expect(hurt.solved).toBe(false);
    const allowed = solveFloor(floor, 1);
    expect(allowed.solved).toBe(true);
    expect(allowed.minHpLoss).toBe(1);

    const canDodge = makeFloor(['#SyE#'], { flips: 1 });
    const dodged = solveFloor(canDodge, 0);
    expect(dodged.solved).toBe(true);
    expect(dodged.minHpLoss).toBe(0);
  });

  it('enforces the flip-token limit on gates', () => {
    // Four consecutive gate-0 tiles each need one wait before entering.
    const threeFlips = makeFloor(['#S0000aE#'], { flips: 3 });
    expect(solveFloor(threeFlips, 0).solved).toBe(false);

    const fourFlips = makeFloor(['#S0000aE#'], { flips: 4 });
    const result = solveFloor(fourFlips, 0);
    expect(result.solved).toBe(true);
    expect(result.path.filter((action) => action === 'wait')).toHaveLength(4);
  });
});
