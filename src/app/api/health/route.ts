import { hasBilling } from '@/lib/billing'
import { hasPublisher } from '@/lib/legal'
import { json } from '@/lib/http'
import { admin } from '@/lib/supabase/admin'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET() {
  const billing = hasBilling() ? 'ok' : 'not_configured', legal = hasPublisher() ? 'ok' : 'not_configured'
  const db = admin()
  if (!db) return json({ status: 'ok', database: 'not_configured', billing, legal })
  const [packs, plans] = await Promise.all([db.from('threat_packs').select('slug', { head: true, count: 'exact' }).eq('is_latest', true).limit(1), db.from('billing').select('workspace_id', { head: true, count: 'exact' }).limit(1)])
  const database = packs.error ? 'unreachable' : plans.error ? 'migration_002_missing' : 'ok'
  return json({ status: database === 'ok' ? 'ok' : 'degraded', database, billing, legal }, database === 'ok' ? 200 : 503)
}
