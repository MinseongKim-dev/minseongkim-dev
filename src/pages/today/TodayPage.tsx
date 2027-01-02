import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { daysUntil, dueLabel, localDate, timeAgo, yearProgress } from '@/lib/time';
import { Eyebrow, SectionHead } from '@/shared/ui/SectionHead';
import { useCollectorStore } from '@/shared/stores/collector.store';
import { useTasksStore, type Priority, type Task } from '@/shared/stores/tasks.store';
import { useEventsStore } from '@/shared/stores/events.store';
import { useDeadlinesStore } from '@/shared/stores/deadlines.store';
import { DeadlineTimeline } from '@/shared/ui/DeadlineTimeline';
import { MorningBriefing } from '@/shared/ui/MorningBriefing';
import { ProgressRing } from '@/shared/ui/ProgressRing';
import { HabitGrid } from '@/shared/ui/HabitGrid';
import { QuickPlan } from '@/shared/ui/QuickPlan';
import { useHabitsStore } from '@/shared/stores/habits.store';
import { useToastStore } from '@/shared/stores/toast.store';
import { useCountUp } from '@/shared/hooks/useCountUp';
import { useTimelineItems } from '@/shared/hooks/useTimelineItems';

const DAY_START = 9;
const DAY_END = 23;
const ROTATE_MS = 7000;
const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const PRIORITY_LABEL: Record<Priority, string> = { urgent: '긴급', high: '높음', medium: '보통', low: '낮음' };

function pickOpen(tasks: Task[]) {
  return [...tasks]
    .filter((t) => !t.done)
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.due ?? '9999').localeCompare(b.due ?? '9999'));
}

interface Slide {
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  cta: { label: string; to: string };
  cards: { tag: string; title: string; meta: string }[];
}

