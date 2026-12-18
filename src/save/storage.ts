import { defaultSave, normalizeSave, type SaveData } from '../core/progress';

const STORAGE_KEY = 'parity01.save.v1';

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadSave(storage: Storage | undefined = safeStorage()): SaveData {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    return normalizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function persistSave(save: SaveData, storage: Storage | undefined = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
