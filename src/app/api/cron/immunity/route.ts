import type { NextRequest } from 'next/server'
import { guardCron } from '@/lib/cron'
import { fail, json } from '@/lib/http'
import { admin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'

/** Confirms the memory, applies retention, forgives old visitors. */
export async function GET(req: NextRequest) {
  const refused = guardCron(req)
  if (refused) return refused
  const { data, error } = await admin()!.rpc('run_maintenance')
  return error ? fail(500, 'maintenance_failed', error.message) : json(data)
}
