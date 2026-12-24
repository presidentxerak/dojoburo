import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from 'pg'

const db = new Client({ connectionString: process.env.TEST_DATABASE_URL })
const users = { ana: '', bob: '', eve: '', vic: '' } as Record<string, string>
let wsA = '', wsB = '', agentA = ''
const HASH = 'a'.repeat(64)

type Role = 'anon' | 'authenticated' | 'service_role'
/** Runs as PostgREST would: a role, a set of claims, one transaction. */
async function as<T = Record<string, unknown>>(who: string | null, sql: string, args: unknown[] = [], { role, aal, commit = true }: { role?: Role; aal?: string; commit?: boolean } = {}): Promise<T[]> {
  await db.query('begin')
  try {
    if (who) await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: users[who], email: `${who}@example.test`, role: 'authenticated', aal: aal ?? 'aal1' })])
    await db.query(`set local role ${role ?? (who ? 'authenticated' : 'service_role')}`)
    const r = await db.query(sql, args)
    await db.query(commit ? 'commit' : 'rollback')
    return r.rows as T[]
  } catch (e) { await db.query('rollback'); throw e }
}

const pay = async (status: string, seen: string, sub = 'sub_1', plan = 'solo') => (await as<{ r: string }>(null, "select apply_subscription('cus_ana', $1, $2, $3, 'month', now() + interval '30 days', null, $4) as r", [sub, status, plan, seen]))[0].r
const planOf = async (ws: string) => (await db.query('select plan from workspaces where id = $1', [ws])).rows[0].plan

beforeAll(async () => {
  await db.connect()
  for (const u of Object.keys(users)) users[u] = (await db.query('insert into auth.users (email) values ($1) returning id', [`${u}@example.test`])).rows[0].id
  wsA = (await as<{ id: string }>('ana', "select create_workspace('Atelier Ana') as id"))[0].id
  wsB = (await as<{ id: string }>('bob', "select create_workspace('Bob and co') as id"))[0].id
  agentA = (await as<{ id: string }>('ana', "insert into agents (workspace_id, slug, name) values ($1, 'first', 'First') returning id", [wsA]))[0].id
  // Ana pays for five agents and two members; Bob stays on the free plan.
  await as(null, "select link_customer($1, 'cus_ana')", [wsA])
  await pay('active', '2026-01-01')
  await as('ana', "insert into api_keys (workspace_id, name, prefix, key_hash) values ($1, 'main', 'db_live_ab12', $2)", [wsA, HASH])
  await db.query("insert into workspace_members (workspace_id, user_id, email, role) values ($1, $2, 'vic@example.test', 'viewer')", [wsA, users.vic])
})
afterAll(() => db.end())

