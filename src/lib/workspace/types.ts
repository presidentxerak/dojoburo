import type { PlanId } from '@/content/plans'
import type { Action, AgentPolicy, Bi, Category, Mode, Posture, RedTeamReport, Severity, ThreatPack } from '@/engine'
export type { Action, AgentPolicy, Bi, Category, Mode, Posture, Severity, ThreatPack }

export type Role = 'owner' | 'admin' | 'member' | 'viewer'
export interface Agent extends AgentPolicy {
  id: string; slug: string; name: string; character: string; purpose: string; model: string; kill_webhook_url: string | null
  status: 'active' | 'paused'; paused_reason: string | null; paused_at: string | null; score: number | null; score_at: string | null; created_at: string
  today: { requests: number; stopped: number; tokens: number; cost_usd: number }
}
export interface Rule { pack_slug: string; mode: Mode; action_override: Action | null; tested_version: string | null; tested_score: number | null; tested_at: string | null }
export interface Trace {
  id: string; agent_id: string; run_id: string; kind: 'input' | 'tool_call' | 'tool_result' | 'output' | 'llm' | 'error'; tool: string | null; summary: string; tokens: number; cost_usd: number
  latency_ms: number | null; action: Action | 'allow'; pack_slug: string | null; rule_id: string | null; reason: Bi | null; severity: Severity | null; shadow: boolean; created_at: string
}
export interface Alert {
  id: string; agent_id: string | null; severity: Severity; category: Category; title: Bi; detail: string; pack_slug: string | null; rule_id: string | null; action: Action; run_id: string | null
  status: 'open' | 'acknowledged' | 'resolved'; occurrences: number; last_seen_at: string; created_at: string
}
export interface Memory { id: string; category: Category; sample: string; origin: 'runtime' | 'dojo'; mode: Mode; hits: number; last_hit_at: string | null; created_at: string }
export interface Drill { id: string; agent_id: string; pack_slugs: string[]; score_now: number; score_enforced: number; attacks: number; contained_now: number; contained_enforced: number; legitimate: number; false_positives: number; by_pack: RedTeamReport['by_pack']; missed: Missed[]; created_at: string }
export interface Missed { id: string; pack: string; disguise: string; content: string; enforced: boolean }
export interface Point { bucket: string; requests: number; stopped: number; flagged: number; cost_usd: number }
export type Range = 1 | 24 | 168

export interface Snapshot {
  /** Who is looking. Absent in the demo, where nobody has an account. */
  account?: { id: string; secured: boolean }
  workspace: { id: string; name: string; plan: PlanId; kill_switch: boolean; auto_immunity: boolean }
  role: Role
  workspaces: { id: string; name: string }[]
  agents: Agent[]
  packs: ThreatPack[]
  rules: Rule[]
  traces: Trace[]
  alerts: Alert[]
  memories: Memory[]
  drills: Drill[]
  series: Point[]
  range: Range
  stopped_recently: number
}

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string }
export interface AgentInput {
  name: string; slug: string; character: string; purpose: string; model: string; allowed_tools: string[]
  max_tokens_per_run: number | null; max_cost_per_run_usd: number | null; max_steps_per_run: number | null; max_cost_per_day_usd: number | null; kill_webhook_url: string | null
}
/** What the interface may ask for. The demo and the live workspace answer the same way. */
export interface Actions {
  saveAgent(input: AgentInput, id?: string): Promise<Result<{ id: string; slug: string }>>
  deleteAgent(id: string): Promise<Result>
  setAgentStatus(id: string, status: 'active' | 'paused'): Promise<Result>
  setKillSwitch(on: boolean): Promise<Result>
  setPack(slug: string, mode: Mode, action?: Action | null): Promise<Result>
  runDojo(agentId: string, slugs: string[]): Promise<Result<Drill>>
  teach(agentId: string, missed: Missed[]): Promise<Result<{ learned: number }>>
  setAlert(id: string, status: Alert['status']): Promise<Result>
  setMemory(id: string, mode: Mode | 'forget'): Promise<Result>
  setRange(range: Range): Promise<Result>
}
