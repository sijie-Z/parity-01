import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { applyAction, createRun } from '../src/core/rules';
import { solveFloor } from '../src/core/solver';
import { buildTrialFloor, TRIALS } from '../src/core/trials';
import { resolveFloor, TUTORIAL_FLOOR_COUNT, tutorialFloorFor } from '../src/core/tutorial';
import type { FloorState, RunState } from '../src/core/types';
import { makeFloor, makeRun } from './helpers';

describe('solver', () => {
  it('finds a route that collects every shard and reaches the exit', () => {
    const floor = makeFloor(['#######', '#S..a.#', '#.###.#', '#...E.#', '#######']);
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

  it('teleports through an active entry, including after waiting to match its parity', () => {
    // Only the portal connects the two halves: the parity-0 entry sits in a wall pocket.
    const floor = makeFloor(['#######', '#S2#3E#', '#######']);
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.minHpLoss).toBe(0);
    expect(result.path).toEqual(['right', 'wait', 'right']);
  });

  it('opens immediately when the landing parity matches the entry', () => {
    const floor = makeFloor(['#######', '#S2#3E#', '#######']);
    floor.tiles[1 * 7 + 2] = { ...floor.tiles[1 * 7 + 2]!, parity: 1 };
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.path).toEqual(['right', 'right']);
  });

  it('cancels a portal whose exit is blocked by an enemy, matching the static model', () => {
    const floor = makeFloor(['#######', '#S2#3E#', '#######']);
    floor.tiles[1 * 7 + 2] = { ...floor.tiles[1 * 7 + 2]!, parity: 1 };
    floor.enemies.push({ id: 9000, kind: 'splitter', pos: { x: 4, y: 1 }, parity: 0 });
    expect(solveFloor(floor, 0, true).solved).toBe(false);
    expect(solveFloor(floor, 0, false).solved).toBe(true);
  });

  it('treats an entry without a paired exit as ordinary floor', () => {
    const floor = makeFloor(['######', '#S2.E#', '######']);
    floor.tiles[1 * 6 + 2] = { ...floor.tiles[1 * 6 + 2]!, parity: 1 };
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.path).toEqual(['right', 'right', 'right']);
  });

  it('opens a linked shutter by stepping on its pressure plate first', () => {
    const floor = makeFloor(['#######', '#SLK.E#', '#######']);
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.path).toEqual(['right', 'right', 'right', 'right']);

    const sealed = makeFloor(['#######', '#S.K.E#', '#######']);
    expect(solveFloor(sealed, 0).solved).toBe(false);
  });

  it('takes a detour to reach a plate that unlocks the only corridor', () => {
    const floor = makeFloor(['#######', '#S.K.E#', '#.#.#.#', '#.L.#.#', '#######']);
    const result = solveFloor(floor, 0);
    expect(result.solved).toBe(true);
    expect(result.path.length).toBeGreaterThan(4);

    const noPlate = makeFloor(['#######', '#S.K.E#', '#.#.#.#', '#...#.#', '#######']);
    expect(solveFloor(noPlate, 0).solved).toBe(false);
  });

  it('keeps two plate links independent and requires both plates when both block the way', () => {
    const both = makeFloor(['###########', '#SLK.MN..E#', '###########']);
    const result = solveFloor(both, 0);
    expect(result.solved).toBe(true);
    expect(result.path).toEqual(Array.from({ length: 8 }, () => 'right'));

    const missingPlate = makeFloor(['##########', '#SLK..N.E#', '##########']);
    expect(solveFloor(missingPlate, 0).solved).toBe(false);
  });

  it('replays solver paths under real rules with matching cost and steps', () => {
    const cases: { label: string; floor: FloorState; seed: number }[] = [];
    for (const seed of [1, 42, 123, 20261225]) {
      for (const floorNumber of [3, 4, 6, 8, 10]) {
        cases.push({
          label: `seed ${seed} floor ${floorNumber}`,
          floor: resolveFloor(seed, floorNumber),
          seed,
        });
      }
    }
    for (let floorNumber = 1; floorNumber <= TUTORIAL_FLOOR_COUNT; floorNumber += 1) {
      cases.push({ label: `tutorial ${floorNumber}`, floor: tutorialFloorFor(floorNumber)!, seed: 1 });
    }
    for (const trial of TRIALS) {
      cases.push({ label: `trial ${trial.id}`, floor: buildTrialFloor(trial), seed: trial.seed });
    }

    for (const { label, floor, seed } of cases) {
      // The solver is a static model that treats enemies as fixed obstacles; drop dynamic enemies
      // so the replay isolates movement, flips, gates, portals, plates, hazards, shards and the exit.
      const staticFloor = structuredClone(floor);
      staticFloor.enemies = [];
      const solved = solveFloor(staticFloor, BALANCE.generator.maxSolveHpLoss);
      expect(solved.solved, label).toBe(true);

      let state: RunState = {
        ...createRun({ mode: 'free', seed }),
        floor: staticFloor,
        floorNumber: staticFloor.index,
        shardsAvailable: staticFloor.shardsTotal,
        motesAvailable: staticFloor.motesTotal,
      };
      for (const action of solved.path) state = applyAction(state, action).state;

      expect(state.phase, label).toBe('floorClear');
      expect(state.floor.integrityLost, label).toBe(solved.minHpLoss);
      expect(state.steps, label).toBe(solved.path.length);
      expect(state.shardsCollected, label).toBe(staticFloor.shardsTotal);
      expect(state.floorLog[0], label).toMatchObject({
        floor: staticFloor.index,
        steps: solved.path.length,
        integrityLost: solved.minHpLoss,
      });
    }
  });

  it('uses a phase mirror when the gate sequence would otherwise need a flip', () => {
    const mirrored = makeFloor(['#######', '#Si1aE#', '#######'], { flips: 0 });
    const solved = solveFloor(mirrored, 0);
    expect(solved.solved).toBe(true);
    expect(solved.path).not.toContain('wait');
    let state = createRun({ mode: 'free', seed: 123 });
    state = {
      ...state,
      floor: mirrored,
      floorNumber: 1,
      shardsAvailable: mirrored.shardsTotal,
      motesAvailable: mirrored.motesTotal,
    };
    for (const action of solved.path) state = applyAction(state, action).state;
    expect(state.phase).toBe('floorClear');

    const plain = makeFloor(['#######', '#S.1aE#', '#######'], { flips: 0 });
    expect(solveFloor(plain, 0).solved).toBe(false);
  });

  it('models Overclock Coil bonus flips from one-shot capacitors', () => {
    const floor = makeFloor(['#########', '#S..d1aE#', '#########'], { flips: 0 });
    expect(solveFloor(floor, 0).solved).toBe(false);
    const boosted = solveFloor(floor, 0, true, { bonusFlipsPerCharge: 1 });
    expect(boosted.solved).toBe(true);
    expect(boosted.path).toEqual(['right', 'right', 'right', 'wait', 'right', 'right', 'right']);

    let state = makeRun(floor, { modules: ['overclock'] });
    for (const action of boosted.path) state = applyAction(state, action).state;
    expect(state.phase).toBe('floorClear');
  });

  it('returns unsolved instead of overflowing bitmasks or allocating huge state spaces', () => {
    const manyShards = makeFloor(
      Array.from({ length: 11 }, (_, y) =>
        Array.from({ length: 11 }, (_, x) => {
          if (x === 0 || y === 0 || x === 10 || y === 10) return '#';
          if (x === 1 && y === 1) return 'S';
          if (x === 2 && y === 1) return 'E';
          return 'a';
        }).join(''),
      ),
    );
    let result: ReturnType<typeof solveFloor> | null = null;
    expect(() => {
      result = solveFloor(manyShards, 0);
    }).not.toThrow();
    expect(result!.solved).toBe(false);

    const hugeFlips = makeFloor(['#######', '#Sa..E#', '#.....#', '#.....#', '#######'], {
      flips: 1_000_000,
    });
    expect(solveFloor(hugeFlips, 0).solved).toBe(false);
  });

  it('respects shutters that start open or plates that start pressed', () => {
    const openShutter = makeFloor(['#######', '#S.k.E#', '#######']);
    const openResult = solveFloor(openShutter, 0);
    expect(openResult.solved).toBe(true);
    expect(openResult.path).toEqual(['right', 'right', 'right', 'right']);

    const pressedPlate = makeFloor(['#######', '#SLK.E#', '#######']);
    pressedPlate.tiles[1 * 7 + 2] = { type: 'plate', linkId: 1, pressed: true };
    pressedPlate.tiles[1 * 7 + 3] = { type: 'shutter', linkId: 1, open: false };
    const pressedResult = solveFloor(pressedPlate, 0);
    expect(pressedResult.solved).toBe(true);
    expect(pressedResult.path).toEqual(['right', 'right', 'right', 'right']);
  });
});
