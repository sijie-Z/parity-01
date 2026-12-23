import { describe, expect, it } from 'vitest';
import {
  activeStreak,
  dailyCalendar,
  dayKeyFromNumber,
  dayNumber,
  formatDayLabel,
  formatMonthDay,
  isNextDay,
  localDayKey,
  nextStreak,
  seedForDay,
  shiftDayKey,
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
    expect(formatMonthDay('2026-12-01', 'en')).toEqual({ month: 'Dec', day: '01' });
    expect(formatDayLabel('2026-01-09', 'en')).toBe('Jan 9');
    expect(formatMonthDay('2026-99-01', 'en')).toEqual({ month: '99', day: '01' });
  });

  it('shifts day keys across month and year boundaries', () => {
    expect(shiftDayKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDayKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftDayKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayKeyFromNumber(dayNumber('2026-12-19'))).toBe('2026-12-19');
  });

  it('builds a 14-day calendar ending today from dailyBest', () => {
    const cells = dailyCalendar({ '2026-12-19': 1234, '2026-12-15': 860, '2026-12-05': 400 }, '2026-12-19');
    expect(cells).toHaveLength(14);
    expect(cells[0]).toEqual({
      dayKey: '2026-12-06',
      month: 12,
      day: 6,
      completed: false,
      score: null,
      isToday: false,
    });
    expect(cells[13]).toEqual({
      dayKey: '2026-12-19',
      month: 12,
      day: 19,
      completed: true,
      score: 1234,
      isToday: true,
    });
    expect(cells.find((cell) => cell.dayKey === '2026-12-15')).toMatchObject({
      completed: true,
      score: 860,
    });
    expect(cells.some((cell) => cell.dayKey === '2026-12-05')).toBe(false);
    expect(cells.filter((cell) => cell.isToday)).toHaveLength(1);
  });

  it('spans month boundaries, keeps zero scores, and clamps the window size', () => {
    const cells = dailyCalendar({ '2026-12-31': 800, '2027-01-01': 0 }, '2027-01-03');
    expect(cells[0]).toMatchObject({ dayKey: '2026-12-21', month: 12, day: 21 });
    expect(cells.at(-1)).toMatchObject({ dayKey: '2027-01-03', month: 1, day: 3, isToday: true });
    expect(cells.find((cell) => cell.dayKey === '2026-12-31')).toMatchObject({
      completed: true,
      score: 800,
    });
    expect(cells.find((cell) => cell.dayKey === '2027-01-01')).toMatchObject({
      completed: true,
      score: 0,
    });
    expect(dailyCalendar({}, '2026-12-19', 0)).toHaveLength(1);
    expect(dailyCalendar({}, '2026-12-19', 999)).toHaveLength(60);
    expect(dailyCalendar({}, '2026-12-19', 3.9)).toHaveLength(3);
    expect(dailyCalendar({}, '2026-12-19', Number.NaN)).toHaveLength(14);
  });

  it('treats invalid stored scores as uncompleted days', () => {
    const cells = dailyCalendar(
      { '2026-12-19': Number.NaN, '2026-12-18': -5, '2026-12-17': Number.POSITIVE_INFINITY },
      '2026-12-19',
    );
    expect(cells.every((cell) => !cell.completed && cell.score === null)).toBe(true);
  });
});