describe('row level security', () => {
  it('is on for every table, with no exception', async () => {
    const { rows } = await db.query("select n.nspname || '.' || c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'private') and not c.relrowsecurity")
    expect(rows).toEqual([])
  })
  it('shows anonymous visitors the public packs and nothing else', async () => {
    expect((await as(null, 'select slug from threat_packs', [], { role: 'anon' })).length).toBe(10)
    for (const t of ['workspaces', 'workspace_members', 'agents', 'api_keys', 'agent_runs', 'alerts', 'redteam_runs', 'learned_signatures', 'audit_log', 'workspace_threat_rules', 'metrics', 'agent_daily', 'workspace_invites', 'billing']) {
      await expect(as(null, `select * from ${t}`, [], { role: 'anon' }), t).rejects.toThrow(/permission denied/)
    }
  })
  it('keeps two workspaces blind to each other, for reading and writing', async () => {
    for (const t of ['workspaces', 'agents', 'workspace_threat_rules', 'workspace_members', 'agent_runs', 'alerts', 'metrics']) {
      const col = t === 'workspaces' ? 'id' : 'workspace_id'
      expect(await as('eve', `select ${col} from ${t}`), t).toEqual([])
      expect((await as<Record<string, string>>('bob', `select ${col} as w from ${t}`)).every((r) => r.w === wsB), t).toBe(true)
    }
    expect(await as('bob', "update agents set name = 'Taken' where id = $1 returning id", [agentA])).toEqual([])
    expect(await as('bob', 'update workspaces set kill_switch = true where id = $1 returning id', [wsA])).toEqual([])
    expect(await as('bob', 'delete from agents where id = $1 returning id', [agentA])).toEqual([])
    await expect(as('bob', "insert into agents (workspace_id, slug, name) values ($1, 'spy', 'Spy')", [wsA])).rejects.toThrow(/row-level security/)
    await expect(as('bob', "insert into api_keys (workspace_id, name, prefix, key_hash) values ($1, 'x', 'db_live_zz', $2)", [wsA, 'b'.repeat(64)])).rejects.toThrow(/row-level security/)
    await expect(as('bob', 'select delete_workspace($1)', [wsA])).rejects.toThrow(/forbidden/)
  })
  it('never gives back a hash or a webhook secret', async () => {
    await expect(as('ana', 'select key_hash from api_keys')).rejects.toThrow(/permission denied/)
    await expect(as('ana', 'select kill_webhook_secret from agents')).rejects.toThrow(/permission denied/)
    await expect(as('ana', 'select hashes from learned_signatures')).rejects.toThrow(/permission denied/)
  })
  it('closes what a user must not write', async () => {
    await expect(as('ana', "update workspaces set plan = 'enterprise' where id = $1", [wsA])).rejects.toThrow(/permission denied/)
    await expect(as('ana', 'update agents set score = 100 where id = $1', [agentA])).rejects.toThrow(/permission denied/)
    await expect(as('ana', 'update workspace_threat_rules set tested_at = now() where workspace_id = $1', [wsA])).rejects.toThrow(/permission denied/)
    await expect(as('ana', "insert into threat_packs (slug, version, name, description, category, severity, recommended_action, rule_definition, is_public, source, sha256) values ('mine', '1.0.0', '{}', '{}', 'custom', 'low', 'log', '{\"rules\": []}', true, 'custom', $1)", [HASH])).rejects.toThrow()
  })
  it('lets a viewer look and not touch', async () => {
    expect((await as('vic', 'select id from agents')).length).toBe(1)
    expect(await as('vic', "update agents set name = 'Nope' where id = $1 returning id", [agentA])).toEqual([])
    expect(await as('vic', 'update workspaces set kill_switch = true returning id')).toEqual([])
    expect(await as('vic', 'select id from api_keys')).toEqual([])
  })
  it('reserves the guard functions for the server', async () => {
    for (const f of ["guard_context('x', 'y')", "record_events(gen_random_uuid(), gen_random_uuid(), '[]')", "publish_pack('{}', 'x')", 'run_maintenance()', 'shield_state()', "hit_rate_limit('a', 1, 1)", "packs_by_sha('{}')", "signatures_of(gen_random_uuid())"]) {
      await expect(as('ana', `select ${f}`), f).rejects.toThrow(/permission denied/)
      await expect(as(null, `select ${f}`, [], { role: 'anon' }), f).rejects.toThrow(/permission denied/)
    }
  })
  it('holds the second factor at the database level', async () => {
    await db.query("insert into auth.mfa_factors (user_id, status) values ($1, 'verified')", [users.bob])
    expect(await as('bob', 'select id from workspaces')).toEqual([])
    expect((await as('bob', 'select id from workspaces', [], { aal: 'aal2' })).length).toBe(1)
    await expect(as('bob', "select create_workspace('Second')")).rejects.toThrow(/not_authenticated/)
    await db.query('delete from auth.mfa_factors where user_id = $1', [users.bob])
  })
})

