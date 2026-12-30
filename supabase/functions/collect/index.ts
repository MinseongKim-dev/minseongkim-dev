/**
 * Project collector — phase 1 of Node v2.
 *
 * Triggered twice a day by GitHub Actions (x-cron-secret header) for every
 * user, or by the signed-in user from the Projects page (Bearer JWT) for
 * their own projects only. verify_jwt is off in config.toml because the cron
 * call has no user JWT; this function checks one of the two itself.
 *
 * For each tracked project it reads GitHub (commits, PRs, Actions runs) and
 * Vercel (deployments), upserts them into project_events, updates
 * tracked_projects.last_activity_at, and records one collector_runs row per
 * collector so failures show up on the dashboard.
 *
 * Secrets (all optional):
 *   GH_COLLECTOR_TOKEN   read-only GitHub token; without it only public repos work
 *   VERCEL_TOKEN         Vercel token; without it the Vercel collector is skipped
 *   VERCEL_TEAM_ID       team id when the Vercel projects live under a team
 */
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2'
import { collectGithub, collectVercel, type CollectedEvent } from './sources.ts'

interface TrackedProject {
  id: string
  user_id: string
  name: string
  github_repo: string | null
  vercel_project: string | null
}

type Collector = 'github' | 'vercel'

interface RunTally {
  items: number
  errors: string[]
  attempted: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Who is asking: the cron job (all users) or one signed-in user.
  let onlyUserId: string | null = null
  const cronSecret = Deno.env.get('CRON_SECRET')
  if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) {
    onlyUserId = null
  } else {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) return json({ error: 'Unauthorized' }, 401)
    const { data, error } = await admin.auth.getUser(token)
    if (error || !data.user) return json({ error: 'Unauthorized' }, 401)
    onlyUserId = data.user.id
  }

  let query = admin
    .from('tracked_projects')
    .select('id, user_id, name, github_repo, vercel_project')
    .eq('archived', false)
  if (onlyUserId) query = query.eq('user_id', onlyUserId)
  const { data: projects, error: projectsError } = await query
  if (projectsError) return json({ error: projectsError.message }, 500)

  const byUser = new Map<string, TrackedProject[]>()
  for (const p of (projects ?? []) as TrackedProject[]) {
    byUser.set(p.user_id, [...(byUser.get(p.user_id) ?? []), p])
  }

  const summary: Record<string, { projects: number; github: number; vercel: number; errors: string[] }> = {}
  for (const [userId, list] of byUser) {
    summary[userId] = await collectForUser(admin, userId, list)
  }

  return json({ users: byUser.size, summary: onlyUserId ? summary[onlyUserId] ?? null : undefined })
})

async function collectForUser(admin: SupabaseClient, userId: string, projects: TrackedProject[]) {
  const ghToken = Deno.env.get('GH_COLLECTOR_TOKEN') || undefined
  const vercelToken = Deno.env.get('VERCEL_TOKEN') || undefined
  const vercelTeam = Deno.env.get('VERCEL_TEAM_ID') || undefined

  const tally: Record<Collector, RunTally> = {
    github: { items: 0, errors: [], attempted: false },
    vercel: { items: 0, errors: [], attempted: false },
  }
  const started: Record<Collector, string> = {
    github: new Date().toISOString(),
    vercel: new Date().toISOString(),
  }

  for (const project of projects) {
    const events: CollectedEvent[] = []

    if (project.github_repo) {
      tally.github.attempted = true
      try {
        const got = await collectGithub(project.github_repo, ghToken)
        events.push(...got)
        tally.github.items += got.length
      } catch (e) {
        tally.github.errors.push(`${project.name}: ${errorText(e)}`)
      }
    }

    if (project.vercel_project && vercelToken) {
      tally.vercel.attempted = true
      try {
        const got = await collectVercel(project.vercel_project, vercelToken, vercelTeam)
        events.push(...got)
        tally.vercel.items += got.length
      } catch (e) {
        tally.vercel.errors.push(`${project.name}: ${errorText(e)}`)
      }
    }

    if (events.length === 0) continue

    const rows = events.map((e) => ({ ...e, user_id: userId, project_id: project.id }))
    const { error: upsertError } = await admin
      .from('project_events')
      .upsert(rows, { onConflict: 'project_id,source,kind,external_id' })
    if (upsertError) {
      tally[events[0].source].errors.push(`${project.name}: save failed (${upsertError.message})`)
      continue
    }

    // Last activity = newest commit, PR update or deployment we know about.
    const latest = events.reduce((max, e) => (e.occurred_at > max ? e.occurred_at : max), events[0].occurred_at)
    // Each run reads the newest items from every source, so `latest` is the
    // project's current last activity.
    await admin.from('tracked_projects').update({ last_activity_at: latest }).eq('id', project.id)
  }

  const runRows = (Object.keys(tally) as Collector[]).map((collector) => {
    const t = tally[collector]
    const skipped = !t.attempted
    return {
      user_id: userId,
      collector,
      status: skipped ? 'skipped' : t.errors.length > 0 ? 'error' : 'success',
      items: t.items,
      error: skipped
        ? collector === 'vercel' && !vercelToken ? 'VERCEL_TOKEN is not set' : 'no projects use this source'
        : t.errors.length > 0 ? t.errors.join('\n').slice(0, 2000) : null,
      started_at: started[collector],
    }
  })
  await admin.from('collector_runs').insert(runRows)

  return {
    projects: projects.length,
    github: tally.github.items,
    vercel: tally.vercel.items,
    errors: [...tally.github.errors, ...tally.vercel.errors],
  }
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e)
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
    'Access-Control-Allow-Headers': 'authorization, content-type, x-cron-secret, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}
