/**
 * Immune memory. A contained attack leaves a fingerprint (MinHash over word
 * triplets). The next variant that shares enough of it is recognised even if no
 * written rule matches. Only hashes are kept, never the text.
 */
import { views } from './normalize'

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

/** null when the text is too short to be recognised without false alarms. */
export function fingerprint(text: string): number[] | null {
  const words = views(text)[0].replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
  if (words.length < MIN_WORDS) return null
  const grams = new Set<string>()
  for (let i = 0; i + 2 < words.length; i++) grams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
  const base = [...grams].map((g) => [fnv(g, 0x9747), fnv(g, 0x31ad) | 1] as const)
  return Array.from({ length: HASHES }, (_, k) => {
    let min = 0x7fffffff
    for (const [a, b] of base) { const h = (a + Math.imul(k, b)) | 0; if (h < min) min = h }
    return min
  })
}

export function similarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0
  let same = 0
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) same++
  return same / a.length
}
