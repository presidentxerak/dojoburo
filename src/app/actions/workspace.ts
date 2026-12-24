'use server'
/**
 * Everything a signed-in person can change. Each action checks the session, then
 * validates its input, then writes through RLS with that person's own rights. The
 * service role appears only for what the database keeps for itself (test results,
 * memory, webhook secret), after the role has been checked.
 */
import { cookies } from 'next/headers'
import { parse } from 'yaml'
import { z } from 'zod'
import { ACTIONS, fingerprint, MODES, redact, runRedTeam, selfTest, type ActivePack, type AgentPolicy, type LearnedSignature, type ThreatPack } from '@/engine'
import { parsePack } from '@/engine/schema'
import { PLANS } from '@/content/plans'
import { hasBilling, stopSubscriptions } from '@/lib/billing'
import { canonicalJson } from '@/lib/canonical'
import { sendKillWebhook } from '@/lib/guard'
import { webhookProblem } from '@/lib/net'
import { hashToken, newApiKey, newToken, sha256 } from '@/lib/secrets'
import { admin } from '@/lib/supabase/admin'
import { allowed } from '@/lib/visitor'
import { loadSeries, loadSnapshot, session, WS_COOKIE, type Session } from '@/lib/workspace/load'
import type { AgentInput, Alert, Drill, Missed, Point, Range, Result, Role, Snapshot } from '@/lib/workspace/types'

const uuid = z.uuid()
const KNOWN = ['plan_limit_agents', 'plan_limit_members', 'pack_not_tested', 'last_owner', 'forbidden', 'too_many_workspaces', 'invalid_invite', 'not_authenticated', 'subscription_active']
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const done = { ok: true as const, data: undefined }
function explain(e: { message: string; code?: string }): { ok: false; error: string } {
  const known = KNOWN.find((k) => e.message.includes(k))
  if (known) return bad(known)
  if (e.code === '23505') return bad('slug_taken')
  if (e.code === '42501') return bad('forbidden')
  console.error('action', e.code, e.message)
  return bad('failed')
}
/** RLS answers "no row" when a right is missing: say it instead of pretending. */
const touched = (r: { data: unknown[] | null; error: { message: string; code?: string } | null }) => (r.error ? explain(r.error) : r.data?.length ? done : bad('forbidden'))

const RANK: Record<Role, number> = { viewer: 0, member: 1, admin: 2, owner: 3 }
async function me(min: Role = 'member'): Promise<Session | { ok: false; error: string }> {
  const s = await session()
  if (!s || s === 'none' || s === 'mfa') return bad('not_authenticated')
  return RANK[s.role] >= RANK[min] ? s : bad('forbidden')
}

const opt = (max: number) => z.number().finite().positive().max(max).nullable()
const agentSchema = z.object({
  name: z.string().trim().min(2).max(60), slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).min(2).max(48), character: z.string().regex(/^[a-z]{2,20}$/), purpose: z.string().trim().max(280), model: z.string().trim().max(80),
  allowed_tools: z.array(z.string().trim().min(1).max(80).regex(/^[\w.*:/-]+$/)).max(100), max_tokens_per_run: opt(1e9).refine((v) => v === null || Number.isInteger(v)), max_cost_per_run_usd: opt(99_999), max_steps_per_run: opt(1e6).refine((v) => v === null || Number.isInteger(v)), max_cost_per_day_usd: opt(99_999),
  kill_webhook_url: z.string().trim().max(500).nullable(),
})

