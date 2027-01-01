import { BALANCE } from './balance';
import type { Progress } from './progress';
import { dailyRating } from './rating';
import { TRIALS } from './trials';
import type { RunState } from './types';

export type AchievementId =
  | 'first-stable'
  | 'flawless-floor'
  | 'zero-flip-floor'
  | 'hunter-20'
  | 'streak-7'
  | 'deep-free'
  | 'grade-s'
  | 'iron-run'
  | 'trial-master'
  | 'capacitor-6';

export interface AchievementDef {
  id: AchievementId;
  glyph: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first-stable',
    glyph: '★',
    name: '初次稳定',
    nameEn: 'First Stable',
    description: `首次通关每日回路全部 ${BALANCE.dailyFloors} 个扇区`,
    descriptionEn: `Clear all ${BALANCE.dailyFloors} sectors of a Daily Run for the first time`,
  },
  {
    id: 'flawless-floor',
    glyph: '◈',
    name: '一尘不染',
    nameEn: 'Spotless',
    description: '以零损伤清除一个扇区',
    descriptionEn: 'Clear a sector without losing any integrity',
  },
  {
    id: 'zero-flip-floor',
    glyph: '↯',
    name: '零翻转',
    nameEn: 'Zero Flips',
    description: '不消耗原地翻转清除一个扇区',
    descriptionEn: 'Clear a sector without using an in-place flip',
  },
  {
    id: 'hunter-20',
    glyph: '✦',
    name: '故障克星',
    nameEn: 'Glitch Hunter',
    description: `累计击破 ${BALANCE.achievements.hunterKills} 个敌人`,
    descriptionEn: `Destroy ${BALANCE.achievements.hunterKills} enemies in total`,
  },
  {
    id: 'streak-7',
    glyph: '▣',
    name: '七日不断',
    nameEn: 'Seven-Day Streak',
    description: `每日回路连续完成 ${BALANCE.achievements.streakDays} 天`,
    descriptionEn: `Complete Daily Runs ${BALANCE.achievements.streakDays} days in a row`,
  },
  {
    id: 'deep-free',
    glyph: '▼',
    name: '深潜者',
    nameEn: 'Deep Diver',
    description: `在自由回路抵达第 ${BALANCE.achievements.deepFreeFloor} 扇区`,
    descriptionEn: `Reach sector ${BALANCE.achievements.deepFreeFloor} in a Free Run`,
  },
  {
    id: 'grade-s',
    glyph: '◇',
    name: 'S 级回路',
    nameEn: 'Grade S Loop',
    description: '在每日回路获得 S 评级',
    descriptionEn: 'Earn an S grade in a Daily Run',
  },
  {
    id: 'iron-run',
    glyph: '◎',
    name: '钢铁回路',
    nameEn: 'Iron Run',
    description: `每日回路 ${BALANCE.dailyFloors} 个扇区全部无伤通关`,
    descriptionEn: `Clear all ${BALANCE.dailyFloors} Daily Run sectors without taking damage`,
  },
  {
    id: 'trial-master',
    glyph: '✪',
    name: '试炼大师',
    nameEn: 'Trial Master',
    description: `通关全部 ${TRIALS.length} 张试炼`,
    descriptionEn: `Clear all ${TRIALS.length} trials`,
  },
  {
    id: 'capacitor-6',
    glyph: '↻',
    name: '电容专家',
    nameEn: 'Capacitor Expert',
    description: `单局充能 ${BALANCE.achievements.capacitorCharges} 个电容格`,
    descriptionEn: `Charge ${BALANCE.achievements.capacitorCharges} capacitors in a single run`,
  },
];

const ACHIEVEMENT_BY_ID = new Map<string, AchievementDef>(ACHIEVEMENTS.map((item) => [item.id, item]));

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && ACHIEVEMENT_BY_ID.has(value);
}

export function achievementById(id: AchievementId): AchievementDef {
  return ACHIEVEMENT_BY_ID.get(id)!;
}

function hasZeroFlipClear(state: RunState): boolean {
  let cursor = 0;
  for (const record of state.floorLog) {
    const end = cursor + record.steps;
    if (end > state.actions.length) break;
    const segment = state.actions.slice(cursor, end);
    cursor = end;
    if (!segment.includes('wait')) return true;
  }
  return false;
}

function hasFlawlessDaily(state: RunState): boolean {
  if (state.mode !== 'daily' || state.phase !== 'won') return false;
  const floors = state.targetFloors ?? BALANCE.dailyFloors;
  return (
    state.floorLog.length >= floors &&
    state.floorLog.slice(0, floors).every((record) => record.integrityLost === 0)
  );
}

/**
 * All achievements whose conditions hold for the given (already merged) progress and run result.
 * Callers diff against previously unlocked IDs to find what is newly unlocked.
 */
export function earnedAchievements(progress: Progress, state: RunState): AchievementId[] {
  const rating = dailyRating(state);
  const earned: AchievementId[] = [];
  if (state.mode === 'daily' && state.phase === 'won') earned.push('first-stable');
  if (state.floorLog.some((record) => record.integrityLost === 0)) earned.push('flawless-floor');
  if (hasZeroFlipClear(state)) earned.push('zero-flip-floor');
  if (progress.totalKills >= BALANCE.achievements.hunterKills) earned.push('hunter-20');
  if (progress.dailyStreak >= BALANCE.achievements.streakDays) earned.push('streak-7');
  if (progress.bestFreeFloor >= BALANCE.achievements.deepFreeFloor) earned.push('deep-free');
  if (rating?.grade === 'S') earned.push('grade-s');
  if (hasFlawlessDaily(state)) earned.push('iron-run');
  if (TRIALS.every((trial) => Boolean(progress.trials[trial.id]))) earned.push('trial-master');
  if (state.capacitorsCharged >= BALANCE.achievements.capacitorCharges) earned.push('capacitor-6');
  return earned;
}

export interface AchievementProgress {
  current: number;
  target: number;
}

/**
 * Numeric progress toward the threshold-based achievements, for the title-screen tracker.
 * Binary achievements (a single-run feat) return null; unlocked achievements report a full bar.
 */
export function achievementProgress(id: AchievementId, progress: Progress): AchievementProgress | null {
  const unlocked = new Set(progress.achievements);
  const done = (target: number): AchievementProgress => ({ current: target, target });
  switch (id) {
    case 'hunter-20':
      return unlocked.has(id)
        ? done(BALANCE.achievements.hunterKills)
        : {
            current: Math.min(progress.totalKills, BALANCE.achievements.hunterKills),
            target: BALANCE.achievements.hunterKills,
          };
    case 'streak-7':
      return unlocked.has(id)
        ? done(BALANCE.achievements.streakDays)
        : {
            current: Math.min(progress.dailyStreak, BALANCE.achievements.streakDays),
            target: BALANCE.achievements.streakDays,
          };
    case 'deep-free':
      return unlocked.has(id)
        ? done(BALANCE.achievements.deepFreeFloor)
        : {
            current: Math.min(progress.bestFreeFloor, BALANCE.achievements.deepFreeFloor),
            target: BALANCE.achievements.deepFreeFloor,
          };
    case 'trial-master':
      return unlocked.has(id)
        ? done(TRIALS.length)
        : {
            current: TRIALS.filter((trial) => Boolean(progress.trials[trial.id])).length,
            target: TRIALS.length,
          };
    default:
      return null;
  }
}
