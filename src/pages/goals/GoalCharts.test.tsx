// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/shared/api/client', () => ({ api: { get: vi.fn(async () => []) } }));
import { CertMilestones, GoalBullets } from './GoalCharts';

describe('GoalBullets', () => {
  it('shows each goal with its pace against today', () => {
    render(
      <GoalBullets
        today="2026-12-16"
        loading={false}
        goals={[
          { id: '1', title: 'AWS SAA', category: '자격증', progress: 20, createdAt: '2026-12-01T00:00:00Z', targetDate: '2026-12-31' },
          { id: '2', title: '영어', category: '어학', progress: 30 },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: 'AWS SAA 20%, 오늘 기준 50%' })).toBeTruthy();
    expect(screen.getByText('늦어요')).toBeTruthy();
    expect(screen.getByText('목표일 없음')).toBeTruthy();
  });
  it('invites a first goal when empty', () => {
    render(<GoalBullets today="2026-12-16" loading={false} goals={[]} />);
    expect(screen.getByText(/학습 목표를 담으면/)).toBeTruthy();
  });
});

describe('CertMilestones', () => {
  it('names the next flag and links to career when empty', () => {
    const { rerender } = render(
      <MemoryRouter>
        <CertMilestones
          loading={false}
          certs={[
            { id: 'a', name: 'SQLD', issuer: 'K', status: 'obtained', obtainedDate: '2025-09-01' },
            { id: 'b', name: 'AWS SAA', issuer: 'AWS', status: 'studying' },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('2개 중 1개 취득 · 다음 깃발은 AWS SAA')).toBeTruthy();
    expect(screen.getByText('다음 · 공부 중')).toBeTruthy();
    rerender(
      <MemoryRouter>
        <CertMilestones loading={false} certs={[]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: '커리어' }).getAttribute('href')).toBe('/app/career');
  });
});
