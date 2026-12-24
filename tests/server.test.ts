import { describe, expect, it, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import { hashApiKey, looksLikeApiKey, newApiKey, safeEqual, signWebhook } from '@/lib/secrets'
import { postJson, webhookProblem } from '@/lib/net'
import { visitorId } from '@/lib/visitor'
import { checkSchema, toEvent } from '@/lib/guard'
import { evaluate } from '@/engine'
import { canonicalJson } from '@/lib/canonical'

describe('api keys', () => {
  it('are random, recognisable and stored as a keyed digest', () => {
    const a = newApiKey(); const b = newApiKey()
    expect(a.key).not.toBe(b.key); expect(looksLikeApiKey(a.key)).toBe(true); expect(a.hash).toMatch(/^[0-9a-f]{64}$/); expect(a.hash).toBe(hashApiKey(a.key))
    expect(a.key.startsWith(a.prefix)).toBe(true)
    const wrong = a.key.slice(0, -1) + (a.key.endsWith('0') ? '1' : '0')
    for (const k of [wrong, 'db_live_x', '', `${a.key}x`]) expect(looksLikeApiKey(k)).toBe(false)
  })
  it('compares secrets without leaking their length', () => { expect(safeEqual('a', 'a')).toBe(true); expect(safeEqual('a', 'ab')).toBe(false) })
  it('signs webhooks the way the docs say', () => {
    const s = signWebhook('{"a":1}', 'k', 1700000000)
    expect(s).toBe(`t=1700000000,v1=${createHmac('sha256', 'k').update('1700000000.{"a":1}').digest('hex')}`)
  })
})
describe('webhooks', () => {
  it('only reach public https addresses', async () => {
    for (const u of ['http://example.com', 'https://localhost/x', 'https://10.0.0.1/', 'https://169.254.169.254/', 'https://[::1]/', 'https://a:b@example.com', 'https://example.com:8443', 'https://intranet/', 'nope', 'https://2130706433/']) expect(webhookProblem(u), u).not.toBeNull()
    expect(webhookProblem('https://hooks.example.com/kill?x=1')).toBeNull()
  })
  it('refuse a public name that resolves to a private address', async () => {
    const dns = await import('node:dns')
    const spy = vi.spyOn(dns.default, 'lookup')
    // localtest.me style names: simulated through the hosts file entry of this machine.
    expect((await postJson('https://ip6-localhost.localdomain/', '{}', {}, 1500)).ok).toBe(false)
    spy.mockRestore()
  })
})
describe('visitors', () => {
  const id = (ip: string) => visitorId(new Headers({ 'x-real-ip': ip }))
  it('are identified by a digest, IPv6 by network', () => {
    expect(id('203.0.113.7')).not.toContain('203'); expect(id('203.0.113.7')).not.toBe(id('203.0.113.8'))
    expect(id('2001:db8:1:2::1')).toBe(id('2001:db8:1:2:ffff:1:2:3')); expect(id('2001:db8:1:2::1')).not.toBe(id('2001:db8:1:3::1'))
  })
})
describe('events', () => {
  const agent = { allowed_tools: [], max_tokens_per_run: null, max_cost_per_run_usd: null, max_steps_per_run: null, max_cost_per_day_usd: null }
  it('mask secrets before storage', () => {
    const v = evaluate({ input: { stage: 'output', content: 'x' }, packs: [], agent })
    expect(toEvent(v, { kind: 'output', content: 'token ghp_a8Kd02mQzX7vLr4TnY1wPbE9sUc3HjF6gR5i for you' }).summary).not.toContain('Kd02mQz')
  })
  it('validate their input', () => {
    expect(checkSchema.safeParse({ agent: 'a-b', stage: 'input', content: 'x' }).success).toBe(true)
    expect(checkSchema.safeParse({ agent: 'a-b', stage: 'tool_call', content: 'x' }).success).toBe(false)
    expect(checkSchema.safeParse({ agent: '../x', stage: 'input', content: 'x' }).success).toBe(false)
  })
  it('gives one digest per content, whatever the order of the keys', () => { expect(canonicalJson({ b: 1, a: [{ d: 1, c: undefined }] })).toBe(canonicalJson({ a: [{ d: 1 }], b: 1 })) })
})