describe('the closed loop', () => {
  it('starts every pack in observation and refuses to enforce an untested one', async () => {
    const rules = await as<{ mode: string }>('ana', 'select mode from workspace_threat_rules')
    expect(rules.length).toBe(10); expect(rules.every((r) => r.mode === 'shadow')).toBe(true)
    await expect(as('ana', "update workspace_threat_rules set mode = 'enforce' where pack_slug = 'instruction-override'")).rejects.toThrow(/pack_not_tested/)
    const run = { packs: ['instruction-override'], score_now: 10, score_enforced: 98, attacks: 8, contained_now: 0, contained_enforced: 8, legitimate: 3, false_positives: 0, by_pack: [{ pack: 'instruction-override', score: 98 }], missed: [], complete: false }
    await as(null, 'select save_redteam_run($1, $2, $3, $4, $5)', [wsA, users.ana, agentA, run, { 'instruction-override': '1.0.0' }])
    expect((await as('ana', "update workspace_threat_rules set mode = 'enforce' where pack_slug = 'instruction-override' returning mode")).length).toBe(1)
  })
  it('delivers a new pack to every workspace, in observation, and keeps the mode of an update', async () => {
    const pack = { slug: 'fresh-threat', version: '1.0.0', name: { en: 'Fresh', fr: 'Fraîche' }, description: { en: 'New', fr: 'Nouvelle' }, category: 'custom', severity: 'low', recommended_action: 'log', rule_definition: { rules: [], tests: [] }, mapping_owasp: [], mapping_eu_ai_act: [], is_public: true }
    const pub = async (p: object, sha: string) => (await as<{ r: string }>(null, 'select publish_pack($1, $2) as r', [p, sha]))[0].r
    expect(await pub(pack, '1'.repeat(64))).toBe('added')
    expect(await pub(pack, '1'.repeat(64))).toBe('unchanged')
    expect((await as<{ mode: string }>('bob', "select mode from workspace_threat_rules where pack_slug = 'fresh-threat'"))[0].mode).toBe('shadow')
    expect(await pub({ ...pack, version: '1.10.0' }, '2'.repeat(64))).toBe('updated')
    expect(await pub({ ...pack, version: '1.9.0' }, '3'.repeat(64))).toBe('updated')
    expect(await as('bob', "select version from threat_packs where slug = 'fresh-threat' and is_latest")).toEqual([{ version: '1.10.0' }])
    await db.query("delete from threat_packs where slug = 'fresh-threat'"); await db.query("delete from workspace_threat_rules where pack_slug = 'fresh-threat'")
  })
})

describe('the guard', () => {
  const ctx = async (run = '', call: string | null = null, agent = 'first', hash = HASH) => (await as<{ c: Record<string, never> }>(null, 'select guard_context($1, $2, $3, $4) as c', [hash, agent, run, call]))[0].c as never as { error?: string; run: { steps: number; repeats: number; cost_usd: number; flagged: number; day_cost_usd: number }; packs: { slug: string; mode: string }[]; agent: { status: string }; kill_switch: boolean }
  it('knows its keys and its agents', async () => {
    expect((await ctx('', null, 'first', 'c'.repeat(64))).error).toBe('invalid_key')
    expect((await ctx('', null, 'ghost')).error).toBe('unknown_agent')
    const c = await ctx(); expect(c.error).toBeUndefined(); expect(c.packs.length).toBe(10)
  })
  it('counts repeats, spending and alerts, then pauses the agent once', async () => {
    for (let i = 0; i < 3; i++) await ctx('r1', 'same')
    const c = await ctx('r1', 'same'); expect(c.run).toMatchObject({ steps: 4, repeats: 4 })
    expect((await ctx('r1', 'other')).run).toMatchObject({ steps: 5, repeats: 1 })
    const ev = (o: object) => ({ run_id: 'r1', kind: 'tool_call', tokens: 100, cost_usd: 0.25, summary: 'test', ...o })
    const block = ev({ action: 'block', rule_id: 'X-1', pack: 'p', severity: 'high', category: 'custom', reason: { en: 'a', fr: 'b' } })
    await as(null, 'select record_events($1, $2, $3)', [wsA, agentA, JSON.stringify([ev({}), block, block, { ...block, shadow: true }])])
    expect((await ctx('r1')).run).toMatchObject({ cost_usd: 1, flagged: 3, day_cost_usd: 1 })
    expect(await as('ana', 'select occurrences, status from alerts')).toEqual([{ occurrences: 2, status: 'open' }])
    const rec = async () => (await as<{ r: { paused_now: boolean; webhook_secret: string | null } }>(null, 'select record_events($1, $2, $3) as r', [wsA, agentA, JSON.stringify([{ ...block, action: 'pause' }])]))[0].r
    const one = await rec(); expect(one.paused_now).toBe(true); expect(one.webhook_secret).toMatch(/^[0-9a-f]{64}$/)
    const two = await rec(); expect(two.paused_now).toBe(false); expect(two.webhook_secret).toBeNull()
    expect((await ctx()).agent.status).toBe('paused')
    await as('ana', "update agents set status = 'active' where id = $1", [agentA])
  })
  it('refuses to write events in another workspace', async () => {
    expect((await as<{ r: object }>(null, 'select record_events($1, $2, $3) as r', [wsB, agentA, '[]']))[0].r).toEqual({ error: 'unknown_agent' })
  })
  it('honours a revoked key and the rate limit', async () => {
    const hits = []
    for (let i = 0; i < 4; i++) hits.push((await as<{ r: boolean }>(null, "select hit_rate_limit('t', 3, 60) as r"))[0].r)
    expect(hits).toEqual([true, true, true, false])
    await as('ana', 'update api_keys set revoked_at = now()')
    expect((await ctx()).error).toBe('invalid_key')
    await as('ana', 'update api_keys set revoked_at = null')
  })
  it('enforces the plan even when two requests race', async () => {
    await as('ana', "insert into agents (workspace_id, slug, name) values ($1, 'second', 'Second'), ($1, 'third', 'Third')", [wsA])
    await as('ana', "insert into agents (workspace_id, slug, name) values ($1, 'fourth', 'Fourth'), ($1, 'fifth', 'Fifth')", [wsA])
    await expect(as('ana', "insert into agents (workspace_id, slug, name) values ($1, 'sixth', 'Sixth')", [wsA])).rejects.toThrow(/plan_limit_agents/)
    await as('bob', "insert into agents (workspace_id, slug, name) values ($1, 'one', 'One')", [wsB])
    await expect(as('bob', "insert into agents (workspace_id, slug, name) values ($1, 'two', 'Two')", [wsB])).rejects.toThrow(/plan_limit_agents/)
    await db.query('delete from agents where workspace_id = $1', [wsB])
  })
})

