import type { Language } from '../content/strings';
import { hashString } from './rng';

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function localDayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function seedForDay(dayKey: string): number {
  return hashString(`parity01:daily:${dayKey}`);
}

export function dayNumber(dayKey: string): number {
  const [year, month, day] = dayKey.split('-').map(Number);
  return Math.floor(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / 86400000);
}

export function isNextDay(previousDay: string | null, today: string): boolean {
  if (!previousDay) return false;
  return dayNumber(today) - dayNumber(previousDay) === 1;
}

export function nextStreak(
  lastCompletedDay: string | null,
  today: string,
  currentStreak: number,
): { streak: number; lastCompletedDay: string } {
  if (lastCompletedDay === today) {
    return { streak: Math.max(1, currentStreak), lastCompletedDay: today };
  }
  if (isNextDay(lastCompletedDay, today)) {
    return { streak: currentStreak + 1, lastCompletedDay: today };
  }
  return { streak: 1, lastCompletedDay: today };
}

export function activeStreak(lastCompletedDay: string | null, today: string, storedStreak: number): number {
  if (!lastCompletedDay) return 0;
  if (lastCompletedDay === today || isNextDay(lastCompletedDay, today)) return storedStreak;
  return 0;
}

export function formatMonthDay(dayKey: string, lang: Language = 'zh'): { month: string; day: string } {
  const [, month = '01', day = '01'] = dayKey.split('-');
  const monthNumber = Number(month);
  if (lang === 'en') return { month: EN_MONTHS[monthNumber - 1] ?? month, day };
  return { month: `${monthNumber}月`, day };
}

export function formatDayLabel(dayKey: string, lang: Language = 'zh'): string {
  const { month, day } = formatMonthDay(dayKey, lang);
  return lang === 'en' ? `${month} ${Number(day)}` : `${month} ${Number(day)} 日`;
}

export function dayKeyFromNumber(dayNum: number): string {
  return new Date(dayNum * 86400000).toISOString().slice(0, 10);
}

export function shiftDayKey(dayKey: string, offsetDays: number): string {
  return dayKeyFromNumber(dayNumber(dayKey) + offsetDays);
}

export interface DailyCalendarCell {
  dayKey: string;
  month: number;
  day: number;
  completed: boolean;
  score: number | null;
  isToday: boolean;
}

export const DAILY_CALENDAR_DAYS = 14;

export function dailyCalendar(
  dailyBest: Record<string, number>,
  today: string,
  days: number = DAILY_CALENDAR_DAYS,
): DailyCalendarCell[] {
  const count = Number.isFinite(days) ? Math.max(1, Math.min(60, Math.floor(days))) : DAILY_CALENDAR_DAYS;
  const todayNum = dayNumber(today);
  const cells: DailyCalendarCell[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const dayKey = dayKeyFromNumber(todayNum - offset);
    const rawScore = dailyBest[dayKey];
    const score =
      typeof rawScore === 'number' && Number.isFinite(rawScore) && rawScore >= 0 ? rawScore : null;
    cells.push({
      dayKey,
      month: Number(dayKey.slice(5, 7)),
      day: Number(dayKey.slice(8, 10)),
      completed: score !== null,
      score,
      isToday: dayKey === today,
    });
  }
  return cells;
}
