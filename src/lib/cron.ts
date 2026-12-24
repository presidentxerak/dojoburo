import 'server-only'
import type { NextRequest } from 'next/server'
import { bearer, fail } from './http'
import { admin } from './supabase/admin'
import { safeEqual } from './secrets'

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". No secret, no cron. */
export function guardCron(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 16) return fail(503, 'not_configured', 'CRON_SECRET is not set.')
  const given = bearer(req)
  if (!given || !safeEqual(given, secret)) return fail(401, 'unauthorized', 'Wrong or missing secret.')
  if (!admin()) return fail(503, 'not_configured', 'Supabase is not set up.')
  return null
}
