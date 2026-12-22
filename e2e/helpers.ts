import type { Page } from '@playwright/test';
import { rollModuleChoices } from '../src/core/modules';
import { advanceFloor, applyAction, createRun, previewMove } from '../src/core/rules';
import type { Action, ModuleId, RunState } from '../src/core/types';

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
  return `${player.pos.x},${player.pos.y},${player.parity},${player.flips},${player.integrity},${floor.exitOpen ? 1 : 0},${shards},${enemies},${state.bufferUsed ? 1 : 0}`;
}

function heuristic(state: RunState): number {
  const { floor } = state;
  const player = floor.player;
  const remaining = floor.items.filter((item) => item.kind === 'shard' && !item.collected);
  const exitDistance = Math.abs(player.pos.x - floor.exit.x) + Math.abs(player.pos.y - floor.exit.y);
  if (floor.exitOpen || remaining.length === 0) return exitDistance;
  let nearest = Number.POSITIVE_INFINITY;
  for (const item of remaining) {
    nearest = Math.min(nearest, Math.abs(player.pos.x - item.pos.x) + Math.abs(player.pos.y - item.pos.y));
  }
  return nearest + (remaining.length - 1) * 5 + 2;
}

interface SearchNode {
  state: RunState;
  actions: Action[];
  cost: number;
  score: number;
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
  settings: { sound: boolean; reducedMotion?: boolean; highContrast?: boolean };
  progress: {
    bestFree: number;
    bestFreeFloor: number;
    dailyStreak: number;
    lastDailyDay: string | null;
    dailyBest: Record<string, number>;
    totalRuns: number;
    totalWins: number;
    totalKills: number;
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
