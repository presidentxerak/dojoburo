// Un encodeur PNG minimal : les dessins deviennent de petits fichiers indexés,
// affichés agrandis sans flou (image-rendering: pixelated).
import { deflateSync } from 'node:zlib'
import type { Grid } from './grid'

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b: Buffer) => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4)
  return out
}
const rgb = (hex: string) => { const h = hex.slice(1); const f = h.length === 3 ? [...h].map((c) => c + c).join('') : h.slice(0, 6); return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)) }

export function toPng(g: Grid): Buffer {
  const colors = new Map<string, number>()
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.rawAt(x, y); if (c && !colors.has(c)) colors.set(c, colors.size + 1) }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(g.w, 0); head.writeUInt32BE(g.h, 4); head[8] = 8
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  if (colors.size < 256) {
    head[9] = 3
    const raw = Buffer.alloc((g.w + 1) * g.h)
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.rawAt(x, y); raw[y * (g.w + 1) + 1 + x] = c ? colors.get(c)! : 0 }
    return Buffer.concat([sig, chunk('IHDR', head), chunk('PLTE', Buffer.from([0, 0, 0, ...[...colors.keys()].flatMap(rgb)])), chunk('tRNS', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
  }
  head[9] = 6
  const raw = Buffer.alloc((g.w * 4 + 1) * g.h)
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.rawAt(x, y); if (c) raw.set([...rgb(c), 255], y * (g.w * 4 + 1) + 1 + x * 4) }
  return Buffer.concat([sig, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
