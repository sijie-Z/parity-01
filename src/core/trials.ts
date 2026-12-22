import { BALANCE } from './balance';
import { sectorThemeById, sectorThemeFor, type SectorTheme, type SectorThemeId } from './sector-theme';
import type { Enemy, FloorState, Item, Pos, RunState, Tile } from './types';

export type TrialId = 'gates' | 'hazards' | 'portal' | 'shutter' | 'final';

export interface TrialDef {
  id: TrialId;
  index: number;
  name: string;
  brief: string;
  theme: SectorThemeId;
  seed: number;
  map: readonly string[];
}

export const TRIALS: readonly TrialDef[] = [
  {
    id: 'gates',
    index: 1,
    name: '双闸初试',
    brief: '两扇闸门与一次翻转，读懂落点形态。',
    theme: 'space',
    seed: 7101,
    map: ['#######', '#S0...#', '#.###.#', '#1.a..#', '#.###.#', '#..1.E#', '#######'],
  },
  {
    id: 'hazards',
    index: 2,
    name: '干扰回廊',
    brief: '斜纹干扰区与电容格，算好每一步落点。',
    theme: 'emerald',
    seed: 7102,
    map: ['#######', '#Sx.y.#', '#.###.#', '#a.c..#', '#.###.#', '#d.0aE#', '#######'],
  },
  {
    id: 'portal',
    index: 3,
    name: '相位跃迁',
    brief: '踏入同号传送门，借道抵达出口。',
    theme: 'violet',
    seed: 7103,
    map: ['#######', '#S.2#.#', '#.#.#3#', '#.a.#E#', '#.#.#.#', '#..a#.#', '#######'],
  },
  {
    id: 'shutter',
    index: 4,
    name: '联动闸室',
    brief: '踩下压力板，让卷帘闸门永久升起。',
    theme: 'copper',
    seed: 7104,
    map: [
      '#########',
      '#S..#...#',
      '#.###.#.#',
      '#.a.K.E.#',
      '#.###.#.#',
      '#..L#...#',
      '#.###.#.#',
      '#..aK...#',
      '#########',
    ],
  },
  {
    id: 'final',
    index: 5,
    name: '零一终局',
    brief: '闸门、传送门、干扰区与联动机关的综合试炼。',
    theme: 'violet',
    seed: 7105,
    map: [
      '#########',
      '#a.a#.KE#',
      '#.0.#.###',
      '#.y.#.t##',
      '#.2.#..##',
      '#..L#..##',
      '#...#3.##',
      '#S..#a.##',
      '#########',
    ],
  },
];

const TRIAL_BY_ID = new Map<string, TrialDef>(TRIALS.map((trial) => [trial.id, trial]));

export function isTrialId(value: unknown): value is TrialId {
  return typeof value === 'string' && TRIAL_BY_ID.has(value);
}

export function trialById(id: TrialId): TrialDef {
  return TRIAL_BY_ID.get(id)!;
}

/** Builds the deterministic starting floor for a handcrafted trial map. */
export function buildTrialFloor(trial: TrialDef): FloorState {
  const height = trial.map.length;
  const width = trial.map[0]?.length ?? 0;
  if (width < 5 || height < 5) throw new Error(`Trial "${trial.id}" map is too small`);
  const tiles: Tile[] = [];
  const enemies: Enemy[] = [];
  const items: Item[] = [];
  let start: Pos | null = null;
  let exit: Pos | null = null;
  let enemyId = 1000;
  let itemId = 1;

  for (let y = 0; y < height; y += 1) {
    const row = trial.map[y]!;
    if (row.length !== width) throw new Error(`Trial "${trial.id}" map has ragged rows`);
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
        default:
          throw new Error(`Trial "${trial.id}" has unknown tile "${ch}"`);
      }
    }
  }

  if (!start) throw new Error(`Trial "${trial.id}" is missing a start`);
  if (!exit) throw new Error(`Trial "${trial.id}" is missing an exit`);
  const shardsTotal = items.filter((item) => item.kind === 'shard').length;
  if (shardsTotal === 0) throw new Error(`Trial "${trial.id}" needs at least one shard`);

  return {
    index: 1,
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

/** In-place flips spent this trial; trials start with the base flip budget and have no modules. */
export function trialFlipsUsed(state: RunState): number {
  return Math.max(0, BALANCE.startFlips - state.floor.player.flips);
}

/** Sector palette for any run: trials use their own theme, regular runs follow the floor band. */
export function runTheme(state: Pick<RunState, 'mode' | 'floorNumber' | 'trialId'>): SectorTheme {
  if (state.mode === 'trial' && state.trialId) return sectorThemeById(trialById(state.trialId).theme);
  return sectorThemeFor(state.floorNumber);
}
