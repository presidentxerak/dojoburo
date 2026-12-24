import 'server-only'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { SUPABASE_KEY, SUPABASE_URL } from '../env'

/** The visitor's own session: every query goes through RLS. */
export async function userClient() {
  const jar = await cookies()
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => { try { for (const { name, value, options } of list) jar.set(name, value, options) } catch { /* read-only context: the proxy refreshes the session */ } },
    },
  })
}
