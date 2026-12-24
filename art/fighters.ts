// LES COMBATTANTS · une planche de 14 poses par personnage, et leurs armes.
// Le corps est celui de la fiche, sans ses membres ; bras et jambes sont
// redessinés selon la pose, puis tout reçoit le même contour.
import { drawChibi, skinOf, type ChibiSpec } from './chibi'
import { Grid, shade } from './grid'
import { CELL, POSES, POSE_NAMES, WEAPONS, WEAPON_CELL, type Pose, type Weapon } from '../src/game/poses'

const INK = '#1b1530'
/** Un trait épais, d'un point à un autre. */
export function stroke(g: Grid, x0: number, y0: number, x1: number, y1: number, size: number, c: string) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), o = Math.floor(size / 2)
  for (let i = 0; i <= n; i++) g.rect(Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, size, size, c)
}
export function oval(g: Grid, cx: number, cy: number, rx: number, ry: number, c: string) {
  for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) g.set(Math.round(cx + x), Math.round(cy + y), c)
}
const sleeve = (s: ChibiSpec) => (s.outfit === 'labcoat' ? '#f5f5f4' : s.outfit === 'overalls' ? s.accent : s.outfitColor)

function arm(s: ChibiSpec, from: [number, number], to: [number, number], back: boolean): Grid {
  const g = new Grid(CELL.w, CELL.h), c = back ? shade(sleeve(s), -0.22) : sleeve(s), skin = back ? shade(skinOf(s), -0.12) : skinOf(s)
  const mx = Math.round((from[0] + to[0] * 2) / 3), my = Math.round((from[1] + to[1] * 2) / 3)
  stroke(g, from[0], from[1], mx, my, 3, c); stroke(g, mx, my, to[0], to[1], 2, skin); g.rect(to[0] - 1, to[1] - 1, 3, 3, skin)
  if (s.outfit === 'armor') { g.rect(from[0] - 2, from[1] - 2, 5, 4, c); g.hline(from[0] - 2, from[1], 5, s.accent === s.outfitColor ? '#f7c948' : s.accent) }
  g.outline()
  return g
}
function leg(s: ChibiSpec, hip: [number, number], foot: [number, number], back: boolean): Grid {
  const g = new Grid(CELL.w, CELL.h), bare = s.outfit === 'dress', base = bare ? skinOf(s) : s.pants
  stroke(g, hip[0], hip[1], foot[0], foot[1] - 1, 3, back ? shade(base, -0.18) : base); g.rect(foot[0] - 1, foot[1] - 1, 5, 2, INK)
  g.outline()
  return g
}
export function drawPose(s: ChibiSpec, p: Pose): Grid {
  const g = new Grid(CELL.w, CELL.h), [dx, dy] = p.at
  const body = drawChibi(p.shut ? { ...s, eyes: 'sleepy', mouth: 'open' } : s, false)
  g.blit(leg(s, [25 + dx, 37 + dy], p.feet[0], true), 0, 0)
  g.blit(arm(s, [22 + dx, 32 + dy], p.back, true), 0, 0)
  g.blit(leg(s, [30 + dx, 37 + dy], p.feet[1], false), 0, 0)
  g.blit(body, 15 + dx, 11 + dy)
  g.blit(arm(s, [33 + dx, 32 + dy], p.front, false), 0, 0)
  if (!p.flat) return g
  // Au tapis : le dessin est couché sur le dos.
  const down = new Grid(CELL.w, CELL.h)
  for (let y = 0; y < CELL.h; y++) for (let x = 0; x < CELL.w; x++) { const c = g.rawAt(x, y); if (c) down.set(4 + y, CELL.ground + 12 - x + 2, c) }
  return down
}
export function drawSheet(s: ChibiSpec): Grid {
  const sheet = new Grid(CELL.w * POSE_NAMES.length, CELL.h)
  POSE_NAMES.forEach((n, i) => sheet.blit(drawPose(s, POSES[n]), i * CELL.w, 0))
  return sheet
}

// LES ARMES · une couleur pour chaque point (u le long de l'arme, v en travers),
// ce qui les garde nettes à tous les angles.
const wood = '#8a5a34', steel = '#e8edf7', edge = '#a9b4cc', gold = '#f7c948', red = '#d62246'
const shapes: Record<Weapon, (u: number, v: number) => string | null> = {
  katana: (u, v) => { const k = v + (u * u) / 260; return u >= -5 && u < 3 && Math.abs(v) < 1.3 ? (Math.floor(u) % 2 ? '#3b2a6b' : '#7c5cd6') : u >= 3 && u < 5 && Math.abs(v) < 3 ? gold : u >= 5 && u < 27 && k > -1.2 && k < 1.5 - Math.max(0, u - 23) * 0.6 ? (k < 0.2 ? '#ffffff' : edge) : null },
  kunai: (u, v) => (u >= -4 && u < 2 && Math.abs(v) < 1.1 ? red : u >= 2 && u < 13 && Math.abs(v) < Math.min((u - 1) * 0.8, (13 - u) * 0.42) ? (v < 0 ? steel : edge) : null),
  spear: (u, v) => (u >= -14 && u < 22 && Math.abs(v) < 1.1 ? wood : u >= 20 && u < 23 && Math.abs(v) < 2.6 ? red : u >= 23 && u < 34 && Math.abs(v) < (34 - u) * 0.34 ? (v < 0 ? '#ffffff' : edge) : null),
  hammer: (u, v) => (u >= -6 && u < 17 && Math.abs(v) < 1.3 ? wood : u >= 15 && u < 25 && Math.abs(v) < 8.5 ? (Math.abs(v) > 6 ? gold : u < 18 ? '#7f8aa6' : '#5b6684') : null),
  staff: (u, v) => (u >= -19 && u < 19 && Math.abs(v) < 1.3 ? (Math.abs(u) > 15 ? gold : u % 6 < 1 ? '#6d4426' : wood) : null),
  bow: (u, v) => { const r = Math.hypot(u + 7, v); return u > 0 && r > 11.6 && r < 14 && Math.abs(v) < 13 ? (Math.abs(v) < 3 ? red : wood) : Math.abs(u - 0) < 0.6 && Math.abs(v) < 12 ? '#e9e4da' : null },
  umbrella: (u, v) => (u >= -6 && u < 10 && Math.abs(v) < 1.1 ? wood : u >= 9 && u < 18 && Math.abs(v) < 17 - (u - 9) * 1.75 ? (Math.floor((v + 40) / 4) % 2 ? red : '#ff8fa3') : null),
  fan: (u, v) => { const r = Math.hypot(u, v), a = Math.abs(Math.atan2(v, u)); return r < 15 && r > 2 && a < 1.05 ? (r > 12.4 ? gold : Math.floor((Math.atan2(v, u) + 4) * 5) % 2 ? '#7c3aed' : '#a78bfa') : null },
}
export function drawWeapons(): Grid {
  const c = WEAPON_CELL, h = c / 2, g = new Grid(c * 16, c * WEAPONS.length)
  WEAPONS.forEach((w, row) => {
    for (let k = 0; k < 16; k++) {
      const one = new Grid(c, c), a = (k * Math.PI) / 8, cos = Math.cos(a), sin = Math.sin(a)
      for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) { const dx = x - h, dy = y - h, col = shapes[w](dx * cos + dy * sin, -dx * sin + dy * cos); if (col) one.set(x, y, col) }
      one.outline(); g.blit(one, k * c, row * c)
    }
  })
  return g
}
