/**
 * After `next build`: every static page receives a policy that allows its own
 * inline scripts, by exact hash, and no other. The header sent by the proxy is
 * wider (static pages cannot carry a nonce); the browser applies both, so the
 * strict one wins.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = `${process.env.NEXT_DIST_DIR || '.next'}/server/app`
let pages = 0, hashes = 0
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (name.endsWith('.html')) {
      let html = readFileSync(path, 'utf8')
      html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
      const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter((m) => !/type="application\/(ld\+)?json"/.test(m[1])).map((m) => m[2]).filter(Boolean)
      const list = [...new Set(inline)].map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`)
      const meta = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${list.join(' ')}; object-src 'none'; base-uri 'none'">`
      const next = html.replace(/<head>/, `<head>${meta}`)
      if (next === html) continue
      writeFileSync(path, next); pages++; hashes += list.length
    }
  }
}
walk(root)
console.log(`csp: ${pages} static pages sealed, ${hashes} hashes`)
