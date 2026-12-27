import { BALANCE } from './balance';
import type { Enemy, FloorState, Item, Pos, Tile } from './types';

export interface FloorMapOptions {
  /** Prefix used in validation error messages, e.g. `Trial "gates"` or `教学层 1`. */
  label: string;
  /** Floor index stored on the resulting FloorState. */
  index: number;
}

/** Parses the shared ASCII map DSL used by trials and tutorial floors into a FloorState. */
export function buildFloorFromMap(map: readonly string[], options: FloorMapOptions): FloorState {
  const { label, index } = options;
  const height = map.length;
  const width = map[0]?.length ?? 0;
  if (width < 5 || height < 5) throw new Error(`${label} map is too small`);
  const tiles: Tile[] = [];
  const enemies: Enemy[] = [];
  const items: Item[] = [];
  let start: Pos | null = null;
  let exit: Pos | null = null;
  let enemyId = 1000;
  let itemId = 1;

  for (let y = 0; y < height; y += 1) {
    const row = map[y]!;
    if (row.length !== width) throw new Error(`${label} map has ragged rows`);
    for (let x = 0; x < width; x += 1) {
      const ch = row[x]!;
      const pos: Pos = { x, y };
      switch (ch) {
        case '#':
          tiles.push({ type: 'wall' });
          break;
        case '.':
          tiles.push({ type: 'floor' });
          break;
        case 'S':
          tiles.push({ type: 'floor' });
          start = pos;
          break;
        case 'E':
          tiles.push({ type: 'exit' });
          exit = pos;
          break;
        case '0':
          tiles.push({ type: 'gate', parity: 0 });
          break;
        case '1':
          tiles.push({ type: 'gate', parity: 1 });
          break;
        case 'x':
          tiles.push({ type: 'static', parity: 0 });
          break;
        case 'y':
          tiles.push({ type: 'static', parity: 1 });
          break;
        case 'c':
          tiles.push({ type: 'capacitor', parity: 0, spent: false });
          break;
        case 'd':
          tiles.push({ type: 'capacitor', parity: 1, spent: false });
          break;
        case 'a':
          tiles.push({ type: 'floor' });
          items.push({ id: itemId++, kind: 'shard', pos, collected: false });
          break;
        case 'm':
          tiles.push({ type: 'floor' });
          items.push({ id: itemId++, kind: 'mote', pos, collected: false });
          break;
        case 'g':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'glitch', pos, parity: 0 });
          break;
        case 'h':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'glitch', pos, parity: 1 });
          break;
        case 's':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'sentinel', pos, parity: 0 });
          break;
        case 't':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'sentinel', pos, parity: 1 });
          break;
        case 'p':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'splitter', pos, parity: 0 });
          break;
        case 'q':
          tiles.push({ type: 'floor' });
          enemies.push({ id: enemyId++, kind: 'splitter', pos, parity: 1 });
          break;
        case '2':
          tiles.push({ type: 'portal', role: 'entry', pairId: 1, parity: 0 });
          break;
        case '3':
          tiles.push({ type: 'portal', role: 'exit', pairId: 1 });
          break;
        case '4':
          tiles.push({ type: 'portal', role: 'entry', pairId: 2, parity: 0 });
          break;
        case '5':
          tiles.push({ type: 'portal', role: 'exit', pairId: 2 });
          break;
        case 'L':
          tiles.push({ type: 'plate', linkId: 1, pressed: false });
          break;
        case 'M':
          tiles.push({ type: 'plate', linkId: 2, pressed: false });
          break;
        case 'K':
          tiles.push({ type: 'shutter', linkId: 1, open: false });
          break;
        case 'N':
          tiles.push({ type: 'shutter', linkId: 2, open: false });
          break;
        case 'k':
          tiles.push({ type: 'shutter', linkId: 1, open: true });
          break;
        case 'n':
          tiles.push({ type: 'shutter', linkId: 2, open: true });
          break;
        case 'i':
          tiles.push({ type: 'inverter' });
          break;
        default:
          throw new Error(`${label} has unknown tile "${ch}"`);
      }
    }
  }

  if (!start) throw new Error(`${label} is missing a start`);
  if (!exit) throw new Error(`${label} is missing an exit`);
  const shardsTotal = items.filter((item) => item.kind === 'shard').length;
  if (shardsTotal === 0) throw new Error(`${label} needs at least one shard`);

  return {
    index,
    width,
    height,
    tiles,
    player: {
      pos: start,
      parity: 0,
      integrity: BALANCE.startIntegrity,
      maxIntegrity: BALANCE.maxIntegrity,
      flips: BALANCE.startFlips,
    },
    enemies,
    items,
    exit,
    exitOpen: false,
    turn: 0,
    integrityLost: 0,
    shardsTotal,
    motesTotal: items.filter((item) => item.kind === 'mote').length,
    capacitorsTotal: tiles.filter((tile) => tile.type === 'capacitor').length,
  };
}
