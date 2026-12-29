import { countModule, overclockFlipsFor } from './modules';
import { applyAction } from './rules';
import { solveFloor } from './solver';
import type { Action, RunState } from './types';

export interface HintResult {
  action: Action | null;
  solvable: boolean;
}

const FALLBACK_ACTIONS: readonly Action[] = ['up', 'right', 'down', 'left', 'wait'];
const FALLBACK_LOOKAHEAD = 2;

/** Static solve budget: survivable integrity plus remaining Buffer Core absorbs. */
function staticBudget(state: RunState): number {
  const bufferRemaining = Math.max(0, countModule(state.modules, 'buffer') - state.bufferUsed);
  return Math.max(0, state.floor.player.integrity - 1) + bufferRemaining;
}

/** Charge-aware static solve: Overclock Coil adds flips when charging a capacitor. */
function solveForState(state: RunState) {
  return solveFloor(state.floor, staticBudget(state), true, {
    bonusFlipsPerCharge: overclockFlipsFor(state.modules),
  });
}

/** Replays up to `plies` actions under the real rules; false on a blocked move or a lost run. */
function openingSurvives(state: RunState, actions: readonly Action[], plies: number): boolean {
  let current = state;
  for (let i = 0; i < Math.min(plies, actions.length); i += 1) {
    const { state: next, events } = applyAction(current, actions[i]!);
    if (next.phase === 'gameOver' || events.some((event) => event.type === 'blocked')) return false;
    current = next;
    if (current.phase === 'floorClear') return true;
  }
  return true;
}

/**
 * Suggests a next action that is legal and does not immediately end the run.
 * The static solver supplies the preferred first step (enemies as obstacles, static damage within
 * the remaining integrity); that step is rehearsed through the real rules, enemy phase included,
 * so a move that would be lethal this turn is never suggested and the solver's own pick is kept
 * whenever it survives (even if moving enemies later make the successor unsolvable for the static
 * model). When the preferred step is lethal or the static solve is blocked by enemies, the other
 * actions are tried under the real rules and accepted when their successor still solves statically
 * within the remaining integrity and the opening of that route survives the next two real-rule
 * steps — this lets the hint suggest breaking a blocking enemy without bouncing around a doomed spot.
 */
export function hintForState(state: RunState): HintResult {
  if (state.phase !== 'playing') return { action: null, solvable: false };
  const solved = solveForState(state);
  const preferred = solved.solved ? solved.path[0] : undefined;
  const candidates: readonly Action[] = preferred
    ? [preferred, ...FALLBACK_ACTIONS.filter((action) => action !== preferred)]
    : FALLBACK_ACTIONS;

  for (const action of candidates) {
    const { state: next, events } = applyAction(state, action);
    if (next.phase === 'gameOver' || events.some((event) => event.type === 'blocked')) continue;
    if (next.phase === 'floorClear') return { action, solvable: true };
    if (action === preferred) return { action, solvable: true };
    const nextSolved = solveForState(next);
    if (nextSolved.solved && openingSurvives(next, nextSolved.path, FALLBACK_LOOKAHEAD)) {
      return { action, solvable: true };
    }
  }
  return { action: null, solvable: false };
}
