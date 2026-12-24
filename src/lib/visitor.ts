import 'server-only'
import { createHmac } from 'node:crypto'
import { admin } from './supabase/admin'

const salt = () => process.env.VISITOR_SALT || process.env.API_KEY_PEPPER || 'development-only-salt'

/** Vercel overwrites these headers: a visitor cannot forge them there. */
export function clientIp(h: Headers): string {
  return (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim() || 'unknown'
}
/** Never the address itself: a keyed digest, and the /64 network for IPv6. */
export function visitorId(h: Headers): string {
  let ip = clientIp(h)
  if (ip.includes(':') && !ip.includes('.')) {
    const [head, tail = ''] = ip.split('::')
    const left = head.split(':').filter(Boolean); const right = tail.split(':').filter(Boolean)
    ip = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')
  }
  return createHmac('sha256', salt()).update(ip).digest('hex').slice(0, 32)
}

export async function reportVisitor(fp: string, kind: string, path: string, weight: number) {
  const db = admin()
  if (!db) return
  const { error } = await db.rpc('shield_report', { p_fingerprint: fp, p_kind: kind, p_path: path, p_weight: weight })
  if (error) console.error('shield_report', error.message)
}

export async function allowed(bucket: string, limit: number, seconds: number): Promise<boolean> {
  const db = admin()
  if (!db) return true
  const { data, error } = await db.rpc('hit_rate_limit', { p_bucket: bucket, p_limit: limit, p_window_seconds: seconds })
  return error ? true : Boolean(data)
}
