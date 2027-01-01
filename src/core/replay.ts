import { localized, t, type Language, type StringKey } from '../content/strings';
import { MODULES } from './modules';
import { advanceFloor, applyAction, createRun } from './rules';
import type { Action, GameEvent, ModuleId, RunState } from './types';

export type ReplayFrameKind = 'start' | 'action' | 'advance';

export interface ReplayFrame {
  kind: ReplayFrameKind;
  action: Action | null;
  module: ModuleId | null;
  state: RunState;
  events: GameEvent[];
}

const ACTION_KEYS: Record<Action, StringKey> = {
  up: 'replay.act.up',
  down: 'replay.act.down',
  left: 'replay.act.left',
  right: 'replay.act.right',
  wait: 'replay.act.wait',
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Rebuilds a run step by step from its seed, recorded actions, and per-floor module picks.
 * Pure and read-only: returns fresh states and never touches the source or any storage.
 */
export function replayRun(source: RunState): ReplayFrame[] {
  let current = createRun({
    mode: source.mode,
    seed: source.seed,
    dayKey: source.mode === 'daily' ? source.dayKey : null,
    trialId: source.mode === 'trial' ? (source.trialId ?? undefined) : undefined,
  });
  const frames: ReplayFrame[] = [{ kind: 'start', action: null, module: null, state: current, events: [] }];

  const advance = (): void => {
    const pick = source.modulePicks[current.floorNumber - 1] ?? null;
    const { state: next, events } = advanceFloor(current, pick ?? undefined);
    current = next;
    frames.push({ kind: 'advance', action: null, module: pick, state: current, events });
  };

  let cursor = 0;
  while (cursor < source.actions.length) {
    if (current.phase === 'floorClear') {
      advance();
      continue;
    }
    if (current.phase !== 'playing') break;
    const action = source.actions[cursor]!;
    cursor += 1;
    const { state: next, events } = applyAction(current, action);
    if (next === current) continue;
    current = next;
    frames.push({ kind: 'action', action, module: null, state: current, events });
  }
  // Consumes the final clearance (floorClear → won) once every recorded action has been replayed.
  while (current.phase === 'floorClear') advance();
  return frames;
}

/** Short caption for a replay frame, used by the replay control bar. */
export const REPLAY_SPEEDS = [1, 2, 4] as const;
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
const BASE_STEP_MS = 420;

/** Playback delay per frame for the selected speed; pure so the UI timing stays testable. */
export function replayStepMs(speed: ReplaySpeed): number {
  return BASE_STEP_MS / speed;
}

export function nextReplaySpeed(speed: ReplaySpeed): ReplaySpeed {
  const index = REPLAY_SPEEDS.indexOf(speed);
  return REPLAY_SPEEDS[(index + 1) % REPLAY_SPEEDS.length]!;
}

export function formatReplayFrame(frame: ReplayFrame, lang: Language = 'zh'): string {
  const trial = frame.state.mode === 'trial';
  if (frame.kind === 'start') {
    return trial
      ? t(lang, 'replay.startTrial')
      : t(lang, 'replay.startFloor', { floor: pad2(frame.state.floorNumber) });
  }
  if (frame.kind === 'advance') {
    if (frame.state.phase === 'won') return t(lang, trial ? 'replay.wonTrial' : 'replay.won');
    const floor = pad2(frame.state.floorNumber);
    const module = frame.module
      ? t(lang, 'replay.moduleSuffix', {
          module: localized(lang, MODULES[frame.module].name, MODULES[frame.module].nameEn),
        })
      : '';
    return t(lang, 'replay.enterFloor', { floor }) + module;
  }
  const action = t(lang, ACTION_KEYS[frame.action ?? 'wait']);
  if (frame.state.phase === 'gameOver')
    return t(lang, trial ? 'replay.lossTrial' : 'replay.loss', { action });
  if (frame.state.phase === 'floorClear') {
    return trial
      ? t(lang, 'replay.clearTrial', { action })
      : t(lang, 'replay.clearFloor', { action, floor: pad2(frame.state.floorNumber) });
  }
  return t(lang, 'replay.actionFloor', { action, floor: pad2(frame.state.floorNumber) });
}
