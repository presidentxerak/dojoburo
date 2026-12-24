import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CREW, FACES, ROBOTS } from '@/content/crew'
import { FAQ } from '@/content/faq'
import { PLANS } from '@/content/plans'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]))

describe('what we say is what we do', () => {
  it('announces the limits that the database applies', () => {
    const sql = readFileSync('supabase/migrations/001_init.sql', 'utf8')
    for (const p of PLANS) expect(sql).toMatch(new RegExp(`\\('${p.id}', ${p.agents}, ${p.checks}(::bigint)?, ${p.members}, ${p.retention}, ${p.perMinute}\\)`))
  })
  it('has a drawing for every character', () => {
    for (const id of new Set([...FACES, ...CREW.map((c) => c.id)])) { expect(existsSync(`public/art/crew/${id}.png`), id).toBe(true); if (!ROBOTS.has(id)) expect(existsSync(`public/art/crew/${id}-blink.png`), id).toBe(true) }
    expect(new Set(FACES).size).toBe(31)
  })
  it('answers every question in both languages', () => { for (const f of FAQ) for (const b of [f.q, f.a]) { expect(b.en.length).toBeGreaterThan(5); expect(b.fr.length).toBeGreaterThan(5) } })
  // Demandé : aucun emoji, aucun tiret cadratin. Seule exception : le sous-titre anglais, écrit mot pour mot dans la demande.
  it('uses neither emoji nor long dashes', () => {
    for (const f of [...files('src').filter((x) => /\.tsx?$/.test(x)), ...files('threat-packs'), 'public/llms.txt', 'README.md', 'SECURITY.md', ...files('docs')]) {
      // The samples of a pack are data: a legitimate message may well hold an emoji.
      const text = (f.startsWith('threat-packs') ? readFileSync(f, 'utf8').split(/^  tests:/m)[0] : readFileSync(f, 'utf8')).replace('AI agents—built', '')
      expect(text.match(/[\u2013\u2014]|\p{Extended_Pictographic}/gu)?.filter((c) => !'©®™'.includes(c)) ?? [], f).toEqual([])
    }
  })
  it('contains no real secret', () => { for (const f of [...files('src').filter((x) => !x.includes('generated')), ...files('scripts'), '.env.example']) expect(readFileSync(f, 'utf8').match(/sb_secret_|sk_live_[A-Za-z0-9]{10}|-----BEGIN [A-Z ]*PRIVATE KEY-----\n/)?.[0], f).toBeUndefined() })
})
