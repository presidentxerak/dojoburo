import type { NextRequest } from 'next/server'
import type Stripe from 'stripe'
import { applySubscription, hasBilling, stripe } from '@/lib/billing'
import { fail, json } from '@/lib/http'
import { admin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'

/** Stripe tells us that something changed; we go and read what. An error is answered as one: Stripe tries again for three days. */
export async function POST(req: NextRequest) {
  if (!hasBilling() || !admin()) return fail(503, 'not_configured', 'Payments are not set up.')
  if (Number(req.headers.get('content-length') ?? 0) > 500_000) return fail(413, 'too_large', 'Too large.')
  let event: Stripe.Event
  try { event = stripe().webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature') ?? '', process.env.STRIPE_BILLING_WEBHOOK_SECRET!) } catch { return fail(400, 'bad_signature', 'Wrong or missing signature.') }
  const id = event.type.startsWith('customer.subscription.') ? (event.data.object as Stripe.Subscription).id
    : event.type === 'checkout.session.completed' ? (event.data.object as Stripe.Checkout.Session).subscription : null
  if (!id) return json({ received: true })
  try { return json({ received: true, result: await applySubscription(typeof id === 'string' ? id : id.id) }) } catch (e) {
    console.error('billing webhook', event.type, event.id, e instanceof Error ? e.message : e)
    return fail(500, 'failed', 'Not applied. Send it again.')
  }
}
