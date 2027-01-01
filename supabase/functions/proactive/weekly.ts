/**
 * Sunday weekly review: plain counts for the seven days before the briefing date.
 * Pure functions so they can be tested without Supabase.
 */

export interface WeeklyInput {
  tasksDone: Array<{ title?: unknown }>
  habits: Array<{ name?: unknown; checks?: unknown; archived?: unknown }>
  books: Array<{ title?: unknown; status?: unknown; finishedAt?: unknown }>
  projects: Array<{ id: string; name: string }>
  events: Array<{ project_id: string; kind: string; status: string | null; occurred_at: string }>
}

export interface WeeklyStats {
  from: string
  to: string
  tasksDone: number
  habitChecks: number
  habits: Array<{ name: string; days: number }>
  booksFinished: string[]
  commits: number
  deploys: number
  projects: Array<{ name: string; commits: number; deploys: number }>
}

/** True when the date (YYYY-MM-DD) is a Sunday. */
export function isSunday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

/** KST day of an ISO timestamp. */
function kstDay(iso: string): string {
  return new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10)
}

/** The week is the seven days before `today`: today-7 … today-1. */
export function weekStats(input: WeeklyInput, today: string): WeeklyStats {
  const from = addDays(today, -7)
  const to = addDays(today, -1)
  const inWeek = (d: string) => d >= from && d <= to

  const habits = input.habits
    .filter((h) => !h.archived && typeof h.name === 'string')
    .map((h) => ({
      name: String(h.name),
      days: Array.isArray(h.checks) ? new Set((h.checks as unknown[]).map(String).filter(inWeek)).size : 0,
    }))
    .sort((a, b) => b.days - a.days)

  const booksFinished = input.books
    .filter((b) => b.status === 'completed' && typeof b.finishedAt === 'string' && inWeek(b.finishedAt))
    .map((b) => String(b.title ?? ''))
    .filter(Boolean)

  const weekEvents = input.events.filter((e) => inWeek(kstDay(e.occurred_at)))
  const projects = input.projects
    .map((p) => {
      const mine = weekEvents.filter((e) => e.project_id === p.id)
      return {
        name: p.name,
        commits: mine.filter((e) => e.kind === 'commit').length,
        deploys: mine.filter((e) => e.kind === 'deploy').length,
      }
    })
    .filter((p) => p.commits + p.deploys > 0)
    .sort((a, b) => b.commits - a.commits || b.deploys - a.deploys)

  return {
    from,
    to,
    tasksDone: input.tasksDone.length,
    habitChecks: habits.reduce((n, h) => n + h.days, 0),
    habits,
    booksFinished,
    commits: projects.reduce((n, p) => n + p.commits, 0),
    deploys: projects.reduce((n, p) => n + p.deploys, 0),
    projects,
  }
}

/** Nothing at all happened, so a review would have nothing to say. */
export function isEmptyWeek(s: WeeklyStats): boolean {
  return s.tasksDone + s.habitChecks + s.booksFinished.length + s.commits + s.deploys === 0
}

export const WEEKLY_PROMPT = `당신은 Node 앱의 AI 어시스턴트입니다. 지난 한 주 기록(JSON)을 보고 일요일 아침 주간 회고를 씁니다.
아래 JSON 형식으로만 응답하세요:
{"review":"2~3문장 회고","nextFocus":"다음 주에 집중할 것 한 가지, 30자 안쪽"}
규칙:
- 숫자와 이름은 입력에 있는 것만 쓰고 지어내지 마세요.
- 잘한 점을 먼저 한 문장, 아쉬운 점이나 비어 있는 부분을 한 문장으로 쓰세요. 꾸짖는 말투는 쓰지 마세요.
- nextFocus는 입력에 근거한 구체적인 행동으로 쓰세요.`
