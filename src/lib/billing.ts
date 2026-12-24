import 'server-only'
import Stripe from 'stripe'
import { isPaid, lookupKey, PAID, PLANS, type Every, type PaidPlan } from '@/content/plans'
import type { Session } from './workspace/load'
import { admin } from './supabase/admin'

/** Payments are open once both secrets are set. Without them the plans are shown, and nothing can be bought. */
export const hasBilling = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_BILLING_WEBHOOK_SECRET)

let client: Stripe | null = null
export function stripe(): Stripe {
  if (client) return client
  // Tests only: another address is accepted if it is this very machine, so a wrong value cannot send the key elsewhere.
  const local = /^http:\/\/localhost:(\d+)$/.exec(process.env.STRIPE_TEST_API ?? '')
  return (client = new Stripe(process.env.STRIPE_SECRET_KEY!, { timeout: 15_000, maxNetworkRetries: 2, ...(local ? { host: 'localhost', port: local[1], protocol: 'http' as const } : {}) }))
}

const refOf = (v: string | { id: string }) => (typeof v === 'string' ? v : v.id)
const when = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null)

/** The product says which plan it is (metadata), and the name of the price confirms it when the product does not. */
export function planOf(sub: Stripe.Subscription): { plan: PaidPlan; every: Every } | null {
  const price = sub.items.data[0]?.price
  if (!price) return null
  const product = price.product
  const said = typeof product === 'object' && !product.deleted ? product.metadata.plan : undefined
  const plan = isPaid(said) ? said : PAID.find((p) => price.lookup_key?.startsWith(`${p}_`))
  return plan ? { plan, every: price.recurring?.interval === 'year' ? 'year' : 'month' } : null
}

/** Reads the subscription at Stripe and writes what it says. The event itself is never trusted for its content. */
export async function applySubscription(id: string): Promise<string> {
  const seen = new Date().toISOString()
  const sub = await stripe().subscriptions.retrieve(id, { expand: ['items.data.price.product'] })
  // Other things may be sold with the same Stripe account: they are not ours to judge.
  const known = await admin()!.from('billing').select('workspace_id').eq('customer_id', refOf(sub.customer)).maybeSingle()
  if (known.error) throw new Error(`billing: ${known.error.message}`)
  if (!known.data) return 'unknown_customer'
  const what = planOf(sub)
  if (!what) throw new Error(`subscription ${id}: the product has no known plan`)
  const renews = when(sub.items.data[0].current_period_end)
  const { data, error } = await admin()!.rpc('apply_subscription', {
    p_customer: refOf(sub.customer), p_subscription: sub.id, p_status: sub.status, p_plan: what.plan, p_every: what.every,
    p_renews: renews, p_ends: when(sub.cancel_at) ?? (sub.cancel_at_period_end ? renews : null), p_seen: seen,
  })
  if (error) throw new Error(`apply_subscription: ${error.message}`)
  return data as string
}

/** Before a workspace is erased: whoever leaves is not charged again. */
export async function stopSubscriptions(s: Session): Promise<void> {
  if (!hasBilling()) return
  const { data } = await admin()!.from('billing').select('customer_id').eq('workspace_id', s.workspace.id).maybeSingle()
  if (!data) return
  for (const sub of (await stripe().subscriptions.list({ customer: data.customer_id as string, status: 'all', limit: 100 })).data) {
    if (!['canceled', 'incomplete_expired'].includes(sub.status)) await stripe().subscriptions.cancel(sub.id)
    await applySubscription(sub.id)
  }
}

/** The price to charge, only if it is exactly the one we show. */
export async function priceFor(plan: PaidPlan, every: Every): Promise<string | null> {
  const key = lookupKey(plan, every), shown = PLANS.find((p) => p.id === plan)![every] * 100
  const price = (await stripe().prices.list({ lookup_keys: [key], active: true, limit: 1 })).data[0]
  if (price && price.currency === 'eur' && price.unit_amount === shown && price.recurring?.interval === every && price.recurring.interval_count === 1) return price.id
  console.error('billing: the Stripe price is missing or differs from the page', key, price?.unit_amount, price?.currency, 'expected', shown)
  return null
}
