import type { NextRequest } from 'next/server'
import { fail, json } from '@/lib/http'
import { hasPublisher, publisher } from '@/lib/legal'
import { inspect } from '@/lib/shield'
import { allowed, visitorId } from '@/lib/visitor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const HIDDEN = { 'x-robots-tag': 'noindex, nofollow, noarchive, nosnippet' }

/** Gives the details of the publisher, one click at a time. No GET: nothing here can be crawled or linked. */
export async function POST(req: NextRequest) {
  let origin = ''
  try { origin = new URL(req.headers.get('origin') ?? '').host } catch { /* not a browser */ }
  const site = req.headers.get('sec-fetch-site')
  if (origin !== req.headers.get('host') || (site && site !== 'same-origin') || req.headers.get('x-reveal') !== '1') return fail(403, 'forbidden', 'Open the legal notice in a browser.', HIDDEN)
  if (inspect('/legal', '', req.headers.get('user-agent') ?? '', true)) return fail(403, 'forbidden', 'Automated copying is not allowed.', HIDDEN)
  if (!(await allowed(`legal:${visitorId(req.headers)}`, 10, 3600))) return fail(429, 'rate_limited', 'Too many requests. Try again later.', { ...HIDDEN, 'retry-after': '3600' })
  if (!hasPublisher()) return fail(503, 'not_configured', 'The details are not filled in yet.', HIDDEN)
  return json(publisher(), 200, HIDDEN)
}
