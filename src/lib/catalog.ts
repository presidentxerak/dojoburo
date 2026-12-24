import 'server-only'
import { unstable_cache } from 'next/cache'
import type { ThreatPack } from '@/engine'
import builtin from '@/generated/packs.json'
import { admin } from './supabase/admin'

export const BUILTIN = builtin as unknown as (ThreatPack & { sha256: string })[]
const FIELDS = 'slug, version, name, description, category, severity, recommended_action, rule_definition, mapping_owasp, mapping_eu_ai_act, is_public'

/** The public catalogue: Supabase when it is there, the packs shipped with the code otherwise. */
export const publicPacks = unstable_cache(async (): Promise<ThreatPack[]> => {
  const { data } = (await admin()?.from('threat_packs').select(FIELDS).eq('is_public', true).eq('is_latest', true).order('created_at')) ?? { data: null }
  const live = (data ?? []) as unknown as ThreatPack[]
  if (!live.length) return BUILTIN.map(({ sha256: _s, ...p }) => p)
  const order = new Map(BUILTIN.map((p, i) => [p.slug, i]))
  return live.sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99))
}, ['public-packs'], { tags: ['threat-packs'], revalidate: 3600 })

