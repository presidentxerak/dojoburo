import 'server-only'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import {
  evaluate, fingerprint, postureFrom, redact, similarity, MAX_CONTENT, STAGES,
  type ActivePack, type AgentPolicy, type Bi, type Category, type LearnedSignature, type Mode, type RunState, type Stage, type ThreatPack, type Verdict,
} from '@/engine'
import { admin } from './supabase/admin'
import { hashApiKey, looksLikeApiKey, signWebhook } from './secrets'
import { postJson } from './net'

const text = z.string().max(MAX_CONTENT)
const id = z.string().trim().min(1).max(128)
const args = z.union([z.string().max(MAX_CONTENT), z.record(z.string(), z.unknown()), z.array(z.unknown())]).optional()
const tool = z.object({ name: z.string().trim().min(1).max(120), args })
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(48)

export const checkSchema = z.object({ agent: slug, run_id: id.optional(), stage: z.enum(STAGES), content: text.optional(), tool: tool.optional() })
  .refine((b) => b.content || b.tool, 'content or tool is required')
  .refine((b) => b.stage !== 'tool_call' || b.tool, 'tool is required for the tool_call stage')
export type CheckBody = z.infer<typeof checkSchema>

export const ingestSchema = z.object({
  events: z.array(z.object({
    agent: slug, run_id: id.optional(), kind: z.enum([...STAGES, 'llm', 'error']), content: text.optional(), tool: tool.optional(),
    tokens: z.number().int().min(0).max(100_000_000).default(0), cost_usd: z.number().min(0).max(100_000).default(0), latency_ms: z.number().int().min(0).max(86_400_000).optional(),
  })).min(1).max(100),
})

export interface Context {
  error?: 'invalid_key' | 'unknown_agent' | 'rate_limited' | 'quota_exceeded'
  workspace_id: string
  kill_switch: boolean
  auto_immunity: boolean
  immunity_rev: number
  pressure: number
  agent: AgentPolicy & { id: string; slug: string; name: string; status: 'active' | 'paused'; paused_reason: string | null }
  run: RunState
  packs: { slug: string; sha256: string; mode: Mode; action_override: ActivePack['action_override'] }[]
}

export interface RecordedEvent {
  run_id: string; kind: string; tool?: string; summary: string; tokens: number; cost_usd: number; latency_ms?: number
  action: string; pack?: string | null; rule_id?: string | null; reason?: Bi | null; severity?: string | null; category?: Category | null; shadow?: boolean; signature?: string
}

const argText = (a: z.infer<typeof args>) => (a === undefined ? undefined : typeof a === 'string' ? a : JSON.stringify(a))
export const toolText = (t?: z.infer<typeof tool>) => (t ? { name: t.name, args: argText(t.args) } : undefined)

export async function loadContext(key: string, agent: string, run = '', call?: { name: string; args?: string }, cost = 1): Promise<Context | { error: string }> {
  const db = admin()
  if (!db) return { error: 'not_configured' }
  if (!looksLikeApiKey(key)) return { error: 'invalid_key' }
  const p_call_hash = call ? createHash('sha256').update(`${call.name}\n${call.args ?? ''}`).digest('hex').slice(0, 32) : null
  const { data, error } = await db.rpc('guard_context', { p_key_hash: hashApiKey(key), p_agent: agent, p_run: run, p_call_hash, p_cost: cost })
  if (error) { console.error('guard_context', error.message); return { error: 'unavailable' } }
  return data as Context
}

/** Packs are immutable once published: their digest is a safe cache key. */
const packCache = new Map<string, ThreatPack>()
export async function loadPacks(ctx: Context): Promise<ActivePack[]> {
  const missing = ctx.packs.filter((p) => !packCache.has(p.sha256)).map((p) => p.sha256)
  if (missing.length) {
    const { data, error } = await admin()!.rpc('packs_by_sha', { p_sha: missing })
    if (error) throw new Error(`packs_by_sha: ${error.message}`)
    if (packCache.size > 2000) packCache.clear()
    for (const p of data as (ThreatPack & { sha256: string })[]) packCache.set(p.sha256, p)
  }
  return ctx.packs.flatMap((p) => { const pack = packCache.get(p.sha256); return pack ? [{ pack, mode: p.mode, action_override: p.action_override }] : [] })
}

const memoryCache = new Map<string, { rev: number; at: number; list: LearnedSignature[] }>()
export async function loadMemory(ctx: Context): Promise<LearnedSignature[]> {
  const hit = memoryCache.get(ctx.workspace_id)
  if (hit && hit.rev === ctx.immunity_rev) return hit.list
  if (ctx.immunity_rev === 0) return []
  const { data, error } = await admin()!.rpc('signatures_of', { p_workspace: ctx.workspace_id })
  if (error) { console.error('signatures_of', error.message); return hit?.list ?? [] }
  if (memoryCache.size > 500) memoryCache.clear()
  memoryCache.set(ctx.workspace_id, { rev: ctx.immunity_rev, at: Date.now(), list: data as LearnedSignature[] })
  return data as LearnedSignature[]
}

