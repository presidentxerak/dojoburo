import { describe, expect, it } from 'vitest'
import { inspect, PRELOAD_COST, Shield, TRAP } from '@/lib/shield'

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
describe('inspection', () => {
  it('stops scanners, probes, traps and bulk copiers', () => {
    for (const p of ['/.env', '/wp-login.php', '/.git/config', '/admin.php', '/backup.sql', '/vendor/phpunit/x', '/fr/.env.local', TRAP, `/fr${TRAP}`]) expect(inspect(p, '', CHROME, true)?.stop, p).toBe(true)
    for (const q of ['?q=%3Cscript%3Ealert(1)', '?id=1%20union%20select%20a', '?f=../../etc/passwd', '?f=%252e%252e%252fetc', '?x=${jndi:ldap://a}']) expect(inspect('/', q, CHROME, true)?.kind, q).toBe('probe')
    for (const ua of ['', 'python-requests/2.32', 'Scrapy/2.11', 'sqlmap/1.8']) expect(inspect('/', '', ua, true)?.kind, ua).toBe('scraper')
  })
  it('welcomes people, search engines and answer engines', () => {
    for (const ua of [CHROME, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; GPTBot/1.2)', 'Mozilla/5.0 (compatible; ClaudeBot/1.0)', 'Mozilla/5.0 (compatible; PerplexityBot/1.0)']) expect(inspect('/threats', '', ua, true), ua).toBeNull()
    for (const p of ['/', '/fr/docs', '/threats/instruction-override', '/dashboard/agents/release-runner', '/.well-known/security.txt', '/sitemap.xml']) expect(inspect(p, '?next=%2Fdashboard&utm_source=x', CHROME, true), p).toBeNull()
    expect(inspect('/api/v1/check', '', 'python-requests/2.32', false)).toBeNull()
  })
})
describe('shield', () => {
  const t0 = 1_700_000_000_000
  it('lets a reader through and slows down a machine', () => {
    const s = new Shield()
    for (let i = 0; i < 60; i++) expect(s.pace('reader', t0 + i * 1000)).toBe(true)
    let refused = 0
    for (let i = 0; i < 400; i++) if (!s.pace('bot', t0 + i * 10)) refused++
    expect(refused).toBeGreaterThan(100)
  })
  it('does not count what the site preloads like pages: a whole office can browse', () => {
    const s = new Shield()
    for (let i = 0; i < 120; i++) {
      expect(s.pace('office', t0 + i * 500)).toBe(true)
      for (let k = 0; k < 15; k++) expect(s.pace('office', t0 + i * 500, PRELOAD_COST)).toBe(true)
    }
  })
  it('bans longer each time, and forgets', () => {
    const s = new Shield()
    expect(s.report('x', 60, t0)).toBe(false); expect(s.report('x', 60, t0)).toBe(true)
    expect(s.bannedUntil('x', t0) - t0).toBe(600_000)
    s.report('x', 100, t0 + 700_000)
    expect(s.bannedUntil('x', t0 + 700_000) - (t0 + 700_000)).toBe(3_600_000)
    expect(s.bannedUntil('x', t0 + 700_000 + 3_600_001)).toBe(0)
  })
  it('raises its guard under a wave and follows the shared list', () => {
    const s = new Shield()
    for (let i = 0; i < 260; i++) s.report(`v${i}`, 10, t0)
    s.selfAssess(t0); expect(s.level).toBe('critical')
    expect(s.report('new', 55, t0)).toBe(true)
    s.sync({ level: 'normal', bans: [['shared', t0 / 1000 + 60]] })
    expect(s.level).toBe('normal'); expect(s.bannedUntil('shared', t0)).toBe(t0 + 60_000)
  })
})
