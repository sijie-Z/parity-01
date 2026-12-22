import { BALANCE } from './balance';
import type { Progress } from './progress';
import { dailyRating } from './rating';
import type { RunState } from './types';

export type AchievementId =
  | 'first-stable'
  | 'flawless-floor'
  | 'zero-flip-floor'
  | 'hunter-20'
  | 'streak-7'
  | 'deep-free'
  | 'grade-s'
  | 'iron-run';

export interface AchievementDef {
  id: AchievementId;
  glyph: string;
  name: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first-stable',
    glyph: '★',
    name: '初次稳定',
    description: `首次通关每日回路全部 ${BALANCE.dailyFloors} 个扇区`,
  },
  {
    id: 'flawless-floor',
    glyph: '◈',
    name: '一尘不染',
    description: '以零损伤清除一个扇区',
  },
  {
    id: 'zero-flip-floor',
    glyph: '↯',
    name: '零翻转',
    description: '不消耗原地翻转清除一个扇区',
  },
  {
    id: 'hunter-20',
    glyph: '✦',
    name: '故障克星',
    description: `累计击破 ${BALANCE.achievements.hunterKills} 个敌人`,
  },
  {
    id: 'streak-7',
    glyph: '▣',
    name: '七日不断',
    description: `每日回路连续完成 ${BALANCE.achievements.streakDays} 天`,
  },
  {
    id: 'deep-free',
    glyph: '▼',
    name: '深潜者',
    description: `在自由回路抵达第 ${BALANCE.achievements.deepFreeFloor} 扇区`,
  },
  {
    id: 'grade-s',
    glyph: '◇',
    name: 'S 级回路',
    description: '在每日回路获得 S 评级',
  },
  {
    id: 'iron-run',
    glyph: '◎',
    name: '钢铁回路',
    description: `每日回路 ${BALANCE.dailyFloors} 个扇区全部无伤通关`,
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
  return earned;
}
