import { create } from 'zustand';
import { supabase } from '@/lib/supabase';
import { addDays, localDate } from '@/lib/time';

export type DeadlineKind = 'assignment' | 'exam' | 'cert' | 'other';

export interface Deadline {
  id: string;
  source: 'notion' | 'manual';
  title: string;
  kind: DeadlineKind;
  due_date: string;
  url: string | null;
  done: boolean;
}

export const KIND_LABEL: Record<DeadlineKind, string> = {
  assignment: '과제',
  exam: '시험',
  cert: '자격증',
  other: '기타',
};

export type NewDeadline = Pick<Deadline, 'title' | 'kind' | 'due_date'>;

/** How far back unfinished items stay visible as "overdue". */
const OVERDUE_DAYS = 14;
/** How far ahead the timeline reads. */
const AHEAD_DAYS = 120;

interface DeadlinesStore {
  items: Deadline[];
  loading: boolean;
  /** Set when the deadlines table doesn't exist yet (migration not applied). */
  notReady: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  add: (item: NewDeadline) => Promise<void>;
  toggle: (id: string, done: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

function isMissingTable(message: string) {
  return /does not exist|schema cache|PGRST205|42P01/i.test(message);
}

export const useDeadlinesStore = create<DeadlinesStore>((set, get) => ({
  items: [],
  loading: false,
  notReady: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const today = localDate();
    const { data, error } = await supabase
      .from('deadlines')
      .select('id, source, title, kind, due_date, url, done')
      .gte('due_date', addDays(today, -OVERDUE_DAYS))
      .lte('due_date', addDays(today, AHEAD_DAYS))
      .order('due_date', { ascending: true });
    if (error) {
      const missing = isMissingTable(error.message);
      set({ loading: false, notReady: missing, error: missing ? null : error.message });
      return;
    }
    set({ loading: false, notReady: false, items: (data ?? []) as Deadline[] });
  },

  add: async (item) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('로그인이 필요해요');
    const { data, error } = await supabase
      .from('deadlines')
      .insert({ ...item, source: 'manual', user_id: user.id })
      .select('id, source, title, kind, due_date, url, done')
      .single();
    if (error) throw new Error(error.message);
    set({ items: [...get().items, data as Deadline].sort((a, b) => a.due_date.localeCompare(b.due_date)) });
  },

  toggle: async (id, done) => {
    const before = get().items;
    set({ items: before.map((d) => (d.id === id ? { ...d, done } : d)) });
    const { error } = await supabase.from('deadlines').update({ done }).eq('id', id);
    if (error) {
      set({ items: before });
      throw new Error(error.message);
    }
  },

  remove: async (id) => {
    const before = get().items;
    set({ items: before.filter((d) => d.id !== id) });
    const { error } = await supabase.from('deadlines').delete().eq('id', id);
    if (error) {
      set({ items: before });
      throw new Error(error.message);
    }
  },
}));
