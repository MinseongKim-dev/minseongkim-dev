/**
 * Proactive briefing function — triggered daily at 07:00 KST (22:00 UTC) via GitHub Actions.
 * Uses SUPABASE_SERVICE_ROLE_KEY so it can query all users.
 * No JWT verification required (verify_jwt = false in config.toml).
 */
import Groq from 'npm:groq-sdk'
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { WEEKLY_PROMPT, isEmptyWeek, isSunday, weekStats, type WeeklyStats } from './weekly.ts'

const groq = new Groq({ apiKey: Deno.env.get('GROQ_API_KEY')! })
// llama-3.3-70b-versatile was shut down by Groq on Aug 16, 2026 (calls now 404).
const MODEL = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b'

const OVERALL_PROMPT = `당신은 Node 앱의 AI 어시스턴트입니다.
아침 브리핑을 아래 JSON 형식으로만 응답하세요:
{
  "greeting": "안녕하세요! 오늘의 브리핑입니다.",
  "summary": "오늘의 핵심 3줄 요약",
  "highlights": [{"type":"schedule|task|deadline|project|finance|health|career","message":"...","priority":"high|medium|low"}],
  "suggestions": ["제안1","제안2"],
  "motivationalNote": "응원 메시지"
}
규칙:
- highlights는 최대 3개, 가장 급한 것부터. 사실은 입력에 있는 것만 쓰고 지어내지 마세요.
- deadlines에 7일 안 마감(과제·시험·자격증·할 일)이 있으면 가장 가까운 것을 deadline 하이라이트로 넣으세요. D-day를 숫자로 쓰세요.
- projects에서 배포 실패(lastDeploy.status가 error)나 2주 넘게 커밋이 없는(stale) 프로젝트가 있으면 project 하이라이트로 넣으세요.
- suggestions는 오늘 바로 할 수 있는 행동 2개, 각 30자 안쪽.`

const SPECIALIST_PROMPT = `{systemPrompt}

위의 스페셜리스트 역할로 오늘의 선제적 한마디를 작성하세요.
2-3문장, 구체적 수치 포함, 즉시 실행 가능한 제안.
triggerAlerts가 있으면 가장 중요한 것을 먼저 언급하세요.
반드시 아래 JSON만 반환하세요:
{"insight":"2-3문장","alertLevel":"none|low|medium|high","primaryAlert":"중요 알림 또는 null"}`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() })

  // Verify secret header from GitHub Actions
  const secret = req.headers.get('x-cron-secret')
  if (secret !== Deno.env.get('CRON_SECRET')) return json({ error: 'Forbidden' }, 403)

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // The job runs at 22:00 UTC, which is already the next morning in Korea.
  const today = kstDate()
  const { data: users } = await supabase.auth.admin.listUsers()
  const results = { processed: 0, errors: 0 }

  for (const user of (users?.users ?? [])) {
    try {
      await runForUser(supabase, user.id, today)
      results.processed++
    } catch {
      results.errors++
    }
  }

  return json(results)
})

async function runForUser(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  today: string,
) {
  const ctx = await buildContext(supabase, userId, today)
  const signals = computeSignals(ctx, today)

  // Store trigger signals
  await supabase.from('records').insert({
    user_id: userId,
    entity_type: 'COACH',
    sort_key: `${today}#signals`,
    data: { type: 'trigger_signals', date: today, signals },
  })

  // Sunday: a review of the past seven days rides along with the briefing.
  const weekly = isSunday(today) ? await buildWeekly(supabase, userId, today).catch(() => null) : null

  // Overall morning briefing
  await generateOverallBriefing(supabase, userId, today, ctx, weekly)

  // Per-domain specialist insights
  const domainContexts: Record<string, Record<string, unknown>> = {
    schedule: { todayEvents: ctx.todayEvents, pendingTasks: ctx.pendingTasks, deadlines: ctx.deadlines, triggerAlerts: signals.schedule },
    tasks: { pendingTasks: ctx.pendingTasks, triggerAlerts: signals.tasks },
    finance: { recentTransactions: ctx.recentTransactions, triggerAlerts: signals.finance },
    health: { recentWorkouts: ctx.recentWorkouts, recentSleep: ctx.recentSleep, recoveryScore: signals.recoveryScore, sleepDebt: signals.sleepDebt, triggerAlerts: signals.health },
    learning: { recentBooks: ctx.recentBooks, triggerAlerts: signals.learning },
    career: { skills: ctx.skills, projects: ctx.projects, triggerAlerts: signals.career },
    relationships: { contacts: ctx.contacts, triggerAlerts: signals.relationships },
  }

  for (const [domain, dCtx] of Object.entries(domainContexts)) {
    await generateSpecialistInsight(supabase, userId, today, domain, dCtx).catch(() => {})
  }
}

