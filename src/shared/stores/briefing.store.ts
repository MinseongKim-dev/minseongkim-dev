import { create } from 'zustand';
import { api } from '../api/client';
import type { ViewId } from './app.store';
import { localDate } from '@/lib/time';

export interface BriefingHighlight {
  type: 'schedule' | 'task' | 'deadline' | 'project' | 'finance' | 'health' | 'career';
  message: string;
  priority: 'high' | 'medium' | 'low';
}

/** Sunday only: the seven days before the briefing. */
export interface WeeklyReview {
  from: string;
  to: string;
  tasksDone: number;
  habitChecks: number;
  habits: { name: string; days: number }[];
  booksFinished: string[];
  commits: number;
  deploys: number;
  projects: { name: string; commits: number; deploys: number }[];
  review?: string;
  nextFocus?: string;
}

export interface DailyBriefing {
  greeting?: string;
  summary?: string;
  highlights?: BriefingHighlight[];
  suggestions?: string[];
  motivationalNote?: string;
  weekly?: WeeklyReview;
}

export interface BriefingRecord {
  id: string;
  date: string;
  type: string;
  briefing: DailyBriefing;
}

export type AlertLevel = 'none' | 'low' | 'medium' | 'high';

export interface SpecialistBriefMeta {
  insight: string;
  alertLevel: AlertLevel;
  primaryAlert: string | null;
}

interface SpecialistBriefRecord {
  id: string;
  date: string;
  domain: string;
  insight: string;
  alertLevel?: AlertLevel;
  primaryAlert?: string | null;
}

interface BriefingStore {
  item: BriefingRecord | null;
  specialistInsights: Partial<Record<ViewId, string>>;
  specialistMeta: Partial<Record<ViewId, SpecialistBriefMeta>>;
  loading: boolean;
  fetch: () => Promise<void>;
}

const VIEW_TO_DOMAIN: Partial<Record<ViewId, string>> = {
  schedule: 'schedule', tasks: 'tasks', finance: 'finance',
  health: 'health', learning: 'learning', career: 'career', relations: 'relationships',
};

export const useBriefingStore = create<BriefingStore>((set) => ({
  item: null,
  specialistInsights: {},
  specialistMeta: {},
  loading: false,

  fetch: async () => {
    set({ loading: true });
    try {
      const items = await api.get<(BriefingRecord & SpecialistBriefRecord)[]>('/coaching');
      const all = items ?? [];

      const briefings = all
        .filter((i) => i.type === 'daily_briefing')
        .sort((a, b) => b.date.localeCompare(a.date));

      // The briefing is dated in Korean time, like the browser.
      const today = localDate();
      const specialistInsights: Partial<Record<ViewId, string>> = {};
      const specialistMeta: Partial<Record<ViewId, SpecialistBriefMeta>> = {};

      for (const [view, domain] of Object.entries(VIEW_TO_DOMAIN) as [ViewId, string][]) {
        const match = all
          .filter((i) => i.type === 'specialist_brief' && (i as unknown as SpecialistBriefRecord).domain === domain && i.date === today)
          .sort((a, b) => b.date.localeCompare(a.date))[0] as unknown as SpecialistBriefRecord | undefined;
        if (match?.insight) {
          specialistInsights[view] = match.insight;
          specialistMeta[view] = {
            insight: match.insight,
            alertLevel: match.alertLevel ?? 'none',
            primaryAlert: match.primaryAlert ?? null,
          };
        }
      }

      set({ item: briefings[0] ?? null, specialistInsights, specialistMeta });
    } catch {
      // silently fail
    } finally {
      set({ loading: false });
    }
  },
}));
