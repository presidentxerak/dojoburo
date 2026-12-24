import { NextResponse, type NextRequest } from 'next/server'
import { hasSupabase } from '@/lib/env'
import { userClient } from '@/lib/supabase/server'

/** Return from the email link, from Google or from GitHub. The destination is one of our own pages, or the dashboard. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const prefix = q.get('lang') === 'fr' ? '/fr' : ''
  const wanted = q.get('next') ?? ''
  const next = /^\/(dashboard|welcome|invite)(\/[\w./-]*)?(\?[\w=&.%-]*)?$/.test(wanted) && !wanted.includes('..') && !wanted.includes('//') ? wanted : '/dashboard'
  const to = (path: string) => { const res = NextResponse.redirect(new URL(`${prefix}${path}`, req.nextUrl.origin), 303); res.headers.set('cache-control', 'no-store'); return res }
  if (!hasSupabase) return to('/login')
  const db = await userClient()
  const code = q.get('code'), hash = q.get('token_hash'), type = q.get('type')
  if (code) { const { error } = await db.auth.exchangeCodeForSession(code); if (!error) return to(next) }
  else if (hash && (type === 'email' || type === 'magiclink' || type === 'signup' || type === 'recovery' || type === 'invite' || type === 'email_change')) { const { error } = await db.auth.verifyOtp({ token_hash: hash, type }); if (!error) return to(next) }
  // Google and GitHub come back with an error of their own: a refusal is not an expired link.
  if (q.has('error')) return to(q.get('error_code') === 'otp_expired' ? '/login?error=link' : q.get('error') === 'access_denied' ? '/login?error=cancelled' : '/login?error=provider')
  return to('/login?error=link')
}