async function buildContext(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  today: string,
) {
  const weekAhead = addDays(today, 7)
  const [events, tasks, txns, workouts, sleep, books, contacts, skills, projects, deadlines] = await Promise.all([
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'EVENT').gte('sort_key', `${today}T00:00:00`).lte('sort_key', `${today}T23:59:59`).limit(5),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'TASK').gte('sort_key', 'todo#').lt('sort_key', 'todo#￿').limit(10),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'TXN').order('created_at', { ascending: false }).limit(10),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'WORKOUT').order('created_at', { ascending: false }).limit(7),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'SLEEP').order('created_at', { ascending: false }).limit(7),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'BOOK').order('created_at', { ascending: false }).limit(5),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'CONTACT').limit(20),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'SKILL').limit(20),
    // Phase 1 tables; an error (e.g. migration not applied yet) just leaves them empty.
    supabase.from('tracked_projects').select('id, name, last_activity_at').eq('user_id', userId).eq('archived', false),
    supabase.from('deadlines').select('title, kind, due_date').eq('user_id', userId).eq('done', false)
      .gte('due_date', addDays(today, -7)).lte('due_date', weekAhead).order('due_date'),
  ])

  const projectRows = (projects.data ?? []) as Array<{ id: string; name: string; last_activity_at: string | null }>
  const projectEvents = projectRows.length
    ? (await supabase.from('project_events').select('project_id, kind, title, status, occurred_at')
        .in('project_id', projectRows.map((p) => p.id)).in('kind', ['deploy', 'pr', 'commit'])
        .order('occurred_at', { ascending: false }).limit(500)).data ?? []
    : []

  const extract = (res: { data: Array<{ data: unknown }> | null }) =>
    (res.data ?? []).map((r) => r.data as Record<string, unknown>)

  return {
    today,
    todayEvents: extract(events),
    pendingTasks: extract(tasks),
    recentTransactions: extract(txns),
    recentWorkouts: extract(workouts),
    recentSleep: extract(sleep),
    recentBooks: extract(books),
    contacts: extract(contacts),
    skills: extract(skills),
    projects: summarizeProjects(projectRows, projectEvents as ProjectEventRow[], today),
    deadlines: [
      ...((deadlines.data ?? []) as Array<{ title: string; kind: string; due_date: string }>).map((d) => ({
        title: d.title, kind: d.kind, due: d.due_date, dDay: daysBetween(today, d.due_date),
      })),
      ...extract(tasks)
        .filter((t) => typeof t.due === 'string' && t.due.slice(0, 10) <= weekAhead)
        .map((t) => ({ title: String(t.title ?? ''), kind: 'task', due: String(t.due).slice(0, 10), dDay: daysBetween(today, String(t.due).slice(0, 10)) })),
    ].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8),
  }
}

interface ProjectEventRow { project_id: string; kind: string; title: string; status: string | null; occurred_at: string }

function summarizeProjects(
  projects: Array<{ id: string; name: string; last_activity_at: string | null }>,
  events: ProjectEventRow[],
  today: string,
) {
  return projects.map((p) => {
    const mine = events.filter((e) => e.project_id === p.id)
    const deploy = mine.find((e) => e.kind === 'deploy')
    // Idle time counts commits only; scheduled CI runs and deploys don't mean work happened.
    const commit = mine.find((e) => e.kind === 'commit')
    const idleDays = commit ? daysBetween(kstDate(Date.parse(commit.occurred_at)), today) : null
    return {
      name: p.name,
      idleDays,
      stale: idleDays !== null && idleDays > 14,
      lastDeploy: deploy ? { status: deploy.status, at: deploy.occurred_at.slice(0, 10) } : null,
      openPrs: mine.filter((e) => e.kind === 'pr' && (e.status === 'open' || e.status === 'draft')).length,
    }
  })
}

/** YYYY-MM-DD in Korea (UTC+9, no daylight saving). */
function kstDate(now = Date.now()) {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 10)
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

