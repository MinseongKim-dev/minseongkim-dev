// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { addDays, localDate } from '@/lib/time';
import type { ProjectSummary } from '@/shared/stores/collector.store';
import { ProjectCards, ProjectTimeline } from './ProjectOverview';

const today = localDate();
const iso = (d: string) => new Date(`${d}T12:00:00`).toISOString();
const project: ProjectSummary = {
  id: 'p1',
  name: 'Node',
  github_repo: 'MinseongKim-dev/minseongkim-dev',
  vercel_project: 'node-porfolio',
  is_public: true,
  last_activity_at: iso(today),
  openPrs: 1,
  lastCommitAt: iso(today),
  stale: false,
  events: [
    { project_id: 'p1', source: 'github', kind: 'commit', title: 'feat: 내 서재', url: null, status: null, occurred_at: iso(today) },
    { project_id: 'p1', source: 'vercel', kind: 'deploy', title: 'prod', url: null, status: 'error', occurred_at: iso(addDays(today, -2)) },
  ],
};
project.lastCommit = project.events[0];
project.lastDeploy = project.events[1];

describe('ProjectOverview', () => {
  it('renders a card with health, last commit and a failed deploy', () => {
    render(<ProjectCards projects={[project]} />);
    expect(screen.getByText('진행 중')).toBeTruthy();
    expect(screen.getByText('feat: 내 서재')).toBeTruthy();
    expect(screen.getByText(/배포 실패/)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Node 최근 4주 커밋 1개' })).toBeTruthy();
  });
  it('renders the timeline with a deadline flag', () => {
    render(
      <ProjectTimeline
        projects={[project]}
        deadlines={[{ id: 'd1', source: 'manual', title: 'SQLD 시험', kind: 'exam', due_date: addDays(today, 3), url: null, done: false }]}
      />,
    );
    expect(screen.getByText('SQLD 시험')).toBeTruthy();
    expect(screen.getByText('오늘')).toBeTruthy();
  });
});
