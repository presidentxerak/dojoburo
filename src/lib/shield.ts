/**
 * The shield protects the app itself. Each instance judges on its own in
 * microseconds; what it learns goes to the database, and every instance reads
 * the shared ban list back. Repeat offenders stay out longer each time, and
 * the tolerance drops while an attack is under way.
 */
export type Level = 'normal' | 'elevated' | 'critical'
export interface Suspicion { kind: string; weight: number; stop: boolean }

/** Files and consoles that do not exist here: only a scanner asks for them. */
const SCAN = /(^|\/)(\.(env|git|svn|hg|aws|ssh|htaccess|htpasswd|DS_Store|vscode|idea)\b|wp-(admin|login|content|includes|json)|xmlrpc|phpmyadmin|pma|adminer|phpinfo|actuator|server-status|cgi-bin|vendor\/phpunit|boaform|hnap1|telescope|_ignition|solr|jenkins|owa|ecp|autodiscover|\.well-known\/(?!security\.txt|assetlinks|apple-app|change-password|openid|vercel))|\.(php\d?|aspx?|jsp|cgi|bak|old|sql|sqlite|tar|zip|rar|7z|pem|key|config|ini|yml|yaml|log)$/i
const PROBE = /<\s*script|javascript:|\bunion\b[\s+/*]+\bselect\b|\bselect\b.{0,40}\bfrom\b.{0,40}\bwhere\b|\bor\b\s+1\s*=\s*1|\.\.[/\\]|\$\{jndi:|\bsleep\s*\(\s*\d|\/etc\/passwd|\x00|%00|\bwaitfor\b\s+delay/i
/** Tools built to copy pages in bulk. Search and answer engines are welcome. */
const SCRAPER = /scrapy|python-requests|python-urllib|aiohttp|go-http-client|httpclient|libwww|mechanize|colly|httrack|webcopier|sitesucker|webzip|wget|java\/|okhttp|node-fetch|axios\/|headlesschrome|phantomjs|puppeteer|playwright|sqlmap|nikto|nuclei|masscan|zgrab|gobuster|dirbuster|wpscan|acunetix|nessus/i
export const TRAP = '/vault-door'

export function inspect(path: string, query: string, ua: string, isPage: boolean): Suspicion | null {
  if (path === TRAP || path === `/fr${TRAP}`) return { kind: 'trap', weight: 55, stop: true }
  if (SCAN.test(path)) return { kind: 'scan', weight: 45, stop: true }
  const q = decode(query)
  if (q && PROBE.test(q)) return { kind: 'probe', weight: 45, stop: true }
  if (path.length + query.length > 4000) return { kind: 'oversize', weight: 25, stop: true }
  if (isPage && (!ua || SCRAPER.test(ua))) return { kind: 'scraper', weight: 12, stop: true }
  return null
}
function decode(s: string) {
  let out = s
  for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(out); i++) { try { out = decodeURIComponent(out.replace(/\+/g, ' ')) } catch { break } }
  return out
}

/** Pages per minute and per address. An office shares one address: the pace is
 *  wide, and what the site itself preloads behind a link counts for very little. */
const PACE: Record<Level, number> = { normal: 240, elevated: 150, critical: 80 }
export const PRELOAD_COST = 0.05
const BAN_MS = 10 * 60_000
const MAX_VISITORS = 20_000

interface Visitor { tokens: number; at: number; score: number; strikes: number; bannedUntil: number }

export class Shield {
  level: Level = 'normal'
  private visitors = new Map<string, Visitor>()
  private shared = new Map<string, number>()
  private recent: number[] = []

  private of(fp: string, now: number): Visitor {
    let v = this.visitors.get(fp)
    if (!v) {
      if (this.visitors.size >= MAX_VISITORS) this.visitors.delete(this.visitors.keys().next().value!)
      v = { tokens: PACE[this.level], at: now, score: 0, strikes: 0, bannedUntil: 0 }
      this.visitors.set(fp, v)
    }
    return v
  }
  bannedUntil(fp: string, now = Date.now()): number {
    const until = Math.max(this.visitors.get(fp)?.bannedUntil ?? 0, this.shared.get(fp) ?? 0)
    return until > now ? until : 0
  }
  /** Token bucket. False when the visitor goes too fast. */
  pace(fp: string, now = Date.now(), cost = 1): boolean {
    const v = this.of(fp, now)
    const max = PACE[this.level]
    v.tokens = Math.min(max, v.tokens + ((now - v.at) / 60_000) * max)
    v.score = Math.max(0, v.score - (now - v.at) / 60_000)
    v.at = now
    if (v.tokens < cost) return false
    v.tokens -= cost
    return true
  }
  report(fp: string, weight: number, now = Date.now()): boolean {
    this.recent = this.recent.filter((t) => t > now - 600_000).slice(-1000)
    this.recent.push(now)
    const v = this.of(fp, now)
    v.score += weight
    if (v.score < (this.level === 'critical' ? 50 : 100)) return false
    v.score = 0
    v.bannedUntil = now + Math.min(BAN_MS * 6 ** v.strikes, 7 * 86_400_000)
    v.strikes += 1
    return true
  }
  /** The shared view replaces the local guess as soon as it arrives. */
  sync(state: { level: Level; bans: [string, number][] }) {
    this.level = state.level
    this.shared = new Map(state.bans.map(([fp, s]) => [fp, s * 1000]))
  }
  /** Alone, without a database, an instance still raises its own guard. */
  selfAssess(now = Date.now()) {
    const n = this.recent.filter((t) => t > now - 600_000).length
    this.level = n > 200 ? 'critical' : n > 40 ? 'elevated' : 'normal'
  }
}
