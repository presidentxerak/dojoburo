/**
 * The four plans. The limits are the ones the database applies: see
 * private.plan_limits in supabase/migrations/002_billing.sql, checked by a test.
 * Prices are in euros, before tax. Checkout refuses a Stripe price that differs.
 */
import type { Bi } from '@/lib/i18n'
export type PaidPlan = 'solo' | 'business' | 'enterprise'
export type PlanId = 'community' | PaidPlan
export type Every = 'month' | 'year'
export interface Plan { id: PlanId; name: Bi; who: Bi; month: number; year: number; agents: number; checks: number; members: number; retention: number; perMinute: number; crew: string }
export const PLANS: Plan[] = [
  { id: 'community', name: { en: 'Free', fr: 'Gratuit' }, who: { en: 'To protect a first agent.', fr: 'Pour protéger un premier agent.' }, month: 0, year: 0, agents: 1, checks: 10_000, members: 1, retention: 7, perMinute: 300, crew: 'haru' },
  { id: 'solo', name: { en: 'Solopreneur', fr: 'Solopreneur' }, who: { en: 'You run your business with agents.', fr: 'Vous faites tourner votre activité avec des agents.' }, month: 19, year: 190, agents: 5, checks: 200_000, members: 2, retention: 30, perMinute: 600, crew: 'kage' },
  { id: 'business', name: { en: 'Small business', fr: 'Petite entreprise' }, who: { en: 'A team, and agents in production.', fr: 'Une équipe, et des agents en production.' }, month: 99, year: 990, agents: 25, checks: 2_000_000, members: 15, retention: 90, perMinute: 3000, crew: 'rin' },
  { id: 'enterprise', name: { en: 'Large company', fr: 'Grande entreprise' }, who: { en: 'Several teams, long history, high volume.', fr: 'Plusieurs équipes, un long historique, de gros volumes.' }, month: 499, year: 4990, agents: 250, checks: 20_000_000, members: 100, retention: 365, perMinute: 10_000, crew: 'musashi' },
]
export const PAID = ['solo', 'business', 'enterprise'] as const satisfies readonly PaidPlan[]
export const isPaid = (v: unknown): v is PaidPlan => PAID.some((p) => p === v)
/** The name of a price in Stripe: solo_monthly, business_yearly... */
export const lookupKey = (plan: PaidPlan, every: Every) => `${plan}_${every}ly`
