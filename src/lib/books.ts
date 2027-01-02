import type { Book, BookPatch, BookStatus } from '@/shared/stores/learning.store';

export const STATUS_LABEL: Record<BookStatus, string> = {
  reading: '읽는 중',
  completed: '다 읽음',
  wishlist: '읽고 싶은',
};

export interface BookHit {
  title: string;
  author?: string;
  cover?: string;
  pages?: number;
  isbn?: string;
}

const https = (url?: string) => (url ? url.replace(/^http:\/\//, 'https://') : undefined);

/** Google Books volumes → hits. */
export function fromGoogle(json: unknown): BookHit[] {
  const items = (json as { items?: unknown[] })?.items;
  if (!Array.isArray(items)) return [];
  return items
    .map((it) => {
      const v = (it as { volumeInfo?: Record<string, unknown> }).volumeInfo ?? {};
      const title = String(v.title ?? '').trim();
      if (!title) return null;
      const sub = String(v.subtitle ?? '').trim();
      const ids = (v.industryIdentifiers as { type: string; identifier: string }[] | undefined) ?? [];
      const isbn = ids.find((i) => i.type === 'ISBN_13')?.identifier ?? ids.find((i) => i.type === 'ISBN_10')?.identifier;
      const links = (v.imageLinks as Record<string, string> | undefined) ?? {};
      const hit: BookHit = {
        title: sub && title.length + sub.length < 40 ? `${title}: ${sub}` : title,
        author: Array.isArray(v.authors) ? (v.authors as string[]).join(', ') : undefined,
        cover: https(links.thumbnail ?? links.smallThumbnail),
        pages: typeof v.pageCount === 'number' && v.pageCount > 0 ? v.pageCount : undefined,
        isbn,
      };
      return hit;
    })
    .filter((h): h is BookHit => h !== null);
}

/** Open Library search.json → hits. */
export function fromOpenLibrary(json: unknown): BookHit[] {
  const docs = (json as { docs?: unknown[] })?.docs;
  if (!Array.isArray(docs)) return [];
  return docs
    .map((d) => {
      const o = d as Record<string, unknown>;
      const title = String(o.title ?? '').trim();
      if (!title) return null;
      const hit: BookHit = {
        title,
        author: Array.isArray(o.author_name) ? (o.author_name as string[]).slice(0, 2).join(', ') : undefined,
        cover: typeof o.cover_i === 'number' ? `https://covers.openlibrary.org/b/id/${o.cover_i}-M.jpg` : undefined,
        pages: typeof o.number_of_pages_median === 'number' ? o.number_of_pages_median : undefined,
        isbn: Array.isArray(o.isbn) ? String(o.isbn[0]) : undefined,
      };
      return hit;
    })
    .filter((h): h is BookHit => h !== null);
}

async function openLibrary(query: string, signal?: AbortSignal): Promise<BookHit[]> {
  const res = await fetch(
    `https://openlibrary.org/search.json?q=${query}&limit=12&fields=title,author_name,cover_i,number_of_pages_median,isbn`,
    { signal },
  );
  if (!res.ok) throw new Error('책을 검색하지 못했어요');
  return fromOpenLibrary(await res.json());
}

/**
 * Search Open Library (no key needed). Google Books' keyless quota is 0, so it is
 * used only when VITE_GOOGLE_BOOKS_KEY is set, with Open Library as the fallback.
 */
export async function searchBooks(q: string, signal?: AbortSignal): Promise<BookHit[]> {
  const query = encodeURIComponent(q.trim());
  if (!query) return [];
  const key = import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined;
  if (key) {
    try {
      const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=12&printType=books&key=${key}`, { signal });
      if (res.ok) {
        const hits = fromGoogle(await res.json());
        if (hits.length) return hits;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }
  return openLibrary(query, signal);
}

/** Fields to set when a book moves to a new status. */
export function statusPatch(book: Pick<Book, 'startedAt' | 'finishedAt'>, status: BookStatus, today: string): BookPatch {
  if (status === 'completed') return { status, progress: 100, finishedAt: book.finishedAt ?? today, startedAt: book.startedAt ?? today };
  if (status === 'reading') return { status, startedAt: book.startedAt ?? today, finishedAt: null };
  // Back to the wish list: it hasn't been started yet, so drop the start date and progress too.
  return { status, finishedAt: null, startedAt: null, progress: null };
}

export interface YearStats {
  year: number;
  completed: Book[];
  pages: number;
  monthly: number[]; // 12 months, completed count
  best?: Book;
}

/** What got finished in a given year. A finished book with no date counts in the year it was added. */
export function yearStats(books: Book[], year: number): YearStats {
  const completed = books
    .filter((b) => b.status === 'completed')
    .filter((b) => (b.finishedAt ?? b.createdAt ?? '').startsWith(String(year)))
    .sort((a, b) => (a.finishedAt ?? '').localeCompare(b.finishedAt ?? ''));
  const monthly = Array.from({ length: 12 }, () => 0);
  for (const b of completed) {
    const m = Number((b.finishedAt ?? b.createdAt ?? '').slice(5, 7));
    if (m >= 1 && m <= 12) monthly[m - 1] += 1;
  }
  const rated = completed.filter((b) => b.rating).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return {
    year,
    completed,
    pages: completed.reduce((n, b) => n + (b.pages ?? 0), 0),
    monthly,
    best: rated[0],
  };
}

/** Years that have at least one finished book, newest first, always including the current year. */
export function bookYears(books: Book[], current: number): number[] {
  const set = new Set<number>([current]);
  for (const b of books) {
    if (b.status !== 'completed') continue;
    const y = Number((b.finishedAt ?? b.createdAt ?? '').slice(0, 4));
    if (y > 1900) set.add(y);
  }
  return [...set].sort((a, b) => b - a);
}

/** Books on one shelf tab whose title or author contains the query, newest first. */
export function filterShelf(books: Book[], tab: BookStatus | 'all', query: string): Book[] {
  const q = query.trim().toLowerCase();
  return books
    .filter((b) => (tab === 'all' || b.status === tab) && (!q || b.title.toLowerCase().includes(q) || (b.author ?? '').toLowerCase().includes(q)))
    .sort((a, b) => (b.finishedAt ?? b.startedAt ?? b.createdAt ?? '').localeCompare(a.finishedAt ?? a.startedAt ?? a.createdAt ?? ''));
}
