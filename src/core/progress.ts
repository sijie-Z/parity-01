import { nextStreak } from './daily';
import type { RunState } from './types';

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
}

export interface Progress {
  bestFree: number;
  dailyStreak: number;
  lastDailyDay: string | null;
  dailyBest: Record<string, number>;
  totalRuns: number;
  totalWins: number;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  progress: Progress;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: { sound: true, reducedMotion: false, highContrast: false },
    progress: {
      bestFree: 0,
      dailyStreak: 0,
      lastDailyDay: null,
      dailyBest: {},
      totalRuns: 0,
      totalWins: 0,
    },
  };
}

function pruneDailyBest(progress: Progress): void {
  const keys = Object.keys(progress.dailyBest).sort();
  for (const key of keys.slice(0, Math.max(0, keys.length - 30))) {
    delete progress.dailyBest[key];
  }
}

export function applyRunResult(save: SaveData, state: RunState): SaveData {
  const next = structuredClone(save);
  next.progress.totalRuns += 1;

  if (state.mode === 'daily' && state.dayKey) {
    if (state.phase === 'won') {
      const updated = nextStreak(next.progress.lastDailyDay, state.dayKey, next.progress.dailyStreak);
      next.progress.dailyStreak = updated.streak;
      next.progress.lastDailyDay = updated.lastCompletedDay;
      next.progress.totalWins += 1;
      const previous = next.progress.dailyBest[state.dayKey] ?? 0;
      next.progress.dailyBest[state.dayKey] = Math.max(previous, state.score);
      pruneDailyBest(next.progress);
    }
  } else if (state.mode === 'free') {
    next.progress.bestFree = Math.max(next.progress.bestFree, state.score);
  }

  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonNegativeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function normalizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!isRecord(raw)) return base;

  const settings = isRecord(raw.settings) ? raw.settings : {};
  const progress = isRecord(raw.progress) ? raw.progress : {};
  const dailyBestRaw = isRecord(progress.dailyBest) ? progress.dailyBest : {};
  const dailyBest: Record<string, number> = {};
  for (const [key, value] of Object.entries(dailyBestRaw)) {
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(key) &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= 0
    ) {
      dailyBest[key] = value;
    }
  }

  const lastDailyDay =
    typeof progress.lastDailyDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(progress.lastDailyDay)
      ? progress.lastDailyDay
      : null;

  return {
    version: 1,
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : true,
      reducedMotion: typeof settings.reducedMotion === 'boolean' ? settings.reducedMotion : false,
      highContrast: typeof settings.highContrast === 'boolean' ? settings.highContrast : false,
    },
    progress: {
      bestFree: nonNegativeNumber(progress.bestFree, 0),
      dailyStreak: Math.floor(nonNegativeNumber(progress.dailyStreak, 0)),
      lastDailyDay,
      dailyBest,
      totalRuns: Math.floor(nonNegativeNumber(progress.totalRuns, 0)),
      totalWins: Math.floor(nonNegativeNumber(progress.totalWins, 0)),
    },
  };
}
