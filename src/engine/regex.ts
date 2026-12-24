/**
 * Patterns come from packs, and packs come from outside (feed, customers).
 * A backtracking engine would let one bad pattern freeze the guard, so every
 * pattern runs on RE2: matching time is linear in the size of the text.
 */
import { RE2JS } from 're2js'

const cache = new Map<string, RE2JS>()
const LIMIT = 4000

export function compile(source: string): RE2JS {
  const hit = cache.get(source)
  if (hit) return hit
  if (source.length > 600) throw new Error('pattern too long')
  const re = RE2JS.compile(source, RE2JS.CASE_INSENSITIVE | RE2JS.DOTALL)
  if (cache.size > LIMIT) cache.clear()
  cache.set(source, re)
  return re
}

export function find(source: string, text: string): string | null {
  const m = compile(source).matcher(text)
  return m.find() ? (m.group() ?? '') : null
}

export function findAll(source: string, text: string, max = 20): string[] {
  const m = compile(source).matcher(text)
  const out: string[] = []
  while (out.length < max && m.find()) out.push(m.group() ?? '')
  return out
}

/** Tool names use simple wildcards: "shell.*", "*delete*". */
export function glob(pattern: string, name: string): boolean {
  const parts = pattern.toLowerCase().split('*')
  let rest = name.toLowerCase()
  if (!rest.startsWith(parts[0])) return false
  rest = rest.slice(parts[0].length)
  for (let i = 1; i < parts.length; i++) {
    const last = i === parts.length - 1
    if (last) return parts[i] === '' || rest.endsWith(parts[i])
    const at = rest.indexOf(parts[i])
    if (at < 0) return false
    rest = rest.slice(at + parts[i].length)
  }
  return rest === ''
}
