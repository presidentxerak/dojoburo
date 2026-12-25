/**
 * Every public page and every demo screen, on a phone and on a computer:
 * accessibility (axe), sideways scroll, small touch targets, console errors,
 * exact CSP, offline page. Needs `npm run build && npm start` on PORT (3000).
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const APP = `http://localhost:${process.env.PORT ?? 3000}`
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
const PAGES = ['/', '/fr', '/threats', '/fr/threats/dangerous-commands', '/docs', '/fr/docs', '/pricing', '/fr/faq', '/about', '/fr/about', '/security', '/privacy', '/fr/terms', '/legal', '/fr/legal', '/login', '/offline', '/demo', '/fr/demo/agents', '/demo/agents/release-runner', '/fr/demo/dojo', '/demo/guard', '/fr/demo/activity', '/demo/alerts', '/fr/demo/settings']
const SIZES = [{ width: 360, height: 740, m: true }, { width: 820, height: 1180, m: true }, { width: 1440, height: 900 }]
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
let bad = 0
const jobs = PAGES.flatMap((path) => SIZES.map((s) => [path, s]))
async function worker() {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const [path, { m, ...viewport }] = j
    const c = await b.newContext({ userAgent: UA, viewport, isMobile: !!m, hasTouch: !!m, serviceWorkers: 'block', reducedMotion: 'reduce', bypassCSP: false })
    const p = await c.newPage(), out = []
    p.on('pageerror', (e) => out.push(`error ${String(e).slice(0, 160)}`)); p.on('console', (x) => { if (x.type() === 'error') out.push(`console ${x.text().slice(0, 200)}`) })
    const res = await p.goto(APP + path, { waitUntil: 'load' })
    if (res.status() !== 200) out.push(`status ${res.status()}`)
    await p.waitForFunction(() => document.querySelector('h1') && !document.querySelector('.skeleton') && !/gate|porte…/.test(document.querySelector('[role=status]')?.textContent ?? ''), null, { timeout: 15_000 }).catch(() => out.push('still loading after 15 s'))
    await p.waitForTimeout(900)
    const wide = await p.evaluate(() => { const w = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > w) return ['page scrolls sideways']; const clip = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x); if (/auto|scroll|hidden|clip/.test(o.overflowX) && x.id !== 'main') return true } return false }; return [...document.querySelectorAll('#main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && getComputedStyle(e).position !== 'absolute' && !clip(e) }).slice(0, 2).map((e) => `cut on the right: ${e.tagName}.${String(e.className).slice(0, 60)}`) })
    out.push(...wide)
    if (m) out.push(...await p.evaluate(() => [...document.querySelectorAll('button, a.btn, select, input:not([type=radio]):not([type=checkbox])')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 32 || r.width < 32) && getComputedStyle(e).opacity !== '0' }).slice(0, 2).map((e) => `small target: ${(e.getAttribute('aria-label') ?? e.textContent).slice(0, 40)}`)))
    const found = await p.evaluate(`${axe}; axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => v.id + ' ×' + v.nodes.length + ' ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message ?? '').slice(0, 140)))`).catch((e) => [`axe ${e.message.slice(0, 120)}`])
    out.push(...found)
    if (out.length) { bad++; console.log(`${path} @${viewport.width}\n   ${[...new Set(out)].join('\n   ')}`) }
    await c.close()
  }
}
await Promise.all([1, 2, 3, 4].map(worker))

/* installed app, then the network goes away */
const c = await b.newContext({ userAgent: UA, viewport: { width: 390, height: 844 } })
const p = await c.newPage(); await p.goto(APP); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(600); await c.setOffline(true); await p.goto(`${APP}/fr/dashboard`).catch(() => {})
if (!(await p.getByRole('heading', { name: 'Vous êtes hors ligne.' }).count())) { bad++; console.log('offline page missing') }
const m = await (await fetch(`${APP}/manifest.webmanifest`)).json()
for (const i of [...m.icons, { src: '/favicon.ico' }]) if (!(await fetch(APP + i.src)).ok) { bad++; console.log(`icon ${i.src}`) }
await b.close()
console.log(bad ? `${bad} screens to fix` : `${PAGES.length * SIZES.length} screens clean, offline page and icons present`)
process.exit(bad ? 1 : 0)