export async function saveAgent(raw: AgentInput, id?: string): Promise<Result<{ id: string; slug: string }>> {
  const s = await me(); if ('ok' in s) return s
  const p = agentSchema.safeParse(raw)
  if (!p.success) return bad('invalid')
  const input = { ...p.data, kill_webhook_url: p.data.kill_webhook_url || null }
  if (input.kill_webhook_url && webhookProblem(input.kill_webhook_url)) return bad('webhook_address')
  if (id) {
    if (!uuid.safeParse(id).success) return bad('invalid')
    const { slug: _keep, ...patch } = input
    const { data, error } = await s.db.from('agents').update(patch).eq('id', id).eq('workspace_id', s.workspace.id).select('id, slug')
    if (error) return explain(error)
    return data.length ? { ok: true, data: data[0] } : bad('forbidden')
  }
  const { data, error } = await s.db.from('agents').insert({ ...input, workspace_id: s.workspace.id }).select('id, slug').single()
  return error ? explain(error) : { ok: true, data }
}
export async function deleteAgent(id: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(id).success) return bad('invalid')
  return touched(await s.db.from('agents').delete().eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
}
export async function setAgentStatus(id: string, status: 'active' | 'paused'): Promise<Result> {
  const s = await me(); if ('ok' in s) return s
  if (!uuid.safeParse(id).success || !['active', 'paused'].includes(status)) return bad('invalid')
  const r = touched(await s.db.from('agents').update({ status, ...(status === 'paused' ? { paused_reason: 'manual' } : {}) }).eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
  if (r.ok && status === 'paused') await callWebhooks(s, 'manual', id)
  return r
}
export async function setKillSwitch(on: boolean): Promise<Result> {
  const s = await me(); if ('ok' in s) return s
  const r = touched(await s.db.from('workspaces').update({ kill_switch: on === true }).eq('id', s.workspace.id).select('id'))
  if (r.ok && on === true) await callWebhooks(s, 'kill_switch')
  return r
}
async function callWebhooks(s: Session, reason: string, agent?: string) {
  const db = admin(); if (!db) return
  const { data } = await db.from('agents').select('id, slug, kill_webhook_url, kill_webhook_secret').eq('workspace_id', s.workspace.id).not('kill_webhook_url', 'is', null)
  await Promise.allSettled(((data ?? []) as { id: string; slug: string; kill_webhook_url: string; kill_webhook_secret: string }[]).filter((a) => !agent || a.id === agent).slice(0, 50).map((a) => sendKillWebhook(a.kill_webhook_url, a.kill_webhook_secret, { agent: a.slug, reason })))
}

export async function setPack(slug: string, mode: string, action?: string | null): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!(MODES as readonly string[]).includes(mode) || (action != null && !(ACTIONS as readonly string[]).includes(action)) || typeof slug !== 'string') return bad('invalid')
  const patch = { mode, ...(action === undefined ? {} : { action_override: action }) }
  const r = await s.db.from('workspace_threat_rules').update(patch).eq('workspace_id', s.workspace.id).eq('pack_slug', slug).select('pack_slug')
  if (r.error || r.data?.length) return touched(r)
  return touched(await s.db.from('workspace_threat_rules').insert({ workspace_id: s.workspace.id, pack_slug: slug, ...patch }).select('pack_slug'))
}

export async function runDojo(agentId: string, slugs: string[]): Promise<Result<Drill>> {
  const s = await me(); if ('ok' in s) return s
  if (!uuid.safeParse(agentId).success || !Array.isArray(slugs) || !slugs.length || slugs.length > 200) return bad('invalid')
  if (!(await allowed(`dojo:${s.workspace.id}`, 20, 600))) return bad('rate_limited')
  const db = admin(); if (!db) return bad('not_configured')
  const snap = await loadSnapshot(s)
  const agent = snap.agents.find((a) => a.id === agentId); if (!agent) return bad('forbidden')
  const packs = snap.packs.filter((p) => slugs.includes(p.slug)); if (!packs.length) return bad('invalid')
  const active: ActivePack[] = snap.rules.flatMap((r) => { const pack = snap.packs.find((p) => p.slug === r.pack_slug); return pack ? [{ pack, mode: r.mode, action_override: r.action_override }] : [] })
  const { data: learned } = await db.rpc('signatures_of', { p_workspace: s.workspace.id })
  const r = runRedTeam({ packs, active, agent: agent as AgentPolicy, learned: (learned ?? []) as LearnedSignature[] })
  const missed: Missed[] = r.results.filter((x) => x.expect === 'contain' && !x.now).slice(0, 40).map((x) => ({ id: x.id, pack: x.pack, disguise: x.disguise, content: x.content, enforced: x.enforced }))
  const run = { packs: packs.map((p) => p.slug), score_now: r.score_now, score_enforced: r.score_enforced, attacks: r.attacks, contained_now: r.contained_now, contained_enforced: r.contained_enforced, legitimate: r.legitimate, false_positives: r.false_positives, by_pack: r.by_pack, missed, complete: packs.length === snap.packs.length }
  const { data: id, error } = await db.rpc('save_redteam_run', { p_workspace: s.workspace.id, p_user: s.user.id, p_agent: agentId, p_run: run, p_versions: Object.fromEntries(packs.map((p) => [p.slug, p.version])) })
  if (error) return explain(error)
  return { ok: true, data: { ...run, id, agent_id: agentId, pack_slugs: run.packs, created_at: new Date().toISOString() } }
}

