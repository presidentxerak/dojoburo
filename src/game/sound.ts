/** Short synthetic sounds, made on the spot. Off until somebody asks for them. */
let ctx: AudioContext | null = null
export type Sfx = 'hit' | 'miss' | 'round' | 'win'
export function sfx(kind: Sfx) {
  ctx ??= new AudioContext()
  void ctx.resume()
  const t = ctx.currentTime, tone = (type: OscillatorType, a: number, b: number, d: number, v: number, at = 0) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + d); g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + d); o.connect(g).connect(ctx!.destination); o.start(t + at); o.stop(t + at + d) }
  if (kind === 'hit') { tone('square', 620, 120, 0.09, 0.05); tone('triangle', 1500, 700, 0.12, 0.06) }
  else if (kind === 'miss') tone('sawtooth', 170, 50, 0.24, 0.08)
  else if (kind === 'round') tone('triangle', 320, 520, 0.1, 0.05)
  else [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, 0.16, 0.045, i * 0.1))
}
