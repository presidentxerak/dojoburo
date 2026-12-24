/**
 * threat-packs/*.yaml are the source of truth. This script validates each pack,
 * replays its own tests, then writes:
 *  - threat-packs/index.json, the feed read by /api/cron/sync-threats;
 *  - src/generated/packs.json, the public catalogue when Supabase is not set up;
 *  - supabase/seed.sql, the demo data.
 * It stops the build if one pack misses its own attacks or blocks a legitimate case.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { parsePack } from '../src/engine/schema'
import { selfTest } from '../src/engine/redteam'
import { canonicalJson } from '../src/lib/canonical'
import type { ThreatPack } from '../src/engine/types'
import { seedSql } from './seed'

const dir = 'threat-packs'
const order = ['instruction-override', 'indirect-injection', 'hidden-payloads', 'prompt-leakage', 'mcp-tool-poisoning', 'dangerous-commands', 'secret-exfiltration', 'personal-data-egress', 'covert-channels', 'cost-loop-breaker']
const packs: (ThreatPack & { file: string; sha256: string })[] = []
const problems: string[] = []

for (const file of readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
  try {
    const pack = parsePack(parse(readFileSync(join(dir, file), 'utf8')))
    if (`${pack.slug}.yaml` !== file) problems.push(`${file}: the slug must match the file name`)
    const t = selfTest(pack)
    if (!t.ok) problems.push(`${file}: self-test failed on ${t.failures.join(', ')}`)
    packs.push({ ...pack, file, sha256: createHash('sha256').update(canonicalJson(pack)).digest('hex') })
  } catch (e) {
    problems.push(`${file}: ${e instanceof Error ? e.message : e}`)
  }
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
packs.sort((a, b) => (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99))

const write = (path: string, text: string) => { if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text) }
mkdirSync('src/generated', { recursive: true })
write(join(dir, 'index.json'), `${JSON.stringify({ format: 1, packs: packs.map(({ slug, version, file, sha256 }) => ({ slug, version, file, sha256 })) }, null, 2)}\n`)
write('src/generated/packs.json', `${JSON.stringify(packs.map(({ file: _f, ...p }) => p))}\n`)
write('supabase/seed.sql', seedSql(packs))
console.log(`packs: ${packs.length} valid, ${packs.reduce((n, p) => n + p.rule_definition.rules.length, 0)} rules, ${packs.reduce((n, p) => n + p.rule_definition.tests.length, 0)} tests`)
