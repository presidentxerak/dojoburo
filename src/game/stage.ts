/**
 * A small pixel stage: actors, weapons, blows, sparks. Scenes are written as
 * generators, so a choreography reads from top to bottom. It draws at the size
 * of the screen, but every position is rounded to a pixel of the drawing.
 */
import { CELL, FOE_CELL, PLACE, POSES, POSE_NAMES, WEAPONS, WEAPON_CELL, type Foe, type Place, type PoseName, type Weapon } from './poses'

export type Play = Generator<number | (() => boolean), void, unknown>
export interface Actor {
  kind: 'hero' | 'foe'; id: string; x: number; y: number; vx: number; vy: number; dir: 1 | -1
  pose: PoseName | null; frame: number | null; weapon: Weapon | null; goal: number | null; speed: number
  hp: number; flash: number; alpha: number; rot: number; spin: number; squash: number; hover: number; trail: boolean; gone: boolean; busy: boolean; t: number; behind: boolean
}
export type Thing = 'kunai' | 'star' | 'arrow' | 'key' | 'card' | 'coin' | 'mail' | 'scroll' | 'bolt' | 'heart' | 'shield' | 'server' | 'bill'
export interface Item { kind: Thing; x: number; y: number; vx: number; vy: number; g: number; rot: number; spin: number; life: number; gone: boolean; size: number; floor: boolean }
interface Bit { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; c: string }
interface Pop { x: number; y: number; t: number; life: number; text: string; c: string; size: number; bubble?: Actor }
interface Arc { x: number; y: number; dir: number; t: number; life: number; r: number; c: string; from: number; to: number }
interface Ring { x: number; y: number; t: number; life: number; r: number; c: string }

