import { addDays } from '@/lib/time';

export interface DayMark {
  date: string; // YYYY-MM-DD
  commits: number;
  prs: number;
  deploys: number;
  deployFailed: boolean;
}

export interface TimelineEvent {
  kind: 'commit' | 'pr' | 'ci' | 'deploy';
  status: string | null;
  occurred_at: string;
}

const FAILED = new Set(['error', 'failure', 'canceled', 'cancelled', 'timed_out']);

/** Local YYYY-MM-DD for an ISO timestamp. */
export function dayOf(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** One mark per day from `start` for `days` days, counting events by kind. */
export function dayMarks(events: TimelineEvent[], start: string, days: number): DayMark[] {
  const marks: DayMark[] = Array.from({ length: days }, (_, i) => ({
    date: addDays(start, i),
    commits: 0,
    prs: 0,
    deploys: 0,
    deployFailed: false,
  }));
  const index = new Map(marks.map((m, i) => [m.date, i]));
  for (const e of events) {
    const i = index.get(dayOf(e.occurred_at));
    if (i === undefined) continue;
    const m = marks[i];
    if (e.kind === 'commit') m.commits += 1;
    else if (e.kind === 'pr') m.prs += 1;
    else if (e.kind === 'deploy') {
      m.deploys += 1;
      if (e.status && FAILED.has(e.status)) m.deployFailed = true;
    }
  }
  return marks;
}

/** 0–4 intensity for a day's commit count, for the activity strip. */
export function level(n: number): 0 | 1 | 2 | 3 | 4 {
  if (n <= 0) return 0;
  if (n === 1) return 1;
  if (n <= 3) return 2;
  if (n <= 6) return 3;
  return 4;
}

/** Project health in one word: 진행 중, 주춤, 멈춤, or 수집 전. */
export function health(lastActivity: string | null, today: string): { label: string; tone: 'success' | 'neutral' | 'danger' } {
  if (!lastActivity) return { label: '수집 전', tone: 'neutral' };
  const idle = Math.round((Date.parse(`${today}T00:00:00`) - Date.parse(`${dayOf(lastActivity)}T00:00:00`)) / 86_400_000);
  if (idle <= 7) return { label: '진행 중', tone: 'success' };
  if (idle <= 14) return { label: '주춤', tone: 'neutral' };
  return { label: '멈춤', tone: 'danger' };
}
