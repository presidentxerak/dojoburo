import { json } from '@/lib/http'
import { admin } from '@/lib/supabase/admin'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET() {
  const db = admin()
  if (!db) return json({ status: 'ok', database: 'not_configured' })
  const { error } = await db.from('threat_packs').select('slug', { head: true, count: 'exact' }).eq('is_latest', true).limit(1)
  return json({ status: error ? 'degraded' : 'ok', database: error ? 'unreachable' : 'ok' }, error ? 503 : 200)
}
