// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react';
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(async () => [
  { id: 'a', title: '달러구트 꿈 백화점', author: '이미예', status: 'reading', progress: 40, pages: 300 },
  { id: 'b', title: '클린 코드', status: 'completed', finishedAt: `${new Date().getFullYear()}-01-01`, rating: 5, pages: 580 },
  { id: 'c', title: '사피엔스', status: 'wishlist' },
]), put: vi.fn(async () => ({})), post: vi.fn(), delete: vi.fn() } }));
import { LibraryPage } from '@/pages/library/LibraryPage';
import { useLearningStore } from '@/shared/stores/learning.store';

afterEach(cleanup);

describe('LibraryPage', () => {
  it('renders year card, shelf and opens a book', async () => {
    render(<LibraryPage />);
    expect((await screen.findAllByText('달러구트 꿈 백화점')).length).toBeGreaterThan(0);
    expect(screen.getByText(new RegExp(`${new Date().getFullYear()}년,`))).toBeTruthy();
    expect(screen.getByText('올해의 책')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /다 읽음/ }));
    fireEvent.click(screen.getAllByText('클린 코드').map((e) => e.closest('button')).find(Boolean)!);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: '읽는 중' }));
    const b = useLearningStore.getState().books.find((x) => x.id === 'b')!;
    expect(b.status).toBe('reading');
    expect(b.finishedAt).toBeUndefined();
  });

  it('searches the shelf and switches to the list view', async () => {
    localStorage.clear();
    render(<LibraryPage />);
    await screen.findAllByText('달러구트 꿈 백화점');
    fireEvent.click(screen.getByRole('tab', { name: /전체/ }));
    fireEvent.change(screen.getByPlaceholderText('제목이나 지은이로 찾기'), { target: { value: '이미예' } });
    const shelf = screen.getByRole('tablist').parentElement!;
    expect(within(shelf).getAllByText('달러구트 꿈 백화점').length).toBeGreaterThan(0);
    expect(within(shelf).queryByText('사피엔스')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '목록으로 보기' }));
    expect(within(shelf).getByText('이미예')).toBeTruthy();
    expect(localStorage.getItem('library-view')).toBe('list');
    fireEvent.change(screen.getByPlaceholderText('제목이나 지은이로 찾기'), { target: { value: '없는책' } });
    expect(within(shelf).getByText(/'없는책'에 맞는 책이/)).toBeTruthy();
  });
});
