import type { Certification } from '@/shared/stores/career.store';
import type { LearningGoal } from '@/shared/stores/learning.store';
import { localDate } from './time';

/**
 * Where a goal should be by `today` if progress grew evenly from the day it
 * was added to its target date. Null when either date is missing or the
 * window is empty, so the chart can leave the marker out.
 */
export function expectedProgress(goal: Pick<LearningGoal, 'createdAt' | 'targetDate'>, today: string): number | null {
  if (!goal.createdAt || !goal.targetDate) return null;
  const start = new Date(localDate(new Date(goal.createdAt))).getTime();
  const end = new Date(goal.targetDate).getTime();
  if (!(end > start)) return null;
  const now = new Date(today).getTime();
  return Math.round(Math.min(1, Math.max(0, (now - start) / (end - start))) * 100);
}

export type Pace = 'ahead' | 'close' | 'behind' | 'none';

export const PACE_LABEL: Record<Pace, string> = {
  ahead: '앞서 있어요',
  close: '비슷해요',
  behind: '늦어요',
  none: '목표일 없음',
};

/** Ahead when past the expected mark, behind when more than 15 points short, otherwise close (a goal added today reads close). */
export function pace(progress: number, expected: number | null): Pace {
  if (expected == null) return 'none';
  if (progress > expected) return 'ahead';
  return expected - progress > 15 ? 'behind' : 'close';
}

export interface Milestone {
  id: string;
  name: string;
  done: boolean;
  /** Obtained date, or the status in words when not obtained yet. */
  note: string;
}

const CERT_NOTE: Record<Certification['status'], string> = {
  obtained: '취득',
  expired: '만료',
  studying: '공부 중',
  planned: '예정',
};

/**
 * Certifications as a left-to-right road: obtained (oldest first), then the
 * one being studied, then the planned ones. Expired certs still count as a
 * passed flag.
 */
export function certRoadmap(certs: Certification[]): { steps: Milestone[]; next: Milestone | null; doneCount: number } {
  const rank = { obtained: 0, expired: 0, studying: 1, planned: 2 } as const;
  const steps = certs
    .slice()
    .sort((a, b) => rank[a.status] - rank[b.status] || (a.obtainedDate ?? '').localeCompare(b.obtainedDate ?? ''))
    .map((c) => {
      const done = c.status === 'obtained' || c.status === 'expired';
      return {
        id: c.id,
        name: c.name,
        done,
        note: done && c.obtainedDate ? `${c.obtainedDate.slice(0, 7).replace('-', '.')} ${CERT_NOTE[c.status]}` : CERT_NOTE[c.status],
      };
    });
  const doneCount = steps.filter((s) => s.done).length;
  return { steps, next: steps.find((s) => !s.done) ?? null, doneCount };
}
