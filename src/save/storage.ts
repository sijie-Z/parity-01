import { defaultSave, normalizeSave, type SaveData } from '../core/progress';
import { normalizeRunState } from '../core/resume';
import type { RunState } from '../core/types';

export const SAVE_STORAGE_KEY = 'parity01.save.v1';
export const RUN_STORAGE_KEY = 'parity01.run.v1';

export function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadSave(storage: Storage | undefined = safeStorage()): SaveData {
  try {
    const raw = storage?.getItem(SAVE_STORAGE_KEY);
    if (!raw) return defaultSave();
    return normalizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveData, storage: Storage | undefined = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function loadRun(storage: Storage | undefined = safeStorage()): RunState | null {
  try {
    const raw = storage?.getItem(RUN_STORAGE_KEY);
    if (!raw) return null;
    return normalizeRunState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function persistRun(state: RunState, storage: Storage | undefined = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(RUN_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearRun(storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.removeItem(RUN_STORAGE_KEY);
  } catch {
    // Storage being unavailable is fine: there is nothing to clear.
  }
}
