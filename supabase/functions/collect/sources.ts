/**
 * Source adapters for the `collect` function.
 * Each adapter turns one provider's REST API into `CollectedEvent`s.
 * They only read; nothing here writes back to GitHub or Vercel.
 */

export type EventKind = 'commit' | 'pr' | 'ci' | 'deploy'

export interface CollectedEvent {
  source: 'github' | 'vercel'
  kind: EventKind
  external_id: string
  title: string
  url: string | null
  status: string | null
  occurred_at: string
}

const GITHUB_API = 'https://api.github.com'
const VERCEL_API = 'https://api.vercel.com'
const PER_PAGE = 20

async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`${res.status} ${url.split('?')[0]} ${body.slice(0, 200)}`)
  }
  return res.json() as Promise<T>
}

// ── GitHub ───────────────────────────────────────────────────────────────────

interface GhCommit {
  sha: string
  html_url: string
  commit: { message: string; author: { date: string } | null; committer: { date: string } | null }
}
interface GhPull {
  number: number
  title: string
  html_url: string
  state: 'open' | 'closed'
  merged_at: string | null
  draft?: boolean
  updated_at: string
}
interface GhRun {
  id: number
  name: string | null
  display_title?: string
  html_url: string
  status: string
  conclusion: string | null
  head_branch: string | null
  updated_at: string
}

export async function collectGithub(repo: string, token?: string): Promise<CollectedEvent[]> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'node-collector',
  }
  if (token) headers.Authorization = `Bearer ${token}`

  const [commits, pulls, runs] = await Promise.all([
    getJson<GhCommit[]>(`${GITHUB_API}/repos/${repo}/commits?per_page=${PER_PAGE}`, headers),
    getJson<GhPull[]>(`${GITHUB_API}/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${PER_PAGE}`, headers),
    getJson<{ workflow_runs: GhRun[] }>(`${GITHUB_API}/repos/${repo}/actions/runs?per_page=${PER_PAGE}`, headers)
      .catch(() => ({ workflow_runs: [] as GhRun[] })),
  ])

  const events: CollectedEvent[] = []

  for (const c of commits) {
    const date = c.commit.committer?.date ?? c.commit.author?.date
    if (!date) continue
    events.push({
      source: 'github',
      kind: 'commit',
      external_id: c.sha,
      title: c.commit.message.split('\n')[0].slice(0, 200),
      url: c.html_url,
      status: null,
      occurred_at: date,
    })
  }

  for (const p of pulls) {
    const status = p.merged_at ? 'merged' : p.state === 'open' ? (p.draft ? 'draft' : 'open') : 'closed'
    events.push({
      source: 'github',
      kind: 'pr',
      external_id: String(p.number),
      title: `#${p.number} ${p.title}`.slice(0, 200),
      url: p.html_url,
      status,
      occurred_at: p.updated_at,
    })
  }

  for (const r of runs.workflow_runs) {
    events.push({
      source: 'github',
      kind: 'ci',
      external_id: String(r.id),
      title: `${r.name ?? 'workflow'}${r.head_branch ? ` · ${r.head_branch}` : ''}`.slice(0, 200),
      url: r.html_url,
      status: r.status === 'completed' ? (r.conclusion ?? 'completed') : r.status,
      occurred_at: r.updated_at,
    })
  }

  return events
}

// ── Vercel ───────────────────────────────────────────────────────────────────

interface VercelDeployment {
  uid: string
  url: string | null
  state?: string
  readyState?: string
  target?: string | null
  created: number
  meta?: { githubCommitMessage?: string; githubCommitRef?: string }
}

export async function collectVercel(project: string, token: string, teamId?: string): Promise<CollectedEvent[]> {
  const params = new URLSearchParams({ projectId: project, limit: String(PER_PAGE) })
  if (teamId) params.set('teamId', teamId)
  const data = await getJson<{ deployments: VercelDeployment[] }>(
    `${VERCEL_API}/v6/deployments?${params}`,
    { Authorization: `Bearer ${token}` },
  )

  return data.deployments.map((d) => {
    const ref = d.meta?.githubCommitRef
    const message = d.meta?.githubCommitMessage?.split('\n')[0]
    const target = d.target === 'production' ? 'production' : 'preview'
    return {
      source: 'vercel' as const,
      kind: 'deploy' as const,
      external_id: d.uid,
      title: `${target}${ref ? ` · ${ref}` : ''}${message ? ` · ${message}` : ''}`.slice(0, 200),
      url: d.url ? `https://${d.url}` : null,
      status: (d.readyState ?? d.state ?? 'unknown').toLowerCase(),
      occurred_at: new Date(d.created).toISOString(),
    }
  })
}
