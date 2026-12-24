/**
 * Immune memory. A contained attack leaves a fingerprint (MinHash over word
 * triplets). The next variant that shares enough of it is recognised even if no
 * written rule matches. Only hashes are kept, never the text.
 */
import { canonical } from './normalize'

export const HASHES = 48
export const SIMILARITY = 0.55
const MIN_WORDS = 7

function fnv(s: string, seed: number): number {
  let h = (2166136261 ^ seed) >>> 0
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15
  // Signed: stored as Postgres int4.
  return h | 0
}

/** Long texts are compared window by window: an attack hidden in the middle of a
 *  report must be recognised, and the report itself must never be memorised. */
const WINDOW = 30
const STEP = 8
const MAX_WINDOWS = 160

const wordsOf = (text: string) => canonical(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)

function minhash(words: string[]): number[] {
  const base = words.slice(0, -2).map((w, i) => { const g = `${w} ${words[i + 1]} ${words[i + 2]}`; return [fnv(g, 0x9747), fnv(g, 0x31ad) | 1] as const })
  return Array.from({ length: HASHES }, (_, k) => {
    let min = 0x7fffffff
    for (const [a, b] of base) { const h = (a + Math.imul(k, b)) | 0; if (h < min) min = h }
    return min
  })
}

/** The words of the attack itself, ten on each side of what the rule caught. */
export function core(text: string, evidence?: string): string {
  const words = wordsOf(text)
  if (words.length <= WINDOW) return words.join(' ')
  const needle = wordsOf(evidence ?? '')
  let at = 0
  if (needle.length) {
    const found = words.findIndex((w, i) => w === needle[0] && needle.slice(0, 3).every((n, k) => words[i + k] === n))
    if (found > 0) at = Math.max(0, found - 10)
  }
  return words.slice(at, at + WINDOW).join(' ')
}

/** null when the text is too short to be recognised without false alarms. */
export function fingerprint(text: string, evidence?: string): number[] | null {
  const words = core(text, evidence).split(' ')
  return words.length < MIN_WORDS ? null : minhash(words)
}

export function fingerprints(text: string): number[][] {
  const words = wordsOf(text)
  if (words.length < MIN_WORDS) return []
  const out = [minhash(words.slice(0, WINDOW))]
  for (let i = STEP; i + WINDOW - STEP < words.length && out.length < MAX_WINDOWS; i += STEP) out.push(minhash(words.slice(i, i + WINDOW)))
  return out
}

export function similarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0
  let same = 0
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) same++
  return same / a.length
}
