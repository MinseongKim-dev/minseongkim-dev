export const CATEGORIES = ['work', 'personal', 'health', 'meeting', 'study', 'other'] as const

export interface PlannedBlock {
  title: string
  start: string
  minutes: number
  category: (typeof CATEGORIES)[number]
}

/** Keep only well-formed blocks, sorted, within the day, at most 12. */
export function sanitize(raw: string): PlannedBlock[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    const s = raw.indexOf('{'), e = raw.lastIndexOf('}')
    if (s === -1 || e <= s) return []
    try { parsed = JSON.parse(raw.slice(s, e + 1)) } catch { return [] }
  }
  const list = (parsed as { blocks?: unknown })?.blocks
  if (!Array.isArray(list)) return []

  return list
    .map((b): PlannedBlock | null => {
      const o = b as Record<string, unknown>
      const title = String(o.title ?? '').trim().slice(0, 30)
      const start = String(o.start ?? '')
      const m = /^(\d{1,2}):(\d{2})$/.exec(start)
      if (!title || !m) return null
      const h = Number(m[1]), min = Number(m[2])
      if (h > 23 || min > 59) return null
      // Blocks never run past midnight; drop one with under 10 minutes left.
      const left = 24 * 60 - (h * 60 + min)
      if (left < 10) return null
      const minutes = Math.min(480, left, Math.max(10, Math.round(Number(o.minutes) || 30)))
      const cat = String(o.category ?? 'other') as PlannedBlock['category']
      return {
        title,
        start: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
        minutes,
        category: CATEGORIES.includes(cat) ? cat : 'other',
      }
    })
    .filter((b): b is PlannedBlock => b !== null)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 12)
}