function computeSignals(ctx: ReturnType<typeof buildContext> extends Promise<infer T> ? T : never, today: string) {
  const todayDt = new Date(today)

  // Task procrastination
  const tasks: Array<Record<string, unknown>> = []
  for (const task of (ctx as Record<string, unknown[]>).pendingTasks as Array<Record<string, unknown>>) {
    const createdStr = String(task.createdAt ?? task.created_at ?? task.date ?? '')
    if (!createdStr) continue
    const daysPending = Math.floor((todayDt.getTime() - new Date(createdStr.slice(0, 10)).getTime()) / 86400000)
    const title = String(task.title ?? task.name ?? '작업')
    if (daysPending >= 7) tasks.push({ type: 'procrastination', level: 'high', days: daysPending, task: title, message: `'${title}' ${daysPending}일째 대기 중. 지금 작은 단계로 분해하세요.` })
    else if (daysPending >= 5) tasks.push({ type: 'procrastination', level: 'medium', days: daysPending, task: title, message: `'${title}' ${daysPending}일째 멈춰 있습니다. 무엇이 막고 있나요?` })
    else if (daysPending >= 3) tasks.push({ type: 'procrastination', level: 'low', days: daysPending, task: title, message: `'${title}' ${daysPending}일이 지났습니다. 오늘 시작해볼까요?` })
  }

  // Recovery score
  const recentSleep = (ctx as Record<string, unknown[]>).recentSleep as Array<Record<string, unknown>>
  const avgSleep = recentSleep.length
    ? recentSleep.reduce((s, l) => s + parseFloat(String(l.duration ?? l.hours ?? 0)), 0) / recentSleep.length
    : 4
  const sleepScore = Math.min(50, Math.round((avgSleep / 8) * 50))
  const recoveryScore = sleepScore + 25
  const sleepDebt = Math.max(0, Math.round((56 - recentSleep.reduce((s, l) => s + parseFloat(String(l.duration ?? l.hours ?? 0)), 0)) * 10) / 10)

  const health: Array<Record<string, unknown>> = []
  if (recoveryScore < 40) health.push({ type: 'recovery', level: 'high', score: recoveryScore, message: `회복도 ${recoveryScore}/100 — 오늘은 충분한 휴식을 취하세요.` })
  if (sleepDebt >= 5) health.push({ type: 'sleep_debt', level: sleepDebt >= 10 ? 'high' : 'medium', debt_hours: sleepDebt, message: `주간 수면 부채 ${sleepDebt}시간.` })

  // Budget burn (simplified)
  const finance: Array<Record<string, unknown>> = []
  const txns = (ctx as Record<string, unknown[]>).recentTransactions as Array<Record<string, unknown>>
  const byCat: Record<string, { spent: number; budget: number }> = {}
  for (const t of txns) {
    const cat = String(t.category ?? '기타')
    if (!byCat[cat]) byCat[cat] = { spent: 0, budget: parseFloat(String(t.budget ?? 0)) }
    byCat[cat].spent += parseFloat(String(t.amount ?? 0))
  }
  for (const [cat, { spent, budget }] of Object.entries(byCat)) {
    if (!budget) continue
    const pct = spent / budget * 100
    if (pct >= 90) finance.push({ type: 'budget_burn', level: 'high', category: cat, burn_pct: Math.round(pct), message: `${cat} 예산 ${Math.round(pct)}% 소진.` })
    else if (pct >= 70) finance.push({ type: 'budget_burn', level: 'medium', category: cat, burn_pct: Math.round(pct), message: `${cat} 예산 ${Math.round(pct)}% 소진.` })
  }

  // Deadlines within 3 days and project health
  const c = ctx as unknown as { deadlines: Array<{ title: string; dDay: number }>; projects: Array<{ name: string; stale: boolean; idleDays: number | null; lastDeploy: { status: string | null } | null }> }
  const schedule = c.deadlines
    .filter((d) => d.dDay <= 3)
    .map((d) => ({ type: 'deadline', level: d.dDay <= 1 ? 'high' : 'medium', title: d.title, dDay: d.dDay, message: d.dDay < 0 ? `'${d.title}' 마감이 ${-d.dDay}일 지났습니다.` : `'${d.title}' 마감 D-${d.dDay}.` }))
  const career = [
    ...c.projects.filter((p) => p.lastDeploy?.status === 'error').map((p) => ({ type: 'deploy_failed', level: 'high', project: p.name, message: `${p.name} 최근 배포가 실패했습니다.` })),
    ...c.projects.filter((p) => p.stale).map((p) => ({ type: 'stale_project', level: 'low', project: p.name, message: `${p.name} ${p.idleDays}일째 커밋이 없습니다.` })),
  ]

  return { tasks: tasks.slice(0, 3), health, finance: finance.slice(0, 5), schedule: schedule.slice(0, 5), learning: [], career: career.slice(0, 5), relationships: [], recoveryScore, sleepDebt }
}

type WeeklyReview = WeeklyStats & { review?: string; nextFocus?: string }