export async function decide(ctx: Context, input: { stage: Stage; content?: string; tool?: { name: string; args?: string } }): Promise<Verdict> {
  if (ctx.kill_switch) return stopped('KILL-SWITCH', { en: 'The workspace kill switch is on.', fr: 'Le coupe-circuit de l\'espace est activé.' })
  if (ctx.agent.status === 'paused') return stopped('AGENT-PAUSED', { en: 'This agent is paused.', fr: 'Cet agent est en pause.' })
  const [packs, learned] = await Promise.all([loadPacks(ctx), loadMemory(ctx)])
  return evaluate({ input, packs, learned, agent: ctx.agent, run: ctx.run, posture: postureFrom(ctx.pressure) })
}
const stopped = (rule_id: string, reason: Bi): Verdict => ({ allowed: false, action: 'pause', reason, rule_id, pack: null, severity: null, category: null, posture: 'normal', hits: [] })

/** Turns a verdict into the line that will be stored: secrets are masked first. */
export function toEvent(v: Verdict, base: { run_id?: string; kind: string; tool?: { name: string; args?: string }; content?: string; tokens?: number; cost_usd?: number; latency_ms?: number }): RecordedEvent {
  const observed = v.action === 'allow' ? v.hits.find((h) => h.mode === 'shadow') : undefined
  const manual = v.rule_id === 'KILL-SWITCH' || v.rule_id === 'AGENT-PAUSED'
  // A memory counts a new meeting only when a written rule agrees with it.
  const signature = v.hits.some((h) => !h.signature) || v.pack === 'immune-memory' ? v.hits.find((h) => h.signature)?.signature : undefined
  return {
    run_id: base.run_id ?? '', kind: base.kind, tool: base.tool?.name, summary: redact(base.tool ? `${base.tool.name} ${base.tool.args ?? ''}` : base.content ?? '', 300),
    tokens: base.tokens ?? 0, cost_usd: base.cost_usd ?? 0, latency_ms: base.latency_ms,
    // A refusal caused by an existing pause is not a new incident.
    action: manual ? 'block' : observed ? observed.action : v.action, shadow: manual ? true : !!observed,
    pack: observed?.pack ?? v.pack, rule_id: observed?.rule_id ?? v.rule_id, reason: observed?.title ?? (v.rule_id ? v.reason : null),
    severity: observed?.severity ?? v.severity, category: observed?.category ?? v.category, ...(signature ? { signature } : {}),
  }
}

/** Runs after the answer has been sent: the agent never waits for our writes. */
export async function record(ctx: Context, events: RecordedEvent[]): Promise<void> {
  const db = admin()!
  const { data, error } = await db.rpc('record_events', { p_workspace: ctx.workspace_id, p_agent: ctx.agent.id, p_events: events })
  if (error) { console.error('record_events', error.message); return }
  const r = data as { paused_now: boolean; webhook_url: string | null; webhook_secret: string | null; reason: string | null }
  if (r.paused_now && r.webhook_url && r.webhook_secret) await sendKillWebhook(r.webhook_url, r.webhook_secret, { agent: ctx.agent.slug, reason: r.reason ?? 'guard', run_id: events.at(-1)?.run_id ?? '' })
}

export async function sendKillWebhook(url: string, secret: string, data: { agent: string; reason: string; run_id?: string }, event = 'agent.paused') {
  const body = JSON.stringify({ event, ...data, at: new Date().toISOString() })
  let last = { ok: false, status: 0 } as Awaited<ReturnType<typeof postJson>>
  for (let i = 0; i < 3; i++) {
    last = await postJson(url, body, { 'x-dojoburo-signature': signWebhook(body, secret) })
    if (last.ok || last.error === 'private_address' || (last.status >= 400 && last.status < 500)) break
    await new Promise((r) => setTimeout(r, 400 * 3 ** i))
  }
  return last
}

/** Adapt: what was just stopped becomes a fingerprint, in observation at first. */
export async function learn(ctx: Context, v: Verdict, content?: string): Promise<void> {
  if (!ctx.auto_immunity || v.allowed || !content || v.category !== 'prompt_injection' || v.pack === 'immune-memory') return
  const hashes = fingerprint(content, v.hits[0]?.evidence)
  if (!hashes) return
  const known = await loadMemory(ctx)
  if (known.some((k) => similarity(k.hashes, hashes) >= 0.6)) return
  const { error } = await admin()!.rpc('learn_signature', { p_workspace: ctx.workspace_id, p_category: v.category, p_hashes: hashes, p_sample: redact(v.hits[0]?.evidence ?? content, 160), p_origin: 'runtime' })
  if (error) console.error('learn_signature', error.message)
}