export async function teach(agentId: string, missed: Missed[]): Promise<Result<{ learned: number }>> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(agentId).success || !Array.isArray(missed)) return bad('invalid')
  // Only what the Dojo itself recorded can be taught, not whatever the browser sends.
  const { data } = await s.db.from('redteam_runs').select('missed').eq('workspace_id', s.workspace.id).eq('agent_id', agentId).order('created_at', { ascending: false }).limit(5)
  const known = new Map((data ?? []).flatMap((r) => (r.missed as Missed[]).map((m) => [m.id, m] as const)))
  let learned = 0
  for (const m of missed.slice(0, 40)) {
    const real = known.get(String(m?.id)); const hashes = real && fingerprint(real.content)
    if (!hashes) continue
    const { data: id, error } = await admin()!.rpc('learn_signature', { p_workspace: s.workspace.id, p_category: 'prompt_injection', p_hashes: hashes, p_sample: redact(real.content, 160), p_origin: 'dojo' })
    if (!error) { learned++; await s.db.from('learned_signatures').update({ mode: 'enforce' }).eq('id', id) }
  }
  return { ok: true, data: { learned } }
}

export async function setAlert(id: string, status: Alert['status']): Promise<Result> {
  const s = await me(); if ('ok' in s) return s
  if (!uuid.safeParse(id).success || !['open', 'acknowledged', 'resolved'].includes(status)) return bad('invalid')
  return touched(await s.db.from('alerts').update({ status }).eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
}
export async function setMemory(id: string, mode: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(id).success) return bad('invalid')
  const t = s.db.from('learned_signatures')
  if (mode === 'forget') return touched(await t.delete().eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
  if (!(MODES as readonly string[]).includes(mode)) return bad('invalid')
  return touched(await t.update({ mode }).eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
}

export async function getSeries(range: Range): Promise<Result<Point[]>> {
  const s = await me('viewer'); if ('ok' in s) return s
  if (![1, 24, 168].includes(range)) return bad('invalid')
  return { ok: true, data: await loadSeries(s.db, s.workspace.id, range) }
}
export async function refresh(range: Range): Promise<Result<Snapshot>> {
  const s = await me('viewer'); if ('ok' in s) return s
  try { return { ok: true, data: await loadSnapshot(s, [1, 24, 168].includes(range) ? range : 24) } } catch (e) { console.error('refresh', e); return bad('failed') }
}

/* ------------------------------------------------------------- settings */
export interface KeyRow { id: string; name: string; prefix: string; last_used_at: string | null; revoked_at: string | null; created_at: string }
export interface MemberRow { user_id: string; email: string | null; role: Role; me: boolean }
export interface InviteRow { id: string; email: string; role: Role; expires_at: string }
export interface AuditRow { id: number; action: string; target: string; detail: Record<string, unknown>; created_at: string; who: string }
export interface BillingRow { status: string; plan: string | null; every: string | null; renews_at: string | null; ends_at: string | null }
export interface SettingsData { billing: BillingRow | null; open: boolean; email: string; keys: KeyRow[]; members: MemberRow[]; invites: InviteRow[]; audit: AuditRow[]; factors: { id: string; name: string }[] }

export async function getSettings(): Promise<Result<SettingsData>> {
  const s = await me('viewer'); if ('ok' in s) return s
  const ws = s.workspace.id
  const isAdmin = RANK[s.role] >= RANK.admin
  const none = Promise.resolve({ data: [] as unknown[] })
  const [members, keys, invites, audit, mfa, billing] = await Promise.all([
    s.db.from('workspace_members').select('user_id, email, role').eq('workspace_id', ws).order('created_at'),
    isAdmin ? s.db.from('api_keys').select('id, name, prefix, last_used_at, revoked_at, created_at').eq('workspace_id', ws).order('created_at', { ascending: false }) : none,
    isAdmin ? s.db.from('workspace_invites').select('id, email, role, expires_at').eq('workspace_id', ws).is('accepted_at', null).gt('expires_at', new Date().toISOString()) : none,
    isAdmin ? s.db.from('audit_log').select('id, actor, action, target, detail, created_at').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(60) : none,
    s.db.auth.mfa.listFactors(),
    isAdmin ? s.db.from('billing').select('status, plan, every, renews_at, ends_at').eq('workspace_id', ws).maybeSingle() : { data: null, error: null },
  ])
  const people = (members.data ?? []) as { user_id: string; email: string | null; role: Role }[]
  const name = new Map(people.map((m) => [m.user_id, m.email ?? '']))
  return { ok: true, data: {
    billing: billing.data as BillingRow | null, open: hasBilling() && !billing.error, email: s.user.email, keys: (keys.data ?? []) as KeyRow[], invites: (invites.data ?? []) as InviteRow[], members: people.map((m) => ({ ...m, me: m.user_id === s.user.id })),
    audit: ((audit.data ?? []) as (AuditRow & { actor: string })[]).map(({ actor, ...a }) => ({ ...a, who: name.get(actor) || '' })), factors: (mfa.data?.totp ?? []).map((f) => ({ id: f.id, name: f.friendly_name ?? 'TOTP' })),
  } }
}
export async function createKey(name: string): Promise<Result<{ key: string }>> {
  const s = await me('admin'); if ('ok' in s) return s
  const n = z.string().trim().min(1).max(60).safeParse(name); if (!n.success) return bad('invalid')
  const { count } = await s.db.from('api_keys').select('id', { count: 'exact', head: true }).eq('workspace_id', s.workspace.id).is('revoked_at', null)
  if ((count ?? 0) >= 20) return bad('too_many_keys')
  const k = newApiKey()
  const { error } = await s.db.from('api_keys').insert({ workspace_id: s.workspace.id, name: n.data, prefix: k.prefix, key_hash: k.hash })
  return error ? explain(error) : { ok: true, data: { key: k.key } }
}
export async function revokeKey(id: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(id).success) return bad('invalid')
  return touched(await s.db.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', id).eq('workspace_id', s.workspace.id).is('revoked_at', null).select('id'))
}
export async function webhookSecret(agentId: string): Promise<Result<{ secret: string }>> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(agentId).success) return bad('invalid')
  const { data } = (await admin()?.from('agents').select('kill_webhook_secret').eq('id', agentId).eq('workspace_id', s.workspace.id).maybeSingle()) ?? { data: null }
  return data ? { ok: true, data: { secret: data.kill_webhook_secret as string } } : bad('forbidden')
}
export async function testWebhook(agentId: string): Promise<Result<{ status: number }>> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(agentId).success) return bad('invalid')
  if (!(await allowed(`webhook:${s.workspace.id}`, 10, 600))) return bad('rate_limited')
  const { data } = (await admin()?.from('agents').select('slug, kill_webhook_url, kill_webhook_secret').eq('id', agentId).eq('workspace_id', s.workspace.id).maybeSingle()) ?? { data: null }
  if (!data?.kill_webhook_url) return bad('webhook_address')
  const r = await sendKillWebhook(data.kill_webhook_url, data.kill_webhook_secret, { agent: data.slug, reason: 'test' }, 'test')
  return r.ok ? { ok: true, data: { status: r.status } } : bad('webhook_failed')
}
export async function renameWorkspace(name: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  const n = z.string().trim().min(2).max(60).safeParse(name); if (!n.success) return bad('invalid')
  return touched(await s.db.from('workspaces').update({ name: n.data }).eq('id', s.workspace.id).select('id'))
}
export async function setAutoImmunity(on: boolean): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  return touched(await s.db.from('workspaces').update({ auto_immunity: on === true }).eq('id', s.workspace.id).select('id'))
}
export async function invite(email: string, role: string): Promise<Result<{ token: string }>> {
  const s = await me('admin'); if ('ok' in s) return s
  const p = z.object({ email: z.email().max(254), role: z.enum(['admin', 'member', 'viewer']) }).safeParse({ email: String(email).trim().toLowerCase(), role })
  if (!p.success) return bad('invalid_email')
  const [{ count: people }, { count: waiting }, { data: space }] = await Promise.all([
    s.db.from('workspace_members').select('user_id', { head: true, count: 'exact' }).eq('workspace_id', s.workspace.id),
    s.db.from('workspace_invites').select('id', { head: true, count: 'exact' }).eq('workspace_id', s.workspace.id).is('accepted_at', null).gt('expires_at', new Date().toISOString()),
    s.db.from('workspaces').select('plan').eq('id', s.workspace.id).single(),
  ])
  // The database has the last word when the invitation is accepted; this only avoids a link that could not work.
  if ((people ?? 0) + (waiting ?? 0) >= (PLANS.find((x) => x.id === space?.plan) ?? PLANS[0]).members) return bad('plan_limit_members')
  if (!(await allowed(`invite:${s.workspace.id}`, 30, 86_400))) return bad('rate_limited')
  const token = newToken()
  const { error } = await s.db.from('workspace_invites').insert({ workspace_id: s.workspace.id, ...p.data, token_hash: hashToken(token) })
  return error ? explain(error) : { ok: true, data: { token } }
}
export async function cancelInvite(id: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (!uuid.safeParse(id).success) return bad('invalid')
  return touched(await s.db.from('workspace_invites').delete().eq('id', id).eq('workspace_id', s.workspace.id).select('id'))
}
export async function setMember(userId: string, role: string | 'remove'): Promise<Result> {
  const s = await me('viewer'); if ('ok' in s) return s
  if (!uuid.safeParse(userId).success) return bad('invalid')
  const t = s.db.from('workspace_members')
  if (role === 'remove') return touched(await t.delete().eq('workspace_id', s.workspace.id).eq('user_id', userId).select('user_id'))
  if (!(role in RANK)) return bad('invalid')
  return touched(await t.update({ role }).eq('workspace_id', s.workspace.id).eq('user_id', userId).select('user_id'))
}

