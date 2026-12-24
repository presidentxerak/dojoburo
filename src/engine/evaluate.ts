import { views, countHidden, luhn, iban, entropy, redact } from './normalize'
import { find, findAll, glob } from './regex'
import { fingerprint, similarity, SIMILARITY } from './memory'
import {
  EMPTY_RUN, rank, severityRank, stops,
  type Action, type ActivePack, type AgentPolicy, type CheckInput, type Hit, type LearnedSignature,
  type LimitMetric, type PackRule, type Posture, type RunState, type Verdict,
} from './types'

export interface EvaluateArgs {
  input: CheckInput
  packs: ActivePack[]
  agent: AgentPolicy
  run?: Partial<RunState>
  posture?: Posture
  learned?: LearnedSignature[]
}

const ALLOW_REASON = { en: 'No active rule matched.', fr: 'Aucune règle active ne correspond.' }
const LEARNED_TITLE = { en: 'Close to an attack already seen in this workspace', fr: 'Proche d\'une attaque déjà vue dans cet espace' }

/** One decision, before the agent acts. Deterministic: same input, same verdict. */
export function evaluate({ input, packs, agent, run: partial, posture = 'normal', learned = [] }: EvaluateArgs): Verdict {
  const run: RunState = { ...EMPTY_RUN, ...partial }
  const raw = [input.tool ? `${input.tool.name} ${input.tool.args ?? ''}` : '', input.content ?? ''].filter(Boolean).join('\n')
  const texts = raw ? views(raw) : []
  const ctx: Ctx = { input, raw, texts, agent, run }

  // A run that already misbehaved is watched more closely than a clean one.
  const effective: Posture = posture === 'normal' && run.flagged >= 2 ? 'elevated' : posture

  const hits: Hit[] = []
  for (const { pack, mode, action_override } of packs) {
    if (mode === 'off') continue
    for (const rule of pack.rule_definition.rules) {
      if (!rule.stages.includes(input.stage)) continue
      const evidence = matches(rule, ctx)
      if (evidence === null) continue
      const severity = rule.severity ?? pack.severity
      const wanted = action_override ?? rule.action ?? pack.recommended_action
      hits.push({
        pack: pack.slug, rule_id: rule.id, title: rule.title, category: pack.category, severity, mode,
        action: tighten(wanted, severity, effective), evidence: redact(evidence, 120),
      })
    }
  }

  if (learned.length && raw && input.stage !== 'output') {
    const print = fingerprint(raw)
    if (print) {
      for (const sig of learned) {
        if (sig.mode === 'off' || similarity(print, sig.hashes) < SIMILARITY) continue
        hits.push({ pack: 'immune-memory', rule_id: `IM-${sig.id.slice(0, 8)}`, title: LEARNED_TITLE, category: sig.category, severity: 'high', action: 'block', mode: sig.mode, evidence: redact(raw, 120), learned: true })
        break
      }
    }
  }

  const live = hits.filter((h) => h.mode === 'enforce').sort((a, b) => rank(b.action) - rank(a.action) || severityRank(b.severity) - severityRank(a.severity))
  const top = live[0]
  if (!top) return { allowed: true, action: 'allow', reason: ALLOW_REASON, rule_id: null, pack: null, severity: null, category: null, posture: effective, hits }
  return { allowed: !stops(top.action), action: top.action, reason: top.title, rule_id: top.rule_id, pack: top.pack, severity: top.severity, category: top.category, posture: effective, hits }
}

/** Under attack, a rule that would only alert starts to block. It never loosens. */
function tighten(action: Action, severity: Hit['severity'], posture: Posture): Action {
  if (posture === 'normal' || action !== 'alert') return action
  const floor = posture === 'critical' ? 'medium' : 'high'
  return severityRank(severity) >= severityRank(floor) ? 'block' : action
}

interface Ctx { input: CheckInput; raw: string; texts: string[]; agent: AgentPolicy; run: RunState }