function Hero({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const count = slides.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, count]);

  const s = slides[Math.min(index, count - 1)];
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section aria-roledescription="carousel" aria-label="오늘 배너" className="overflow-hidden rounded border border-border">
      <div className="bg-grid grid min-h-[420px] md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]" aria-live={paused ? 'polite' : 'off'}>
        <div className="flex flex-col justify-center gap-4 px-6 py-10 md:px-14 md:py-14">
          <Eyebrow className="flex items-center gap-3">
            <span className="h-[3px] w-7 bg-primary" aria-hidden />
            {s.eyebrow}
          </Eyebrow>
          <h1 className="font-heading text-[34px] leading-[1.12] font-black tracking-[-0.03em] md:text-[50px]">
            {s.line1}
            <br />
            <span className="text-primary">{s.line2}</span>
          </h1>
          <p className="max-w-[30em] text-base leading-relaxed text-muted-foreground md:text-[17px]">{s.sub}</p>
          <div className="mt-1 flex flex-wrap gap-3">
            <Button asChild className="min-h-12 rounded-[10px] px-5 text-[15px] font-black">
              <Link to={s.cta.to}>{s.cta.label}</Link>
            </Button>
          </div>
        </div>
        <div className="relative hidden min-h-[320px] overflow-hidden md:block" aria-hidden>
          {s.cards.map((c, i) => (
            <div
              key={c.title + i}
              className="absolute w-[min(380px,80%)] rounded-[14px] border-[3px] border-[#2E5A4C] bg-[#18302A] px-5 pt-4 pb-5 text-[#EDEDEF] shadow-[0_24px_40px_rgba(0,0,0,0.45)]"
              style={{ left: i === 0 ? 48 : 220, top: i === 0 ? 120 : 40, transform: `rotate(${i === 0 ? -4 : -7}deg)`, zIndex: 2 - i, opacity: i === 0 ? 1 : 0.7 }}
            >
              <span className="inline-block rounded-md bg-[#4EEBB8] px-2.5 py-0.5 font-eyebrow text-xs font-bold text-[#05140F]">{c.tag}</span>
              <div className={i === 0 ? 'h-24' : 'h-16'} />
              <div className="text-[13px] font-bold text-[#4EEBB8]">{c.meta}</div>
              <div className="mt-1 truncate text-xl font-black">{c.title}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-hero px-5 py-3.5 md:px-8">
        <div className="flex items-center gap-3.5">
          <span className="font-eyebrow text-lg font-bold text-primary">{pad(index + 1)}</span>
          <span className="h-px w-6 bg-input" aria-hidden />
          <span className="font-eyebrow text-[13px] text-muted-foreground">{pad(count)}</span>
          <div className="ml-3 flex gap-1" role="group" aria-label="배너 선택">
            {slides.map((sl, i) => (
              <button
                key={sl.eyebrow}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`${i + 1}번 배너 보기`}
                aria-current={i === index}
                className="grid h-11 w-9 place-items-center"
              >
                <span className={cn('h-1.5 rounded-full transition-all motion-reduce:transition-none', i === index ? 'w-8 bg-primary' : 'w-2 bg-input')} />
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center text-sm">
          <button type="button" onClick={() => setPaused((p) => !p)} className="flex min-h-11 items-center gap-1.5 px-2.5">
            {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
            {paused ? '재생' : '일시정지'}
          </button>
          <span className="mx-1 h-4 w-px bg-input" aria-hidden />
          <button type="button" onClick={() => setIndex((i) => (i - 1 + count) % count)} className="min-h-11 px-2.5">
            이전
          </button>
          <button type="button" onClick={() => setIndex((i) => (i + 1) % count)} className="min-h-11 px-2.5">
            다음
          </button>
        </div>
      </div>
    </section>
  );
}

/** Greeting, today's completion ring and how much of the year has passed. */
function TodayHeader({ done, total, today }: { done: number; total: number; today: string }) {
  const year = yearProgress(today);
  // Re-keyed when a check lands so the ring glows once.
  const [glow, setGlow] = useState({ n: 0, last: done });
  if (done !== glow.last) setGlow({ n: done > glow.last ? glow.n + 1 : glow.n, last: done });
  const ratio = total > 0 ? done / total : 0;
  const yearShown = useCountUp(year.percent);
  const ratioShown = useCountUp(Math.round(ratio * 100));

  return (
    <header className="flex flex-wrap items-center justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-sm text-muted-foreground">
          <span className="mr-2 text-primary" aria-hidden>
            ✳
          </span>
          {new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}
        </span>
        <p className="font-heading text-2xl font-black tracking-[-0.02em] md:text-[28px]">오늘도, 한 칸씩 쌓는 중.</p>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span>
            {year.year}년의 <b className="font-eyebrow font-bold text-foreground">{yearShown}%</b>가 지났어요
          </span>
          <span className="h-1.5 w-24 overflow-hidden rounded-full bg-border" aria-hidden>
            <span className="block h-full rounded-full bg-primary" style={{ width: `${year.percent}%` }} />
          </span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <div className="text-sm font-bold">오늘 체크</div>
          <div className="text-xs text-muted-foreground">{total > 0 ? `${total}개 중 ${done}개` : '오늘 체크할 게 없어요'}</div>
        </div>
        <ProgressRing
          key={glow.n}
          value={ratio}
          label={`오늘 체크 ${total}개 중 ${done}개`}
          className={glow.n > 0 ? 'animate-glow' : undefined}
        >
          <span className="font-eyebrow text-lg font-bold">{ratioShown}%</span>
        </ProgressRing>
      </div>
    </header>
  );
}

export function TodayPage() {
  const { items: tasks, fetch: fetchTasks, toggle } = useTasksStore();
  const toast = useToastStore((s) => s.add);
  const { items: events, fetch: fetchEvents } = useEventsStore();
  const { projects, fetch: fetchProjects } = useCollectorStore();
  const fetchDeadlines = useDeadlinesStore((s) => s.fetch);
  const habits = useHabitsStore((s) => s.items);
  const { items: timeline } = useTimelineItems();
  const { hash } = useLocation();

  // The deadlines slide links to #deadlines on this same page.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  useEffect(() => {
    fetchTasks();
    fetchEvents();
    fetchProjects();
    fetchDeadlines();
  }, [fetchTasks, fetchEvents, fetchProjects, fetchDeadlines]);

  const today = localDate();
  const open = useMemo(() => pickOpen(tasks), [tasks]);
  const focus = open[0];
  const todayEvents = useMemo(
    () => events.filter((e) => e.date === today && e.time).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    [events, today],
  );
  // Tasks with a due date, Notion assignments/exams and manual exam dates, within 2 weeks.
  const deadlines = useMemo(() => timeline.filter((i) => daysUntil(i.due, today) <= 14).slice(0, 6), [timeline, today]);
  // Today's checklist: tasks due today plus every habit.
  const dueToday = tasks.filter((t) => t.due?.slice(0, 10) === today);
  const checksTotal = dueToday.length + habits.length;
  const checksDone = dueToday.filter((t) => t.done).length + habits.filter((h) => h.checks.includes(today)).length;

  const slides: Slide[] = useMemo(() => {
    const nextEvent = todayEvents[0];
    const nearest = deadlines[0];
    return [
      {
        eyebrow: 'FOCUS OF THE DAY',
        line1: focus ? '오늘 하나만 끝낸다면,' : '오늘은 비어 있어요,',
        line2: focus ? `${focus.title}.` : '할 일을 골라 볼까요.',
        sub: focus
          ? `남은 할 일 ${open.length}개 중 우선순위가 가장 높은 하나예요. 이것부터 끝내면 나머지는 훨씬 가벼워져요.`
          : '할 일 목록에서 오늘 할 일을 하나 골라 두면 여기에 크게 보여요.',
        cta: { label: focus ? '할 일 열기' : '할 일 추가하기', to: '/app/tasks' },
        cards: [
          ...(focus ? [{ tag: 'FOCUS', title: focus.title, meta: `${PRIORITY_LABEL[focus.priority]}${focus.due ? ` · 마감 ${focus.due}` : ''}` }] : []),
          ...(open[1] ? [{ tag: 'NEXT', title: open[1].title, meta: PRIORITY_LABEL[open[1].priority] }] : []),
        ],
      },
      {
        eyebrow: 'TODAY BLOCKS',
        line1: nextEvent ? `${nextEvent.time} ${nextEvent.title},` : '시간이 정해진 일정은',
        line2: nextEvent ? `오늘 일정 ${todayEvents.length}개.` : '오늘 하나도 없어요.',
        sub: nextEvent ? '아래 오늘 블록에서 하루 흐름을 한눈에 볼 수 있어요.' : '주간 플랜에서 공부 블록을 잡으면 여기에 시간순으로 떠요.',
        cta: { label: '주간 플랜 보기', to: '/app/plan' },
        cards: todayEvents.slice(0, 2).map((e) => ({ tag: 'BLOCK', title: e.title, meta: e.time ?? '' })),
      },
      {
        eyebrow: 'DEADLINES',
        line1: nearest ? `${nearest.title},` : '2주 안에 마감은',
        line2: nearest ? dueLabel(daysUntil(nearest.due, today)) + '.' : '하나도 없어요.',
        sub: nearest ? `2주 안에 마감이 ${deadlines.length}개 있어요. 과제·시험·할 일을 가까운 것부터 보여 드려요.` : '마감일을 넣은 할 일이나 Notion 과제·시험이 생기면 여기서 먼저 알려 드려요.',
        cta: { label: '4주 마감 보기', to: '/app/today#deadlines' },
        cards: deadlines.slice(0, 2).map((t) => ({ tag: t.label, title: t.title, meta: dueLabel(daysUntil(t.due, today)) })),
      },
      (() => {
        const active = projects[0];
        const stale = projects.filter((p) => p.stale);
        return {
          eyebrow: 'BUILDING NOW',
          line1: active ? `${active.name},` : '진행 중인 프로젝트,',
          line2: !active ? '곧 여기 모여요.' : active.lastCommitAt ? `${timeAgo(active.lastCommitAt)} 마지막 커밋.` : '커밋 기록이 아직 없어요.',
          sub: active
            ? stale.length > 0
              ? `2주 넘게 멈춘 프로젝트가 ${stale.length}개 있어요: ${stale.map((p) => p.name).join(', ')}.`
              : `추적 중인 프로젝트 ${projects.length}개 모두 2주 안에 커밋했어요.`
            : '프로젝트 화면에서 저장소를 추가하면 최근 커밋과 배포 상태가 이 배너에 떠요.',
          cta: { label: '프로젝트 보기', to: '/app/projects' },
          cards: projects.slice(0, 2).map((p) => ({
            tag: p.lastDeploy?.status === 'error' ? 'DEPLOY FAILED' : p.stale ? 'STALE' : 'ACTIVE',
            title: p.name,
            meta: p.lastCommit ? p.lastCommit.title : '커밋 기록 없음',
          })),
        };
      })(),
    ];
  }, [focus, open, todayEvents, deadlines, today, projects]);

  return (
    <div className="flex flex-col gap-10">
      <TodayHeader done={checksDone} total={checksTotal} today={today} />

      <Hero slides={slides} />

      {focus && (
        <div className="-mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-card px-5 py-4">
          <span className="text-[15px] font-black text-primary">지금 할 일</span>
          <span className="hidden h-[18px] w-px bg-border sm:block" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-base font-bold">{focus.title}</span>
          <Button
            size="sm"
            onClick={async () => {
              const title = focus.title;
              if (await toggle(focus.id, true)) toast(`'${title}' 완료했어요`, 'success');
            }}
          >
            완료로 표시
          </Button>
        </div>
      )}

      <MorningBriefing />

      <section aria-label="오늘 블록" className="flex flex-col gap-5">
        <SectionHead eyebrow="TODAY BLOCKS" title="오늘 블록" link={{ label: '주간 플랜', to: '/app/plan' }} />
        <QuickPlan />
        <div className="relative h-[84px] overflow-hidden rounded-lg border border-border bg-card">
          {todayEvents.length === 0 && (
            <p className="flex h-full items-center px-5 text-sm text-muted-foreground">오늘 시간이 정해진 일정이 없어요. 위에 한 문장으로 적으면 블록으로 나눠 드려요.</p>
          )}
          {todayEvents.map((e) => {
            const [h, m] = (e.time ?? '0:0').split(':').map(Number);
            const left = ((h + m / 60 - DAY_START) / (DAY_END - DAY_START)) * 100;
            if (left < 0 || left >= 100) return null;
            return (
              <div
                key={e.id}
                className="absolute top-3 bottom-3 overflow-hidden rounded-md bg-primary-muted px-2.5 py-2 text-xs font-bold text-primary"
                style={{ left: `${left}%`, width: `${((e.duration ?? 60) / 60 / (DAY_END - DAY_START)) * 100}%`, minWidth: 80 }}
              >
                {e.time} {e.title}
              </div>
            );
          })}
        </div>
        <div className="flex justify-between font-eyebrow text-xs text-subtle-foreground">
          <span>{String(DAY_START).padStart(2, '0')}:00</span>
          <span>{DAY_END}:00</span>
        </div>
      </section>

      <section aria-label="이번 주 습관" className="flex flex-col gap-5">
        <SectionHead eyebrow="HABITS" title="이번 주 습관" />
        <HabitGrid />
      </section>

      <section id="deadlines" aria-label="4주 마감" className="flex scroll-mt-24 flex-col gap-5">
        <SectionHead eyebrow="NEXT 4 WEEKS" title="4주 마감" link={{ label: '할 일 전체', to: '/app/tasks' }} />
        <DeadlineTimeline />
      </section>

      <section aria-label="진행 중인 프로젝트" className="flex flex-col gap-5">
        <SectionHead eyebrow="BUILDING NOW" title="진행 중인 프로젝트" link={{ label: '프로젝트 전체', to: '/app/projects' }} />
        {projects.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1F4A3C] bg-primary-muted px-6 py-6">
            <p className="max-w-[36em] text-[15px] leading-relaxed">
              프로젝트 화면에서 저장소를 추가하면 하루 두 번 GitHub·Vercel 데이터를 모아 와서, 멈춘 프로젝트와 배포 상태를 여기에 보여 줘요.
            </p>
            <Button asChild variant="outline">
              <Link to="/app/projects">프로젝트 추가하기</Link>
            </Button>
          </div>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-5">
            {projects.slice(0, 6).map((p) => (
              <li key={p.id} className="overflow-hidden rounded-[14px] border border-border bg-card">
                <div className="bg-grid relative h-28">
                  <span
                    className={cn(
                      'absolute top-3 left-3 rounded-md px-2 py-0.5 font-eyebrow text-xs font-bold',
                      p.lastDeploy?.status === 'error'
                        ? 'bg-[#FF5A6E] text-white'
                        : p.stale
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-primary text-primary-foreground',
                    )}
                  >
                    {p.lastDeploy?.status === 'error' ? 'DEPLOY FAILED' : p.stale ? 'STALE' : 'ACTIVE'}
                  </span>
                  {p.openPrs > 0 && (
                    <span className="absolute right-3 bottom-3 rounded-md bg-black/60 px-2 py-0.5 text-xs font-bold text-[#4EEBB8]">
                      PR {p.openPrs}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 px-5 pt-4 pb-5">
                  <span className="text-lg font-black">{p.name}</span>
                  <span className="truncate text-sm">{p.lastCommit?.title ?? '아직 수집 전'}</span>
                  <span className="text-[13px] text-muted-foreground">마지막 커밋 {timeAgo(p.lastCommitAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
