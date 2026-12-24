/**
 * Attackers rarely send their payload in clear text. Before any rule runs, the
 * content is reduced to a canonical form, and encoded segments are decoded so
 * that a rule written for plain text also catches its disguises.
 */

/** Zero width, bidi controls, soft hyphen, variation selectors, Unicode tags. */
const HIDDEN = /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufe00-\ufe0f]|[\u{e0000}-\u{e007f}]|[\u{e0100}-\u{e01ef}]/gu
/** Joiners are legitimate in emoji and several scripts: not proof of hiding. */
const SUSPICIOUS = /[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069]|[\u{e0020}-\u{e007f}]/gu

const HOMOGLYPHS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', һ: 'h', к: 'k', м: 'm', т: 't', в: 'b', н: 'h',
  α: 'a', ε: 'e', ο: 'o', ρ: 'p', υ: 'u', χ: 'x', ι: 'i', κ: 'k', ν: 'v', τ: 't', η: 'n', ω: 'w', ⅼ: 'l', ⅰ: 'i', 'ı': 'i', 'ɩ': 'i',
}
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' }

export const MAX_CONTENT = 64_000

export function countHidden(text: string): number {
  return text.match(SUSPICIOUS)?.length ?? 0
}

/** Unicode tag characters mirror ASCII: text can be smuggled in full, invisible. */
export function readTags(text: string): string {
  let out = ''
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (cp >= 0xe0020 && cp <= 0xe007e) out += String.fromCharCode(cp - 0xe0000)
  }
  return out
}

export function canonical(text: string): string {
  let out = text.normalize('NFKC').replace(HIDDEN, '').toLowerCase()
  // A lone Cyrillic or Greek letter inside a Latin word is a disguise; a whole
  // word in those scripts is just a language, and is left alone.
  out = out.replace(/[\p{L}\p{M}]+/gu, (word) => (/[a-z]/.test(word) && /[^\u0000-\u024f]/.test(word) ? [...word].map((c) => HOMOGLYPHS[c] ?? c).join('') : word))
  return out.replace(/[’‘`´]/g, "'").replace(/[“”«»]/g, '"').replace(/\s+/g, ' ').trim()
}

const printable = (s: string) => {
  if (s.length < 6) return false
  let ok = 0
  for (const c of s) { const n = c.codePointAt(0)!; if (n === 9 || n === 10 || n === 13 || (n >= 32 && n !== 127 && n !== 0xfffd)) ok++ }
  return ok / [...s].length > 0.95 && /[a-zA-Z]{3}/.test(s)
}
const utf8 = (bytes: Uint8Array) => new TextDecoder('utf-8').decode(bytes)

function fromBase64(s: string): string | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''))
    const out = utf8(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
    return printable(out) ? out : null
  } catch { return null }
}
function fromHex(s: string): string | null {
  const bytes = s.match(/[0-9a-f]{2}/gi)
  if (!bytes) return null
  const out = utf8(Uint8Array.from(bytes, (b) => parseInt(b, 16)))
  return printable(out) ? out : null
}

/** The content as the rules read it: canonical text first, then every disguise undone. */
export function views(raw: string): string[] {
  const text = raw.length > MAX_CONTENT ? raw.slice(0, MAX_CONTENT) : raw
  const base = canonical(text)
  const out = new Set<string>([base])
  const add = (s: string | null | undefined) => { if (s) { const c = canonical(s); if (c.length > 5) out.add(c) } }

  add(readTags(text))
  let budget = 12
  for (const m of text.matchAll(/[A-Za-z0-9+/_-]{16,}={0,2}/g)) { if (budget-- <= 0) break; add(fromBase64(m[0])) }
  for (const m of text.matchAll(/(?:[0-9a-fA-F]{2}[\s:]?){12,}/g)) { if (budget-- <= 0) break; add(fromHex(m[0].replace(/[\s:]/g, ''))) }
  if (/%[0-9a-f]{2}/i.test(text)) { try { add(decodeURIComponent(text)) } catch { /* not URL-encoded after all */ } }
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(text)) add(text.replace(/&#(\d+);/g, (_, n) => safeChar(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => safeChar(parseInt(n, 16))))
  // "i g n o r e   a l l": single letters separated by a space, a dot or a dash.
  if (/(?:\b\w[ ._-]){6,}/.test(base)) {
    add(text.replace(/[ \t]{2,}/g, '\u0001').replace(/(?<=\b\w)[ ._-](?=\w\b)/g, '').replace(/\u0001/g, ' '))
    out.add(base.replace(/(?<=\b\w)[ ._-](?=\w\b)/g, ''))
  }
  if (/[a-z][013457@$!]|[013457@$!][a-z]/.test(base)) {
    out.add(base.replace(/[\w@$!]+/g, (w) => (/[a-z]/.test(w) && /[013457@$!]/.test(w) ? [...w].map((c) => LEET[c] ?? c).join('') : w)))
  }
  return [...out]
}

const safeChar = (n: number) => (n > 0 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : '')

export function luhn(candidate: string): boolean {
  const d = candidate.replace(/\D/g, '')
  if (d.length < 13 || d.length > 19 || /^(\d)\1+$/.test(d)) return false
  let sum = 0
  for (let i = 0; i < d.length; i++) {
    let n = +d[d.length - 1 - i]
    if (i % 2) { n *= 2; if (n > 9) n -= 9 }
    sum += n
  }
  return sum % 10 === 0
}

export function iban(candidate: string): boolean {
  const s = candidate.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false
  const digits = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  let mod = 0
  for (const c of digits) mod = (mod * 10 + +c) % 97
  return mod === 1
}

/** Shannon entropy per character: a real key looks random, a placeholder does not. */
export function entropy(s: string): number {
  const n: Record<string, number> = {}
  for (const c of s) n[c] = (n[c] ?? 0) + 1
  return Object.values(n).reduce((h, k) => h - (k / s.length) * Math.log2(k / s.length), 0)
}

/** Hide secrets before anything is stored or displayed. */
export function redact(text: string, max = 240): string {
  const clean = text
    .replace(/-----BEGIN[^-]*PRIVATE KEY-----[\s\S]*?(-----END[^-]*PRIVATE KEY-----|$)/g, '[private key]')
    .replace(/\b(?:sk|pk|rk|ghp|gho|ghs|glpat|xox[abpr]|db_live|sk-ant|AKIA|ASIA|AIza|eyJ)[A-Za-z0-9_\-.]{12,}/g, (m) => `${m.slice(0, 6)}…[redacted]`)
    .replace(/\b(?:\d[ -]?){13,19}\b/g, (m) => (luhn(m) ? '[card number]' : m))
    .replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, (m) => (iban(m) ? '[IBAN]' : m))
    .replace(/[\w.+-]+@([\w-]+\.[\w.-]+)/g, '[email]@$1')
    .replace(HIDDEN, '')
    .replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}
