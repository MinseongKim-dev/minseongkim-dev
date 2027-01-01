import { describe, expect, it } from 'vitest';
import type { ProjectEvent, TrackedProject } from './collector.store';
import { summarize } from '@/lib/projects';

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const project = (id: string, name: string): TrackedProject => ({
  id, name, github_repo: `me/${id}`, vercel_project: null, is_public: false, last_activity_at: daysAgo(1),
});
const ev = (project_id: string, kind: ProjectEvent['kind'], ago: number): ProjectEvent => ({
  project_id, source: 'github', kind, title: `${kind} ${ago}`, url: null, status: 'success', occurred_at: daysAgo(ago),
});

describe('summarize', () => {
  it('judges staleness by the last commit, not by CI runs', () => {
    const [fresh, ci] = summarize(
      [project('ci', '자동 작업만'), project('fresh', '커밋함')],
      [ev('ci', 'ci', 1), ev('ci', 'commit', 60), ev('fresh', 'commit', 2)],
    );
    expect(fresh.name).toBe('커밋함');
    expect(fresh.stale).toBe(false);
    expect(ci.name).toBe('자동 작업만');
    expect(ci.stale).toBe(true);
    expect(ci.lastCommit?.title).toBe('commit 60');
  });
  it('leaves a project with no commits unsorted at the end and not stale', () => {
    const out = summarize([project('none', '없음'), project('a', '있음')], [ev('a', 'commit', 3)]);
    expect(out.map((p) => p.name)).toEqual(['있음', '없음']);
    expect(out[1].lastCommitAt).toBeNull();
    expect(out[1].stale).toBe(false);
  });
});
