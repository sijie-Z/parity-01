import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { generateFloor } from '../src/core/generator';
import { advanceFloor, applyAction, createRun } from '../src/core/rules';
import { solveFloor } from '../src/core/solver';
import {
  TUTORIAL_FLOORS,
  TUTORIAL_FLOOR_COUNT,
  resolveFloor,
  tutorialFloorFor,
  tutorialForFloor,
} from '../src/core/tutorial';
import type { RunState } from '../src/core/types';
import { planFloorClear } from '../e2e/helpers';

describe('handcrafted tutorial floors', () => {
  it('defines two fixed 9×9 opening floors with teaching elements', () => {
    expect(TUTORIAL_FLOOR_COUNT).toBe(2);
    expect(TUTORIAL_FLOORS.map((def) => def.floor)).toEqual([1, 2]);
    for (const def of TUTORIAL_FLOORS) {
      expect(def.title.length).toBeGreaterThan(0);
      expect(def.brief.length).toBeGreaterThan(0);
      expect(def.titleEn.length).toBeGreaterThan(0);
      expect(def.briefEn.length).toBeGreaterThan(0);
      expect(def.map).toHaveLength(9);
      expect(def.map.every((row) => row.length === 9)).toBe(true);
      expect(tutorialForFloor(def.floor)).toBe(def);
    }
    expect(tutorialForFloor(0)).toBeNull();
    expect(tutorialForFloor(3)).toBeNull();
    expect(tutorialFloorFor(0)).toBeNull();
    expect(tutorialFloorFor(3)).toBeNull();
  });

  it('builds deterministic floors that are fresh on every call', () => {
    for (const def of TUTORIAL_FLOORS) {
      const floor = tutorialFloorFor(def.floor)!;
      expect(floor.index).toBe(def.floor);
      expect(floor.width).toBe(9);
      expect(floor.height).toBe(9);
      expect(floor).toEqual(tutorialFloorFor(def.floor));
      expect(floor).not.toBe(tutorialFloorFor(def.floor));
      expect(floor.player.parity).toBe(0);
      expect(floor.player.integrity).toBe(BALANCE.startIntegrity);
      expect(floor.player.flips).toBe(BALANCE.startFlips);
      expect(floor.exitOpen).toBe(false);
      expect(floor.shardsTotal).toBeGreaterThanOrEqual(1);
      expect(floor.shardsTotal).toBe(floor.items.filter((item) => item.kind === 'shard').length);
      expect(floor.motesTotal).toBe(floor.items.filter((item) => item.kind === 'mote').length);
      expect(floor.capacitorsTotal).toBe(floor.tiles.filter((tile) => tile.type === 'capacitor').length);
      for (let i = 0; i < 9; i += 1) {
        expect(floor.tiles[i]!.type).toBe('wall');
        expect(floor.tiles[8 * 9 + i]!.type).toBe('wall');
        expect(floor.tiles[i * 9]!.type).toBe('wall');
        expect(floor.tiles[i * 9 + 8]!.type).toBe('wall');
      }
    }
  });

  it('introduces gates and hazards on floor 1, flips and a glitch on floor 2', () => {
    const floor1 = tutorialFloorFor(1)!;
    const floor2 = tutorialFloorFor(2)!;
    const count = (floor: typeof floor1, type: string): number =>
      floor.tiles.filter((tile) => tile.type === type).length;

    expect(count(floor1, 'gate')).toBeGreaterThanOrEqual(1);
    expect(count(floor1, 'static')).toBeGreaterThanOrEqual(1);
    expect(floor1.enemies).toHaveLength(0);
    expect(count(floor2, 'gate')).toBeGreaterThanOrEqual(1);
    expect(count(floor2, 'static')).toBeGreaterThanOrEqual(1);
    expect(floor2.enemies.map((enemy) => enemy.kind)).toEqual(['glitch']);
  });

  it('is solvable without forced damage and the flip floor needs an in-place flip', () => {
    for (const def of TUTORIAL_FLOORS) {
      const floor = tutorialFloorFor(def.floor)!;
      const noLoss = solveFloor(floor, 0);
      expect(noLoss.solved, `tutorial floor ${def.floor} without damage`).toBe(true);
      expect(noLoss.minHpLoss).toBe(0);
      expect(solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
    }
    const floor2Path = solveFloor(tutorialFloorFor(2)!, 0).path;
    expect(floor2Path).toContain('wait');
  });

  it('can be cleared with real rules including the floor 2 glitch', () => {
    for (const def of TUTORIAL_FLOORS) {
      const floor = tutorialFloorFor(def.floor)!;
      let state: RunState = {
        ...createRun({ mode: 'free', seed: 42 }),
        floor,
        floorNumber: def.floor,
        shardsAvailable: floor.shardsTotal,
        motesAvailable: floor.motesTotal,
      };
      const plan = planFloorClear(state);
      expect(plan, `tutorial floor ${def.floor} clear plan`).not.toBeNull();
      for (const action of plan!) state = applyAction(state, action).state;
      expect(state.phase).toBe('floorClear');
      expect(state.integrityLost).toBe(0);
      expect(state.shardsCollected).toBe(floor.shardsTotal);
      if (def.floor === 2) expect(state.kills).toBe(1);
    }
  });

  it('resolves tutorial floors for opening sectors and generated floors afterward', () => {
    expect(resolveFloor(123, 1)).toEqual(tutorialFloorFor(1));
    expect(resolveFloor(123, 2)).toEqual(tutorialFloorFor(2));
    expect(resolveFloor(456, 1)).toEqual(resolveFloor(123, 1));
    expect(resolveFloor(123, 3)).toEqual(generateFloor(123, 3));
    expect(resolveFloor(456, 3)).toEqual(generateFloor(456, 3));
    expect(resolveFloor(123, 3)).not.toEqual(resolveFloor(456, 3));
  });

  it('replaces floors 1–2 for daily and free runs and generates from floor 3 onward', () => {
    const daily = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    expect(daily.floor).toEqual(tutorialFloorFor(1));
    expect(daily.shardsAvailable).toBe(tutorialFloorFor(1)!.shardsTotal);

    const clearedOne: RunState = { ...daily, phase: 'floorClear' };
    const second = advanceFloor(clearedOne).state;
    expect(second.floorNumber).toBe(2);
    expect(second.floor).toEqual(tutorialFloorFor(2));
    expect(second.shardsAvailable).toBe(tutorialFloorFor(1)!.shardsTotal + tutorialFloorFor(2)!.shardsTotal);

    const clearedTwo: RunState = { ...second, phase: 'floorClear' };
    const third = advanceFloor(clearedTwo).state;
    expect(third.floorNumber).toBe(3);
    expect(third.floor).toEqual(generateFloor(daily.seed, 3));

    const free = createRun({ mode: 'free', seed: 99 });
    expect(free.floor).toEqual(tutorialFloorFor(1));
    expect(generateFloor(free.seed, 3)).not.toEqual(third.floor);

    const trial = createRun({ mode: 'trial', trialId: 'gates' });
    expect(trial.floor.width).toBe(7);
    expect(trial.floor).not.toEqual(tutorialFloorFor(1));
  });
});
