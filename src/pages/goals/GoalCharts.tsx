import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { PACE_LABEL, certRoadmap, expectedProgress, pace, type Pace } from '@/lib/goals';
import { localDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useCareerStore, type Certification } from '@/shared/stores/career.store';
import type { LearningGoal } from '@/shared/stores/learning.store';
import { Skeleton } from '@/shared/ui/Skeleton';

const PACE_TONE: Record<Pace, string> = {
  ahead: 'bg-success-muted text-success',
  close: 'bg-muted text-muted-foreground',
  behind: 'bg-danger-muted text-danger',
  none: 'bg-muted text-subtle-foreground',
};

function Card({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="text-base font-black">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      </div>
      {children}
    </section>
  );
}

/** One bullet-chart row per goal: the bar is where it is, the line is where it should be today. */
export function GoalBullets({ goals, loading, today }: { goals: LearningGoal[]; loading: boolean; today: string }) {
  return (
    <Card title="목표 한눈에 비교" sub="굵은 막대는 지금, 세로선은 목표일까지 고르게 갔을 때 오늘 있어야 할 곳이에요.">
      {loading && goals.length === 0 ? (
        <div className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      ) : goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">학습 목표를 담으면 여기서 한 줄씩 비교해 드려요.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {goals.map((g) => {
            const expected = expectedProgress(g, today);
            const p = pace(g.progress, expected);
            return (
              <li key={g.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{g.title}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', PACE_TONE[p])}>{PACE_LABEL[p]}</span>
                  <span className="w-10 text-right font-eyebrow text-sm font-bold">{g.progress}%</span>
                </div>
                <div
                  role="img"
                  aria-label={`${g.title} ${g.progress}%${expected != null ? `, 오늘 기준 ${expected}%` : ''}`}
                  className="relative h-3 overflow-hidden rounded-full"
                >
                  <div className="absolute inset-y-0 left-0 w-1/2 bg-border" />
                  <div className="absolute inset-y-0 left-1/2 w-[30%] bg-input/60" />
                  <div className="absolute inset-y-0 left-[80%] w-[20%] bg-input" />
                  <div
                    className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${g.progress}%` }}
                  />
                  {expected != null && <div className="absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `calc(${expected}% - 1px)` }} />}
                </div>
                <span className="text-[11px] text-subtle-foreground">
                  {g.category}
                  {g.targetDate ? ` · ${g.targetDate}까지` : ''}
                  {expected != null ? ` · 오늘 기준 ${expected}%` : ''}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Certifications as flags on one road: filled flags are passed, the ringed one is next. */
export function CertMilestones({ certs, loading }: { certs: Certification[]; loading: boolean }) {
  const { steps, next, doneCount } = certRoadmap(certs);
  const last = steps.length - 1;
  const filled = last > 0 ? Math.max(0, doneCount - 1) / last : doneCount > 0 ? 1 : 0;

  return (
    <Card
      title="자격증 로드맵"
      sub={steps.length > 0 ? `${steps.length}개 중 ${doneCount}개 취득${next ? ` · 다음 깃발은 ${next.name}` : ' · 모두 취득했어요'}` : '지나간 곳에는 깃발이 서요.'}
    >
      {loading && certs.length === 0 ? (
        <Skeleton className="h-16 w-full" />
      ) : steps.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          <Link to="/app/career" className="font-bold text-primary underline-offset-4 hover:underline">
            커리어
          </Link>
          에서 자격증을 담으면 여기에 깃발로 보여요.
        </p>
      ) : (
        <div className="overflow-x-auto pb-1">
          <ol className="relative flex w-full justify-between gap-4 px-2 pt-1" style={{ minWidth: steps.length * 96 }}>
            <span aria-hidden className="absolute top-6 right-12 left-12 h-1 rounded-full bg-muted" />
            <span
              aria-hidden
              className="absolute top-6 left-12 h-1 rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `calc((100% - 96px) * ${filled})` }}
            />
            {steps.map((s) => {
              const isNext = next?.id === s.id;
              return (
                <li key={s.id} className="relative flex w-20 flex-col items-center gap-1.5 text-center">
                  <span
                    className={cn(
                      'grid size-11 place-items-center rounded-full border-2 bg-card',
                      s.done ? 'border-primary text-primary' : isNext ? 'border-foreground text-foreground' : 'border-border text-subtle-foreground',
                    )}
                  >
                    <Flag size={16} aria-hidden className={s.done ? 'fill-primary' : undefined} />
                  </span>
                  <span className={cn('line-clamp-2 text-xs font-bold', !s.done && !isNext && 'text-muted-foreground')}>{s.name}</span>
                  <span className="text-[11px] text-subtle-foreground">{isNext ? `다음 · ${s.note}` : s.note}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Card>
  );
}

/** The chart pair at the top of 목표·자격증. */
export function GoalCharts({ goals, loading }: { goals: LearningGoal[]; loading: boolean }) {
  const { certifications, loading: certLoading, fetch } = useCareerStore();
  useEffect(() => {
    fetch();
  }, [fetch]);
  const today = localDate();
  return (
    <div className="mb-5 grid gap-4 lg:grid-cols-2">
      <GoalBullets goals={goals} loading={loading} today={today} />
      <CertMilestones certs={certifications} loading={certLoading} />
    </div>
  );
}
