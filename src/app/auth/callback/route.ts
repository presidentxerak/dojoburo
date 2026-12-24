import { NextResponse, type NextRequest } from 'next/server'
import { hasSupabase } from '@/lib/env'
import { userClient } from '@/lib/supabase/server'

/** Return from the email link. The destination is one of our own pages, or the dashboard. */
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
  return to('/login?error=link')
}
