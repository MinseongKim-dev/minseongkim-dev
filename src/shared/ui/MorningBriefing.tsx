import { useEffect } from 'react';
import { localDate, addDays } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useBriefingStore, type BriefingHighlight } from '@/shared/stores/briefing.store';

const TYPE_LABEL: Record<BriefingHighlight['type'], string> = {
  schedule: '일정',
  task: '할 일',
  deadline: '마감',
  project: '프로젝트',
  finance: '지출',
  health: '건강',
  career: '커리어',
};

/**
 * The 07:00 AI briefing (proactive function), shown on Today. Hidden when the
 * newest briefing is older than yesterday, so a stale one never reads as news.
 */
export function MorningBriefing() {
  const { item, fetch } = useBriefingStore();

  useEffect(() => {
    fetch();
  }, [fetch]);

  const today = localDate();
  const b = item?.briefing;
  if (!item || !b || item.date < addDays(today, -1)) return null;
  const isToday = item.date === today;
  const highlights = (b.highlights ?? []).slice(0, 3);
  const suggestions = (b.suggestions ?? []).slice(0, 2);

  return (
    <section aria-label="아침 브리핑" className="flex flex-col gap-4 rounded-xl border border-border bg-card px-5 py-5 md:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-eyebrow text-xs font-bold tracking-[0.12em] text-primary">MORNING BRIEFING</span>
        <span className="text-xs text-subtle-foreground">{isToday ? '오늘 아침 7시' : '어제 아침'} · AI 요약</span>
      </div>
      {b.summary && <p className="text-[15px] leading-relaxed whitespace-pre-line">{b.summary}</p>}
      {highlights.length > 0 && (
        <ul className="flex flex-col gap-2">
          {highlights.map((h, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span
                className={cn(
                  'w-16 shrink-0 rounded-md px-2 py-0.5 text-center text-xs font-bold',
                  h.priority === 'high' ? 'bg-danger-muted text-danger' : 'bg-muted text-muted-foreground',
                )}
              >
                {TYPE_LABEL[h.type] ?? h.type}
              </span>
              <span className="leading-relaxed">{h.message}</span>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s, i) => (
            <span key={i} className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground">
              {s}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
