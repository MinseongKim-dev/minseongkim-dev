// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(async () => [
  { id: 'a', title: '달러구트 꿈 백화점', author: '이미예', status: 'reading', progress: 40, pages: 300 },
  { id: 'b', title: '클린 코드', status: 'completed', finishedAt: `${new Date().getFullYear()}-01-01`, rating: 5, pages: 580 },
  { id: 'c', title: '사피엔스', status: 'wishlist' },
]), put: vi.fn(async () => ({})), post: vi.fn(), delete: vi.fn() } }));
import { LibraryPage } from '@/pages/library/LibraryPage';
import { useLearningStore } from '@/shared/stores/learning.store';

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
});
