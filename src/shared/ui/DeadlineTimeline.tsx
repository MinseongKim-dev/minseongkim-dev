import { useMemo, useState } from 'react';
import { Check, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { addDays, daysUntil, dueLabel, localDate } from '@/lib/time';
import { KIND_LABEL, useDeadlinesStore, type DeadlineKind } from '@/shared/stores/deadlines.store';
import { useTimelineItems, type TimelineItem } from '@/shared/hooks/useTimelineItems';
import { useToastStore } from '@/shared/stores/toast.store';

const WEEKS = 4;

interface Bucket {
  id: string;
  title: string;
  range: string;
  items: TimelineItem[];
  tone?: 'danger';
}

function bucketize(items: TimelineItem[], today: string): { buckets: Bucket[]; later: TimelineItem[] } {
  const fmt = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const overdue = items.filter((i) => i.due < today);
  const weeks: Bucket[] = Array.from({ length: WEEKS }, (_, w) => {
    const from = addDays(today, w * 7);
    const to = addDays(today, w * 7 + 6);
    return {
      id: `w${w}`,
      title: w === 0 ? '이번 주' : w === 1 ? '다음 주' : `${w + 1}주 차`,
      range: `${fmt(from)} – ${fmt(to)}`,
      items: items.filter((i) => i.due >= from && i.due <= to),
    };
  });
  const end = addDays(today, WEEKS * 7 - 1);
  const later = items.filter((i) => i.due > end);
  const buckets = overdue.length
    ? [{ id: 'overdue', title: '지난 마감', range: '아직 안 끝남', items: overdue, tone: 'danger' as const }, ...weeks]
    : weeks;
  return { buckets, later };
}

function ItemRow({ item, today }: { item: TimelineItem; today: string }) {
  const toast = useToastStore((s) => s.add);
  const [busy, setBusy] = useState(false);
  const d = daysUntil(item.due, today);

  async function run(fn: () => Promise<void>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : '바꾸지 못했어요');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(item.onDone, `${item.title} 완료`)}
        aria-label={`${item.title} 완료로 표시`}
        className="group grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-primary disabled:opacity-50"
      >
        <span className="grid h-5 w-5 place-items-center rounded border border-input">
          <Check className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
        </span>
      </button>
      <span className="w-14 shrink-0 rounded-md bg-muted px-2 py-0.5 text-center text-xs font-bold text-muted-foreground">
        {item.label}
      </span>
      <span className="min-w-0 flex-1 truncate text-[15px] font-bold">
        {item.url ? (
          <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 hover:underline">
            <span className="truncate">{item.title}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-subtle-foreground" aria-label="Notion에서 열기" />
          </a>
        ) : (
          item.title
        )}
      </span>
      <span
        className={cn(
          'shrink-0 font-eyebrow text-xs font-bold',
          d < 0 ? 'text-danger' : d <= 3 ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {d < 0 ? dueLabel(d) : d === 0 ? 'D-DAY' : `D-${d}`}
      </span>
      {item.onRemove && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(item.onRemove!, `${item.title} 삭제`)}
          aria-label={`${item.title} 삭제`}
          className="grid h-11 w-9 shrink-0 place-items-center text-subtle-foreground hover:text-danger disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      )}
    </li>
  );
}

function AddDeadlineForm({ onDone }: { onDone: () => void }) {
  const add = useDeadlinesStore((s) => s.add);
  const toast = useToastStore((s) => s.add);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<DeadlineKind>('cert');
  const [due, setDue] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !due) return;
    setSaving(true);
    try {
      await add({ title: title.trim(), kind, due_date: due });
      toast(`${title.trim()}을(를) 추가했어요`, 'success');
      onDone();
    } catch (err) {
      toast(err instanceof Error ? err.message : '추가하지 못했어요');
    } finally {
      setSaving(false);
    }
  }

  const field =
    'min-h-11 rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-subtle-foreground focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[1fr_auto_auto_auto]">
      <label className="sr-only" htmlFor="deadline-title">마감 이름</label>
      <input
        id="deadline-title"
        className={field}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="예: 정보처리기사 실기"
      />
      <label className="sr-only" htmlFor="deadline-kind">종류</label>
      <select id="deadline-kind" className={field} value={kind} onChange={(e) => setKind(e.target.value as DeadlineKind)}>
        {(Object.keys(KIND_LABEL) as DeadlineKind[]).map((k) => (
          <option key={k} value={k}>
            {KIND_LABEL[k]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="deadline-date">날짜</label>
      <input id="deadline-date" type="date" className={field} value={due} min={addDays(localDate(), -14)} onChange={(e) => setDue(e.target.value)} />
      <Button type="submit" disabled={saving || !title.trim() || !due} className="min-h-11">
        추가
      </Button>
    </form>
  );
}

/** Four weeks of deadlines (plus anything overdue), with manual entry for exams and certificates. */
export function DeadlineTimeline() {
  const today = localDate();
  const { items, notReady } = useTimelineItems();
  const [adding, setAdding] = useState(false);
  const { buckets, later } = useMemo(() => bucketize(items, today), [items, today]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          할 일 마감, Notion 과제·시험, 직접 넣은 자격증 시험일을 한 줄로 모았어요.
        </p>
        {!notReady && (
          <Button variant="outline" size="sm" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>
            <Plus className="h-4 w-4" aria-hidden />
            마감 추가
          </Button>
        )}
      </div>

      {notReady && (
        <p className="rounded-lg border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
          시험·자격증 마감은 데이터베이스 업데이트(002) 후에 함께 보여요. 지금은 할 일 마감만 보여요.
        </p>
      )}

      {adding && <AddDeadlineForm onDone={() => setAdding(false)} />}

      <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {buckets.map((b) => (
          <li
            key={b.id}
            className={cn(
              'rounded-xl border bg-card px-4 pt-3.5 pb-2',
              b.tone === 'danger' ? 'border-danger/40' : 'border-border',
              b.id === 'overdue' && 'md:col-span-2',
            )}
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5">
              <span className={cn('text-base font-black', b.tone === 'danger' && 'text-danger')}>{b.title}</span>
              <span className="font-eyebrow text-xs text-subtle-foreground">
                {b.range} · {b.items.length}개
              </span>
            </div>
            {b.items.length === 0 ? (
              <p className="py-4 text-sm text-subtle-foreground">비어 있어요.</p>
            ) : (
              <ul className="divide-y divide-border">
                {b.items.map((i) => (
                  <ItemRow key={i.key} item={i} today={today} />
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>

      {later.length > 0 && (
        <div className="rounded-xl border border-border bg-card px-4 pt-3.5 pb-2">
          <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5">
            <span className="text-base font-black">그 다음</span>
            <span className="font-eyebrow text-xs text-subtle-foreground">4주 이후 · {later.length}개</span>
          </div>
          <ul className="divide-y divide-border">
            {later.slice(0, 5).map((i) => (
              <ItemRow key={i.key} item={i} today={today} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
