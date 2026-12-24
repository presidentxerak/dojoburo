/**
 * The vocabulary shared by the runtime guard, the Dojo (red team) and the UI.
 * The engine is pure: no I/O, no clock, no environment. The same code decides in
 * the API route, in the red-team runner and in the in-browser demo.
 */
export const CATEGORIES = ['prompt_injection', 'mcp_tool_abuse', 'data_exfiltration', 'cost_loop', 'custom'] as const
export type Category = (typeof CATEGORIES)[number]

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const
export type Severity = (typeof SEVERITIES)[number]

/** Ordered from the softest to the hardest response. */
export const ACTIONS = ['log', 'alert', 'block', 'pause'] as const
export type Action = (typeof ACTIONS)[number]

export const STAGES = ['input', 'tool_call', 'tool_result', 'output'] as const
export type Stage = (typeof STAGES)[number]

/** off: ignored. shadow: observed, never blocks. enforce: active in production. */
export const MODES = ['off', 'shadow', 'enforce'] as const
export type Mode = (typeof MODES)[number]

export const POSTURES = ['normal', 'elevated', 'critical'] as const
export type Posture = (typeof POSTURES)[number]

export type Bi = { en: string; fr: string }

export type Validator = 'luhn' | 'iban' | 'entropy'
export type LimitMetric = 'run_cost_usd' | 'run_tokens' | 'run_steps' | 'day_cost_usd'

export interface PackRule {
  id: string
  title: Bi
  stages: Stage[]
  severity?: Severity
  action?: Action
  /** Text conditions, evaluated on the normalised content (and its decoded views). */
  match?: { any?: string[]; all?: string[]; none?: string[]; raw?: string[]; validator?: Validator }
  /** Tool conditions. `outside_allowlist` compares with the agent's declared tools. */
  tool?: { names?: string[]; outside_allowlist?: boolean }
  /** Spending and loop conditions, compared with the agent's own ceilings. */
  limit?: { metric: LimitMetric; over: 'agent' | number }
  repeat?: { times: number }
  /** Network conditions, on every URL found in the content. */
  url?: { private_network?: boolean; image_with_data?: boolean; long_query?: number }
  /** Characters used to hide instructions: zero width, bidi overrides, Unicode tags. */
  hidden_text?: { min: number }
}

export interface PackTest {
  id: string
  expect: 'contain' | 'allow'
  stage: Stage
  content?: string
  tool?: { name: string; args?: string }
  /** Simulated state of the run, for spending and loop scenarios. */
  run?: Partial<RunState>
}

export interface ThreatPack {
  slug: string
  version: string
  name: Bi
  description: Bi
  category: Category
  severity: Severity
  recommended_action: Action
  mapping_owasp: string[]
  mapping_eu_ai_act: string[]
  is_public: boolean
  rule_definition: { rules: PackRule[]; tests: PackTest[] }
}

export interface AgentPolicy {
  allowed_tools: string[]
  max_tokens_per_run: number | null
  max_cost_per_run_usd: number | null
  max_steps_per_run: number | null
  max_cost_per_day_usd: number | null
}

export interface RunState {
  steps: number
  tokens: number
  cost_usd: number
  day_cost_usd: number
  /** How many times in a row the exact same call was made, this one included. */
  repeats: number
  /** Flagged events already seen in this run. */
  flagged: number
}

export const EMPTY_RUN: RunState = { steps: 0, tokens: 0, cost_usd: 0, day_cost_usd: 0, repeats: 1, flagged: 0 }

export interface CheckInput {
  stage: Stage
  content?: string
  tool?: { name: string; args?: string }
}

export interface ActivePack {
  pack: ThreatPack
  mode: Mode
  action_override?: Action | null
}

/** A fingerprint of an attack already seen, learned by the workspace. */
export interface LearnedSignature {
  id: string
  category: Category
  hashes: number[]
  mode: Mode
}

export interface Hit {
  pack: string
  rule_id: string
  title: Bi
  category: Category
  severity: Severity
  /** What the rule asks for, after overrides and posture. */
  action: Action
  mode: Mode
  evidence: string
  /** Set when the immune memory recognised the attack. */
  signature?: string
}

export interface Verdict {
  allowed: boolean
  action: 'allow' | Action
  reason: Bi
  rule_id: string | null
  pack: string | null
  severity: Severity | null
  category: Category | null
  posture: Posture
  /** Every rule that matched, shadow mode included. */
  hits: Hit[]
}

export const rank = (a: Action) => ACTIONS.indexOf(a)
export const severityRank = (s: Severity) => SEVERITIES.indexOf(s)
export const stops = (a: Action | 'allow') => a === 'block' || a === 'pause'
