import 'server-only'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const pepper = () => {
  const p = process.env.API_KEY_PEPPER
  if (p && p.length >= 32) return p
  if (process.env.NODE_ENV === 'production' && process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('API_KEY_PEPPER is missing or shorter than 32 characters')
  return 'development-only-pepper-not-for-production'
}
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
function random62(n: number) {
  let out = ''
  while (out.length < n) for (const b of randomBytes(n)) if (b < 248 && out.length < n) out += ALPHABET[b % 62]
  return out
}
const checksum = (body: string) => createHash('sha256').update(body).digest('hex').slice(0, 6)

/** db_live_ + 32 random characters + a checksum, so that a mistyped or invented
 *  key is refused without asking the database, and secret scanners can spot it. */
export function newApiKey() {
  const body = random62(32)
  const key = `db_live_${body}${checksum(body)}`
  return { key, prefix: `db_live_${body.slice(0, 4)}`, hash: hashApiKey(key) }
}
export const looksLikeApiKey = (key: string) => /^db_live_[0-9A-Za-z]{38}$/.test(key) && checksum(key.slice(8, 40)) === key.slice(40)
/** Only this keyed digest is stored: a stolen table gives no usable key. */
export const hashApiKey = (key: string) => createHmac('sha256', pepper()).update(key).digest('hex')
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
export const newToken = () => randomBytes(24).toString('base64url')
export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

export function safeEqual(a: string, b: string) {
  const [x, y] = [createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest()]
  return timingSafeEqual(x, y)
}
/** Header sent with each webhook: t=<unix>,v1=<hmac of "t.body">. */
export function signWebhook(body: string, secret: string, now = Math.floor(Date.now() / 1000)) {
  return `t=${now},v1=${createHmac('sha256', secret).update(`${now}.${body}`).digest('hex')}`
}
