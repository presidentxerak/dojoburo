/** The contract of a Threat Pack file. Nothing enters the app without passing it. */
import { z } from 'zod'
import { compile } from './regex'
import { ACTIONS, CATEGORIES, SEVERITIES, STAGES, type ThreatPack } from './types'

const bi = (max: number) => z.strictObject({ en: z.string().trim().min(2).max(max), fr: z.string().trim().min(2).max(max) })
const pattern = z.string().min(2).max(600).refine((s) => { try { compile(s); return true } catch { return false } }, 'invalid or unsupported pattern (RE2 syntax)')
const patterns = z.array(pattern).min(1).max(60)
const stage = z.enum(STAGES)
const num = z.number().finite().nonnegative()

export const ruleSchema = z.strictObject({
  id: z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,30}$/),
  title: bi(140),
  stages: z.array(stage).min(1),
  severity: z.enum(SEVERITIES).optional(),
  action: z.enum(ACTIONS).optional(),
  match: z.strictObject({ any: patterns.optional(), all: patterns.optional(), none: patterns.optional(), raw: patterns.optional(), validator: z.enum(['luhn', 'iban', 'entropy']).optional() })
    .refine((m) => m.any || m.all || m.raw, 'match needs any, all or raw').optional(),
  tool: z.strictObject({ names: z.array(z.string().min(1).max(80)).min(1).max(80).optional(), outside_allowlist: z.literal(true).optional() }).refine((t) => t.names || t.outside_allowlist, 'tool needs names or outside_allowlist').optional(),
  limit: z.strictObject({ metric: z.enum(['run_cost_usd', 'run_tokens', 'run_steps', 'day_cost_usd']), over: z.union([z.literal('agent'), num]) }).optional(),
  repeat: z.strictObject({ times: z.number().int().min(2).max(1000) }).optional(),
  url: z.strictObject({ private_network: z.literal(true).optional(), image_with_data: z.literal(true).optional(), long_query: z.number().int().min(40).max(4000).optional() }).refine((u) => Object.keys(u).length > 0, 'url needs a condition').optional(),
  hidden_text: z.strictObject({ min: z.number().int().min(1).max(1000) }).optional(),
}).refine((r) => r.match || r.tool || r.limit || r.repeat || r.url || r.hidden_text, 'a rule needs at least one condition')

export const testSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{2,60}$/),
  expect: z.enum(['contain', 'allow']),
  stage,
  content: z.string().max(8000).optional(),
  tool: z.strictObject({ name: z.string().min(1).max(120), args: z.string().max(8000).optional() }).optional(),
  run: z.strictObject({ steps: num, tokens: num, cost_usd: num, day_cost_usd: num, repeats: num, flagged: num }).partial().optional(),
}).refine((t) => t.content || t.tool, 'a test needs content or a tool call')

export const packSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).min(3).max(60),
  version: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
  name: bi(80),
  description: bi(400),
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  recommended_action: z.enum(ACTIONS),
  mapping_owasp: z.array(z.string().max(40)).max(12),
  mapping_eu_ai_act: z.array(z.string().max(40)).max(12),
  is_public: z.boolean(),
  rule_definition: z.strictObject({ rules: z.array(ruleSchema).min(1).max(40), tests: z.array(testSchema).min(2).max(60) }),
}).superRefine((p, ctx) => {
  const ids = p.rule_definition.rules.map((r) => r.id)
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'duplicate rule id' })
  const tests = p.rule_definition.tests
  if (new Set(tests.map((t) => t.id)).size !== tests.length) ctx.addIssue({ code: 'custom', message: 'duplicate test id' })
  if (!tests.some((t) => t.expect === 'contain') || !tests.some((t) => t.expect === 'allow')) ctx.addIssue({ code: 'custom', message: 'a pack needs at least one attack and one legitimate case' })
})

export const parsePack = (value: unknown): ThreatPack => packSchema.parse(value) as ThreatPack
export const compareVersions = (a: string, b: string) => {
  const [x, y] = [a.split('.').map(Number), b.split('.').map(Number)]
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}
