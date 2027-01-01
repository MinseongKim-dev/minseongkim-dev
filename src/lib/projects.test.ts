import { describe, expect, it } from 'vitest';
import { dayMarks, health, level } from './projects';

const at = (date: string, hh = '12') => new Date(`${date}T${hh}:00:00`).toISOString();

describe('dayMarks', () => {
  it('buckets events by local day and flags failed deploys', () => {
    const marks = dayMarks(
      [
        { kind: 'commit', status: null, occurred_at: at('2027-01-01') },
        { kind: 'commit', status: null, occurred_at: at('2027-01-01', '23') },
        { kind: 'deploy', status: 'error', occurred_at: at('2027-01-02') },
        { kind: 'pr', status: 'open', occurred_at: at('2027-01-03') },
        { kind: 'commit', status: null, occurred_at: at('2026-12-01') },
      ],
      '2027-01-01',
      3,
    );
    expect(marks.map((m) => [m.date, m.commits, m.deploys, m.deployFailed, m.prs])).toEqual([
      ['2027-01-01', 2, 0, false, 0],
      ['2027-01-02', 0, 1, true, 0],
      ['2027-01-03', 0, 0, false, 1],
    ]);
  });
});

describe('level', () => {
  it('maps counts to 0–4', () => expect([0, 1, 2, 4, 9].map(level)).toEqual([0, 1, 2, 3, 4]));
});

describe('health', () => {
  it('reads idle days', () => {
    expect(health(null, '2027-01-10').label).toBe('수집 전');
    expect(health(at('2027-01-05'), '2027-01-10').label).toBe('진행 중');
    expect(health(at('2026-12-30'), '2027-01-10').label).toBe('주춤');
    expect(health(at('2026-12-01'), '2027-01-10').label).toBe('멈춤');
  });
});
