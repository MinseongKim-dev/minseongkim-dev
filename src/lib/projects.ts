import { addDays } from '@/lib/time';
import type { ProjectEvent, ProjectSummary, TrackedProject } from '@/shared/stores/collector.store';

const STALE_DAYS = 14;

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

/** Project health from the last commit: 진행 중, 주춤, 멈춤, or 수집 전. */
export function health(lastCommitAt: string | null, today: string): { label: string; tone: 'success' | 'neutral' | 'danger' } {
  if (!lastCommitAt) return { label: '수집 전', tone: 'neutral' };
  const idle = Math.round((Date.parse(`${today}T00:00:00`) - Date.parse(`${dayOf(lastCommitAt)}T00:00:00`)) / 86_400_000);
  if (idle <= 7) return { label: '진행 중', tone: 'success' };
  if (idle <= 14) return { label: '주춤', tone: 'neutral' };
  return { label: '멈춤', tone: 'danger' };
}

/** Project rows with their newest commit, deploy and CI, newest commit first. */
export function summarize(projects: TrackedProject[], events: ProjectEvent[]): ProjectSummary[] {
  const now = Date.now();
  return projects.map((p) => {
    const mine = events.filter((e) => e.project_id === p.id);
    const first = (kind: ProjectEvent['kind']) => mine.find((e) => e.kind === kind);
    const lastCommit = first('commit');
    const last = lastCommit ? new Date(lastCommit.occurred_at).getTime() : 0;
    return {
      ...p,
      lastCommit,
      lastCommitAt: lastCommit?.occurred_at ?? null,
      lastDeploy: first('deploy'),
      lastCi: first('ci'),
      openPrs: mine.filter((e) => e.kind === 'pr' && (e.status === 'open' || e.status === 'draft')).length,
      stale: last > 0 && now - last > STALE_DAYS * 86_400_000,
      events: mine,
    };
  }).sort((a, b) => (b.lastCommitAt ?? '').localeCompare(a.lastCommitAt ?? ''));
}
