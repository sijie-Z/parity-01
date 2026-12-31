import { BALANCE } from './balance';
import { buildFloorFromMap } from './floor-map';
import { sectorThemeById, sectorThemeFor, type SectorTheme, type SectorThemeId } from './sector-theme';
import type { FloorState, RunState } from './types';

export type TrialId = 'gates' | 'hazards' | 'portal' | 'shutter' | 'final' | 'echo' | 'mirror' | 'prism';

export interface TrialDef {
  id: TrialId;
  index: number;
  name: string;
  nameEn: string;
  brief: string;
  briefEn: string;
  theme: SectorThemeId;
  seed: number;
  map: readonly string[];
}

export const TRIALS: readonly TrialDef[] = [
  {
    id: 'gates',
    index: 1,
    name: '双闸初试',
    nameEn: 'Twin Gates',
    brief: '两扇闸门与一次翻转，读懂落点形态。',
    briefEn: 'Two gates and one flip — learn to read your landing parity.',
    theme: 'space',
    seed: 7101,
    map: ['#######', '#S0...#', '#.###.#', '#1.a..#', '#.###.#', '#..1.E#', '#######'],
  },
  {
    id: 'hazards',
    index: 2,
    name: '干扰回廊',
    nameEn: 'Hazard Hall',
    brief: '斜纹干扰区与电容格，算好每一步落点。',
    briefEn: 'Striped hazards and capacitors — plan every landing.',
    theme: 'emerald',
    seed: 7102,
    map: ['#######', '#Sx.y.#', '#.###.#', '#a.c..#', '#.###.#', '#d.0aE#', '#######'],
  },
  {
    id: 'portal',
    index: 3,
    name: '相位跃迁',
    nameEn: 'Phase Leap',
    brief: '踏入同号传送门，借道抵达出口。',
    briefEn: 'Step into a matching portal and take the shortcut to the exit.',
    theme: 'violet',
    seed: 7103,
    map: ['#######', '#S.2#.#', '#.#.#3#', '#.a.#E#', '#.#.#.#', '#..a#.#', '#######'],
  },
  {
    id: 'shutter',
    index: 4,
    name: '联动闸室',
    nameEn: 'Linked Vault',
    brief: '踩下压力板，让卷帘闸门永久升起。',
    briefEn: 'Press the plate to raise the linked shutters for good.',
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
    nameEn: 'Zero-One Finale',
    brief: '闸门、传送门、干扰区与联动机关的综合试炼。',
    briefEn: 'A combined trial of gates, portals, hazards and linked mechanisms.',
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
  {
    id: 'echo',
    index: 6,
    name: '回声哨廊',
    nameEn: 'Echo Watch',
    brief: '哨兵盯住走廊，分裂体守住桥头；算好落点，穿过闸门直取出口。',
    briefEn:
      'Sentinels watch the hall and a splitter guards the bridge — time your landings through the gate.',
    theme: 'copper',
    seed: 7106,
    map: [
      '#########',
      '#S.a#..s#',
      '#.#.#.#.#',
      '#.0.#.t.#',
      '#.#.#.#.#',
      '#...1...#',
      '#.#.#.#.#',
      '#..aq0tE#',
      '#########',
    ],
  },
  {
    id: 'mirror',
    index: 7,
    name: '镜面回廊',
    nameEn: 'Mirror Gallery',
    brief: '踩上镜面保持形态，借镜光对准交替的闸门穿行回廊。',
    briefEn: 'Mirrors hold your parity across a step — align with alternating gates to cross the gallery.',
    theme: 'violet',
    seed: 7107,
    map: [
      '#########',
      '#Si.0ac.#',
      '#####i..#',
      '#...1...#',
      '#y#i#####',
      '#...#####',
      '###0##..#',
      '#m..ia1E#',
      '#########',
    ],
  },
  {
    id: 'prism',
    index: 8,
    name: '棱镜回廊',
    nameEn: 'Prism Gallery',
    brief: '三道镜像回廊层层换向，借镜光在交替闸门间保持形态，一次走通整条画廊。',
    briefEn:
      'Three mirrored galleries turn back on themselves — hold your parity across alternating gates and walk the whole gallery in one pass.',
    theme: 'violet',
    seed: 7108,
    map: [
      '#########',
      '#S0i1i0a#',
      '#######.#',
      '#amc1i..#',
      '#######.#',
      '#y..0i..#',
      '#######.#',
      '#.1i0idE#',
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
  return buildFloorFromMap(trial.map, { label: `Trial "${trial.id}"`, index: 1 });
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
