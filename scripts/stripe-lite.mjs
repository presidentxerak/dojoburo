/** A tiny Stripe for the tests: same addresses, same shapes, same signature. No money, no network. */
import { createHmac, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
const PORT = Number(process.env.STRIPE_LITE_PORT ?? 54322), HOOK = process.env.STRIPE_HOOK, SECRET = process.env.STRIPE_BILLING_WEBHOOK_SECRET
const id = (p) => `${p}_${randomBytes(8).toString('hex')}`
const now = () => Math.floor(Date.now() / 1000)
const list = (data) => ({ object: 'list', data, has_more: false, url: '/' })
const prices = Object.entries({ solo: [1900, 19000], business: [9900, 99000], enterprise: [12300, 499000] }) // One wrong on purpose: enterprise, monthly.
  .flatMap(([plan, [m, y]]) => [['month', m], ['year', y]].map(([every, unit_amount]) => ({ id: `price_${plan}_${every}`, object: 'price', active: true, currency: 'eur', unit_amount, lookup_key: `${plan}_${every}ly`, recurring: { interval: every, interval_count: 1 }, product: { id: `prod_${plan}`, object: 'product', metadata: { plan } } })))
const customers = new Map(), sessions = new Map(), subs = new Map()
let down = false

async function hook(type, object) {
  const body = JSON.stringify({ id: id('evt'), object: 'event', type, created: now(), data: { object } }), t = now()
  return (await fetch(HOOK, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Stripe/1.0 (+https://stripe.com/docs/webhooks)', 'stripe-signature': `t=${t},v1=${createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex')}` }, body })).status
}
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), path = url.pathname, q = url.searchParams
  let raw = ''; for await (const c of req) raw += c
  const f = new URLSearchParams(raw)
  const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof body === 'string' ? body : JSON.stringify(body)) }
  /* what a person, or Stripe itself, would do */
  if (path.startsWith('/pay/')) {
    const s = sessions.get(path.slice(5)); if (s?.status !== 'open') return send(410, 'expired')
    const price = prices.find((p) => p.id === s.price); s.status = 'complete'
    const sub = { id: id('sub'), object: 'subscription', customer: s.customer, status: 'active', cancel_at: null, cancel_at_period_end: false, items: list([{ id: id('si'), object: 'subscription_item', current_period_end: now() + 30 * 86400, price }]) }
    subs.set(sub.id, sub); s.subscription = sub.id
    if (q.get('hook') !== 'late') await hook('checkout.session.completed', s)
    return send(302, '', { location: s.success_url })
  }
  if (path === '/portal') return send(200, '<h1>Portal</h1>', { 'content-type': 'text/html' })
  if (path === '/test/state') return send(200, { customers: [...customers.values()], sessions: [...sessions.values()], subs: [...subs.values()] })
  if (path === '/test/down') { down = q.get('v') === '1'; return send(200, {}) }
  if (path === '/test/sub') { const s = [...subs.values()].at(-1); Object.assign(s, JSON.parse(q.get('set'))); return send(200, { hook: await hook('customer.subscription.updated', s) }) }
  if (path === '/test/foreign') { const s = { ...[...subs.values()].at(-1), id: id('sub'), customer: 'cus_someone_else' }; subs.set(s.id, s); return send(200, { hook: await hook('customer.subscription.updated', s) }) }
  /* the API */
  if (!/^Bearer sk_test_/.test(req.headers.authorization ?? '')) return send(401, { error: { type: 'invalid_request_error', message: 'Invalid API Key' } })
  if (down) return send(400, { error: { type: 'api_error', message: 'down' } })
  const m = path.replace('/v1/', '').split('/')
  if (path === '/v1/prices') return send(200, list(prices.filter((p) => p.lookup_key === q.get('lookup_keys[0]')).map((p) => ({ ...p, product: p.product.id }))))
  if (path === '/v1/customers') { const c = { id: id('cus'), object: 'customer', email: f.get('email'), name: f.get('name') }; customers.set(c.id, c); return send(200, c) }
  if (path === '/v1/checkout/sessions' && req.method === 'GET') return send(200, list([...sessions.values()].filter((s) => s.customer === q.get('customer') && s.status === q.get('status'))))
  if (path === '/v1/checkout/sessions') { const s = { id: id('cs'), object: 'checkout.session', status: 'open', customer: f.get('customer'), price: f.get('line_items[0][price]'), success_url: f.get('success_url'), subscription: null }; s.url = `http://localhost:${PORT}/pay/${s.id}`; sessions.set(s.id, s); return send(200, s) }
  if (m[0] === 'checkout' && m[3] === 'expire') { const s = sessions.get(m[2]); s.status = 'expired'; return send(200, s) }
  if (path === '/v1/subscriptions') return send(200, list([...subs.values()].filter((s) => s.customer === q.get('customer')).reverse()))
  if (m[0] === 'subscriptions') { const s = subs.get(m[1]); if (!s) return send(404, { error: { type: 'invalid_request_error', message: 'No such subscription' } }); if (req.method === 'DELETE') s.status = 'canceled'; return send(200, s) }
  if (path === '/v1/billing_portal/sessions') return send(200, { id: id('bps'), object: 'billing_portal.session', url: `http://localhost:${PORT}/portal` })
  send(404, { error: { type: 'invalid_request_error', message: path } })
}).listen(PORT, () => console.log(`stripe-lite on ${PORT}`))
