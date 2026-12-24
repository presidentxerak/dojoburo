/**
 * The three plans. The limits are the ones the database applies: see
 * private.plan_limits in supabase/migrations/001_init.sql, checked by a test.
 * No price is written for the team plan: it has not been decided yet.
 */
import type { Bi } from '@/lib/i18n'
export interface Plan { id: 'community' | 'team' | 'enterprise'; name: Bi; price: Bi; note: Bi; who: Bi; agents: number; checks: number; members: number; retention: number; perMinute: number; crew: string }
export const PLANS: Plan[] = [
  { id: 'community', name: { en: 'Community', fr: 'Communauté' }, price: { en: 'Free', fr: 'Gratuit' }, note: { en: 'No card, no end date', fr: 'Sans carte, sans date de fin' }, who: { en: 'To protect a first agent, or a side project.', fr: 'Pour protéger un premier agent ou un projet personnel.' }, agents: 3, checks: 50_000, members: 3, retention: 7, perMinute: 300, crew: 'haru' },
  { id: 'team', name: { en: 'Team', fr: 'Équipe' }, price: { en: 'On request', fr: 'Sur demande' }, note: { en: 'Opened by hand during the beta', fr: 'Ouvert à la main pendant la bêta' }, who: { en: 'For a product with agents in production.', fr: 'Pour un produit qui a des agents en production.' }, agents: 25, checks: 2_000_000, members: 15, retention: 30, perMinute: 3000, crew: 'rin' },
  { id: 'enterprise', name: { en: 'Enterprise', fr: 'Entreprise' }, price: { en: 'On request', fr: 'Sur demande' }, note: { en: 'Limits set with you', fr: 'Des limites fixées avec vous' }, who: { en: 'For several teams, long retention and high volume.', fr: 'Pour plusieurs équipes, une longue rétention et de gros volumes.' }, agents: 1000, checks: 1_000_000_000, members: 500, retention: 365, perMinute: 30000, crew: 'jun' },
]
