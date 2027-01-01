import { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutGrid, List, Search, Star } from 'lucide-react';
import { STATUS_LABEL, bookYears, filterShelf, yearStats } from '@/lib/books';
import { localDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import { Eyebrow, SectionHead } from '@/shared/ui/SectionHead';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useCountUp } from '@/shared/hooks/useCountUp';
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
  const doneShown = useCountUp(s.completed.length);
  const pagesShown = useCountUp(s.pages, 800);

  return (
    <section aria-label={`${year}년 독서`} className="overflow-hidden rounded-xl border border-border bg-hero">
      <div className="grid gap-6 p-5 md:grid-cols-[1.1fr_1fr] md:p-8">
        <div className="flex flex-col gap-4">
          <Eyebrow className="flex items-center gap-2.5">
            <span className="h-[3px] w-7 bg-primary" aria-hidden />
            {year} READING
          </Eyebrow>
          <h2 className="font-heading text-[34px] leading-[1.12] font-black tracking-[-0.03em] md:text-[46px]">
            {year}년, <span className="text-primary">{doneShown}권</span>
            <br />
            다 읽었어요.
          </h2>
          <p className="text-muted-foreground">
            {s.pages > 0 ? `모두 ${pagesShown.toLocaleString()}쪽이에요.` : '쪽수가 있는 책을 담으면 읽은 쪽수도 세어 드려요.'}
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
type ShelfView = 'grid' | 'list';
const TABS: ShelfTab[] = ['reading', 'completed', 'wishlist', 'all'];
const VIEW_KEY = 'library-view';

function readView(): ShelfView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function Stars({ n, size }: { n: number; size: number }) {
  return (
    <span className="flex" aria-label={`별점 ${n}점`}>
      {Array.from({ length: n }, (_, i) => (
        <Star key={i} size={size} aria-hidden className="fill-warning text-warning" />
      ))}
    </span>
  );
}

function GridShelf({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  return (
    <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
      {books.map((b) => (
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
            {b.status === 'completed' && b.rating ? <Stars n={b.rating} size={11} /> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ListShelf({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {books.map((b) => (
        <li key={b.id}>
          <button type="button" onClick={() => onOpen(b)} className="group flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-muted/50">
            <div className="w-9 shrink-0">
              <BookCover title={b.title} cover={b.cover} className="shadow-none" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold group-hover:text-primary">{b.title}</div>
              <div className="truncate text-xs text-muted-foreground">{b.author ?? '지은이 모름'}</div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
              <span className="font-bold text-muted-foreground">{STATUS_LABEL[b.status]}</span>
              {b.status === 'reading' && <span className="font-eyebrow text-primary">{b.progress ?? 0}%</span>}
              {b.status === 'completed' && (b.rating ? <Stars n={b.rating} size={11} /> : b.finishedAt && <span className="text-subtle-foreground">{b.finishedAt}</span>)}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Shelf({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  const [picked, setTab] = useState<ShelfTab | null>(null);
  const [query, setQuery] = useState('');
  const [view, setViewState] = useState<ShelfView>(readView);
  const tab: ShelfTab = picked ?? (books.some((b) => b.status === 'reading') ? 'reading' : 'all');
  const count = (t: ShelfTab) => (t === 'all' ? books.length : books.filter((b) => b.status === t).length);
  const shown = filterShelf(books, tab, query);

  function setView(v: ShelfView) {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* private mode: keep it for this visit only */
    }
  }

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

      <div className="flex items-center gap-3">
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-background px-3 focus-within:outline-2 focus-within:outline-primary">
          <Search size={16} aria-hidden className="shrink-0 text-subtle-foreground" />
          <span className="sr-only">책장에서 찾기</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목이나 지은이로 찾기"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-subtle-foreground"
          />
        </label>
        <span className="hidden font-mono text-xs whitespace-nowrap text-muted-foreground sm:inline">{shown.length}권</span>
        <div role="group" aria-label="보기 방식" className="flex shrink-0 rounded-md border border-input p-0.5">
          {(
            [
              ['grid', '표지로 보기', LayoutGrid],
              ['list', '목록으로 보기', List],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              aria-label={label}
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn('grid size-10 place-items-center rounded-[5px]', view === v ? 'bg-muted text-foreground' : 'text-subtle-foreground hover:text-foreground')}
            >
              <Icon size={16} aria-hidden />
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          {query.trim()
            ? `'${query.trim()}'에 맞는 책이 이 칸에 없어요.`
            : tab === 'reading'
              ? '지금 읽는 책이 없어요. 위에서 찾아 담아 보세요.'
              : '아직 비어 있어요. 위에서 책을 찾아 담아 보세요.'}
        </p>
      ) : view === 'grid' ? (
        <GridShelf books={shown} onOpen={onOpen} />
      ) : (
        <ListShelf books={shown} onOpen={onOpen} />
      )}
    </div>
  );
}

function ShelfSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-label="책장을 불러오는 중이에요">
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="aspect-[2/3] w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        ))}
      </div>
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
        {loading && books.length === 0 ? <ShelfSkeleton /> : <Shelf books={books} onOpen={(b) => setOpenId(b.id)} />}
      </section>

      {open && <BookSheet key={open.id} book={open} onClose={close} />}
    </div>
  );
}
