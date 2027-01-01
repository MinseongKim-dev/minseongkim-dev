import { useEffect } from 'react';
import { localDate, addDays } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useBriefingStore, type BriefingHighlight, type WeeklyReview } from '@/shared/stores/briefing.store';

const TYPE_LABEL: Record<BriefingHighlight['type'], string> = {
  schedule: '일정',
  task: '할 일',
  deadline: '마감',
  project: '프로젝트',
  finance: '지출',
  health: '건강',
  career: '커리어',
};

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

function WeeklyBlock({ w }: { w: WeeklyReview }) {
  const stats = [
    { label: '끝낸 할 일', value: w.tasksDone },
    { label: '습관 체크', value: w.habitChecks },
    { label: '다 읽은 책', value: w.booksFinished.length },
    { label: '커밋', value: w.commits },
  ];
  const top = w.projects[0];
  const bestHabit = w.habits.find((h) => h.days > 0);
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-black">지난주 돌아보기</span>
        <span className="font-mono text-xs text-subtle-foreground">
          {md(w.from)} – {md(w.to)}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg bg-muted px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-heading text-2xl font-black">{s.value}</dd>
          </div>
        ))}
      </dl>
      {(top || bestHabit || w.booksFinished.length > 0) && (
        <ul className="flex flex-col gap-1 text-[13px] text-muted-foreground">
          {top && (
            <li>
              가장 많이 움직인 프로젝트: <b className="text-foreground">{top.name}</b> (커밋 {top.commits}, 배포 {top.deploys})
            </li>
          )}
          {bestHabit && (
            <li>
              가장 꾸준한 습관: <b className="text-foreground">{bestHabit.name}</b> 7일 중 {bestHabit.days}일
            </li>
          )}
          {w.booksFinished.length > 0 && <li>다 읽은 책: {w.booksFinished.join(', ')}</li>}
        </ul>
      )}
      {w.review && <p className="text-[15px] leading-relaxed">{w.review}</p>}
      {w.nextFocus && (
        <p className="rounded-lg border border-primary/40 bg-primary-muted px-3 py-2 text-sm">
          <span className="font-bold text-primary">이번 주 초점</span> {w.nextFocus}
        </p>
      )}
    </div>
  );
}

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
      {b.weekly && <WeeklyBlock w={b.weekly} />}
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
