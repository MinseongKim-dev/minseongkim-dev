import { GitCommit, GitPullRequest, Rocket } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { dayMarks, health, level, type DayMark } from '@/lib/projects';
import { addDays, localDate, timeAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { ProjectSummary } from '@/shared/stores/collector.store';
import type { Deadline } from '@/shared/stores/deadlines.store';

const LEVEL_BG = ['bg-input', 'bg-primary/30', 'bg-primary/55', 'bg-primary/80', 'bg-primary'] as const;

/** Last 28 days of commits as a 4×7 strip, oldest first. */
function ActivityStrip({ marks, name }: { marks: DayMark[]; name: string }) {
  const total = marks.reduce((n, m) => n + m.commits, 0);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[repeat(28,minmax(0,1fr))] gap-[3px]" role="img" aria-label={`${name} 최근 4주 커밋 ${total}개`}>
        {marks.map((m) => (
          <span key={m.date} title={`${m.date} 커밋 ${m.commits}`} className={cn('aspect-square rounded-[2px]', LEVEL_BG[level(m.commits)])} />
        ))}
      </div>
      <span className="text-[11px] text-subtle-foreground">최근 4주 커밋 {total}개</span>
    </div>
  );
}

export function ProjectCards({ projects }: { projects: ProjectSummary[] }) {
  const today = localDate();
  const start = addDays(today, -27);

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {projects.map((p) => {
        const h = health(p.last_activity_at, today);
        const marks = dayMarks(p.events, start, 28);
        const deployFailed = p.lastDeploy && ['error', 'failure', 'canceled'].includes(p.lastDeploy.status ?? '');
        return (
          <li key={p.id} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[17px] font-black">{p.name}</div>
                <div className="text-xs text-subtle-foreground">마지막 활동 {timeAgo(p.last_activity_at)}</div>
              </div>
              <Badge tone={h.tone}>{h.label}</Badge>
            </div>

            <div className="flex flex-col gap-2 text-[13px]">
              <div className="flex items-center gap-2">
                <GitCommit size={14} aria-hidden className="shrink-0 text-muted-foreground" />
                <span className="truncate">{p.lastCommit?.title ?? (p.github_repo ? '커밋 기록 없음' : 'GitHub 없음')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Rocket size={14} aria-hidden className={cn('shrink-0', deployFailed ? 'text-danger' : 'text-muted-foreground')} />
                <span className={cn('truncate', deployFailed && 'text-danger')}>
                  {p.lastDeploy ? `${deployFailed ? '배포 실패' : '배포됨'} · ${timeAgo(p.lastDeploy.occurred_at)}` : p.vercel_project ? '배포 기록 없음' : 'Vercel 없음'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <GitPullRequest size={14} aria-hidden className="shrink-0 text-muted-foreground" />
                <span>열린 PR {p.openPrs}개</span>
              </div>
            </div>

            <ActivityStrip marks={marks} name={p.name} />
          </li>
        );
      })}
    </ul>
  );
}

const PAST = 20;
const AHEAD = 7;

/** Past three weeks of activity and the week ahead's deadlines, one row per project. */
export function ProjectTimeline({ projects, deadlines }: { projects: ProjectSummary[]; deadlines: Deadline[] }) {
  const today = localDate();
  const start = addDays(today, -PAST);
  const days = PAST + AHEAD + 1;
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const ahead = deadlines.filter((d) => !d.done && d.due_date >= start && d.due_date <= dates[dates.length - 1]);
  const col = (date: string) => dates.indexOf(date);
  const todayCol = col(today);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <div className="min-w-[760px] p-5">
        <div className="grid grid-cols-[140px_1fr] items-end gap-3">
          <span />
          <div className="relative grid text-[10px] text-subtle-foreground" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
            {dates.map((d, i) => (
              <span key={d} className={cn('text-center font-mono', i === todayCol && 'font-bold text-primary')}>
                {i === todayCol ? '오늘' : d.endsWith('-01') || i % 7 === 0 ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}` : ''}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-2 flex flex-col">
          <Row label="마감" dates={dates} todayCol={todayCol}>
            {ahead.map((d) => (
              <span
                key={d.id}
                title={`${d.due_date} ${d.title}`}
                className={cn('z-10 truncate rounded-[4px] px-1 text-[10px] leading-4 font-bold', d.due_date < today ? 'bg-danger-muted text-danger' : 'bg-primary-muted text-primary')}
                style={{ gridColumn: `${col(d.due_date) + 1} / span 3`, gridRow: 1 }}
              >
                {d.title}
              </span>
            ))}
          </Row>
          {projects.map((p) => {
            const marks = dayMarks(p.events, start, days);
            return (
              <Row key={p.id} label={p.name} dates={dates} todayCol={todayCol}>
                {marks.map((m, i) =>
                  m.commits || m.deploys || m.prs ? (
                    <span
                      key={m.date}
                      style={{ gridColumn: i + 1, gridRow: 1 }}
                      title={`${m.date} 커밋 ${m.commits} · PR ${m.prs} · 배포 ${m.deploys}`}
                      className="z-10 flex items-center justify-center gap-[2px]"
                    >
                      {m.commits > 0 && <span className={cn('size-2 rounded-full', LEVEL_BG[Math.max(2, level(m.commits))])} />}
                      {m.deploys > 0 && <span className={cn('size-2 rounded-[2px]', m.deployFailed ? 'bg-danger' : 'bg-success')} />}
                      {m.prs > 0 && <span className="size-2 rounded-full border-2 border-warning" />}
                    </span>
                  ) : null,
                )}
              </Row>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />커밋</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-success" />배포</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-danger" />배포 실패</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full border-2 border-warning" />PR</span>
        </div>
      </div>
    </div>
  );
}

function Row({ label, dates, todayCol, children }: { label: string; dates: string[]; todayCol: number; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] items-center gap-3 border-t border-border py-2.5 first:border-t-0">
      <span className="truncate text-[13px] font-bold">{label}</span>
      <div className="relative grid min-h-5 items-center" style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))` }}>
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-[-10px] w-px bg-primary/50"
          style={{ left: `calc(${((todayCol + 0.5) / dates.length) * 100}%)` }}
        />
        {children}
      </div>
    </div>
  );
}
