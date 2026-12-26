'use server'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { hasSupabase, PROVIDERS, SITE_URL } from '@/lib/env'
import { href, isLang, type Lang } from '@/lib/i18n'
import { hashToken } from '@/lib/secrets'
import { userClient } from '@/lib/supabase/server'
import { allowed, visitorId } from '@/lib/visitor'
import { WS_COOKIE } from '@/lib/workspace/load'
import type { Result } from '@/lib/workspace/types'

const email = z.email().max(254)
const password = z.string().min(12).max(200)
/** Only a path of this site: an address given in a link never decides where we land. */
const safePath = (p: unknown) => (typeof p === 'string' && /^\/(dashboard|welcome|invite)(\/[\w./-]*)?(\?[\w=&.%-]*)?$/.test(p) && !p.includes('..') && !p.includes('//') ? p : '/dashboard')
const lang = (l: unknown): Lang => (typeof l === 'string' && isLang(l) ? l : 'en')
const no = (error: string): { ok: false; error: string } => ({ ok: false, error })

async function pace(address: string) {
  const fp = visitorId(await headers())
  return (await allowed(`auth:${fp}`, 12, 600)) && (await allowed(`auth-mail:${hashToken(address)}`, 6, 600))
}
async function origin() {
  const h = await headers()
  const host = h.get('host') ?? ''
  // Previews and local runs come back to themselves; anything else goes to the canonical address.
  // The proof of the sign-in is a cookie of the page we left: a preview must come back to the very same host.
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`
  if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL) return `https://${host === process.env.VERCEL_BRANCH_URL ? host : process.env.VERCEL_URL}`
  return SITE_URL
}

export async function sendLink(address: string, l: string, next?: string): Promise<Result> {
  if (!hasSupabase) return no('not_configured')
  const e = email.safeParse(String(address).trim().toLowerCase()); if (!e.success) return no('invalid_email')
  if (!(await pace(e.data))) return no('rate_limited')
  const db = await userClient()
  const { error } = await db.auth.signInWithOtp({ email: e.data, options: { emailRedirectTo: `${await origin()}/auth/callback?lang=${lang(l)}&next=${encodeURIComponent(safePath(next))}` } })
  // Same answer in every case: the page must not say who has an account.
  if (error) console.error('sendLink', error.status, error.code)
  return error?.status === 429 ? no('rate_limited') : { ok: true, data: undefined }
}
/** Google or GitHub: returns the address where the person proves who they are. */
export async function startOAuth(provider: string, l: string, next?: string): Promise<Result<{ url: string }>> {
  if (!hasSupabase) return no('not_configured')
  const p = PROVIDERS.find((x) => x === provider); if (!p) return no('invalid')
  if (!(await allowed(`oauth:${visitorId(await headers())}`, 20, 600))) return no('rate_limited')
  const db = await userClient()
  const { data, error } = await db.auth.signInWithOAuth({ provider: p, options: { skipBrowserRedirect: true, redirectTo: `${await origin()}/auth/callback?lang=${lang(l)}&next=${encodeURIComponent(safePath(next))}`, ...(p === 'google' ? { queryParams: { prompt: 'select_account' } } : {}) } })
  return error || !data.url ? no('failed') : { ok: true, data: { url: data.url } }
}
export async function signIn(address: string, pass: string): Promise<Result<{ mfa: boolean }>> {
  if (!hasSupabase) return no('not_configured')
  const e = email.safeParse(String(address).trim().toLowerCase())
  if (!e.success || typeof pass !== 'string' || !pass || pass.length > 200) return no('wrong_credentials')
  if (!(await pace(e.data))) return no('rate_limited')
  const db = await userClient()
  const { error } = await db.auth.signInWithPassword({ email: e.data, password: pass })
  if (error) return no(error.status === 429 ? 'rate_limited' : 'wrong_credentials')
  const { data } = await db.auth.mfa.getAuthenticatorAssuranceLevel()
  return { ok: true, data: { mfa: data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2' } }
}
export async function verifyCode(code: string): Promise<Result> {
  if (!/^\d{6}$/.test(String(code))) return no('wrong_code')
  if (!(await allowed(`mfa:${visitorId(await headers())}`, 10, 600))) return no('rate_limited')
  const db = await userClient()
  const { data } = await db.auth.mfa.listFactors()
  const factor = data?.totp[0]; if (!factor) return no('wrong_code')
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
  return error ? no('wrong_code') : { ok: true, data: undefined }
}
export async function signOut(l: string) {
  const db = await userClient()
  await db.auth.signOut({ scope: 'local' })
  ;(await cookies()).delete(WS_COOKIE)
  redirect(href(lang(l), '/login'))
}
export async function signOutEverywhere(): Promise<Result> {
  const { error } = await (await userClient()).auth.signOut({ scope: 'others' })
  return error ? no('failed') : { ok: true, data: undefined }
}
export async function setPassword(pass: string): Promise<Result> {
  if (!password.safeParse(pass).success) return no('weak_password')
  const { error } = await (await userClient()).auth.updateUser({ password: pass })
  return error ? no(error.code === 'weak_password' ? 'weak_password' : error.code === 'same_password' ? 'same_password' : 'failed') : { ok: true, data: undefined }
}
export async function startFactor(): Promise<Result<{ id: string; qr: string; secret: string; uri: string }>> {
  const db = await userClient()
  const { data: list } = await db.auth.mfa.listFactors()
  for (const f of list?.all ?? []) if (f.status === 'unverified') await db.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Dojoburo ${new Date().toISOString().slice(0, 16)}` })
  return error ? no('failed') : { ok: true, data: { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri } }
}
export async function confirmFactor(id: string, code: string): Promise<Result> {
  if (!/^\d{6}$/.test(String(code))) return no('wrong_code')
  const { error } = await (await userClient()).auth.mfa.challengeAndVerify({ factorId: id, code })
  return error ? no('wrong_code') : { ok: true, data: undefined }
}
export async function removeFactor(id: string): Promise<Result> {
  const { error } = await (await userClient()).auth.mfa.unenroll({ factorId: id })
  return error ? no('failed') : { ok: true, data: undefined }
}
export async function createWorkspace(name: string): Promise<Result<{ id: string }>> {
  const n = z.string().trim().min(2).max(60).safeParse(name); if (!n.success) return no('invalid')
  const { data, error } = await (await userClient()).rpc('create_workspace', { p_name: n.data })
  if (error) return no(error.message.includes('too_many') ? 'too_many_workspaces' : 'failed')
  ;(await cookies()).set(WS_COOKIE, data as string, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31_536_000 })
  return { ok: true, data: { id: data as string } }
}
export async function acceptInvite(token: string): Promise<Result> {
  if (!/^[\w-]{20,64}$/.test(String(token))) return no('invalid_invite')
  const { data, error } = await (await userClient()).rpc('accept_invite', { p_token_hash: hashToken(token) })
  if (error) return no(error.message.includes('plan_limit') ? 'plan_limit_members' : 'invalid_invite')
  ;(await cookies()).set(WS_COOKIE, data as string, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31_536_000 })
  return { ok: true, data: undefined }
}
