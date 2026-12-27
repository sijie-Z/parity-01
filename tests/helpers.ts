import { BALANCE } from '../src/core/balance';
import { applyAction } from '../src/core/rules';
import type {
  Action,
  Enemy,
  FloorState,
  GameEvent,
  Item,
  Parity,
  Pos,
  RunState,
  Tile,
} from '../src/core/types';

export interface FloorOptions {
  index?: number;
  parity?: Parity;
  integrity?: number;
  flips?: number;
  exitOpen?: boolean;
}

/** Tiny ASCII map builder for rules tests. */
export function makeFloor(rows: string[], options: FloorOptions = {}): FloorState {
  const height = rows.length;
  const width = rows[0]!.length;
  const tiles: Tile[] = new Array(width * height);
  const enemies: Enemy[] = [];
  const items: Item[] = [];
  let start: Pos | null = null;
  let exit: Pos | null = null;
  let enemyId = 1000;
  let itemId = 1;

  const plainFloors: Pos[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = rows[y]!;
    if (row.length !== width) throw new Error('makeFloor: ragged rows');
    for (let x = 0; x < width; x += 1) {
      const ch = row[x]!;
      const pos = { x, y };
      const cell = y * width + x;
      switch (ch) {
        case '#':
          tiles[cell] = { type: 'wall' };
          break;
        case '.':
          tiles[cell] = { type: 'floor' };
          plainFloors.push(pos);
          break;
        case 'S':
          tiles[cell] = { type: 'floor' };
          start = pos;
          break;
        case 'E':
          tiles[cell] = { type: 'exit' };
          exit = pos;
          break;
        case '0':
          tiles[cell] = { type: 'gate', parity: 0 };
          break;
        case '1':
          tiles[cell] = { type: 'gate', parity: 1 };
          break;
        case 'x':
          tiles[cell] = { type: 'static', parity: 0 };
          break;
        case 'y':
          tiles[cell] = { type: 'static', parity: 1 };
          break;
        case 'c':
          tiles[cell] = { type: 'capacitor', parity: 0, spent: false };
          break;
        case 'd':
          tiles[cell] = { type: 'capacitor', parity: 1, spent: false };
          break;
        case 'a':
          tiles[cell] = { type: 'floor' };
          items.push({ id: itemId++, kind: 'shard', pos, collected: false });
          break;
        case 'm':
          tiles[cell] = { type: 'floor' };
          items.push({ id: itemId++, kind: 'mote', pos, collected: false });
          break;
        case 'g':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'glitch', pos, parity: 0 });
          break;
        case 'h':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'glitch', pos, parity: 1 });
          break;
        case 's':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'sentinel', pos, parity: 0 });
          break;
        case 't':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'sentinel', pos, parity: 1 });
          break;
        case 'p':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'splitter', pos, parity: 0 });
          break;
        case 'q':
          tiles[cell] = { type: 'floor' };
          enemies.push({ id: enemyId++, kind: 'splitter', pos, parity: 1 });
          break;
        case 'L':
          tiles[cell] = { type: 'plate', linkId: 1, pressed: false };
          break;
        case 'M':
          tiles[cell] = { type: 'plate', linkId: 2, pressed: false };
          break;
        case 'K':
          tiles[cell] = { type: 'shutter', linkId: 1, open: false };
          break;
        case 'N':
          tiles[cell] = { type: 'shutter', linkId: 2, open: false };
          break;
        case 'k':
          tiles[cell] = { type: 'shutter', linkId: 1, open: true };
          break;
        case 'n':
          tiles[cell] = { type: 'shutter', linkId: 2, open: true };
          break;
        case 'i':
          tiles[cell] = { type: 'inverter' };
          break;
        case '2':
          tiles[cell] = { type: 'portal', role: 'entry', pairId: 1, parity: 0 };
          break;
        case '3':
          tiles[cell] = { type: 'portal', role: 'exit', pairId: 1 };
          break;
        case '4':
          tiles[cell] = { type: 'portal', role: 'entry', pairId: 2, parity: 0 };
          break;
        case '5':
          tiles[cell] = { type: 'portal', role: 'exit', pairId: 2 };
          break;
        default:
          throw new Error(`makeFloor: unknown tile "${ch}"`);
      }
    }
  }

  if (!start) throw new Error('makeFloor: map needs S');
  // Maps without an explicit exit reuse the last plain floor cell.
  if (!exit) {
    const fallback = plainFloors.at(-1);
    if (!fallback) throw new Error('makeFloor: map needs an exit or a plain floor cell');
    exit = fallback;
    tiles[fallback.y * width + fallback.x] = { type: 'exit' };
  }

  const shards = items.filter((item) => item.kind === 'shard');
  const motes = items.filter((item) => item.kind === 'mote');
  return {
    index: options.index ?? 1,
    width,
    height,
    tiles,
    player: {
      pos: start,
      parity: options.parity ?? 0,
      integrity: options.integrity ?? BALANCE.startIntegrity,
      maxIntegrity: BALANCE.maxIntegrity,
      flips: options.flips ?? BALANCE.startFlips,
    },
    enemies,
    items,
    exit,
    exitOpen: options.exitOpen ?? false,
    turn: 0,
    integrityLost: 0,
    shardsTotal: shards.length,
    motesTotal: motes.length,
    capacitorsTotal: tiles.filter((tile) => tile.type === 'capacitor').length,
  };
}

export function makeRun(floor: FloorState, overrides: Partial<RunState> = {}): RunState {
  return {
    version: 1,
    mode: 'free',
    seed: 123456,
    dayKey: null,
    trialId: null,
    floorNumber: floor.index,
    targetFloors: null,
    floor,
    phase: 'playing',
    modules: [],
    bufferUsed: 0,
    floorLog: [],
    actions: [],
    modulePicks: [],
    score: 0,
    steps: 0,
    shardsCollected: 0,
    shardsAvailable: floor.shardsTotal,
    motesCollected: 0,
    motesAvailable: floor.motesTotal,
    capacitorsCharged: 0,
    kills: 0,
    integrityLost: 0,
    ...overrides,
  };
}

export function play(state: RunState, actions: Action[]): { state: RunState; events: GameEvent[] } {
  let current = state;
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(current, action);
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}
