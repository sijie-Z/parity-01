import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { createRun } from '../src/core/rules';
import { floorParams, generateFloor } from '../src/core/generator';
import { seedForDay } from '../src/core/daily';
import { solveFloor } from '../src/core/solver';
import { CARDINALS, manhattan } from '../src/core/grid';
import { tutorialFloorFor } from '../src/core/tutorial';

const SEEDS = [1, 42, 20261219, 987654321, 0xdeadbeef];

describe('floor generator', () => {
  it('scales parameters with depth', () => {
    expect(floorParams(1).size).toBe(9);
    expect(floorParams(1).enemies).toBe(0);
    expect(floorParams(1).sentinels).toBe(0);
    expect(floorParams(1).splitters).toBe(0);
    expect(floorParams(1).shards).toBe(1);
    expect(floorParams(1).portals).toBe(0);
    expect(floorParams(1).plates).toBe(0);
    expect(floorParams(1).inverters).toBe(0);
    expect(floorParams(2).plates).toBe(0);
    expect(floorParams(2).inverters).toBe(0);
    expect(floorParams(3).plates).toBe(1);
    expect(floorParams(3).inverters).toBe(1);
    expect(floorParams(5).plates).toBe(1);
    expect(floorParams(6).plates).toBe(2);
    expect(floorParams(6).inverters).toBe(1);
    expect(floorParams(7).plates).toBe(2);
    expect(floorParams(7).inverters).toBe(2);
    expect(floorParams(10).inverters).toBe(2);
    expect(floorParams(2).portals).toBe(1);
    expect(floorParams(5).portals).toBe(1);
    expect(floorParams(6).portals).toBe(2);
    expect(floorParams(3).sentinels).toBe(0);
    expect(floorParams(4).sentinels).toBe(1);
    expect(floorParams(6).size).toBe(11);
    expect(floorParams(6).shards).toBe(3);
    expect(floorParams(6).enemies).toBe(3);
    expect(floorParams(6).sentinels).toBe(1);
    expect(floorParams(6).splitters).toBe(0);
    expect(floorParams(7).size).toBe(13);
    expect(floorParams(7).sentinels).toBe(2);
    expect(floorParams(7).splitters).toBe(1);
    expect(floorParams(10).splitters).toBe(2);
    expect(floorParams(11).size).toBe(13);
    expect(floorParams(12).size).toBe(13);
    expect(floorParams(11).inverters).toBe(2);
    expect(floorParams(11).plates).toBe(2);
    expect(floorParams(11).portals).toBe(2);
    expect(floorParams(11).sentinels).toBe(2);
    expect(floorParams(11).splitters).toBe(2);
    expect(floorParams(12).enemies).toBe(6);
    expect(floorParams(12).shards).toBe(3);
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
      for (let floorNumber = 1; floorNumber <= 12; floorNumber += 1) {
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
          if (
            tile.type === 'gate' ||
            tile.type === 'static' ||
            tile.type === 'capacitor' ||
            (tile.type === 'portal' && tile.role === 'entry')
          ) {
            expect([0, 1]).toContain(tile.parity);
          }
          if (tile.type === 'portal' && tile.role === 'exit') expect(tile.parity).toBeUndefined();
          if (tile.type === 'capacitor') expect(tile.spent).toBe(false);
          if (tile.type === 'plate') {
            expect(tile.linkId).toBeGreaterThanOrEqual(1);
            expect(tile.pressed).toBe(false);
            expect(tile.open).toBeUndefined();
          } else if (tile.type === 'shutter') {
            expect(tile.linkId).toBeGreaterThanOrEqual(1);
            expect(tile.open).toBe(false);
            expect(tile.pressed).toBeUndefined();
          } else {
            expect(tile.linkId).toBeUndefined();
            expect(tile.pressed).toBeUndefined();
            expect(tile.open).toBeUndefined();
          }
        }

        const portals: { role: string; pairId: number; parity?: number; x: number; y: number }[] = [];
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const tile = tiles[y * width + x]!;
            if (tile.type !== 'portal') {
              expect(tile.role).toBeUndefined();
              expect(tile.pairId).toBeUndefined();
              continue;
            }
            expect(['entry', 'exit']).toContain(tile.role);
            expect(tile.pairId).toBeGreaterThanOrEqual(1);
            portals.push({ role: tile.role!, pairId: tile.pairId!, parity: tile.parity, x, y });
          }
        }
        const entries = portals.filter((portal) => portal.role === 'entry');
        const exits = portals.filter((portal) => portal.role === 'exit');
        expect(entries).toHaveLength(params.portals);
        expect(exits).toHaveLength(params.portals);
        for (const entry of entries) {
          expect([0, 1]).toContain(entry.parity);
          const partner = exits.filter((door) => door.pairId === entry.pairId);
          expect(partner).toHaveLength(1);
          expect(manhattan(entry, partner[0]!)).toBeGreaterThanOrEqual(2);
          expect(manhattan(entry, player.pos)).toBeGreaterThanOrEqual(2);
          expect(manhattan(partner[0]!, exit)).toBeGreaterThanOrEqual(2);
        }

        const plates = tiles.filter((tile) => tile.type === 'plate');
        const shutters = tiles.filter((tile) => tile.type === 'shutter');
        expect(plates).toHaveLength(params.plates);
        expect(shutters).toHaveLength(params.plates * 2);
        for (let linkId = 1; linkId <= params.plates; linkId += 1) {
          expect(plates.filter((tile) => tile.linkId === linkId)).toHaveLength(1);
          expect(shutters.filter((tile) => tile.linkId === linkId)).toHaveLength(2);
        }

        const distances = new Int16Array(width * height).fill(-1);
        const startCell = player.pos.y * width + player.pos.x;
        distances[startCell] = 0;
        const queue: number[] = [startCell];
        for (let head = 0; head < queue.length; head += 1) {
          const cur = queue[head]!;
          const cx = cur % width;
          const cy = Math.floor(cur / width);
          for (const dir of CARDINALS) {
            const nx = cx + dir.dx;
            const ny = cy + dir.dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const ni = ny * width + nx;
            const nextTile = tiles[ni]!;
            if (distances[ni] !== -1 || nextTile.type === 'wall' || nextTile.type === 'void') continue;
            distances[ni] = distances[cur]! + 1;
            queue.push(ni);
          }
        }
        const mirrors: { x: number; y: number }[] = [];
        for (let cell = 0; cell < tiles.length; cell += 1) {
          const tile = tiles[cell]!;
          if (tile.type !== 'inverter') continue;
          expect(tile.parity).toBeUndefined();
          mirrors.push({ x: cell % width, y: Math.floor(cell / width) });
        }
        expect(mirrors).toHaveLength(params.inverters);
        for (const mirror of mirrors) {
          expect(distances[mirror.y * width + mirror.x]).toBeGreaterThanOrEqual(2);
          expect(manhattan(mirror, player.pos)).toBeGreaterThanOrEqual(2);
          expect(manhattan(mirror, exit)).toBeGreaterThanOrEqual(2);
        }
        for (let i = 0; i < mirrors.length; i += 1) {
          for (let j = i + 1; j < mirrors.length; j += 1) {
            expect(manhattan(mirrors[i]!, mirrors[j]!)).toBeGreaterThanOrEqual(3);
          }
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
          expect(['glitch', 'sentinel', 'splitter']).toContain(enemy.kind);
        }
        const glitches = floor.enemies.filter((enemy) => enemy.kind === 'glitch');
        const sentinels = floor.enemies.filter((enemy) => enemy.kind === 'sentinel');
        const splitters = floor.enemies.filter((enemy) => enemy.kind === 'splitter');
        expect(glitches.length).toBeLessThanOrEqual(params.enemies);
        if (floorNumber >= 2) expect(glitches.length).toBeGreaterThan(0);
        expect(sentinels.length).toBeLessThanOrEqual(params.sentinels);
        if (floorNumber >= 4) expect(sentinels.length).toBeGreaterThan(0);
        expect(splitters.length).toBeLessThanOrEqual(params.splitters);
        if (floorNumber >= 7) expect(splitters.length).toBeGreaterThan(0);
        expect(new Set(floor.enemies.map((enemy) => enemy.id)).size).toBe(floor.enemies.length);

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
        const portalEntries = floor.tiles.filter((tile) => tile.type === 'portal' && tile.role === 'entry');
        const portalExits = floor.tiles.filter((tile) => tile.type === 'portal' && tile.role === 'exit');
        const plates = floor.tiles.filter((tile) => tile.type === 'plate');
        const shutters = floor.tiles.filter((tile) => tile.type === 'shutter');
        const mirrors = floor.tiles.filter((tile) => tile.type === 'inverter');
        const shards = floor.items.filter((item) => item.kind === 'shard').length;
        expect(gates, `seed ${seed} floor ${floorNumber} gates`).toBe(params.gates);
        expect(portalEntries.length, `seed ${seed} floor ${floorNumber} portals`).toBe(params.portals);
        expect(portalExits.length, `seed ${seed} floor ${floorNumber} portal exits`).toBe(params.portals);
        expect(plates.length, `seed ${seed} floor ${floorNumber} plates`).toBe(params.plates);
        expect(shutters.length, `seed ${seed} floor ${floorNumber} shutters`).toBe(params.plates * 2);
        expect(mirrors.length, `seed ${seed} floor ${floorNumber} mirrors`).toBe(params.inverters);
        expect(floor.capacitorsTotal, `seed ${seed} floor ${floorNumber} caps`).toBe(params.capacitors);
        expect(statics, `seed ${seed} floor ${floorNumber} statics`).toBeGreaterThanOrEqual(
          params.hazardPatches,
        );
        expect(shards, `seed ${seed} floor ${floorNumber} shards`).toBe(params.shards);
        expect(floor.motesTotal, `seed ${seed} floor ${floorNumber} motes`).toBe(params.motes);
        const glitchCount = floor.enemies.filter((enemy) => enemy.kind === 'glitch').length;
        const sentinelCount = floor.enemies.filter((enemy) => enemy.kind === 'sentinel').length;
        const splitterCount = floor.enemies.filter((enemy) => enemy.kind === 'splitter').length;
        expect(glitchCount, `seed ${seed} floor ${floorNumber} glitches`).toBe(params.enemies);
        expect(sentinelCount, `seed ${seed} floor ${floorNumber} sentinels`).toBe(params.sentinels);
        expect(splitterCount, `seed ${seed} floor ${floorNumber} splitters`).toBe(params.splitters);
        expect(solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
      }
    }
  });

  it('places splitters on deep floors while keeping every floor solvable', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      for (let floorNumber = 7; floorNumber <= 12; floorNumber += 1) {
        const floor = generateFloor(seed * 7919, floorNumber);
        const params = floorParams(floorNumber);
        const count = (kind: string): number => floor.enemies.filter((enemy) => enemy.kind === kind).length;
        const portalPairs = floor.tiles.filter(
          (tile) => tile.type === 'portal' && tile.role === 'entry',
        ).length;
        expect(count('glitch'), `seed ${seed} floor ${floorNumber} glitches`).toBe(params.enemies);
        expect(count('sentinel'), `seed ${seed} floor ${floorNumber} sentinels`).toBe(params.sentinels);
        expect(count('splitter'), `seed ${seed} floor ${floorNumber} splitters`).toBe(params.splitters);
        expect(portalPairs, `seed ${seed} floor ${floorNumber} portals`).toBe(params.portals);
        const plateCount = floor.tiles.filter((tile) => tile.type === 'plate').length;
        const shutterCount = floor.tiles.filter((tile) => tile.type === 'shutter').length;
        const mirrorCount = floor.tiles.filter((tile) => tile.type === 'inverter').length;
        expect(plateCount, `seed ${seed} floor ${floorNumber} plates`).toBe(params.plates);
        expect(shutterCount, `seed ${seed} floor ${floorNumber} shutters`).toBe(params.plates * 2);
        expect(mirrorCount, `seed ${seed} floor ${floorNumber} mirrors`).toBe(params.inverters);
        expect(solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved).toBe(true);
      }
    }
  });

  it('produces different maps for different seeds', () => {
    const a = generateFloor(1, 6);
    const b = generateFloor(2, 6);
    expect(a).not.toEqual(b);
  });

  it('starts daily and free runs on fixed tutorial floors, then builds from the seed', () => {
    const a = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    const b = createRun({ mode: 'daily', dayKey: '2026-12-19' });
    expect(a.seed).toBe(seedForDay('2026-12-19'));
    expect(a.targetFloors).toBe(6);
    expect(a.floor).toEqual(b.floor);
    expect(a.floor).toEqual(tutorialFloorFor(1));

    const nextDay = createRun({ mode: 'daily', dayKey: '2026-12-20' });
    expect(nextDay.seed).not.toBe(a.seed);
    expect(nextDay.floor).toEqual(a.floor);
    expect(generateFloor(a.seed, 3)).not.toEqual(generateFloor(nextDay.seed, 3));

    const free = createRun({ mode: 'free', seed: 42 });
    expect(free.targetFloors).toBeNull();
    expect(free.dayKey).toBeNull();
    expect(free.seed).toBe(42);
    expect(free.floor).toEqual(tutorialFloorFor(1));
  });
});
