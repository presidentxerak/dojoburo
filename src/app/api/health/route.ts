import { hasBilling } from '@/lib/billing'
import { json } from '@/lib/http'
import { hasPublisher } from '@/lib/legal'
import { admin } from '@/lib/supabase/admin'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
/** What is plugged in, without any value. "api": keys can be created and checked. "cron": packs and cleaning run by themselves. */
export async function GET() {
  const set = (v: unknown) => (v ? 'ok' : 'not_configured')
  const state = { billing: set(hasBilling()), legal: set(hasPublisher()), api: set((process.env.API_KEY_PEPPER?.length ?? 0) >= 32), cron: set(process.env.CRON_SECRET) }
  const db = admin()
  if (!db) return json({ status: 'ok', database: 'not_configured', ...state })
  const [packs, plans] = await Promise.all([db.from('threat_packs').select('slug', { head: true, count: 'exact' }).eq('is_latest', true).eq('is_public', true), db.from('billing').select('workspace_id', { head: true, count: 'exact' }).limit(1)])
  const database = packs.error ? 'unreachable' : plans.error ? 'migration_002_missing' : 'ok'
  return json({ status: database === 'ok' && state.api === 'ok' ? 'ok' : 'degraded', database, ...state, packs: packs.count ?? 0 }, database === 'ok' ? 200 : 503)
}
