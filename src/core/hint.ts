import { solveFloor } from './solver';
import type { Action, RunState } from './types';

export interface HintResult {
  action: Action | null;
  solvable: boolean;
}

/**
 * Suggests the first action of a static solve from the current board state.
 * The solver treats enemies as obstacles and counts static damage against the remaining
 * integrity, so the hint never relies on a lethal static route.
 */
export function hintForState(state: RunState): HintResult {
  if (state.phase !== 'playing') return { action: null, solvable: false };
  const budget = Math.max(0, state.floor.player.integrity - 1);
  const solved = solveFloor(state.floor, budget);
  if (!solved.solved) return { action: null, solvable: false };
  return { action: solved.path[0] ?? null, solvable: true };
}
