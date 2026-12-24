import type { NextRequest } from 'next/server'
import { revalidateTag } from 'next/cache'
import { guardCron } from '@/lib/cron'
import { json } from '@/lib/http'
import { syncFeed } from '@/lib/feed'
import { admin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'

/** New packs reach every workspace without a deployment. */
export async function GET(req: NextRequest) {
  const refused = guardCron(req)
  if (refused) return refused
  const report = await syncFeed()
  const ok = report.feed === 'ok' && report.rejected.length === 0
  await admin()!.rpc('log_feed_sync', { p_ok: ok, p_detail: report })
  if (report.added.length || report.updated.length) revalidateTag('threat-packs', 'max')
  return json(report, report.feed === 'ok' ? 200 : 502)
}
