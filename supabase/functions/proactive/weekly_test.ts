import { isEmptyWeek, isSunday, weekStats } from './weekly.ts'
const assert = (c: boolean, m: string) => { if (!c) throw new Error(m) }

Deno.test('weekly review counts the seven days before Sunday', () => {
assert(isSunday('2027-01-03'), 'jan 3 2027 is sunday')
assert(!isSunday('2027-01-04'), 'jan 4 is monday')
const s = weekStats({
  tasksDone: [{ title: 'a' }, { title: 'b' }],
  habits: [
    { name: '운동', checks: ['2026-12-27', '2026-12-28', '2027-01-02', '2027-01-03'] },
    { name: '영어', checks: ['2026-12-26'], },
    { name: '숨김', checks: ['2026-12-30'], archived: true },
  ],
  books: [
    { title: '책1', status: 'completed', finishedAt: '2026-12-31' },
    { title: '책2', status: 'completed', finishedAt: '2026-12-20' },
    { title: '책3', status: 'reading' },
  ],
  projects: [{ id: 'p1', name: 'Node' }, { id: 'p2', name: 'ms_db' }],
  events: [
    { project_id: 'p1', kind: 'commit', status: null, occurred_at: '2026-12-27T00:30:00Z' }, // KST 12-27
    { project_id: 'p1', kind: 'commit', status: null, occurred_at: '2027-01-02T14:59:00Z' }, // KST 01-02 23:59
    { project_id: 'p1', kind: 'deploy', status: 'ready', occurred_at: '2027-01-01T03:00:00Z' },
    { project_id: 'p2', kind: 'commit', status: null, occurred_at: '2027-01-02T15:01:00Z' }, // KST 01-03, outside
  ],
}, '2027-01-03')

assert(s.from === '2026-12-27' && s.to === '2027-01-02', 'range')
assert(s.tasksDone === 2, 'tasks')
assert(s.habitChecks === 3 && s.habits[0].name === '운동' && s.habits[0].days === 3, 'habits')
assert(s.booksFinished.join() === '책1', 'books')
assert(s.commits === 2 && s.deploys === 1 && s.projects.length === 1, 'projects')
assert(!isEmptyWeek(s), 'not empty')
assert(isEmptyWeek(weekStats({ tasksDone: [], habits: [], books: [], projects: [], events: [] }, '2027-01-03')), 'empty')
})
