/** Read once, in one place. Only NEXT_PUBLIC_* values may reach the browser. */
const E = process.env
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (E.VERCEL_PROJECT_PRODUCTION_URL ? `https://${E.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://dojoburo.vercel.app')).replace(/\/$/, '')
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? ''
/** Accounts need Supabase. Without it the site and the demo still work. */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY)
/** Sign-in buttons to show, once they are turned on in Supabase: "google,github". */
export const PROVIDERS = (['google', 'github'] as const).filter((p) => (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? '').toLowerCase().split(/[\s,]+/).includes(p))
export type Provider = 'google' | 'github'
