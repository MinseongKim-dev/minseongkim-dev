import { describe, expect, it } from 'vitest';
import type { Book } from '@/shared/stores/learning.store';
import { bookYears, filterShelf, fromGoogle, fromOpenLibrary, statusPatch, yearStats } from './books';

const book = (p: Partial<Book>): Book => ({ id: Math.random().toString(36), title: 't', status: 'completed', ...p });

describe('fromGoogle', () => {
  it('reads title, authors, https cover, pages and ISBN-13', () => {
    const hits = fromGoogle({
      items: [
        {
          volumeInfo: {
            title: '달러구트 꿈 백화점',
            authors: ['이미예'],
            pageCount: 300,
            imageLinks: { thumbnail: 'http://books.google.com/x.jpg' },
            industryIdentifiers: [
              { type: 'ISBN_10', identifier: '1111111111' },
              { type: 'ISBN_13', identifier: '9791165341909' },
            ],
          },
        },
        { volumeInfo: { title: '' } },
      ],
    });
    expect(hits).toEqual([
      { title: '달러구트 꿈 백화점', author: '이미예', cover: 'https://books.google.com/x.jpg', pages: 300, isbn: '9791165341909' },
    ]);
  });
  it('returns [] for an error body', () => expect(fromGoogle({ error: {} })).toEqual([]));
});

describe('fromOpenLibrary', () => {
  it('builds a cover URL from cover_i', () => {
    expect(fromOpenLibrary({ docs: [{ title: 'Clean Code', author_name: ['Robert C. Martin'], cover_i: 42, number_of_pages_median: 431 }] })).toEqual([
      { title: 'Clean Code', author: 'Robert C. Martin', cover: 'https://covers.openlibrary.org/b/id/42-M.jpg', pages: 431, isbn: undefined },
    ]);
  });
});

describe('statusPatch', () => {
  it('sets dates when finishing and keeps an existing start', () => {
    expect(statusPatch({ startedAt: '2026-12-01' }, 'completed', '2027-01-01')).toEqual({
      status: 'completed', progress: 100, finishedAt: '2027-01-01', startedAt: '2026-12-01',
    });
  });
  it('clears the finish date when reading again', () => {
    expect(statusPatch({ finishedAt: '2026-12-01' }, 'reading', '2027-01-01')).toEqual({ status: 'reading', startedAt: '2027-01-01', finishedAt: null });
  });
  it('clears start date and progress when moved back to the wish list', () => {
    expect(statusPatch({ startedAt: '2027-01-02' }, 'wishlist', '2027-01-02')).toEqual({ status: 'wishlist', finishedAt: null, startedAt: null, progress: null });
  });
});

describe('yearStats', () => {
  const books = [
    book({ finishedAt: '2026-03-10', pages: 200, rating: 4 }),
    book({ finishedAt: '2026-03-20', pages: 100, rating: 5, title: 'best' }),
    book({ finishedAt: '2026-11-02' }),
    book({ createdAt: '2026-07-01T00:00:00Z' }),
    book({ finishedAt: '2025-12-31' }),
    book({ status: 'reading', startedAt: '2026-05-01' }),
  ];
  it('counts finished books per month and pages for the year', () => {
    const s = yearStats(books, 2026);
    expect(s.completed).toHaveLength(4);
    expect(s.pages).toBe(300);
    expect(s.monthly).toEqual([0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(s.best?.title).toBe('best');
  });
  it('lists years newest first and always includes the current one', () => {
    expect(bookYears(books, 2027)).toEqual([2027, 2026, 2025]);
  });
});

describe('filterShelf', () => {
  const shelf = [
    book({ title: '달러구트 꿈 백화점', author: '이미예', status: 'completed', finishedAt: '2026-03-01' }),
    book({ title: 'Clean Code', author: 'Robert Martin', status: 'reading', startedAt: '2026-12-01' }),
    book({ title: '데미안', author: '헤르만 헤세', status: 'completed', finishedAt: '2026-08-01' }),
  ];
  it('keeps one tab and sorts newest first', () => {
    expect(filterShelf(shelf, 'completed', '').map((b) => b.title)).toEqual(['데미안', '달러구트 꿈 백화점']);
  });
  it('matches title or author, ignoring case and spaces around the query', () => {
    expect(filterShelf(shelf, 'all', ' clean ').map((b) => b.title)).toEqual(['Clean Code']);
    expect(filterShelf(shelf, 'all', '헤세').map((b) => b.title)).toEqual(['데미안']);
    expect(filterShelf(shelf, 'reading', '데미안')).toEqual([]);
  });
});
