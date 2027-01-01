import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { useDeadlinesStore } from './deadlines.store';

export interface TrackedProject {
  id: string;
  name: string;
  github_repo: string | null;
  vercel_project: string | null;
  is_public: boolean;
  last_activity_at: string | null;
}

export interface ProjectEvent {
  project_id: string;
  source: 'github' | 'vercel';
  kind: 'commit' | 'pr' | 'ci' | 'deploy';
  title: string;
  url: string | null;
  status: string | null;
  occurred_at: string;
}

export interface CollectorRun {
  collector: 'github' | 'vercel' | 'notion';
  status: 'success' | 'error' | 'skipped';
  items: number;
  error: string | null;
  started_at: string;
}

export interface ProjectSummary extends TrackedProject {
  lastCommit?: ProjectEvent;
  lastDeploy?: ProjectEvent;
  lastCi?: ProjectEvent;
  openPrs: number;
  stale: boolean;
  /** Every collected event for this project, newest first. */
  events: ProjectEvent[];
}

export type NewProject = Pick<TrackedProject, 'name' | 'github_repo' | 'vercel_project' | 'is_public'>;

/** Projects from the plan doc, offered as one-tap suggestions (AIMS is left out on purpose). */
export const SUGGESTED_PROJECTS: NewProject[] = [
  { name: 'Node', github_repo: 'MinseongKim-dev/minseongkim-dev', vercel_project: 'node-porfolio', is_public: true },
  { name: 'ms_db', github_repo: 'MinseongKim-dev/ms_db', vercel_project: null, is_public: true },
  { name: '거시경제 투자분석', github_repo: 'MinseongKim-dev/macro-invest-agent-system', vercel_project: 'macro-invest-agent-system', is_public: true },
  { name: '알고리즘 풀이', github_repo: 'MinseongKim-dev/algorithm-practice', vercel_project: null, is_public: false },
];

const STALE_DAYS = 14;

interface CollectorStore {
  projects: ProjectSummary[];
  runs: CollectorRun[];
  loading: boolean;
  collecting: boolean;
  /** Set when the phase 1 tables don't exist yet (migration not applied). */
  notReady: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  addProjects: (items: NewProject[]) => Promise<void>;
  archiveProject: (id: string) => Promise<void>;
  collectNow: () => Promise<string>;
}

function summarize(projects: TrackedProject[], events: ProjectEvent[]): ProjectSummary[] {
  const now = Date.now();
  return projects.map((p) => {
    const mine = events.filter((e) => e.project_id === p.id);
    const first = (kind: ProjectEvent['kind']) => mine.find((e) => e.kind === kind);
    const last = p.last_activity_at ? new Date(p.last_activity_at).getTime() : 0;
    return {
      ...p,
      lastCommit: first('commit'),
      lastDeploy: first('deploy'),
      lastCi: first('ci'),
      openPrs: mine.filter((e) => e.kind === 'pr' && (e.status === 'open' || e.status === 'draft')).length,
      stale: last > 0 && now - last > STALE_DAYS * 86_400_000,
      events: mine,
    };
  });
}

function isMissingTable(message: string) {
  return /does not exist|schema cache|PGRST205|42P01/i.test(message);
}

export const useCollectorStore = create<CollectorStore>((set, get) => ({
  projects: [],
  runs: [],
  loading: false,
  collecting: false,
  notReady: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const { data: projects, error } = await supabase
      .from('tracked_projects')
      .select('id, name, github_repo, vercel_project, is_public, last_activity_at')
      .eq('archived', false)
      .order('last_activity_at', { ascending: false, nullsFirst: false });

    if (error) {
      set({ loading: false, notReady: isMissingTable(error.message), error: isMissingTable(error.message) ? null : error.message });
      return;
    }

    const ids = (projects ?? []).map((p) => p.id);
    const [eventsRes, runsRes] = await Promise.all([
      ids.length
        ? supabase
            .from('project_events')
            .select('project_id, source, kind, title, url, status, occurred_at')
            .in('project_id', ids)
            .order('occurred_at', { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [] as ProjectEvent[], error: null }),
      supabase
        .from('collector_runs')
        .select('collector, status, items, error, started_at')
        .order('started_at', { ascending: false })
        .limit(12),
    ]);

    set({
      loading: false,
      notReady: false,
      projects: summarize((projects ?? []) as TrackedProject[], (eventsRes.data ?? []) as ProjectEvent[]),
      runs: (runsRes.data ?? []) as CollectorRun[],
      error: eventsRes.error?.message ?? runsRes.error?.message ?? null,
    });
  },

  addProjects: async (items) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('로그인이 필요해요');
    const existing = new Set(get().projects.map((p) => p.github_repo?.toLowerCase()).filter(Boolean));
    const rows = items
      .filter((i) => !i.github_repo || !existing.has(i.github_repo.toLowerCase()))
      .map((i) => ({ ...i, user_id: user.id }));
    if (rows.length === 0) return;
    const { error } = await supabase.from('tracked_projects').insert(rows);
    if (error) throw new Error(error.message);
    await get().fetch();
  },

  archiveProject: async (id) => {
    const { error } = await supabase.from('tracked_projects').update({ archived: true }).eq('id', id);
    if (error) throw new Error(error.message);
    set({ projects: get().projects.filter((p) => p.id !== id) });
  },

  collectNow: async () => {
    set({ collecting: true });
    try {
      const { data, error } = await supabase.functions.invoke('collect', { method: 'POST', body: {} });
      if (error) throw new Error(error.message);
      await Promise.all([get().fetch(), useDeadlinesStore.getState().fetch()]);
      const s = (data as { summary?: { github: number; vercel: number; errors: string[] } | null })?.summary;
      if (!s) return '수집할 프로젝트가 없어요';
      return s.errors.length > 0 ? `일부 실패: ${s.errors[0]}` : `GitHub ${s.github}건, Vercel ${s.vercel}건 가져왔어요`;
    } finally {
      set({ collecting: false });
    }
  },
}));
