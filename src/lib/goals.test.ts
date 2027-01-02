import { describe, expect, it } from 'vitest';
import type { Certification } from '@/shared/stores/career.store';
import { certRoadmap, expectedProgress, pace } from './goals';

describe('expectedProgress', () => {
  it('is the share of the window that has passed', () => {
    expect(expectedProgress({ createdAt: '2026-12-01T03:00:00Z', targetDate: '2026-12-31' }, '2026-12-16')).toBe(50);
  });
  it('clamps before the start and after the target', () => {
    expect(expectedProgress({ createdAt: '2026-12-01T03:00:00Z', targetDate: '2026-12-31' }, '2026-11-20')).toBe(0);
    expect(expectedProgress({ createdAt: '2026-12-01T03:00:00Z', targetDate: '2026-12-31' }, '2027-02-01')).toBe(100);
  });
  it('is null without both dates or with an empty window', () => {
    expect(expectedProgress({ targetDate: '2026-12-31' }, '2026-12-16')).toBeNull();
    expect(expectedProgress({ createdAt: '2026-12-01T03:00:00Z' }, '2026-12-16')).toBeNull();
    expect(expectedProgress({ createdAt: '2026-12-31T03:00:00Z', targetDate: '2026-12-01' }, '2026-12-16')).toBeNull();
  });
});

describe('pace', () => {
  it('compares progress with the expected mark', () => {
    expect(pace(60, 50)).toBe('ahead');
    expect(pace(40, 50)).toBe('close');
    expect(pace(30, 50)).toBe('behind');
    expect(pace(30, null)).toBe('none');
  });
  it('reads a goal added today as close, not ahead', () => {
    expect(pace(0, 0)).toBe('close');
    expect(pace(50, 50)).toBe('close');
  });
});

describe('certRoadmap', () => {
  const cert = (p: Partial<Certification>): Certification => ({ id: p.name ?? 'x', name: 'x', issuer: 'i', status: 'planned', ...p });
  it('orders obtained, studying, planned and finds the next flag', () => {
    const r = certRoadmap([
      cert({ name: 'CKA', status: 'planned' }),
      cert({ name: 'AWS SAA', status: 'studying' }),
      cert({ name: '정보처리기사', status: 'obtained', obtainedDate: '2026-06-17' }),
      cert({ name: 'SQLD', status: 'obtained', obtainedDate: '2025-09-01' }),
    ]);
    expect(r.steps.map((s) => s.name)).toEqual(['SQLD', '정보처리기사', 'AWS SAA', 'CKA']);
    expect(r.doneCount).toBe(2);
    expect(r.next?.name).toBe('AWS SAA');
    expect(r.steps[1].note).toBe('2026.06 취득');
  });
  it('has no next flag when every cert is obtained', () => {
    expect(certRoadmap([cert({ status: 'obtained' })]).next).toBeNull();
  });
});
