import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { localDate, weekDates } from '@/lib/time';
import { streak, useHabitsStore, type Habit } from '@/shared/stores/habits.store';
import { useToastStore } from '@/shared/stores/toast.store';
import { DrawCheck } from './DrawCheck';

const DAY_LABEL = ['월', '화', '수', '목', '금', '토', '일'];
const STARTERS = ['알고리즘 1문제', '운동 30분', '영어 단어', '독서 20쪽'];

function HabitRow({ habit, days, today }: { habit: Habit; days: string[]; today: string }) {
  const toggle = useHabitsStore((s) => s.toggle);
  const archive = useHabitsStore((s) => s.archive);
  // Bumped on each new check so the cell replays its pop animation.
  const [popped, setPopped] = useState<{ date: string; n: number } | null>(null);
  const run = streak(habit, today);

  async function press(date: string) {
    const on = await toggle(habit.id, date);
    if (on) setPopped((p) => ({ date, n: (p?.n ?? 0) + 1 }));
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-[15px] font-bold">{habit.name}</span>
        <button
          type="button"
          onClick={() => archive(habit.id)}
          aria-label={`${habit.name} 숨기기`}
          className="grid h-8 w-8 shrink-0 place-items-center rounded text-subtle-foreground hover:text-danger"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <span className={cn('justify-self-end font-eyebrow text-xs font-bold sm:order-last', run > 0 ? 'text-primary' : 'text-subtle-foreground')}>
        {run > 0 ? `${run}일 연속` : '시작 전'}
      </span>
      <div className="col-span-2 flex gap-1.5 sm:col-span-1" role="group" aria-label={`${habit.name} 이번 주`}>
        {days.map((d, i) => {
          const on = habit.checks.includes(d);
          const future = d > today;
          return (
            <button
              key={popped?.date === d ? `${d}-${popped.n}` : d}
              type="button"
              disabled={future}
              aria-pressed={on}
              aria-label={`${habit.name} ${DAY_LABEL[i]}요일${on ? ' 완료' : ''}`}
              onClick={() => press(d)}
              className={cn(
                'grid h-10 w-10 place-items-center rounded-md border text-xs font-bold transition-colors motion-reduce:transition-none',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary',
                d === today && !on && 'border-primary/60',
                future && 'cursor-not-allowed opacity-40',
                popped?.date === d && on && 'animate-pop',
              )}
            >
              {on ? popped?.date === d ? <DrawCheck /> : <Check className="h-4 w-4" aria-hidden /> : DAY_LABEL[i]}
            </button>
          );
        })}
      </div>
    </li>
  );
}

/** Habits for this week: tap a day to check it; the streak counts days in a row. */
export function HabitGrid() {
  const { items, fetch, add } = useHabitsStore();
  const toast = useToastStore((s) => s.add);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const today = localDate();
  const days = weekDates(today);

  useEffect(() => {
    fetch();
  }, [fetch]);

  async function create(value: string) {
    const v = value.trim();
    if (!v) return;
    setSaving(true);
    try {
      await add(v);
      setName('');
    } catch (err) {
      toast(err instanceof Error ? err.message : '추가하지 못했어요');
    } finally {
      setSaving(false);
    }
  }

  const field =
    'min-h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-subtle-foreground focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 pt-2 pb-4">
      {items.length === 0 ? (
        <div className="flex flex-col gap-3 pt-3">
          <p className="text-sm text-muted-foreground">매일 체크할 습관을 하나 골라 보세요. 이번 주 칸이 채워질수록 연속 일수가 올라가요.</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <Button key={s} variant="outline" size="sm" disabled={saving} onClick={() => create(s)}>
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {s}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((h) => (
            <HabitRow key={h.id} habit={h} days={days} today={today} />
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create(name);
        }}
      >
        <label htmlFor="habit-name" className="sr-only">새 습관</label>
        <input id="habit-name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="새 습관 (예: 물 2L)" />
        <Button type="submit" variant="outline" disabled={saving || !name.trim()} className="min-h-11">
          추가
        </Button>
      </form>
    </div>
  );
}