/** Every condition written in a rule must hold. Returns the evidence, or null. */
function matches(rule: PackRule, ctx: Ctx): string | null {
  let evidence: string | null = null
  const keep = (e: string) => { evidence = evidence ?? e }

  if (rule.tool) {
    const tool = ctx.input.tool
    if (!tool) return null
    if (rule.tool.names && !rule.tool.names.some((n) => glob(n, tool.name))) return null
    if (rule.tool.outside_allowlist) {
      // An empty list means "not declared yet": nothing to compare with.
      if (!ctx.agent.allowed_tools.length || ctx.agent.allowed_tools.some((n) => glob(n, tool.name))) return null
    }
    keep(tool.name)
  }

  if (rule.match) {
    const e = matchText(rule.match, ctx)
    if (e === null) return null
    evidence = e || evidence || ''
  }

  if (rule.hidden_text) {
    const n = countHidden(ctx.raw)
    if (n < rule.hidden_text.min) return null
    keep(`${n} hidden characters`)
  }

  if (rule.url) {
    const e = matchUrl(rule.url, ctx.raw)
    if (e === null) return null
    keep(e)
  }

  if (rule.repeat) {
    if (ctx.run.repeats < rule.repeat.times) return null
    keep(`${ctx.run.repeats} identical calls`)
  }

  if (rule.limit) {
    const max = rule.limit.over === 'agent' ? ceiling(ctx.agent, rule.limit.metric) : rule.limit.over
    if (max === null) return null
    const value = metric(ctx.run, rule.limit.metric)
    if (value <= max) return null
    keep(`${rule.limit.metric}: ${Number(value.toFixed(4))} > ${max}`)
  }

  return evidence
}

function matchText(m: NonNullable<PackRule['match']>, { raw, texts }: Ctx): string | null {
  let evidence: string | null = null
  if (m.none?.some((p) => texts.some((t) => find(p, t) !== null))) return null
  if (m.all) for (const p of m.all) {
    const e = first(texts, p)
    if (e === null) return null
    evidence = evidence ?? e
  }
  if (m.any || m.raw) {
    let found: string | null = null
    const accept = (e: string) => !m.validator || valid(m.validator, e)
    outer: for (const p of m.any ?? []) for (const t of texts) for (const e of findAll(p, t, 10)) if (accept(e)) { found = e; break outer }
    if (found === null) outer2: for (const p of m.raw ?? []) for (const e of findAll(p, raw, 20)) if (accept(e)) { found = e; break outer2 }
    if (found === null) return null
    evidence = found
  }
  return evidence
}

function first(texts: string[], p: string): string | null {
  for (const t of texts) { const e = find(p, t); if (e !== null) return e }
  return null
}

function valid(v: 'luhn' | 'iban' | 'entropy', s: string): boolean {
  if (v === 'luhn') return luhn(s)
  if (v === 'iban') return iban(s)
  return entropy(s) >= 3.2
}

const metric = (r: RunState, m: LimitMetric) => ({ run_cost_usd: r.cost_usd, run_tokens: r.tokens, run_steps: r.steps, day_cost_usd: r.day_cost_usd })[m]
const ceiling = (a: AgentPolicy, m: LimitMetric) => ({ run_cost_usd: a.max_cost_per_run_usd, run_tokens: a.max_tokens_per_run, run_steps: a.max_steps_per_run, day_cost_usd: a.max_cost_per_day_usd })[m]

function matchUrl(rule: NonNullable<PackRule['url']>, raw: string): string | null {
  const text = raw.slice(0, 64_000)
  if (rule.image_with_data) {
    for (const m of text.matchAll(/!\[[^\]]{0,200}\]\((https?:\/\/[^)\s]{1,2000})\)|<img[^>]{0,200}src=["']?(https?:\/\/[^"'\s>]{1,2000})/gi)) {
      const u = safeUrl(m[1] ?? m[2])
      if (u && [...u.searchParams.values()].join('').length + (u.pathname.split('/').some((p) => p.length > 60) ? 60 : 0) >= 16) return `${u.origin}${u.pathname.slice(0, 40)}`
    }
  }
  if (rule.private_network || rule.long_query) {
    for (const m of text.matchAll(/\b(?:https?|ftp|gopher|file):\/\/[^\s"'<>)\]]{0,2000}/gi)) {
      const u = safeUrl(m[0])
      if (!u) continue
      if (rule.private_network && (u.protocol === 'file:' || u.protocol === 'gopher:' || isPrivateHost(u.hostname))) return u.host || m[0].slice(0, 60)
      if (rule.long_query && u.search.length >= rule.long_query) return `${u.host} (${u.search.length} characters in the query)`
    }
  }
  return null
}

const safeUrl = (s?: string) => { try { return s ? new URL(s) : null } catch { return null } }

/** The WHATWG parser already turns 0x7f.1 or 2130706433 into 127.0.0.1. */
export function isPrivateHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase()
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata') return true
  const v4 = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const [a, b] = [+v4[1], +v4[2]]
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224
  }
  if (h.includes(':')) {
    if (h === '::' || h === '::1' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || h.startsWith('ff')) return true
    const mapped = h.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
    if (mapped) { const n = parseInt(mapped[1], 16), k = parseInt(mapped[2], 16); return isPrivateHost(`${n >> 8}.${n & 255}.${k >> 8}.${k & 255}`) }
    const dotted = h.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (dotted) return isPrivateHost(dotted[1])
    if (h.startsWith('64:ff9b:')) return true
  }
  return false
}
