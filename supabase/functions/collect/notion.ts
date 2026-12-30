/**
 * Notion deadlines adapter.
 *
 * Reads one or more Notion databases (assignments, exams) and turns every row
 * that has a date into a deadline. The databases don't need a fixed schema:
 * the row's title property is the title, the first date property is the due
 * date, and a row counts as done when a checkbox is ticked, a status/select
 * reads done/완료, or the title carries ✅.
 *
 * NOTION_DEADLINES_DB_ID is a comma-separated list of database ids. Each id can
 * end in ":assignment", ":exam", ":cert" or ":other" to set the kind
 * (default "other"), e.g. "abc123:assignment,def456:exam".
 */

export type DeadlineKind = 'assignment' | 'exam' | 'cert' | 'other'

export interface NotionDeadline {
  external_id: string
  title: string
  kind: DeadlineKind
  due_date: string // YYYY-MM-DD
  url: string | null
  done: boolean
}

export interface NotionSource {
  databaseId: string
  kind: DeadlineKind
}

const KINDS: DeadlineKind[] = ['assignment', 'exam', 'cert', 'other']
const DONE_WORDS = ['done', 'complete', 'completed', '완료', '제출 완료', '끝']
const NOTION_VERSION = '2022-06-28'
const MAX_PAGES = 5

export function parseNotionSources(raw: string | undefined): NotionSource[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [id, kind] = part.split(':').map((s) => s.trim())
      return {
        databaseId: id.replace(/-/g, ''),
        kind: (KINDS as string[]).includes(kind ?? '') ? (kind as DeadlineKind) : 'other',
      }
    })
}

/** Rows whose due date is on or after `sinceDate` (YYYY-MM-DD). */
export async function collectNotion(
  source: NotionSource,
  token: string,
  sinceDate: string,
): Promise<NotionDeadline[]> {
  const out: NotionDeadline[] = []
  let cursor: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(`https://api.notion.com/v1/databases/${source.databaseId}/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Notion ${res.status}: ${text.slice(0, 200)}`)
    }
    const body = await res.json() as { results: NotionPage[]; has_more: boolean; next_cursor: string | null }

    for (const row of body.results) {
      const deadline = toDeadline(row, source.kind)
      if (deadline && deadline.due_date >= sinceDate) out.push(deadline)
    }

    if (!body.has_more || !body.next_cursor) break
    cursor = body.next_cursor
  }

  return out
}

// ── internals ────────────────────────────────────────────────────────────────

interface NotionPage {
  id: string
  url?: string
  archived?: boolean
  in_trash?: boolean
  properties: Record<string, NotionProperty>
}

type NotionProperty =
  | { type: 'title'; title: { plain_text: string }[] }
  | { type: 'date'; date: { start: string; end: string | null } | null }
  | { type: 'checkbox'; checkbox: boolean }
  | { type: 'status'; status: { name: string } | null }
  | { type: 'select'; select: { name: string } | null }
  | { type: string; [key: string]: unknown }

export function toDeadline(page: NotionPage, kind: DeadlineKind): NotionDeadline | null {
  if (page.archived || page.in_trash) return null
  const props = Object.values(page.properties ?? {})

  const titleProp = props.find((p) => p.type === 'title') as Extract<NotionProperty, { type: 'title' }> | undefined
  const title = (titleProp?.title ?? []).map((t) => t.plain_text).join('').trim()
  if (!title) return null

  const dateProp = props.find(
    (p) => p.type === 'date' && (p as Extract<NotionProperty, { type: 'date' }>).date?.start,
  ) as Extract<NotionProperty, { type: 'date' }> | undefined
  if (!dateProp?.date) return null
  // A range (e.g. "중간고사 준비 3/24 → 4/23") is due at its end.
  const due = (dateProp.date.end ?? dateProp.date.start).slice(0, 10)

  return {
    external_id: page.id,
    title: title.replace(/\s*✅\s*/g, ' ').trim(),
    kind,
    due_date: due,
    url: page.url ?? null,
    done: isDone(title, props),
  }
}

function isDone(title: string, props: NotionProperty[]): boolean {
  if (title.includes('✅')) return true
  for (const p of props) {
    if (p.type === 'checkbox' && (p as Extract<NotionProperty, { type: 'checkbox' }>).checkbox) return true
    if (p.type === 'status' || p.type === 'select') {
      const name = (p as { status?: { name: string } | null; select?: { name: string } | null })
      const value = (name.status ?? name.select)?.name?.toLowerCase().trim()
      if (value && DONE_WORDS.includes(value)) return true
    }
  }
  return false
}
