import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { userClient } from '../supabase/server'
import type { Agent, Alert, Drill, Memory, Point, Range, Role, Rule, Snapshot, ThreatPack, Trace } from './types'

export const WS_COOKIE = 'ws'
export interface Session { db: SupabaseClient; user: { id: string; email: string; secured: boolean }; workspace: { id: string; name: string }; role: Role; workspaces: { id: string; name: string }[] }

/** Who is asking, and in which workspace. Null: signed out. "none": no workspace yet. "mfa": second factor missing. */
export const session = cache(async (): Promise<Session | 'none' | 'mfa' | null> => {
  const db = await userClient()
  const { data } = await db.auth.getUser()
  if (!data.user) return null
  const { data: aal } = await db.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') return 'mfa'
  const { data: rows } = await db.from('workspace_members').select('role, workspace_id, workspaces(id, name)').eq('user_id', data.user.id).order('created_at')
  const list = (rows ?? []) as unknown as { role: Role; workspaces: { id: string; name: string } }[]
  if (!list.length) return 'none'
  const wanted = (await cookies()).get(WS_COOKIE)?.value
  const m = list.find((r) => r.workspaces.id === wanted) ?? list[0]
  return { db, user: { id: data.user.id, email: data.user.email ?? '', secured: aal?.nextLevel === 'aal2' }, workspace: m.workspaces, role: m.role, workspaces: list.map((r) => r.workspaces) }
})

const AGENT = 'id, slug, name, character, purpose, model, allowed_tools, max_tokens_per_run, max_cost_per_run_usd, max_steps_per_run, max_cost_per_day_usd, kill_webhook_url, status, paused_reason, paused_at, score, score_at, created_at'
const PACK = 'slug, version, name, description, category, severity, recommended_action, rule_definition, mapping_owasp, mapping_eu_ai_act, is_public'
const num = (v: unknown) => Number(v ?? 0)

export async function loadSeries(db: SupabaseClient, ws: string, range: Range): Promise<Point[]> {
  const { data } = await db.rpc('workspace_series', { p_workspace: ws, p_hours: range })
  return ((data ?? []) as Point[]).map((p) => ({ bucket: p.bucket, requests: num(p.requests), stopped: num(p.stopped), flagged: num(p.flagged), cost_usd: num(p.cost_usd) }))
}

export async function loadSnapshot(s: Session, range: Range = 24): Promise<Snapshot> {
  const { db } = s
  const ws = s.workspace.id
  const today = new Date().toISOString().slice(0, 10)
  const [w, agents, daily, packs, rules, traces, alerts, memories, drills, series, recent] = await Promise.all([
    db.from('workspaces').select('id, name, plan, kill_switch, auto_immunity').eq('id', ws).single(),
    db.from('agents').select(AGENT).eq('workspace_id', ws).order('created_at'),
    db.from('agent_daily').select('agent_id, requests, stopped, tokens, cost_usd').eq('workspace_id', ws).eq('day', today),
    db.from('threat_packs').select(PACK).eq('is_latest', true).or(`is_public.eq.true,workspace_id.eq.${ws}`).order('created_at'),
    db.from('workspace_threat_rules').select('pack_slug, mode, action_override, tested_version, tested_score, tested_at').eq('workspace_id', ws),
    db.from('agent_runs').select('id, agent_id, run_id, kind, tool, summary, tokens, cost_usd, latency_ms, action, pack_slug, rule_id, reason, severity, shadow, created_at').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(200),
    db.from('alerts').select('id, agent_id, severity, category, title, detail, pack_slug, rule_id, action, run_id, status, occurrences, last_seen_at, created_at').eq('workspace_id', ws).order('last_seen_at', { ascending: false }).limit(100),
    db.from('learned_signatures').select('id, category, sample, origin, mode, hits, last_hit_at, created_at').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(100),
    db.from('redteam_runs').select('id, agent_id, pack_slugs, score_now, score_enforced, attacks, contained_now, contained_enforced, legitimate, false_positives, by_pack, missed, created_at').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(20),
    loadSeries(db, ws, range),
    db.from('metrics').select('stopped').eq('workspace_id', ws).gt('bucket', new Date(Date.now() - 15 * 60_000).toISOString()),
  ])
  const failed = [w, agents, packs, rules, traces, alerts].find((r) => r.error)
  if (failed?.error) throw new Error(failed.error.message)
  const day = new Map(((daily.data ?? []) as { agent_id: string }[]).map((d) => [d.agent_id, d as unknown as Agent['today']]))
  return {
    account: { id: s.user.id, secured: s.user.secured },
    workspace: w.data as Snapshot['workspace'], role: s.role, workspaces: s.workspaces,
    agents: ((agents.data ?? []) as unknown as Agent[]).map((a) => { const d = day.get(a.id); return { ...a, max_cost_per_run_usd: a.max_cost_per_run_usd === null ? null : num(a.max_cost_per_run_usd), max_cost_per_day_usd: a.max_cost_per_day_usd === null ? null : num(a.max_cost_per_day_usd), today: { requests: num(d?.requests), stopped: num(d?.stopped), tokens: num(d?.tokens), cost_usd: num(d?.cost_usd) } } }),
    packs: (packs.data ?? []) as unknown as ThreatPack[], rules: (rules.data ?? []) as Rule[],
    traces: ((traces.data ?? []) as Trace[]).map((t) => ({ ...t, cost_usd: num(t.cost_usd) })), alerts: (alerts.data ?? []) as Alert[], memories: (memories.data ?? []) as Memory[], drills: (drills.data ?? []) as Drill[],
    series, range, stopped_recently: ((recent.data ?? []) as { stopped: number }[]).reduce((n, m) => n + num(m.stopped), 0),
  }
}