const cache = new Map<string, HTMLImageElement>()
const whites = new Map<string, HTMLCanvasElement>()
const image = (src: string) => { let i = cache.get(src); if (!i) { i = new Image(); i.decoding = 'async'; i.src = `/art/${src}.png`; cache.set(src, i) } return i }
const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0
/** The same drawing, all white: the flash of a blow. */
function white(src: string) {
  let c = whites.get(src)
  if (!c) { const i = image(src); c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d')!; x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); whites.set(src, c) }
  return c
}
export const loaded = async () => { await Promise.all([...cache.values()].map((i) => i.decode().catch(() => {}))) }
export const TONE = { ok: '#16a34a', risk: '#e11d48', brand: '#7c3aed', gold: '#d98a06', ink: '#1a1330', white: '#ffffff' }

export class Stage {
  ctx: CanvasRenderingContext2D
  w = 320; h = PLACE.h; scale = 1; ground = PLACE.ground
  place: Place | null = null
  actors: Actor[] = []; items: Item[] = []; bits: Bit[] = []; pops: Pop[] = []; arcs: Arc[] = []; rings: Ring[] = []
  time = 0; rate = 1; freeze = 0; shake = 0; dark = 0; light: Actor | null = null
  private tasks: { g: Play; wait: number; until: (() => boolean) | null }[] = []
  private seed = 7
  private font: string
  constructor(public canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')!; this.font = getComputedStyle(document.body).fontFamily }

  rand(a = 0, b = 1) { this.seed = (this.seed * 16807) % 2147483647; return a + (this.seed / 2147483647) * (b - a) }
  pick<T>(l: readonly T[]) { return l[Math.floor(this.rand(0, l.length)) % l.length] }
  size(cssW: number, cssH: number, h: number, ground: number) {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(cssW * dpr); this.canvas.height = Math.round(cssH * dpr)
    this.h = h; this.scale = this.canvas.height / h; this.w = this.canvas.width / this.scale; this.ground = ground
  }
  run(g: Play) { this.tasks.push({ g, wait: 0, until: null }) }
  reset() { this.tasks = []; this.actors = []; this.items = []; this.bits = []; this.pops = []; this.arcs = []; this.rings = []; this.freeze = 0; this.shake = 0; this.dark = 0; this.light = null; this.rate = 1; this.time = 0; this.seed = 7 }

  /* ------------------------------------------------------------- casting */
  private actor(o: Partial<Actor> & Pick<Actor, 'kind' | 'id' | 'x'>): Actor {
    const a: Actor = { y: 0, vx: 0, vy: 0, dir: 1, pose: null, frame: null, weapon: null, goal: null, speed: 90, hp: 3, flash: 0, alpha: 1, rot: 0, spin: 0, squash: 0, hover: 0, trail: false, gone: false, busy: false, t: this.rand(0, 900), behind: false, ...o }
    this.actors.push(a); image(a.kind === 'hero' ? `fight/${a.id}` : `foe/${a.id}`); if (a.kind === 'hero') image('fight/weapons')
    return a
  }
  hero(id: string, x: number, weapon: Weapon | null = null, o: Partial<Actor> = {}) { return this.actor({ kind: 'hero', id, x, weapon, speed: 130, ...o }) }
  foe(id: Foe, x: number, o: Partial<Actor> = {}) { return this.actor({ kind: 'foe', id, x, dir: -1, speed: 45, hover: id === 'spy' ? 20 : id === 'crow' ? 26 : 0, y: id === 'spy' ? 20 : id === 'crow' ? 26 : 0, ...o }) }
  item(kind: Thing, x: number, y: number, o: Partial<Item> = {}) { const i: Item = { kind, x, y, vx: 0, vy: 0, g: 0, rot: 0, spin: 0, life: 9e9, gone: false, size: 1, floor: false, ...o }; this.items.push(i); return i }

  /* ------------------------------------------------------------- effects */
  sparks(x: number, y: number, n: number, colors = ['#ffffff', '#ffe08a', '#ffb020'], force = 120) { for (let i = 0; i < n; i++) { const a = this.rand(0, 6.28), v = this.rand(force * 0.3, force), l = this.rand(180, 420); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 260, life: l, max: l, size: this.pick([1, 2, 2, 3]), c: this.pick(colors) }) } }
  puff(x: number, y: number, n = 7, c = ['#ffffff', '#e6e1f5', '#cfc7e8']) { for (let i = 0; i < n; i++) { const l = this.rand(260, 560); this.bits.push({ x: x + this.rand(-6, 6), y: y + this.rand(-6, 4), vx: this.rand(-42, 42), vy: this.rand(-46, 6), g: -20, life: l, max: l, size: this.rand(4, 9), c: this.pick(c) }) } }
  confetti(x: number, y: number, n = 40) { for (let i = 0; i < n; i++) { const l = this.rand(900, 1800); this.bits.push({ x, y, vx: this.rand(-130, 130), vy: this.rand(-190, -50), g: 170, life: l, max: l, size: 2, c: this.pick(['#7c3aed', '#f7c948', '#e11d48', '#16a34a', '#38bdf8']) }) } }
  say(x: number, y: number, text: string, c = TONE.ink, size = 11, life = 900) { this.pops.push({ x, y, t: 0, life, text, c, size }) }
  bubble(a: Actor, text: string, life = 1400, c = TONE.ink) { this.pops = this.pops.filter((p) => p.bubble !== a); this.pops.push({ x: 0, y: 0, t: 0, life, text, c, size: 8, bubble: a }) }
  arc(x: number, y: number, dir: number, c = '#ffffff', r = 24, from = -1.9, to = 0.9) { this.arcs.push({ x, y, dir, t: 0, life: 190, r, c, from, to }) }
  ring(x: number, y: number, r = 26, c = '#ffffff', life = 320) { this.rings.push({ x, y, t: 0, life, r, c }) }
  mid(a: Actor) { return this.ground - a.y - (a.kind === 'hero' ? 20 : 20) }

  /* --------------------------------------------------------------- blows */
  hit(from: Actor | null, a: Actor, power = 1, text?: string, c = TONE.risk) {
    const d = from ? (Math.sign(a.x - from.x) || 1) : 1
    a.flash = 90; a.squash = 0.25; a.vx = d * 46 * power; if (a.kind === 'hero') a.pose = 'hurt'; else a.frame = 3
    this.freeze = Math.max(this.freeze, 34 + power * 22); this.shake = Math.max(this.shake, power * 2.2)
    this.sparks(a.x - d * 6, this.mid(a), 6 + power * 5); this.ring(a.x - d * 4, this.mid(a), 12 + power * 6, '#fff', 200)
    if (text) this.say(a.x + this.rand(-16, 16), this.mid(a) - 24 - this.rand(0, 12), text, c, 10 + power * 2, 620)
  }
  /** Thrown out of the picture, spinning. */
  *out(from: Actor | null, a: Actor, text?: string, c = TONE.ok): Play {
    const d = from ? (Math.sign(a.x - from.x) || 1) : 1
    this.hit(from, a, 2.6); a.goal = null; a.busy = true; a.hover = 0; a.vx = d * 150; a.vy = 175; a.spin = d * 11; if (text) this.say(a.x, this.mid(a) - 30, text, c, 14, 1200)
    yield 430; this.puff(a.x, this.mid(a), 10); a.gone = true
  }
  *to(a: Actor, x: number, speed?: number): Play { a.pose = null; a.frame = null; if (speed) a.speed = speed; a.goal = x; yield () => a.goal === null || a.gone }
  *leap(a: Actor, x: number, height = 40): Play {
    const v = Math.sqrt(2 * 620 * height), ms = (2 * v * 1000) / 620
    a.goal = null; a.dir = x >= a.x ? 1 : -1; a.pose = 'jump'; a.vy = v; a.vx = 0; a.squash = -0.2; this.puff(a.x, this.ground, 3); const x0 = a.x, t0 = this.time
    yield () => { a.x = x0 + (x - x0) * Math.min(1, (this.time - t0) / ms); return this.time - t0 >= ms }
    a.y = 0; a.squash = 0.25; a.pose = null; this.puff(x, this.ground, 4)
  }
  /** One blow. Reach is where the hero stands from the target. */
  *slash(a: Actor, t: Actor, o: { power?: number; text?: string; tone?: string; move?: 'cut' | 'thrust' | 'up'; quick?: boolean; reach?: number } = {}): Play {
    const { power = 1, move = 'cut', quick = false, reach = a.weapon === 'spear' || a.weapon === 'staff' ? 38 : 30 } = o
    if (t.gone) return
    const side = Math.sign(t.x - a.x) || 1
    if (Math.abs(t.x - a.x) > reach + 6) { a.trail = true; yield* this.to(a, t.x - side * reach, 270); a.trail = false }
    a.dir = (Math.sign(t.x - a.x) || 1) as 1 | -1; a.goal = null
    a.pose = move === 'thrust' ? 'guard' : 'windup'; yield quick ? 55 : 120
    a.pose = move === 'thrust' ? 'thrust' : 'swing'; a.x += a.dir * 3; yield 28
    a.pose = move === 'thrust' ? 'thrust' : move === 'up' ? 'win' : 'strike'
    if (move === 'thrust') this.sparks(t.x - a.dir * 8, this.mid(t), 5); else this.arc(a.x + a.dir * 9, this.mid(a) + 2, a.dir, a.weapon === 'hammer' ? '#ffe08a' : '#ffffff', a.weapon === 'katana' ? 30 : 25, move === 'up' ? 1.1 : -1.9, move === 'up' ? -1.6 : 0.9)
    if (!t.gone) this.hit(a, t, power, o.text, o.tone)
    yield quick ? 70 : 150; a.pose = null
  }
  *throwAt(a: Actor, t: Actor, kind: 'kunai' | 'star' | 'arrow' = 'star', o: { power?: number; text?: string; tone?: string; last?: boolean } = {}): Play {
    a.goal = null; a.dir = (Math.sign(t.x - a.x) || 1) as 1 | -1; a.pose = kind === 'arrow' ? 'guard' : 'windup'; yield kind === 'arrow' ? 260 : 90
    a.pose = 'thrust'; const y0 = this.mid(a) - a.y * 0, dx = t.x - a.x, ms = Math.max(90, Math.abs(dx) / 0.42), i = this.item(kind, a.x + a.dir * 14, y0, { vx: (dx - a.dir * 14) / ms * 1000, vy: (this.mid(t) - y0) / ms * 1000, spin: kind === 'star' ? 26 : 0 }); i.rot = kind === 'star' ? 0 : Math.atan2(i.vy, i.vx)
    yield ms; i.gone = true; if (!t.gone) this.hit(a, t, o.power ?? 0.7, o.text, o.tone); yield 60; a.pose = null
  }
  /** A monster throws itself on somebody, who parries or not. */
  *lunge(f: Actor, a: Actor, parry: boolean, text?: string, power = 1.6): Play {
    const side = Math.sign(a.x - f.x) || -1; f.dir = side as 1 | -1; f.goal = null; f.frame = 1; f.squash = 0.3; yield 190
    if (parry) { a.goal = null; a.dir = -side as 1 | -1; a.pose = 'guard' }
    f.frame = 2; f.squash = -0.2; const x0 = f.x, x1 = a.x - side * 25, t0 = this.time, h = f.hover
    yield () => { const k = Math.min(1, (this.time - t0) / 130); f.x = x0 + (x1 - x0) * k; f.y = h * (1 - k) + Math.sin(k * 3.14) * 9; return k >= 1 }
    if (parry) { this.freeze = 60; this.shake = 2; this.sparks(a.x - side * 12, this.mid(a), 12, ['#fff', '#a5f3fc', '#fde68a'], 150); this.ring(a.x - side * 12, this.mid(a), 20, '#a78bfa'); if (text) this.say(a.x, this.mid(a) - 28, text, TONE.brand, 11); a.vx = side * 30; f.vx = -side * 120; f.frame = 3; f.flash = 60 }
    else { this.hit(f, a, power, text, TONE.risk); f.vx = -side * 60 }
    yield 210; f.frame = null; if (!parry) yield 160; if (a.pose !== 'ko') a.pose = null
  }

  /* ----------------------------------------------------------------- time */
  update(ms: number) {
    let dt = Math.min(ms, 48) * this.rate
    this.shake = Math.max(0, this.shake - ms * 0.012)
    if (this.freeze > 0) { this.freeze -= ms; dt *= 0.06 }
    this.time += dt; const s = dt / 1000
    for (const k of [...this.tasks]) {
      if (k.until) { if (!k.until()) continue; k.until = null } else if ((k.wait -= dt) > 0) continue
      const r = k.g.next()
      if (r.done) this.tasks.splice(this.tasks.indexOf(k), 1); else if (typeof r.value === 'number') k.wait = r.value; else k.until = r.value
    }
    for (const a of this.actors) {
      a.t += dt; a.flash = Math.max(0, a.flash - dt); a.squash *= 0.0001 ** s
      if (a.goal !== null) { const d = a.goal - a.x, step = a.speed * s; a.dir = d >= 0 ? 1 : -1; if (Math.abs(d) <= step) { a.x = a.goal; a.goal = null } else a.x += Math.sign(d) * step }
      a.x += a.vx * s; if (!a.spin) a.vx *= 0.002 ** s
      if (a.vy || (a.y > 0 && !a.hover)) { a.vy -= 620 * s; a.y += a.vy * s; if (a.y <= 0 && !a.spin) { a.y = 0; a.vy = 0 } }
      else if (a.hover) a.y += (a.hover + Math.sin(a.t / 260) * 3 - a.y) * Math.min(1, s * 6)
      a.rot += a.spin * s
      if (a.trail && a.goal !== null && Math.floor(a.t / 40) !== Math.floor((a.t - dt) / 40)) this.puff(a.x - a.dir * 8, this.ground - 2, 1)
    }
    for (const i of this.items) { i.vy += i.g * s; i.x += i.vx * s; i.y += i.vy * s; i.rot += i.spin * s; i.life -= dt; if (i.floor && i.y > this.ground - 3) { i.y = this.ground - 3; i.vy *= -0.45; i.vx *= 0.6; i.spin *= 0.4; if (Math.abs(i.vy) < 14) i.vy = 0 } }
    for (const b of this.bits) { b.vy += b.g * s; b.x += b.vx * s; b.y += b.vy * s; b.life -= dt }
    for (const l of [this.pops, this.arcs, this.rings] as { t: number }[][]) for (const x of l) x.t += dt
    this.actors = this.actors.filter((a) => !a.gone); this.items = this.items.filter((i) => !i.gone && i.life > 0); this.bits = this.bits.filter((b) => b.life > 0).slice(-220)
    this.pops = this.pops.filter((p) => p.t < p.life); this.arcs = this.arcs.filter((p) => p.t < p.life); this.rings = this.rings.filter((p) => p.t < p.life)
  }

  /* ------------------------------------------------------------- drawing */
  draw() {
    const { ctx: c, scale: k } = this
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); c.imageSmoothingEnabled = false
    const sx = this.shake ? Math.round((Math.random() - 0.5) * this.shake * 2) : 0, sy = this.shake ? Math.round((Math.random() - 0.5) * this.shake) : 0
    c.setTransform(k, 0, 0, k, sx * k, sy * k)
    if (this.place) { const p = image(`place/${this.place}`), z = Math.max(1, this.w / PLACE.w) * 1.02; if (ready(p)) c.drawImage(p, (this.w - PLACE.w * z) / 2, PLACE.ground - PLACE.ground * z, PLACE.w * z, PLACE.h * z) }
    for (const a of this.actors) if (!a.spin) { c.fillStyle = 'rgba(27,21,48,.2)'; const r = Math.max(4, 11 - a.y / 9) * a.alpha; c.fillRect(Math.round(a.x - r), this.ground - 1, Math.round(r * 2), 3); c.fillRect(Math.round(a.x - r + 2), this.ground - 2, Math.round(r * 2 - 4), 5) }
    for (const a of this.actors) this.body(a)
    for (const i of this.items) this.thing(i)
    for (const a of this.arcs) this.sweep(a)
    for (const r of this.rings) { const p = r.t / r.life; c.strokeStyle = r.c; c.globalAlpha = 1 - p; c.lineWidth = 3 * (1 - p) + 0.5; c.beginPath(); c.arc(r.x, r.y, r.r * (0.3 + 0.7 * Math.sqrt(p)), 0, 7); c.stroke() }
    for (const b of this.bits) { c.globalAlpha = Math.min(1, (b.life / b.max) * 1.6); c.fillStyle = b.c; const z = b.size > 3 ? Math.max(1, Math.round(b.size * (b.life / b.max))) : b.size; c.fillRect(Math.round(b.x - z / 2), Math.round(b.y - z / 2), z, z) }
    c.globalAlpha = 1
    if (this.dark > 0) { const l = this.light, g = l ? c.createRadialGradient(l.x + l.dir * 14, this.mid(l), 8, l.x + l.dir * 14, this.mid(l), 58) : null; g?.addColorStop(0, 'rgba(10,8,36,0)'); g?.addColorStop(1, `rgba(10,8,36,${this.dark})`); c.fillStyle = g ?? `rgba(10,8,36,${this.dark})`; c.fillRect(-8, -8, this.w + 16, this.h + 16) }
    for (const p of this.pops) this.text(p)
    c.globalAlpha = 1
  }
  private body(a: Actor) {
    const c = this.ctx, hero = a.kind === 'hero', src = hero ? `fight/${a.id}` : `foe/${a.id}`, img = image(src)
    if (!ready(img)) return
    const moving = a.goal !== null
    const pose: PoseName = a.pose ?? (moving ? (['run1', 'run2', 'run3', 'run2'] as const)[Math.floor(a.t / 75) % 4] : Math.floor(a.t / 420) % 2 ? 'breathe' : 'idle')
    const frame = a.frame ?? Math.floor(a.t / (moving ? 130 : 320)) % 2
    c.save(); c.globalAlpha = a.alpha; c.translate(Math.round(a.x), Math.round(this.ground - a.y))
    if (a.rot) { c.translate(0, -20); c.rotate(a.rot); c.translate(0, 20) }
    c.scale((hero ? a.dir : -a.dir) * (1 + a.squash), 1 - a.squash)
    const pic = a.flash > 0 ? white(src) : img
    if (hero) {
      const p = POSES[pose] as { front: [number, number]; angle: number; flat?: boolean }, back = p.angle < -120
      const arm = () => { const w = image('fight/weapons'); if (!a.weapon || !ready(w) || p.flat) return; const n = ((Math.round((p.angle * Math.PI) / 180 / (Math.PI / 8)) % 16) + 16) % 16, h = WEAPON_CELL / 2; c.drawImage(w, n * WEAPON_CELL, WEAPONS.indexOf(a.weapon) * WEAPON_CELL, WEAPON_CELL, WEAPON_CELL, p.front[0] - CELL.cx - h, p.front[1] - CELL.ground - h, WEAPON_CELL, WEAPON_CELL) }
      if (back) arm()
      c.drawImage(pic, POSE_NAMES.indexOf(pose) * CELL.w, 0, CELL.w, CELL.h, -CELL.cx, -CELL.ground, CELL.w, CELL.h)
      if (!back) arm()
    } else c.drawImage(pic, frame * FOE_CELL.w, 0, FOE_CELL.w, FOE_CELL.h, -FOE_CELL.w / 2, -FOE_CELL.ground, FOE_CELL.w, FOE_CELL.h)
    c.restore()
  }
  private sweep(a: Arc) {
    const c = this.ctx, p = a.t / a.life, head = Math.min(1, p * 2.2), tail = Math.max(0, p * 2.2 - 1.1)
    c.fillStyle = a.c
    for (let i = tail; i < head; i += 0.025) { const an = a.from + (a.to - a.from) * i, w = Math.round(1 + 5 * Math.sin(Math.min(1, (i - tail) / (head - tail + 0.01)) * 3) * (1 - p * 0.5)); for (let q = 0; q < w; q++) c.fillRect(Math.round(a.x + a.dir * Math.cos(an) * (a.r - q)), Math.round(a.y + Math.sin(an) * (a.r - q)), 2, 2) }
  }
  private text(p: Pop) {
    const c = this.ctx, q = p.t / p.life, inn = Math.min(1, p.t / 130)
    c.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
    if (p.bubble) {
      c.font = `700 ${p.size}px ${this.font}`; const w = c.measureText(p.text).width + 11, a = p.bubble, x = Math.max(w / 2 + 3, Math.min(this.w - w / 2 - 3, a.x)), y = Math.max(10, this.mid(a) - 30 - (1 - inn) * -5)
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - w / 2, y - 8, w, 15, 6); c.fill(); const px = Math.max(x - w / 2 + 8, Math.min(x + w / 2 - 8, a.x)); c.beginPath(); c.moveTo(px - 3, y + 6); c.lineTo(px + 3, y + 6); c.lineTo(px, y + 11); c.fill()
      c.fillStyle = p.c; c.fillText(p.text, x, y)
      return
    }
    const z = p.size * (inn < 1 ? 0.5 + inn * 0.75 : Math.max(1, 1.25 - (p.t - 130) / 400)); c.font = `900 ${z}px ${this.font}`
    const half = c.measureText(p.text).width / 2 + 3, x = Math.max(half, Math.min(this.w - half, p.x)), y = Math.max(10, p.y - 12 * Math.sqrt(q))
    c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.strokeText(p.text, x, y); c.fillStyle = p.c; c.fillText(p.text, x, y)
  }
  private thing(i: Item) {
    const c = this.ctx, r = (x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h) }, I = '#1b1530'
    c.save(); c.translate(Math.round(i.x), Math.round(i.y)); c.rotate(i.rot); c.scale(i.size, i.size)
    switch (i.kind) {
      case 'star': r(-5, -2, 10, 4, I); r(-2, -5, 4, 10, I); r(-4, -1, 8, 2, '#e8edf7'); r(-1, -4, 2, 8, '#e8edf7'); break
      case 'kunai': r(-7, -2, 14, 4, I); r(-6, -1, 6, 2, '#d62246'); r(0, -1, 6, 2, '#f1f5fb'); break
      case 'arrow': r(-10, -1.5, 18, 3, I); r(-10, -0.5, 16, 1, '#c98b52'); r(6, -2.5, 5, 5, I); r(6, -1, 4, 2, '#fff'); r(-11, -2.5, 4, 5, '#e11d48'); break
      case 'key': r(-7, -4, 8, 8, I); r(0, -2, 9, 4, I); r(5, 0, 4, 5, I); r(-6, -3, 6, 6, '#f7c948'); r(-4, -1, 2, 2, I); r(0, -1, 8, 2, '#f7c948'); r(6, 1, 2, 3, '#f7c948'); break
      case 'card': r(-10, -7, 20, 14, I); r(-9, -6, 18, 12, '#fff'); r(-7, -4, 6, 7, '#93c5fd'); r(1, -4, 6, 2, '#7c3aed'); r(1, 0, 6, 1, '#94a3b8'); r(1, 2, 4, 1, '#94a3b8'); break
      case 'mail': r(-10, -7, 20, 14, I); r(-9, -6, 18, 12, '#fff'); for (let n = 0; n < 8; n++) { r(-9 + n, -6 + n * 0.8, 2, 2, '#c4b5fd'); r(7 - n, -6 + n * 0.8, 2, 2, '#c4b5fd') } r(-1, 1, 3, 3, '#e11d48'); break
      case 'coin': { const w = Math.abs(Math.cos(i.life / 90)) * 3 + 1; r(-w - 1, -4, w * 2 + 2, 8, I); r(-w, -3, w * 2, 6, '#f7c948'); break }
      case 'bill': r(-9, -6, 18, 12, I); r(-8, -5, 16, 10, '#86efac'); r(-2, -3, 4, 6, '#15803d'); break
      case 'scroll': r(-9, -9, 18, 18, I); r(-8, -8, 16, 16, '#fff7dc'); for (let n = -5; n < 6; n += 3) r(-6, n, n % 2 ? 11 : 8, 1, '#8a5a34'); r(-10, -10, 20, 3, '#c2314a'); r(-10, 7, 20, 3, '#c2314a'); break
      case 'bolt': r(-3, -7, 5, 7, '#fde047'); r(-1, -1, 5, 8, '#fde047'); break
      case 'heart': r(-5, -4, 4, 4, '#e11d48'); r(1, -4, 4, 4, '#e11d48'); r(-5, -1, 10, 3, '#e11d48'); r(-3, 2, 6, 2, '#e11d48'); r(-1, 4, 2, 1, '#e11d48'); break
      case 'shield': r(-9, -10, 18, 14, I); r(-7, 4, 14, 4, I); r(-4, 8, 8, 3, I); r(-8, -9, 16, 13, '#7c3aed'); r(-6, 4, 12, 3, '#7c3aed'); r(-3, 7, 6, 2, '#7c3aed'); r(-5, -2, 3, 3, '#fff'); r(-3, 0, 3, 3, '#fff'); r(0, -3, 3, 3, '#fff'); r(2, -5, 3, 3, '#fff'); break
      case 'server': r(-13, -34, 26, 36, I); r(-12, -33, 24, 34, '#475569'); for (let n = 0; n < 4; n++) { r(-10, -31 + n * 8, 20, 6, '#1e293b'); r(-8, -29 + n * 8, 2, 2, (this.time / 200 + n) % 3 < 1 ? '#f7c948' : '#34d399'); r(-4, -29 + n * 8, 2, 2, '#34d399'); r(2, -29 + n * 8, 6, 1, '#64748b') } break
    }
    c.restore()
  }
}