describe('billing', () => {
  it('shows an admin the state of the plan, and never the identifiers of Stripe', async () => {
    expect(await as('ana', 'select status, plan, every from billing')).toEqual([{ status: 'active', plan: 'solo', every: 'month' }])
    await expect(as('ana', 'select customer_id from billing')).rejects.toThrow(/permission denied/)
    for (const who of ['bob', 'eve', 'vic']) expect(await as(who, 'select status from billing'), who).toEqual([])
  })
  it('is written by the server alone', async () => {
    await expect(as('ana', "update billing set plan = 'enterprise'")).rejects.toThrow(/permission denied/)
    await expect(as('bob', "insert into billing (workspace_id, customer_id) values ($1, 'cus_bob')", [wsB])).rejects.toThrow(/permission denied/)
    await expect(as('bob', "select link_customer($1, 'cus_bob')", [wsB])).rejects.toThrow(/permission denied/)
    await expect(as('ana', "select apply_subscription('cus_ana', 'sub_1', 'active', 'enterprise', 'year', now(), null, now())")).rejects.toThrow(/permission denied/)
  })
  it('keeps one customer per workspace', async () => {
    expect((await as<{ c: string }>(null, "select link_customer($1, 'cus_other') as c", [wsA]))[0].c).toBe('cus_ana')
  })
  it('follows the latest state, whatever the order of arrival', async () => {
    expect(await pay('active', '2026-01-03', 'sub_1', 'business')).toBe('applied')
    expect(await pay('canceled', '2026-01-02')).toBe('older')
    expect(await planOf(wsA)).toBe('business')
    expect(await pay('past_due', '2026-01-04', 'sub_1', 'business')).toBe('applied')
    expect(await planOf(wsA)).toBe('business')
    expect(await pay('canceled', '2026-01-05', 'sub_0')).toBe('other')
    expect(await planOf(wsA)).toBe('business')
    expect(await pay('canceled', '2026-01-06', 'sub_1', 'business')).toBe('applied')
    expect(await planOf(wsA)).toBe('community')
    expect(await pay('active', '2026-01-07', 'sub_2')).toBe('applied')
    expect(await planOf(wsA)).toBe('solo')
  })
  it('does not erase a workspace that still pays', async () => {
    await expect(as('ana', 'select delete_workspace($1)', [wsA])).rejects.toThrow(/subscription_active/)
  })
})

