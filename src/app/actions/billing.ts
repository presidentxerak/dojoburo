'use server'
/** Only the owner buys, changes or stops a subscription. Cards and invoices stay at Stripe: nothing of them passes here. */
import { isPaid } from '@/content/plans'
import { applySubscription, hasBilling, priceFor, stripe } from '@/lib/billing'
import { SITE_URL } from '@/lib/env'
import { href, isLang, type Lang } from '@/lib/i18n'
import { sha256 } from '@/lib/secrets'
import { admin } from '@/lib/supabase/admin'
import { allowed } from '@/lib/visitor'
import { session, type Session } from '@/lib/workspace/load'
import type { Result } from '@/lib/workspace/types'

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
async function owner(): Promise<Session | { ok: false; error: string }> {
  const s = await session()
  if (!s || s === 'none' || s === 'mfa') return bad('not_authenticated')
  if (s.role !== 'owner') return bad('owner_only')
  if (!hasBilling() || !admin()) return bad('billing_closed')
  return (await allowed(`billing:${s.user.id}`, 20, 600)) ? s : bad('rate_limited')
}
const row = async (ws: string) => (await admin()!.from('billing').select('customer_id, status').eq('workspace_id', ws).maybeSingle()).data as { customer_id: string; status: string } | null
const back = (lang: string, query = '') => `${SITE_URL}${href(isLang(lang) ? (lang as Lang) : 'en', '/dashboard/settings')}${query}`
const oops = (what: string, e: unknown) => { console.error('billing', what, e instanceof Error ? e.message : e); return bad('billing_failed') }

/** One subscription per workspace: whoever already pays goes to the portal, where a change is prorated. */
export async function choosePlan(plan: string, every: string, lang: string): Promise<Result<{ url: string }>> {
  if (!isPaid(plan) || (every !== 'month' && every !== 'year')) return bad('invalid')
  const s = await owner(); if ('ok' in s) return s
  const ws = s.workspace.id
  try {
    let customer = (await row(ws))?.customer_id
    if (!customer) {
      const made = await stripe().customers.create({ email: s.user.email, name: s.workspace.name, metadata: { workspace_id: ws } }, { idempotencyKey: `customer-${ws}-${sha256(`${s.user.email} ${s.workspace.name}`).slice(0, 16)}` })
      const { data, error } = await admin()!.rpc('link_customer', { p_workspace: ws, p_customer: made.id })
      if (error) throw new Error(error.message)
      customer = data as string
    }
    // Asked to Stripe rather than to our copy, which can be a few seconds late.
    const live = (await stripe().subscriptions.list({ customer, status: 'all', limit: 20 })).data.find((x) => ['active', 'trialing', 'past_due', 'unpaid', 'paused'].includes(x.status))
    if (live) { await applySubscription(live.id); return { ok: true, data: { url: (await stripe().billingPortal.sessions.create({ customer, return_url: back(lang, '?billing=done'), locale: isLang(lang) ? lang : 'en' })).url } } }
    const price = await priceFor(plan, every); if (!price) return bad('plan_unavailable')
    // A page left open in another tab must not be paid as well.
    for (const old of (await stripe().checkout.sessions.list({ customer, status: 'open', limit: 10 })).data) await stripe().checkout.sessions.expire(old.id)
    const page = await stripe().checkout.sessions.create({
      mode: 'subscription', customer, client_reference_id: ws, line_items: [{ price, quantity: 1 }], locale: isLang(lang) ? lang : 'en',
      billing_address_collection: 'required', tax_id_collection: { enabled: true }, customer_update: { name: 'auto', address: 'auto' }, allow_promotion_codes: true,
      ...(process.env.STRIPE_AUTOMATIC_TAX === 'true' ? { automatic_tax: { enabled: true } } : {}),
      success_url: back(lang, '?billing=done'), cancel_url: back(lang),
    })
    return page.url ? { ok: true, data: { url: page.url } } : bad('billing_failed')
  } catch (e) { return oops('checkout', e) }
}

/** Invoices, card, change of plan, end of the subscription. */
export async function openPortal(lang: string): Promise<Result<{ url: string }>> {
  const s = await owner(); if ('ok' in s) return s
  const b = await row(s.workspace.id); if (!b) return bad('invalid')
  try { return { ok: true, data: { url: (await stripe().billingPortal.sessions.create({ customer: b.customer_id, return_url: back(lang, '?billing=done'), locale: isLang(lang) ? lang : 'en' })).url } } } catch (e) { return oops('portal', e) }
}

/** Back from Stripe: the new plan is there at once, without waiting for the webhook. */
export async function refreshPlan(): Promise<Result> {
  const s = await owner(); if ('ok' in s) return s
  const b = await row(s.workspace.id); if (!b) return { ok: true, data: undefined }
  try {
    const subs = (await stripe().subscriptions.list({ customer: b.customer_id, status: 'all', limit: 20 })).data.filter((x) => x.status !== 'incomplete')
    const last = subs.find((x) => ['active', 'trialing', 'past_due'].includes(x.status)) ?? subs[0]
    if (last) await applySubscription(last.id)
    return { ok: true, data: undefined }
  } catch (e) { oops('refresh', e); return bad('billing_late') }
}
