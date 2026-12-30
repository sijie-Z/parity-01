import { describe, expect, it } from 'vitest';
import { seedForDay } from '../src/core/daily';
import { applyAction, createRun, getValidDirections } from '../src/core/rules';
import { isResumable, normalizeRunState } from '../src/core/resume';
import type { RunState } from '../src/core/types';
import { makeFloor, makeRun, play } from './helpers';

function roundTrip<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function midRun(mode: 'daily' | 'free'): RunState {
  const state =
    mode === 'daily'
      ? createRun({ mode: 'daily', dayKey: '2026-12-19' })
      : createRun({ mode: 'free', seed: 42 });
  const dir = getValidDirections(state)[0] ?? 'wait';
  return applyAction(state, dir).state;
}

function clearedRun(): RunState {
  const floor = makeFloor(['#####', '#S..#', '#...#', '#.aE#', '#####']);
  const state = play(makeRun(floor), ['right', 'down', 'down', 'right']).state;
  expect(state.phase).toBe('floorClear');
  return state;
}

describe('resume save validation', () => {
  it('accepts a JSON round-trip of real free and daily runs', () => {
    for (const mode of ['free', 'daily'] as const) {
      const state = midRun(mode);
      const restored = normalizeRunState(roundTrip(state));
      expect(restored).not.toBeNull();
      expect(restored).toEqual(state);
    }
  });

  it('restored state behaves identically to the original', () => {
    const state = midRun('free');
    const restored = normalizeRunState(roundTrip(state))!;
    const dir = getValidDirections(state)[0] ?? 'wait';
    const fromOriginal = applyAction(state, dir);
    const fromRestored = applyAction(restored, dir);
    expect(fromRestored.state).toEqual(fromOriginal.state);
    expect(fromRestored.events).toEqual(fromOriginal.events);
  });

  it('accepts a splitter enemy in a restored snapshot', () => {
    const raw = roundTrip(midRun('free')) as RunState;
    const { width, tiles, player } = raw.floor;
    const cell = tiles.findIndex(
      (tile, index) =>
        (tile.type === 'floor' || tile.type === 'exit') &&
        !(index % width === player.pos.x && Math.floor(index / width) === player.pos.y),
    );
    expect(cell).toBeGreaterThanOrEqual(0);
    raw.floor.enemies.push({
      id: 3001,
      kind: 'splitter',
      pos: { x: cell % width, y: Math.floor(cell / width) },
      parity: 1,
    });
    const restored = normalizeRunState(raw);
    expect(restored).not.toBeNull();
    expect(restored!.floor.enemies.some((enemy) => enemy.kind === 'splitter')).toBe(true);
  });

  it('accepts paired phase portals in a restored snapshot', () => {
    const state = makeRun(makeFloor(['#######', '#S2..3#', '#.....#', '#.....#', '#######']));
    const restored = normalizeRunState(roundTrip(state));
    expect(restored).not.toBeNull();
    expect(restored).toEqual(state);
  });

  it('accepts pressure plates and linked shutters, rejecting malformed link fields', () => {
    const state = makeRun(makeFloor(['##########', '#........#', '#SLKkMNnE#', '#........#', '##########']));
    const restored = normalizeRunState(roundTrip(state));
    expect(restored).not.toBeNull();
    expect(restored).toEqual(state);

    const base = roundTrip(state);
    const plateIndex = base.floor.tiles.findIndex((tile) => tile.type === 'plate');
    const shutterIndex = base.floor.tiles.findIndex((tile) => tile.type === 'shutter');
    const floorIndex = base.floor.tiles.findIndex((tile) => tile.type === 'floor');
    const mutateTile = (index: number, patch: Record<string, unknown>) => ({
      ...base,
      floor: {
        ...base.floor,
        tiles: base.floor.tiles.map((tile, i) => (i === index ? { ...tile, ...patch } : tile)),
      },
    });
    expect(plateIndex).toBeGreaterThanOrEqual(0);
    expect(shutterIndex).toBeGreaterThanOrEqual(0);
    expect(floorIndex).toBeGreaterThanOrEqual(0);

    expect(normalizeRunState(mutateTile(plateIndex, { linkId: 0 }))).toBeNull();
    expect(normalizeRunState(mutateTile(plateIndex, { linkId: 1.5 }))).toBeNull();
    expect(normalizeRunState(mutateTile(plateIndex, { linkId: undefined }))).toBeNull();
    expect(normalizeRunState(mutateTile(plateIndex, { pressed: 'yes' }))).toBeNull();
    expect(normalizeRunState(mutateTile(plateIndex, { open: true }))).toBeNull();
    expect(normalizeRunState(mutateTile(shutterIndex, { linkId: 0 }))).toBeNull();
    expect(normalizeRunState(mutateTile(shutterIndex, { open: 'no' }))).toBeNull();
    expect(normalizeRunState(mutateTile(shutterIndex, { pressed: true }))).toBeNull();
    expect(normalizeRunState(mutateTile(floorIndex, { linkId: 1 }))).toBeNull();
    expect(normalizeRunState(mutateTile(floorIndex, { open: true }))).toBeNull();
    expect(normalizeRunState(mutateTile(floorIndex, { pressed: false }))).toBeNull();
  });

  it('rejects pressed plates whose linked shutters are still closed', () => {
    const base = roundTrip(
      makeRun(makeFloor(['##########', '#........#', '#SLKkMNnE#', '#........#', '##########'])),
    ) as RunState;
    const tiles = base.floor.tiles;
    const plate1 = tiles.findIndex((tile) => tile.type === 'plate' && tile.linkId === 1);
    const closed1 = tiles.findIndex(
      (tile) => tile.type === 'shutter' && tile.linkId === 1 && tile.open === false,
    );
    const plate2 = tiles.findIndex((tile) => tile.type === 'plate' && tile.linkId === 2);
    const open1 = tiles.findIndex(
      (tile) => tile.type === 'shutter' && tile.linkId === 1 && tile.open === true,
    );
    expect([plate1, closed1, plate2, open1].every((index) => index >= 0)).toBe(true);
    const withTiles = (patches: Record<number, Record<string, unknown>>): RunState => ({
      ...base,
      floor: {
        ...base.floor,
        tiles: base.floor.tiles.map((tile, index) =>
          patches[index] ? { ...tile, ...patches[index] } : tile,
        ),
      },
    });

    // Pressed plate with any same-link shutter still closed (explicit false or missing) is invalid.
    expect(normalizeRunState(withTiles({ [plate1]: { pressed: true } }))).toBeNull();
    expect(normalizeRunState(withTiles({ [plate2]: { pressed: true } }))).toBeNull();
    expect(
      normalizeRunState(withTiles({ [plate1]: { pressed: true }, [closed1]: { open: undefined } })),
    ).toBeNull();

    // Pressing the plate opens every linked shutter; unpressed plates with open shutters stay valid.
    expect(
      normalizeRunState(withTiles({ [plate1]: { pressed: true }, [closed1]: { open: true } })),
    ).not.toBeNull();
    expect(normalizeRunState(withTiles({ [open1]: { open: true } }))).not.toBeNull();
  });

  it('accepts a floorClear snapshot with modules and floor history', () => {
    const cleared = clearedRun();
    cleared.modules = ['pulse', 'hunter'];
    cleared.modulePicks = ['pulse'];
    const restored = normalizeRunState(roundTrip(cleared));
    expect(restored).toEqual(cleared);

    const twoFloors = roundTrip(cleared);
    twoFloors.floorNumber = 2;
    twoFloors.floor.index = 2;
    twoFloors.floorLog.push({
      floor: 2,
      steps: 4,
      integrityLost: 0,
      motesCollected: 0,
      motesTotal: 0,
      shardsCollected: 1,
      shardsTotal: 1,
    });
    expect(normalizeRunState(twoFloors)).toEqual(twoFloors);
  });

  it('keeps the replay log and tolerates legacy snapshots without it', () => {
    const state = midRun('free');
    expect(state.actions.length).toBeGreaterThan(0);
    const restored = normalizeRunState(roundTrip(state))!;
    expect(restored.actions).toEqual(state.actions);

    const withPicks = { ...roundTrip(state), modulePicks: ['pulse', null] };
    expect(normalizeRunState(withPicks)!.modulePicks).toEqual(['pulse', null]);

    const { actions: _actions, modulePicks: _modulePicks, ...legacy } = roundTrip(state);
    const normalized = normalizeRunState(legacy);
    expect(normalized).not.toBeNull();
    expect(normalized!.actions).toEqual([]);
    expect(normalized!.modulePicks).toEqual([]);
  });

  it('rejects non-objects and unsupported versions or modes', () => {
    expect(normalizeRunState(null)).toBeNull();
    expect(normalizeRunState('run')).toBeNull();
    expect(normalizeRunState([])).toBeNull();
    expect(normalizeRunState({})).toBeNull();
    expect(normalizeRunState({ ...roundTrip(midRun('free')), version: 2 })).toBeNull();
    expect(normalizeRunState({ ...roundTrip(midRun('free')), mode: 'ranked' })).toBeNull();
  });

  it('enforces daily/free metadata rules', () => {
    const daily = roundTrip(midRun('daily'));
    const free = roundTrip(midRun('free'));

    expect(normalizeRunState({ ...daily, dayKey: null })).toBeNull();
    expect(normalizeRunState({ ...daily, dayKey: '19-12-2026' })).toBeNull();
    expect(normalizeRunState({ ...daily, seed: (daily.seed + 1) >>> 0 })).toBeNull();
    expect(normalizeRunState({ ...daily, dayKey: '2026-12-20' })).toBeNull();
    const otherDayKey = '2026-12-20';
    expect(
      normalizeRunState({ ...daily, dayKey: otherDayKey, seed: seedForDay(otherDayKey) }),
    ).not.toBeNull();
    expect(normalizeRunState({ ...daily, targetFloors: null })).toBeNull();
    expect(normalizeRunState({ ...free, dayKey: '2026-12-19' })).toBeNull();
    expect(normalizeRunState({ ...free, targetFloors: 6 })).toBeNull();
  });

  it('rejects finished phases and invalid counters or modules', () => {
    const base = roundTrip(midRun('free'));
    expect(normalizeRunState({ ...base, phase: 'won' })).toBeNull();
    expect(normalizeRunState({ ...base, phase: 'gameOver' })).toBeNull();
    expect(normalizeRunState({ ...base, floorNumber: 0 })).toBeNull();
    expect(normalizeRunState({ ...base, score: -1 })).toBeNull();
    expect(normalizeRunState({ ...base, steps: 1.5 })).toBeNull();
    expect(normalizeRunState({ ...base, modules: ['pulse', 'unknown'] })).toBeNull();
    expect(normalizeRunState({ ...base, bufferUsed: 'yes' })).toBeNull();
    expect(normalizeRunState({ ...base, bufferUsed: -1 })).toBeNull();
    expect(normalizeRunState({ ...base, bufferUsed: 1.5 })).toBeNull();
    expect(normalizeRunState({ ...base, floorLog: [{ floor: 1 }] })).toBeNull();
    expect(normalizeRunState({ ...base, actions: ['up', 'jump'] })).toBeNull();
    expect(normalizeRunState({ ...base, actions: 'up' })).toBeNull();
    expect(normalizeRunState({ ...base, actions: [1] })).toBeNull();
    expect(normalizeRunState({ ...base, modulePicks: 'pulse' })).toBeNull();
    expect(normalizeRunState({ ...base, modulePicks: ['pulse', 'unknown'] })).toBeNull();
    expect(normalizeRunState({ ...base, modulePicks: [1] })).toBeNull();
  });

  it('round-trips stacked buffer usage and normalizes legacy boolean snapshots', () => {
    const run = play(
      makeRun(makeFloor(['#######', '#Syx.E#', '#.....#', '#.....#', '#######']), {
        modules: ['buffer', 'buffer'],
      }),
      ['right', 'right'],
    ).state;
    expect(run.bufferUsed).toBe(2);
    const restored = normalizeRunState(roundTrip(run));
    expect(restored).not.toBeNull();
    expect(restored!.bufferUsed).toBe(2);
    expect(restored).toEqual(run);

    const legacy = roundTrip(midRun('free'));
    expect(normalizeRunState({ ...legacy, bufferUsed: true })).toBeNull();
    expect(normalizeRunState({ ...legacy, modules: ['buffer'], bufferUsed: true })!.bufferUsed).toBe(1);
    expect(normalizeRunState({ ...legacy, bufferUsed: false })!.bufferUsed).toBe(0);
    expect(normalizeRunState({ ...legacy, modules: ['buffer'], bufferUsed: 2 })).toBeNull();
    expect(
      normalizeRunState({ ...legacy, modules: ['buffer', 'buffer', 'buffer'], bufferUsed: 3 }),
    ).not.toBeNull();
  });

  it('enforces daily target floors, trial seed/floor, floor log sequencing and exit invariants', () => {
    const daily = roundTrip(midRun('daily'));
    expect(normalizeRunState({ ...daily, targetFloors: 3 })).toBeNull();
    expect(normalizeRunState({ ...daily, targetFloors: 7 })).toBeNull();

    const trial = makeRun(makeFloor(['#######', '#S.aE.#', '#.....#', '#.....#', '#######']), {
      mode: 'trial',
      trialId: 'gates',
      seed: 7101,
      targetFloors: 1,
    });
    expect(normalizeRunState(roundTrip(trial))).not.toBeNull();
    expect(normalizeRunState({ ...roundTrip(trial), seed: 123456 })).toBeNull();

    const free = roundTrip(midRun('free'));
    const logEntry = {
      floor: 1,
      steps: 4,
      integrityLost: 0,
      motesCollected: 0,
      motesTotal: 0,
      shardsCollected: 2,
      shardsTotal: 2,
    };
    expect(
      normalizeRunState({
        ...roundTrip(trial),
        floorNumber: 2,
        floor: { ...trial.floor, index: 2 },
        floorLog: [logEntry],
      }),
    ).toBeNull();
    // Playing floor 1 cannot already carry floor history; clearing floor 1 must carry exactly one entry.
    expect(normalizeRunState({ ...free, floorLog: [logEntry] })).toBeNull();
    expect(normalizeRunState({ ...free, phase: 'floorClear', floorLog: [] })).toBeNull();
    // Playing floor 2 with one sequential entry is valid; a wrong floor number in the log is rejected.
    const floorTwo = {
      ...free,
      floorNumber: 2,
      floor: { ...free.floor, index: 2 },
      floorLog: [logEntry],
    };
    expect(normalizeRunState(floorTwo)).not.toBeNull();
    expect(normalizeRunState({ ...floorTwo, floorLog: [{ ...logEntry, floor: 2 }] })).toBeNull();

    // A locked exit with every shard already collected is unreachable under real rules.
    const cleared = roundTrip(clearedRun());
    expect(cleared.floor.exitOpen).toBe(true);
    expect(normalizeRunState({ ...cleared, floor: { ...cleared.floor, exitOpen: false } })).toBeNull();

    // Deep free runs may legally exceed the old 99 flip / integrity caps through module stacking.
    const stacked = {
      ...free,
      modules: ['overclock', 'overclock', 'overclock', 'stabilizer', 'stabilizer'],
      floor: {
        ...free.floor,
        player: { ...free.floor.player, flips: 150, maxIntegrity: 120, integrity: 120 },
      },
    };
    expect(normalizeRunState(stacked)).not.toBeNull();
    expect(
      normalizeRunState({
        ...stacked,
        floor: { ...stacked.floor, player: { ...stacked.floor.player, flips: 2 ** 53 } },
      }),
    ).toBeNull();
  });

  it('requires parity on parity tiles and caps shard / plate bitmasks', () => {
    const base = roundTrip(
      makeRun(makeFloor(['#######', '#S0xcE#', '#.....#', '#.....#', '#######'])),
    ) as RunState;
    expect(normalizeRunState(base)).not.toBeNull();
    const withoutParity = (type: string): RunState | null => {
      const draft = roundTrip(base);
      const index = draft.floor.tiles.findIndex((tile) => tile.type === type);
      delete draft.floor.tiles[index]!.parity;
      return normalizeRunState(draft);
    };
    expect(withoutParity('gate')).toBeNull();
    expect(withoutParity('static')).toBeNull();
    expect(withoutParity('capacitor')).toBeNull();

    const manyShards = roundTrip(
      makeRun(makeFloor(['#######', '#Saaaa#', '#aaaaa#', '#aaaaa#', '#aaaaE#', '#######'])),
    ) as RunState;
    expect(manyShards.floor.shardsTotal).toBeGreaterThan(16);
    expect(normalizeRunState(manyShards)).toBeNull();

    const manyPlates = roundTrip(
      makeRun(makeFloor(['#######', '#Sa..E#', '#.....#', '#.....#', '#.....#', '#######'])),
    ) as RunState;
    const occupied = new Set<number>([
      manyPlates.floor.player.pos.y * manyPlates.floor.width + manyPlates.floor.player.pos.x,
      ...manyPlates.floor.items.map((item) => item.pos.y * manyPlates.floor.width + item.pos.x),
    ]);
    const plateCells: number[] = [];
    manyPlates.floor.tiles.forEach((tile, index) => {
      if (tile.type === 'floor' && !occupied.has(index)) plateCells.push(index);
    });
    for (let linkId = 1; linkId <= 9; linkId += 1) {
      manyPlates.floor.tiles[plateCells[linkId - 1]!] = { type: 'plate', linkId, pressed: false };
    }
    expect(normalizeRunState(manyPlates)).toBeNull();
    manyPlates.floor.tiles[plateCells[8]!] = { type: 'floor' };
    expect(normalizeRunState(manyPlates)).not.toBeNull();
  });

  it('accepts phase mirror tiles and rejects items placed on them', () => {
    const base = roundTrip(
      makeRun(makeFloor(['#######', '#Si..E#', '#..a..#', '#.....#', '#######'])),
    ) as RunState;
    expect(normalizeRunState(base)).toEqual(base);

    const withItemOnMirror = roundTrip(base) as RunState;
    withItemOnMirror.floor.items[0]!.pos = { x: 2, y: 1 };
    expect(normalizeRunState(withItemOnMirror)).toBeNull();
  });

  it('rejects malformed floors, tiles, players, enemies, items, and exits', () => {
    const base = roundTrip(midRun('free'));
    const floor = base.floor;

    expect(normalizeRunState({ ...base, floor: { ...floor, index: 99 } })).toBeNull();
    expect(normalizeRunState({ ...base, floor: { ...floor, tiles: floor.tiles.slice(0, -1) } })).toBeNull();
    expect(
      normalizeRunState({ ...base, floor: { ...floor, tiles: [{ ...floor.tiles[0], type: 'lava' }] } }),
    ).toBeNull();
    expect(
      normalizeRunState({ ...base, floor: { ...floor, player: { ...floor.player, integrity: 0 } } }),
    ).toBeNull();
    expect(
      normalizeRunState({
        ...base,
        floor: { ...floor, player: { ...floor.player, integrity: floor.player.maxIntegrity + 1 } },
      }),
    ).toBeNull();
    expect(
      normalizeRunState({ ...base, floor: { ...floor, player: { ...floor.player, pos: { x: -1, y: 0 } } } }),
    ).toBeNull();
    expect(
      normalizeRunState({ ...base, floor: { ...floor, player: { ...floor.player, pos: { x: 0, y: 0 } } } }),
    ).toBeNull();

    const enemy = { id: 7, kind: 'glitch', pos: { x: 1, y: 1 }, parity: 0 };
    expect(
      normalizeRunState({ ...base, floor: { ...floor, enemies: [{ ...enemy, kind: 'boss' }] } }),
    ).toBeNull();
    expect(normalizeRunState({ ...base, floor: { ...floor, enemies: [enemy, enemy] } })).toBeNull();
    expect(
      normalizeRunState({ ...base, floor: { ...floor, enemies: [{ ...enemy, pos: { x: 0, y: 0 } }] } }),
    ).toBeNull();

    const item = { id: 3, kind: 'mote', pos: { x: 1, y: 1 }, collected: false };
    expect(normalizeRunState({ ...base, floor: { ...floor, items: [{ ...item, kind: 'gem' }] } })).toBeNull();
    expect(normalizeRunState({ ...base, floor: { ...floor, items: [item, item] } })).toBeNull();

    expect(normalizeRunState({ ...base, floor: { ...floor, exit: { x: 2, y: 1 } } })).toBeNull();
    expect(normalizeRunState({ ...base, floor: { ...floor, exitOpen: 'yes' } })).toBeNull();
    expect(normalizeRunState({ ...base, floor: { ...floor, turn: -3 } })).toBeNull();

    const portalBase = roundTrip(
      makeRun(makeFloor(['#######', '#S2..3#', '#.....#', '#.....#', '#######'])),
    ) as RunState;
    const portalFloor = portalBase.floor;
    const entryIndex = portalFloor.tiles.findIndex((tile) => tile.type === 'portal' && tile.role === 'entry');
    const exitIndex = portalFloor.tiles.findIndex((tile) => tile.type === 'portal' && tile.role === 'exit');
    const floorIndex = portalFloor.player.pos.y * portalFloor.width + portalFloor.player.pos.x;
    const withTile = (index: number, tile: unknown) => ({
      ...portalBase,
      floor: {
        ...portalFloor,
        tiles: portalFloor.tiles.map((existing, i) => (i === index ? tile : existing)),
      },
    });
    expect(entryIndex).toBeGreaterThanOrEqual(0);
    expect(exitIndex).toBeGreaterThanOrEqual(0);
    expect(normalizeRunState(withTile(entryIndex, { type: 'portal', role: 'entry', pairId: 1 }))).toBeNull();
    expect(
      normalizeRunState(withTile(entryIndex, { type: 'portal', role: 'side', pairId: 1, parity: 0 })),
    ).toBeNull();
    expect(
      normalizeRunState(withTile(entryIndex, { type: 'portal', role: 'entry', pairId: 0, parity: 0 })),
    ).toBeNull();
    expect(normalizeRunState(withTile(exitIndex, { type: 'portal', role: 'exit', parity: 0 }))).toBeNull();
    expect(normalizeRunState(withTile(floorIndex, { type: 'floor', pairId: 1 }))).toBeNull();
    expect(normalizeRunState(withTile(floorIndex, { type: 'floor', role: 'entry' }))).toBeNull();
    expect(
      normalizeRunState(withTile(entryIndex, { type: 'portal', role: 'entry', pairId: 1, parity: 0 })),
    ).not.toBeNull();
  });

  it('rejects invalid enemy and item placements, totals and out-of-range integers', () => {
    const base = roundTrip(
      makeRun(makeFloor(['#######', '#S0.g.#', '#..K..#', '#a..Ec#', '#..m..#', '#######'])),
    ) as RunState;
    const mutate = (change: (draft: RunState) => void): RunState | null => {
      const draft = roundTrip(base);
      change(draft);
      return normalizeRunState(draft);
    };
    expect(normalizeRunState(base)).toEqual(base);

    // Enemies: positive safe ids, unique cells, never under the player or on impassable tiles.
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.id = 0;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.id = -3;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.id = 2 ** 53;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.enemies.push({ id: 777, kind: 'glitch', pos: { ...d.floor.enemies[0]!.pos }, parity: 1 });
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.pos = { ...d.floor.player.pos };
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.pos = { x: 2, y: 1 };
      }),
    ).toBeNull(); // gate
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.pos = { x: 3, y: 2 };
      }),
    ).toBeNull(); // closed shutter
    expect(
      mutate((d) => {
        d.floor.enemies[0]!.pos = { ...d.floor.exit };
      }),
    ).not.toBeNull(); // chasing glitches may cross the exit

    // Items: positive unique ids, unique floor cells, collected state and totals consistent.
    expect(
      mutate((d) => {
        d.floor.items[0]!.id = 0;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.items.push({ id: 99, kind: 'shard', pos: { ...d.floor.items[0]!.pos }, collected: false });
        d.floor.shardsTotal += 1;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.items[0]!.pos = { x: 0, y: 0 };
      }),
    ).toBeNull(); // wall
    expect(
      mutate((d) => {
        d.floor.items[0]!.pos = { ...d.floor.exit };
      }),
    ).toBeNull(); // exit is not floor
    expect(
      mutate((d) => {
        d.floor.items[0]!.pos = { ...d.floor.player.pos };
      }),
    ).toBeNull(); // uncollected item under the player
    expect(
      mutate((d) => {
        d.floor.items[0]!.pos = { ...d.floor.player.pos };
        d.floor.items[0]!.collected = true;
        d.floor.exitOpen = true;
      }),
    ).not.toBeNull();
    expect(
      mutate((d) => {
        d.floor.shardsTotal += 1;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.motesTotal -= 1;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.capacitorsTotal += 1;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.exitOpen = true;
      }),
    ).toBeNull(); // shard still uncollected
    expect(
      mutate((d) => {
        d.floor.items[0]!.collected = true;
        d.floor.exitOpen = true;
      }),
    ).not.toBeNull();

    // Player placement and safe-integer bounds.
    expect(
      mutate((d) => {
        d.floor.player.pos = { x: 3, y: 2 };
      }),
    ).toBeNull(); // closed shutter
    expect(
      mutate((d) => {
        d.steps = 2 ** 53;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.score = Number.MAX_SAFE_INTEGER + 1;
      }),
    ).toBeNull();
    expect(
      mutate((d) => {
        d.floor.turn = 2 ** 53;
      }),
    ).toBeNull();
  });
});

describe('resumability rules', () => {
  it('always resumes free runs in live phases', () => {
    const free = midRun('free');
    expect(isResumable(free, '2026-12-19')).toBe(true);
    expect(isResumable(free, '2030-01-01')).toBe(true);
    expect(isResumable(clearedRun(), '2026-12-19')).toBe(true);
  });

  it('resumes a daily run only on the same local day', () => {
    const daily = midRun('daily');
    expect(daily.dayKey).toBe('2026-12-19');
    expect(isResumable(daily, '2026-12-19')).toBe(true);
    expect(isResumable(daily, '2026-12-20')).toBe(false);
  });

  it('never resumes finished runs', () => {
    const daily = midRun('daily');
    expect(isResumable({ ...daily, phase: 'won' }, '2026-12-19')).toBe(false);
    expect(isResumable({ ...daily, phase: 'gameOver' }, '2026-12-19')).toBe(false);
  });
});
