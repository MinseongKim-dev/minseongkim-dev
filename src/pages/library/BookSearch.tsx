import { useRef, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { STATUS_LABEL, searchBooks, statusPatch, type BookHit } from '@/lib/books';
import { localDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useLearningStore, type BookStatus } from '@/shared/stores/learning.store';
import { BookCover } from './BookCover';

export function StatusPicker({ value, onChange, label }: { value: BookStatus; onChange: (s: BookStatus) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-border bg-card p-1">
      {(['wishlist', 'reading', 'completed'] as BookStatus[]).map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={cn(
            'min-h-9 rounded-[5px] px-3 text-[13px] font-bold transition-colors',
            value === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  );
}

export function BookSearch() {
  const { books, addBook } = useLearningStore();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<BookStatus>('wishlist');
  const [hits, setHits] = useState<BookHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  const owned = new Set(books.map((b) => (b.isbn ? `isbn:${b.isbn}` : `t:${b.title}`)));
  const isOwned = (h: BookHit) => owned.has(h.isbn ? `isbn:${h.isbn}` : `t:${h.title}`);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setError('');
    try {
      setHits(await searchBooks(q, ctrl.signal));
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setHits([]);
        setError(err instanceof Error ? err.message : '책을 검색하지 못했어요');
      }
    } finally {
      if (abort.current === ctrl) setBusy(false);
    }
  };

  const add = async (h: BookHit) => {
    const today = localDate();
    const patch = statusPatch({}, status, today);
    // undefined fields are dropped when the request is sent.
    await addBook({
      title: h.title,
      author: h.author,
      cover: h.cover,
      pages: h.pages,
      isbn: h.isbn,
      status,
      progress: status === 'completed' ? 100 : 0,
      startedAt: patch.startedAt ?? undefined,
      finishedAt: patch.finishedAt ?? undefined,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={run} className="flex flex-col gap-3 md:flex-row md:items-center">
        <label htmlFor="book-q" className="sr-only">
          책 검색
        </label>
        <input
          id="book-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="제목이나 저자로 찾아 보세요"
          className="min-h-12 flex-1 rounded-[10px] border border-input bg-card px-4 text-[15px] outline-none focus:border-primary"
        />
        <div className="flex items-center gap-3">
          <StatusPicker value={status} onChange={setStatus} label="담을 곳" />
          <Button type="submit" disabled={!q.trim() || busy} className="min-h-12 rounded-[10px] px-5">
            <Search size={16} aria-hidden />
            {busy ? '찾는 중' : '검색'}
          </Button>
        </div>
      </form>

      {error && <p className="text-sm text-danger">{error}</p>}

      {hits && hits.length === 0 && !error && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          검색 결과가 없어요.
          <Button variant="outline" size="sm" onClick={() => add({ title: q.trim() })}>
            <Plus size={14} aria-hidden />
            "{q.trim()}" 직접 추가
          </Button>
        </div>
      )}

      {hits && hits.length > 0 && (
        <ul aria-label="검색 결과" className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {hits.map((h, i) => {
            const have = isOwned(h);
            return (
              <li key={`${h.isbn ?? h.title}-${i}`} className="flex flex-col gap-2">
                <BookCover title={h.title} cover={h.cover} />
                <div className="min-w-0">
                  <div className="line-clamp-2 text-[13px] leading-snug font-bold">{h.title}</div>
                  {h.author && <div className="truncate text-xs text-muted-foreground">{h.author}</div>}
                </div>
                <Button
                  variant={have ? 'ghost' : 'outline'}
                  size="sm"
                  disabled={have}
                  onClick={() => add(h)}
                  aria-label={have ? `${h.title} 이미 서재에 있음` : `${h.title} ${STATUS_LABEL[status]}에 담기`}
                >
                  {have ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
                  {have ? '서재에 있음' : '담기'}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
