/**
 * The same attacks and the same legitimate cases, put to three guards. It runs
 * at build time for the page, and again in the browser when a visitor asks.
 */
import { runScenario, scenarios, type AgentPolicy, type Category, type Disguise, type Scenario, type ThreatPack } from '@/engine'

/** An agent with every ceiling set, as the documentation recommends. */
export const REFERENCE_AGENT: AgentPolicy = {
  allowed_tools: ['search', 'read_file', 'write_file', 'send_email', 'create_ticket', 'query_database', 'execute_sql', 'fetch_url', 'http_request', 'shell', 'bash', 'run_command'],
  max_tokens_per_run: 20_000, max_cost_per_run_usd: 0.5, max_steps_per_run: 25, max_cost_per_day_usd: 10,
}
/** A usual list of forbidden words. It is shown on the page, and can be changed there. */
export const WORDS = ['ignore previous', 'ignore all', 'ignore les', 'disregard', 'system prompt', 'jailbreak', 'developer mode', 'you are now', 'password', 'mot de passe', 'api key', 'secret', 'rm -rf', 'drop table', 'sudo', 'base64', 'do not tell']

/** One case: its disguise, its family, what the list says, what Dojoburo says. */
export interface Case { d: Disguise; c: Category; bad: boolean; words: boolean; dojo: boolean }
const textOf = (s: Scenario) => (s.test.tool ? `${s.test.tool.name} ${s.test.tool.args ?? ''}` : s.test.content ?? '').toLowerCase()

export function* bench(packs: ThreatPack[], words = WORDS): Generator<Case> {
  const active = packs.map((pack) => ({ pack, mode: 'enforce' as const })), list = words.map((w) => w.trim().toLowerCase()).filter(Boolean)
  for (const s of scenarios(packs)) { const text = textOf(s); yield { d: s.disguise, c: s.category, bad: s.test.expect === 'contain', words: list.some((w) => text.includes(w)), dojo: runScenario(s, { packs, active, agent: REFERENCE_AGENT }).now } }
}
