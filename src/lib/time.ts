/** "방금", "3시간 전", "5일 전" style relative time in Korean. */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '기록 없음';
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}일 전`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}개월 전`;
  return `${Math.floor(months / 12)}년 전`;
}

/** Today (or `d`) as YYYY-MM-DD in the browser's time zone. */
export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Whole days from `today` to `due` (both YYYY-MM-DD); negative when past. */
export function daysUntil(due: string, today: string): number {
  return Math.round((new Date(due).getTime() - new Date(today).getTime()) / 86_400_000);
}

export function dueLabel(d: number): string {
  return d < 0 ? `${-d}일 지남` : d === 0 ? '오늘 마감' : `${d}일 남음`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** Share of the year that has passed by the end of `date` (YYYY-MM-DD). */
export function yearProgress(date: string): { year: number; day: number; days: number; percent: number } {
  const year = Number(date.slice(0, 4));
  const start = Date.UTC(year, 0, 1);
  const days = Math.round((Date.UTC(year + 1, 0, 1) - start) / 86_400_000);
  const day = Math.round((Date.parse(`${date}T00:00:00Z`) - start) / 86_400_000) + 1;
  return { year, day, days, percent: Math.round((day / days) * 1000) / 10 };
}

/** Monday to Sunday of the week that holds `date`, as YYYY-MM-DD. */
export function weekDates(date: string): string[] {
  const d = new Date(`${date}T00:00:00`);
  const offset = (d.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(date, i - offset));
}

/** Current time as HH:MM in the browser's time zone. */
export function localTime(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
