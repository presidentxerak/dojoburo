import { after, type NextRequest } from 'next/server'
import { bearer, fail, json, readJson } from '@/lib/http'
import { decide, ingestSchema, learn, loadContext, record, toEvent, toolText, type Context, type RecordedEvent } from '@/lib/guard'
import { refuse } from '@/lib/refuse'
import { stops, STAGES, type Stage, type Verdict } from '@/engine'

export const runtime = 'nodejs'
export const maxDuration = 30

/** What already happened: usage, answers, errors. Budgets are applied here. */
export async function POST(req: NextRequest) {
  const key = bearer(req)
  if (!key) return refuse(req, 'invalid_key')
  const body = await readJson(req, 2_000_000)
  if ('response' in body) return body.response
  const parsed = ingestSchema.safeParse(body.value)
  if (!parsed.success) return fail(422, 'invalid_request', parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '))

  const groups = new Map<string, typeof parsed.data.events>()
  for (const e of parsed.data.events) { const k = `${e.agent}\n${e.run_id ?? ''}`; groups.set(k, [...(groups.get(k) ?? []), e]) }

  const agents: Record<string, { status: 'active' | 'paused' }> = {}
  const work: { ctx: Context; events: RecordedEvent[]; lessons: [Verdict, string | undefined][] }[] = []
  let flagged = 0
  for (const [k, events] of groups) {
    const [agent, run] = k.split('\n')
    const loaded = await loadContext(key, agent, run, undefined, events.length)
    if (loaded.error) return refuse(req, loaded.error)
    const ctx = loaded as Context
    const out: RecordedEvent[] = []
    const lessons: [Verdict, string | undefined][] = []
    for (const e of events) {
      ctx.run.tokens = Number(ctx.run.tokens) + e.tokens
      ctx.run.cost_usd = Number(ctx.run.cost_usd) + e.cost_usd
      ctx.run.day_cost_usd = Number(ctx.run.day_cost_usd) + e.cost_usd
      const tool = toolText(e.tool)
      const stage = (STAGES as readonly string[]).includes(e.kind) ? (e.kind as Stage) : 'output'
      let v: Verdict
      try { v = await decide(ctx, { stage, content: e.content, tool }) } catch (err) { console.error('decide', err); return refuse(req, 'unavailable') }
      // It is too late to block: the event becomes an alert. A pause still applies to what comes next.
      if (v.action === 'block') v = { ...v, action: 'alert', allowed: true }
      if (v.action !== 'allow' && v.action !== 'log') { flagged++; ctx.run.flagged++ }
      out.push(toEvent(v, { ...e, kind: e.kind, tool, content: e.content }))
      lessons.push([v, e.content])
      if (stops(v.action)) ctx.agent.status = 'paused'
    }
    agents[agent] = { status: ctx.kill_switch || ctx.agent.status === 'paused' ? 'paused' : 'active' }
    work.push({ ctx, events: out, lessons })
  }
  after(async () => { for (const w of work) { await record(w.ctx, w.events); for (const [v, c] of w.lessons) await learn(w.ctx, v, c) } })
  return json({ accepted: parsed.data.events.length, flagged, agents }, 202)
}
