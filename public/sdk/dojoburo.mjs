/**
 * Dojoburo SDK for JavaScript (Node 18+, Deno, Bun, edge runtimes).
 * One file, no dependency. Keep it on the server: the key must never reach a browser.
 */
export class DojoburoBlocked extends Error {
  constructor(verdict) {
    super(`Dojoburo: ${verdict.reason}`)
    this.name = 'DojoburoBlocked'
    /** { allowed, action, reason, rule_id, pack, severity, posture, observed } */
    this.verdict = verdict
  }
}

export class Dojoburo {
  /**
   * @param {object} o
   * @param {string} o.key     API key, db_live_...
   * @param {string} o.agent   Identifier of the agent in the dashboard
   * @param {string} [o.url]   Address of your Dojoburo deployment
   * @param {'closed'|'open'} [o.onError]  If the guard cannot be reached: "closed" stops the agent (default), "open" lets it continue
   * @param {number} [o.timeoutMs]
   */
  constructor({ key, agent, url = 'https://dojoburo.vercel.app', onError = 'closed', timeoutMs = 3000 }) {
    if (!key || !agent) throw new Error('Dojoburo: key and agent are required')
    Object.assign(this, { key, agent, url: url.replace(/\/$/, ''), onError, timeoutMs })
  }

  async post(path, body) {
    const res = await fetch(`${this.url}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(`Dojoburo ${res.status}: ${data.message ?? 'unexpected answer'}`), { status: res.status, code: data.error })
    return data
  }

  /** Asks for a decision. Never throws for a refusal: read `allowed`. */
  async check({ stage, content, tool, runId }) {
    try {
      return await this.post('/api/v1/check', { agent: this.agent, stage, content, tool, run_id: runId })
    } catch (e) {
      // A wrong key or an unknown agent is a mistake to fix, not an outage to tolerate.
      if (e.status && e.status < 500 && e.status !== 429) throw e
      const allowed = this.onError === 'open'
      return { allowed, action: allowed ? 'allow' : 'block', reason: 'The guard could not be reached.', rule_id: 'GUARD-UNREACHABLE', pack: null, severity: null, posture: 'normal', observed: [] }
    }
  }

  /** Sends what already happened: usage, answers, errors. Up to 100 events. */
  ingest(events) {
    return this.post('/api/v1/ingest', { events: [].concat(events).map((e) => ({ agent: this.agent, ...e })) })
  }

  /** One run, one budget. Create one per conversation or per task. */
  run(id = globalThis.crypto.randomUUID()) {
    return new Run(this, id)
  }
}

class Run {
  constructor(client, id) { this.client = client; this.id = id }
  async ask(q) {
    const verdict = await this.client.check({ ...q, runId: this.id })
    if (!verdict.allowed) throw new DojoburoBlocked(verdict)
    return verdict
  }
  /** Before the model reads a message. */
  input(content) { return this.ask({ stage: 'input', content }) }
  /** Before an answer leaves. */
  output(content) { return this.ask({ stage: 'output', content }) }
  /** Before a tool runs, then on what it brings back. */
  async tool(name, args, execute) {
    await this.ask({ stage: 'tool_call', tool: { name, args } })
    if (!execute) return undefined
    const result = await execute()
    const content = typeof result === 'string' ? result : result === undefined ? '' : JSON.stringify(result)
    if (content) await this.ask({ stage: 'tool_result', content: content.slice(0, 64000) })
    return result
  }
  /** After each model call. The answer says if the agent has been paused. */
  usage({ tokens = 0, cost_usd = 0, latency_ms } = {}) {
    return this.client.ingest({ kind: 'llm', run_id: this.id, tokens, cost_usd, latency_ms })
  }
}

/** Checks the signature of a kill webhook. `raw` is the body as received. */
export async function verifyWebhook(raw, header, secret, toleranceSeconds = 300) {
  const { t, v1 } = Object.fromEntries(String(header).split(',').map((p) => p.split('=')))
  if (!t || !v1 || Math.abs(Date.now() / 1000 - Number(t)) > toleranceSeconds) return false
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const sig = Uint8Array.from(v1.match(/../g) ?? [], (h) => parseInt(h, 16))
  return crypto.subtle.verify('HMAC', key, sig, enc.encode(`${t}.${raw}`))
}
