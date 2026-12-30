import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useTasksStore, type Priority, type Task } from '@/shared/stores/tasks.store';
import { useEventsStore } from '@/shared/stores/events.store';

const DAY_START = 9;
const DAY_END = 23;
const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function localDate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function daysUntil(due: string, today: string) {
  return Math.round((new Date(due).getTime() - new Date(today).getTime()) / 86_400_000);
}

function pickFocus(tasks: Task[]) {
  return [...tasks]
    .filter((t) => !t.done)
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.due ?? '9999').localeCompare(b.due ?? '9999'))[0];
}

export function TodayPage() {
  const { items: tasks, fetch: fetchTasks, toggle } = useTasksStore();
  const { items: events, fetch: fetchEvents } = useEventsStore();

  useEffect(() => {
    fetchTasks();
    fetchEvents();
  }, [fetchTasks, fetchEvents]);

  const today = localDate();
  const focus = useMemo(() => pickFocus(tasks), [tasks]);
  const todayEvents = useMemo(
    () => events.filter((e) => e.date === today && e.time).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    [events, today],
  );
  const deadlines = useMemo(
    () =>
      tasks
        .filter((t) => !t.done && t.due && daysUntil(t.due, today) <= 14)
        .sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))
        .slice(0, 5),
    [tasks, today],
  );

  const dateLabel = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <div className="font-mono text-xs tracking-[0.08em] text-subtle-foreground">{today}</div>
        <h1 className="mt-2.5 font-heading text-[34px] leading-tight font-semibold tracking-tight">
          {focus ? `오늘은 ${focus.title}부터.` : '오늘 할 일을 골라 보세요.'}
        </h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">
          {dateLabel} · 일정 {todayEvents.length}개 · 2주 안 마감 {deadlines.length}개
        </p>
      </header>

      <Card className="flex flex-wrap items-center justify-between gap-5 px-6 py-5">
        <div className="flex min-w-0 flex-col gap-2.5">
          <span className="font-mono text-xs text-primary">지금 할 일</span>
          <span className="text-[22px] font-bold">{focus ? focus.title : '남은 할 일이 없어요'}</span>
          {focus && (
            <div className="flex flex-wrap gap-2">
              <Badge>{focus.priority}</Badge>
              {focus.due && <Badge>마감 {focus.due}</Badge>}
            </div>
          )}
        </div>
        <div className="flex gap-2.5">
          {focus && <Button onClick={() => toggle(focus.id, true)}>완료</Button>}
          <Button variant="outline" asChild>
            <Link to="/app/tasks">할 일 전체</Link>
          </Button>
        </div>
      </Card>

      <section aria-label="오늘 블록">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">오늘 블록</h2>
          <span className="font-mono text-xs text-subtle-foreground">
            {String(DAY_START).padStart(2, '0')} — {DAY_END}
          </span>
        </div>
        <div className="relative h-[76px] overflow-hidden rounded-lg border border-border bg-sidebar">
          {todayEvents.length === 0 && (
            <p className="flex h-full items-center px-4 text-sm text-muted-foreground">오늘 시간이 정해진 일정이 없어요. 주간 플랜에서 블록을 잡을 수 있어요.</p>
          )}
          {todayEvents.map((e) => {
            const [h, m] = (e.time ?? '0:0').split(':').map(Number);
            const left = ((h + m / 60 - DAY_START) / (DAY_END - DAY_START)) * 100;
            if (left < 0 || left >= 100) return null;
            return (
              <div
                key={e.id}
                className="absolute top-2.5 bottom-2.5 overflow-hidden rounded-md bg-goal-node-bg px-2.5 py-2 text-xs text-goal-node"
                style={{ left: `${left}%`, width: `${(1 / (DAY_END - DAY_START)) * 100}%`, minWidth: 72 }}
              >
                {e.time} {e.title}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-5">
        <Card>
          <CardHeader>
            <CardTitle>다가오는 마감</CardTitle>
          </CardHeader>
          {deadlines.length === 0 ? (
            <p className="text-sm text-muted-foreground">2주 안에 마감인 할 일이 없어요.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {deadlines.map((t) => {
                const d = daysUntil(t.due!, today);
                return (
                  <li key={t.id} className="flex justify-between gap-3">
                    <span className="truncate">{t.title}</span>
                    <span className={d <= 0 ? 'font-mono text-xs text-warning' : 'font-mono text-xs text-muted-foreground'}>
                      {d < 0 ? `${-d}일 지남` : d === 0 ? '오늘' : `${d}일 남음`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>프로젝트 신호</CardTitle>
            <Link to="/app/projects" className="text-xs text-primary">
              전체 보기
            </Link>
          </CardHeader>
          <p className="text-sm leading-relaxed text-muted-foreground">
            1단계에서 GitHub·Vercel 수집기를 연결하면 멈춘 프로젝트와 배포 상태가 여기에 보여요.
          </p>
        </Card>
      </div>
    </div>
  );
}
