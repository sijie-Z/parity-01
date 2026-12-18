import { hashString } from './rng';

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

export function formatMonthDay(dayKey: string): { month: string; day: string } {
  const [, month = '01', day = '01'] = dayKey.split('-');
  return { month: `${Number(month)}月`, day };
}

export function formatDayLabel(dayKey: string): string {
  const { month, day } = formatMonthDay(dayKey);
  return `${month} ${Number(day)} 日`;
}
