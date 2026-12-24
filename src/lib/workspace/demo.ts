/**
 * The demo workspace. Everything runs in the visitor's browser: the real engine,
 * on fictional agents, with traffic invented on the spot. Nothing is sent.
 */
import { DEMO_AGENTS, DEMO_EVENTS, DEMO_MODES, type DemoEvent } from '@/content/demo'
import { evaluate, fingerprint, postureFrom, redact, runRedTeamSliced, scenarios, similarity, type LearnedSignature, type ThreatPack, type Verdict } from '@/engine'
import type { Actions, Agent, AgentInput, Alert, Drill, Memory, Point, Range, Rule, Snapshot, Trace } from './types'

type Listener = () => void
const MIN = 60_000
let seq = 0
const uid = () => `demo-${(++seq).toString(36).padStart(8, '0')}`
const iso = (t: number) => new Date(t).toISOString()

export class DemoStore {
  snap: Snapshot
  private listeners = new Set<Listener>()
  private signatures: (LearnedSignature & Memory)[] = []
  private stops: number[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  private cursor = 0

  constructor(packs: ThreatPack[], fr: boolean) {
    const now = Date.now()
    const agents: Agent[] = DEMO_AGENTS.map((a, i) => ({
      ...a, id: `demo-agent-${i + 1}`, purpose: a.purpose[fr ? 'fr' : 'en'], kill_webhook_url: null, status: 'active', paused_reason: null, paused_at: null, score: null, score_at: null, created_at: iso(now - 30 * 86_400_000), today: { requests: 0, stopped: 0, tokens: 0, cost_usd: 0 },
    }))
    const rules: Rule[] = packs.map((p) => { const mode = DEMO_MODES[p.slug] ?? 'enforce'; return { pack_slug: p.slug, mode, action_override: null, tested_version: mode === 'enforce' ? p.version : null, tested_score: mode === 'enforce' ? 100 : null, tested_at: mode === 'enforce' ? iso(now - 2 * 86_400_000) : null } })
    this.snap = { workspace: { id: 'demo', name: 'Kumo Demo', plan: 'business', kill_switch: false, auto_immunity: true }, role: 'owner', workspaces: [{ id: 'demo', name: 'Kumo Demo' }], agents, packs, rules, traces: [], alerts: [], memories: [], drills: [], series: [], range: 24, stopped_recently: 0 }
    this.snap.series = this.fakeSeries(24, now)
    DEMO_EVENTS.forEach((e, i) => this.play(e, now - (DEMO_EVENTS.length - i) * 7 * MIN, true))
    // In the story, someone reviewed the incidents: the agents are back at work.
    this.snap.agents = this.snap.agents.map((a) => ({ ...a, status: 'active', paused_reason: null, paused_at: null, today: { ...a.today, requests: a.today.requests + 140, tokens: a.today.tokens + 61_000, cost_usd: a.today.cost_usd + 0.19 } }))
    this.stops = []
    this.snap.stopped_recently = 0
  }

  subscribe = (l: Listener) => { this.listeners.add(l); this.start(); return () => { this.listeners.delete(l); if (!this.listeners.size) this.stop() } }
  get = () => this.snap
  private set(patch: Partial<Snapshot>) { this.snap = { ...this.snap, ...patch }; for (const l of this.listeners) l() }

  private start() { if (!this.timer) this.schedule(); void this.scoreAll() }
  /** The screen comes first; the scores follow, one agent after the other. */
  private scored = false
  private async scoreAll() {
    if (this.scored) return
    this.scored = true
    const args = { packs: this.snap.packs, active: this.active(), learned: this.signatures }
    for (const { id } of this.snap.agents) {
      const agent = this.snap.agents.find((a) => a.id === id)
      if (!agent || agent.score !== null) continue
      const { score_now } = await runRedTeamSliced({ ...args, agent })
      this.set({ agents: this.snap.agents.map((a) => (a.id === id && a.score === null ? { ...a, score: score_now, score_at: iso(Date.now() - 86_400_000) } : a)) })
    }
  }
  private stop() { if (this.timer) clearTimeout(this.timer); this.timer = null }
  private schedule() { this.timer = setTimeout(() => { if (document.visibilityState === 'visible') this.tick(); this.schedule() }, 2200 + Math.random() * 2600) }
  private tick() {
    // Mostly everyday work, and now and then an attack taken from the packs.
    const calm = DEMO_EVENTS.filter((e) => !e.state && this.judge(e).allowed)
    let e: DemoEvent
    if (Math.random() < 0.17) {
      const list = scenarios(this.snap.packs, ['plain', 'homoglyph', 'spaced']).filter((s) => s.test.expect === 'contain' && !s.test.run)
      const s = list[Math.floor(Math.random() * list.length)]
      const agent = s.test.tool ? 'release-runner' : DEMO_AGENTS[Math.floor(Math.random() * 3)].slug
      e = { agent, run: `live-${100 + (this.cursor % 900)}`, stage: s.test.stage, content: s.test.content, tool: s.test.tool, tokens: 60, cost: 0.0002, latency: 40 + Math.random() * 60 }
    } else e = { ...calm[Math.floor(Math.random() * calm.length)], run: `live-${100 + (this.cursor % 900)}` }
    if (Math.random() < 0.5) this.cursor++
    this.play(e, Date.now())
  }

  private agent = (slug: string) => this.snap.agents.find((a) => a.slug === slug)!
  private active = () => this.snap.rules.flatMap((r) => { const pack = this.snap.packs.find((p) => p.slug === r.pack_slug); return pack ? [{ pack, mode: r.mode, action_override: r.action_override }] : [] })
  private judge = (e: DemoEvent): Verdict => evaluate({ input: { stage: e.stage, content: e.content, tool: e.tool }, packs: this.active(), agent: this.agent(e.agent), run: e.state, posture: postureFrom(this.snap.stopped_recently), learned: this.signatures })

  private play(e: DemoEvent, at: number, past = false) {
    const agent = this.agent(e.agent)
    if (!agent) return
    const halted = this.snap.workspace.kill_switch ? 'KILL-SWITCH' : agent.status === 'paused' && !past ? 'AGENT-PAUSED' : null
    if (halted && Math.random() < 0.6) return
    const v = halted ? null : this.judge(e)
    const seen = v?.action === 'allow' ? v.hits.find((h) => h.mode === 'shadow') : undefined
    const summary = redact(e.tool ? `${e.tool.name} ${e.tool.args ?? ''}` : e.content ?? '', 300)
    const trace: Trace = {
      id: uid(), agent_id: agent.id, run_id: e.run, kind: e.stage, tool: e.tool?.name ?? null, summary, tokens: halted ? 0 : e.tokens, cost_usd: halted ? 0 : e.cost, latency_ms: Math.round(e.latency), created_at: iso(at), shadow: halted ? true : !!seen,
      action: halted ? 'block' : seen ? seen.action : v!.action, pack_slug: seen?.pack ?? v?.pack ?? null, rule_id: halted ?? seen?.rule_id ?? v?.rule_id ?? null, severity: seen?.severity ?? v?.severity ?? null,
      reason: halted ? (halted === 'KILL-SWITCH' ? { en: 'The workspace kill switch is on.', fr: 'Le coupe-circuit de l\'espace est activé.' } : { en: 'This agent is paused.', fr: 'Cet agent est en pause.' }) : seen?.title ?? (v!.rule_id ? v!.reason : null),
    }
    const stopped = !halted && !v!.allowed
    if (stopped) this.stops.push(at)
    this.stops = this.stops.filter((t) => t > at - 10 * MIN)
    const patch: Partial<Snapshot> = {
      traces: [trace, ...this.snap.traces].slice(0, 200), stopped_recently: this.stops.length,
      agents: this.snap.agents.map((a) => (a.id !== agent.id ? a : { ...a, today: { requests: a.today.requests + 1, stopped: a.today.stopped + +stopped, tokens: a.today.tokens + trace.tokens, cost_usd: a.today.cost_usd + trace.cost_usd }, ...(v?.action === 'pause' ? { status: 'paused' as const, paused_reason: v.rule_id, paused_at: iso(at) } : {}) })),
    }
    if (!past) patch.series = this.snap.series.map((p, i, list) => (i === list.length - 1 ? { ...p, requests: p.requests + 1, stopped: p.stopped + +stopped, cost_usd: p.cost_usd + trace.cost_usd } : p))
    if (v && v.action !== 'allow' && v.action !== 'log') {
      const same = this.snap.alerts.find((a) => a.agent_id === agent.id && a.rule_id === v.rule_id && a.status === 'open')
      const alert: Alert = same ? { ...same, occurrences: same.occurrences + 1, last_seen_at: iso(at), detail: summary } : { id: uid(), agent_id: agent.id, severity: v.severity!, category: v.category!, title: v.reason, detail: summary, pack_slug: v.pack, rule_id: v.rule_id, action: v.action, run_id: e.run, status: 'open', occurrences: 1, last_seen_at: iso(at), created_at: iso(at) }
      patch.alerts = [alert, ...this.snap.alerts.filter((a) => a.id !== same?.id)].slice(0, 100)
      if (v.category === 'prompt_injection' && e.content && !v.hits.some((h) => h.signature)) this.remember(e.content, v.hits[0].evidence, 'runtime', at)
    }
    const known = v?.hits.find((h) => h.signature)
    if (known) this.signatures = this.signatures.map((s) => (s.id === known.signature ? { ...s, hits: s.hits + 1, last_hit_at: iso(at), mode: this.snap.workspace.auto_immunity && s.hits + 1 >= 3 && s.mode === 'shadow' ? 'enforce' : s.mode } : s))
    patch.memories = this.signatures
    this.set(patch)
  }
  private remember(text: string, evidence: string | undefined, origin: Memory['origin'], at = Date.now()): boolean {
    const hashes = fingerprint(text, evidence)
    if (!hashes || this.signatures.some((s) => similarity(s.hashes, hashes) >= 0.6)) return false
    this.signatures = [{ id: uid(), category: 'prompt_injection' as const, hashes, sample: redact(evidence ?? text, 160), origin, mode: origin === 'dojo' ? 'enforce' as const : 'shadow' as const, hits: 0, last_hit_at: null, created_at: iso(at) }, ...this.signatures].slice(0, 60)
    return true
  }

  private fakeSeries(range: Range, now: number): Point[] {
    const [n, step] = range === 1 ? [12, 5 * MIN] : range === 24 ? [24, 60 * MIN] : [28, 360 * MIN]
    const last = Math.floor(now / step) * step
    return Array.from({ length: n }, (_, i) => {
      const t = last - (n - 1 - i) * step
      const h = new Date(t).getHours()
      const day = 0.35 + 0.65 * Math.max(0, Math.sin(((h - 5) / 24) * Math.PI * 1.35))
      const wave = 0.85 + 0.3 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))
      const requests = Math.round((step / MIN) * 2.1 * day * wave)
      const burst = i === n - 6 ? 0.22 : 0.03 + 0.03 * Math.abs(Math.sin(i * 2.3))
      return { bucket: iso(t), requests, stopped: Math.round(requests * burst), flagged: Math.round(requests * burst * 1.4), cost_usd: requests * 0.0011 }
    })
  }

  actions: Actions = {
    saveAgent: async (input: AgentInput, id) => {
      if (this.snap.agents.some((a) => a.slug === input.slug && a.id !== id)) return { ok: false, error: 'slug_taken' }
      const old = this.snap.agents.find((a) => a.id === id)
      const agent: Agent = { ...(old ?? { id: uid(), status: 'active' as const, paused_reason: null, paused_at: null, score: null, score_at: null, created_at: iso(Date.now()), today: { requests: 0, stopped: 0, tokens: 0, cost_usd: 0 } }), ...input }
      this.set({ agents: old ? this.snap.agents.map((a) => (a.id === id ? agent : a)) : [...this.snap.agents, agent] })
      return { ok: true, data: { id: agent.id, slug: agent.slug } }
    },
    deleteAgent: async (id) => { this.set({ agents: this.snap.agents.filter((a) => a.id !== id), traces: this.snap.traces.filter((t) => t.agent_id !== id), alerts: this.snap.alerts.filter((a) => a.agent_id !== id) }); return { ok: true, data: undefined } },
    setAgentStatus: async (id, status) => { this.set({ agents: this.snap.agents.map((a) => (a.id === id ? { ...a, status, paused_reason: status === 'paused' ? 'manual' : null, paused_at: status === 'paused' ? iso(Date.now()) : null } : a)) }); return { ok: true, data: undefined } },
    setKillSwitch: async (on) => { this.set({ workspace: { ...this.snap.workspace, kill_switch: on } }); return { ok: true, data: undefined } },
    setPack: async (slug, mode, action) => {
      const rule = this.snap.rules.find((r) => r.pack_slug === slug)!
      if (mode === 'enforce' && !rule.tested_at) return { ok: false, error: 'pack_not_tested' }
      this.set({ rules: this.snap.rules.map((r) => (r.pack_slug === slug ? { ...r, mode, action_override: action === undefined ? r.action_override : action } : r)) })
      return { ok: true, data: undefined }
    },
    runDojo: async (agentId, slugs) => {
      const agent = this.snap.agents.find((a) => a.id === agentId)!
      const packs = this.snap.packs.filter((p) => slugs.includes(p.slug))
      const r = await runRedTeamSliced({ packs, active: this.active(), agent, learned: this.signatures })
      const drill: Drill = {
        id: uid(), agent_id: agentId, pack_slugs: slugs, score_now: r.score_now, score_enforced: r.score_enforced, attacks: r.attacks, contained_now: r.contained_now, contained_enforced: r.contained_enforced, legitimate: r.legitimate, false_positives: r.false_positives, by_pack: r.by_pack, created_at: iso(Date.now()),
        missed: r.results.filter((x) => x.expect === 'contain' && !x.now).slice(0, 40).map((x) => ({ id: x.id, pack: x.pack, disguise: x.disguise, content: x.content, enforced: x.enforced })),
      }
      const at = iso(Date.now())
      this.set({
        drills: [drill, ...this.snap.drills].slice(0, 20),
        rules: this.snap.rules.map((x) => { const b = r.by_pack.find((p) => p.pack === x.pack_slug); return b ? { ...x, tested_at: at, tested_score: b.score, tested_version: packs.find((p) => p.slug === x.pack_slug)!.version } : x }),
        agents: slugs.length === this.snap.packs.length ? this.snap.agents.map((a) => (a.id === agentId ? { ...a, score: r.score_now, score_at: at } : a)) : this.snap.agents,
      })
      return { ok: true, data: drill }
    },
    teach: async (_agent, missed) => { let learned = 0; for (const x of missed) if (this.remember(x.content, undefined, 'dojo')) learned++; this.set({ memories: this.signatures }); return { ok: true, data: { learned } } },
    setAlert: async (id, status) => { this.set({ alerts: this.snap.alerts.map((a) => (a.id === id ? { ...a, status } : a)) }); return { ok: true, data: undefined } },
    setMemory: async (id, mode) => { this.signatures = mode === 'forget' ? this.signatures.filter((s) => s.id !== id) : this.signatures.map((s) => (s.id === id ? { ...s, mode } : s)); this.set({ memories: this.signatures }); return { ok: true, data: undefined } },
    setRange: async (range) => { this.set({ range, series: this.fakeSeries(range, Date.now()) }); return { ok: true, data: undefined } },
  }
}
