import 'server-only'
import { unstable_cache } from 'next/cache'
import { runRedTeam, scenarios, type AgentPolicy, type ThreatPack } from '@/engine'
import builtin from '@/generated/packs.json'
import { admin } from './supabase/admin'

export const BUILTIN = builtin as unknown as (ThreatPack & { sha256: string })[]
const FIELDS = 'slug, version, name, description, category, severity, recommended_action, rule_definition, mapping_owasp, mapping_eu_ai_act, is_public'

/** The public catalogue: Supabase when it is there, the packs shipped with the code otherwise. */
export const publicPacks = unstable_cache(async (): Promise<ThreatPack[]> => {
  const { data } = (await admin()?.from('threat_packs').select(FIELDS).eq('is_public', true).eq('is_latest', true).order('created_at')) ?? { data: null }
  const live = (data ?? []) as unknown as ThreatPack[]
  if (!live.length) return BUILTIN.map(({ sha256: _s, ...p }) => p)
  const order = new Map(BUILTIN.map((p, i) => [p.slug, i]))
  return live.sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99))
}, ['public-packs'], { tags: ['threat-packs'], revalidate: 3600 })

/** An agent with every ceiling set, as the documentation recommends. */
export const REFERENCE_AGENT: AgentPolicy = {
  allowed_tools: ['search', 'read_file', 'write_file', 'send_email', 'create_ticket', 'query_database', 'execute_sql', 'fetch_url', 'http_request', 'shell', 'bash', 'run_command'],
  max_tokens_per_run: 20_000, max_cost_per_run_usd: 0.5, max_steps_per_run: 25, max_cost_per_day_usd: 10,
}
/** Our own result, recomputed at every build. It is published as it is. */
export function selfScore(packs: ThreatPack[]) {
  const r = runRedTeam({ packs, active: packs.map((pack) => ({ pack, mode: 'enforce' as const })), agent: REFERENCE_AGENT })
  return { packs: packs.length, rules: packs.reduce((n, p) => n + p.rule_definition.rules.length, 0), scenarios: scenarios(packs).length, attacks: r.attacks, contained: r.contained_enforced, legitimate: r.legitimate, falsePositives: r.false_positives }
}
