import { create } from 'zustand';
import { api } from '../api/client';
import { addDays } from '@/lib/time';
import { useToastStore } from './toast.store';

export interface Habit {
  id: string;
  name: string;
  /** Days the habit was done, as YYYY-MM-DD. */
  checks: string[];
  archived?: boolean;
}

interface HabitsStore {
  items: Habit[];
  loading: boolean;
  fetch: () => Promise<void>;
  add: (name: string) => Promise<void>;
  toggle: (id: string, date: string) => Promise<boolean>;
  archive: (id: string) => Promise<void>;
}

/** Days in a row up to `today`; today may still be open without breaking the run. */
export function streak(habit: Habit, today: string): number {
  const done = new Set(habit.checks);
  let day = done.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export const useHabitsStore = create<HabitsStore>((set, get) => ({
  items: [],
  loading: false,

  fetch: async () => {
    set({ loading: true });
    try {
      const items = await api.get<Habit[]>('/habits');
      set({ items: (items ?? []).filter((h) => !h.archived).map((h) => ({ ...h, checks: h.checks ?? [] })) });
    } catch (err) {
      useToastStore.getState().add(err instanceof Error ? err.message : '습관을 불러오지 못했어요');
    } finally {
      set({ loading: false });
    }
  },

  add: async (name) => {
    const item = await api.post<Habit>('/habits', { name, checks: [] });
    set((s) => ({ items: [...s.items, { ...item, checks: item.checks ?? [] }] }));
  },

  /** Flips one day and returns whether it is now checked. Rolls back on failure. */
  toggle: async (id, date) => {
    const before = get().items;
    const habit = before.find((h) => h.id === id);
    if (!habit) return false;
    const on = !habit.checks.includes(date);
    const checks = on ? [...habit.checks, date].sort() : habit.checks.filter((d) => d !== date);
    set({ items: before.map((h) => (h.id === id ? { ...h, checks } : h)) });
    try {
      // Keep about a year of history on the record.
      await api.put<Habit>(`/habits/${id}`, { checks: checks.slice(-400) });
      return on;
    } catch (err) {
      set({ items: before });
      useToastStore.getState().add(err instanceof Error ? err.message : '저장하지 못했어요');
      return !on;
    }
  },

  archive: async (id) => {
    const before = get().items;
    set({ items: before.filter((h) => h.id !== id) });
    try {
      await api.put<Habit>(`/habits/${id}`, { archived: true });
    } catch (err) {
      set({ items: before });
      useToastStore.getState().add(err instanceof Error ? err.message : '숨기지 못했어요');
    }
  },
}));
