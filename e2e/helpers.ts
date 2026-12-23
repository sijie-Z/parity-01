import type { Page } from '@playwright/test';
import { CARDINALS } from '../src/core/grid';
import { rollModuleChoices } from '../src/core/modules';
import { advanceFloor, applyAction, createRun, previewMove } from '../src/core/rules';
import type { Action, FloorState, ModuleId, RunState } from '../src/core/types';

export const FIXED_DAY_KEY = '2026-12-19';
export const FIXED_TIME = new Date(2026, 11, 19, 10, 0, 0);

const ACTIONS: readonly Action[] = ['up', 'right', 'down', 'left', 'wait'];

const KEY_FOR_ACTION: Record<Action, string> = {
  up: 'ArrowUp',
  right: 'ArrowRight',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  wait: 'Space',
};

function stateKey(state: RunState): string {
  const { floor } = state;
  const player = floor.player;
  let shards = '';
  for (const item of floor.items) {
    if (item.kind === 'shard') shards += item.collected ? '1' : '0';
  }
  let enemies = '';
  for (const enemy of floor.enemies) {
    enemies += `${enemy.pos.x},${enemy.pos.y},${enemy.parity}|`;
  }
  let links = '';
  for (const tile of floor.tiles) {
    if (tile.type === 'plate') links += tile.pressed ? '1' : '0';
    else if (tile.type === 'shutter') links += tile.open ? '1' : '0';
  }
  return `${player.pos.x},${player.pos.y},${player.parity},${player.flips},${player.integrity},${floor.exitOpen ? 1 : 0},${shards},${enemies},${state.bufferUsed ? 1 : 0},${links}`;
}

interface SearchNode {
  state: RunState;
  actions: Action[];
  cost: number;
  score: number;
}

/**
 * Relaxed shortest-walk heuristic for a fixed floor: BFS distance fields over walls and
 * shutter states, ignoring parity, flips, gates and enemies. Closed shutters can be opened
 * by walking to a matching pressure plate first (tracked as a link bitmask).
 */
