import type { Action, Direction } from '../core/types';

export interface InputHandlers {
  onAction(action: Action): void;
  onSpace(): void;
  onEnter(): void;
  onEscape(): void;
  onTap(): void;
  onActivity(): void;
  onHelp(): void;
  onReplay(): void;
  /** Returns true when the replay consumed the Home / End jump. */
  onJump(edge: 'start' | 'end'): boolean;
  /** True only while the board accepts moves (game screen, phase === "playing"). */
  isGameplayActive(): boolean;
}

const DIRECTION_KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'button',
  'submit',
  'reset',
  'color',
  'file',
]);

/** Text-entry controls consume keys for typing; sliders, checkboxes and buttons must keep shortcuts alive. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  return !NON_TEXT_INPUT_TYPES.has((target as HTMLInputElement).type);
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return isTypingTarget(target) || tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
}

/** Wires keyboard, on-screen D-pad, and swipe gestures to semantic game handlers. */
export function installInput(options: {
  canvas: HTMLElement;
  touchRoot: HTMLElement;
  handlers: InputHandlers;
}): void {
  const { canvas, touchRoot, handlers } = options;

  window.addEventListener('keydown', (event) => {
    handlers.onActivity();
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;

    const target = event.target;
    if (isTypingTarget(target)) return;

    const direction = DIRECTION_KEYS[event.code];
    if (direction) {
      // Outside active gameplay, arrows keep their normal page-scrolling behavior.
      if (!handlers.isGameplayActive()) return;
      if (event.repeat) return;
      event.preventDefault();
      handlers.onAction(direction);
      return;
    }

    if (event.code === 'KeyH' || (event.code === 'Slash' && event.shiftKey)) {
      if (event.repeat) return;
      event.preventDefault();
      handlers.onHelp();
      return;
    }

    if (event.code === 'KeyR') {
      if (event.repeat) return;
      handlers.onReplay();
      return;
    }

    if (event.code === 'Home' || event.code === 'End') {
      if (event.repeat) return;
      if (handlers.onJump(event.code === 'Home' ? 'start' : 'end')) event.preventDefault();
      return;
    }

    if (event.code === 'Space' || event.code === 'Period' || event.code === 'KeyE') {
      // During gameplay, Space always flips — even if a toolbar button still has focus.
      if ((isInteractiveTarget(target) && !handlers.isGameplayActive()) || event.repeat) return;
      event.preventDefault();
      handlers.onSpace();
      return;
    }

    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (isInteractiveTarget(target) || event.repeat) return;
      handlers.onEnter();
      return;
    }

    if (event.code === 'Escape') {
      // Prevent the browser's default Escape handling from immediately closing a
      // dialog that onEscape opens during this same keydown.
      event.preventDefault();
      handlers.onEscape();
    }
  });

  document.addEventListener('pointerdown', () => handlers.onActivity(), { passive: true });

  touchRoot.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.action as Action | undefined;
      if (!action || button.disabled) return;
      handlers.onActivity();
      handlers.onAction(action);
    });
  });

  let gesture: { id: number; x: number; y: number; time: number } | null = null;

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a nice-to-have for swipes that leave the board.
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const elapsed = performance.now() - gesture.time;
    gesture = null;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 22) {
      if (elapsed < 450) handlers.onTap();
      return;
    }
    let direction: Direction;
    if (absX > absY) {
      direction = dx > 0 ? 'right' : 'left';
    } else {
      direction = dy > 0 ? 'down' : 'up';
    }
    handlers.onAction(direction);
  });

  canvas.addEventListener('pointercancel', () => {
    gesture = null;
  });
}