async function buildWeekly(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  today: string,
): Promise<WeeklyReview | null> {
  // The week in Korean time: today-7 00:00 up to today 00:00.
  const start = `${addDays(today, -7)}T00:00:00+09:00`
  const end = `${today}T00:00:00+09:00`
  const [tasks, habits, books, projects] = await Promise.all([
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'TASK')
      .eq('data->>done', 'true').gte('updated_at', start).lt('updated_at', end).limit(200),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'HABIT').limit(50),
    supabase.from('records').select('data').eq('user_id', userId).eq('entity_type', 'BOOK')
      .eq('data->>status', 'completed').limit(200),
    supabase.from('tracked_projects').select('id, name').eq('user_id', userId).eq('archived', false),
  ])
  const projectRows = (projects.data ?? []) as Array<{ id: string; name: string }>
  const events = projectRows.length
    ? (await supabase.from('project_events').select('project_id, kind, status, occurred_at')
        .in('project_id', projectRows.map((p) => p.id)).in('kind', ['commit', 'deploy'])
        .gte('occurred_at', start).lt('occurred_at', end).limit(1000)).data ?? []
    : []
  const data = (res: { data: Array<{ data: unknown }> | null }) => (res.data ?? []).map((r) => r.data as Record<string, unknown>)

  const stats = weekStats({
    tasksDone: data(tasks),
    habits: data(habits),
    books: data(books),
    projects: projectRows,
    events: events as WeeklyInputEvent[],
  }, today)
  if (isEmptyWeek(stats)) return stats

  try {
    const response = await groq.chat.completions.create({
      model: MODEL,
      reasoning_effort: 'low',
      max_tokens: 1024,
      messages: [
        { role: 'system', content: WEEKLY_PROMPT },
        { role: 'user', content: JSON.stringify(stats) },
      ],
    })
    const parsed = parseJson(response.choices[0].message.content ?? '') as { review?: unknown; nextFocus?: unknown } | null
    return {
      ...stats,
      review: typeof parsed?.review === 'string' ? parsed.review : undefined,
      nextFocus: typeof parsed?.nextFocus === 'string' ? parsed.nextFocus : undefined,
    }
  } catch {
    // The numbers still stand without the written review.
    return stats
  }
}

interface WeeklyInputEvent { project_id: string; kind: string; status: string | null; occurred_at: string }

async function generateOverallBriefing(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  today: string,
  ctx: Record<string, unknown>,
  weekly: WeeklyReview | null = null,
) {
  const response = await groq.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'low',
    max_tokens: 2048,
    messages: [
      { role: 'system', content: OVERALL_PROMPT },
      { role: 'user', content: JSON.stringify({ today, todayEvents: ctx.todayEvents, pendingTasks: ctx.pendingTasks, deadlines: ctx.deadlines, projects: ctx.projects, recentWorkouts: ctx.recentWorkouts }) },
    ],
  })
  const raw = response.choices[0].message.content ?? ''
  const briefing = (parseJson(raw) ?? { summary: raw }) as Record<string, unknown>
  if (weekly) briefing.weekly = weekly

  await supabase.from('records').insert({
    user_id: userId,
    entity_type: 'COACH',
    sort_key: today,
    data: { type: 'daily_briefing', date: today, briefing },
  })
}

async function generateSpecialistInsight(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  today: string,
  domain: string,
  dCtx: Record<string, unknown>,
) {
  const specialistPrompts: Record<string, string> = {
    schedule: '당신은 시간 설계사입니다. 일정 최적화와 시간 관리 전문가로서 조언하세요.',
    tasks: '당신은 실행 코치입니다. 목표 달성과 생산성 전문가로서 조언하세요.',
    finance: '당신은 재무 어드바이저입니다. 예산 관리와 재정 목표 전문가로서 조언하세요.',
    health: '당신은 회복 코치입니다. 운동, 수면, 회복 전문가로서 조언하세요.',
    learning: '당신은 학습 코치입니다. 지식 습득과 성장 전문가로서 조언하세요.',
    career: '당신은 커리어 전략가입니다. 성장 계획과 목표 달성 전문가로서 조언하세요.',
    relationships: '당신은 관계 매니저입니다. 인맥 관리와 소통 전문가로서 조언하세요.',
  }

  const sysPrompt = specialistPrompts[domain]
  if (!sysPrompt) return

  const system = SPECIALIST_PROMPT.replace('{systemPrompt}', sysPrompt)
  const response = await groq.chat.completions.create({
    model: MODEL,
    reasoning_effort: 'low',
    max_tokens: 1024,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify({ today, ...dCtx }) },
    ],
  })
  const raw = response.choices[0].message.content ?? ''
  const parsed = parseJson(raw) as Record<string, unknown> | null ?? {}

  await supabase.from('records').insert({
    user_id: userId,
    entity_type: 'COACH',
    sort_key: `${today}#${domain}`,
    data: {
      type: 'specialist_brief',
      domain,
      date: today,
      insight: String(parsed.insight ?? raw),
      alertLevel: String(parsed.alertLevel ?? 'none'),
      primaryAlert: parsed.primaryAlert ?? null,
    },
  })
}

function parseJson(raw: string): unknown {
  try {
    const s = raw.indexOf('{'), e = raw.lastIndexOf('}') + 1
    if (s !== -1 && e > s) return JSON.parse(raw.slice(s, e))
  } catch { /* ignore */ }
  return null
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  })
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}