function buildHeuristic(startFloor: FloorState): (state: RunState) => number {
  const { width, height, tiles } = startFloor;
  const cells = width * height;
  const linkIds: number[] = [];
  for (const tile of tiles) {
    if (tile.type !== 'plate') continue;
    const id = tile.linkId ?? 0;
    if (!linkIds.includes(id)) linkIds.push(id);
  }
  linkIds.sort((a, b) => a - b);
  const bitByLink = new Map<number, number>();
  linkIds.forEach((id, bit) => bitByLink.set(id, bit));
  const plateCellsByBit: number[][] = linkIds.map(() => []);
  const plateBits: { cell: number; bit: number }[] = [];
  for (let cell = 0; cell < cells; cell += 1) {
    const tile = tiles[cell]!;
    if (tile.type !== 'plate') continue;
    const bit = bitByLink.get(tile.linkId ?? 0);
    if (bit === undefined) continue;
    plateCellsByBit[bit]!.push(cell);
    plateBits.push({ cell, bit });
  }
  const masks = 1 << linkIds.length;
  const exitCell = startFloor.exit.y * width + startFloor.exit.x;
  const sourceCells = [
    ...new Set([
      exitCell,
      ...startFloor.items
        .filter((item) => item.kind === 'shard')
        .map((item) => item.pos.y * width + item.pos.x),
      ...plateBits.map((entry) => entry.cell),
    ]),
  ];
  const sourceIndex = new Map<number, number>();
  sourceCells.forEach((cell, index) => sourceIndex.set(cell, index));

  const passable = (cell: number, mask: number): boolean => {
    const tile = tiles[cell]!;
    if (tile.type === 'wall' || tile.type === 'void') return false;
    if (tile.type === 'shutter') {
      if (tile.open === true) return true;
      const bit = bitByLink.get(tile.linkId ?? 0);
      return bit !== undefined && (mask & (1 << bit)) !== 0;
    }
    return true;
  };

  const distByMask: Int16Array[][] = [];
  for (let mask = 0; mask < masks; mask += 1) {
    const fields: Int16Array[] = [];
    for (const source of sourceCells) {
      const dist = new Int16Array(cells).fill(-1);
      const queue: number[] = [source];
      dist[source] = 0;
      for (let head = 0; head < queue.length; head += 1) {
        const cur = queue[head]!;
        const cx = cur % width;
        const cy = Math.floor(cur / width);
        for (const dir of CARDINALS) {
          const nx = cx + dir.dx;
          const ny = cy + dir.dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (dist[next] !== -1 || !passable(next, mask)) continue;
          dist[next] = (dist[cur]! + 1) as number;
          queue.push(next);
        }
      }
      fields.push(dist);
    }
    distByMask.push(fields);
  }

  const distanceFrom = (cell: number, mask: number, targetCell: number): number => {
    const index = sourceIndex.get(targetCell);
    if (index === undefined) return -1;
    return distByMask[mask]![index]![cell]!;
  };

  const relaxedDistance = (cell: number, mask: number, targetCell: number, depth: number): number => {
    const direct = distanceFrom(cell, mask, targetCell);
    let best = direct >= 0 ? direct : Number.POSITIVE_INFINITY;
    if (depth >= linkIds.length) return best;
    for (let bit = 0; bit < linkIds.length; bit += 1) {
      if (mask & (1 << bit)) continue;
      for (const plateCell of plateCellsByBit[bit]!) {
        const toPlate = distanceFrom(cell, mask, plateCell);
        if (toPlate < 0) continue;
        const rest = relaxedDistance(plateCell, mask | (1 << bit), targetCell, depth + 1);
        if (rest !== Number.POSITIVE_INFINITY) best = Math.min(best, toPlate + rest);
      }
    }
    return best;
  };

  const manhattanBetween = (a: number, b: number): number =>
    Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width));

  const edgeDistance = (a: number, b: number, mask: number): number => {
    if (a === b) return 0;
    let best = Number.POSITIVE_INFINITY;
    const direct = distanceFrom(a, mask, b);
    if (direct >= 0) best = direct;
    const reverse = distanceFrom(b, mask, a);
    if (reverse >= 0 && reverse < best) best = reverse;
    if (best !== Number.POSITIVE_INFINITY) return best;
    if (sourceIndex.has(b)) best = relaxedDistance(a, mask, b, 0);
    if (sourceIndex.has(a)) best = Math.min(best, relaxedDistance(b, mask, a, 0));
    return best === Number.POSITIVE_INFINITY ? manhattanBetween(a, b) : best;
  };

  return (state: RunState): number => {
    const { floor } = state;
    const playerCell = floor.player.pos.y * width + floor.player.pos.x;
    let mask = 0;
    for (const entry of plateBits) {
      if (floor.tiles[entry.cell]?.pressed === true) mask |= 1 << entry.bit;
    }
    // Minimum spanning tree over the player, the exit and every remaining shard:
    // a lower bound on any walk that collects all shards and reaches the exit.
    const nodes = [playerCell, floor.exit.y * width + floor.exit.x];
    for (const item of floor.items) {
      if (item.kind === 'shard' && !item.collected) nodes.push(item.pos.y * width + item.pos.x);
    }
    const count = nodes.length;
    const inTree = new Array<boolean>(count).fill(false);
    const best = new Array<number>(count).fill(Number.POSITIVE_INFINITY);
    best[0] = 0;
    let total = 0;
    for (let iter = 0; iter < count; iter += 1) {
      let u = -1;
      for (let i = 0; i < count; i += 1) {
        if (inTree[i]) continue;
        if (u < 0 || best[i]! < best[u]!) u = i;
      }
      if (u < 0) break;
      inTree[u] = true;
      total += best[u]!;
      for (let v = 0; v < count; v += 1) {
        if (inTree[v]) continue;
        const d = edgeDistance(nodes[u]!, nodes[v]!, mask);
        if (d < best[v]!) best[v] = d;
      }
    }
    return total;
  };
}

