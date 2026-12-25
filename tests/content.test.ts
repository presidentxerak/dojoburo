import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CREW, FACES, ROBOTS } from '@/content/crew'
import { FAQ } from '@/content/faq'
import { PLANS } from '@/content/plans'
import type { ThreatPack } from '@/engine'
import { CAST } from '@/game/places'
import { SCENES } from '@/game/scenes'
import packs from '@/generated/packs.json'
import { bench, WORDS } from '@/lib/bench'

const BUILTIN = packs as unknown as ThreatPack[]

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]))

describe('what we say is what we do', () => {
  it('announces the limits that the database applies', () => {
    const sql = readFileSync('supabase/migrations/002_billing.sql', 'utf8')
    for (const p of PLANS) expect(sql).toMatch(new RegExp(`\\('${p.id}', ${p.agents}, ${p.checks}(::bigint)?, ${p.members}, ${p.retention}, ${p.perMinute}\\)`))
  })
  // Demandé : « interdit leur lecture par les moteurs de recherche ». Une variable NEXT_PUBLIC finirait dans le HTML.
  it('keeps the details of the publisher out of the code and of the pages', () => {
    const code = files('src').filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')
    expect(code).not.toMatch(/NEXT_PUBLIC_LEGAL/)
    expect(readFileSync('.env.example', 'utf8')).toMatch(/^LEGAL_NAME=$/m)
    expect(readFileSync('src/app/sitemap.ts', 'utf8')).not.toContain('/legal')
  })
  it('has a drawing for every character', () => {
    for (const id of new Set([...FACES, ...CREW.map((c) => c.id)])) { expect(existsSync(`public/art/crew/${id}.png`), id).toBe(true); if (!ROBOTS.has(id)) expect(existsSync(`public/art/crew/${id}-blink.png`), id).toBe(true) }
    expect(new Set(FACES).size).toBe(35)
  })
  // Demandé : « ajouter des agents samouraïs, ninja », « de vraies illustrations » dans les cartes.
  it('has fighters, and a monster of its own for every pack', () => {
    for (const id of FACES) expect(existsSync(`public/art/fight/${id}.png`), id).toBe(true)
    const packs = readdirSync('threat-packs').filter((f) => f.endsWith('.yaml')).map((f) => f.replace('.yaml', ''))
    expect(Object.keys(CAST).sort()).toEqual(packs.sort())
    expect(new Set(Object.values(CAST).map(([foe]) => foe)).size).toBe(packs.length)
    expect(new Set(Object.values(CAST).map(([, place]) => place)).size).toBe(packs.length)
    for (const [slug, [foe, place]] of Object.entries(CAST)) { expect(SCENES[slug]).toMatchObject({ foe, place }); expect(existsSync(`public/art/foe/${foe}.png`)).toBe(true); expect(existsSync(`public/art/place/${place}.png`)).toBe(true) }
  })
  it('compares itself honestly', () => {
    const r = [...bench(BUILTIN)]
    expect(r.filter((x) => x.bad).length).toBeGreaterThan(100)
    expect(r.filter((x) => !x.bad && x.dojo)).toEqual([])
    expect(WORDS.length).toBeGreaterThan(10)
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
