import 'server-only'
import { createPublicKey, verify } from 'node:crypto'
import { parse } from 'yaml'
import { z } from 'zod'
import { selfTest, type ThreatPack } from '@/engine'
import { parsePack } from '@/engine/schema'
import { canonicalJson } from './canonical'
import { sha256 } from './secrets'
import { admin } from './supabase/admin'
import builtin from '@/generated/packs.json'

const DEFAULT_FEED = 'https://raw.githubusercontent.com/presidentxerak/dojoburo/main/threat-packs/index.json'
const indexSchema = z.object({ format: z.literal(1), packs: z.array(z.object({ slug: z.string(), version: z.string(), file: z.string().regex(/^[a-z0-9-]+\.yaml$/), sha256: z.string().regex(/^[0-9a-f]{64}$/) })).max(500) })

async function get(url: string): Promise<Buffer> {
  const headers: Record<string, string> = { 'user-agent': 'Dojoburo-Feed/1' }
  if (process.env.THREAT_FEED_TOKEN) headers.authorization = `Bearer ${process.env.THREAT_FEED_TOKEN}`
  const res = await fetch(url, { headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`feed answered ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 1_000_000) throw new Error('feed file too large')
  return buf
}

export interface SyncReport { added: string[]; updated: string[]; unchanged: number; rejected: { slug: string; reason: string }[]; feed: 'ok' | 'unreachable' | 'unsigned' | 'invalid'; error?: string }

/**
 * A pack is accepted if its digest matches the index, its format is valid, and it
 * passes its own tests. A bad file is set aside and the others still go through:
 * a broken feed can slow us down, it cannot disarm the guard.
 */
export async function syncFeed(network = true): Promise<SyncReport> {
  const db = admin()!
  const report: SyncReport = { added: [], updated: [], unchanged: 0, rejected: [], feed: 'ok' }
  const { data: existing } = await db.from('threat_packs').select('slug, version').is('workspace_id', null)
  const known = new Set((existing ?? []).map((p) => `${p.slug}@${p.version}`))

  const publish = async (pack: ThreatPack, digest: string, source: 'builtin' | 'feed') => {
    const t = selfTest(pack)
    if (!t.ok) { report.rejected.push({ slug: pack.slug, reason: `self-test: ${t.failures.join(', ')}` }); return }
    const { data, error } = await db.rpc('publish_pack', { p: pack, p_sha: digest, p_source: source })
    if (error) report.rejected.push({ slug: pack.slug, reason: error.message })
    else if (data === 'added') report.added.push(`${pack.slug}@${pack.version}`)
    else if (data === 'updated') report.updated.push(`${pack.slug}@${pack.version}`)
    known.add(`${pack.slug}@${pack.version}`)
  }

  // The packs shipped with the code: the very first run needs no network.
  for (const { sha256: digest, ...pack } of builtin as unknown as (ThreatPack & { sha256: string })[]) {
    if (known.has(`${pack.slug}@${pack.version}`)) report.unchanged++
    else await publish(pack, digest, 'builtin')
  }

  if (!network) return report

  const url = process.env.THREAT_FEED_URL || DEFAULT_FEED
  let index: z.infer<typeof indexSchema>
  try {
    const raw = await get(url)
    const pub = process.env.THREAT_FEED_PUBLIC_KEY
    if (pub) {
      const sig = Buffer.from((await get(`${url}.sig`)).toString('utf8').trim(), 'base64')
      if (!verify(null, raw, createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' }), sig)) { report.feed = 'unsigned'; return report }
    }
    index = indexSchema.parse(JSON.parse(raw.toString('utf8')))
  } catch (e) { report.feed = e instanceof z.ZodError || e instanceof SyntaxError ? 'invalid' : 'unreachable'; report.error = e instanceof Error ? e.message.slice(0, 200) : 'unknown'; return report }

  for (const entry of index.packs) {
    if (known.has(`${entry.slug}@${entry.version}`)) continue
    try {
      const pack = parsePack(parse((await get(new URL(entry.file, url).href)).toString('utf8'), { maxAliasCount: 20 }))
      if (pack.slug !== entry.slug || pack.version !== entry.version || pack.slug.startsWith('custom-')) throw new Error('identity does not match the index')
      if (sha256(canonicalJson(pack)) !== entry.sha256) throw new Error('digest does not match the index')
      await publish(pack, entry.sha256, 'feed')
    } catch (e) { report.rejected.push({ slug: entry.slug, reason: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }) }
  }
  return report
}
