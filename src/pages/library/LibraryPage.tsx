import { useCallback, useEffect, useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { STATUS_LABEL, bookYears, yearStats } from '@/lib/books';
import { localDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import { Eyebrow, SectionHead } from '@/shared/ui/SectionHead';
import { useLearningStore, type Book, type BookStatus } from '@/shared/stores/learning.store';
import { BookCover } from './BookCover';
import { BookSearch } from './BookSearch';
import { BookSheet } from './BookSheet';

const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

function YearCard({ books, year, onYear, years }: { books: Book[]; year: number; years: number[]; onYear: (y: number) => void }) {
  const s = useMemo(() => yearStats(books, year), [books, year]);
  const today = localDate();
  const thisYear = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7));
  const peak = Math.max(1, ...s.monthly);

  return (
    <section aria-label={`${year}년 독서`} className="overflow-hidden rounded-xl border border-border bg-hero">
      <div className="grid gap-6 p-5 md:grid-cols-[1.1fr_1fr] md:p-8">
        <div className="flex flex-col gap-4">
          <Eyebrow className="flex items-center gap-2.5">
            <span className="h-[3px] w-7 bg-primary" aria-hidden />
            {year} READING
          </Eyebrow>
          <h2 className="font-heading text-[34px] leading-[1.12] font-black tracking-[-0.03em] md:text-[46px]">
            {year}년, <span className="text-primary">{s.completed.length}권</span>
            <br />
            다 읽었어요.
          </h2>
          <p className="text-muted-foreground">
            {s.pages > 0 ? `모두 ${s.pages.toLocaleString()}쪽이에요.` : '쪽수가 있는 책을 담으면 읽은 쪽수도 세어 드려요.'}
          </p>
          {years.length > 1 && (
            <div role="group" aria-label="연도 선택" className="flex flex-wrap gap-2">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={y === year}
                  onClick={() => onYear(y)}
                  className={cn(
                    'min-h-9 rounded-full border px-3.5 font-eyebrow text-[13px] font-bold',
                    y === year ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground hover:text-foreground',
                  )}
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-5">
          <div>
            <div className="mb-2 text-sm font-bold text-muted-foreground">달마다 다 읽은 책</div>
            <div className="flex h-32 items-end gap-1.5" role="img" aria-label={s.monthly.map((n, i) => `${i + 1}월 ${n}권`).join(', ')}>
              {s.monthly.map((n, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  {n > 0 && <span className="font-mono text-[11px] text-muted-foreground">{n}</span>}
                  <div
                    className={cn(
                      'w-full rounded-t-[4px] transition-[height] duration-500 motion-reduce:transition-none',
                      n > 0 ? 'bg-primary' : 'bg-input',
                      year === thisYear && i + 1 === thisMonth && 'ring-2 ring-primary/40',
                    )}
                    style={{ height: n > 0 ? `${Math.max(12, (n / peak) * 100)}%` : 4 }}
                  />
                  <span className={cn('font-mono text-[10px]', year === thisYear && i + 1 === thisMonth ? 'text-primary' : 'text-subtle-foreground')}>{MONTHS[i]}</span>
                </div>
              ))}
            </div>
          </div>
          {s.best && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
              <div className="w-10 shrink-0">
                <BookCover title={s.best.title} cover={s.best.cover} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-primary">올해의 책</div>
                <div className="truncate font-bold">{s.best.title}</div>
                <div className="flex" aria-label={`별점 ${s.best.rating}점`}>
                  {Array.from({ length: s.best.rating ?? 0 }, (_, i) => (
                    <Star key={i} size={12} aria-hidden className="fill-warning text-warning" />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

type ShelfTab = BookStatus | 'all';
const TABS: ShelfTab[] = ['reading', 'completed', 'wishlist', 'all'];

function Shelf({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  const [picked, setTab] = useState<ShelfTab | null>(null);
  const tab: ShelfTab = picked ?? (books.some((b) => b.status === 'reading') ? 'reading' : 'all');
  const count = (t: ShelfTab) => (t === 'all' ? books.length : books.filter((b) => b.status === t).length);
  const shown = (tab === 'all' ? books : books.filter((b) => b.status === tab)).slice().sort((a, b) =>
    (b.finishedAt ?? b.startedAt ?? b.createdAt ?? '').localeCompare(a.finishedAt ?? a.startedAt ?? a.createdAt ?? ''),
  );

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="책장" className="flex gap-5 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              '-mb-px flex min-h-11 items-center gap-1.5 border-b-2 text-[15px] font-bold whitespace-nowrap',
              tab === t ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'all' ? '전체' : STATUS_LABEL[t]}
            <span className="font-mono text-xs text-subtle-foreground">{count(t)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          {tab === 'reading' ? '지금 읽는 책이 없어요. 위에서 찾아 담아 보세요.' : '아직 비어 있어요. 위에서 책을 찾아 담아 보세요.'}
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {shown.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => onOpen(b)}
                className="group flex w-full flex-col gap-2 text-left transition-transform duration-200 hover:-translate-y-1 active:scale-[0.97] motion-reduce:transform-none"
              >
                <BookCover title={b.title} cover={b.cover} />
                {b.status === 'reading' && (
                  <div className="h-1 w-full overflow-hidden rounded-full bg-input" aria-hidden>
                    <div className="h-full bg-primary" style={{ width: `${b.progress ?? 0}%` }} />
                  </div>
                )}
                <span className="line-clamp-2 text-[13px] leading-snug font-bold group-hover:text-primary">{b.title}</span>
                {b.status === 'completed' && b.rating ? (
                  <span className="flex" aria-label={`별점 ${b.rating}점`}>
                    {Array.from({ length: b.rating }, (_, i) => (
                      <Star key={i} size={11} aria-hidden className="fill-warning text-warning" />
                    ))}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LibraryPage() {
  const { books, fetch, loading } = useLearningStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const thisYear = Number(localDate().slice(0, 4));
  const years = useMemo(() => bookYears(books, thisYear), [books, thisYear]);
  const [year, setYear] = useState(thisYear);
  const open = books.find((b) => b.id === openId);
  const close = useCallback(() => setOpenId(null), []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return (
    <div className="flex flex-col gap-10">
      <YearCard books={books} year={year} years={years} onYear={setYear} />

      <section className="flex flex-col gap-5">
        <SectionHead eyebrow="ADD A BOOK" title="책 담기" />
        <BookSearch />
      </section>

      <section className="flex flex-col gap-5">
        <SectionHead eyebrow="MY SHELF" title="내 책장" />
        {loading && books.length === 0 ? <p className="text-sm text-muted-foreground">책장을 불러오는 중이에요.</p> : <Shelf books={books} onOpen={(b) => setOpenId(b.id)} />}
      </section>

      {open && <BookSheet key={open.id} book={open} onClose={close} />}
    </div>
  );
}
