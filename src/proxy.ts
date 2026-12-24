import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { hasSupabase, SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'
import { inspect, PRELOAD_COST, Shield, type Level } from '@/lib/shield'
import { reportVisitor, visitorId } from '@/lib/visitor'
import { admin } from '@/lib/supabase/admin'

/**
 * Every page and every API call goes through here:
 *  1. the shield (scanners, traps, pace, shared ban list);
 *  2. the language: "/" is English, "/fr" is French, one set of files;
 *  3. the session, on private pages only;
 *  4. the Content Security Policy, with a nonce wherever the page is dynamic.
 */
const shield = new Shield()
let syncedAt = 0
async function syncShield() {
  const db = admin()
  if (!db) { shield.selfAssess(); return }
  const { data, error } = await db.rpc('shield_state')
  if (!error && data) shield.sync(data as { level: Level; bans: [string, number][] })
}

const PRIVATE = /^\/(dashboard|welcome)(\/|$)/
const DYNAMIC = /^\/(dashboard|welcome|login|invite)(\/|$)/

export async function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = req.nextUrl
  const now = Date.now()
  const isApi = pathname.startsWith('/api/')
  const isCron = pathname.startsWith('/api/cron/')
  const fp = visitorId(req.headers)

  if (now - syncedAt > 20_000) { syncedAt = now; event.waitUntil(syncShield()) }

  if (!isCron) {
    const until = shield.bannedUntil(fp, now)
    if (until) return stop(429, Math.ceil((until - now) / 1000))
    const isPage = !isApi && (req.headers.get('accept') ?? '').includes('text/html') && !/\.\w{2,5}$/.test(pathname)
    const s = inspect(pathname, search, req.headers.get('user-agent') ?? '', isPage)
    if (s) {
      shield.report(fp, s.weight, now)
      event.waitUntil(reportVisitor(fp, s.kind, pathname, s.weight))
      if (s.stop) return stop(s.kind === 'scraper' ? 403 : 404)
    }
    // The public API has its own pace, per key, in the database.
    if (!isApi && !shield.pace(fp, now, isPage ? 1 : PRELOAD_COST)) {
      if (isPage) { shield.report(fp, 2, now); event.waitUntil(reportVisitor(fp, 'pace', pathname, 2)) }
      return stop(429, 20)
    }
  }
  if (isApi || pathname.startsWith('/auth/')) return NextResponse.next()
  if (/\.\w{2,12}$/.test(pathname)) return NextResponse.next()

  // Language
  const french = pathname === '/fr' || pathname.startsWith('/fr/')
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = req.nextUrl.clone(); url.pathname = pathname.slice(3) || '/'
    return NextResponse.redirect(url, 308)
  }
  const path = french ? pathname.slice(3) || '/' : pathname
  if (!french && req.cookies.get('lang')?.value === 'fr' && req.method === 'GET' && (path === '/' || PRIVATE.test(path))) {
    const url = req.nextUrl.clone(); url.pathname = `/fr${path === '/' ? '' : path}`
    return NextResponse.redirect(url, 307)
  }

  const nonce = DYNAMIC.test(path) ? btoa(crypto.randomUUID()) : null
  const csp = policy(nonce, req.nextUrl.hostname)
  const headers = new Headers(req.headers)
  if (nonce) { headers.set('x-nonce', nonce); headers.set('content-security-policy', csp) }
  const target = req.nextUrl.clone()
  target.pathname = french ? pathname : `/en${path === '/' ? '' : path}`
  const build = () => (french ? NextResponse.next({ request: { headers } }) : NextResponse.rewrite(target, { request: { headers } }))
  let res = build()

  if (hasSupabase && DYNAMIC.test(path)) {
    const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) req.cookies.set(name, value)
          headers.set('cookie', req.cookies.toString())
          res = build()
          for (const { name, value, options } of list) res.cookies.set(name, value, options)
        },
      },
    })
    const { data } = await db.auth.getUser()
    if (!data.user && PRIVATE.test(path)) {
      const url = req.nextUrl.clone(); url.pathname = `${french ? '/fr' : ''}/login`; url.search = `?next=${encodeURIComponent(path + req.nextUrl.search)}`
      return NextResponse.redirect(url, 307)
    }
  }
  res.headers.set('content-security-policy', csp)
  if (nonce) { res.headers.set('cache-control', 'private, no-store'); res.headers.set('x-robots-tag', 'noindex, nofollow') }
  return res
}

function policy(nonce: string | null, host: string) {
  const dev = process.env.NODE_ENV !== 'production'
  const db = SUPABASE_URL ? ` ${SUPABASE_URL} ${SUPABASE_URL.replace(/^http/, 'ws')}` : ''
  return [
    "default-src 'self'",
    // Static pages carry their own stricter policy (exact hashes, see scripts/csp-hashes.mjs).
    `script-src 'self' ${nonce ? `'nonce-${nonce}' 'strict-dynamic'` : "'unsafe-inline'"}${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${db}${dev ? ' ws:' : ''}`,
    "manifest-src 'self'", "worker-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "frame-src 'none'",
    ...(dev || host === 'localhost' || host === '127.0.0.1' ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

function stop(status: number, retry?: number) {
  const text = status === 429 ? 'Too many requests. Please try again later.' : status === 403 ? 'Automated copying is not allowed. See /llms.txt.' : 'Not found.'
  return new NextResponse(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...(retry ? { 'retry-after': String(retry) } : {}) } })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|art/|icons/|sdk/|og/|favicon.ico|favicon.svg|favicon-96.png|apple-touch-icon.png|manifest.webmanifest|sw.js|llms.txt).*)'],
}
