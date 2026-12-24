import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_URL } from '../env'

let client: SupabaseClient | null = null
/** Bypasses RLS: only for the guard, the crons and the shield. Null when not set up. */
export function admin(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!SUPABASE_URL || !key) return null
  return (client ??= createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } }))
}
