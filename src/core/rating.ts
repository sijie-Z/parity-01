import { t, type Language } from '../content/strings';
import { BALANCE } from './balance';
import type { FloorRecord, Grade, RunState } from './types';

export interface RatingBreakdown {
  grade: Grade;
  points: number;
  integrityPoints: number;
  collectionPoints: number;
  pacePoints: number;
  parSteps: number;
}

export interface FloorRating {
  grade: Grade;
  points: number;
}

/** Step budget used for the daily pace point: generous enough for careful play, tight enough to reward clean routes. */
export function parStepsFor(floors: number, shardsAvailable: number): number {
  return BALANCE.rating.baseStepsPerFloor * floors + BALANCE.rating.stepsPerShard * shardsAvailable;
}

function dailyGradeForPoints(points: number): Grade {
  if (points >= 4) return 'S';
  if (points === 3) return 'A';
  if (points === 2) return 'B';
  return 'C';
}

/**
 * Daily-run rating: up to 2 points for integrity, 1 for collecting 60% of motes, 1 for finishing within par steps.
 * Returns null for anything other than a completed daily run.
 */
export function dailyRating(state: RunState): RatingBreakdown | null {
  if (state.mode !== 'daily' || state.phase !== 'won') return null;

  const player = state.floor.player;
  const maxIntegrity = Math.max(1, player.maxIntegrity);
  const integrity = Math.max(0, player.integrity);
  const integrityPoints = integrity >= maxIntegrity ? 2 : integrity * 2 >= maxIntegrity ? 1 : 0;
  const collectionPoints =
    state.motesAvailable > 0 &&
    state.motesCollected * 100 >= state.motesAvailable * BALANCE.rating.collectionPercent
      ? 1
      : 0;
  const parSteps = parStepsFor(state.floorNumber, state.shardsAvailable);
  const pacePoints = state.steps <= parSteps ? 1 : 0;
  const points = integrityPoints + collectionPoints + pacePoints;
  return {
    grade: dailyGradeForPoints(points),
    points,
    integrityPoints,
    collectionPoints,
    pacePoints,
    parSteps,
  };
}

/** Per-floor rating: 2 points for taking no damage, 1 for losing at most 1 integrity, plus 1 for half the motes. */
export function floorRating(record: FloorRecord): FloorRating {
  const integrityPoints = record.integrityLost === 0 ? 2 : record.integrityLost === 1 ? 1 : 0;
  const collectionPoints =
    record.motesTotal > 0 &&
    record.motesCollected * 100 >= record.motesTotal * BALANCE.rating.floorMotePercent
      ? 1
      : 0;
  const points = integrityPoints + collectionPoints;
  const grade: Grade = points >= 3 ? 'S' : points === 2 ? 'A' : points === 1 ? 'B' : 'C';
  return { grade, points };
}

export function floorRatings(state: RunState): FloorRating[] {
  return state.floorLog.map(floorRating);
}

export function formatGradeDetail(rating: RatingBreakdown, lang: Language = 'zh'): string {
  return t(lang, 'rating.detail', {
    integrity: rating.integrityPoints,
    collection: rating.collectionPoints,
    pace: rating.pacePoints,
    par: rating.parSteps,
  });
}
