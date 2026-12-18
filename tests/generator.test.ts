import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { createRun } from '../src/core/rules';
import { floorParams, generateFloor } from '../src/core/generator';
import { seedForDay } from '../src/core/daily';
import { solveFloor } from '../src/core/solver';
import { manhattan } from '../src/core/grid';

const SEEDS = [1, 42, 20261219, 987654321, 0xdeadbeef];

describe('floor generator', () => {
  it('scales parameters with depth', () => {
    expect(floorParams(1).size).toBe(9);
    expect(floorParams(1).enemies).toBe(0);
    expect(floorParams(1).shards).toBe(1);
    expect(floorParams(6).size).toBe(11);
    expect(floorParams(6).shards).toBe(3);
    expect(floorParams(6).enemies).toBe(3);
    expect(floorParams(7).size).toBe(13);
  });

  it('is deterministic for the same seed and floor', () => {
    for (const seed of [1, 42, 20261219]) {
      for (const floorNumber of [1, 2, 4, 6]) {
        expect(generateFloor(seed, floorNumber)).toEqual(generateFloor(seed, floorNumber));
      }
    }
  });

  it('generates structurally valid, solvable floors', () => {
    for (const seed of SEEDS) {
      for (let floorNumber = 1; floorNumber <= 8; floorNumber += 1) {
        const floor = generateFloor(seed, floorNumber);
        const params = floorParams(floorNumber);
        const { width, height, tiles, player, exit } = floor;
        expect(width).toBe(params.size);
        expect(height).toBe(params.size);

        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const tile = tiles[y * width + x]!;
            const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            if (border) expect(tile.type).toBe('wall');
          }
        }

        const startTile = tiles[player.pos.y * width + player.pos.x]!;
        expect(startTile.type).toBe('floor');
        expect(tiles[exit.y * width + exit.x]!.type).toBe('exit');
        expect(player.parity).toBe(0);
        expect(player.integrity).toBe(BALANCE.startIntegrity);
        expect(player.flips).toBe(BALANCE.startFlips);

        for (const tile of tiles) {
          if (tile.type === 'gate' || tile.type === 'static' || tile.type === 'capacitor') {
            expect([0, 1]).toContain(tile.parity);
          }
          if (tile.type === 'capacitor') expect(tile.spent).toBe(false);
        }

        const shards = floor.items.filter((item) => item.kind === 'shard');
        const motes = floor.items.filter((item) => item.kind === 'mote');
        expect(shards).toHaveLength(params.shards);
        expect(motes.length).toBeGreaterThan(0);
        expect(motes.length).toBeLessThanOrEqual(params.motes);
        expect(floor.shardsTotal).toBe(shards.length);
        expect(floor.motesTotal).toBe(motes.length);

        for (const item of floor.items) {
          expect(tiles[item.pos.y * width + item.pos.x]!.type).toBe('floor');
          expect(manhattan(item.pos, player.pos)).toBeGreaterThanOrEqual(item.kind === 'shard' ? 2 : 1);
          expect(item.collected).toBe(false);
        }

        for (const enemy of floor.enemies) {
          expect(tiles[enemy.pos.y * width + enemy.pos.x]!.type).toBe('floor');
          expect(manhattan(enemy.pos, player.pos)).toBeGreaterThanOrEqual(3);
          expect([0, 1]).toContain(enemy.parity);
        }
        expect(floor.enemies.length).toBeLessThanOrEqual(params.enemies);
        if (floorNumber >= 2) expect(floor.enemies.length).toBeGreaterThan(0);

        expect(floor.exitOpen).toBe(false);
        expect(solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
      }
    }
  });

  it('meets content budgets across many seeds without falling back', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      for (let floorNumber = 1; floorNumber <= 6; floorNumber += 1) {
        const floor = generateFloor(seed * 7919, floorNumber);
        const params = floorParams(floorNumber);
        const gates = floor.tiles.filter((tile) => tile.type === 'gate').length;
        const statics = floor.tiles.filter((tile) => tile.type === 'static').length;
        const shards = floor.items.filter((item) => item.kind === 'shard').length;
        expect(gates, `seed ${seed} floor ${floorNumber} gates`).toBe(params.gates);
        expect(floor.capacitorsTotal, `seed ${seed} floor ${floorNumber} caps`).toBe(params.capacitors);
        expect(statics, `seed ${seed} floor ${floorNumber} statics`).toBeGreaterThanOrEqual(
          params.hazardPatches,
        );
        expect(shards, `seed ${seed} floor ${floorNumber} shards`).toBe(params.shards);
        expect(floor.motesTotal, `seed ${seed} floor ${floorNumber} motes`).toBe(params.motes);
        expect(floor.enemies.length, `seed ${seed} floor ${floorNumber} enemies`).toBe(params.enemies);
        expect(solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
      }
    }
  });

  it('produces different maps for different seeds', () => {
    const a = generateFloor(1, 6);
    const b = generateFloor(2, 6);
    expect(a).not.toEqual(b);
  });

  it('builds the same daily floor for the same date', () => {
    const a = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    const b = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    expect(a.seed).toBe(seedForDay('2026-12-19'));
    expect(a.targetFloors).toBe(6);
    expect(a.floor).toEqual(b.floor);

    const nextDay = createRun({ mode: 'daily', dayKey: '2026-12-20' });
    expect(nextDay.seed).not.toBe(a.seed);
    expect(nextDay.floor).not.toEqual(a.floor);

    const free = createRun({ mode: 'free', seed: 42 });
    expect(free.targetFloors).toBeNull();
    expect(free.dayKey).toBeNull();
    expect(free.seed).toBe(42);
  });
});
