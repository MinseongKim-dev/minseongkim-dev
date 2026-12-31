import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { localDate, localTime } from '@/lib/time';
import { useEventsStore } from '@/shared/stores/events.store';
import { useToastStore } from '@/shared/stores/toast.store';

interface PlannedBlock {
  title: string;
  start: string;
  minutes: number;
  category: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  work: '업무', personal: '개인', health: '건강', meeting: '미팅', study: '학습', other: '기타',
};

function endTime(start: string, minutes: number) {
  const [h, m] = start.split(':').map(Number);
  const total = Math.min(h * 60 + m + minutes, 24 * 60 - 1);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

async function errorMessage(error: unknown): Promise<string> {
  // FunctionsHttpError keeps the response in `context`; its body has our message.
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    const body = await ctx.json().catch(() => null);
    if (body?.error) return String(body.error);
  }
  return error instanceof Error ? error.message : '시간표를 만들지 못했어요';
}

/** One sentence in, today's time blocks out; nothing is saved until the user confirms. */
export function QuickPlan() {
  const addEvent = useEventsStore((s) => s.add);
  const toast = useToastStore((s) => s.add);
  const [text, setText] = useState('');
  const [blocks, setBlocks] = useState<PlannedBlock[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function plan(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('plan-day', {
        body: { text: text.trim(), date: localDate(), now: localTime() },
      });
      if (error) throw new Error(await errorMessage(error));
      setBlocks((data as { blocks: PlannedBlock[] }).blocks);
    } catch (err) {
      toast(err instanceof Error ? err.message : '시간표를 만들지 못했어요');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!blocks?.length) return;
    setBusy(true);
    const date = localDate();
    let saved = 0;
    for (const b of blocks) {
      try {
        await addEvent({ title: b.title, date, time: b.start, category: b.category, duration: b.minutes });
        saved++;
      } catch {
        // addEvent already showed a toast; keep going with the rest.
      }
    }
    setBusy(false);
    if (saved > 0) {
      toast(`오늘 일정 ${saved}개를 넣었어요`, 'success');
      setBlocks(null);
      setText('');
    }
  }

  const field =
    'min-h-12 min-w-0 flex-1 rounded-[10px] border border-input bg-background px-4 text-base text-foreground placeholder:text-subtle-foreground focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={plan} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="quick-plan" className="sr-only">오늘 계획 한 문장</label>
        <input
          id="quick-plan"
          className={field}
          value={text}
          maxLength={300}
          onChange={(e) => setText(e.target.value)}
          placeholder="한 문장으로 적어 보세요. 예: 알고리즘 2시간, 저녁 6시 운동"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="min-h-12 rounded-[10px] px-5 font-black">
          <Sparkles className="h-4 w-4" aria-hidden />
          {busy && !blocks ? '만드는 중…' : '시간표 만들기'}
        </Button>
      </form>

      {blocks && (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground">이렇게 나눠 봤어요. 빼고 싶은 건 지우고 넣어 주세요.</p>
          <ul className="flex flex-col divide-y divide-border">
            {blocks.map((b, i) => (
              <li key={`${b.start}-${i}`} className="flex items-center gap-3 py-2">
                <span className="w-[104px] shrink-0 font-eyebrow text-sm font-bold text-primary">
                  {b.start}–{endTime(b.start, b.minutes)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{b.title}</span>
                <span className="hidden shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground sm:inline">
                  {CATEGORY_LABEL[b.category] ?? '기타'}
                </span>
                <button
                  type="button"
                  aria-label={`${b.title} 빼기`}
                  onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded text-subtle-foreground hover:text-danger"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setBlocks(null)} disabled={busy}>
              취소
            </Button>
            <Button onClick={save} disabled={busy || blocks.length === 0}>
              오늘 일정 {blocks.length}개 넣기
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
