import type Stripe from 'stripe'
import { describe, expect, it } from 'vitest'
import { lookupKey, PAID, PLANS } from '@/content/plans'
import { planOf } from '@/lib/billing'
import { inspect } from '@/lib/shield'

const sub = (price: unknown) => ({ items: { data: [{ price }] } }) as unknown as Stripe.Subscription
describe('billing', () => {
  // Demandé : « Type de pricing. Solopreneur, petite entreprise et grande entreprise », validé à 19, 99 et 499 euros.
  it('sells the three validated plans, with two months free by the year', () => {
    expect(PAID.map((id) => PLANS.find((p) => p.id === id)!.month)).toEqual([19, 99, 499])
    for (const p of PLANS) expect(p.year).toBe(p.month * 10)
    expect(PAID.flatMap((p) => [lookupKey(p, 'month'), lookupKey(p, 'year')])).toEqual(['solo_monthly', 'solo_yearly', 'business_monthly', 'business_yearly', 'enterprise_monthly', 'enterprise_yearly'])
  })
  it('reads the plan from the product, then from the name of the price, and guesses nothing', () => {
    expect(planOf(sub({ product: { metadata: { plan: 'business' } }, lookup_key: null, recurring: { interval: 'year' } }))).toEqual({ plan: 'business', every: 'year' })
    expect(planOf(sub({ product: 'prod_1', lookup_key: 'solo_monthly', recurring: { interval: 'month' } }))).toEqual({ plan: 'solo', every: 'month' })
    expect(planOf(sub({ product: { metadata: { plan: 'community' } }, lookup_key: 'other' }))).toBeNull()
  })
  it('lets Stripe through the shield', () => { expect(inspect('/api/stripe/webhook', '', 'Stripe/1.0 (+https://stripe.com/docs/webhooks)', false)).toBeNull() })
})
