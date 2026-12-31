/**
 * One-sentence day planner.
 *
 * POST { text: "알고리즘 2시간, 저녁 6시 운동", date: "2027-01-01", now: "14:20" }
 * → { blocks: [{ title, start: "HH:MM", minutes, category }] }
 *
 * Only turns the sentence into time blocks; nothing is saved here. The app
 * shows the blocks for the user to check and saves them as events itself.
 */
import Groq from 'npm:groq-sdk'
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { sanitize } from './sanitize.ts'

const groq = new Groq({ apiKey: Deno.env.get('GROQ_API_KEY')! })
// llama-3.3-70b-versatile was shut down by Groq on Aug 16, 2026 (calls now 404).
const MODEL = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b'

const SYSTEM_PROMPT = `너는 하루 일정을 시간 블록으로 나누는 도우미야.
사용자가 한 문장으로 하루 계획을 적으면, 아래 JSON 하나로만 답해.
{"blocks":[{"title":"짧은 제목","start":"HH:MM","minutes":60,"category":"study"}]}
규칙:
- category는 work, personal, health, meeting, study, other 중 하나. 공부·알고리즘·강의·자격증은 study, 운동·산책은 health.
- 시간이 적혀 있으면 그 시간을 그대로 써. "저녁 6시"는 18:00, "오후 2시"는 14:00.
- 시간이 없으면 now 이후(날짜가 오늘이 아니면 09:00부터) 30분 단위로, 앞 블록이 끝난 뒤에 이어서 배치해.
- 길이가 없으면 공부·작업 90분, 운동 60분, 식사 60분, 그 밖은 30분.
- 블록끼리 겹치지 않게, 24:00를 넘기지 않게. 자정 전까지 다 못 넣으면 시간이 적힌 일정을 먼저 넣고, 남는 시간에 들어가는 것만 넣어.
- 문장에 없는 일정은 만들지 마. 제목은 사용자가 쓴 말을 살려 15자 안쪽으로.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders() })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return json({ error: 'Unauthorized' }, 401)
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return json({ error: 'Unauthorized' }, 401)

  const body = await req.json().catch(() => ({}))
  const text = String(body.text ?? '').trim().slice(0, 300)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date ?? '') ? body.date : null
  const now = /^\d{2}:\d{2}$/.test(body.now ?? '') ? body.now : '09:00'
  if (!text || !date) return json({ error: 'text and date are required' }, 400)

  let raw = ''
  try {
    const res = await groq.chat.completions.create({
      model: MODEL,
      reasoning_effort: 'low',
      max_tokens: 2000,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify({ date, now, text }) },
      ],
    })
    raw = res.choices[0].message.content ?? ''
  } catch (e) {
    return json({ error: `AI service error: ${e}` }, 502)
  }

  const blocks = sanitize(raw)
  if (blocks.length === 0) return json({ error: '일정으로 바꿀 내용을 찾지 못했어요' }, 422)
  return json({ blocks })
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  })
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}