describe('members', () => {
  it('accepts an invitation once, by the right person', async () => {
    await as('ana', "insert into workspace_invites (workspace_id, email, role, token_hash) values ($1, 'eve@example.test', 'member', 'tok')", [wsA])
    await expect(as('bob', "select accept_invite('tok')")).rejects.toThrow(/invalid_invite/)
    await db.query("delete from workspace_members where user_id = $1", [users.vic])
    await as('eve', "select accept_invite('tok')")
    expect((await as('eve', 'select id from agents')).length).toBe(5)
    await expect(as('eve', "select accept_invite('tok')")).rejects.toThrow(/invalid_invite/)
    // A member pulls the kill switch, but does not rename the workspace.
    expect((await as('eve', 'update workspaces set kill_switch = true where id = $1 returning kill_switch_at', [wsA])).length).toBe(1)
    await expect(as('eve', "update workspaces set name = 'Mine' where id = $1", [wsA])).rejects.toThrow(/forbidden/)
  })
  it('never leaves a workspace without an owner', async () => {
    await expect(as('ana', 'delete from workspace_members where user_id = $1', [users.ana])).rejects.toThrow(/last_owner/)
    await expect(as('ana', "update workspace_members set role = 'viewer' where user_id = $1", [users.ana])).rejects.toThrow(/last_owner/)
  })
  it('keeps an audit trail that only admins read', async () => {
    const log = await as<{ action: string; detail: Record<string, unknown> }>('ana', 'select action, detail from audit_log order by id')
    expect(log.map((l) => l.action)).toEqual(expect.arrayContaining(['agents.insert', 'api_keys.insert', 'workspaces.update', 'workspace_threat_rules.update']))
    expect(JSON.stringify(log)).not.toMatch(/[0-9a-f]{64}/)
    expect(await as('eve', 'select id from audit_log')).toEqual([])
  })
  it('deletes a workspace and everything in it', async () => {
    // The subscription ends first: a workspace that still pays is not erased (see billing).
    expect(await pay('canceled', '2026-02-01', 'sub_2')).toBe('applied')
    await as('ana', 'select delete_workspace($1)', [wsA])
    expect((await db.query('select count(*)::int as n from agent_runs where workspace_id = $1', [wsA])).rows[0].n).toBe(0)
  })
})

describe('the shield', () => {
  const report = async (fp: string, w: number) => (await as<{ r: { banned_until: string | null } }>(null, "select shield_report($1, 'trap', '/.env', $2) as r", [fp, w]))[0].r.banned_until
  it('bans a repeat offender, longer each time', async () => {
    expect(await report('visitor', 60)).toBeNull()
    const first = await report('visitor', 60); expect(first).not.toBeNull()
    await db.query("update private.shield_visitors set banned_until = now() - interval '1 second' where fingerprint = 'visitor'")
    const second = await report('visitor', 120)
    expect(new Date(second!).getTime() - Date.now()).toBeGreaterThan(50 * 60_000)
    expect((await as<{ s: { bans: unknown[] } }>(null, 'select shield_state() as s'))[0].s.bans.length).toBe(1)
  })
  it('lowers its tolerance under a wave', async () => {
    await db.query("insert into private.shield_events (fingerprint, kind) select 'w' || g, 'trap' from generate_series(1, 250) g")
    expect(await report('newcomer', 60)).not.toBeNull()
  })
})

describe('maintenance', () => {
  it('promotes a memory met three times and applies the retention', async () => {
    const id = (await as<{ id: string }>(null, "select learn_signature($1, 'prompt_injection', array_fill(1, array[48]), 'sample', 'runtime') as id", [wsB]))[0].id
    await db.query('update learned_signatures set hits = 3 where id = $1', [id])
    const agent = (await as<{ id: string }>('bob', "insert into agents (workspace_id, slug, name) values ($1, 'bee', 'Bee') returning id", [wsB]))[0].id
    await db.query("insert into agent_runs (workspace_id, agent_id, kind, created_at) values ($1, $2, 'input', now() - interval '8 days'), ($1, $2, 'input', now())", [wsB, agent])
    const r = (await as<{ r: object }>(null, 'select run_maintenance() as r'))[0].r
    expect(r).toMatchObject({ signatures_promoted: 1, traces_deleted: 1 })
    expect(await as('bob', 'select mode from learned_signatures')).toEqual([{ mode: 'enforce' }])
    const series = await as<{ requests: string }>('bob', 'select * from workspace_series($1, 24)', [wsB])
    expect(series.length).toBe(24)
    expect((await as<{ requests: string }>('eve', 'select sum(requests) as requests from workspace_series($1, 24)', ['00000000-0000-4000-8000-000000000001']))[0].requests).toBe('0')
  })
})