/** Deterministic A* used only by E2E to produce a real winning input sequence. */
export function planFloorClear(start: RunState, maxExpansions = 40_000): Action[] | null {
  const heap: SearchNode[] = [];
  const push = (node: SearchNode): void => {
    heap.push(node);
    let index = heap.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (heap[parent]!.score <= heap[index]!.score) break;
      [heap[parent], heap[index]] = [heap[index]!, heap[parent]!];
      index = parent;
    }
  };
  const pop = (): SearchNode => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < heap.length && heap[left]!.score < heap[smallest]!.score) smallest = left;
        if (right < heap.length && heap[right]!.score < heap[smallest]!.score) smallest = right;
        if (smallest === index) break;
        [heap[smallest], heap[index]] = [heap[index]!, heap[smallest]!];
        index = smallest;
      }
    }
    return top;
  };

  const heuristic = buildHeuristic(start.floor);
  push({ state: start, actions: [], cost: 0, score: heuristic(start) });
  const seen = new Set<string>([stateKey(start)]);
  let expansions = 0;

  while (heap.length > 0 && expansions < maxExpansions) {
    const node = pop();
    expansions += 1;
    const state = node.state;
    if (state.phase === 'floorClear') return node.actions;
    if (state.phase !== 'playing') continue;

    for (const action of ACTIONS) {
      if (action === 'wait') {
        if (state.floor.player.flips <= 0) continue;
      } else if (!previewMove(state.floor, action).valid) {
        continue;
      }
      const { state: next, events } = applyAction(state, action);
      if (next === state || next.phase === 'gameOver') continue;
      if (events[0]?.type === 'blocked') continue;
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      const hurt = events.some((event) => event.type === 'hurt');
      const cost = node.cost + 1 + (hurt ? 8 : 0);
      push({
        state: next,
        actions: [...node.actions, action],
        cost,
        score: cost + heuristic(next) * 4,
      });
    }
  }
  return null;
}

/** BFS for the shortest sequence that ends the run, used to test the loss flow. */
export function planGameOver(start: RunState, maxExpansions = 30_000): Action[] | null {
  const queue: { state: RunState; actions: Action[] }[] = [{ state: start, actions: [] }];
  const seen = new Set<string>([stateKey(start)]);
  for (let head = 0; head < queue.length && head < maxExpansions; head += 1) {
    const node = queue[head]!;
    for (const action of ACTIONS) {
      if (action === 'wait' && node.state.floor.player.flips <= 0) continue;
      const { state: next, events } = applyAction(node.state, action);
      if (next === node.state) continue;
      if (events[0]?.type === 'blocked') continue;
      const actions = [...node.actions, action];
      if (next.phase === 'gameOver') return actions;
      if (next.phase !== 'playing') continue;
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: next, actions });
    }
  }
  return null;
}

export interface DailyPlan {
  floors: Action[][];
  /** Three offered modules after clearing each non-final floor. */
  choices: ModuleId[][];
  /** The module picked after clearing each non-final floor. */
  picks: ModuleId[];
  finalState: RunState;
}

/** Simulates the whole daily run offline so the browser test can replay exact inputs. */
export function buildDailyPlan(dayKey: string, pickIndices: readonly number[] = []): DailyPlan {
  let state = createRun({ mode: 'daily', dayKey });
  const floors: Action[][] = [];
  const choices: ModuleId[][] = [];
  const picks: ModuleId[] = [];
  while (state.phase === 'playing') {
    const plan = planFloorClear(state);
    if (!plan) throw new Error(`E2E planner could not clear floor ${state.floorNumber}`);
    for (const action of plan) state = applyAction(state, action).state;
    if (state.phase !== 'floorClear') throw new Error(`floor ${state.floorNumber} did not clear`);
    floors.push(plan);
    const finalFloor = state.targetFloors !== null && state.floorNumber >= state.targetFloors;
    if (finalFloor) {
      state = advanceFloor(state).state;
    } else {
      const offer = rollModuleChoices(state.seed, state.floorNumber);
      choices.push(offer);
      const pick = offer[pickIndices[picks.length] ?? 0] ?? offer[0]!;
      picks.push(pick);
      state = advanceFloor(state, pick).state;
    }
  }
  if (state.phase !== 'won') throw new Error(`daily run ended in unexpected phase ${state.phase}`);
  return { floors, choices, picks, finalState: state };
}

export async function pressActions(page: Page, actions: readonly Action[]): Promise<void> {
  for (const action of actions) {
    await page.keyboard.press(KEY_FOR_ACTION[action]);
  }
}

export interface StoredSave {
  version: number;
  settings: {
    sound: boolean;
    ambient?: boolean;
    reducedMotion?: boolean;
    highContrast?: boolean;
    language?: 'auto' | 'zh' | 'en';
  };
  progress: {
    bestFree: number;
    bestFreeFloor: number;
    dailyStreak: number;
    lastDailyDay: string | null;
    dailyBest: Record<string, number>;
    totalRuns: number;
    totalWins: number;
    totalKills: number;
    trials: Record<string, { bestSteps: number; bestFlips: number }>;
    achievements: string[];
  };
}

export async function readSave(page: Page): Promise<StoredSave | null> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem('parity01.save.v1');
    return raw ? (JSON.parse(raw) as StoredSave) : null;
  });
}

export function formatScore(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
