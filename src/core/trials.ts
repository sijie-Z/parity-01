import { BALANCE } from './balance';
import { buildFloorFromMap } from './floor-map';
import { sectorThemeById, sectorThemeFor, type SectorTheme, type SectorThemeId } from './sector-theme';
import type { FloorState, RunState } from './types';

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
