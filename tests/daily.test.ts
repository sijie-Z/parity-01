import { describe, expect, it } from 'vitest';
import {
  activeStreak,
  dayNumber,
  formatDayLabel,
  formatMonthDay,
  isNextDay,
  localDayKey,
  nextStreak,
  seedForDay,
} from '../src/core/daily';

describe('daily helpers', () => {
  it('formats the local day key', () => {
    expect(localDayKey(new Date(2026, 11, 19, 23, 59))).toBe('2026-12-19');
    expect(localDayKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });

  it('derives stable, day-specific seeds', () => {
    expect(seedForDay('2026-12-19')).toBe(seedForDay('2026-12-19'));
    expect(seedForDay('2026-12-19')).not.toBe(seedForDay('2026-12-20'));
  });

  it('recognizes consecutive days across month and year boundaries', () => {
    expect(isNextDay('2026-12-31', '2027-01-01')).toBe(true);
    expect(isNextDay('2026-02-28', '2026-03-01')).toBe(true);
    expect(isNextDay('2026-12-19', '2026-12-21')).toBe(false);
    expect(isNextDay(null, '2026-12-19')).toBe(false);
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
  });

  it('extends, keeps, or resets streaks', () => {
    expect(nextStreak(null, '2026-12-19', 0)).toEqual({ streak: 1, lastCompletedDay: '2026-12-19' });
    expect(nextStreak('2026-12-18', '2026-12-19', 4)).toEqual({ streak: 5, lastCompletedDay: '2026-12-19' });
    expect(nextStreak('2026-12-19', '2026-12-19', 4)).toEqual({ streak: 4, lastCompletedDay: '2026-12-19' });
    expect(nextStreak('2026-12-17', '2026-12-19', 4)).toEqual({ streak: 1, lastCompletedDay: '2026-12-19' });
  });

  it('reports active streaks only for today or yesterday', () => {
    expect(activeStreak('2026-12-19', '2026-12-19', 3)).toBe(3);
    expect(activeStreak('2026-12-18', '2026-12-19', 3)).toBe(3);
    expect(activeStreak('2026-12-17', '2026-12-19', 3)).toBe(0);
    expect(activeStreak(null, '2026-12-19', 0)).toBe(0);
  });

  it('formats labels', () => {
    expect(formatMonthDay('2026-12-01')).toEqual({ month: '12月', day: '01' });
    expect(formatDayLabel('2026-01-09')).toBe('1月 9 日');
  });
});
