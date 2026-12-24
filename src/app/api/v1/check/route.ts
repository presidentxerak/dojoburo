import { after, type NextRequest } from 'next/server'
import { bearer, fail, json, readJson } from '@/lib/http'
import { checkSchema, decide, learn, loadContext, record, toEvent, toolText } from '@/lib/guard'
import { refuse } from '@/lib/refuse'

export const runtime = 'nodejs'
export const maxDuration = 15

/** Asked before the agent acts. The answer decides; everything else waits. */
export async function POST(req: NextRequest) {
  const t0 = performance.now()
  const key = bearer(req)
  if (!key) return refuse(req, 'invalid_key')
  const body = await readJson(req, 200_000)
  if ('response' in body) return body.response
  const parsed = checkSchema.safeParse(body.value)
  if (!parsed.success) return fail(422, 'invalid_request', parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '))
  const { agent, run_id, stage, content } = parsed.data
  const tool = toolText(parsed.data.tool)

  const ctx = await loadContext(key, agent, run_id, stage === 'tool_call' ? tool : undefined)
  if (ctx.error) return refuse(req, ctx.error)
  const c = ctx as Exclude<typeof ctx, { error: string }>
  let verdict
  try { verdict = await decide(c, { stage, content, tool }) } catch (e) { console.error('decide', e); return refuse(req, 'unavailable') }
  const latency = Math.round(performance.now() - t0)
  after(async () => {
    await record(c, [toEvent(verdict, { run_id, kind: stage, tool, content, latency_ms: latency })])
    await learn(c, verdict, content ?? tool?.args)
  })
  const lang = /^fr\b/i.test(req.headers.get('accept-language') ?? '') ? 'fr' : 'en'
  return json({
    allowed: verdict.allowed, action: verdict.action, reason: verdict.reason[lang], rule_id: verdict.rule_id, pack: verdict.pack, severity: verdict.severity, posture: verdict.posture,
    observed: verdict.hits.filter((h) => h.mode === 'shadow').map((h) => ({ rule_id: h.rule_id, pack: h.pack, would: h.action })), latency_ms: latency,
  })
}