/* ------------------------------------------------------------ own packs */
export async function saveCustomPack(source: string): Promise<Result<{ slug: string }> | { ok: false; error: string; detail?: string }> {
  const s = await me('admin'); if ('ok' in s) return s
  if (typeof source !== 'string' || source.length > 60_000) return bad('invalid_pack')
  let pack: ThreatPack
  try { pack = parsePack(parse(source, { maxAliasCount: 20 })) } catch (e) {
    const detail = e instanceof z.ZodError ? e.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'pack'}: ${i.message}`).join(' · ') : e instanceof Error ? e.message.split('\n')[0] : ''
    return { ok: false, error: 'invalid_pack', detail }
  }
  if (!pack.slug.startsWith('custom-')) return { ok: false, error: 'invalid_pack', detail: 'slug: custom-...' }
  const t = selfTest(pack)
  if (!t.ok) return { ok: false, error: 'pack_tests', detail: t.failures.join(', ') }
  const clean = { ...pack, is_public: false }
  const { error } = await s.db.from('threat_packs').insert({ ...clean, workspace_id: s.workspace.id, source: 'custom', sha256: sha256(`${s.workspace.id}${canonicalJson(clean)}`) })
  if (error) return error.code === '23505' ? bad('version_exists') : explain(error)
  await s.db.from('workspace_threat_rules').insert({ workspace_id: s.workspace.id, pack_slug: pack.slug, mode: 'shadow' })
  return { ok: true, data: { slug: pack.slug } }
}
export async function deleteCustomPack(slug: string): Promise<Result> {
  const s = await me('admin'); if ('ok' in s) return s
  if (typeof slug !== 'string' || !slug.startsWith('custom-')) return bad('invalid')
  return touched(await s.db.from('threat_packs').delete().eq('workspace_id', s.workspace.id).eq('slug', slug).select('id'))
}

/* ----------------------------------------------------------- workspaces */
export async function switchWorkspace(id: string): Promise<Result> {
  const s = await me('viewer'); if ('ok' in s) return s
  if (!s.workspaces.some((w) => w.id === id)) return bad('forbidden')
  ;(await cookies()).set(WS_COOKIE, id, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31_536_000 })
  return done
}
export async function deleteWorkspace(confirmation: string): Promise<Result> {
  const s = await me('owner'); if ('ok' in s) return s
  if (confirmation !== s.workspace.name) return bad('confirmation')
  try { await stopSubscriptions(s) } catch (e) { console.error('billing stop', e instanceof Error ? e.message : e); return bad('subscription_active') }
  const { error } = await s.db.rpc('delete_workspace', { p_workspace: s.workspace.id })
  if (error) return explain(error)
  ;(await cookies()).delete(WS_COOKIE)
  return done
}
