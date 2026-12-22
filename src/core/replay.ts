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

const ACTION_LABELS: Record<Action, string> = {
  up: '向上移动',
  down: '向下移动',
  left: '向左移动',
  right: '向右移动',
  wait: '原地翻转',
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

/** Short Chinese caption for a replay frame, used by the replay control bar. */
export function formatReplayFrame(frame: ReplayFrame): string {
  const trial = frame.state.mode === 'trial';
  if (frame.kind === 'start') {
    return trial ? '起点 · 试炼' : `起点 · 扇区 ${pad2(frame.state.floorNumber)}`;
  }
  if (frame.kind === 'advance') {
    if (frame.state.phase === 'won') return trial ? '试炼通过 · 结算' : '回路稳定 · 结算';
    const module = frame.module ? ` · 装配${MODULES[frame.module].name}` : '';
    return `进入扇区 ${pad2(frame.state.floorNumber)}${module}`;
  }
  const action = ACTION_LABELS[frame.action ?? 'wait'];
  if (frame.state.phase === 'gameOver') return `${action} · ${trial ? '试炼中断' : '信号中断'}`;
  if (frame.state.phase === 'floorClear') {
    return trial ? `${action} · 试炼完成` : `${action} · 扇区 ${pad2(frame.state.floorNumber)} 清除`;
  }
  return `${action} · 扇区 ${pad2(frame.state.floorNumber)}`;
}
