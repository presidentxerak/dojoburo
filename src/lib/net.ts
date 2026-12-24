import 'server-only'
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request } from 'node:https'
import { isPrivateHost } from '@/engine/evaluate'

/** Customer webhooks are addresses we do not control: public HTTPS only. */
export function webhookProblem(raw: string): string | null {
  let u: URL
  try { u = new URL(raw) } catch { return 'invalid_url' }
  if (u.protocol !== 'https:') return 'https_only'
  if (u.username || u.password) return 'no_credentials'
  if (u.port && u.port !== '443') return 'port_not_allowed'
  if (isPrivateHost(u.hostname) || !u.hostname.includes('.')) return 'private_address'
  return null
}

/**
 * The address is checked at the very moment the socket opens, so a name that
 * changes its answer between the check and the call (DNS rebinding) gains
 * nothing. Redirects are not followed.
 */
export function postJson(url: string, body: string, headers: Record<string, string>, timeoutMs = 5000): Promise<{ ok: boolean; status: number; error?: string }> {
  const problem = webhookProblem(url)
  if (problem) return Promise.resolve({ ok: false, status: 0, error: problem })
  return new Promise((resolve) => {
    let done = false
    const end = (r: { ok: boolean; status: number; error?: string }) => { if (!done) { done = true; clearTimeout(timer); resolve(r) } }
    const req = request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'user-agent': 'Dojoburo-Webhook/1', ...headers },
      lookup: (host, opts, cb) => dnsLookup(host, { ...opts, all: true }, (err, list) => {
        if (err) return cb(err, '', 4)
        const addresses = list as unknown as LookupAddress[]
        const bad = addresses.find((a) => isPrivateHost(a.address))
        if (bad || !addresses.length) return cb(Object.assign(new Error('private_address'), { code: 'EPRIVATE' }), '', 4)
        if ((opts as { all?: boolean }).all) (cb as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses)
        else cb(null, addresses[0].address, addresses[0].family)
      }),
    }, (res) => { const status = res.statusCode ?? 0; res.destroy(); end({ ok: status >= 200 && status < 300, status }) })
    const timer = setTimeout(() => { req.destroy(); end({ ok: false, status: 0, error: 'timeout' }) }, timeoutMs)
    req.on('error', (e) => end({ ok: false, status: 0, error: e.message === 'private_address' ? 'private_address' : 'unreachable' }))
    req.end(body)
  })
}
