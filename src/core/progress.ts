import { isLanguagePreference, type LanguagePreference } from '../content/strings';
import { earnedAchievements, isAchievementId, type AchievementId } from './achievements';
import { nextStreak } from './daily';
import { isTrialId, trialFlipsUsed, type TrialId } from './trials';
import type { RunState } from './types';

export interface Settings {
  sound: boolean;
  ambient: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  language: LanguagePreference;
}

export interface TrialRecord {
  bestSteps: number;
  bestFlips: number;
}

export interface Progress {
  bestFree: number;
  bestFreeFloor: number;
  dailyStreak: number;
  lastDailyDay: string | null;
  dailyBest: Record<string, number>;
  totalRuns: number;
  totalWins: number;
  totalKills: number;
  trials: Partial<Record<TrialId, TrialRecord>>;
  achievements: AchievementId[];
}

export interface SaveData {
  version: 1;
  settings: Settings;
  progress: Progress;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: {
      sound: true,
      ambient: false,
      reducedMotion: false,
      highContrast: false,
      language: 'auto',
    },
    progress: {
      bestFree: 0,
      bestFreeFloor: 0,
      dailyStreak: 0,
      lastDailyDay: null,
      dailyBest: {},
      totalRuns: 0,
      totalWins: 0,
      totalKills: 0,
      trials: {},
      achievements: [],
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
  next.progress.totalKills += Math.max(0, Math.floor(state.kills));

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
    next.progress.bestFreeFloor = Math.max(next.progress.bestFreeFloor, state.floorNumber);
  } else if (state.mode === 'trial' && state.phase === 'won' && state.trialId && isTrialId(state.trialId)) {
    const steps = Math.max(0, Math.floor(state.steps));
    const flips = trialFlipsUsed(state);
    const previous = next.progress.trials[state.trialId];
    next.progress.trials[state.trialId] = previous
      ? {
          bestSteps: Math.min(previous.bestSteps, steps),
          bestFlips: Math.min(previous.bestFlips, flips),
        }
      : { bestSteps: steps, bestFlips: flips };
  }

  const owned = new Set<AchievementId>(next.progress.achievements);
  for (const id of earnedAchievements(next.progress, state)) {
    if (owned.has(id)) continue;
    owned.add(id);
    next.progress.achievements.push(id);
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

  const achievements: AchievementId[] = [];
  if (Array.isArray(progress.achievements)) {
    for (const value of progress.achievements) {
      if (isAchievementId(value) && !achievements.includes(value)) achievements.push(value);
    }
  }

  const trialsRaw = isRecord(progress.trials) ? progress.trials : {};
  const trials: Partial<Record<TrialId, TrialRecord>> = {};
  for (const [key, value] of Object.entries(trialsRaw)) {
    if (!isTrialId(key) || !isRecord(value)) continue;
    const { bestSteps, bestFlips } = value;
    if (
      typeof bestSteps === 'number' &&
      Number.isInteger(bestSteps) &&
      bestSteps >= 0 &&
      typeof bestFlips === 'number' &&
      Number.isInteger(bestFlips) &&
      bestFlips >= 0
    ) {
      trials[key] = { bestSteps, bestFlips };
    }
  }

  return {
    version: 1,
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : true,
      ambient: typeof settings.ambient === 'boolean' ? settings.ambient : false,
      reducedMotion: typeof settings.reducedMotion === 'boolean' ? settings.reducedMotion : false,
      highContrast: typeof settings.highContrast === 'boolean' ? settings.highContrast : false,
      language: isLanguagePreference(settings.language) ? settings.language : 'auto',
    },
    progress: {
      bestFree: nonNegativeNumber(progress.bestFree, 0),
      bestFreeFloor: Math.floor(nonNegativeNumber(progress.bestFreeFloor, 0)),
      dailyStreak: Math.floor(nonNegativeNumber(progress.dailyStreak, 0)),
      lastDailyDay,
      dailyBest,
      totalRuns: Math.floor(nonNegativeNumber(progress.totalRuns, 0)),
      totalWins: Math.floor(nonNegativeNumber(progress.totalWins, 0)),
      totalKills: Math.floor(nonNegativeNumber(progress.totalKills, 0)),
      trials,
      achievements,
    },
  };
}
