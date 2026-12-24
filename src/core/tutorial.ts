import { buildFloorFromMap } from './floor-map';
import { generateFloor } from './generator';
import type { FloorState } from './types';

export interface TutorialDef {
  floor: number;
  title: string;
  titleEn: string;
  brief: string;
  briefEn: string;
  map: readonly string[];
}

/**
 * Fixed opening floors for daily and free runs. Floor 1 introduces gates and static hazards;
 * floor 2 introduces in-place flips and the first glitch. Floor 3 onward is generated per seed.
 */
export const TUTORIAL_FLOORS: readonly TutorialDef[] = [
  {
    floor: 1,
    title: '闸门与干扰区',
    titleEn: 'Gates & Hazards',
    brief: '认识落点形态、闸门与干扰区。',
    briefEn: 'Learn landing parity, gates and hazards.',
    map: [
      '#########',
      '#E.ma.c.#',
      '#.#####.#',
      '#.0...1.#',
      '###...#.#',
      '#xya.m..#',
      '###...#.#',
      '#...S..c#',
      '#########',
    ],
  },
  {
    floor: 2,
    title: '翻转与故障体',
    titleEn: 'Flips & Glitches',
    brief: '用好原地翻转，以相同形态击破故障体。',
    briefEn: 'Use in-place flips to break glitches with matching parity.',
    map: [
      '#########',
      '#S.a..c.#',
      '#.###.#.#',
      '#.0.h.m.#',
      '#####.#.#',
      '#..y.x..#',
      '#.###.#.#',
      '#E.a..c.#',
      '#########',
    ],
  },
];

export const TUTORIAL_FLOOR_COUNT = TUTORIAL_FLOORS.length;

export function tutorialForFloor(floorNumber: number): TutorialDef | null {
  return TUTORIAL_FLOORS.find((def) => def.floor === floorNumber) ?? null;
}

/** Deterministic handcrafted floor for the opening tutorial sectors, or null for generated floors. */
export function tutorialFloorFor(floorNumber: number): FloorState | null {
  const def = tutorialForFloor(floorNumber);
  if (!def) return null;
  return buildFloorFromMap(def.map, { label: `教学层 ${def.floor}`, index: def.floor });
}

/**
 * Floor actually played in daily and free runs: handcrafted tutorial maps for the opening sectors,
 * the seeded generator afterward. Shared by rules, the floor preview CLI and the balance simulation.
 */
export function resolveFloor(seed: number, floorNumber: number): FloorState {
  return tutorialFloorFor(floorNumber) ?? generateFloor(seed, floorNumber);
}
