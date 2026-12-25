/** Drawing helpers for the charts. The curve never goes above or below the figures: no bump that did not happen. */
export type Pt = readonly [number, number]
const f = (n: number) => n.toFixed(1)
export function smooth(p: Pt[]): string {
  if (!p.length) return ''
  if (p.length === 1) return `M${f(p[0][0])} ${f(p[0][1])}`
  const s = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0] || 1))
  const m = p.map((_, i) => { const a = s[i - 1] ?? s[0], b = s[i] ?? s[s.length - 1]; return a * b <= 0 ? 0 : i === 0 || i === p.length - 1 ? a : (2 * a * b) / (a + b) })
  return p.slice(1).reduce((d, [x, y], i) => { const [x0, y0] = p[i], h = (x - x0) / 3; return `${d} C${f(x0 + h)} ${f(y0 + m[i] * h)} ${f(x - h)} ${f(y - m[i + 1] * h)} ${f(x)} ${f(y)}` }, `M${f(p[0][0])} ${f(p[0][1])}`)
}
/** Round graduations, from zero to just above the highest value. */
export function ticks(max: number, whole: boolean): number[] {
  const top = max > 0 ? max : 1, raw = top / 4, p = 10 ** Math.floor(Math.log10(raw))
  let step = p * ([1, 2, 2.5, 5, 10].find((k) => k * p >= raw - p * 1e-9) ?? 10)
  if (whole) step = Math.max(1, Math.ceil(step))
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) => Number((i * step).toPrecision(12)))
}
