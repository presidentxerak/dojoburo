/**
 * A tiny stand-in for Supabase, for tests only: it speaks the parts of the Auth
 * and REST APIs that this app uses, on top of a real Postgres. Requests run with
 * the caller's role and claims, so the real RLS policies decide. Realtime is
 * absent on purpose: the dashboard must keep working without it.
 */
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import pg from 'pg'

const PORT = Number(process.env.LITE_PORT ?? 54321)
const SECRET = 'local-test-secret-local-test-secret'
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 8 })
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const sign = (claims) => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`; return `${h}.${createHmac('sha256', SECRET).update(h).digest('base64url')}` }
const read = (jwt) => { const [h, p, s] = String(jwt).split('.'); if (!s || createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url') !== s) return null; const c = JSON.parse(Buffer.from(p, 'base64url')); return c.exp > Date.now() / 1000 ? c : null }
export const ANON = sign({ role: 'anon', exp: 4e9 }), SERVICE = sign({ role: 'service_role', exp: 4e9 })
if (process.argv.includes('--keys')) { console.log(JSON.stringify({ ANON, SERVICE })); process.exit(0) }

const refresh = new Map(), codes = new Map()
/** The "mailbox": the last link sent to each address, read by the test. */
const mail = new Map(), refuse = new Set()
const totp = (secret, t = Date.now()) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const h = createHmac('sha1', Buffer.from(secret, 'utf8')).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0') }

async function userOf(id) {
  const { rows: [u] } = await pool.query('select id, email, created_at from auth.users where id = $1', [id])
  const { rows: f } = await pool.query('select id, status, factor_type, friendly_name, created_at, updated_at from auth.mfa_factors where user_id = $1', [id])
  return u && { ...u, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: f }
}
async function sessionFor(id, aal = 'aal1') {
  const user = await userOf(id), exp = Math.floor(Date.now() / 1000) + 3600, rt = randomBytes(12).toString('hex')
  refresh.set(rt, { id, aal })
  return { access_token: sign({ sub: id, email: user.email, role: 'authenticated', aal, exp, amr: [{ method: aal === 'aal2' ? 'totp' : 'otp', timestamp: exp - 3600 }], session_id: randomUUID() }), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: rt, user }
}
const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Object.assign(new Error('bad identifier'), { status: 400 }); return `"${s}"` }
const literal = (v) => (v === 'null' ? null : v)

function where(q, params) {
  const one = (col, expr) => {
    const neg = expr.startsWith('not.'); const [op, ...rest] = (neg ? expr.slice(4) : expr).split('.'); const v = rest.join('.')
    const c = ident(col)
    const sql = op === 'is' ? `${c} is ${v === 'null' ? 'null' : v === 'true' ? 'true' : 'false'}` : op === 'in' ? (params.push(v.slice(1, -1).split(',').map((x) => x.replace(/^"|"$/g, ''))), `${c}::text = any($${params.length})`)
      : (params.push(literal(v)), `${c} ${{ eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[op]} $${params.length}`)
    return neg ? `not (${sql})` : sql
  }
  const out = []
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) continue
    if (k === 'or') out.push(`(${v.slice(1, -1).split(',').map((p) => { const [c, ...r] = p.split('.'); return one(c, r.join('.')) }).join(' or ')})`)
    else out.push(one(k, v))
  }
  return out.length ? ` where ${out.join(' and ')}` : ''
}
/** "a, b, rel(c, d)": the only embedded relation used is workspace_members → workspaces. */
function columns(select) {
  const list = (select ?? '*').replace(/\s/g, '')
  if (list === '*') return '*'
  return list.replace(/workspaces\(([^)]*)\)/, 'WORKSPACES').split(',').map((c) => (c === 'WORKSPACES' ? "(select jsonb_build_object('id', w.id, 'name', w.name) from public.workspaces w where w.id = workspace_id) as workspaces" : ident(c))).join(', ')
}

async function rest(req, url, body, claims) {
  const db = await pool.connect()
  try {
    await db.query('begin')
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)])
    await db.query(`set local role ${ident(claims.role)}`)
    const path = url.pathname.replace('/rest/v1/', ''), q = [...url.searchParams], params = []
    let rows, scalar = false, count
    if (path.startsWith('rpc/')) {
      const fn = path.slice(4), args = body ?? {}
      const { rows: [f] } = await db.query('select proretset, prorettype::regtype::text as t from pg_proc where proname = $1 limit 1', [fn])
      const call = `public.${ident(fn)}(${Object.entries(args).map(([k, v]) => { params.push(v !== null && typeof v === 'object' && !(Array.isArray(v) && v.every((x) => typeof x !== 'object')) ? JSON.stringify(v) : v); return `${ident(k)} => $${params.length}` }).join(', ')})`
      if (f?.proretset) rows = (await db.query(`select to_jsonb(r) as r from ${call} r`, params)).rows.map((x) => x.r)
      else { rows = (await db.query(`select to_jsonb(${call}) as r`, params)).rows[0]?.r; scalar = true }
    } else {
      const table = `public.${ident(path)}`, ret = (req.headers.prefer ?? '').includes('return=representation')
      const back = ret ? ` returning ${columns(url.searchParams.get('select'))}` : ''
      if (req.method === 'GET' || req.method === 'HEAD') {
        const w = where(q, params)
        if ((req.headers.prefer ?? '').includes('count=exact')) count = Number((await db.query(`select count(*) as n from (select ${columns(url.searchParams.get('select'))} from ${table}${w}) x`, params)).rows[0].n)
        const order = url.searchParams.get('order'), limit = Number(url.searchParams.get('limit') ?? 1000)
        rows = req.method === 'HEAD' ? [] : (await db.query(`select to_jsonb(r) as r from (select ${columns(url.searchParams.get('select'))} from ${table}${w}${order ? ` order by ${order.split(',').map((o) => { const [c, d] = o.split('.'); return `${ident(c)} ${d === 'desc' ? 'desc' : 'asc'}` }).join(', ')}` : ''} limit ${limit}) r`, params)).rows.map((x) => x.r)
      } else if (req.method === 'POST') {
        const list = Array.isArray(body) ? body : [body], cols = Object.keys(list[0])
        const values = list.map((o) => `(${cols.map((c) => { const v = o[c]; params.push(v !== null && typeof v === 'object' && !(Array.isArray(v) && v.every((x) => typeof x === 'string')) ? JSON.stringify(v) : v); return `$${params.length}` }).join(', ')})`).join(', ')
        const r = (await db.query(`insert into ${table} (${cols.map(ident).join(', ')}) values ${values}${back}`, params)).rows
        rows = JSON.parse(JSON.stringify(r))
      } else if (req.method === 'PATCH') {
        const set = Object.entries(body).map(([c, v]) => { params.push(v); return `${ident(c)} = $${params.length}` }).join(', ')
        rows = (await db.query(`update ${table} set ${set}${where(q, params)}${back}`, params)).rows
      } else rows = (await db.query(`delete from ${table}${where(q, params)}${back}`, params)).rows
    }
    await db.query('commit')
    const single = (req.headers.accept ?? '').includes('vnd.pgrst.object')
    if (single && !scalar && rows.length !== 1) return { status: 406, body: { code: 'PGRST116', message: `${rows.length} rows` } }
    return { status: req.method === 'POST' && !path.startsWith('rpc/') ? 201 : 200, body: single && !scalar ? rows[0] : rows ?? null, headers: count === undefined ? {} : { 'content-range': `0-0/${count}` } }
  } catch (e) {
    await db.query('rollback').catch(() => {})
    return { status: e.code === '42501' ? 403 : e.code === '23505' ? 409 : e.status ?? 400, body: { code: e.code ?? 'X', message: e.message, details: null, hint: null } }
  } finally { db.release() }
}

async function auth(req, url, body, claims) {
  const path = url.pathname.replace('/auth/v1', '')
  const bad = (status, code, msg = code) => ({ status, body: { code: status, error_code: code, msg } })
  const upsert = async (email) => (await pool.query('insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id', [email])).rows[0].id
  if (path === '/otp') { const code = randomUUID(); codes.set(code, { id: await upsert(body.email), challenge: body.code_challenge }); mail.set(body.email, `${url.searchParams.get('redirect_to')}&code=${code}`); return { status: 200, body: {} } }
  if (path === '/authorize') { // The provider's own page is skipped: it says yes, or no.
    const p = url.searchParams.get('provider'), back = url.searchParams.get('redirect_to')
    if (refuse.delete(p)) return { status: 302, body: null, headers: { location: `${back}&error=access_denied&error_description=The+user+denied+access` } }
    const code = randomUUID(); codes.set(code, { id: await upsert(`${p}@example.test`), challenge: url.searchParams.get('code_challenge') }); return { status: 302, body: null, headers: { location: `${back}&code=${code}` } }
  }
  if (path === '/token') {
    const g = url.searchParams.get('grant_type')
    if (g === 'pkce') { const c = codes.get(body.auth_code); codes.delete(body.auth_code); if (!c || createHash('sha256').update(body.code_verifier).digest('base64url') !== c.challenge) return bad(400, 'bad_code_verifier'); return { status: 200, body: await sessionFor(c.id) } }
    if (g === 'password') { const { rows: [u] } = await pool.query('select id, encrypted_password from auth.users where email = $1', [body.email]); if (!u?.encrypted_password || u.encrypted_password !== createHash('sha256').update(body.password).digest('hex')) return bad(400, 'invalid_credentials'); return { status: 200, body: await sessionFor(u.id) } }
    if (g === 'refresh_token') { const r = refresh.get(body.refresh_token); return r ? { status: 200, body: await sessionFor(r.id, r.aal) } : bad(400, 'refresh_token_not_found') }
  }
  if (!claims?.sub) return bad(401, 'no_authorization')
  if (path === '/user') { if (req.method === 'PUT' && body.password) await pool.query('update auth.users set encrypted_password = $2 where id = $1', [claims.sub, createHash('sha256').update(body.password).digest('hex')]); const u = await userOf(claims.sub); return u ? { status: 200, body: u } : bad(403, 'user_not_found') }
  if (path === '/logout') return { status: 204, body: null }
  if (path === '/factors') { const secret = randomBytes(10).toString('hex'); const { rows: [f] } = await pool.query("insert into auth.mfa_factors (user_id, status, secret, friendly_name) values ($1, 'unverified', $2, $3) returning id", [claims.sub, secret, body.friendly_name]); return { status: 200, body: { id: f.id, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9"/></svg>', secret, uri: `otpauth://totp/Dojoburo:test?secret=${secret}&issuer=Dojoburo` } } } }
  const m = path.match(/^\/factors\/([\w-]+)(?:\/(challenge|verify))?$/)
  if (m) {
    const { rows: [f] } = await pool.query('select * from auth.mfa_factors where id = $1 and user_id = $2', [m[1], claims.sub]); if (!f) return bad(404, 'mfa_factor_not_found')
    if (m[2] === 'challenge') return { status: 200, body: { id: randomUUID(), type: 'totp', expires_at: Math.floor(Date.now() / 1000) + 300 } }
    if (m[2] === 'verify') { /* like the real one, one step of 30 s either side */ if (![-30000, 0, 30000].some((d) => body.code === totp(f.secret, Date.now() + d))) return bad(422, 'mfa_verification_failed'); await pool.query("update auth.mfa_factors set status = 'verified' where id = $1", [f.id]); return { status: 200, body: await sessionFor(claims.sub, 'aal2') } }
    await pool.query('delete from auth.mfa_factors where id = $1', [f.id]); return { status: 200, body: { id: f.id } }
  }
  return bad(404, 'not_found')
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', ...headers }); res.end(status === 204 || req.method === 'HEAD' ? undefined : JSON.stringify(body)) }
  if (req.method === 'OPTIONS') return send(204)
  if (url.pathname === '/test/mail') return send(200, { link: mail.get(url.searchParams.get('to')) ?? null })
  if (url.pathname === '/test/refuse') { refuse.add(url.searchParams.get('provider')); return send(200, {}) }
  if (url.pathname === '/test/totp') return send(200, { code: totp(url.searchParams.get('secret')) })
  let raw = ''; for await (const c of req) raw += c
  const body = raw ? JSON.parse(raw) : undefined
  const claims = read((req.headers.authorization ?? `Bearer ${req.headers.apikey ?? ''}`).slice(7))
  try {
    const r = url.pathname.startsWith('/auth/v1') ? await auth(req, url, body, claims) : url.pathname.startsWith('/rest/v1/') ? (claims ? await rest(req, url, body, claims) : { status: 401, body: { message: 'bad jwt' } }) : { status: 404, body: {} }
    send(r.status, r.body, r.headers)
  } catch (e) { console.error(e); send(500, { message: e.message }) }
}).listen(PORT, () => console.log(`supabase-lite on ${PORT}`))
