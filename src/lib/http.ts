import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...headers } })
export const fail = (status: number, error: string, message: string, headers?: Record<string, string>) => json({ error, message }, status, headers)

/** Reads at most `max` bytes: a header that lies about the size changes nothing. */
export async function readJson(req: NextRequest, max: number): Promise<{ value: unknown } | { response: NextResponse }> {
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return { response: fail(415, 'unsupported_media_type', 'Send application/json.') }
  if (Number(req.headers.get('content-length') ?? 0) > max) return { response: fail(413, 'too_large', `The body must stay under ${max} bytes.`) }
  const reader = req.body?.getReader()
  if (!reader) return { response: fail(400, 'invalid_json', 'The body is empty.') }
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) { await reader.cancel(); return { response: fail(413, 'too_large', `The body must stay under ${max} bytes.`) } }
    chunks.push(value)
  }
  try { return { value: JSON.parse(Buffer.concat(chunks).toString('utf8')) } } catch { return { response: fail(400, 'invalid_json', 'The body is not valid JSON.') } }
}

export const bearer = (req: NextRequest) => /^Bearer (\S{10,200})$/.exec(req.headers.get('authorization') ?? '')?.[1] ?? null
